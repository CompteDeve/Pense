"use client";

import Link from "next/link";
import { MenuIcon, SquarePenIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";
import { draftTitle } from "@/lib/draft-title";

type DraftItem = { id: string; title: string; updatedAt: Date; subjectId: string | null; subjectName: string | null; subjectColor: string | null };

/** Les discussions rangées par matière : la matière utilisée le plus récemment en premier. */
function groups(drafts: DraftItem[]) {
  const out = new Map<string, { key: string; name: string | null; color: string | null; items: DraftItem[] }>();
  for (const d of drafts) {
    const key = d.subjectId ?? "none";
    if (!out.has(key)) out.set(key, { key, name: d.subjectName, color: d.subjectColor, items: [] });
    out.get(key)!.items.push(d);
  }
  return [...out.values()];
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
            data-testid="new-chat"
            className={cn(
              "flex h-10 items-center rounded-lg px-3 text-sm font-semibold transition-colors",
              pathname === "/prof/assistant" ? "bg-white text-navy shadow-xs ring-1 ring-border" : "text-navy hover:bg-white",
            )}
          >
            <SquarePenIcon className="me-2.5 size-4" aria-hidden />
            {t("Nouveau chat")}
          </Link>
        </Wrap>
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-4" aria-label={t("Récents")} data-testid="recent-chats">
        <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">{t("Récents")}</p>
        {drafts.length === 0 ? (
          <p className="px-3 pt-2 text-xs leading-relaxed text-muted-foreground">{t("Vos discussions avec l'IA apparaîtront ici.")}</p>
        ) : (
          groups(drafts).map((g) => (
            <div key={g.key} className="mt-4 first:mt-1" data-testid="chat-group">
              <p className="flex items-center gap-2 px-3 pb-1.5 text-xs font-semibold text-navy">
                <span className="size-2 shrink-0 rounded-full" style={{ background: g.color ?? "#CBD5E1" }} aria-hidden />
                <span className="truncate">{g.name ?? t("Sans matière")}</span>
              </p>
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
                            "block truncate rounded-lg px-3 py-2 ps-7 text-sm transition-colors",
                            active ? "bg-white font-medium text-navy shadow-xs ring-1 ring-border" : "text-foreground/80 hover:bg-white hover:text-navy",
                          )}
                        >
                          {draftTitle(d.title, t)}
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
    <div className="flex h-12 shrink-0 items-center border-b border-border px-3 lg:hidden">
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="ghost" size="sm" data-testid="chats-menu">
            <MenuIcon />
            {t("Discussions ({n})", { n: drafts.length })}
          </Button>
        </SheetTrigger>
        <SheetContent className="bg-muted">
          <AssistantHistory drafts={drafts} inSheet />
        </SheetContent>
      </Sheet>
    </div>
  );
}
