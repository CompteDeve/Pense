import "server-only";
import { and, desc, eq, gt, inArray, isNotNull, lte, max, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

const { users, subjects, enrollments, attempts, assignments, resources } = schema;

export type NotificationKind = "join" | "work" | "due" | "resource" | "assignment";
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

/** Notifications du professeur : nouveaux élèves, travail rendu, devoirs bientôt terminés. */
export async function getTeacherNotifications(teacherId: string): Promise<AppNotification[]> {
  const from = since();
  const soon = new Date(Date.now() + SOON_DAYS * 86_400_000);
  const [seen, joins, works, dues] = await Promise.all([
    seenAt(teacherId),
    db
      .select({ subjectId: subjects.id, subject: subjects.name, student: users.username, studentId: users.id, at: enrollments.joinedAt })
      .from(enrollments)
      .innerJoin(subjects, eq(subjects.id, enrollments.subjectId))
      .innerJoin(users, eq(users.id, enrollments.studentId))
      .where(and(eq(subjects.teacherId, teacherId), gt(enrollments.joinedAt, from)))
      .orderBy(desc(enrollments.joinedAt))
      .limit(LIMIT),
    db
      .select({
        subjectId: subjects.id,
        subject: subjects.name,
        assignmentId: assignments.id,
        title: assignments.title,
        studentId: users.id,
        student: users.username,
        at: max(attempts.createdAt),
      })
      .from(attempts)
      .innerJoin(subjects, eq(subjects.id, attempts.subjectId))
      .innerJoin(assignments, eq(assignments.id, attempts.assignmentId))
      .innerJoin(users, eq(users.id, attempts.studentId))
      .where(and(eq(subjects.teacherId, teacherId), gt(attempts.createdAt, from)))
      .groupBy(subjects.id, subjects.name, assignments.id, assignments.title, users.id, users.username)
      .orderBy(desc(max(attempts.createdAt)))
      .limit(LIMIT),
    db
      .select({ id: assignments.id, title: assignments.title, dueAt: assignments.dueAt, subjectId: subjects.id, subject: subjects.name })
      .from(assignments)
      .innerJoin(subjects, eq(subjects.id, assignments.subjectId))
      .where(and(eq(subjects.teacherId, teacherId), isNotNull(assignments.dueAt), gt(assignments.dueAt, sql`now()`), lte(assignments.dueAt, soon))),
  ]);

  return finish(
    [
      ...joins.map((j) => ({
        id: `join-${j.subjectId}-${j.studentId}`,
        kind: "join" as const,
        at: j.at.toISOString(),
        href: `/prof/matieres/${j.subjectId}`,
        subject: j.subject,
        student: j.student,
      })),
      ...works.map((w) => ({
        id: `work-${w.assignmentId}-${w.studentId}`,
        kind: "work" as const,
        at: (w.at ?? new Date()).toISOString(),
        href: `/prof/matieres/${w.subjectId}`,
        subject: w.subject,
        title: w.title,
        student: w.student,
      })),
      ...dues.map((d) => ({
        id: `due-${d.id}`,
        kind: "due" as const,
        // Le devoir devient « bientôt terminé » 3 jours avant la date limite
        at: new Date(Math.min(Date.now(), d.dueAt!.getTime() - SOON_DAYS * 86_400_000)).toISOString(),
        href: `/prof/matieres/${d.subjectId}`,
        subject: d.subject,
        title: d.title,
        dueAt: d.dueAt!.toISOString(),
      })),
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
      .select({ id: resources.id, title: resources.title, at: resources.createdAt, subject: subjects.name })
      .from(resources)
      .innerJoin(subjects, eq(subjects.id, resources.subjectId))
      .where(and(inArray(resources.subjectId, mine), gt(resources.createdAt, from)))
      .orderBy(desc(resources.createdAt))
      .limit(LIMIT),
    db
      .select({ id: assignments.id, title: assignments.title, at: assignments.createdAt, dueAt: assignments.dueAt, subject: subjects.name })
      .from(assignments)
      .innerJoin(subjects, eq(subjects.id, assignments.subjectId))
      .where(inArray(assignments.subjectId, mine))
      .orderBy(desc(assignments.createdAt))
      .limit(50),
  ]);
  const now = Date.now();
  return finish(
    [
      ...res.map((r) => ({ id: `res-${r.id}`, kind: "resource" as const, at: r.at.toISOString(), href: "/eleve", subject: r.subject, title: r.title })),
      ...asg
        .filter((a) => a.at > from)
        .map((a) => ({ id: `asg-${a.id}`, kind: "assignment" as const, at: a.at.toISOString(), href: "/eleve", subject: a.subject, title: a.title })),
      ...asg
        .filter((a) => a.dueAt && a.dueAt.getTime() > now && a.dueAt <= soon)
        .map((a) => ({
          id: `due-${a.id}`,
          kind: "due" as const,
          at: new Date(Math.min(now, a.dueAt!.getTime() - SOON_DAYS * 86_400_000)).toISOString(),
          href: "/eleve",
          subject: a.subject,
          title: a.title,
          dueAt: a.dueAt!.toISOString(),
        })),
    ],
    seen,
  );
}
