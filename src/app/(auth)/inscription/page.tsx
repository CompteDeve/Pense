import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { SignupForm } from "./signup-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Créer un compte") };
}

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const { role } = await searchParams;
  const t = await getT();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight text-navy">{t("Créer un compte")}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("Gratuit et rapide. Choisissez d'abord votre profil.")}</p>
      <SignupForm initialRole={role === "student" ? "student" : "teacher"} />
    </>
  );
}
