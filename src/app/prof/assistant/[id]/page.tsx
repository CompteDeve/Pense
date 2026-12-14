import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { assistantEnabled } from "@/lib/assistant";
import { getDraftMessages, getOwnedDraft } from "@/lib/drafts";
import { AssistantChat } from "@/components/prof/assistant/assistant-chat";

export const metadata: Metadata = { title: "Assistant de cours" };

export default async function DraftPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const teacher = await requireTeacher();
  const { id } = await params;
  const { q } = await searchParams;
  const draft = await getOwnedDraft(id, teacher.id);
  if (!draft) notFound();

  const [messages, subjects] = await Promise.all([
    getDraftMessages(draft.id),
    db
      .select({ id: schema.subjects.id, name: schema.subjects.name, level: schema.subjects.level })
      .from(schema.subjects)
      .where(eq(schema.subjects.teacherId, teacher.id))
      .orderBy(asc(schema.subjects.name)),
  ]);

  return (
    <AssistantChat
      draft={{ id: draft.id, title: draft.title, subjectId: draft.subjectId }}
      initialMessages={messages.map((m) => ({ id: m.id, role: m.role, content: m.content }))}
      subjects={subjects}
      enabled={assistantEnabled()}
      autoPrompt={messages.length === 0 && q ? q.slice(0, 4000) : undefined}
    />
  );
}
