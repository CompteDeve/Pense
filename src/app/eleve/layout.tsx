import Link from "next/link";
import { LogOutIcon } from "lucide-react";
import { requireStudent } from "@/lib/auth/session";
import { logoutAction } from "@/lib/actions/auth";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { NotificationBell } from "@/components/layout/notification-bell";
import { getT } from "@/lib/i18n/server";
import { getStudentNotifications } from "@/lib/notifications";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStudent();
  const [t, notifications] = await Promise.all([getT(), getStudentNotifications(user.id)]);
  return (
    <div className="min-h-dvh bg-muted">
      <header className="sticky top-0 z-30 border-b border-border bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <Link href="/eleve" aria-label={t("Mon espace")}>
            <Logo />
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <LanguageSwitcher />
            <NotificationBell items={notifications} />
            <Avatar name={user.username} className="size-8 bg-navy text-white" />
            <span className="hidden text-sm font-semibold text-navy sm:block">{user.username}</span>
            <form action={logoutAction}>
              <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label={t("Se déconnecter")}>
                <LogOutIcon className="rtl:-scale-x-100" />
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-10">{children}</main>
    </div>
  );
}
