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
};

/** Analyse de la classe à partir des tentatives des élèves. */
export async function getSubjectInsights(subjectIds: string[]): Promise<Map<string, SubjectInsights>> {
  const t = await getT();
  const result = new Map<string, SubjectInsights>();
  for (const id of subjectIds) result.set(id, { subjectId: id, activeStudents: 0, errors: [], needHelp: [], autonomous: [] });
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

  for (const row of perStudent) {
    const s = result.get(row.subjectId)!;
    s.activeStudents++;
    const insight: StudentInsight = {
      studentId: row.studentId,
      username: row.username,
      attempts: row.total,
      successRate: Math.round((row.correct / row.total) * 100),
      avgHints: Math.round(row.avgHints * 10) / 10,
    };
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
