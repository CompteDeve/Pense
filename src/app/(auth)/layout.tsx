import Link from "next/link";
import { Logo } from "@/components/brand/logo";

const POINTS = [
  "Des indices au lieu des réponses",
  "Les erreurs de toute la classe en un coup d'œil",
  "Un conseil concret pour le prochain cours",
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <aside className="hidden flex-col justify-between bg-navy p-12 text-white lg:flex">
        <Link href="/" aria-label="Pensa, accueil" className="w-fit">
          <Logo light />
        </Link>
        <div className="max-w-md">
          <h2 className="text-[40px] leading-[1.1] font-bold tracking-tight">
            Moins de copier-coller.
            <br />
            <span className="text-sky">Plus de compréhension.</span>
          </h2>
          <ol className="mt-10 grid border-t border-white/10">
            {POINTS.map((t, i) => (
              <li key={t} className="flex items-baseline gap-4 border-b border-white/10 py-4 text-blue-100/85">
                <span className="font-mono text-xs text-sky">0{i + 1}</span>
                {t}
              </li>
            ))}
          </ol>
        </div>
        <p className="text-xs text-blue-100/50">© {new Date().getFullYear()} Pensa — Projet Ryze Hacks 2026</p>
      </aside>
      <main className="flex flex-col bg-white">
        <div className="flex items-center border-b border-border px-5 py-4 lg:hidden">
          <Link href="/" aria-label="Pensa, accueil">
            <Logo />
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-12">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>
      </main>
    </div>
  );
}
