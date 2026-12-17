import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { asc, desc, eq, sql } from "drizzle-orm";
import { ArrowLeftIcon, ExternalLinkIcon, FileTextIcon, LockIcon, PaperclipIcon, PencilIcon, Trash2Icon, UserMinusIcon } from "lucide-react";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { deleteSubjectAction, getOwnedSubject, removeStudentAction } from "@/lib/actions/subjects";
import { deleteAssignmentAction, deleteChapterAction, deleteResourceAction } from "@/lib/actions/content";
import { getSubjectChapters } from "@/lib/chapters";
import { getClassOptions } from "@/lib/school";
import { getSubjectSummaries } from "@/lib/stats";
import { buildInsightSubjects } from "@/lib/teacher-data";
import { MAX_UPLOAD_MB } from "@/lib/storage";
import { cn, formatBytes, formatDate } from "@/lib/utils";
import { isImageFile } from "@/lib/assignment-files";
import { EmptyState, KpiStrip } from "@/components/prof/page-parts";
import { SubjectAnalysis } from "@/components/prof/subject-analysis";
import { SubjectFormDialog } from "@/components/prof/subject-form-dialog";
import { SubjectTabs } from "@/components/prof/subject-tabs";
import { resourceLabel, resourceType } from "@/lib/resource-type";
import { chapterHeading } from "@/lib/chapter-label";
import { assignmentStatus } from "@/lib/assignment-status";
import { StatusBadge } from "@/components/status-badge";
import { ResourceDialog } from "@/components/prof/resource-dialog";
import { ChapterDialog } from "@/components/prof/chapter-dialog";
import { AssignmentDialog } from "@/components/prof/assignment-dialog";
import { ConfirmDelete } from "@/components/confirm-delete";
import { CopyButton } from "@/components/copy-button";
import { ShareButton } from "@/components/share-button";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getI18n, getT } from "@/lib/i18n/server";
import { translateClassText } from "@/lib/levels";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const teacher = await requireTeacher();
  const subject = await getOwnedSubject(id, teacher.id);
  const t = await getT();
  return { title: subject ? `${subject.name} — ${translateClassText(subject.level, t)}` : t("Matière") };
}

export default async function SubjectPage({ params }: Params) {
  const { id } = await params;
  const teacher = await requireTeacher();
  const ownedSubject = await getOwnedSubject(id, teacher.id);
  if (!ownedSubject) notFound();
  const { t, intl } = await getI18n();
  // Classe affichée dans la langue choisie
  const subject = { ...ownedSubject, level: translateClassText(ownedSubject.level, t) };

  const [summary] = (await getSubjectSummaries(teacher.id)).filter((s) => s.id === subject.id);

  const [classOptions, chapters, resources, assignmentRows, exerciseRows, students, [insightSubject], fileRows, submissionRows] = await Promise.all([
    getClassOptions(teacher.id),
    getSubjectChapters(subject.id),
    db.select().from(schema.resources).where(eq(schema.resources.subjectId, subject.id)).orderBy(desc(schema.resources.createdAt)),
    db
      .select({
        assignment: schema.assignments,
        studentsDone: sql<number>`(select count(*) from submissions sub where sub.assignment_id = "assignments"."id")`.mapWith(Number),
        total: sql<number>`(select count(*) from attempts t where t.assignment_id = "assignments"."id")`.mapWith(Number),
        correct: sql<number>`(select count(*) from attempts t where t.assignment_id = "assignments"."id" and t.is_correct)`.mapWith(Number),
      })
      .from(schema.assignments)
      .where(eq(schema.assignments.subjectId, subject.id))
      .orderBy(desc(schema.assignments.createdAt)),
    db
      .select({ exercise: schema.exercises })
      .from(schema.exercises)
      .innerJoin(schema.assignments, eq(schema.assignments.id, schema.exercises.assignmentId))
      .where(eq(schema.assignments.subjectId, subject.id))
      .orderBy(asc(schema.exercises.position)),
    db
      .select({
        id: schema.users.id,
        username: schema.users.username,
        email: schema.users.email,
        joinedAt: schema.enrollments.joinedAt,
        attempts: sql<number>`(select count(*) from attempts t where t.student_id = "users"."id" and t.subject_id = ${subject.id})`.mapWith(Number),
        correct: sql<number>`(select count(*) from attempts t where t.student_id = "users"."id" and t.subject_id = ${subject.id} and t.is_correct)`.mapWith(Number),
        avgHints: sql<number>`coalesce((select avg(t.hints_used) from attempts t where t.student_id = "users"."id" and t.subject_id = ${subject.id}), 0)`.mapWith(Number),
      })
      .from(schema.enrollments)
      .innerJoin(schema.users, eq(schema.users.id, schema.enrollments.studentId))
      .where(eq(schema.enrollments.subjectId, subject.id))
      .orderBy(asc(schema.users.username)),
    buildInsightSubjects([subject]),
    db
      .select({ file: schema.assignmentFiles })
      .from(schema.assignmentFiles)
      .innerJoin(schema.assignments, eq(schema.assignments.id, schema.assignmentFiles.assignmentId))
      .where(eq(schema.assignments.subjectId, subject.id))
      .orderBy(asc(schema.assignmentFiles.createdAt)),
    db
      .select({
        id: schema.submissions.id,
        assignmentId: schema.submissions.assignmentId,
        studentId: schema.submissions.studentId,
        submittedAt: schema.submissions.submittedAt,
        fileName: schema.submissions.fileName,
        hasFile: sql<boolean>`${schema.submissions.storagePath} is not null`,
        answered: sql<number>`(select count(*) from attempts t where t.assignment_id = ${schema.submissions.assignmentId} and t.student_id = ${schema.submissions.studentId})`.mapWith(Number),
        correct: sql<number>`(select count(*) from attempts t where t.assignment_id = ${schema.submissions.assignmentId} and t.student_id = ${schema.submissions.studentId} and t.is_correct)`.mapWith(Number),
      })
      .from(schema.submissions)
      .innerJoin(schema.assignments, eq(schema.assignments.id, schema.submissions.assignmentId))
      .where(eq(schema.assignments.subjectId, subject.id)),
  ]);
  const submissionOf = new Map(submissionRows.map((r) => [`${r.assignmentId}:${r.studentId}`, r]));
  const now = new Date();

  // Fichiers des devoirs : par devoir (fichier du devoir) et par exercice
  const assignmentFileOf = new Map<string, (typeof fileRows)[number]["file"]>();
  const exerciseFileOf = new Map<string, (typeof fileRows)[number]["file"]>();
  for (const { file } of fileRows) {
    if (file.exerciseId) exerciseFileOf.set(file.exerciseId, file);
    else assignmentFileOf.set(file.assignmentId, file);
  }
  const fileHref = (id: string) => `/api/devoirs/fichiers/${id}`;

  const exercisesByAssignment = new Map<string, (typeof exerciseRows)[number]["exercise"][]>();
  for (const { exercise } of exerciseRows) {
    const list = exercisesByAssignment.get(exercise.assignmentId) ?? [];
    list.push(exercise);
    exercisesByAssignment.set(exercise.assignmentId, list);
  }

  // Lien vers l'inscription élève (le code est dans le texte de l'invitation)
  const joinUrl = process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, "")}/inscription?role=student` : undefined;
  const invite = t("Rejoins ma matière « {name} » ({level}) sur Pensa avec le code : {code}", { name: subject.name, level: subject.level, code: subject.code });

  /* ---------------------------- Onglet Chapitres ---------------------------- */
  const resourcesByChapter = new Map<string, typeof resources>();
  for (const r of resources) {
    const list = resourcesByChapter.get(r.chapterId) ?? [];
    list.push(r);
    resourcesByChapter.set(r.chapterId, list);
  }

  const chapitresPanel = (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{t("Organisez la matière en chapitres. Chaque chapitre contient ses cours, visibles par les élèves.")}</p>
        <ChapterDialog subjectId={subject.id} nextNumber={chapters.length + 1} />
      </div>
      {chapters.length === 0 ? (
        <EmptyState
          title={t("Aucun chapitre pour l'instant")}
          text={t("Créez un premier chapitre, puis ajoutez-y vos cours : PDF, Word, présentations, vidéos ou liens.")}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          <div className="grid grid-cols-1 gap-4">
            {chapters.map((c, index) => {
              const list = resourcesByChapter.get(c.id) ?? [];
              const label = chapterHeading(index, c.title, t);
              return (
                <section key={c.id} className="rounded-xl border border-border bg-white" aria-labelledby={`ch-${c.id}`} data-testid="chapter">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="min-w-0">
                        <h3 id={`ch-${c.id}`} className="text-base font-semibold text-navy" data-testid="chapter-heading">
                          {label.heading}
                        </h3>
                        {label.name && (
                          <p className="mt-0.5 font-medium text-foreground/80" data-testid="chapter-name">
                            {label.name}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-muted-foreground">
                          {t("{n} cours", { n: list.length })}{c.description ? ` · ${c.description}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <ResourceDialog
                        subjectId={subject.id}
                        chapterId={c.id}
                        chapterTitle={label.full}
                        maxMb={MAX_UPLOAD_MB}
                        trigger={
                          <Button size="sm" variant="outline">
                            {t("Ajouter un cours")}
                          </Button>
                        }
                      />
                      <ChapterDialog
                        subjectId={subject.id}
                        chapter={c}
                        number={index + 1}
                        trigger={
                          <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label={t("Modifier le chapitre")}>
                            <PencilIcon />
                          </Button>
                        }
                      />
                      <ConfirmDelete
                        action={deleteChapterAction}
                        fields={{ chapterId: c.id }}
                        title={t("Supprimer ce chapitre ?")}
                        description={t("« {title} » et ses {n} cours seront supprimés pour tous les élèves.", { title: label.full, n: list.length })}
                      />
                    </div>
                  </div>
                  {list.length === 0 ? (
                    <p className="px-5 py-6 text-center text-sm text-muted-foreground">{t("Aucun cours dans ce chapitre. Ajoutez un fichier ou un lien.")}</p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {list.map((r) => {
                        const type = resourceType(r, t);
                        const href = r.kind === "link" ? r.url! : `/api/fichiers/${r.id}`;
                        return (
                          <li key={r.id} className="flex items-center gap-3 px-4 py-3.5 sm:gap-4 sm:px-5">
                            <span className={cn("inline-flex h-10 w-9 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-semibold tracking-wide rtl:font-sans rtl:tracking-normal", type.tone)}>
                              {type.tag}
                            </span>
                            <div className="min-w-0 flex-1">
                              <a href={href} target="_blank" rel="noreferrer" className="block truncate font-medium text-navy hover:text-primary">
                                {r.title}
                              </a>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                {r.description && <span className="line-clamp-1">{r.description}</span>}
                                {r.description && <span aria-hidden>·</span>}
                                {r.kind === "link" && <span>{resourceLabel(r, t)}</span>}
                                {r.sizeBytes != null && <span>{formatBytes(r.sizeBytes, t)}</span>}
                                <span aria-hidden>·</span>
                                <span>{formatDate(r.createdAt, false, intl)}</span>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center">
                              <Button asChild variant="ghost" size="icon" aria-label={t("Ouvrir")}>
                                <a href={href} target="_blank" rel="noreferrer">
                                  <ExternalLinkIcon />
                                </a>
                              </Button>
                              <ConfirmDelete
                                action={deleteResourceAction}
                                fields={{ resourceId: r.id }}
                                title={t("Supprimer ce cours ?")}
                                description={t("« {title} » sera supprimé pour tous les élèves.", { title: r.title })}
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>

        </div>
      )}
    </div>
  );

  /* ----------------------------- Onglet Devoirs ----------------------------- */
  const devoirsPanel = (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{t("Les élèves font les exercices avec des indices de l'IA, jamais la réponse.")}</p>
        <AssignmentDialog subjectId={subject.id} />
      </div>
      {assignmentRows.length === 0 ? (
        <EmptyState title={t("Aucun devoir pour l'instant")} text={t("Créez un devoir avec quelques exercices. Vous pourrez suivre les résultats de la classe.")} />
      ) : (
        assignmentRows.map(({ assignment: a, studentsDone, total, correct }) => {
          const list = exercisesByAssignment.get(a.id) ?? [];
          const rate = total ? Math.round((correct / total) * 100) : null;
          const late = a.dueAt && a.dueAt < new Date();
          return (
            <Card key={a.id} className="gap-4 py-5">
              <CardContent className="grid grid-cols-1 gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-navy">{a.title}</h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="soft">{t("{n} exercice(s)", { n: list.length })}</Badge>
                        <Badge variant="outline">{t("{n} indice(s) max", { n: a.maxHints })}</Badge>
                        {a.lockAfterDue && a.dueAt && (
                          <Badge variant="outline" data-testid="lock-badge">
                            <LockIcon />
                            {t("Fermé après la date limite")}
                          </Badge>
                        )}
                        {a.dueAt && (
                          <Badge variant={late ? "warning" : "outline"}>
                            {t(late ? "Terminé le {date}" : "Pour le {date}", { date: formatDate(a.dueAt, true, intl) })}
                          </Badge>
                        )}
                        <span>{t("Publié le {date}", { date: formatDate(a.createdAt, false, intl) })}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-5">
                    <div className="text-end">
                      <p className="text-lg font-bold text-navy tabular-nums">
                        {studentsDone}/{students.length}
                      </p>
                      <p className="text-xs text-muted-foreground">{t("élèves ont rendu")}</p>
                    </div>
                    <div className="text-end">
                      <p className="text-lg font-bold text-navy tabular-nums">{rate === null ? "—" : `${rate} %`}</p>
                      <p className="text-xs text-muted-foreground">{t("de réussite")}</p>
                    </div>
                    <ConfirmDelete
                      action={deleteAssignmentAction}
                      fields={{ assignmentId: a.id }}
                      title={t("Supprimer ce devoir ?")}
                      description={t("Les exercices et les résultats des élèves seront aussi supprimés.")}
                    />
                  </div>
                </div>
                {a.instructions && <p className="rounded-lg bg-muted px-4 py-3 text-sm text-foreground/80">{a.instructions}</p>}
                {assignmentFileOf.has(a.id) &&
                  (() => {
                    const f = assignmentFileOf.get(a.id)!;
                    return (
                      <a
                        href={fileHref(f.id)}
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
                          <span className="block truncate text-sm font-medium text-navy">{f.fileName}</span>
                        </span>
                        <span className="text-xs text-muted-foreground">{formatBytes(f.fileSize, t)}</span>
                        <ExternalLinkIcon className="size-4 text-muted-foreground" />
                      </a>
                    );
                  })()}
                {list.length > 0 && (
                <details className="group rounded-lg border border-border">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-navy">
                    {t("Voir les exercices")}
                    <span className="text-xs text-muted-foreground group-open:hidden">{t("Afficher")}</span>
                    <span className="hidden text-xs text-muted-foreground group-open:inline">{t("Masquer")}</span>
                  </summary>
                  <ol className="grid grid-cols-1 gap-2 border-t border-border px-4 py-3">
                    {list.map((e) => (
                      <li key={e.id} className="flex gap-3 text-sm">
                        <span className="w-5 shrink-0 pt-px font-mono text-xs text-muted-foreground tabular-nums">{e.position}.</span>
                        <div className="min-w-0">
                          {e.statement && <p className="whitespace-pre-line text-foreground">{e.statement}</p>}
                          {exerciseFileOf.has(e.id) &&
                            (() => {
                              const f = exerciseFileOf.get(e.id)!;
                              return isImageFile(f.mimeType) ? (
                                <a href={fileHref(f.id)} target="_blank" rel="noreferrer" className="mt-1.5 block w-fit" data-testid="exercise-file">
                                  {/* eslint-disable-next-line @next/next/no-img-element -- fichier privé servi par l'API */}
                                  <img src={fileHref(f.id)} alt={f.fileName} className="max-h-48 max-w-full rounded-md border border-border object-contain" />
                                </a>
                              ) : (
                                <a
                                  href={fileHref(f.id)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-1.5 inline-flex max-w-full items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-navy hover:border-primary/40"
                                  data-testid="exercise-file"
                                >
                                  <FileTextIcon className="size-4 shrink-0 text-red-600" />
                                  <span className="truncate">{f.fileName}</span>
                                </a>
                              );
                            })()}
                          {e.expectedAnswer && <p className="mt-0.5 text-xs text-muted-foreground">{t("Réponse attendue :")} {e.expectedAnswer}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                </details>
                )}
                {students.length > 0 && (
                  <details className="group rounded-lg border border-border" data-testid="submissions">
                    <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-navy">
                      {t("Voir les rendus")}
                      <span className="text-xs text-muted-foreground group-open:hidden">{t("Afficher")}</span>
                      <span className="hidden text-xs text-muted-foreground group-open:inline">{t("Masquer")}</span>
                    </summary>
                    <ul className="divide-y divide-border border-t border-border">
                      {students.map((s) => {
                        const sub = submissionOf.get(`${a.id}:${s.id}`);
                        const status = assignmentStatus(a.dueAt, sub?.submittedAt ?? null, now);
                        return (
                          <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5 text-sm" data-testid="submission-row">
                            <span className="min-w-0 flex-1 truncate font-medium text-navy">{s.username}</span>
                            {sub && (
                              <span className="text-xs text-muted-foreground">
                                {formatDate(sub.submittedAt, true, intl)}
                                {sub.answered > 0 && <> · {t("{correct}/{total} exercices réussis", { correct: sub.correct, total: sub.answered })}</>}
                              </span>
                            )}
                            {sub?.hasFile && (
                              <a
                                href={`/api/rendus/fichiers/${sub.id}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex max-w-48 items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs font-medium text-navy hover:border-primary/40"
                              >
                                <PaperclipIcon className="size-3.5 shrink-0" />
                                <span className="truncate">{sub.fileName}</span>
                              </a>
                            )}
                            <StatusBadge status={status} />
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                )}
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );

  /* ------------------------------ Onglet Élèves ----------------------------- */
  const elevesPanel = (
    <div className="grid grid-cols-1 gap-4">
      {students.length === 0 ? (
        <EmptyState
          title={t("Aucun élève inscrit")}
          text={t("Partagez le code {code} avec vos élèves : ils l'entrent dans leur espace pour rejoindre la matière.", { code: subject.code })}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <CopyButton value={invite} label={t("Copier l'invitation")} toastText={t("Invitation copiée")} variant="default" size="default" />
              <ShareButton text={invite} url={joinUrl} />
            </div>
          }
        />
      ) : (
        <Card className="py-2">
          <CardContent className="px-2">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("Élève")}</TableHead>
                  <TableHead>{t("Inscrit le")}</TableHead>
                  <TableHead className="text-end">{t("Exercices faits")}</TableHead>
                  <TableHead className="text-end">{t("Réussite")}</TableHead>
                  <TableHead className="text-end">{t("Indices / exo")}</TableHead>
                  <TableHead>{t("Statut")}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((s) => {
                  const rate = s.attempts ? Math.round((s.correct / s.attempts) * 100) : null;
                  const hints = Math.round(s.avgHints * 10) / 10;
                  const status =
                    rate === null
                      ? { label: t("Pas commencé"), variant: "outline" as const }
                      : hints >= 2.5 || rate < 50
                        ? { label: t("À aider"), variant: "danger" as const }
                        : rate >= 90 && hints <= 0.5
                          ? { label: t("Autonome"), variant: "success" as const }
                          : { label: t("En progrès"), variant: "soft" as const };
                  return (
                    <TableRow key={s.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar name={s.username} className="size-8" />
                          <div>
                            <p className="font-semibold text-navy">{s.username}</p>
                            <p className="text-xs text-muted-foreground">{s.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatDate(s.joinedAt, false, intl)}</TableCell>
                      <TableCell className="text-end tabular-nums">{s.attempts}</TableCell>
                      <TableCell className="text-end font-semibold tabular-nums">{rate === null ? "—" : `${rate} %`}</TableCell>
                      <TableCell className="text-end tabular-nums">{s.attempts ? hints : "—"}</TableCell>
                      <TableCell>
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </TableCell>
                      <TableCell className="text-end">
                        <ConfirmDelete
                          action={removeStudentAction}
                          fields={{ subjectId: subject.id, studentId: s.id }}
                          title={t("Retirer {name} ?", { name: s.username })}
                          description={t("L'élève n'aura plus accès à cette matière. Il pourra la rejoindre de nouveau avec le code.")}
                          confirmLabel={t("Retirer")}
                          trigger={
                            <Button variant="ghost" size="icon" className="text-muted-foreground hover:bg-red-50 hover:text-destructive" aria-label={t("Retirer l'élève")}>
                              <UserMinusIcon />
                            </Button>
                          }
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-6">
      <Link href="/prof/matieres" className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-navy">
        <ArrowLeftIcon className="size-4 rtl:-scale-x-100" /> {t("Mes matières")}
      </Link>

      {/* En-tête de la matière */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="relative flex flex-col overflow-hidden rounded-xl border border-border bg-white p-5 sm:p-6">
          <span className="absolute inset-y-0 start-0 w-1" style={{ background: subject.color }} aria-hidden />
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="min-w-0 text-2xl font-bold tracking-tight break-words text-navy sm:text-[28px]">{subject.name}</h1>
            <Badge variant="soft">{subject.level}</Badge>
          </div>
          {subject.description && <p dir="auto" className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{subject.description}</p>}
          <div className="mt-auto flex flex-wrap gap-2 pt-5">
            <SubjectFormDialog
              subject={subject}
              classOptions={classOptions}
              trigger={
                <Button variant="outline" size="sm" aria-label={t("Modifier la matière")}>
                  <PencilIcon />
                </Button>
              }
            />
            <ConfirmDelete
              action={deleteSubjectAction}
              fields={{ subjectId: subject.id }}
              title={t("Supprimer cette matière ?")}
              description={t("Les cours, devoirs, résultats et inscriptions des élèves seront définitivement supprimés.")}
              confirmLabel={t("Supprimer la matière")}
              trigger={
                <Button variant="outline" size="sm" className="hover:border-red-200 hover:bg-red-50 hover:text-destructive" aria-label={t("Supprimer la matière")}>
                  <Trash2Icon />
                </Button>
              }
            />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-white p-5">
          <p className="text-sm text-muted-foreground">{t("Code de la matière")}</p>
          <div className="mt-2 flex items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2.5">
            <p className="font-mono text-xl font-semibold tracking-[0.12em] text-navy">{subject.code}</p>
            <CopyButton value={subject.code} toastText={t("Code copié")} variant="ghost" />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t("Ce code ne change jamais.")}</p>
          <CopyButton value={invite} label={t("Inviter")} toastText={t("Invitation copiée")} variant="default" size="default" className="mt-4 w-full" />
          <ShareButton text={invite} url={joinUrl} className="mt-2 w-full" />
        </div>
      </div>

      <KpiStrip
        className="sm:grid-cols-3 xl:grid-cols-6"
        items={[
          { label: t("Élèves"), value: summary.students },
          { label: t("Chapitres"), value: summary.chapters },
          { label: t("Cours"), value: summary.resources },
          { label: t("Devoirs"), value: summary.assignments },
          { label: t("Exercices"), value: summary.exercises },
          { label: t("Réussite"), value: summary.successRate === null ? "—" : `${summary.successRate} %` },
        ]}
      />

      <Suspense>
        <SubjectTabs
          counts={{ chapitres: chapters.length, devoirs: assignmentRows.length, eleves: students.length }}
          panels={{
            chapitres: chapitresPanel,
            devoirs: devoirsPanel,
            eleves: elevesPanel,
            analyse: <SubjectAnalysis subject={insightSubject} enrolled={summary.students} />,
          }}
        />
      </Suspense>
    </div>
  );
}
