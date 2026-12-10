"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resendCodeAction, resetPasswordAction } from "@/lib/actions/auth";
import { FormAlert, FormField } from "@/components/form-field";
import { PasswordInput } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/validation";

export function ResetForm({ email }: { email: string }) {
  const [state, action] = useActionState<FormState, FormData>(resetPasswordAction, {});
  const [resend, resendAction] = useActionState<FormState, FormData>(resendCodeAction, {});
  const fe = state.fieldErrors ?? {};

  return (
    <div className="mt-8 grid gap-5">
      {resend.message && <FormAlert tone="success">{resend.message}</FormAlert>}
      {resend.error && <FormAlert>{resend.error}</FormAlert>}
      <form action={action} className="grid grid-cols-1 gap-5" noValidate>
        <input type="hidden" name="email" value={email} />
        <FormField label="Code reçu par e-mail" htmlFor="code" required error={fe.code}>
          <Input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            defaultValue={state.values?.code}
            className="h-14 text-center text-2xl font-bold tracking-[0.6em]"
            aria-invalid={!!fe.code}
            autoFocus
          />
        </FormField>
        <FormField label="Nouveau mot de passe" htmlFor="password" required error={fe.password} hint="8 caractères minimum, avec au moins une lettre et un chiffre.">
          <PasswordInput id="password" name="password" autoComplete="new-password" placeholder="••••••••" aria-invalid={!!fe.password} />
        </FormField>
        <FormField label="Confirmer le mot de passe" htmlFor="confirm" required error={fe.confirm}>
          <PasswordInput id="confirm" name="confirm" autoComplete="new-password" placeholder="••••••••" aria-invalid={!!fe.confirm} />
        </FormField>
        <SubmitButton size="lg" className="w-full" pendingText="Enregistrement…">
          Changer mon mot de passe
        </SubmitButton>
      </form>
      <form action={resendAction} className="flex items-center justify-center gap-1 text-sm text-muted-foreground">
        <input type="hidden" name="email" value={email} />
        Pas reçu de code ?
        <SubmitButton variant="link" size="sm" className="h-auto px-1" pendingText="Envoi…">
          Renvoyer un code
        </SubmitButton>
      </form>
      <Link href="/connexion" className="text-center text-sm font-semibold text-muted-foreground hover:text-navy">
        Retour à la connexion
      </Link>
    </div>
  );
}
