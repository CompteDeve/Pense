import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { assistantEnabled } from "@/lib/assistant";
import { NewChat } from "@/components/prof/assistant/new-chat";

export const metadata: Metadata = { title: "Assistant de cours" };

export default async function AssistantPage() {
  const teacher = await requireTeacher();
  const subjects = await db
    .select({ id: schema.subjects.id, name: schema.subjects.name, level: schema.subjects.level, color: schema.subjects.color })
    .from(schema.subjects)
    .where(eq(schema.subjects.teacherId, teacher.id))
    .orderBy(asc(schema.subjects.name));

  return <NewChat subjects={subjects} enabled={assistantEnabled()} />;
}
