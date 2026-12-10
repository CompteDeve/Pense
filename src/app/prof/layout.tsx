import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { ProfMobileBar, ProfSidebar } from "@/components/prof/sidebar";

export default async function ProfLayout({ children }: { children: React.ReactNode }) {
  const user = await requireTeacher();
  const subjects = await db
    .select({ id: schema.subjects.id, name: schema.subjects.name, level: schema.subjects.level, color: schema.subjects.color })
    .from(schema.subjects)
    .where(eq(schema.subjects.teacherId, user.id))
    .orderBy(asc(schema.subjects.name));

  return (
    <div className="min-h-dvh bg-muted">
      <ProfSidebar user={user} subjects={subjects} />
      <ProfMobileBar user={user} subjects={subjects} />
      <div className="min-w-0 lg:pl-68">
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
