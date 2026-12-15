import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";

export default async function NotFound() {
  const t = await getT();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-muted px-5 text-center">
      <LogoMark className="size-16" />
      <h1 className="text-2xl font-bold tracking-tight text-navy">{t("Page introuvable")}</h1>
      <p className="text-muted-foreground">{t("Cette page n'existe pas ou vous n'y avez pas accès.")}</p>
      <Button asChild>
        <Link href="/">{t("Retour à l'accueil")}</Link>
      </Button>
    </div>
  );
}
