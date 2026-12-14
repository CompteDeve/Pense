import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VerifyCodeForm } from "./verify-code-form";

export const metadata: Metadata = { title: "Vérifier le code" };

export default async function VerifyCodePage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  if (!email) redirect("/mot-de-passe-oublie");
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight text-navy">Vérifiez vos e-mails</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Si un compte existe pour <strong className="text-navy">{email}</strong>, nous avons envoyé un code à 6 chiffres.
        Il est valable 15 minutes.
      </p>
      <VerifyCodeForm email={email} />
    </>
  );
}
