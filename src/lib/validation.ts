import { z } from "zod";
import { msg } from "@/lib/i18n/translate-core";

export const usernameSchema = z
  .string()
  .trim()
  .min(3, msg("Le nom d'utilisateur doit avoir au moins 3 caractères."))
  .max(30, msg("Le nom d'utilisateur doit avoir au maximum 30 caractères."))
  .regex(/^[\p{L}\p{N} ._-]+$/u, msg("Lettres, chiffres, espaces, points, tirets et _ seulement."));

export const emailSchema = z.string().trim().toLowerCase().email(msg("Adresse e-mail invalide.")).max(200);

export const passwordSchema = z
  .string()
  .min(8, msg("Le mot de passe doit avoir au moins 8 caractères."))
  .max(100, msg("Le mot de passe est trop long."))
  .regex(/[A-Za-z]/, msg("Le mot de passe doit contenir au moins une lettre."))
  .regex(/[0-9]/, msg("Le mot de passe doit contenir au moins un chiffre."));

export const SUBJECT_COLORS = ["#2563EB", "#0F1B3D", "#0EA5E9", "#4F46E5", "#0D9488", "#7C3AED"] as const;

export type FormState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string | undefined>;
  values?: Record<string, string>;
};

export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
