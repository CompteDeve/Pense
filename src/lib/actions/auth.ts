"use server";

import { redirect } from "next/navigation";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { createSession, destroySession, homeFor, type Role } from "@/lib/auth/session";
import {
  generateResetCode,
  hashPassword,
  hashResetCode,
  safeEqual,
  verifyPassword,
} from "@/lib/auth/password";
import { sendResetCodeEmail } from "@/lib/mail";
import { emailSchema, fieldErrorsFrom, passwordSchema, usernameSchema, type FormState } from "@/lib/validation";

const RESET_CODE_TTL_MIN = 15;
const RESET_MAX_ATTEMPTS = 5;

/* ------------------------------ Inscription ------------------------------ */

const signupSchema = z
  .object({
    role: z.enum(["teacher", "student"], { message: "Choisissez : professeur ou élève." }),
    username: usernameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Les mots de passe ne sont pas identiques." });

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
    if (u.email.toLowerCase() === email) fieldErrors.email = "Cette adresse e-mail est déjà utilisée.";
    if (u.username.toLowerCase() === username.toLowerCase()) fieldErrors.username = "Ce nom d'utilisateur est déjà pris.";
  }
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  let user: { id: string; role: Role };
  try {
    [user] = await db
      .insert(schema.users)
      .values({ username, email, role, passwordHash: await hashPassword(password) })
      .returning({ id: schema.users.id, role: schema.users.role });
  } catch {
    return { error: "Impossible de créer le compte. Réessayez.", values };
  }

  await createSession(user);
  redirect(homeFor(user.role));
}

/* ------------------------------- Connexion ------------------------------- */

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Entrez votre e-mail ou votre nom d'utilisateur."),
  password: z.string().min(1, "Entrez votre mot de passe."),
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
    return { error: "Identifiant ou mot de passe incorrect.", values };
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
  await sendResetCodeEmail(user.email, user.username, code);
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
    return { error: "L'e-mail n'a pas pu être envoyé. Réessayez dans un instant.", values: { email: parsed.data } };
  }
  redirect(`/reinitialiser?email=${encodeURIComponent(parsed.data)}`);
}

export async function resendCodeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { error: "Adresse e-mail invalide." };
  try {
    await issueResetCode(parsed.data);
  } catch {
    return { error: "L'e-mail n'a pas pu être envoyé." };
  }
  return { ok: true, message: "Si un compte existe avec cette adresse, un nouveau code a été envoyé." };
}

const resetSchema = z
  .object({
    email: emailSchema,
    code: z.string().trim().regex(/^\d{6}$/, "Le code contient 6 chiffres."),
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Les mots de passe ne sont pas identiques." });

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { email: raw.email ?? "", code: raw.code ?? "" };
  const parsed = resetSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values };

  const invalid: FormState = { fieldErrors: { code: "Code incorrect ou expiré." }, values };

  const [user] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${parsed.data.email}`)
    .limit(1);
  if (!user) return invalid;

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
    return { ...invalid, fieldErrors: { code: "Code expiré ou trop d'essais. Demandez un nouveau code." } };
  }

  if (!safeEqual(reset.codeHash, hashResetCode(parsed.data.code, user.id))) {
    await db
      .update(schema.passwordResetCodes)
      .set({ attempts: reset.attempts + 1 })
      .where(eq(schema.passwordResetCodes.id, reset.id));
    const left = RESET_MAX_ATTEMPTS - reset.attempts - 1;
    return {
      ...invalid,
      fieldErrors: { code: left > 0 ? `Code incorrect. Il vous reste ${left} essai(s).` : "Trop d'essais. Demandez un nouveau code." },
    };
  }

  await db.transaction(async (tx) => {
    await tx
      .update(schema.users)
      .set({ passwordHash: await hashPassword(parsed.data.password) })
      .where(eq(schema.users.id, user.id));
    await tx.delete(schema.passwordResetCodes).where(eq(schema.passwordResetCodes.userId, user.id));
  });

  redirect("/connexion?reinitialise=1");
}
