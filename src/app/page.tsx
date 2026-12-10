import Link from "next/link";
import {
  ArrowRightIcon,
  BarChart3Icon,
  GraduationCapIcon,
  LightbulbIcon,
  PresentationIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { getCurrentUser, homeFor } from "@/lib/auth/session";

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <div className="min-h-dvh bg-white">
      {/* En-tête */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-navy/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/">
            <Logo light />
          </Link>
          <nav className="flex items-center gap-2">
            {user ? (
              <Button asChild>
                <Link href={homeFor(user.role)}>
                  Mon espace <ArrowRightIcon />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" className="text-white hover:bg-white/10 hover:text-white">
                  <Link href="/connexion">Se connecter</Link>
                </Button>
                <Button asChild>
                  <Link href="/inscription">Créer un compte</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div className="bg-grid absolute inset-0" />
        <div className="absolute -top-40 left-1/2 size-[640px] -translate-x-1/2 rounded-full bg-primary/30 blur-[120px]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 py-20 lg:grid-cols-[1.1fr_1fr] lg:py-28">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-sky">
              <SparklesIcon className="size-3.5" /> L&apos;IA au service de l&apos;école
            </span>
            <h1 className="mt-6 text-4xl leading-[1.08] font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              L&apos;IA qui fait <span className="text-sky">réfléchir</span>,<br /> pas copier.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-blue-100/80">
              Pensa guide l&apos;élève avec des indices au lieu de donner la réponse, et montre au professeur ce que
              sa classe n&apos;a pas compris.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/inscription?role=teacher">
                  Je suis professeur <ArrowRightIcon />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white">
                <Link href="/inscription?role=student">Je suis élève</Link>
              </Button>
            </div>
          </div>

          {/* Aperçu */}
          <div className="relative">
            <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 shadow-2xl backdrop-blur">
              <div className="rounded-2xl bg-white p-5 text-navy">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Exercice 1</p>
                <p className="mt-1 text-lg font-semibold">Trouve x : 2x + 5 = 13</p>
                <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                  Yanis : 2x = 13 + 5, donc x = 9
                </div>
                <div className="mt-3 flex gap-3 rounded-xl bg-secondary px-4 py-3 text-sm">
                  <LogoMark className="size-7 shrink-0" />
                  <p>
                    <span className="font-semibold">Indice 1 —</span> Tu as déplacé le +5 de l&apos;autre côté.
                    Que devient son signe ?
                  </p>
                </div>
                <div className="mt-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                  Yanis : 2x = 13 − 5 = 8, donc x = 4 ✓
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-white/10 p-4">
                  <p className="text-3xl font-extrabold text-white">64 %</p>
                  <p className="mt-1 text-blue-100/70">se trompent de signe</p>
                </div>
                <div className="rounded-2xl bg-primary p-4">
                  <p className="font-semibold">Conseil IA</p>
                  <p className="mt-1 text-blue-50/90">Revoir les signes 10 min demain.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Fonctionnalités */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-primary">Comment ça marche</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-navy">Deux espaces, un seul objectif : comprendre.</h2>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: PresentationIcon,
              title: "Le professeur crée",
              text: "Ses matières, ses cours (PDF, Word, vidéos) et ses devoirs. Chaque matière a un code unique à partager.",
            },
            {
              icon: LightbulbIcon,
              title: "L'élève réfléchit",
              text: "L'IA ne donne jamais la réponse : elle propose des indices, du plus petit au plus grand.",
            },
            {
              icon: BarChart3Icon,
              title: "Le professeur voit tout",
              text: "Erreurs fréquentes de la classe, élèves à aider et conseil de l'IA pour le prochain cours.",
            },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-border bg-white p-6 transition hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5">
              <span className="inline-flex size-11 items-center justify-center rounded-xl bg-secondary text-primary">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-5 text-lg font-bold text-navy">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 grid gap-5 rounded-3xl bg-secondary p-8 md:grid-cols-[auto_1fr_auto] md:items-center">
          <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-navy text-white">
            <ShieldCheckIcon className="size-6" />
          </span>
          <div>
            <h3 className="text-lg font-bold text-navy">Le professeur garde le contrôle</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              C&apos;est le professeur qui fixe les règles. L&apos;IA aide, elle ne remplace pas.
            </p>
          </div>
          <Button asChild variant="navy">
            <Link href="/inscription?role=teacher">
              <GraduationCapIcon /> Commencer gratuitement
            </Link>
          </Button>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-8 text-sm text-muted-foreground sm:flex-row">
          <Logo className="scale-90" />
          <p>© {new Date().getFullYear()} Pensa — Projet Ryze Hacks 2026</p>
        </div>
      </footer>
    </div>
  );
}
