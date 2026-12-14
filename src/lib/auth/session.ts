import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

const COOKIE_NAME = "pensa_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 jours

export type Role = "teacher" | "student";
export type SessionUser = { id: string; username: string; email: string; role: Role };

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET doit être défini (32 caractères minimum).");
  }
  return new TextEncoder().encode(secret);
}

export async function createSession(user: { id: string; role: Role }) {
  const token = await new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secretKey());

  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function destroySession() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

/** Utilisateur connecté (ou null). Mis en cache pour la durée d'une requête. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    const [user] = await db
      .select({
        id: schema.users.id,
        username: schema.users.username,
        email: schema.users.email,
        role: schema.users.role,
      })
      .from(schema.users)
      .where(eq(schema.users.id, payload.sub))
      .limit(1);
    return user ?? null;
  } catch {
    return null;
  }
});

export function homeFor(role: Role) {
  return role === "teacher" ? "/prof" : "/eleve";
}

export async function requireTeacher() {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  if (user.role !== "teacher") redirect(homeFor(user.role));
  return user;
}

export async function requireStudent() {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  if (user.role !== "student") redirect(homeFor(user.role));
  return user;
}

/* ----------- Jeton temporaire « code vérifié » (mot de passe oublié) ----------- */

const RESET_COOKIE = "pensa_reset";
const RESET_MAX_AGE_SECONDS = 60 * 10; // 10 minutes pour choisir le nouveau mot de passe

/** Posé seulement après la vérification du bon code reçu par e-mail. */
export async function createResetToken(userId: string, resetId: string) {
  const token = await new SignJWT({ rid: resetId, purpose: "reset" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${RESET_MAX_AGE_SECONDS}s`)
    .sign(secretKey());
  const store = await cookies();
  store.set(RESET_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: RESET_MAX_AGE_SECONDS,
  });
}

export async function readResetToken(): Promise<{ userId: string; resetId: string } | null> {
  const store = await cookies();
  const token = store.get(RESET_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (payload.purpose !== "reset" || !payload.sub || typeof payload.rid !== "string") return null;
    return { userId: payload.sub, resetId: payload.rid };
  } catch {
    return null;
  }
}

export async function clearResetToken() {
  const store = await cookies();
  store.delete(RESET_COOKIE);
}
