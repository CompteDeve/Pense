import { requireTeacher } from "@/lib/auth/session";
import { getTeacherNotifications } from "@/lib/notifications";
import { ProfMobileBar, ProfSidebar, ProfTopBar } from "@/components/prof/sidebar";

export default async function ProfLayout({ children }: { children: React.ReactNode }) {
  const user = await requireTeacher();
  const notifications = await getTeacherNotifications(user.id);

  return (
    <div className="min-h-dvh bg-muted">
      <ProfSidebar user={user} />
      <ProfMobileBar user={user} notifications={notifications} />
      <div className="min-w-0 lg:ps-64">
        <ProfTopBar notifications={notifications} />
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
