"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { generateShortCode, generateSubjectCode } from "@/lib/codes";
import { classLabel } from "@/lib/levels";
import { getOwnedClass } from "@/lib/school";
import { removeSubjectFolder } from "@/lib/storage";
import { fieldErrorsFrom, SUBJECT_COLORS, type FormState } from "@/lib/validation";
import { msg } from "@/lib/i18n/translate-core";

const subjectSchema = z.object({
  name: z.string().trim().min(2, msg("Le nom de la matière est obligatoire.")).max(60, msg("60 caractères maximum.")),
  description: z.string().trim().max(500, msg("500 caractères maximum.")).optional(),
  color: z.enum(SUBJECT_COLORS).catch(SUBJECT_COLORS[0]),
});

/** Vérifie que la matière appartient bien au professeur connecté. */
export async function getOwnedSubject(subjectId: string, teacherId: string) {
  if (!z.uuid().safeParse(subjectId).success) return null;
  const [subject] = await db
    .select()
    .from(schema.subjects)
    .where(and(eq(schema.subjects.id, subjectId), eq(schema.subjects.teacherId, teacherId)))
    .limit(1);
  return subject ?? null;
}

export async function createSubjectAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const teacher = await requireTeacher();
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const parsed = subjectSchema.safeParse(raw);
  const cls = await getOwnedClass(raw.classId ?? "", teacher.id);
  if (!parsed.success || !cls) {
    return {
      fieldErrors: { ...(parsed.success ? {} : fieldErrorsFrom(parsed.error)), ...(cls ? {} : { classId: msg("Choisissez une classe.") }) },
      values: raw,
    };
  }

  let created: { id: string } | undefined;
  for (let i = 0; i < 10 && !created; i++) {
    try {
      [created] = await db
        .insert(schema.subjects)
        .values({
          teacherId: teacher.id,
          name: parsed.data.name,
          classId: cls.id,
          level: classLabel(cls),
          description: parsed.data.description || null,
          color: parsed.data.color,
          code: generateSubjectCode(parsed.data.name),
          shortCode: generateShortCode(parsed.data.name, i < 6 ? 3 : 4),
        })
        .returning({ id: schema.subjects.id });
    } catch (e) {
      // Collision très rare sur un code unique : on réessaie avec de nouveaux codes.
      if (i === 9) {
        console.error(e);
        return { error: msg("Impossible de créer la matière. Réessayez."), values: raw };
      }
    }
  }

  revalidatePath("/prof", "layout");
  redirect(`/prof/matieres/${created!.id}`);
}

export async function updateSubjectAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const teacher = await requireTeacher();
  const subjectId = String(formData.get("subjectId") ?? "");
  const subject = await getOwnedSubject(subjectId, teacher.id);
  if (!subject) return { error: msg("Matière introuvable.") };

  const raw = Object.fromEntries(formData) as Record<string, string>;
  const parsed = subjectSchema.safeParse(raw);
  // Une ancienne matière sans classe peut garder son texte de classe (choix vide).
  const cls = raw.classId ? await getOwnedClass(raw.classId, teacher.id) : null;
  const classMissing = raw.classId ? !cls : !!subject.classId;
  if (!parsed.success || classMissing) {
    return {
      fieldErrors: { ...(parsed.success ? {} : fieldErrorsFrom(parsed.error)), ...(classMissing ? { classId: msg("Choisissez une classe.") } : {}) },
      values: raw,
    };
  }

  // Les codes de la matière ne changent jamais.
  await db
    .update(schema.subjects)
    .set({
      name: parsed.data.name,
      ...(cls ? { classId: cls.id, level: classLabel(cls) } : {}),
      description: parsed.data.description || null,
      color: parsed.data.color,
    })
    .where(eq(schema.subjects.id, subject.id));

  revalidatePath("/prof", "layout");
  return { ok: true, message: msg("Matière mise à jour.") };
}

export async function deleteSubjectAction(formData: FormData) {
  const teacher = await requireTeacher();
  const subject = await getOwnedSubject(String(formData.get("subjectId") ?? ""), teacher.id);
  if (!subject) return;
  await db.delete(schema.subjects).where(eq(schema.subjects.id, subject.id));
  await removeSubjectFolder(subject.id);
  revalidatePath("/prof", "layout");
  redirect("/prof/matieres");
}

export async function removeStudentAction(formData: FormData) {
  const teacher = await requireTeacher();
  const subject = await getOwnedSubject(String(formData.get("subjectId") ?? ""), teacher.id);
  const studentId = String(formData.get("studentId") ?? "");
  if (!subject || !z.uuid().safeParse(studentId).success) return;
  await db
    .delete(schema.enrollments)
    .where(and(eq(schema.enrollments.subjectId, subject.id), eq(schema.enrollments.studentId, studentId)));
  revalidatePath(`/prof/matieres/${subject.id}`);
  revalidatePath("/prof");
}
