import { requireTeacher } from "@/lib/auth/session";
import { getTeacherNotifications } from "@/lib/notifications";
import { AppMobileBar, AppSidebar, AppTopBar } from "@/components/layout/app-shell";

export default async function ProfLayout({ children }: { children: React.ReactNode }) {
  const user = await requireTeacher();
  const notifications = await getTeacherNotifications(user.id);

  return (
    <div className="min-h-dvh bg-muted">
      <AppSidebar user={user} area="prof" />
      <AppMobileBar user={user} area="prof" notifications={notifications} />
      <div className="min-w-0 lg:ps-64">
        <AppTopBar notifications={notifications} />
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
