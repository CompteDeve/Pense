import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { getCurrentUser, homeFor } from "@/lib/auth/session";

const STEPS = [
  {
    n: "01",
    title: "Le professeur prépare",
    text: "Il crée ses matières, dépose ses cours (PDF, Word, vidéos) et publie ses devoirs. Chaque matière a un code unique à partager.",
  },
  {
    n: "02",
    title: "L'élève réfléchit",
    text: "Pendant le devoir, l'IA ne donne jamais la réponse. Elle propose des indices, du plus petit au plus grand.",
  },
  {
    n: "03",
    title: "Le professeur voit tout",
    text: "Les erreurs fréquentes de la classe, les élèves à aider, et ce qu'il faut revoir au prochain cours.",
  },
];

const TEACHER = [
  "Matières avec un code unique, comme une classe en ligne",
  "Cours et devoirs au même endroit",
  "Les erreurs de toute la classe en un coup d'œil",
  "Un conseil concret pour le prochain cours",
];

const STUDENT = [
  "Rejoindre une matière avec un simple code",
  "Lire les cours de son professeur",
  "Des indices au lieu des réponses toutes faites",
  "Apprendre à trouver seul, pas à copier",
];

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <div className="min-h-dvh bg-white">
      {/* En-tête */}
      <header className="sticky top-0 z-30 border-b border-border bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label="Pensa, accueil">
            <Logo />
          </Link>
          <nav className="flex items-center gap-1.5">
            {user ? (
              <Button asChild>
                <Link href={homeFor(user.role)}>Mon espace</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost">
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

      {/* Présentation */}
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-16 lg:grid-cols-[1fr_1.05fr] lg:py-24">
          <div>
            <p className="text-sm font-medium text-primary">Pour les professeurs et leurs élèves</p>
            <h1 className="mt-4 text-4xl leading-[1.05] font-bold tracking-tight text-navy sm:text-5xl lg:text-[56px]">
              L&apos;IA qui fait <span className="text-primary">réfléchir</span>, pas copier.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">
              Pensa guide l&apos;élève avec des indices au lieu de donner la réponse, et montre au professeur ce que sa
              classe n&apos;a pas compris.
            </p>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-border pt-6">
              {[
                ["0", "réponse donnée par l'IA"],
                ["1", "code par matière"],
                ["2", "espaces : prof et élève"],
              ].map(([n, l]) => (
                <div key={l}>
                  <dt className="sr-only">{l}</dt>
                  <dd className="text-3xl font-bold tracking-tight text-navy tabular-nums">{n}</dd>
                  <dd className="mt-1 text-xs leading-snug text-muted-foreground">{l}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Aperçu du produit */}
          <div className="relative">
            <div className="rounded-2xl border border-border bg-muted p-3 sm:p-4">
              <div className="rounded-xl border border-border bg-white">
                <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-navy">Mathématiques · 3e B</p>
                    <p className="text-xs text-muted-foreground">Devoir : équations du premier degré</p>
                  </div>
                  <span className="rounded-md bg-secondary px-2 py-1 font-mono text-[11px] font-semibold tracking-wider text-accent-foreground">
                    MAT-7K3QX9
                  </span>
                </div>

                <div className="grid gap-5 p-5">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Erreurs fréquentes de la classe</p>
                    <div className="mt-3 grid gap-3">
                      {[
                        ["Changement de signe", 64, "bg-navy"],
                        ["Priorité des opérations", 28, "bg-primary"],
                        ["Division par le coefficient", 12, "bg-sky"],
                      ].map(([label, pct, color]) => (
                        <div key={label as string}>
                          <div className="flex items-baseline justify-between text-sm">
                            <span className="text-foreground">{label}</span>
                            <span className="font-semibold text-navy tabular-nums">{pct} %</span>
                          </div>
                          <div className="mt-1.5 h-1.5 rounded-full bg-muted">
                            <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-border p-3.5">
                      <p className="text-xs font-medium text-muted-foreground">À aider en priorité</p>
                      <div className="mt-2.5 grid gap-2">
                        {[
                          ["AD", "Adam", "4 indices / exercice"],
                          ["LI", "Lina", "38 % de réussite"],
                        ].map(([i, n, r]) => (
                          <div key={n} className="flex items-center gap-2.5">
                            <span className="inline-flex size-7 items-center justify-center rounded-full bg-red-50 text-[10px] font-semibold text-red-700">
                              {i}
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-medium text-navy">{n}</span>
                              <span className="block truncate text-[11px] text-muted-foreground">{r}</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-lg bg-navy p-3.5 text-white">
                      <p className="text-xs font-medium text-sky">Pour demain</p>
                      <p className="mt-2 text-sm leading-relaxed text-blue-50">
                        Revoir 10 minutes le changement de signe, avec 2 exemples au tableau.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Comment ça marche */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-primary">Comment ça marche</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy">Deux espaces, un seul objectif : comprendre.</h2>
        </div>
        <ol className="mt-12 grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="bg-white p-7">
              <span className="font-mono text-sm font-semibold text-primary">{s.n}</span>
              <h3 className="mt-4 text-lg font-semibold text-navy">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Pour qui */}
      <section className="border-y border-border bg-muted">
        <div className="mx-auto grid max-w-6xl gap-5 px-5 py-20 md:grid-cols-2">
          {[
            { title: "Pour le professeur", items: TEACHER },
            { title: "Pour l'élève", items: STUDENT },
          ].map((col) => (
            <div key={col.title} className="rounded-xl border border-border bg-white p-7">
              <h3 className="text-lg font-semibold text-navy">{col.title}</h3>
              <ul className="mt-5 grid gap-3.5">
                {col.items.map((t) => (
                  <li key={t} className="flex gap-3 text-sm text-foreground">
                    <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Appel à l'action */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-navy px-8 py-10 md:flex-row md:items-center md:px-12">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-white">Le professeur garde le contrôle.</h2>
            <p className="mt-2 text-blue-100/75">C&apos;est lui qui fixe les règles. L&apos;IA aide, elle ne remplace pas.</p>
          </div>
          <Button asChild size="lg" className="bg-white text-navy hover:bg-blue-50">
            <Link href="/inscription?role=teacher">Commencer gratuitement</Link>
          </Button>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-5 py-8 text-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} Pensa — Projet Ryze Hacks 2026</p>
        </div>
      </footer>
    </div>
  );
}
