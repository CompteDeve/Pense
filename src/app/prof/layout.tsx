import { and, desc, eq, exists } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { getTeacherNotifications } from "@/lib/notifications";
import { AppMobileBar, AppSidebar, AppTopBar } from "@/components/layout/app-shell";

export default async function ProfLayout({ children }: { children: React.ReactNode }) {
  const user = await requireTeacher();
  const [notifications, chats] = await Promise.all([
    getTeacherNotifications(user.id),
    // Les discussions récentes avec l'assistant de cours (barre latérale, comme Claude)
    db
      .select({
        id: schema.courseDrafts.id,
        title: schema.courseDrafts.title,
        subjectId: schema.courseDrafts.subjectId,
        subjectName: schema.subjects.name,
        subjectColor: schema.subjects.color,
      })
      .from(schema.courseDrafts)
      .leftJoin(schema.subjects, eq(schema.subjects.id, schema.courseDrafts.subjectId))
      .where(
        and(
          eq(schema.courseDrafts.teacherId, user.id),
          // Seulement les discussions commencées (pas les « Nouveau chat » vides)
          exists(db.select({ one: schema.draftMessages.id }).from(schema.draftMessages).where(eq(schema.draftMessages.draftId, schema.courseDrafts.id))),
        ),
      )
      .orderBy(desc(schema.courseDrafts.updatedAt))
      .limit(30),
  ]);

  return (
    <div className="min-h-dvh bg-muted">
      <AppSidebar user={user} area="prof" chats={chats} />
      <AppMobileBar user={user} area="prof" chats={chats} notifications={notifications} />
      <div className="min-w-0 lg:ps-64">
        <AppTopBar notifications={notifications} />
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
