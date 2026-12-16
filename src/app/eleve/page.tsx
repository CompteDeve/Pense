import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenIcon, ClipboardListIcon } from "lucide-react";
import { requireStudent } from "@/lib/auth/session";
import { PageHeader, EmptyState } from "@/components/prof/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { getI18n } from "@/lib/i18n/server";
import { getStudentAssignments, getStudentSubjects } from "@/lib/student";
import { assignmentStatus } from "@/lib/assignment-status";
import { formatDate } from "@/lib/utils";
import { JoinDialog } from "./join-dialog";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t("Mes matières") };
}

export default async function StudentHome() {
  const student = await requireStudent();
  const { t, intl } = await getI18n();
  const subjects = await getStudentSubjects(student.id, t);
  const assignments = await getStudentAssignments(
    subjects.map((s) => s.id),
    student.id,
  );
  const now = new Date();
  const subjectOf = new Map(subjects.map((s) => [s.id, s]));
  // Devoirs pas encore rendus : les plus urgents d'abord (ceux sans date limite à la fin)
  const pending = assignments
    .filter((a) => !a.submittedAt)
    .sort((a, b) => (a.dueAt?.getTime() ?? Infinity) - (b.dueAt?.getTime() ?? Infinity))
    .slice(0, 6);

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow={t("Salut, {name}", { name: student.username })}
        title={t("Mes matières")}
        description={t("Rejoignez une matière avec le code donné par votre professeur.")}
        actions={<JoinDialog />}
      />

      {subjects.length === 0 ? (
        <EmptyState
          title={t("Vous n'avez encore rejoint aucune matière.")}
          text={t("Demandez le code d'invitation à votre professeur, puis cliquez sur « Rejoindre une matière ».")}
        />
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="subject-cards">
          {subjects.map((s) => (
            <li key={s.id}>
              <Link
                href={`/eleve/matieres/${s.id}`}
                className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-white transition hover:border-primary/40 hover:shadow-sm"
                data-testid="subject-card"
              >
                <div className="px-5 pt-5 pb-4 text-white" style={{ background: s.color }}>
                  <p className="truncate text-lg font-semibold group-hover:underline">{s.name}</p>
                  <p className="mt-0.5 truncate text-sm text-white/85" data-testid="subject-placement">
                    {s.className}
                    {s.levelName && <> · {s.levelName}</>}
                  </p>
                  <p className="mt-2 truncate text-xs text-white/80">{s.teacher}</p>
                </div>
                <div className="flex flex-1 flex-col gap-3 px-5 py-4">
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <BookOpenIcon className="size-4" />
                      {t("{n} cours", { n: s.resources })}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ClipboardListIcon className="size-4" />
                      {t("{n} devoirs", { n: s.assignments })}
                    </span>
                  </div>
                  <div className="mt-auto flex flex-wrap gap-2 text-xs font-semibold">
                    {s.missing > 0 && (
                      <span className="rounded-md bg-red-50 px-2 py-0.5 text-red-700 ring-1 ring-red-600/15 ring-inset">{t("{n} manquant(s)", { n: s.missing })}</span>
                    )}
                    {s.todo - s.missing > 0 && (
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-700 ring-1 ring-blue-600/15 ring-inset">{t("{n} à faire", { n: s.todo - s.missing })}</span>
                    )}
                    {s.todo === 0 && s.assignments > 0 && (
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-700 ring-1 ring-emerald-600/15 ring-inset">{t("Tout est rendu")}</span>
                    )}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {pending.length > 0 && (
        <section className="grid grid-cols-1 gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-navy">{t("Devoirs à rendre")}</h2>
            <Link href="/eleve/devoirs" className="text-sm font-medium text-primary hover:underline">
              {t("Voir tous mes devoirs")}
            </Link>
          </div>
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-white">
            {pending.map((a) => {
              const s = subjectOf.get(a.subjectId);
              return (
                <li key={a.id}>
                  <Link href={`/eleve/devoirs/${a.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-muted/50 sm:px-5">
                    <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: s?.color }} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-navy">{a.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {s?.name}
                        {" · "}
                        {a.dueAt ? t("Pour le {date}", { date: formatDate(a.dueAt, true, intl) }) : t("Pas de date limite")}
                      </span>
                    </span>
                    <StatusBadge status={assignmentStatus(a.dueAt, a.submittedAt, now)} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
