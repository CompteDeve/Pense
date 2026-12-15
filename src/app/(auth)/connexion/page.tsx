import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Connexion") };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reinitialise?: string; inscrit?: string; email?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const { reinitialise, inscrit, email } = await searchParams;
  const t = await getT();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight text-navy">{t("Bon retour")}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("Connectez-vous pour retrouver votre espace.")}</p>
      <LoginForm resetDone={reinitialise === "1"} signedUp={inscrit === "1"} defaultIdentifier={email} />
    </>
  );
}
