import type { Metadata } from "next";
import { ForgotForm } from "./forgot-form";
import { Rich } from "@/components/rich-text";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Mot de passe oublié") };
}

export default async function ForgotPage() {
  const t = await getT();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight text-navy">{t("Mot de passe oublié ?")}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        <Rich
          strongClassName="text-navy"
          text={t("Entrez votre adresse e-mail. Nous vous enverrons un <b>code à 6 chiffres</b> pour choisir un nouveau mot de passe.")}
        />
      </p>
      <ForgotForm />
    </>
  );
}
