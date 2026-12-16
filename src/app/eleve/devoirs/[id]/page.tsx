import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, CheckIcon, ExternalLinkIcon, PaperclipIcon, XIcon } from "lucide-react";
import { requireStudent } from "@/lib/auth/session";
import { getI18n } from "@/lib/i18n/server";
import { getStudentAssignment } from "@/lib/student";
import { assignmentStatus } from "@/lib/assignment-status";
import { StatusBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/utils";
import { AssignmentWork } from "./assignment-work";
import { ExerciseFile } from "./exercise-file";

type Params = { params: Promise<{ id: string }> };

const isUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const student = await requireStudent();
  const a = isUuid(id) ? await getStudentAssignment(id, student.id) : null;
  return { title: a?.title ?? (await getI18n()).t("Devoir") };
}

export default async function StudentAssignmentPage({ params }: Params) {
  const { id } = await params;
  const student = await requireStudent();
  if (!isUuid(id)) notFound();
  const a = await getStudentAssignment(id, student.id);
  if (!a) notFound();
  const { t, intl } = await getI18n();
  const now = new Date();
  const status = assignmentStatus(a.dueAt, a.submission?.submittedAt ?? null, now);
  const answered = a.exercises.filter((e) => e.answer);
  const correct = answered.filter((e) => e.answer?.isCorrect).length;

  return (
    <div className="grid grid-cols-1 gap-6">
      <Link href={`/eleve/matieres/${a.subjectId}?onglet=devoirs`} className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-navy">
        <ArrowLeftIcon className="size-4 rtl:-scale-x-100" />
        {a.subjectName}
      </Link>

      <header className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-white p-5 sm:p-6" style={{ borderTop: `4px solid ${a.subjectColor}` }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-navy sm:text-2xl">{a.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {a.dueAt ? t("Pour le {date}", { date: formatDate(a.dueAt, true, intl) }) : t("Pas de date limite")}
              {" · "}
              {t("Publié le {date}", { date: formatDate(a.createdAt, false, intl) })}
            </p>
          </div>
          <StatusBadge status={status} className="text-sm" />
        </div>
        {a.instructions && <p className="rounded-lg bg-muted px-4 py-3 text-sm whitespace-pre-line text-foreground/80">{a.instructions}</p>}
        {a.file && (
          <a
            href={`/api/devoirs/fichiers/${a.file.id}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5 transition hover:border-primary/40 hover:bg-secondary/40"
            data-testid="assignment-file"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-md bg-secondary text-primary">
              <PaperclipIcon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-muted-foreground">{t("Fichier du devoir")}</span>
              <span className="block truncate text-sm font-medium text-navy">{a.file.fileName}</span>
            </span>
            <ExternalLinkIcon className="size-4 text-muted-foreground" />
          </a>
        )}
      </header>

      {a.submission ? (
        <section className="grid grid-cols-1 gap-4" data-testid="submitted">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white p-5">
            <div>
              <p className="font-semibold text-navy">{t("Devoir rendu le {date}", { date: formatDate(a.submission.submittedAt, true, intl) })}</p>
              {answered.length > 0 && (
                <p className="mt-0.5 text-sm text-muted-foreground" data-testid="score">
                  {t("{correct}/{total} exercices réussis", { correct, total: answered.length })}
                </p>
              )}
            </div>
            {a.submission.hasFile && (
              <a
                href={`/api/rendus/fichiers/${a.submission.id}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex max-w-full items-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-medium text-navy hover:border-primary/40"
                data-testid="work-file"
              >
                <PaperclipIcon className="size-4 shrink-0" />
                <span className="truncate">{a.submission.fileName}</span>
              </a>
            )}
          </div>
          {a.exercises.length > 0 && (
            <ol className="grid grid-cols-1 gap-3">
              {a.exercises.map((e) => (
                <li key={e.id} className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-white p-4 sm:p-5">
                  <div className="flex gap-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-primary tabular-nums">{e.position}</span>
                    <div className="min-w-0 flex-1 pt-0.5">
                      {e.statement && <p className="whitespace-pre-line text-foreground">{e.statement}</p>}
                      {e.file && <ExerciseFile file={e.file} />}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg bg-muted px-4 py-3">
                    <p className="min-w-0 text-sm whitespace-pre-line">
                      <span className="text-muted-foreground">{t("Votre réponse :")}</span> {e.answer?.answer || "—"}
                    </p>
                    {e.answer &&
                      (e.answer.isCorrect ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                          <CheckIcon className="size-3.5" />
                          {t("Juste")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                          <XIcon className="size-3.5" />
                          {t("À revoir")}
                        </span>
                      ))}
                  </div>
                  {e.hints.length > 0 && <p className="text-xs text-muted-foreground">{t("{n} indice(s) utilisé(s)", { n: e.hints.length })}</p>}
                </li>
              ))}
            </ol>
          )}
        </section>
      ) : (
        <AssignmentWork
          assignmentId={a.id}
          maxHints={a.maxHints}
          overdue={status === "missing"}
          exercises={a.exercises.map((e) => ({ id: e.id, position: e.position, statement: e.statement, file: e.file, hints: e.hints }))}
        />
      )}
    </div>
  );
}
