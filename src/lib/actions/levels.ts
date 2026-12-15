"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { LEVEL_KINDS, LEVELS, OTHER_GRADE, classLabel } from "@/lib/levels";
import { getOwnedClass, getOwnedLevel } from "@/lib/school";
import type { FormState } from "@/lib/validation";

function refresh() {
  revalidatePath("/prof", "layout");
}

export async function createLevelAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const teacher = await requireTeacher();
  const kind = z.enum(LEVEL_KINDS).safeParse(formData.get("kind"));
  if (!kind.success) return { fieldErrors: { kind: "Choisissez un niveau." } };

  const inserted = await db
    .insert(schema.levels)
    .values({ teacherId: teacher.id, kind: kind.data })
    .onConflictDoNothing()
    .returning({ id: schema.levels.id });
  if (!inserted.length) return { fieldErrors: { kind: `Le ${LEVELS[kind.data].label} existe déjà.` } };

  refresh();
  return { ok: true, message: `${LEVELS[kind.data].label} créé.` };
}

export async function deleteLevelAction(formData: FormData) {
  const teacher = await requireTeacher();
  const level = await getOwnedLevel(String(formData.get("levelId") ?? ""), teacher.id);
  if (!level) return;
  // Les classes du niveau sont supprimées ; leurs matières restent (sans classe).
  await db.delete(schema.levels).where(eq(schema.levels.id, level.id));
  refresh();
}

export async function createClassAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const teacher = await requireTeacher();
  const level = await getOwnedLevel(String(formData.get("levelId") ?? ""), teacher.id);
  if (!level) return { error: "Niveau introuvable." };

  const grade = String(formData.get("grade") ?? "");
  const custom = String(formData.get("customName") ?? "").trim();
  const section = String(formData.get("section") ?? "").trim().slice(0, 20);
  const values = { grade, customName: custom, section };

  let name: string;
  if (grade === OTHER_GRADE) {
    if (custom.length < 2 || custom.length > 60) return { fieldErrors: { customName: "Écrivez le nom de la classe (2 à 60 caractères)." }, values };
    name = custom;
  } else if (LEVELS[level.kind].grades.includes(grade)) {
    name = grade;
  } else {
    return { fieldErrors: { grade: "Choisissez une classe." }, values };
  }

  const inserted = await db
    .insert(schema.classes)
    .values({ teacherId: teacher.id, levelId: level.id, name, section: section || null })
    .onConflictDoNothing()
    .returning({ id: schema.classes.id });
  if (!inserted.length) return { fieldErrors: { grade: `La classe « ${classLabel({ name, section: section || null })} » existe déjà.` }, values };

  refresh();
  return { ok: true, message: `Classe « ${classLabel({ name, section: section || null })} » créée.` };
}

export async function deleteClassAction(formData: FormData) {
  const teacher = await requireTeacher();
  const cls = await getOwnedClass(String(formData.get("classId") ?? ""), teacher.id);
  if (!cls) return;
  // Les matières de la classe restent, elles gardent le nom de la classe en texte.
  await db.delete(schema.classes).where(eq(schema.classes.id, cls.id));
  refresh();
}

