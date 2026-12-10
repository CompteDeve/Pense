"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenIcon, LayoutDashboardIcon, LogOutIcon, MenuIcon, ChevronsUpDownIcon } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { logoutAction } from "@/lib/actions/auth";
import { cn } from "@/lib/utils";

type NavSubject = { id: string; name: string; level: string; color: string };
type NavUser = { username: string; email: string };

const NAV = [
  { href: "/prof", label: "Tableau de bord", icon: LayoutDashboardIcon, exact: true },
  { href: "/prof/matieres", label: "Mes matières", icon: BookOpenIcon, exact: true },
];

function SidebarBody({ user, subjects, onNavigate }: { user: NavUser; subjects: NavSubject[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const isActive = (href: string, exact?: boolean) => (exact ? pathname === href : pathname.startsWith(href));

  return (
    <div className="flex h-full flex-col text-blue-100/80">
      <div className="px-5 pt-5 pb-6">
        <Link href="/prof" onClick={onNavigate}>
          <Logo light />
        </Link>
      </div>
      <nav className="grid grid-cols-1 gap-1 px-3">
        {NAV.map(({ href, label, icon: Icon, exact }) => (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
              isActive(href, exact) ? "bg-primary text-white shadow-lg shadow-primary/25" : "hover:bg-white/5 hover:text-white",
            )}
          >
            <Icon className="size-4.5" />
            {label}
          </Link>
        ))}
      </nav>

      <div className="mt-8 min-h-0 flex-1 overflow-y-auto px-3">
        <p className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-blue-100/45 uppercase">Matières</p>
        {subjects.length === 0 ? (
          <p className="px-3 text-xs text-blue-100/50">Aucune matière pour l&apos;instant.</p>
        ) : (
          <div className="grid grid-cols-1 gap-0.5">
            {subjects.map((s) => (
              <Link
                key={s.id}
                href={`/prof/matieres/${s.id}`}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition",
                  pathname.startsWith(`/prof/matieres/${s.id}`) ? "bg-white/10 text-white" : "hover:bg-white/5 hover:text-white",
                )}
              >
                <span className="size-2.5 shrink-0 rounded-full ring-2 ring-white/20" style={{ background: s.color }} />
                <span className="truncate">{s.name}</span>
                <span className="ml-auto shrink-0 text-[11px] text-blue-100/45">{s.level}</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-white/10 p-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left transition hover:bg-white/5">
              <Avatar name={user.username} className="bg-primary text-white" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-white">{user.username}</span>
                <span className="block truncate text-xs text-blue-100/55">Professeur</span>
              </span>
              <ChevronsUpDownIcon className="size-4 text-blue-100/50" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-60">
            <DropdownMenuLabel>
              <span className="block font-semibold text-navy">{user.username}</span>
              <span className="block truncate text-xs font-normal text-muted-foreground">{user.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => logoutAction()}>
              <LogOutIcon /> Se déconnecter
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

export function ProfSidebar(props: { user: NavUser; subjects: NavSubject[] }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-68 bg-navy lg:block">
      <SidebarBody {...props} />
    </aside>
  );
}

export function ProfMobileBar(props: { user: NavUser; subjects: NavSubject[] }) {
  return (
    <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/10 bg-navy px-4 lg:hidden">
      <Link href="/prof">
        <Logo light className="scale-90" />
      </Link>
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 hover:text-white" aria-label="Ouvrir le menu">
            <MenuIcon />
          </Button>
        </SheetTrigger>
        <SheetContent>
          <SheetClose asChild>
            <div className="h-full">
              <SidebarBody {...props} />
            </div>
          </SheetClose>
        </SheetContent>
      </Sheet>
    </div>
  );
}
