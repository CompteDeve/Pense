import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";

/** Chapitre d'une matière qui appartient bien à ce professeur. */
export async function getOwnedChapter(chapterId: string, teacherId: string, subjectId?: string) {
  if (!z.uuid().safeParse(chapterId).success) return null;
  const [row] = await db
    .select({ chapter: schema.chapters })
    .from(schema.chapters)
    .innerJoin(schema.subjects, eq(schema.subjects.id, schema.chapters.subjectId))
    .where(
      and(
        eq(schema.chapters.id, chapterId),
        eq(schema.subjects.teacherId, teacherId),
        subjectId ? eq(schema.chapters.subjectId, subjectId) : undefined,
      ),
    )
    .limit(1);
  return row?.chapter ?? null;
}

/** Chapitres d'une matière, dans l'ordre, avec le nombre de cours. */
export async function getSubjectChapters(subjectId: string) {
  return db
    .select({
      id: schema.chapters.id,
      title: schema.chapters.title,
      description: schema.chapters.description,
      position: schema.chapters.position,
      createdAt: schema.chapters.createdAt,
      resources: sql<number>`(select count(*) from resources r where r.chapter_id = "chapters"."id")`.mapWith(Number),
    })
    .from(schema.chapters)
    .where(eq(schema.chapters.subjectId, subjectId))
    .orderBy(asc(schema.chapters.position), asc(schema.chapters.createdAt));
}

/** Crée un chapitre à la fin de la matière. */
export async function insertChapter(subjectId: string, title: string, description?: string | null) {
  const [{ next }] = await db
    .select({ next: sql<number>`coalesce(max(${schema.chapters.position}), 0) + 1`.mapWith(Number) })
    .from(schema.chapters)
    .where(eq(schema.chapters.subjectId, subjectId));
  const [chapter] = await db
    .insert(schema.chapters)
    .values({ subjectId, title, description: description || null, position: next })
    .returning();
  return chapter;
}
