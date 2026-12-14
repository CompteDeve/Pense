import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/lib/auth/session";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Créer un compte" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const { role } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight text-navy">Créer un compte</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Gratuit et rapide. Choisissez d&apos;abord votre profil.</p>
      <SignupForm initialRole={role === "student" ? "student" : "teacher"} />
    </>
  );
}
