import Link from "next/link";
import { msg } from "@/lib/i18n/translate-core";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { getT } from "@/lib/i18n/server";

const POINTS = [
  msg("Des indices au lieu des réponses"),
  msg("Les erreurs de toute la classe en un coup d'œil"),
  msg("Un conseil de l'IA pour le prochain cours"),
];

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <aside className="hidden flex-col justify-between bg-navy p-12 text-white lg:flex">
        <Link href="/" aria-label={t("Pensa, accueil")} className="w-fit">
          <Logo light />
        </Link>
        <div className="max-w-md">
          <h2 className="text-[40px] leading-[1.1] font-bold tracking-tight">
            {t("Moins de copier-coller.")}
            <br />
            <span className="text-sky">{t("Plus de compréhension.")}</span>
          </h2>
          <ol className="mt-10 grid border-t border-white/10">
            {POINTS.map((p, i) => (
              <li key={p} className="flex items-baseline gap-4 border-b border-white/10 py-4 text-blue-100/85">
                <span className="font-mono text-xs text-sky">0{i + 1}</span>
                {t(p)}
              </li>
            ))}
          </ol>
        </div>
        <div />
      </aside>
      <main className="flex flex-col bg-white">
        <div className="flex items-center justify-between border-b border-border px-5 py-3 lg:justify-end lg:border-b-0">
          <Link href="/" aria-label={t("Pensa, accueil")} className="lg:hidden">
            <Logo />
          </Link>
          <LanguageSwitcher />
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-12">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>
      </main>
    </div>
  );
}
