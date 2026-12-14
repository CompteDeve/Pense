import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";

export const NEW_DRAFT_TITLE = "Nouvelle conversation";

export async function getOwnedDraft(draftId: string, teacherId: string) {
  if (!z.uuid().safeParse(draftId).success) return null;
  const [draft] = await db
    .select()
    .from(schema.courseDrafts)
    .where(and(eq(schema.courseDrafts.id, draftId), eq(schema.courseDrafts.teacherId, teacherId)))
    .limit(1);
  return draft ?? null;
}

export async function getDraftMessages(draftId: string) {
  return db
    .select()
    .from(schema.draftMessages)
    .where(eq(schema.draftMessages.draftId, draftId))
    .orderBy(asc(schema.draftMessages.createdAt));
}

/** Retrouve un message de l'IA qui appartient bien à ce professeur. */
export async function getOwnedAssistantMessage(messageId: string, teacherId: string) {
  if (!z.uuid().safeParse(messageId).success) return null;
  const [row] = await db
    .select({ message: schema.draftMessages, draft: schema.courseDrafts })
    .from(schema.draftMessages)
    .innerJoin(schema.courseDrafts, eq(schema.courseDrafts.id, schema.draftMessages.draftId))
    .where(
      and(
        eq(schema.draftMessages.id, messageId),
        eq(schema.draftMessages.role, "assistant"),
        eq(schema.courseDrafts.teacherId, teacherId),
      ),
    )
    .limit(1);
  return row ?? null;
}

/** Premier titre (# …) du texte, sinon null. */
export function firstHeading(markdown: string) {
  const m = markdown.match(/^#{1,3}\s+(.+)$/m);
  return m ? m[1].replace(/[*_`#]/g, "").trim().slice(0, 120) : null;
}
