"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarClockIcon, CalendarRangeIcon, ChevronRightIcon, ClipboardListIcon } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/translate-core";
import type { FeedItem, WeekKey, WeekRanges } from "@/lib/assignment-weeks";
import { cn } from "@/lib/utils";

type Filter = "all" | "last" | "this" | "next";

const FILTERS: { value: Filter; label: string; empty: string }[] = [
  { value: "all", label: msg("Toutes les dates"), empty: msg("Aucun devoir ici pour l'instant.") },
  { value: "last", label: msg("Semaine passée"), empty: msg("Aucun devoir à rendre la semaine passée.") },
  { value: "this", label: msg("Cette semaine"), empty: msg("Aucun devoir à rendre cette semaine.") },
  { value: "next", label: msg("Semaine prochaine"), empty: msg("Aucun devoir à rendre la semaine prochaine.") },
];

/** Ordre des groupes quand toutes les dates sont affichées : ce qui compte maintenant d'abord. */
const GROUPS: { week: WeekKey; label: string }[] = [
  { week: "this", label: msg("Cette semaine") },
  { week: "next", label: msg("Semaine prochaine") },
  { week: "later", label: msg("Plus tard") },
  { week: "last", label: msg("Semaine passée") },
  { week: "earlier", label: msg("Plus tôt") },
  { week: "none", label: msg("Sans date limite") },
];

function Row({ item, showSubject }: { item: FeedItem; showSubject: boolean }) {
  return (
    <li>
      <Link href={`/eleve/devoirs/${item.id}`} className="group flex items-center gap-3 px-4 py-3.5 transition hover:bg-muted/50 sm:gap-4 sm:px-5" data-testid="feed-item">
        <span className="grid size-10 shrink-0 place-items-center rounded-full" style={{ background: `${item.color}1A`, color: item.color }} aria-hidden>
          <ClipboardListIcon className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-navy group-hover:text-primary">{item.title}</span>
          {showSubject && (
            <span className="block truncate text-xs text-muted-foreground">
              {item.subject} · {item.className}
            </span>
          )}
          <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <CalendarClockIcon className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{item.dateLabel}</span>
          </span>
        </span>
        <StatusBadge status={item.status} closed={item.closed} />
        <ChevronRightIcon className="hidden size-4 shrink-0 text-muted-foreground sm:block rtl:-scale-x-100" aria-hidden />
      </Link>
    </li>
  );
}

/** Liste des devoirs de l'élève, avec un filtre par semaine (date limite). */
export function AssignmentFeed({
  items,
  ranges,
  showSubject = false,
  emptyText,
}: {
  items: FeedItem[];
  ranges: WeekRanges;
  showSubject?: boolean;
  /** Message quand la liste est vide (toutes les dates). */
  emptyText?: string;
}) {
  const t = useT();
  const [filter, setFilter] = useState<Filter>("all");
  const sorted = [...items].sort((a, b) => a.sort - b.sort);
  const count = (f: Filter) => (f === "all" ? items.length : items.filter((i) => i.week === f).length);
  const current = FILTERS.find((f) => f.value === filter)!;
  const groups =
    filter === "all"
      ? GROUPS.map((g) => ({ ...g, items: sorted.filter((i) => i.week === g.week) })).filter((g) => g.items.length)
      : [{ week: filter as WeekKey, label: "", items: sorted.filter((i) => i.week === filter) }];

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("Filtrer par semaine")}>
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            aria-pressed={filter === f.value}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition",
              filter === f.value ? "border-navy bg-navy text-white" : "border-border bg-white text-muted-foreground hover:border-navy/30 hover:text-navy",
            )}
            data-testid={`week-${f.value}`}
          >
            {t(f.label)}
            <span className={cn("text-xs tabular-nums", filter === f.value ? "text-white/70" : "text-muted-foreground/80")}>{count(f.value)}</span>
          </button>
        ))}
      </div>
      {filter !== "all" && (
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground" data-testid="week-range">
          <CalendarRangeIcon className="size-4 shrink-0" aria-hidden />
          {ranges[filter]}
        </p>
      )}

      {groups.length === 0 || groups[0].items.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-input bg-white px-6 py-12 text-center">
          <span className="grid size-11 place-items-center rounded-full bg-secondary text-primary">
            <ClipboardListIcon className="size-5" />
          </span>
          <p className="mt-3 text-sm text-muted-foreground">{filter === "all" && emptyText ? emptyText : t(current.empty)}</p>
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.week} className="grid grid-cols-1 gap-2" data-testid={`group-${g.week}`}>
            {g.label && (
              <h3 className="flex items-center gap-2 text-sm font-semibold text-navy">
                {t(g.label)}
                <span className="rounded-md bg-white px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground ring-1 ring-border tabular-nums">{g.items.length}</span>
              </h3>
            )}
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-white">
              {g.items.map((item) => (
                <Row key={item.id} item={item} showSubject={showSubject} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
