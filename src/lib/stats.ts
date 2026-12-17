import "server-only";
import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { translateClassText } from "@/lib/levels";

const { subjects, enrollments, attempts, users, aiAdvice } = schema;

export type SubjectSummary = {
  id: string;
  name: string;
  level: string;
  color: string;
  code: string;
  shortCode: string;
  classId: string | null;
  description: string | null;
  createdAt: Date;
  students: number;
  chapters: number;
  resources: number;
  assignments: number;
  exercises: number;
  attempts: number;
  successRate: number | null;
};

export async function getSubjectSummaries(teacherId: string): Promise<SubjectSummary[]> {
  const t = await getT();
  const rows = await db
    .select({
      id: subjects.id,
      name: subjects.name,
      level: subjects.level,
      color: subjects.color,
      code: subjects.code,
      shortCode: subjects.shortCode,
      classId: subjects.classId,
      description: subjects.description,
      createdAt: subjects.createdAt,
      students: sql<number>`(select count(*) from enrollments e where e.subject_id = "subjects"."id")`.mapWith(Number),
      chapters: sql<number>`(select count(*) from chapters c where c.subject_id = "subjects"."id")`.mapWith(Number),
      resources: sql<number>`(select count(*) from resources r where r.subject_id = "subjects"."id")`.mapWith(Number),
      assignments: sql<number>`(select count(*) from assignments a where a.subject_id = "subjects"."id")`.mapWith(Number),
      exercises: sql<number>`(select count(*) from exercises x join assignments a on a.id = x.assignment_id where a.subject_id = "subjects"."id")`.mapWith(Number),
      attempts: sql<number>`(select count(*) from attempts t where t.subject_id = "subjects"."id")`.mapWith(Number),
      correct: sql<number>`(select count(*) from attempts t where t.subject_id = "subjects"."id" and t.is_correct)`.mapWith(Number),
    })
    .from(subjects)
    .where(eq(subjects.teacherId, teacherId))
    .orderBy(desc(subjects.createdAt), desc(subjects.id));

  return rows.map(({ correct, ...r }) => ({
    ...r,
    // Classe affichée dans la langue choisie
    level: translateClassText(r.level, t),
    successRate: r.attempts > 0 ? Math.round((correct / r.attempts) * 100) : null,
  }));
}

export type ChapterSlice = { id: string; subjectId: string; title: string; resources: number };

/** Tous les chapitres du professeur avec le nombre de cours (pour le graphique en anneau). */
export async function getChapterBreakdown(teacherId: string): Promise<ChapterSlice[]> {
  return db
    .select({
      id: schema.chapters.id,
      subjectId: schema.chapters.subjectId,
      title: schema.chapters.title,
      resources: sql<number>`(select count(*) from resources r where r.chapter_id = "chapters"."id")`.mapWith(Number),
    })
    .from(schema.chapters)
    .innerJoin(subjects, eq(subjects.id, schema.chapters.subjectId))
    .where(eq(subjects.teacherId, teacherId))
    .orderBy(schema.chapters.position, schema.chapters.createdAt);
}

export async function countDistinctStudents(subjectIds: string[]) {
  if (!subjectIds.length) return 0;
  const [row] = await db
    .select({ n: sql<number>`count(distinct ${enrollments.studentId})`.mapWith(Number) })
    .from(enrollments)
    .where(inArray(enrollments.subjectId, subjectIds));
  return row?.n ?? 0;
}

export type ErrorInsight = { tag: string; students: number; percent: number };
export type StudentInsight = {
  studentId: string;
  username: string;
  attempts: number;
  successRate: number;
  avgHints: number;
};
export type SubjectInsights = {
  subjectId: string;
  activeStudents: number;
  errors: ErrorInsight[];
  needHelp: (StudentInsight & { reason: string })[];
  autonomous: StudentInsight[];
  /** Tous les élèves actifs, les plus en difficulté en premier. */
  students: StudentInsight[];
  /** Exercices faits au total, et part des réponses justes (%). */
  attempts: number;
  successRate: number | null;
  /** Indices utilisés en moyenne par exercice. */
  avgHints: number | null;
};

/** Analyse de la classe à partir des tentatives des élèves. */
export async function getSubjectInsights(subjectIds: string[]): Promise<Map<string, SubjectInsights>> {
  const t = await getT();
  const result = new Map<string, SubjectInsights>();
  for (const id of subjectIds) result.set(id, { subjectId: id, activeStudents: 0, errors: [], needHelp: [], autonomous: [], students: [], attempts: 0, successRate: null, avgHints: null });
  if (!subjectIds.length) return result;

  const perStudent = await db
    .select({
      subjectId: attempts.subjectId,
      studentId: attempts.studentId,
      username: users.username,
      total: sql<number>`count(*)`.mapWith(Number),
      correct: sql<number>`count(*) filter (where ${attempts.isCorrect})`.mapWith(Number),
      avgHints: sql<number>`avg(${attempts.hintsUsed})`.mapWith(Number),
    })
    .from(attempts)
    .innerJoin(users, eq(users.id, attempts.studentId))
    .where(inArray(attempts.subjectId, subjectIds))
    .groupBy(attempts.subjectId, attempts.studentId, users.username);

  const perError = await db
    .select({
      subjectId: attempts.subjectId,
      tag: attempts.errorTag,
      students: sql<number>`count(distinct ${attempts.studentId})`.mapWith(Number),
    })
    .from(attempts)
    .where(and(inArray(attempts.subjectId, subjectIds), isNotNull(attempts.errorTag)))
    .groupBy(attempts.subjectId, attempts.errorTag);

  const sums = new Map<string, { correct: number; hints: number }>();
  for (const row of perStudent) {
    const s = result.get(row.subjectId)!;
    s.activeStudents++;
    s.attempts += row.total;
    const sum = sums.get(row.subjectId) ?? { correct: 0, hints: 0 };
    sum.correct += row.correct;
    sum.hints += row.avgHints * row.total;
    sums.set(row.subjectId, sum);
    const insight: StudentInsight = {
      studentId: row.studentId,
      username: row.username,
      attempts: row.total,
      successRate: Math.round((row.correct / row.total) * 100),
      avgHints: Math.round(row.avgHints * 10) / 10,
    };
    s.students.push(insight);
    if (insight.avgHints >= 2.5) s.needHelp.push({ ...insight, reason: t("{n} indices en moyenne par exercice", { n: insight.avgHints }) });
    else if (insight.successRate < 50) s.needHelp.push({ ...insight, reason: t("seulement {n} % de réussite", { n: insight.successRate }) });
    else if (insight.successRate >= 90 && insight.avgHints <= 0.5) s.autonomous.push(insight);
  }

  for (const row of perError) {
    const s = result.get(row.subjectId)!;
    if (!row.tag || !s.activeStudents) continue;
    s.errors.push({ tag: row.tag, students: row.students, percent: Math.round((row.students / s.activeStudents) * 100) });
  }

  for (const s of result.values()) {
    const sum = sums.get(s.subjectId);
    if (sum && s.attempts) {
      s.successRate = Math.round((sum.correct / s.attempts) * 100);
      s.avgHints = Math.round((sum.hints / s.attempts) * 10) / 10;
    }
    s.students.sort((a, b) => a.successRate - b.successRate || b.avgHints - a.avgHints);
    s.errors.sort((a, b) => b.percent - a.percent);
    s.needHelp.sort((a, b) => b.avgHints - a.avgHints || a.successRate - b.successRate);
    s.autonomous.sort((a, b) => b.successRate - a.successRate);
  }
  return result;
}

export async function getLatestAdvice(subjectIds: string[]) {
  if (!subjectIds.length) return new Map<string, { content: string; source: string; createdAt: Date }>();
  const rows = await db
    .selectDistinctOn([aiAdvice.subjectId], {
      subjectId: aiAdvice.subjectId,
      content: aiAdvice.content,
      source: aiAdvice.source,
      createdAt: aiAdvice.createdAt,
    })
    .from(aiAdvice)
    .where(inArray(aiAdvice.subjectId, subjectIds))
    .orderBy(aiAdvice.subjectId, desc(aiAdvice.createdAt));
  return new Map(rows.map((r) => [r.subjectId, r]));
}

export type HandInCounts = {
  /** Devoirs rendus (élève × devoir, tous les exercices faits). */
  handedIn: number;
  /** Dont rendus après la date limite. */
  late: number;
  /** Devoirs pas encore rendus par les élèves inscrits. */
  missing: number;
  /** Dont la date limite est déjà passée. */
  overdue: number;
};

/** Devoirs rendus / non rendus, pour tous les devoirs et tous les élèves inscrits du professeur. */
export async function getHandInCounts(teacherId: string): Promise<HandInCounts> {
  const res = await db.execute<{ expected: number; handed: number; late: number; overdue: number }>(sql`
    select
      count(*)::int as expected,
      (count(sub.id))::int as handed,
      (count(*) filter (where sub.id is not null and a.due_at is not null and sub.submitted_at > a.due_at))::int as late,
      (count(*) filter (where sub.id is null and a.due_at < now()))::int as overdue
    from assignments a
    join subjects s on s.id = a.subject_id
    join enrollments e on e.subject_id = a.subject_id
    left join submissions sub on sub.assignment_id = a.id and sub.student_id = e.student_id
    where s.teacher_id = ${teacherId}
  `);
  const row = (Array.isArray(res) ? res[0] : (res as unknown as { rows: Record<string, number>[] }).rows?.[0]) ?? {};
  const n = (v: unknown) => Number(v ?? 0);
  const expected = n(row.expected);
  const handedIn = n(row.handed);
  return { handedIn, late: n(row.late), missing: Math.max(0, expected - handedIn), overdue: n(row.overdue) };
}

export type AssignmentStat = {
  id: string;
  title: string;
  dueAt: Date | null;
  exercises: number;
  /** Élèves inscrits dans la matière. */
  enrolled: number;
  handedIn: number;
  late: number;
  /** Part des réponses justes (%), null si personne n'a encore répondu. */
  successRate: number | null;
  avgHints: number | null;
};

/** Résultats devoir par devoir d'une matière (les plus récents en premier). */
export async function getAssignmentStats(subjectId: string): Promise<AssignmentStat[]> {
  const res = await db.execute<Record<string, unknown>>(sql`
    select a.id, a.title, a.due_at,
      (select count(*) from exercises x where x.assignment_id = a.id)::int as exercises,
      (select count(*) from enrollments e where e.subject_id = a.subject_id)::int as enrolled,
      (select count(*) from submissions sub where sub.assignment_id = a.id)::int as handed,
      (select count(*) from submissions sub where sub.assignment_id = a.id and a.due_at is not null and sub.submitted_at > a.due_at)::int as late,
      (select round(100.0 * count(*) filter (where t.is_correct) / nullif(count(*), 0)) from attempts t where t.assignment_id = a.id)::int as success,
      (select round(avg(t.hints_used)::numeric, 1) from attempts t where t.assignment_id = a.id)::float as hints
    from assignments a
    where a.subject_id = ${subjectId}
    order by coalesce(a.due_at, a.created_at) desc
  `);
  const rows = (Array.isArray(res) ? res : (res as unknown as { rows: Record<string, unknown>[] }).rows) ?? [];
  return rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    dueAt: r.due_at ? new Date(r.due_at as string) : null,
    exercises: Number(r.exercises ?? 0),
    enrolled: Number(r.enrolled ?? 0),
    handedIn: Number(r.handed ?? 0),
    late: Number(r.late ?? 0),
    successRate: r.success == null ? null : Number(r.success),
    avgHints: r.hints == null ? null : Number(r.hints),
  }));
}
