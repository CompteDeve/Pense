import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VerifyCodeForm } from "./verify-code-form";
import { Rich } from "@/components/rich-text";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Vérifier le code") };
}

export default async function VerifyCodePage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  if (!email) redirect("/mot-de-passe-oublie");
  const t = await getT();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight text-navy">{t("Vérifiez vos e-mails")}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        <Rich
          strongClassName="text-navy"
          text={t("Si un compte existe pour <b>{email}</b>, nous avons envoyé un code à 6 chiffres. Il est valable 15 minutes.", { email })}
        />
      </p>
      <VerifyCodeForm email={email} />
    </>
  );
}
