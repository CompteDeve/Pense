import type { Metadata } from "next";
import { chapterHeading } from "@/lib/chapter-label";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { assistantEnabled } from "@/lib/assistant";
import { translateClassText } from "@/lib/levels";
import { getDraftMessages, getOwnedDraft } from "@/lib/drafts";
import { AssistantChat } from "@/components/prof/assistant/assistant-chat";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Assistant de cours") };
}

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

  const [messages, subjectRows, chapterRows] = await Promise.all([
    getDraftMessages(draft.id),
    db
      .select({ id: schema.subjects.id, name: schema.subjects.name, level: schema.subjects.level })
      .from(schema.subjects)
      .where(eq(schema.subjects.teacherId, teacher.id))
      .orderBy(asc(schema.subjects.name)),
    db
      .select({ id: schema.chapters.id, title: schema.chapters.title, subjectId: schema.chapters.subjectId })
      .from(schema.chapters)
      .innerJoin(schema.subjects, eq(schema.subjects.id, schema.chapters.subjectId))
      .where(eq(schema.subjects.teacherId, teacher.id))
      .orderBy(asc(schema.chapters.position), asc(schema.chapters.createdAt)),
  ]);
  const t = await getT();
  const subjects = subjectRows.map((s) => ({
    ...s,
    level: translateClassText(s.level, t),
    chapters: chapterRows.filter((c) => c.subjectId === s.id).map(({ id, title }, i) => ({ id, title: chapterHeading(i, title, t).full })),
  }));

  return (
    <AssistantChat
      key={draft.id}
      draft={{ id: draft.id, title: draft.title, subjectId: draft.subjectId }}
      initialMessages={messages.map((m) => ({ id: m.id, role: m.role, content: m.content }))}
      subjects={subjects}
      enabled={assistantEnabled()}
      autoPrompt={messages.length === 0 && q ? q.slice(0, 4000) : undefined}
    />
  );
}
