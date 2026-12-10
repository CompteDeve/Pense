import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  if (!email) redirect("/mot-de-passe-oublie");
  return (
    <>
      <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-secondary text-2xl">📬</span>
      <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-navy">Vérifiez vos e-mails</h1>
      <p className="mt-2 text-muted-foreground">
        Si un compte existe pour <strong className="text-navy">{email}</strong>, nous avons envoyé un code à 6 chiffres.
        Il est valable 15 minutes.
      </p>
      <ResetForm email={email} />
    </>
  );
}
