"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPasswordAction } from "@/lib/actions/auth";
import { FormAlert, FormField } from "@/components/form-field";
import { PasswordInput } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/validation";
import { useT } from "@/lib/i18n/client";

export function ResetForm() {
  const [state, action] = useActionState<FormState, FormData>(resetPasswordAction, {});
  const fe = state.fieldErrors ?? {};
  const t = useT();

  return (
    <div className="mt-8 grid gap-4">
      {state.error && (
        <FormAlert>
          {t(state.error)}{" "}
          <Link href="/mot-de-passe-oublie" className="font-semibold underline">
            {t("Recommencer")}
          </Link>
        </FormAlert>
      )}
      <form action={action} className="grid grid-cols-1 gap-5" noValidate>
        <FormField label={t("Nouveau mot de passe")} htmlFor="password" required error={fe.password} hint={t("8 caractères minimum, avec au moins une lettre et un chiffre.")}>
          <PasswordInput id="password" name="password" autoComplete="new-password" placeholder="••••••••" aria-invalid={!!fe.password} autoFocus />
        </FormField>
        <FormField label={t("Confirmer le mot de passe")} htmlFor="confirm" required error={fe.confirm}>
          <PasswordInput id="confirm" name="confirm" autoComplete="new-password" placeholder="••••••••" aria-invalid={!!fe.confirm} />
        </FormField>
        <SubmitButton size="lg" className="w-full" pendingText={t("Enregistrement…")}>
          {t("Changer mon mot de passe")}
        </SubmitButton>
      </form>
      <Link href="/connexion" className="text-center text-sm font-semibold text-muted-foreground hover:text-navy">
        {t("Retour à la connexion")}
      </Link>
    </div>
  );
}
