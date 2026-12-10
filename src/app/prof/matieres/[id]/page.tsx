import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { asc, desc, eq, sql } from "drizzle-orm";
import {
  ArrowLeftIcon,
  CalendarIcon,
  ClipboardListIcon,
  ExternalLinkIcon,
  FileArchiveIcon,
  FileIcon,
  FileImageIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FileVideoIcon,
  LightbulbIcon,
  LinkIcon,
  MusicIcon,
  PencilIcon,
  PresentationIcon,
  Trash2Icon,
  UsersIcon,
  UserMinusIcon,
} from "lucide-react";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { deleteSubjectAction, getOwnedSubject, removeStudentAction } from "@/lib/actions/subjects";
import { deleteAssignmentAction, deleteResourceAction } from "@/lib/actions/content";
import { getSubjectSummaries } from "@/lib/stats";
import { buildInsightSubjects } from "@/lib/teacher-data";
import { MAX_UPLOAD_MB } from "@/lib/storage";
import { cn, formatBytes, formatDate } from "@/lib/utils";
import { ClassInsights } from "@/components/prof/class-insights";
import { SubjectFormDialog } from "@/components/prof/subject-form-dialog";
import { SubjectTabs } from "@/components/prof/subject-tabs";
import { ResourceDialog } from "@/components/prof/resource-dialog";
import { AssignmentDialog } from "@/components/prof/assignment-dialog";
import { ConfirmDelete } from "@/components/confirm-delete";
import { CopyButton } from "@/components/copy-button";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const teacher = await requireTeacher();
  const subject = await getOwnedSubject(id, teacher.id);
  return { title: subject ? `${subject.name} — ${subject.level}` : "Matière" };
}

function resourceIcon(r: { kind: string; mimeType: string | null; fileName: string | null }) {
  if (r.kind === "link") return LinkIcon;
  const m = r.mimeType ?? "";
  const ext = (r.fileName ?? "").split(".").pop()?.toLowerCase() ?? "";
  if (m.startsWith("video/")) return FileVideoIcon;
  if (m.startsWith("image/")) return FileImageIcon;
  if (m.startsWith("audio/")) return MusicIcon;
  if (["ppt", "pptx", "odp"].includes(ext)) return PresentationIcon;
  if (["xls", "xlsx", "ods", "csv"].includes(ext)) return FileSpreadsheetIcon;
  if (ext === "zip") return FileArchiveIcon;
  if (["pdf", "doc", "docx", "odt", "txt", "md"].includes(ext)) return FileTextIcon;
  return FileIcon;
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

  const [resources, assignmentRows, exerciseRows, students, [insightSubject]] = await Promise.all([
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

  /* ------------------------------ Onglet Cours ------------------------------ */
  const coursPanel = (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Supports de cours visibles par les élèves de la matière.</p>
        <ResourceDialog subjectId={subject.id} maxMb={MAX_UPLOAD_MB} />
      </div>
      {resources.length === 0 ? (
        <EmptyState icon={FileTextIcon} title="Aucun cours pour l'instant" text="Déposez un PDF, un Word, une présentation, une vidéo ou ajoutez un lien." />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {resources.map((r) => {
            const Icon = resourceIcon(r);
            const href = r.kind === "link" ? r.url! : `/api/fichiers/${r.id}`;
            return (
              <div key={r.id} className="group flex items-start gap-4 rounded-2xl border border-border bg-white p-4 transition hover:border-primary/30 hover:shadow-md hover:shadow-navy/5">
                <span className={cn("inline-flex size-11 shrink-0 items-center justify-center rounded-xl", r.kind === "link" ? "bg-sky-50 text-sky-600" : "bg-secondary text-primary")}>
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <a href={href} target="_blank" rel="noreferrer" className="block truncate font-semibold text-navy hover:text-primary">
                    {r.title}
                  </a>
                  {r.description && <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{r.description}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="soft">{resourceLabel(r)}</Badge>
                    {r.sizeBytes != null && <span>{formatBytes(r.sizeBytes)}</span>}
                    <span>· {formatDate(r.createdAt)}</span>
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
              </div>
            );
          })}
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
        <EmptyState icon={ClipboardListIcon} title="Aucun devoir pour l'instant" text="Créez un devoir avec quelques exercices. Vous pourrez suivre les résultats de la classe." />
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
                    <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-navy text-white">
                      <ClipboardListIcon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-navy">{a.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="soft">{list.length} exercice(s)</Badge>
                        <Badge variant="outline">
                          <LightbulbIcon /> {a.maxHints} indice(s) max
                        </Badge>
                        {a.dueAt && (
                          <Badge variant={late ? "warning" : "outline"}>
                            <CalendarIcon /> {late ? "Terminé le" : "Pour le"} {formatDate(a.dueAt, true)}
                          </Badge>
                        )}
                        <span>Publié le {formatDate(a.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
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
                {a.instructions && <p className="rounded-xl bg-muted px-4 py-3 text-sm text-foreground/80">{a.instructions}</p>}
                <details className="group rounded-xl border border-border">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-navy">
                    Voir les exercices
                    <span className="text-xs text-muted-foreground group-open:hidden">Afficher</span>
                    <span className="hidden text-xs text-muted-foreground group-open:inline">Masquer</span>
                  </summary>
                  <ol className="grid grid-cols-1 gap-2 border-t border-border px-4 py-3">
                    {list.map((e) => (
                      <li key={e.id} className="flex gap-3 text-sm">
                        <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-secondary text-xs font-bold text-primary">{e.position}</span>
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
          icon={UsersIcon}
          title="Aucun élève inscrit"
          text={`Partagez le code ${subject.code} avec vos élèves : ils l'entrent dans leur espace pour rejoindre la matière.`}
          action={<CopyButton value={invite} label="Copier l'invitation" toastText="Invitation copiée" variant="default" size="default" />}
        />
      ) : (
        <Card className="py-3">
          <CardContent className="px-3">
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
                          <Avatar name={s.username} />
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

      {/* Bannière */}
      <div className="relative overflow-hidden rounded-3xl p-6 text-white sm:p-8" style={{ background: subject.color }}>
        <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-black/25" />
        <div className="absolute -right-10 -bottom-16 size-64 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <Badge className="bg-white/15 text-white">{subject.level}</Badge>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{subject.name}</h1>
            {subject.description && <p className="mt-2 text-white/85">{subject.description}</p>}
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/85">
              <span><strong className="text-white">{summary.students}</strong> élèves</span>
              <span><strong className="text-white">{summary.resources}</strong> cours</span>
              <span><strong className="text-white">{summary.assignments}</strong> devoirs</span>
              <span><strong className="text-white">{summary.exercises}</strong> exercices</span>
              <span><strong className="text-white">{summary.successRate === null ? "—" : `${summary.successRate} %`}</strong> de réussite</span>
            </div>
          </div>

          <div className="w-full rounded-2xl bg-white p-4 text-navy shadow-xl sm:w-auto sm:min-w-72">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Code de la matière</p>
            <div className="mt-1 flex items-center justify-between gap-3">
              <p className="font-mono text-2xl font-extrabold tracking-widest">{subject.code}</p>
              <CopyButton value={subject.code} toastText="Code copié" />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Ce code ne change jamais.</p>
            <div className="mt-3 flex gap-2">
              <CopyButton value={invite} label="Inviter" toastText="Invitation copiée" variant="default" className="flex-1" />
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
        </div>
      </div>

      <Suspense>
        <SubjectTabs
          counts={{ cours: resources.length, devoirs: assignmentRows.length, eleves: students.length }}
          panels={{
            cours: coursPanel,
            devoirs: devoirsPanel,
            eleves: elevesPanel,
            analyse: <ClassInsights subjects={[insightSubject]} showPicker={false} />,
          }}
        />
      </Suspense>
    </div>
  );
}

function EmptyState({ icon: Icon, title, text, action }: { icon: typeof FileTextIcon; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-border bg-white px-6 py-14 text-center">
      <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
        <Icon className="size-5" />
      </span>
      <p className="mt-4 font-semibold text-navy">{title}</p>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
