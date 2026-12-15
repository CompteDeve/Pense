import { requireTeacher } from "@/lib/auth/session";
import { ProfMobileBar, ProfSidebar } from "@/components/prof/sidebar";

export default async function ProfLayout({ children }: { children: React.ReactNode }) {
  const user = await requireTeacher();

  return (
    <div className="min-h-dvh bg-muted">
      <ProfSidebar user={user} />
      <ProfMobileBar user={user} />
      <div className="min-w-0 lg:pl-64">
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-9">{children}</main>
      </div>
    </div>
  );
}
