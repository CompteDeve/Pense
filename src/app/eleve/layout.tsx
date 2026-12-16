import { requireStudent } from "@/lib/auth/session";
import { getStudentNotifications } from "@/lib/notifications";
import { AppMobileBar, AppSidebar, AppTopBar } from "@/components/layout/app-shell";

/** Même interface que l'espace professeur : barre latérale, barre du haut (langue, notifications). */
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStudent();
  const notifications = await getStudentNotifications(user.id);

  return (
    <div className="min-h-dvh bg-muted">
      <AppSidebar user={user} area="eleve" />
      <AppMobileBar user={user} area="eleve" notifications={notifications} />
      <div className="min-w-0 lg:ps-64">
        <AppTopBar notifications={notifications} />
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
