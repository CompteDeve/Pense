"use server";

import path from "node:path";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, notExists } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { assistantEnabled, extractAssignment, friendlyError, NO_KEY_MESSAGE, type AssignmentDraft } from "@/lib/assistant";
import { getOwnedChapter, insertChapter } from "@/lib/chapters";
import { getOwnedAssistantMessage, getOwnedDraft, NEW_DRAFT_TITLE } from "@/lib/drafts";
import { renderCoursePdf } from "@/lib/pdf";
import { UPLOAD_DIR, ensureDir, safeFileName } from "@/lib/storage";
import { fieldErrorsFrom, type FormState } from "@/lib/validation";
import { getOwnedSubject } from "./subjects";
import { getI18n, getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/translate-core";
import { translateClassText } from "@/lib/levels";

export async function createDraftAction(formData: FormData) {
  const teacher = await requireTeacher();
  const subject = await getOwnedSubject(String(formData.get("subjectId") ?? ""), teacher.id);
  const prompt = String(formData.get("prompt") ?? "").trim().slice(0, 4000);
  // On efface les discussions restées vides (ouvertes mais jamais commencées)
  await db
    .delete(schema.courseDrafts)
    .where(
      and(
        eq(schema.courseDrafts.teacherId, teacher.id),
        notExists(db.select({ one: schema.draftMessages.id }).from(schema.draftMessages).where(eq(schema.draftMessages.draftId, schema.courseDrafts.id))),
      ),
    );
  const [draft] = await db
    .insert(schema.courseDrafts)
    .values({ teacherId: teacher.id, subjectId: subject?.id ?? null, title: NEW_DRAFT_TITLE })
    .returning({ id: schema.courseDrafts.id });
  redirect(`/prof/assistant/${draft.id}${prompt ? `?q=${encodeURIComponent(prompt)}` : ""}`);
}

export async function deleteDraftAction(formData: FormData) {
  const teacher = await requireTeacher();
  const draft = await getOwnedDraft(String(formData.get("draftId") ?? ""), teacher.id);
  if (draft) await db.delete(schema.courseDrafts).where(eq(schema.courseDrafts.id, draft.id));
  revalidatePath("/prof/assistant");
  redirect("/prof/assistant");
}

export async function setDraftSubjectAction(draftId: string, subjectId: string) {
  const teacher = await requireTeacher();
  const draft = await getOwnedDraft(draftId, teacher.id);
  if (!draft) return;
  const subject = subjectId ? await getOwnedSubject(subjectId, teacher.id) : null;
  await db
    .update(schema.courseDrafts)
    .set({ subjectId: subject?.id ?? null })
    .where(and(eq(schema.courseDrafts.id, draft.id), eq(schema.courseDrafts.teacherId, teacher.id)));
  revalidatePath(`/prof/assistant/${draft.id}`);
}

const publishSchema = z.object({
  title: z.string().trim().min(2, msg("Le titre est obligatoire.")).max(120),
  description: z.string().trim().max(500).optional(),
});

/** Publie un message de l'IA comme cours PDF dans une matière. */
export async function publishPdfAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const teacher = await requireTeacher();
  const { t, intl } = await getI18n();
  const found = await getOwnedAssistantMessage(String(formData.get("messageId") ?? ""), teacher.id);
  if (!found) return { error: t("Message introuvable.") };
  const subject = await getOwnedSubject(String(formData.get("subjectId") ?? ""), teacher.id);
  if (!subject) return { fieldErrors: { subjectId: t("Choisissez une matière.") } };

  const raw = { title: String(formData.get("title") ?? ""), description: String(formData.get("description") ?? "") || undefined };
  const values = { title: raw.title, description: raw.description ?? "", newChapter: String(formData.get("newChapter") ?? "") };
  const parsed = publishSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values };

  // Chapitre existant, ou nouveau chapitre créé ici
  const chapterChoice = String(formData.get("chapterId") ?? "");
  let chapterId: string;
  if (chapterChoice === "__new__") {
    const name = values.newChapter.trim();
    if (name.length < 2 || name.length > 120) return { fieldErrors: { newChapter: t("Donnez un titre au nouveau chapitre.") }, values };
    chapterId = (await insertChapter(subject.id, name)).id;
  } else {
    const chapter = await getOwnedChapter(chapterChoice, teacher.id, subject.id);
    if (!chapter) return { fieldErrors: { chapterId: t("Choisissez un chapitre.") }, values };
    chapterId = chapter.id;
  }

  const pdf = await renderCoursePdf({
    title: parsed.data.title,
    subjectName: subject.name,
    level: translateClassText(subject.level, t),
    teacherName: teacher.username,
    markdown: found.message.content,
    intl,
  });

  const fileName = `${safeFileName(parsed.data.title).replace(/\.+$/, "")}.pdf`;
  const storedName = `${randomUUID()}-${fileName}`;
  await ensureDir(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, subject.id));
  await writeFile(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, subject.id, storedName), pdf);

  await db.insert(schema.resources).values({
    subjectId: subject.id,
    chapterId,
    title: parsed.data.title,
    description: parsed.data.description || null,
    kind: "file",
    fileName,
    storagePath: path.posix.join(subject.id, storedName),
    mimeType: "application/pdf",
    sizeBytes: pdf.length,
  });

  revalidatePath(`/prof/matieres/${subject.id}`);
  revalidatePath("/prof");
  return { ok: true, message: t("Cours publié dans {name}.", { name: subject.name }), values: { subjectId: subject.id } };
}

export type AssignmentPrepResult = { ok: true; draft: AssignmentDraft } | { ok: false; error: string };

/** Prépare un devoir (exercices + réponses) à partir d'un message de l'IA. */
export async function prepareAssignmentAction(messageId: string): Promise<AssignmentPrepResult> {
  const teacher = await requireTeacher();
  const t = await getT();
  if (!assistantEnabled()) return { ok: false, error: t(NO_KEY_MESSAGE) };
  const found = await getOwnedAssistantMessage(messageId, teacher.id);
  if (!found) return { ok: false, error: t("Message introuvable.") };
  try {
    const draft = await extractAssignment(found.message.content);
    if (!draft || draft.exercises.length === 0) return { ok: false, error: t("L'IA n'a pas trouvé d'exercices dans ce message.") };
    return { ok: true, draft };
  } catch (e) {
    console.error("[assistant] devoir", e);
    return { ok: false, error: friendlyError(e, t) };
  }
}
