import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reinitialise?: string; inscrit?: string; email?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const { reinitialise, inscrit, email } = await searchParams;
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight text-navy">Bon retour 👋</h1>
      <p className="mt-2 text-muted-foreground">Connectez-vous pour retrouver votre espace.</p>
      <LoginForm resetDone={reinitialise === "1"} signedUp={inscrit === "1"} defaultIdentifier={email} />
    </>
  );
}
