"use server";

import path from "node:path";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { getOwnedChapter, insertChapter } from "@/lib/chapters";
import { UPLOAD_DIR, ensureDir, removeStored, safeFileName } from "@/lib/storage";
import { MAX_ASSIGNMENT_FILE_MB, assignmentFileExtension, isAcceptedAssignmentFile } from "@/lib/assignment-files";
import { fieldErrorsFrom, type FormState } from "@/lib/validation";
import { getOwnedSubject } from "./subjects";
import { msg } from "@/lib/i18n/translate-core";

/* -------------------------------- Chapitres ------------------------------- */

const chapterSchema = z.object({
  title: z.string().trim().min(2, msg("Le titre du chapitre est obligatoire.")).max(120, msg("120 caractères maximum.")),
  description: z.string().trim().max(500, msg("500 caractères maximum.")).optional(),
});

export async function createChapterAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const teacher = await requireTeacher();
  const subject = await getOwnedSubject(String(formData.get("subjectId") ?? ""), teacher.id);
  if (!subject) return { error: msg("Matière introuvable.") };
  const raw = { title: String(formData.get("title") ?? ""), description: String(formData.get("description") ?? "") };
  const parsed = chapterSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: raw };

  await insertChapter(subject.id, parsed.data.title, parsed.data.description);
  revalidatePath(`/prof/matieres/${subject.id}`);
  revalidatePath("/prof");
  return { ok: true, message: msg("Chapitre créé.") };
}

export async function updateChapterAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const teacher = await requireTeacher();
  const chapter = await getOwnedChapter(String(formData.get("chapterId") ?? ""), teacher.id);
  if (!chapter) return { error: msg("Chapitre introuvable.") };
  const raw = { title: String(formData.get("title") ?? ""), description: String(formData.get("description") ?? "") };
  const parsed = chapterSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: raw };

  await db
    .update(schema.chapters)
    .set({ title: parsed.data.title, description: parsed.data.description || null })
    .where(eq(schema.chapters.id, chapter.id));
  revalidatePath(`/prof/matieres/${chapter.subjectId}`);
  revalidatePath("/prof");
  return { ok: true, message: msg("Chapitre modifié.") };
}

export async function deleteChapterAction(formData: FormData) {
  const teacher = await requireTeacher();
  const chapter = await getOwnedChapter(String(formData.get("chapterId") ?? ""), teacher.id);
  if (!chapter) return;
  const files = await db
    .select({ storagePath: schema.resources.storagePath })
    .from(schema.resources)
    .where(eq(schema.resources.chapterId, chapter.id));
  await db.delete(schema.chapters).where(eq(schema.chapters.id, chapter.id));
  await Promise.all(files.map((f) => removeStored(f.storagePath)));
  revalidatePath(`/prof/matieres/${chapter.subjectId}`);
  revalidatePath("/prof");
}

/* ------------------------------ Cours (liens) ----------------------------- */

const linkSchema = z.object({
  title: z.string().trim().min(2, msg("Le titre est obligatoire.")).max(120),
  description: z.string().trim().max(500).optional(),
  url: z.url({ message: msg("Lien invalide (ex. https://www.youtube.com/...).") }).refine((u) => /^https?:\/\//i.test(u), "Le lien doit commencer par http:// ou https://"),
});

export async function addLinkResourceAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const teacher = await requireTeacher();
  const subject = await getOwnedSubject(String(formData.get("subjectId") ?? ""), teacher.id);
  if (!subject) return { error: msg("Matière introuvable.") };
  const chapter = await getOwnedChapter(String(formData.get("chapterId") ?? ""), teacher.id, subject.id);
  if (!chapter) return { error: msg("Chapitre introuvable.") };

  const raw = Object.fromEntries(formData) as Record<string, string>;
  const parsed = linkSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: raw };

  await db.insert(schema.resources).values({
    subjectId: subject.id,
    chapterId: chapter.id,
    title: parsed.data.title,
    description: parsed.data.description || null,
    kind: "link",
    url: parsed.data.url,
  });
  revalidatePath(`/prof/matieres/${subject.id}`);
  revalidatePath("/prof");
  return { ok: true, message: msg("Lien ajouté.") };
}

export async function deleteResourceAction(formData: FormData) {
  const teacher = await requireTeacher();
  const resourceId = String(formData.get("resourceId") ?? "");
  if (!z.uuid().safeParse(resourceId).success) return;

  const [row] = await db
    .select({ resource: schema.resources, teacherId: schema.subjects.teacherId })
    .from(schema.resources)
    .innerJoin(schema.subjects, eq(schema.subjects.id, schema.resources.subjectId))
    .where(eq(schema.resources.id, resourceId))
    .limit(1);
  if (!row || row.teacherId !== teacher.id) return;

  await db.delete(schema.resources).where(eq(schema.resources.id, resourceId));
  await removeStored(row.resource.storagePath);
  revalidatePath(`/prof/matieres/${row.resource.subjectId}`);
  revalidatePath("/prof");
}

/* --------------------------------- Devoirs -------------------------------- */

const assignmentSchema = z.object({
  title: z.string().trim().min(2, msg("Le titre du devoir est obligatoire.")).max(120),
  instructions: z.string().trim().max(2000).optional(),
  dueAt: z
    .string()
    .optional()
    .transform((v) => (v ? new Date(v) : null))
    .refine((d) => d === null || !Number.isNaN(d.getTime()), msg("Date invalide.")),
  maxHints: z.coerce.number().int().min(1, msg("Au moins 1 indice.")).max(5, msg("5 indices maximum.")),
  exercises: z
    .array(
      z.object({
        statement: z.string().trim().max(2000),
        expectedAnswer: z.string().trim().max(500).optional(),
        hasFile: z.boolean(),
      }),
    )
    .max(30, msg("30 exercices maximum."))
    .refine((list) => list.every((e) => e.statement || e.hasFile), msg("Chaque exercice doit avoir un énoncé ou un fichier.")),
  hasAssignmentFile: z.boolean(),
}).refine((d) => d.exercises.length > 0 || d.hasAssignmentFile, {
  path: ["exercises"],
  message: msg("Ajoutez au moins un exercice, ou le fichier du devoir."),
});

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

/** Un fichier envoyé par le formulaire (les champs fichier vides arrivent comme un fichier de 0 octet). */
function realFile(v: FormDataEntryValue | null | undefined): File | null {
  return v instanceof File && v.size > 0 ? v : null;
}

function checkAssignmentFile(file: File): string | null {
  if (!isAcceptedAssignmentFile(file.name)) return msg("Seuls les PDF et les images (PNG, JPG, WEBP, GIF) sont acceptés.");
  if (file.size > MAX_ASSIGNMENT_FILE_MB * 1024 * 1024) return msg("Fichier trop lourd : 10 Mo maximum par fichier.");
  return null;
}

/** Enregistre le fichier dans le dossier de la matière et renvoie ses informations. */
async function storeAssignmentFile(subjectId: string, file: File) {
  const storedName = `${randomUUID()}-${safeFileName(file.name)}`;
  const storagePath = path.posix.join(subjectId, "devoirs", storedName);
  await ensureDir(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, subjectId, "devoirs"));
  await writeFile(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, storagePath), Buffer.from(await file.arrayBuffer()));
  return {
    storagePath,
    fileName: file.name.slice(0, 200),
    mimeType: MIME_BY_EXT[assignmentFileExtension(file.name)] ?? "application/octet-stream",
    fileSize: file.size,
  };
}

export async function createAssignmentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const teacher = await requireTeacher();
  const subject = await getOwnedSubject(String(formData.get("subjectId") ?? ""), teacher.id);
  if (!subject) return { error: msg("Matière introuvable.") };

  const statements = formData.getAll("statement").map(String);
  const answers = formData.getAll("expectedAnswer").map(String);
  const exerciseFiles = formData.getAll("exerciseFile").map(realFile);
  const assignmentFile = realFile(formData.get("assignmentFile"));
  const values = { title: String(formData.get("title") ?? ""), instructions: String(formData.get("instructions") ?? "") };

  // Vérifier les fichiers avant tout
  for (const f of [assignmentFile, ...exerciseFiles]) {
    const problem = f && checkAssignmentFile(f);
    if (problem) return { fieldErrors: { files: problem }, values };
  }

  const exercises = statements
    .map((statement, i) => ({ statement, expectedAnswer: answers[i] ?? "", file: exerciseFiles[i] ?? null }))
    .filter((e) => e.statement.trim() || e.expectedAnswer.trim() || e.file)
    .map((e) => ({ ...e, hasFile: !!e.file }));

  const parsed = assignmentSchema.safeParse({
    title: formData.get("title"),
    instructions: formData.get("instructions") ?? undefined,
    dueAt: formData.get("dueAt") || undefined,
    maxHints: formData.get("maxHints") ?? 3,
    exercises: exercises.map(({ statement, expectedAnswer, hasFile }) => ({ statement, expectedAnswer, hasFile })),
    hasAssignmentFile: !!assignmentFile,
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values };

  const data = parsed.data;

  // Enregistrer les fichiers, puis le devoir ; en cas d'erreur, on efface les fichiers déjà écrits
  const stored: { exerciseIndex: number | null; info: Awaited<ReturnType<typeof storeAssignmentFile>> }[] = [];
  try {
    if (assignmentFile) stored.push({ exerciseIndex: null, info: await storeAssignmentFile(subject.id, assignmentFile) });
    for (const [i, e] of exercises.entries()) {
      if (e.file) stored.push({ exerciseIndex: i, info: await storeAssignmentFile(subject.id, e.file) });
    }

    await db.transaction(async (tx) => {
      const [assignment] = await tx
        .insert(schema.assignments)
        .values({
          subjectId: subject.id,
          title: data.title,
          instructions: data.instructions || null,
          dueAt: data.dueAt,
          maxHints: data.maxHints,
          neverGiveAnswer: true,
        })
        .returning({ id: schema.assignments.id });
      const exerciseIds = data.exercises.length
        ? await tx
            .insert(schema.exercises)
            .values(
              data.exercises.map((e, i) => ({
                assignmentId: assignment.id,
                position: i + 1,
                statement: e.statement,
                expectedAnswer: e.expectedAnswer || null,
              })),
            )
            .returning({ id: schema.exercises.id, position: schema.exercises.position })
        : [];
      const idAt = new Map(exerciseIds.map((x) => [x.position - 1, x.id]));
      if (stored.length) {
        await tx.insert(schema.assignmentFiles).values(
          stored.map((f) => ({
            assignmentId: assignment.id,
            exerciseId: f.exerciseIndex === null ? null : (idAt.get(f.exerciseIndex) ?? null),
            ...f.info,
          })),
        );
      }
    });
  } catch (err) {
    await Promise.all(stored.map((f) => removeStored(f.info.storagePath)));
    console.error(err);
    return { error: msg("Impossible d'enregistrer le devoir. Réessayez."), values };
  }

  revalidatePath(`/prof/matieres/${subject.id}`);
  revalidatePath("/prof");
  return { ok: true, message: msg("Devoir publié.") };
}

export async function deleteAssignmentAction(formData: FormData) {
  const teacher = await requireTeacher();
  const assignmentId = String(formData.get("assignmentId") ?? "");
  if (!z.uuid().safeParse(assignmentId).success) return;

  const [row] = await db
    .select({ subjectId: schema.assignments.subjectId })
    .from(schema.assignments)
    .innerJoin(schema.subjects, eq(schema.subjects.id, schema.assignments.subjectId))
    .where(and(eq(schema.assignments.id, assignmentId), eq(schema.subjects.teacherId, teacher.id)))
    .limit(1);
  if (!row) return;

  const files = await db
    .select({ storagePath: schema.assignmentFiles.storagePath })
    .from(schema.assignmentFiles)
    .where(eq(schema.assignmentFiles.assignmentId, assignmentId));
  await db.delete(schema.assignments).where(eq(schema.assignments.id, assignmentId));
  await Promise.all(files.map((f) => removeStored(f.storagePath)));
  revalidatePath(`/prof/matieres/${row.subjectId}`);
  revalidatePath("/prof");
}
