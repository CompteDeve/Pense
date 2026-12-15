import Link from "next/link";
import { msg } from "@/lib/i18n/translate-core";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { getCurrentUser, homeFor } from "@/lib/auth/session";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { getT } from "@/lib/i18n/server";

const STEPS = [
  {
    n: "01",
    title: msg("Le professeur crée"),
    text: msg("Ses matières, ses cours (PDF, Word, vidéos) et ses devoirs. Chaque matière a un code unique à partager."),
  },
  {
    n: "02",
    title: msg("L'élève réfléchit"),
    text: msg("L'IA ne donne jamais la réponse : elle propose des indices, du plus petit au plus grand."),
  },
  {
    n: "03",
    title: msg("Le professeur voit tout"),
    text: msg("Erreurs fréquentes de la classe, élèves à aider et conseil de l'IA pour le prochain cours."),
  },
];

export default async function HomePage() {
  const user = await getCurrentUser();
  const t = await getT();

  return (
    <div className="min-h-dvh bg-white">
      {/* En-tête */}
      <header className="sticky top-0 z-30 border-b border-border bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label={t("Pensa, accueil")}>
            <Logo />
          </Link>
          <nav className="flex items-center gap-1 sm:gap-1.5">
            <LanguageSwitcher />
            {user ? (
              <Button asChild>
                <Link href={homeFor(user.role)}>{t("Mon espace")}</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" className="hidden sm:inline-flex">
                  <Link href="/connexion">{t("Se connecter")}</Link>
                </Button>
                <Button asChild>
                  <Link href="/inscription">{t("Créer un compte")}</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Présentation */}
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-16 lg:grid-cols-[1fr_1.05fr] lg:py-24">
          <div>
            <p className="text-sm font-medium text-primary">{t("L'IA au service de l'école")}</p>
            <h1 className="mt-4 text-4xl leading-[1.05] font-bold tracking-tight text-navy sm:text-5xl lg:text-[56px]">
              {t("L'IA qui fait")} <span className="text-primary">{t("réfléchir")}</span>{t(", pas copier.")}
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">
              {t("Pensa guide l'élève avec des indices au lieu de donner la réponse, et montre au professeur ce que sa classe n'a pas compris.")}
            </p>
          </div>

          {/* Aperçu */}
          <div className="rounded-2xl border border-border bg-muted p-3 sm:p-4">
            <div className="rounded-xl border border-border bg-white p-5">
              <p className="text-xs font-medium text-muted-foreground">{t("Exercice 1")}</p>
              <p className="mt-1 text-lg font-semibold text-navy">{t("Trouve x :")} <bdi dir="ltr">2x + 5 = 13</bdi></p>
              <div className="mt-4 grid gap-2.5 text-sm">
                <div className="rounded-lg border-s-2 border-red-500 bg-red-50 px-4 py-3 text-red-700">
                  Yanis : <bdi dir="ltr">2x = 13 + 5</bdi>, {t("donc")} <bdi dir="ltr">x = 9</bdi>
                </div>
                <div className="rounded-lg border-s-2 border-emerald-500 bg-emerald-50 px-4 py-3 text-emerald-700">
                  Yanis : <bdi dir="ltr">2x = 13 − 5 = 8</bdi>, {t("donc")} <bdi dir="ltr">x = 4</bdi>
                </div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:mt-4 sm:gap-4">
              <div className="rounded-xl border border-border bg-white p-4">
                <p className="text-3xl font-semibold tracking-tight text-navy tabular-nums">64 %</p>
                <p className="mt-1 text-sm text-muted-foreground">{t("se trompent de signe")}</p>
                <div className="mt-3 h-1.5 rounded-full bg-muted">
                  <div className="h-full w-[64%] rounded-full bg-navy" />
                </div>
              </div>
              <div className="rounded-xl bg-navy p-4 text-white">
                <p className="text-sm font-semibold">{t("Conseil IA")}</p>
                <p className="mt-1 text-sm leading-relaxed text-blue-100/80">{t("Revoir les signes 10 min demain.")}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Comment ça marche */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-primary">{t("Comment ça marche")}</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy">{t("Deux espaces, un seul objectif : comprendre.")}</h2>
        </div>
        <ol className="mt-12 grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="bg-white p-7">
              <span className="font-mono text-sm font-semibold text-primary">{s.n}</span>
              <h3 className="mt-4 text-lg font-semibold text-navy">{t(s.title)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(s.text)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Appel à l'action */}
      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-navy px-8 py-10 md:flex-row md:items-center md:px-12">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-white">{t("Le professeur garde le contrôle")}</h2>
            <p className="mt-2 text-blue-100/75">
              {t("C'est le professeur qui fixe les règles. L'IA aide, elle ne remplace pas.")}
            </p>
          </div>
          <Button asChild size="lg" className="bg-white text-navy hover:bg-blue-50">
            <Link href="/inscription?role=teacher">{t("Commencer gratuitement")}</Link>
          </Button>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-5 py-8 text-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} Pensa — {t("Projet Ryze Hacks 2026")}</p>
        </div>
      </footer>
    </div>
  );
}
