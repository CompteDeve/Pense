import Link from "next/link";
import { CheckCircle2Icon } from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-navy p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="bg-grid absolute inset-0" />
        <div className="absolute -bottom-40 -left-20 size-[520px] rounded-full bg-primary/35 blur-[120px]" />
        <Link href="/" className="relative">
          <Logo light />
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-4xl leading-tight font-extrabold tracking-tight">
            Moins de copier-coller.
            <br />
            <span className="text-sky">Plus de compréhension.</span>
          </h2>
          <ul className="mt-8 space-y-4 text-blue-100/85">
            {[
              "Des indices au lieu des réponses",
              "Les erreurs de toute la classe en un coup d'œil",
              "Un conseil de l'IA pour le prochain cours",
            ].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <CheckCircle2Icon className="size-5 text-sky" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-blue-100/85">
          <LogoMark className="size-10" />
          <p>
            « Tu as déplacé le +5 de l&apos;autre côté. <span className="font-semibold text-white">Que devient son signe ?</span> »
          </p>
        </div>
      </aside>
      <main className="flex flex-col bg-white">
        <div className="flex items-center justify-between p-5 lg:hidden">
          <Link href="/">
            <Logo />
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-10">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </main>
    </div>
  );
}
