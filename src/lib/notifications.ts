import "server-only";
import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

const { users, subjects, enrollments, attempts, assignments, exercises, resources, submissions } = schema;

export type NotificationKind = "join" | "submitted" | "due" | "resource" | "assignment";
export type AppNotification = {
  id: string;
  kind: NotificationKind;
  /** Date de l'événement (ISO). */
  at: string;
  href: string;
  title?: string;
  subject: string;
  student?: string;
  /** Date limite d'un devoir (ISO). */
  dueAt?: string;
  /** Devoir rendu : après la date limite ? (absent s'il n'y a pas de date limite) */
  late?: boolean;
  /** Devoir rendu : exercices réussis / nombre d'exercices. */
  correct?: number;
  total?: number;
  unread: boolean;
};

const WINDOW_DAYS = 14;
const SOON_DAYS = 3;
const LIMIT = 15;

function since() {
  return new Date(Date.now() - WINDOW_DAYS * 86_400_000);
}

async function seenAt(userId: string) {
  const [u] = await db.select({ seen: users.notificationsSeenAt }).from(users).where(eq(users.id, userId));
  return u?.seen ?? null;
}

function finish(items: Omit<AppNotification, "unread">[], seen: Date | null): AppNotification[] {
  return items
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, LIMIT)
    .map((n) => ({ ...n, unread: !seen || new Date(n.at) > seen }));
}

/** Notifications du professeur : un élève a rejoint une matière, un élève a rendu un devoir. */
export async function getTeacherNotifications(teacherId: string): Promise<AppNotification[]> {
  const from = since();
  const total = sql<number>`(select count(*) from ${exercises} where ${exercises.assignmentId} = ${assignments.id})`.mapWith(Number);
  const [seen, joins, submitted] = await Promise.all([
    seenAt(teacherId),
    db
      .select({ subjectId: subjects.id, subject: subjects.name, student: users.username, studentId: users.id, at: enrollments.joinedAt })
      .from(enrollments)
      .innerJoin(subjects, eq(subjects.id, enrollments.subjectId))
      .innerJoin(users, eq(users.id, enrollments.studentId))
      .where(and(eq(subjects.teacherId, teacherId), gt(enrollments.joinedAt, from)))
      .orderBy(desc(enrollments.joinedAt))
      .limit(LIMIT),
    // Devoir rendu = l'élève a cliqué sur « Rendre le devoir »
    db
      .select({
        subjectId: subjects.id,
        subject: subjects.name,
        assignmentId: assignments.id,
        title: assignments.title,
        dueAt: assignments.dueAt,
        studentId: users.id,
        student: users.username,
        correct: sql<number>`(select count(*) from ${attempts} where ${attempts.assignmentId} = ${assignments.id} and ${attempts.studentId} = ${users.id} and ${attempts.isCorrect})`.mapWith(Number),
        total,
        at: submissions.submittedAt,
      })
      .from(submissions)
      .innerJoin(assignments, eq(assignments.id, submissions.assignmentId))
      .innerJoin(subjects, eq(subjects.id, assignments.subjectId))
      .innerJoin(users, eq(users.id, submissions.studentId))
      .where(and(eq(subjects.teacherId, teacherId), gt(submissions.submittedAt, from)))
      .orderBy(desc(submissions.submittedAt))
      .limit(LIMIT),
  ]);

  return finish(
    [
      ...joins.map((j) => ({
        id: `join-${j.subjectId}-${j.studentId}`,
        kind: "join" as const,
        at: j.at.toISOString(),
        href: `/prof/matieres/${j.subjectId}?onglet=eleves`,
        subject: j.subject,
        student: j.student,
      })),
      ...submitted.map((w) => {
        const at = w.at;
        return {
          id: `submit-${w.assignmentId}-${w.studentId}`,
          kind: "submitted" as const,
          at: at.toISOString(),
          href: `/prof/matieres/${w.subjectId}?onglet=devoirs`,
          subject: w.subject,
          title: w.title,
          student: w.student,
          dueAt: w.dueAt?.toISOString(),
          late: w.dueAt ? at > w.dueAt : undefined,
          // Pas de score pour un devoir rendu seulement en fichier
          ...(w.total > 0 ? { correct: w.correct, total: w.total } : {}),
        };
      }),
    ],
    seen,
  );
}

/** Notifications de l'élève : nouveaux cours et devoirs dans ses matières, devoirs bientôt terminés. */
export async function getStudentNotifications(studentId: string): Promise<AppNotification[]> {
  const from = since();
  const soon = new Date(Date.now() + SOON_DAYS * 86_400_000);
  const mine = db.select({ id: enrollments.subjectId }).from(enrollments).where(eq(enrollments.studentId, studentId));
  const [seen, res, asg] = await Promise.all([
    seenAt(studentId),
    db
      .select({ id: resources.id, title: resources.title, at: resources.createdAt, subject: subjects.name, subjectId: subjects.id })
      .from(resources)
      .innerJoin(subjects, eq(subjects.id, resources.subjectId))
      .where(and(inArray(resources.subjectId, mine), gt(resources.createdAt, from)))
      .orderBy(desc(resources.createdAt))
      .limit(LIMIT),
    db
      .select({
        id: assignments.id,
        title: assignments.title,
        at: assignments.createdAt,
        dueAt: assignments.dueAt,
        subject: subjects.name,
        submitted: sql<boolean>`${submissions.id} is not null`,
      })
      .from(assignments)
      .innerJoin(subjects, eq(subjects.id, assignments.subjectId))
      .leftJoin(submissions, and(eq(submissions.assignmentId, assignments.id), eq(submissions.studentId, studentId)))
      .where(inArray(assignments.subjectId, mine))
      .orderBy(desc(assignments.createdAt))
      .limit(50),
  ]);
  const now = Date.now();
  return finish(
    [
      ...res.map((r) => ({ id: `res-${r.id}`, kind: "resource" as const, at: r.at.toISOString(), href: `/eleve/matieres/${r.subjectId}?onglet=cours`, subject: r.subject, title: r.title })),
      ...asg
        .filter((a) => a.at > from)
        .map((a) => ({ id: `asg-${a.id}`, kind: "assignment" as const, at: a.at.toISOString(), href: `/eleve/devoirs/${a.id}`, subject: a.subject, title: a.title })),
      ...asg
        // Rappel seulement pour les devoirs pas encore rendus
        .filter((a) => !a.submitted && a.dueAt && a.dueAt.getTime() > now && a.dueAt <= soon)
        .map((a) => ({
          id: `due-${a.id}`,
          kind: "due" as const,
          at: new Date(Math.min(now, a.dueAt!.getTime() - SOON_DAYS * 86_400_000)).toISOString(),
          href: `/eleve/devoirs/${a.id}`,
          subject: a.subject,
          title: a.title,
          dueAt: a.dueAt!.toISOString(),
        })),
    ],
    seen,
  );
}
