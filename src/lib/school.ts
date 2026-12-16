import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { LEVEL_KINDS, LEVEL_SHORT, LEVELS, classLabel, translateClassText, type LevelKind } from "@/lib/levels";
import { getT } from "@/lib/i18n/server";

export type ClassInfo = {
  id: string;
  levelId: string;
  levelKind: LevelKind;
  name: string;
  section: string | null;
  /** Nom traduit de la classe, ex. « 3ème année collège B ». */
  label: string;
  createdAt: Date;
  subjects: number;
  students: number;
};

export type LevelInfo = {
  id: string;
  kind: LevelKind;
  /** Nom traduit du niveau, ex. « Niveau Collège ». */
  label: string;
  short: string;
  color: string;
  createdAt: Date;
  classes: ClassInfo[];
  subjects: number;
  students: number;
};

/** Niveaux du professeur (dans l'ordre Primaire → Universitaire), avec leurs classes et quelques chiffres. */
export async function getTeacherLevels(teacherId: string): Promise<LevelInfo[]> {
  const t = await getT();
  const [levelRows, classRows, levelStudentRows] = await Promise.all([
    db.select().from(schema.levels).where(eq(schema.levels.teacherId, teacherId)),
    db
      .select({
        id: schema.classes.id,
        levelId: schema.classes.levelId,
        name: schema.classes.name,
        section: schema.classes.section,
        createdAt: schema.classes.createdAt,
        subjects: sql<number>`(select count(*) from subjects s where s.class_id = "classes"."id")`.mapWith(Number),
        students: sql<number>`(select count(distinct e.student_id) from enrollments e join subjects s on s.id = e.subject_id where s.class_id = "classes"."id")`.mapWith(Number),
      })
      .from(schema.classes)
      .where(eq(schema.classes.teacherId, teacherId))
      .orderBy(asc(schema.classes.name), asc(schema.classes.section)),
    // Élèves différents par niveau (un élève compté une seule fois, même dans plusieurs classes du niveau)
    db
      .select({
        levelId: schema.classes.levelId,
        students: sql<number>`count(distinct ${schema.enrollments.studentId})`.mapWith(Number),
      })
      .from(schema.enrollments)
      .innerJoin(schema.subjects, eq(schema.subjects.id, schema.enrollments.subjectId))
      .innerJoin(schema.classes, eq(schema.classes.id, schema.subjects.classId))
      .where(eq(schema.classes.teacherId, teacherId))
      .groupBy(schema.classes.levelId),
  ]);
  const levelStudents = new Map(levelStudentRows.map((r) => [r.levelId, r.students]));

  const kindOf = new Map(levelRows.map((l) => [l.id, l.kind]));
  return levelRows
    .sort((a, b) => LEVEL_KINDS.indexOf(a.kind) - LEVEL_KINDS.indexOf(b.kind))
    .map((l) => {
      const grades = LEVELS[l.kind].grades;
      const order = (n: string) => {
        const i = grades.indexOf(n);
        return i === -1 ? grades.length : i;
      };
      const classes = classRows
        .filter((c) => c.levelId === l.id)
        .map((c) => ({ ...c, levelKind: kindOf.get(c.levelId)!, label: translateClassText(classLabel(c), t) }))
        .sort((a, b) => order(a.name) - order(b.name) || a.label.localeCompare(b.label));
      return {
        id: l.id,
        kind: l.kind,
        label: t(LEVELS[l.kind].label),
        short: t(LEVEL_SHORT[l.kind]),
        color: LEVELS[l.kind].color,
        createdAt: l.createdAt,
        classes,
        subjects: classes.reduce((n, c) => n + c.subjects, 0),
        students: levelStudents.get(l.id) ?? 0,
      };
    });
}

/** Choix de classe pour le formulaire de matière, groupé par niveau. */
export type ClassOptionGroup = { label: string; options: { id: string; label: string }[] };

export async function getClassOptions(teacherId: string): Promise<ClassOptionGroup[]> {
  const levels = await getTeacherLevels(teacherId);
  return levels
    .filter((l) => l.classes.length)
    .map((l) => ({ label: l.label, options: l.classes.map((c) => ({ id: c.id, label: c.label })) }));
}

export async function getOwnedClass(classId: string, teacherId: string) {
  if (!z.uuid().safeParse(classId).success) return null;
  const [row] = await db
    .select()
    .from(schema.classes)
    .where(and(eq(schema.classes.id, classId), eq(schema.classes.teacherId, teacherId)))
    .limit(1);
  return row ?? null;
}

export async function getOwnedLevel(levelId: string, teacherId: string) {
  if (!z.uuid().safeParse(levelId).success) return null;
  const [row] = await db
    .select()
    .from(schema.levels)
    .where(and(eq(schema.levels.id, levelId), eq(schema.levels.teacherId, teacherId)))
    .limit(1);
  return row ?? null;
}
