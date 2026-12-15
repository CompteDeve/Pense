import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { asc, desc, eq, sql } from "drizzle-orm";
import { ArrowLeftIcon, ExternalLinkIcon, PencilIcon, Trash2Icon, UserMinusIcon } from "lucide-react";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { deleteSubjectAction, getOwnedSubject, removeStudentAction } from "@/lib/actions/subjects";
import { deleteAssignmentAction, deleteChapterAction, deleteResourceAction } from "@/lib/actions/content";
import { getSubjectChapters } from "@/lib/chapters";
import { getSubjectSummaries } from "@/lib/stats";
import { buildInsightSubjects } from "@/lib/teacher-data";
import { MAX_UPLOAD_MB } from "@/lib/storage";
import { cn, formatBytes, formatDate } from "@/lib/utils";
import { EmptyState, KpiStrip } from "@/components/prof/page-parts";
import { ClassInsights } from "@/components/prof/class-insights";
import { SubjectFormDialog } from "@/components/prof/subject-form-dialog";
import { SubjectTabs } from "@/components/prof/subject-tabs";
import { ResourceDialog } from "@/components/prof/resource-dialog";
import { ChapterDialog } from "@/components/prof/chapter-dialog";
import { ChaptersDonut } from "@/components/prof/chapters-donut";
import { AssignmentDialog } from "@/components/prof/assignment-dialog";
import { ConfirmDelete } from "@/components/confirm-delete";
import { CopyButton } from "@/components/copy-button";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const teacher = await requireTeacher();
  const subject = await getOwnedSubject(id, teacher.id);
  return { title: subject ? `${subject.name} — ${subject.level}` : "Matière" };
}

/** Petite étiquette de type de fichier (PDF, DOCX, MP4…), avec une couleur par famille. */
function resourceType(r: { kind: string; mimeType: string | null; fileName: string | null }) {
  if (r.kind === "link") return { tag: "LIEN", tone: "bg-sky-50 text-sky-700" };
  const m = r.mimeType ?? "";
  const ext = (r.fileName ?? "").split(".").pop()?.toLowerCase() ?? "";
  const tag = (ext || "fich").slice(0, 4).toUpperCase();
  if (ext === "pdf") return { tag, tone: "bg-red-50 text-red-700" };
  if (["doc", "docx", "odt", "txt", "md"].includes(ext)) return { tag, tone: "bg-blue-50 text-blue-700" };
  if (["ppt", "pptx", "odp"].includes(ext)) return { tag, tone: "bg-orange-50 text-orange-700" };
  if (["xls", "xlsx", "ods", "csv"].includes(ext)) return { tag, tone: "bg-emerald-50 text-emerald-700" };
  if (m.startsWith("video/") || m.startsWith("audio/")) return { tag, tone: "bg-violet-50 text-violet-700" };
  return { tag, tone: "bg-muted text-muted-foreground" };
}

function resourceLabel(r: { kind: string; fileName: string | null; url: string | null }) {
  if (r.kind === "link") {
    try {
      return new URL(r.url!).hostname.replace(/^www\./, "");
    } catch {
      return "Lien";
    }
  }
  return (r.fileName ?? "").split(".").pop()?.toUpperCase() ?? "Fichier";
}

export default async function SubjectPage({ params }: Params) {
  const { id } = await params;
  const teacher = await requireTeacher();
  const subject = await getOwnedSubject(id, teacher.id);
  if (!subject) notFound();

  const [summary] = (await getSubjectSummaries(teacher.id)).filter((s) => s.id === subject.id);

  const [chapters, resources, assignmentRows, exerciseRows, students, [insightSubject]] = await Promise.all([
    getSubjectChapters(subject.id),
    db.select().from(schema.resources).where(eq(schema.resources.subjectId, subject.id)).orderBy(desc(schema.resources.createdAt)),
    db
      .select({
        assignment: schema.assignments,
        studentsDone: sql<number>`(select count(distinct t.student_id) from attempts t where t.assignment_id = "assignments"."id")`.mapWith(Number),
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
  ]);

  const exercisesByAssignment = new Map<string, (typeof exerciseRows)[number]["exercise"][]>();
  for (const { exercise } of exerciseRows) {
    const list = exercisesByAssignment.get(exercise.assignmentId) ?? [];
    list.push(exercise);
    exercisesByAssignment.set(exercise.assignmentId, list);
  }

  const invite = `Rejoins ma matière « ${subject.name} » (${subject.level}) sur Pensa avec le code : ${subject.code}`;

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
        <p className="text-sm text-muted-foreground">Organisez la matière en chapitres. Chaque chapitre contient ses cours, visibles par les élèves.</p>
        <ChapterDialog subjectId={subject.id} nextNumber={chapters.length + 1} />
      </div>
      {chapters.length === 0 ? (
        <EmptyState
          title="Aucun chapitre pour l'instant"
          text="Créez un premier chapitre, puis ajoutez-y vos cours : PDF, Word, présentations, vidéos ou liens."
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid grid-cols-1 gap-4">
            {chapters.map((c, index) => {
              const list = resourcesByChapter.get(c.id) ?? [];
              return (
                <section key={c.id} className="rounded-xl border border-border bg-white" aria-labelledby={`ch-${c.id}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary font-semibold text-navy tabular-nums">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <h3 id={`ch-${c.id}`} className="font-semibold text-navy">
                          {c.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {list.length} cours{c.description ? ` · ${c.description}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <ResourceDialog
                        subjectId={subject.id}
                        chapterId={c.id}
                        chapterTitle={c.title}
                        maxMb={MAX_UPLOAD_MB}
                        trigger={
                          <Button size="sm" variant="outline">
                            Ajouter un cours
                          </Button>
                        }
                      />
                      <ChapterDialog
                        subjectId={subject.id}
                        chapter={c}
                        trigger={
                          <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label="Modifier le chapitre">
                            <PencilIcon />
                          </Button>
                        }
                      />
                      <ConfirmDelete
                        action={deleteChapterAction}
                        fields={{ chapterId: c.id }}
                        title="Supprimer ce chapitre ?"
                        description={`« ${c.title} » et ses ${list.length} cours seront supprimés pour tous les élèves.`}
                      />
                    </div>
                  </div>
                  {list.length === 0 ? (
                    <p className="px-5 py-6 text-center text-sm text-muted-foreground">Aucun cours dans ce chapitre. Ajoutez un fichier ou un lien.</p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {list.map((r) => {
                        const type = resourceType(r);
                        const href = r.kind === "link" ? r.url! : `/api/fichiers/${r.id}`;
                        return (
                          <li key={r.id} className="flex items-center gap-4 px-5 py-3.5">
                            <span className={cn("inline-flex h-10 w-9 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-semibold tracking-wide", type.tone)}>
                              {type.tag}
                            </span>
                            <div className="min-w-0 flex-1">
                              <a href={href} target="_blank" rel="noreferrer" className="block truncate font-medium text-navy hover:text-primary">
                                {r.title}
                              </a>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                {r.description && <span className="line-clamp-1">{r.description}</span>}
                                {r.description && <span aria-hidden>·</span>}
                                {r.kind === "link" && <span>{resourceLabel(r)}</span>}
                                {r.sizeBytes != null && <span>{formatBytes(r.sizeBytes)}</span>}
                                <span aria-hidden>·</span>
                                <span>{formatDate(r.createdAt)}</span>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center">
                              <Button asChild variant="ghost" size="icon" aria-label="Ouvrir">
                                <a href={href} target="_blank" rel="noreferrer">
                                  <ExternalLinkIcon />
                                </a>
                              </Button>
                              <ConfirmDelete
                                action={deleteResourceAction}
                                fields={{ resourceId: r.id }}
                                title="Supprimer ce cours ?"
                                description={`« ${r.title} » sera supprimé pour tous les élèves.`}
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

          <Card className="xl:sticky xl:top-6">
            <CardHeader>
              <CardTitle>Cours par chapitre</CardTitle>
              <CardDescription>Nombre de cours dans chaque chapitre.</CardDescription>
            </CardHeader>
            <CardContent>
              <ChaptersDonut stacked slices={chapters.map((c) => ({ id: c.id, title: c.title, resources: c.resources }))} />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );

  /* ----------------------------- Onglet Devoirs ----------------------------- */
  const devoirsPanel = (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Les élèves font les exercices avec des indices de l&apos;IA, jamais la réponse.</p>
        <AssignmentDialog subjectId={subject.id} />
      </div>
      {assignmentRows.length === 0 ? (
        <EmptyState title="Aucun devoir pour l'instant" text="Créez un devoir avec quelques exercices. Vous pourrez suivre les résultats de la classe." />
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
                        <Badge variant="soft">{list.length} exercice(s)</Badge>
                        <Badge variant="outline">{a.maxHints} indice(s) max</Badge>
                        {a.dueAt && (
                          <Badge variant={late ? "warning" : "outline"}>
                            {late ? "Terminé le" : "Pour le"} {formatDate(a.dueAt, true)}
                          </Badge>
                        )}
                        <span>Publié le {formatDate(a.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-5">
                    <div className="text-right">
                      <p className="text-lg font-bold text-navy tabular-nums">
                        {studentsDone}/{students.length}
                      </p>
                      <p className="text-xs text-muted-foreground">élèves ont commencé</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-navy tabular-nums">{rate === null ? "—" : `${rate} %`}</p>
                      <p className="text-xs text-muted-foreground">de réussite</p>
                    </div>
                    <ConfirmDelete
                      action={deleteAssignmentAction}
                      fields={{ assignmentId: a.id }}
                      title="Supprimer ce devoir ?"
                      description="Les exercices et les résultats des élèves seront aussi supprimés."
                    />
                  </div>
                </div>
                {a.instructions && <p className="rounded-lg bg-muted px-4 py-3 text-sm text-foreground/80">{a.instructions}</p>}
                <details className="group rounded-lg border border-border">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-navy">
                    Voir les exercices
                    <span className="text-xs text-muted-foreground group-open:hidden">Afficher</span>
                    <span className="hidden text-xs text-muted-foreground group-open:inline">Masquer</span>
                  </summary>
                  <ol className="grid grid-cols-1 gap-2 border-t border-border px-4 py-3">
                    {list.map((e) => (
                      <li key={e.id} className="flex gap-3 text-sm">
                        <span className="w-5 shrink-0 pt-px font-mono text-xs text-muted-foreground tabular-nums">{e.position}.</span>
                        <div>
                          <p className="whitespace-pre-line text-foreground">{e.statement}</p>
                          {e.expectedAnswer && <p className="mt-0.5 text-xs text-muted-foreground">Réponse attendue : {e.expectedAnswer}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                </details>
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
          title="Aucun élève inscrit"
          text={`Partagez le code ${subject.code} avec vos élèves : ils l'entrent dans leur espace pour rejoindre la matière.`}
          action={<CopyButton value={invite} label="Copier l'invitation" toastText="Invitation copiée" variant="default" size="default" />}
        />
      ) : (
        <Card className="py-2">
          <CardContent className="px-2">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Élève</TableHead>
                  <TableHead>Inscrit le</TableHead>
                  <TableHead className="text-right">Exercices faits</TableHead>
                  <TableHead className="text-right">Réussite</TableHead>
                  <TableHead className="text-right">Indices / exo</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((s) => {
                  const rate = s.attempts ? Math.round((s.correct / s.attempts) * 100) : null;
                  const hints = Math.round(s.avgHints * 10) / 10;
                  const status =
                    rate === null
                      ? { label: "Pas commencé", variant: "outline" as const }
                      : hints >= 2.5 || rate < 50
                        ? { label: "À aider", variant: "danger" as const }
                        : rate >= 90 && hints <= 0.5
                          ? { label: "Autonome", variant: "success" as const }
                          : { label: "En progrès", variant: "soft" as const };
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
                      <TableCell className="text-muted-foreground">{formatDate(s.joinedAt)}</TableCell>
                      <TableCell className="text-right tabular-nums">{s.attempts}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{rate === null ? "—" : `${rate} %`}</TableCell>
                      <TableCell className="text-right tabular-nums">{s.attempts ? hints : "—"}</TableCell>
                      <TableCell>
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <ConfirmDelete
                          action={removeStudentAction}
                          fields={{ subjectId: subject.id, studentId: s.id }}
                          title={`Retirer ${s.username} ?`}
                          description="L'élève n'aura plus accès à cette matière. Il pourra la rejoindre de nouveau avec le code."
                          confirmLabel="Retirer"
                          trigger={
                            <Button variant="ghost" size="icon" className="text-muted-foreground hover:bg-red-50 hover:text-destructive" aria-label="Retirer l'élève">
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
        <ArrowLeftIcon className="size-4" /> Mes matières
      </Link>

      {/* En-tête de la matière */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="relative flex flex-col overflow-hidden rounded-xl border border-border bg-white p-6">
          <span className="absolute inset-y-0 left-0 w-1" style={{ background: subject.color }} aria-hidden />
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-[28px]">{subject.name}</h1>
            <Badge variant="soft">{subject.level}</Badge>
          </div>
          {subject.description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{subject.description}</p>}
          <div className="mt-auto flex flex-wrap gap-2 pt-5">
            <SubjectFormDialog
              subject={subject}
              trigger={
                <Button variant="outline" size="sm" aria-label="Modifier la matière">
                  <PencilIcon />
                </Button>
              }
            />
            <ConfirmDelete
              action={deleteSubjectAction}
              fields={{ subjectId: subject.id }}
              title="Supprimer cette matière ?"
              description="Les cours, devoirs, résultats et inscriptions des élèves seront définitivement supprimés."
              confirmLabel="Supprimer la matière"
              trigger={
                <Button variant="outline" size="sm" className="hover:border-red-200 hover:bg-red-50 hover:text-destructive" aria-label="Supprimer la matière">
                  <Trash2Icon />
                </Button>
              }
            />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-white p-5">
          <p className="text-sm text-muted-foreground">Code de la matière</p>
          <div className="mt-2 flex items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2.5">
            <p className="font-mono text-xl font-semibold tracking-[0.12em] text-navy">{subject.code}</p>
            <CopyButton value={subject.code} toastText="Code copié" variant="ghost" />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Ce code ne change jamais.</p>
          <CopyButton value={invite} label="Inviter" toastText="Invitation copiée" variant="default" size="default" className="mt-4 w-full" />
        </div>
      </div>

      <KpiStrip
        className="sm:grid-cols-3 xl:grid-cols-6"
        items={[
          { label: "Élèves", value: summary.students },
          { label: "Chapitres", value: summary.chapters },
          { label: "Cours", value: summary.resources },
          { label: "Devoirs", value: summary.assignments },
          { label: "Exercices", value: summary.exercises },
          { label: "Réussite", value: summary.successRate === null ? "—" : `${summary.successRate} %` },
        ]}
      />

      <Suspense>
        <SubjectTabs
          counts={{ chapitres: chapters.length, devoirs: assignmentRows.length, eleves: students.length }}
          panels={{
            chapitres: chapitresPanel,
            devoirs: devoirsPanel,
            eleves: elevesPanel,
            analyse: <ClassInsights subjects={[insightSubject]} showPicker={false} />,
          }}
        />
      </Suspense>
    </div>
  );
}
