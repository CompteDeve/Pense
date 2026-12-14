"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeftIcon } from "lucide-react";
import { requestResetAction } from "@/lib/actions/auth";
import { FormAlert, FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/validation";

export function ForgotForm() {
  const [state, action] = useActionState<FormState, FormData>(requestResetAction, {});
  return (
    <form action={action} className="mt-8 grid gap-4" noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <FormField label="Adresse e-mail" htmlFor="email" required error={state.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="nom@exemple.com" defaultValue={state.values?.email} autoFocus aria-invalid={!!state.fieldErrors?.email} />
      </FormField>
      <SubmitButton size="lg" className="w-full" pendingText="Envoi du code…">
        Envoyer le code
      </SubmitButton>
      <Link href="/connexion" className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-navy">
        <ArrowLeftIcon className="size-4" /> Retour à la connexion
      </Link>
    </form>
  );
}
