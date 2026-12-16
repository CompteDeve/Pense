import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ArrowLeftIcon, ChevronRightIcon, ExternalLinkIcon } from "lucide-react";
import { db, schema } from "@/lib/db";
import { requireStudent } from "@/lib/auth/session";
import { getI18n } from "@/lib/i18n/server";
import { getSubjectChapters } from "@/lib/chapters";
import { getEnrolledSubject, getStudentAssignments } from "@/lib/student";
import { assignmentStatus } from "@/lib/assignment-status";
import { resourceLabel, resourceType } from "@/lib/resource-type";
import { chapterHeading } from "@/lib/chapter-label";
import { EmptyState } from "@/components/prof/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { cn, formatBytes, formatDate } from "@/lib/utils";

type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ onglet?: string }> };

const isUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const student = await requireStudent();
  const { t } = await getI18n();
  const subject = isUuid(id) ? await getEnrolledSubject(id, student.id, t) : null;
  return { title: subject?.name ?? t("Matière") };
}

export default async function StudentSubjectPage({ params, searchParams }: Params) {
  const [{ id }, { onglet }] = await Promise.all([params, searchParams]);
  const student = await requireStudent();
  const { t, intl } = await getI18n();
  if (!isUuid(id)) notFound();
  const subject = await getEnrolledSubject(id, student.id, t);
  if (!subject) notFound();
  const tab = onglet === "devoirs" ? "devoirs" : "cours";

  const [chapters, resources, assignments] = await Promise.all([
    getSubjectChapters(subject.id),
    db.select().from(schema.resources).where(eq(schema.resources.subjectId, subject.id)).orderBy(asc(schema.resources.createdAt)),
    getStudentAssignments([subject.id], student.id),
  ]);
  const now = new Date();
  const tabs = [
    { value: "cours", label: t("Cours"), count: resources.length },
    { value: "devoirs", label: t("Devoirs"), count: assignments.length },
  ];

  return (
    <div className="grid grid-cols-1 gap-6">
      <Link href="/eleve" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-navy">
        <ArrowLeftIcon className="size-4 rtl:-scale-x-100" />
        {t("Mes matières")}
      </Link>

      <header className="overflow-hidden rounded-xl text-white" style={{ background: subject.color }}>
        <div className="px-6 py-6 sm:px-8 sm:py-8">
          <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">{subject.name}</h1>
          <p className="mt-1 text-sm text-white/85" data-testid="subject-placement">
            {subject.className}
            {subject.levelName && <> · {subject.levelName}</>}
          </p>
          <p className="mt-3 text-sm text-white/85">{t("Professeur : {name}", { name: subject.teacher })}</p>
          {subject.description && <p className="mt-2 max-w-2xl text-sm text-white/90">{subject.description}</p>}
        </div>
      </header>

      <nav className="flex gap-1 border-b border-border" aria-label={t("Sections")}>
        {tabs.map((x) => (
          <Link
            key={x.value}
            href={`/eleve/matieres/${subject.id}?onglet=${x.value}`}
            scroll={false}
            aria-current={tab === x.value ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition",
              tab === x.value ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-navy",
            )}
          >
            {x.label}
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">{x.count}</span>
          </Link>
        ))}
      </nav>

      {tab === "cours" ? (
        resources.length === 0 ? (
          <EmptyState title={t("Aucun cours pour l'instant")} text={t("Votre professeur n'a pas encore déposé de cours dans cette matière.")} />
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {chapters.map((c, index) => {
              const list = resources.filter((r) => r.chapterId === c.id);
              if (!list.length) return null;
              const label = chapterHeading(index, c.title, t);
              return (
                <section key={c.id} className="overflow-hidden rounded-xl border border-border bg-white" data-testid="chapter">
                  <div className="border-b border-border px-5 py-4">
                    <h2 className="text-base font-semibold text-navy" data-testid="chapter-heading">{label.heading}</h2>
                    {label.name && <p className="mt-0.5 font-medium text-foreground/80">{label.name}</p>}
                    {c.description && <p className="mt-1 text-sm text-muted-foreground">{c.description}</p>}
                  </div>
                  <ul className="divide-y divide-border">
                    {list.map((r) => {
                      const type = resourceType(r, t);
                      const href = r.kind === "link" ? r.url! : `/api/fichiers/${r.id}`;
                      return (
                        <li key={r.id}>
                          <a href={href} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-muted/50 sm:gap-4 sm:px-5" data-testid="resource">
                            <span className={cn("inline-flex h-10 w-9 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-semibold tracking-wide rtl:font-sans rtl:tracking-normal", type.tone)}>
                              {type.tag}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium text-navy">{r.title}</span>
                              <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                {r.description && <span className="line-clamp-1">{r.description}</span>}
                                {r.description && <span aria-hidden>·</span>}
                                {r.kind === "link" && <span>{resourceLabel(r, t)}</span>}
                                {r.sizeBytes != null && <span>{formatBytes(r.sizeBytes, t)}</span>}
                                <span aria-hidden>·</span>
                                <span>{formatDate(r.createdAt, false, intl)}</span>
                              </span>
                            </span>
                            <ExternalLinkIcon className="size-4 shrink-0 text-muted-foreground" />
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )
      ) : assignments.length === 0 ? (
        <EmptyState title={t("Aucun devoir pour l'instant")} text={t("Votre professeur n'a pas encore publié de devoir dans cette matière.")} />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-white">
          {assignments.map((a) => (
            <li key={a.id}>
              <Link href={`/eleve/devoirs/${a.id}`} className="flex items-center gap-3 px-4 py-4 transition hover:bg-muted/50 sm:px-5" data-testid="assignment-row">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-navy">{a.title}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {a.dueAt ? t("Pour le {date}", { date: formatDate(a.dueAt, true, intl) }) : t("Pas de date limite")}
                    {" · "}
                    {a.submittedAt
                      ? t("Rendu le {date}", { date: formatDate(a.submittedAt, true, intl) })
                      : t("Publié le {date}", { date: formatDate(a.createdAt, false, intl) })}
                  </span>
                </span>
                <StatusBadge status={assignmentStatus(a.dueAt, a.submittedAt, now)} />
                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground rtl:-scale-x-100" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
