"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resendCodeAction, verifyResetCodeAction } from "@/lib/actions/auth";
import { FormAlert, FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/validation";

export function VerifyCodeForm({ email }: { email: string }) {
  const [state, action] = useActionState<FormState, FormData>(verifyResetCodeAction, {});
  const [resend, resendAction] = useActionState<FormState, FormData>(resendCodeAction, {});
  const codeError = state.fieldErrors?.code;

  return (
    <div className="mt-8 grid gap-4">
      {resend.message && <FormAlert tone="success">{resend.message}</FormAlert>}
      {resend.error && <FormAlert>{resend.error}</FormAlert>}
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <form action={action} className="grid grid-cols-1 gap-5" noValidate>
        <input type="hidden" name="email" value={email} />
        <FormField label="Code reçu par e-mail" htmlFor="code" required error={codeError}>
          {/* key : le champ se vide après chaque essai raté */}
          <Input
            key={JSON.stringify(state)}
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            className="h-14 text-center font-mono text-2xl font-semibold tracking-[0.5em]"
            aria-invalid={!!(codeError || state.error)}
            autoFocus
          />
        </FormField>
        <SubmitButton size="lg" className="w-full" pendingText="Vérification…">
          Vérifier le code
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
