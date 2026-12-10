"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireStudent } from "@/lib/auth/session";
import type { FormState } from "@/lib/validation";

export async function joinSubjectAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const student = await requireStudent();
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  if (!/^[A-Z]{3}-[A-Z0-9]{6}$/.test(code)) {
    return { fieldErrors: { code: "Le code ressemble à MAT-7K3QX9." }, values: { code } };
  }
  const [subject] = await db
    .select({ id: schema.subjects.id, name: schema.subjects.name })
    .from(schema.subjects)
    .where(sql`upper(${schema.subjects.code}) = ${code}`)
    .limit(1);
  if (!subject) return { fieldErrors: { code: "Aucune matière ne correspond à ce code." }, values: { code } };

  const [already] = await db
    .select({ s: schema.enrollments.studentId })
    .from(schema.enrollments)
    .where(and(eq(schema.enrollments.subjectId, subject.id), eq(schema.enrollments.studentId, student.id)))
    .limit(1);
  if (already) return { error: `Vous êtes déjà inscrit(e) en ${subject.name}.` };

  await db.insert(schema.enrollments).values({ subjectId: subject.id, studentId: student.id });
  revalidatePath("/eleve");
  return { ok: true, message: `Bienvenue en ${subject.name} !` };
}
