import type { Metadata } from "next";
import Link from "next/link";
import { requireStudent } from "@/lib/auth/session";
import { getI18n } from "@/lib/i18n/server";
import { getStudentAssignments, getStudentSubjects } from "@/lib/student";
import type { AssignmentStatus } from "@/lib/assignment-status";
import { toFeedItems, weekRanges } from "@/lib/assignment-weeks";
import { AssignmentFeed } from "@/components/assignment-feed";
import { EmptyState, PageHeader } from "@/components/prof/page-parts";
import { msg } from "@/lib/i18n/translate-core";
import { cn } from "@/lib/utils";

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
  const all = await getStudentAssignments(
    subjects.map((s) => s.id),
    student.id,
  );
  const items = toFeedItems(all, subjectOf, t, intl, now);
  const filter = FILTERS.find((f) => f.value === filtre) ?? FILTERS[0];
  const list = items.filter((a) => filter.statuses.includes(a.status));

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
              {items.filter((a) => f.statuses.includes(a.status)).length}
            </span>
          </Link>
        ))}
      </nav>

      {subjects.length === 0 ? (
        <EmptyState title={t(filter.empty)} text={t("Rejoignez une matière avec le code donné par votre professeur.")} />
      ) : (
        <AssignmentFeed items={list} ranges={weekRanges(t, intl)} showSubject emptyText={t(filter.empty)} />
      )}
    </div>
  );
}
