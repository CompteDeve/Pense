import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { assistantEnabled } from "@/lib/assistant";
import { translateClassText } from "@/lib/levels";
import { NewChat } from "@/components/prof/assistant/new-chat";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Assistant de cours") };
}

export default async function AssistantPage() {
  const teacher = await requireTeacher();
  const t = await getT();
  const subjects = (
    await db
      .select({ id: schema.subjects.id, name: schema.subjects.name, level: schema.subjects.level, color: schema.subjects.color })
      .from(schema.subjects)
      .where(eq(schema.subjects.teacherId, teacher.id))
      .orderBy(asc(schema.subjects.name))
  ).map((s) => ({ ...s, level: translateClassText(s.level, t) }));

  return <NewChat subjects={subjects} enabled={assistantEnabled()} />;
}
