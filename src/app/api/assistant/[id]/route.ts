import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { getOwnedSubject } from "@/lib/actions/subjects";
import { assistantEnabled, friendlyError, NO_KEY_MESSAGE, streamAssistantReply, systemPrompt, type ChatTurn } from "@/lib/assistant";
import { getDraftMessages, getOwnedDraft, NEW_DRAFT_TITLE } from "@/lib/drafts";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const bodySchema = z.object({ message: z.string().trim().min(1, "Écrivez un message.").max(20000, "Message trop long.") });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "teacher") return NextResponse.json({ error: "Non autorisé." }, { status: 401 });

  const { id } = await params;
  const draft = await getOwnedDraft(id, user.id);
  if (!draft) return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  if (!assistantEnabled()) return NextResponse.json({ error: NO_KEY_MESSAGE }, { status: 503 });

  const subject = draft.subjectId ? await getOwnedSubject(draft.subjectId, user.id) : null;
  const previous = await getDraftMessages(draft.id);
  const history: ChatTurn[] = [
    ...previous.slice(-60).map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: parsed.data.message },
  ];
  // L'API demande que la conversation commence par un message du professeur
  while (history.length && history[0].role !== "user") history.shift();

  const replies = streamAssistantReply(systemPrompt(subject), history);

  // On attend le premier morceau : si l'IA échoue tout de suite, on répond par une vraie erreur
  let first: IteratorResult<string>;
  try {
    first = await replies.next();
  } catch (e) {
    console.error("[assistant] chat", e);
    return NextResponse.json({ error: friendlyError(e) }, { status: 502 });
  }

  await db.insert(schema.draftMessages).values({ draftId: draft.id, role: "user", content: parsed.data.message });
  await db
    .update(schema.courseDrafts)
    .set({
      updatedAt: new Date(),
      ...(draft.title === NEW_DRAFT_TITLE ? { title: parsed.data.message.replace(/\s+/g, " ").slice(0, 70) } : {}),
    })
    .where(eq(schema.courseDrafts.id, draft.id));

  const encoder = new TextEncoder();
  let answer = "";
  let saved = false;
  const save = async () => {
    if (saved || !answer.trim()) return;
    saved = true;
    await db.insert(schema.draftMessages).values({ draftId: draft.id, role: "assistant", content: answer });
    await db.update(schema.courseDrafts).set({ updatedAt: new Date() }).where(eq(schema.courseDrafts.id, draft.id));
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        if (!first.done) {
          answer += first.value;
          controller.enqueue(encoder.encode(first.value));
        }
        for await (const chunk of replies) {
          answer += chunk;
          controller.enqueue(encoder.encode(chunk));
        }
      } catch (e) {
        console.error("[assistant] flux", e);
        const note = `\n\n_${friendlyError(e)}_`;
        answer += note;
        controller.enqueue(encoder.encode(note));
      } finally {
        await save().catch((e) => console.error("[assistant] sauvegarde", e));
        try {
          controller.close();
        } catch {
          /* le professeur a quitté la page */
        }
      }
    },
    async cancel() {
      await replies.return(undefined).catch(() => {});
      await save().catch(() => {});
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
