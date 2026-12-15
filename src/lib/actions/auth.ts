"use server";

import { redirect } from "next/navigation";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import {
  clearResetToken,
  createResetToken,
  createSession,
  destroySession,
  homeFor,
} from "@/lib/auth/session";
import {
  generateResetCode,
  hashPassword,
  hashResetCode,
  safeEqual,
  verifyPassword,
} from "@/lib/auth/password";
import { getValidReset } from "@/lib/auth/reset";
import { sendResetCodeEmail } from "@/lib/mail";
import { emailSchema, fieldErrorsFrom, passwordSchema, usernameSchema, type FormState } from "@/lib/validation";
import { msg } from "@/lib/i18n/translate-core";
import { getI18n, getT } from "@/lib/i18n/server";

const RESET_CODE_TTL_MIN = 15;
const RESET_MAX_ATTEMPTS = 5;

/* ------------------------------ Inscription ------------------------------ */

const signupSchema = z
  .object({
    role: z.enum(["teacher", "student"], { message: msg("Choisissez : professeur ou élève.") }),
    username: usernameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: msg("Les mots de passe ne sont pas identiques.") });

export async function signupAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { role: raw.role ?? "teacher", username: raw.username ?? "", email: raw.email ?? "" };
  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values };

  const { role, username, email, password } = parsed.data;

  const existing = await db
    .select({ email: schema.users.email, username: schema.users.username })
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${email} or lower(${schema.users.username}) = ${username.toLowerCase()}`);

  const fieldErrors: Record<string, string> = {};
  for (const u of existing) {
    if (u.email.toLowerCase() === email) fieldErrors.email = msg("Cette adresse e-mail est déjà utilisée.");
    if (u.username.toLowerCase() === username.toLowerCase()) fieldErrors.username = msg("Ce nom d'utilisateur est déjà pris.");
  }
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  try {
    await db.insert(schema.users).values({ username, email, role, passwordHash: await hashPassword(password) });
  } catch {
    return { error: msg("Impossible de créer le compte. Réessayez."), values };
  }

  // Le compte est créé : l'utilisateur se connecte ensuite avec son e-mail et son mot de passe.
  redirect(`/connexion?inscrit=1&email=${encodeURIComponent(email)}`);
}

/* ------------------------------- Connexion ------------------------------- */

const loginSchema = z.object({
  identifier: z.string().trim().min(1, msg("Entrez votre e-mail ou votre nom d'utilisateur.")),
  password: z.string().min(1, msg("Entrez votre mot de passe.")),
});

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { identifier: raw.identifier ?? "" };
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values };

  const id = parsed.data.identifier.toLowerCase();
  const [user] = await db
    .select()
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${id} or lower(${schema.users.username}) = ${id}`)
    .limit(1);

  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return { error: msg("Identifiant ou mot de passe incorrect."), values };
  }

  await createSession({ id: user.id, role: user.role });
  redirect(homeFor(user.role));
}

export async function logoutAction() {
  await destroySession();
  redirect("/connexion");
}

/* ------------------------- Mot de passe oublié ------------------------- */

async function issueResetCode(email: string) {
  const [user] = await db
    .select({ id: schema.users.id, username: schema.users.username, email: schema.users.email })
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${email}`)
    .limit(1);
  // On ne révèle jamais si l'adresse existe.
  if (!user) return;

  const code = generateResetCode();
  await db.delete(schema.passwordResetCodes).where(eq(schema.passwordResetCodes.userId, user.id));
  await db.insert(schema.passwordResetCodes).values({
    userId: user.id,
    codeHash: hashResetCode(code, user.id),
    expiresAt: new Date(Date.now() + RESET_CODE_TTL_MIN * 60_000),
  });
  const { t, locale } = await getI18n();
  await sendResetCodeEmail(user.email, user.username, code, t, locale);
}

export async function requestResetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) {
    return { fieldErrors: { email: parsed.error.issues[0]?.message }, values: { email: String(formData.get("email") ?? "") } };
  }
  try {
    await issueResetCode(parsed.data);
  } catch (e) {
    console.error("[pensa] envoi du code impossible", e);
    return { error: msg("L'e-mail n'a pas pu être envoyé. Réessayez dans un instant."), values: { email: parsed.data } };
  }
  redirect(`/verifier-code?email=${encodeURIComponent(parsed.data)}`);
}

export async function resendCodeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { error: msg("Adresse e-mail invalide.") };
  try {
    await issueResetCode(parsed.data);
  } catch {
    return { error: msg("L'e-mail n'a pas pu être envoyé.") };
  }
  return { ok: true, message: msg("Si un compte existe avec cette adresse, un nouveau code a été envoyé.") };
}

/** Étape 2 : vérifier le code reçu par e-mail. */
const codeSchema = z.object({
  email: emailSchema,
  code: z.string().trim().regex(/^\d{6}$/, msg("Le code contient 6 chiffres.")),
});

export async function verifyResetCodeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const parsed = codeSchema.safeParse(raw);
  // En cas d'erreur, le champ du code est vidé (pas de « values.code »).
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };

  const [user] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${parsed.data.email}`)
    .limit(1);
  if (!user) return { error: msg("Code incorrect. Vérifiez l'e-mail reçu et réessayez.") };

  const [reset] = await db
    .select()
    .from(schema.passwordResetCodes)
    .where(
      and(
        eq(schema.passwordResetCodes.userId, user.id),
        isNull(schema.passwordResetCodes.usedAt),
        gt(schema.passwordResetCodes.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(schema.passwordResetCodes.createdAt))
    .limit(1);

  if (!reset || reset.attempts >= RESET_MAX_ATTEMPTS) {
    return { error: msg("Ce code a expiré ou il y a eu trop d'essais. Demandez un nouveau code.") };
  }

  if (!safeEqual(reset.codeHash, hashResetCode(parsed.data.code, user.id))) {
    await db
      .update(schema.passwordResetCodes)
      .set({ attempts: reset.attempts + 1 })
      .where(eq(schema.passwordResetCodes.id, reset.id));
    const left = RESET_MAX_ATTEMPTS - reset.attempts - 1;
    return {
      error:
        left > 0
          ? (await getT())("Code incorrect. Il vous reste {n} essai(s).", { n: left })
          : msg("Code incorrect. Trop d'essais : demandez un nouveau code."),
    };
  }

  await createResetToken(user.id, reset.id);
  redirect("/reinitialiser");
}

/** Étape 3 : choisir le nouveau mot de passe (seulement après un code correct). */
const newPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: msg("Les mots de passe ne sont pas identiques.") });

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const token = await getValidReset();
  if (!token) {
    return { error: msg("Votre vérification a expiré. Recommencez avec « Mot de passe oublié ».") };
  }
  const parsed = newPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };

  await db.transaction(async (tx) => {
    await tx
      .update(schema.users)
      .set({ passwordHash: await hashPassword(parsed.data.password) })
      .where(eq(schema.users.id, token.userId));
    await tx.delete(schema.passwordResetCodes).where(eq(schema.passwordResetCodes.userId, token.userId));
  });
  await clearResetToken();

  redirect("/connexion?reinitialise=1");
}
