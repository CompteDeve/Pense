import type { Metadata } from "next";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function ForgotPage() {
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight text-navy">Mot de passe oublié ?</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Entrez votre adresse e-mail. Nous vous enverrons un <strong className="text-navy">code à 6 chiffres</strong> pour
        choisir un nouveau mot de passe.
      </p>
      <ForgotForm />
    </>
  );
}
