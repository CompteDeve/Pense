import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getValidReset } from "@/lib/auth/reset";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

export default async function ResetPage() {
  // On arrive ici seulement après avoir entré le bon code.
  if (!(await getValidReset())) redirect("/mot-de-passe-oublie");
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight text-navy">Nouveau mot de passe</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Code vérifié. Choisissez maintenant votre nouveau mot de passe.</p>
      <ResetForm />
    </>
  );
}
