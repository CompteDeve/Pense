import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { requireStudent } from "@/lib/auth/session";
import { getI18n } from "@/lib/i18n/server";
import { getStudentAssignments, getStudentSubjects } from "@/lib/student";
import { assignmentStatus, type AssignmentStatus } from "@/lib/assignment-status";
import { EmptyState, PageHeader } from "@/components/prof/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { msg } from "@/lib/i18n/translate-core";
import { cn, formatDate } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t("Mes devoirs") };
}

const FILTERS: { value: string; label: string; empty: string; statuses: AssignmentStatus[] }[] = [
  { value: "a-faire", label: msg("À faire"), empty: msg("Rien à faire pour l'instant"), statuses: ["todo"] },
  { value: "manquants", label: msg("Manquants"), empty: msg("Aucun devoir manquant"), statuses: ["missing"] },
  { value: "rendus", label: msg("Rendus"), empty: msg("Aucun devoir rendu pour l'instant"), statuses: ["done", "late"] },
];

/** Tous les devoirs de l'élève, dans toutes ses matières, rangés par statut (comme Google Classroom). */
export default async function StudentAssignmentsPage({ searchParams }: { searchParams: Promise<{ filtre?: string }> }) {
  const { filtre } = await searchParams;
  const student = await requireStudent();
  const { t, intl } = await getI18n();
  const subjects = await getStudentSubjects(student.id, t);
  const subjectOf = new Map(subjects.map((s) => [s.id, s]));
  const now = new Date();
  const all = (
    await getStudentAssignments(
      subjects.map((s) => s.id),
      student.id,
    )
  ).map((a) => ({ ...a, status: assignmentStatus(a.dueAt, a.submittedAt, now) }));
  const filter = FILTERS.find((f) => f.value === filtre) ?? FILTERS[0];
  const list = all
    .filter((a) => filter.statuses.includes(a.status))
    .sort((a, b) =>
      filter.statuses.includes("done")
        ? (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0)
        : (a.dueAt?.getTime() ?? Infinity) - (b.dueAt?.getTime() ?? Infinity),
    );

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={t("Mes devoirs")} description={t("Tous vos devoirs, dans toutes vos matières.")} />

      <nav className="flex gap-1 overflow-x-auto border-b border-border" aria-label={t("Filtrer")}>
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={`/eleve/devoirs?filtre=${f.value}`}
            scroll={false}
            aria-current={filter.value === f.value ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition",
              filter.value === f.value ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-navy",
            )}
            data-testid={`filter-${f.value}`}
          >
            {t(f.label)}
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
              {all.filter((a) => f.statuses.includes(a.status)).length}
            </span>
          </Link>
        ))}
      </nav>

      {list.length === 0 ? (
        <EmptyState
          title={t(filter.empty)}
          text={t(subjects.length ? "Les nouveaux devoirs de vos professeurs apparaîtront ici." : "Rejoignez une matière avec le code donné par votre professeur.")}
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-white" data-testid="my-assignments">
          {list.map((a) => {
            const s = subjectOf.get(a.subjectId);
            return (
              <li key={a.id}>
                <Link href={`/eleve/devoirs/${a.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-muted/50 sm:px-5" data-testid="my-assignment">
                  <span className="h-10 w-1 shrink-0 rounded-full" style={{ background: s?.color }} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-navy">{a.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {s?.name} · {s?.className}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {a.submittedAt
                        ? t("Rendu le {date}", { date: formatDate(a.submittedAt, true, intl) })
                        : a.dueAt
                          ? t("Pour le {date}", { date: formatDate(a.dueAt, true, intl) })
                          : t("Pas de date limite")}
                    </span>
                  </span>
                  <StatusBadge status={a.status} />
                  <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground rtl:-scale-x-100" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
