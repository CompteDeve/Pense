"use server";

import { revalidatePath } from "next/cache";
import { and, asc, count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireStudent } from "@/lib/auth/session";
import { getI18n } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/translate-core";
import { removeStored } from "@/lib/storage";
import { checkAssignmentFile, realFile, storeAssignmentFile } from "@/lib/assignment-upload";
import { generateHint, gradeAnswers } from "@/lib/tutor";
import { isClosed } from "@/lib/assignment-status";
import type { FormState } from "@/lib/validation";

const { assignments, exercises, enrollments, submissions, hintRequests, assignmentFiles, attempts } = schema;

/** Le devoir d'un exercice, seulement si l'élève est inscrit dans la matière. */
async function exerciseForStudent(exerciseId: string, studentId: string) {
  const [row] = await db
    .select({
      id: exercises.id,
      position: exercises.position,
      statement: exercises.statement,
      expectedAnswer: exercises.expectedAnswer,
      assignmentId: assignments.id,
      maxHints: assignments.maxHints,
      dueAt: assignments.dueAt,
      lockAfterDue: assignments.lockAfterDue,
    })
    .from(exercises)
    .innerJoin(assignments, eq(assignments.id, exercises.assignmentId))
    .innerJoin(enrollments, and(eq(enrollments.subjectId, assignments.subjectId), eq(enrollments.studentId, studentId)))
    .where(eq(exercises.id, exerciseId))
    .limit(1);
  return row ?? null;
}

async function alreadySubmitted(assignmentId: string, studentId: string) {
  const [row] = await db
    .select({ id: submissions.id })
    .from(submissions)
    .where(and(eq(submissions.assignmentId, assignmentId), eq(submissions.studentId, studentId)))
    .limit(1);
  return !!row;
}

export type HintResult = { ok: true; hint: string; used: number; max: number } | { ok: false; error: string };

/** Demande un indice à l'IA pour un exercice (jamais la réponse), dans la limite fixée par le professeur. */
export async function requestHintAction(exerciseId: string, draft: string): Promise<HintResult> {
  const student = await requireStudent();
  const { locale, t } = await getI18n();
  if (!z.uuid().safeParse(exerciseId).success) return { ok: false, error: t("Exercice introuvable.") };

  const exercise = await exerciseForStudent(exerciseId, student.id);
  if (!exercise) return { ok: false, error: t("Exercice introuvable.") };
  if (await alreadySubmitted(exercise.assignmentId, student.id)) return { ok: false, error: t("Ce devoir est déjà rendu.") };
  if (isClosed(exercise)) return { ok: false, error: t("La date limite est passée : ce devoir ne peut plus être rendu.") };

  const previous = await db
    .select({ hint: hintRequests.hint })
    .from(hintRequests)
    .where(and(eq(hintRequests.exerciseId, exercise.id), eq(hintRequests.studentId, student.id)))
    .orderBy(asc(hintRequests.createdAt));
  if (exercise.maxHints <= 0) return { ok: false, error: t("Le professeur n'a pas prévu d'indice pour ce devoir.") };
  if (previous.length >= exercise.maxHints) return { ok: false, error: t("Vous avez utilisé tous les indices pour cet exercice.") };

  const [file] = await db
    .select({ storagePath: assignmentFiles.storagePath, mimeType: assignmentFiles.mimeType })
    .from(assignmentFiles)
    .where(eq(assignmentFiles.exerciseId, exercise.id))
    .limit(1);

  const hint = await generateHint({
    exercise: { ...exercise, file: file ?? null },
    level: previous.length + 1,
    maxHints: exercise.maxHints,
    previousHints: previous.map((p) => p.hint),
    draft: draft.slice(0, 4000),
    locale,
    t,
  });

  // N'enregistrer l'indice que si la limite n'a pas été atteinte entre-temps (double clic)
  const inserted = await db.execute(sql`
    insert into hint_requests (exercise_id, student_id, hint)
    select ${exercise.id}, ${student.id}, ${hint}
    where (select count(*) from hint_requests where exercise_id = ${exercise.id} and student_id = ${student.id}) < ${exercise.maxHints}
    returning id`);
  if (!inserted.length) return { ok: false, error: t("Vous avez utilisé tous les indices pour cet exercice.") };

  return { ok: true, hint, used: previous.length + 1, max: exercise.maxHints };
}

/** Rend un devoir : réponses aux exercices, et un PDF ou une photo du travail (facultatif). Un seul rendu par devoir. */
export async function submitAssignmentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const student = await requireStudent();
  const assignmentId = String(formData.get("assignmentId") ?? "");
  if (!z.uuid().safeParse(assignmentId).success) return { error: msg("Devoir introuvable.") };

  const [assignment] = await db
    .select({ id: assignments.id, subjectId: assignments.subjectId, dueAt: assignments.dueAt, lockAfterDue: assignments.lockAfterDue })
    .from(assignments)
    .innerJoin(enrollments, and(eq(enrollments.subjectId, assignments.subjectId), eq(enrollments.studentId, student.id)))
    .where(eq(assignments.id, assignmentId))
    .limit(1);
  if (!assignment) return { error: msg("Devoir introuvable.") };
  if (await alreadySubmitted(assignment.id, student.id)) return { error: msg("Ce devoir est déjà rendu.") };
  if (isClosed(assignment)) return { error: msg("La date limite est passée : ce devoir ne peut plus être rendu.") };

  const list = await db
    .select({ id: exercises.id, position: exercises.position, statement: exercises.statement, expectedAnswer: exercises.expectedAnswer })
    .from(exercises)
    .where(eq(exercises.assignmentId, assignment.id))
    .orderBy(asc(exercises.position));

  const answers = list.map((e) => String(formData.get(`answer_${e.id}`) ?? "").trim().slice(0, 4000));
  const values = Object.fromEntries(list.map((e, i) => [`answer_${e.id}`, answers[i]]));
  const work = realFile(formData.get("workFile"));
  if (work) {
    const problem = checkAssignmentFile(work);
    if (problem) return { fieldErrors: { workFile: problem }, values };
  }
  // Sans fichier joint, chaque exercice doit avoir une réponse ; un devoir sans exercice demande un fichier
  if (!work) {
    if (!list.length) return { fieldErrors: { workFile: msg("Ajoutez votre travail (PDF ou photo) pour rendre ce devoir.") }, values };
    if (answers.some((a) => !a)) return { error: msg("Répondez à tous les exercices, ou ajoutez votre travail en PDF ou en photo."), values };
  }

  // Nombre d'indices utilisés par exercice
  const hintCounts = await db
    .select({ exerciseId: hintRequests.exerciseId, n: count() })
    .from(hintRequests)
    .where(eq(hintRequests.studentId, student.id))
    .groupBy(hintRequests.exerciseId);
  const hintsOf = new Map(hintCounts.map((h) => [h.exerciseId, h.n]));

  const files = list.length
    ? await db
        .select({ exerciseId: assignmentFiles.exerciseId, storagePath: assignmentFiles.storagePath, mimeType: assignmentFiles.mimeType })
        .from(assignmentFiles)
        .where(eq(assignmentFiles.assignmentId, assignment.id))
    : [];
  const graded = await gradeAnswers(
    list.map((e) => ({ ...e, file: files.find((f) => f.exerciseId === e.id) ?? null })),
    answers,
  );

  const stored = work ? await storeAssignmentFile(assignment.subjectId, work, "rendus") : null;
  try {
    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(submissions)
        .values({ assignmentId: assignment.id, studentId: student.id, ...(stored ?? {}) })
        .onConflictDoNothing()
        .returning({ id: submissions.id });
      if (!created) throw new Error("already-submitted");
      // Un exercice sans réponse écrite (travail rendu en fichier) n'est pas compté dans les statistiques
      const rows = list.flatMap((e, i) =>
        answers[i]
          ? [{
              exerciseId: e.id,
              assignmentId: assignment.id,
              subjectId: assignment.subjectId,
              studentId: student.id,
              answer: answers[i],
              isCorrect: graded[i]?.correct ?? false,
              errorTag: graded[i]?.errorTag ?? null,
              hintsUsed: hintsOf.get(e.id) ?? 0,
            }]
          : [],
      );
      if (rows.length) await tx.insert(attempts).values(rows);
    });
  } catch (err) {
    await removeStored(stored?.storagePath);
    if (err instanceof Error && err.message === "already-submitted") return { error: msg("Ce devoir est déjà rendu.") };
    console.error(err);
    return { error: msg("Impossible de rendre le devoir. Réessayez."), values };
  }

  revalidatePath(`/eleve/devoirs/${assignment.id}`);
  revalidatePath(`/eleve/matieres/${assignment.subjectId}`);
  revalidatePath("/eleve");
  return { ok: true, message: msg("Devoir rendu.") };
}
