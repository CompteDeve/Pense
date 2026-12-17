import { and, desc, eq, exists } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { AssistantHistory, AssistantMobileBar } from "@/components/prof/assistant/history";
import { getT } from "@/lib/i18n/server";

export default async function AssistantLayout({ children }: { children: React.ReactNode }) {
  const teacher = await requireTeacher();
  const t = await getT();
  const drafts = await db
    .select({
      id: schema.courseDrafts.id,
      title: schema.courseDrafts.title,
      updatedAt: schema.courseDrafts.updatedAt,
      subjectId: schema.courseDrafts.subjectId,
      subjectName: schema.subjects.name,
      subjectColor: schema.subjects.color,
    })
    .from(schema.courseDrafts)
    .leftJoin(schema.subjects, eq(schema.subjects.id, schema.courseDrafts.subjectId))
    .where(
      and(
        eq(schema.courseDrafts.teacherId, teacher.id),
        // Seulement les discussions commencées (pas les « Nouveau chat » vides)
        exists(db.select({ one: schema.draftMessages.id }).from(schema.draftMessages).where(eq(schema.draftMessages.draftId, schema.courseDrafts.id))),
      ),
    )
    .orderBy(desc(schema.courseDrafts.updatedAt))
    .limit(100);

  return (
    <div className="flex h-[calc(100dvh-6.5rem)] overflow-hidden rounded-xl border border-border bg-white lg:h-[calc(100dvh-7.5rem)]">
      <aside className="hidden w-64 shrink-0 border-e border-border bg-muted/40 lg:block" aria-label={t("Discussions")}>
        <AssistantHistory drafts={drafts} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <AssistantMobileBar drafts={drafts} />
        <div className="min-h-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
