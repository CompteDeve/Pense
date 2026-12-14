"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction } from "@/lib/actions/auth";
import { FormAlert, FormField } from "@/components/form-field";
import { PasswordInput } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/validation";

export function LoginForm({
  resetDone,
  signedUp,
  defaultIdentifier,
}: {
  resetDone: boolean;
  signedUp: boolean;
  defaultIdentifier?: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(loginAction, {});
  // Après l'inscription, l'e-mail est rempli et ne peut pas être modifié.
  const lockedEmail = signedUp && defaultIdentifier ? defaultIdentifier : undefined;
  return (
    <form action={action} className="mt-8 grid gap-5" noValidate>
      {resetDone && !state.error && (
        <FormAlert tone="success">Mot de passe changé ! Vous pouvez vous connecter.</FormAlert>
      )}
      {signedUp && !state.error && (
        <FormAlert tone="success">Compte créé ! Connectez-vous avec votre e-mail et votre mot de passe.</FormAlert>
      )}
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <FormField
        label={lockedEmail ? "E-mail" : "E-mail ou nom d'utilisateur"}
        htmlFor="identifier"
        error={state.fieldErrors?.identifier}
      >
        {lockedEmail ? (
          <Input
            id="identifier"
            name="identifier"
            autoComplete="username"
            value={lockedEmail}
            readOnly
            aria-readonly
            className="cursor-not-allowed bg-muted text-muted-foreground focus-visible:ring-0"
          />
        ) : (
          <Input
            id="identifier"
            name="identifier"
            autoComplete="username"
            placeholder="prof@ecole.fr"
            defaultValue={state.values?.identifier ?? defaultIdentifier}
            aria-invalid={!!state.fieldErrors?.identifier}
            autoFocus
          />
        )}
      </FormField>
      <FormField
        label="Mot de passe"
        htmlFor="password"
        error={state.fieldErrors?.password}
        aside={
          <Link href="/mot-de-passe-oublie" className="text-xs font-semibold text-primary hover:underline">
            Mot de passe oublié ?
          </Link>
        }
      >
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          placeholder="••••••••"
          aria-invalid={!!state.fieldErrors?.password}
          autoFocus={!!lockedEmail}
        />
      </FormField>
      <SubmitButton size="lg" className="mt-1 w-full" pendingText="Connexion…">
        Se connecter
      </SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        Pas encore de compte ?{" "}
        <Link href="/inscription" className="font-semibold text-primary hover:underline">
          Créer un compte
        </Link>
      </p>
    </form>
  );
}
