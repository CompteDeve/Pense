"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";
import { draftTitle } from "@/lib/draft-title";
import { msg } from "@/lib/i18n/translate-core";

type DraftItem = { id: string; title: string; updatedAt: Date; subjectColor: string | null };

/** Regroupe les discussions comme ChatGPT : Aujourd'hui, 7 derniers jours, Plus ancien. */
function groups(drafts: DraftItem[]) {
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const week = startToday - 6 * 24 * 3600 * 1000;
  const out: { label: string; items: DraftItem[] }[] = [
    { label: msg("Aujourd'hui"), items: [] },
    { label: msg("7 derniers jours"), items: [] },
    { label: msg("Plus ancien"), items: [] },
  ];
  for (const d of drafts) {
    const t = new Date(d.updatedAt).getTime();
    out[t >= startToday ? 0 : t >= week ? 1 : 2].items.push(d);
  }
  return out.filter((g) => g.items.length);
}

/** Dans le menu mobile, un clic sur un lien ferme le menu. */
function Wrap({ inSheet, children }: { inSheet: boolean; children: React.ReactElement }) {
  return inSheet ? <SheetClose asChild>{children}</SheetClose> : children;
}

export function AssistantHistory({ drafts, inSheet = false }: { drafts: DraftItem[]; inSheet?: boolean }) {
  const pathname = usePathname();
  const t = useT();

  return (
    <div className="flex h-full flex-col">
      <div className="p-3">
        <Wrap inSheet={inSheet}>
          <Link
            href="/prof/assistant"
            className={cn(
              "flex h-10 items-center rounded-lg px-3 text-sm font-semibold transition-colors",
              pathname === "/prof/assistant" ? "bg-white text-navy shadow-xs ring-1 ring-border" : "text-navy hover:bg-white",
            )}
          >
            {t("Nouveau chat")}
          </Link>
        </Wrap>
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-4" aria-label={t("Discussions précédentes")}>
        {drafts.length === 0 ? (
          <p className="px-3 pt-2 text-xs leading-relaxed text-muted-foreground">{t("Vos discussions avec l'IA apparaîtront ici.")}</p>
        ) : (
          groups(drafts).map((g) => (
            <div key={g.label} className="mt-3 first:mt-1">
              <p className="px-3 pb-1.5 text-xs font-medium text-muted-foreground">{t(g.label)}</p>
              <ul className="grid grid-cols-1 gap-0.5">
                {g.items.map((d) => {
                  const active = pathname === `/prof/assistant/${d.id}`;
                  return (
                    <li key={d.id}>
                      <Wrap inSheet={inSheet}>
                        <Link
                          href={`/prof/assistant/${d.id}`}
                          aria-current={active ? "page" : undefined}
                          title={draftTitle(d.title, t)}
                          className={cn(
                            "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                            active ? "bg-white font-medium text-navy shadow-xs ring-1 ring-border" : "text-foreground/80 hover:bg-white hover:text-navy",
                          )}
                        >
                          {d.subjectColor && <span className="size-1.5 shrink-0 rounded-full" style={{ background: d.subjectColor }} aria-hidden />}
                          <span className="truncate">{draftTitle(d.title, t)}</span>
                        </Link>
                      </Wrap>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </nav>
    </div>
  );
}

export function AssistantMobileBar({ drafts }: { drafts: DraftItem[] }) {
  const t = useT();
  return (
    <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-3 lg:hidden">
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="ghost" size="sm">
            {t("Discussions ({n})", { n: drafts.length })}
          </Button>
        </SheetTrigger>
        <SheetContent className="bg-muted">
          <AssistantHistory drafts={drafts} inSheet />
        </SheetContent>
      </Sheet>
      <Button asChild variant="outline" size="sm">
        <Link href="/prof/assistant">{t("Nouveau chat")}</Link>
      </Button>
    </div>
  );
}
