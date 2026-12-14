"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signupAction } from "@/lib/actions/auth";
import { FormAlert, FormField } from "@/components/form-field";
import { PasswordInput } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { FormState } from "@/lib/validation";

const ROLES = [
  { value: "teacher", label: "Professeur", text: "Je crée des matières et des devoirs" },
  { value: "student", label: "Élève", text: "Je rejoins des matières avec un code" },
] as const;

export function SignupForm({ initialRole }: { initialRole: "teacher" | "student" }) {
  const [state, action] = useActionState<FormState, FormData>(signupAction, {});
  const [role, setRole] = useState<string>(state.values?.role ?? initialRole);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="mt-8 grid gap-4" noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}

      <fieldset className="grid grid-cols-1 gap-2">
        <legend className="mb-1.5 text-sm font-medium">
          Je suis <span className="text-primary">*</span>
        </legend>
        <div className="grid grid-cols-2 gap-3">
          {ROLES.map(({ value, label, text }) => (
            <label
              key={value}
              className={cn(
                "relative flex cursor-pointer flex-col gap-1 rounded-lg border p-3.5 transition has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-primary/15",
                role === value ? "border-primary bg-secondary/50 ring-1 ring-primary" : "border-border hover:border-navy/25",
              )}
            >
              <input
                type="radio"
                name="role"
                value={value}
                checked={role === value}
                onChange={() => setRole(value)}
                className="sr-only"
              />
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-navy">{label}</span>
                <span
                  aria-hidden
                  className={cn(
                    "inline-flex size-4 items-center justify-center rounded-full border",
                    role === value ? "border-primary" : "border-input",
                  )}
                >
                  {role === value && <span className="size-2 rounded-full bg-primary" />}
                </span>
              </span>
              <span className="text-xs leading-snug text-muted-foreground">{text}</span>
            </label>
          ))}
        </div>
        {fe.role && <p className="text-xs font-medium text-destructive">{fe.role}</p>}
      </fieldset>

      <FormField label="Nom d'utilisateur" htmlFor="username" required error={fe.username} hint="C'est le nom affiché dans l'application.">
        <Input id="username" name="username" autoComplete="username" placeholder={role === "teacher" ? "Mme Karima" : "Yanis"} defaultValue={state.values?.username} aria-invalid={!!fe.username} />
      </FormField>
      <FormField label="Adresse e-mail" htmlFor="email" required error={fe.email}>
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="nom@exemple.com" defaultValue={state.values?.email} aria-invalid={!!fe.email} />
      </FormField>
      <FormField label="Mot de passe" htmlFor="password" required error={fe.password} hint="8 caractères minimum, avec au moins une lettre et un chiffre.">
        <PasswordInput id="password" name="password" autoComplete="new-password" placeholder="••••••••" aria-invalid={!!fe.password} />
      </FormField>
      <FormField label="Confirmer le mot de passe" htmlFor="confirm" required error={fe.confirm}>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" placeholder="••••••••" aria-invalid={!!fe.confirm} />
      </FormField>

      <SubmitButton size="lg" className="mt-2 w-full" pendingText="Création du compte…">
        Créer mon compte {role === "teacher" ? "professeur" : "élève"}
      </SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        Déjà un compte ?{" "}
        <Link href="/connexion" className="font-semibold text-primary hover:underline">
          Se connecter
        </Link>
      </p>
    </form>
  );
}
