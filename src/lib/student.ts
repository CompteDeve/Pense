import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { classLabel, LEVELS, translateClassText } from "@/lib/levels";
import type { TFunction } from "@/lib/i18n/translate-core";

const { subjects, enrollments, users, classes, levels, assignments, submissions } = schema;

/** Classe et niveau d'une matière, dans la langue choisie. */
function placement(row: { level: string; className: string | null; section: string | null; levelKind: keyof typeof LEVELS | null }, t: TFunction) {
  return {
    className: row.className ? translateClassText(classLabel({ name: row.className, section: row.section }), t) : translateClassText(row.level, t),
    levelName: row.levelKind ? t(LEVELS[row.levelKind].label) : null,
  };
}

const subjectColumns = {
  id: subjects.id,
  name: subjects.name,
  description: subjects.description,
  color: subjects.color,
  level: subjects.level,
  className: classes.name,
  section: classes.section,
  levelKind: levels.kind,
  teacher: users.username,
};

/** Matières rejointes par l'élève, avec le nombre de cours, de devoirs et de devoirs à faire. */
export async function getStudentSubjects(studentId: string, t: TFunction) {
  const rows = await db
    .select({
      ...subjectColumns,
      joinedAt: enrollments.joinedAt,
      resources: sql<number>`(select count(*) from resources r where r.subject_id = "subjects"."id")`.mapWith(Number),
      assignments: sql<number>`(select count(*) from assignments a where a.subject_id = "subjects"."id")`.mapWith(Number),
      todo: sql<number>`(select count(*) from assignments a where a.subject_id = "subjects"."id"
        and not exists (select 1 from submissions s where s.assignment_id = a.id and s.student_id = ${studentId}))`.mapWith(Number),
      missing: sql<number>`(select count(*) from assignments a where a.subject_id = "subjects"."id" and a.due_at < now()
        and not exists (select 1 from submissions s where s.assignment_id = a.id and s.student_id = ${studentId}))`.mapWith(Number),
    })
    .from(enrollments)
    .innerJoin(subjects, eq(subjects.id, enrollments.subjectId))
    .innerJoin(users, eq(users.id, subjects.teacherId))
    .leftJoin(classes, eq(classes.id, subjects.classId))
    .leftJoin(levels, eq(levels.id, classes.levelId))
    .where(eq(enrollments.studentId, studentId))
    .orderBy(asc(subjects.name));
  return rows.map((r) => ({ ...r, ...placement(r, t) }));
}

/** Une matière, seulement si l'élève y est inscrit. */
export async function getEnrolledSubject(subjectId: string, studentId: string, t: TFunction) {
  const [row] = await db
    .select(subjectColumns)
    .from(enrollments)
    .innerJoin(subjects, eq(subjects.id, enrollments.subjectId))
    .innerJoin(users, eq(users.id, subjects.teacherId))
    .leftJoin(classes, eq(classes.id, subjects.classId))
    .leftJoin(levels, eq(levels.id, classes.levelId))
    .where(and(eq(enrollments.subjectId, subjectId), eq(enrollments.studentId, studentId)))
    .limit(1);
  return row ? { ...row, ...placement(row, t) } : null;
}

/** Devoirs d'une ou plusieurs matières, avec le rendu de l'élève (s'il existe). */
export async function getStudentAssignments(subjectIds: string[], studentId: string) {
  if (!subjectIds.length) return [];
  return db
    .select({
      id: assignments.id,
      subjectId: assignments.subjectId,
      title: assignments.title,
      dueAt: assignments.dueAt,
      lockAfterDue: assignments.lockAfterDue,
      createdAt: assignments.createdAt,
      exercises: sql<number>`(select count(*) from exercises x where x.assignment_id = "assignments"."id")`.mapWith(Number),
      submittedAt: submissions.submittedAt,
    })
    .from(assignments)
    .leftJoin(submissions, and(eq(submissions.assignmentId, assignments.id), eq(submissions.studentId, studentId)))
    .where(inArray(assignments.subjectId, subjectIds))
    .orderBy(sql`${assignments.createdAt} desc`);
}

/** Un devoir complet pour l'élève : exercices, fichiers, indices déjà reçus et rendu. Null si l'élève n'est pas inscrit. */
export async function getStudentAssignment(assignmentId: string, studentId: string) {
  const [a] = await db
    .select({
      id: assignments.id,
      subjectId: assignments.subjectId,
      title: assignments.title,
      instructions: assignments.instructions,
      dueAt: assignments.dueAt,
      createdAt: assignments.createdAt,
      maxHints: assignments.maxHints,
      lockAfterDue: assignments.lockAfterDue,
      subjectName: subjects.name,
      subjectColor: subjects.color,
    })
    .from(assignments)
    .innerJoin(subjects, eq(subjects.id, assignments.subjectId))
    .innerJoin(enrollments, and(eq(enrollments.subjectId, subjects.id), eq(enrollments.studentId, studentId)))
    .where(eq(assignments.id, assignmentId))
    .limit(1);
  if (!a) return null;

  const [exercises, files, hints, [submission], answers] = await Promise.all([
    db
      .select({ id: schema.exercises.id, position: schema.exercises.position, statement: schema.exercises.statement })
      .from(schema.exercises)
      .where(eq(schema.exercises.assignmentId, a.id))
      .orderBy(asc(schema.exercises.position)),
    db
      .select({ id: schema.assignmentFiles.id, exerciseId: schema.assignmentFiles.exerciseId, fileName: schema.assignmentFiles.fileName, mimeType: schema.assignmentFiles.mimeType })
      .from(schema.assignmentFiles)
      .where(eq(schema.assignmentFiles.assignmentId, a.id)),
    db
      .select({ exerciseId: schema.hintRequests.exerciseId, hint: schema.hintRequests.hint })
      .from(schema.hintRequests)
      .innerJoin(schema.exercises, eq(schema.exercises.id, schema.hintRequests.exerciseId))
      .where(and(eq(schema.exercises.assignmentId, a.id), eq(schema.hintRequests.studentId, studentId)))
      .orderBy(asc(schema.hintRequests.createdAt)),
    db
      .select({ id: submissions.id, submittedAt: submissions.submittedAt, fileName: submissions.fileName, mimeType: submissions.mimeType, hasFile: sql<boolean>`${submissions.storagePath} is not null` })
      .from(submissions)
      .where(and(eq(submissions.assignmentId, a.id), eq(submissions.studentId, studentId)))
      .limit(1),
    db
      .select({ exerciseId: schema.attempts.exerciseId, answer: schema.attempts.answer, isCorrect: schema.attempts.isCorrect, createdAt: schema.attempts.createdAt })
      .from(schema.attempts)
      .where(and(eq(schema.attempts.assignmentId, a.id), eq(schema.attempts.studentId, studentId)))
      .orderBy(asc(schema.attempts.createdAt)),
  ]);

  // La dernière réponse de l'élève à chaque exercice
  const answerOf = new Map(answers.map((x) => [x.exerciseId, x]));
  return {
    ...a,
    file: files.find((f) => !f.exerciseId) ?? null,
    exercises: exercises.map((e) => ({
      ...e,
      file: files.find((f) => f.exerciseId === e.id) ?? null,
      hints: hints.filter((h) => h.exerciseId === e.id).map((h) => h.hint),
      answer: answerOf.get(e.id) ?? null,
    })),
    submission: submission ?? null,
  };
}
