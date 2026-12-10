import Link from "next/link";
import { LogOutIcon } from "lucide-react";
import { requireStudent } from "@/lib/auth/session";
import { logoutAction } from "@/lib/actions/auth";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStudent();
  return (
    <div className="min-h-dvh bg-muted">
      <header className="sticky top-0 z-30 bg-navy">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <Link href="/eleve">
            <Logo light />
          </Link>
          <div className="flex items-center gap-3">
            <Avatar name={user.username} className="bg-primary text-white" />
            <span className="hidden text-sm font-semibold text-white sm:block">{user.username}</span>
            <form action={logoutAction}>
              <Button variant="ghost" size="icon" className="text-blue-100 hover:bg-white/10 hover:text-white" aria-label="Se déconnecter">
                <LogOutIcon />
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-10">{children}</main>
    </div>
  );
}
