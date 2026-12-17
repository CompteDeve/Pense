"use client";

import { msg } from "@/lib/i18n/translate-core";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOutIcon, MenuIcon, ChevronsUpDownIcon } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { logoutAction } from "@/lib/actions/auth";
import { useT } from "@/lib/i18n/client";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { NotificationBell } from "@/components/layout/notification-bell";
import type { AppNotification } from "@/lib/notifications";
import { cn } from "@/lib/utils";

type NavUser = { username: string; email: string };

export type Area = "prof" | "eleve";

/** Liens de la barre latérale. `also` : autres pages où le lien reste actif (ex. la page d'une matière). */
const NAV: Record<Area, { href: string; label: string; exact: boolean; also?: string[] }[]> = {
  prof: [
    { href: "/prof", label: msg("Tableau de bord"), exact: true },
    { href: "/prof/niveaux", label: msg("Niveaux et classes"), exact: true },
    { href: "/prof/matieres", label: msg("Mes matières"), exact: true },
    { href: "/prof/analyse", label: msg("Analyse de la classe"), exact: false },
    { href: "/prof/assistant", label: msg("Assistant de cours"), exact: false },
  ],
  eleve: [
    { href: "/eleve", label: msg("Mes matières"), exact: true, also: ["/eleve/matieres"] },
    { href: "/eleve/devoirs", label: msg("Mes devoirs"), exact: false },
  ],
};

const HOME: Record<Area, { href: string; label: string; role: string }> = {
  prof: { href: "/prof", label: msg("Tableau de bord"), role: msg("Professeur") },
  eleve: { href: "/eleve", label: msg("Mes matières"), role: msg("Élève") },
};

function SidebarBody({ user, area, onNavigate }: { user: NavUser; area: Area; onNavigate?: () => void }) {
  const pathname = usePathname();
  const t = useT();
  const isActive = ({ href, exact, also }: (typeof NAV)[Area][number]) =>
    (exact ? pathname === href : pathname.startsWith(href)) || !!also?.some((p) => pathname.startsWith(p));
  const home = HOME[area];

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center px-5">
        <Link href={home.href} onClick={onNavigate} aria-label={t(home.label)}>
          <Logo />
        </Link>
      </div>
      <nav className="grid grid-cols-1 gap-0.5 px-3 pt-2" aria-label={t("Navigation principale")}>
        {NAV[area].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive(item) ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-2 text-sm transition-colors",
              isActive(item)
                ? "bg-secondary font-semibold text-navy"
                : "font-medium text-muted-foreground hover:bg-muted hover:text-navy",
            )}
          >
            {t(item.label)}
          </Link>
        ))}
      </nav>

      <div className="flex-1" />

      <div className="border-t border-border p-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full cursor-pointer items-center gap-3 rounded-md p-2 text-start transition-colors hover:bg-muted">
              <Avatar name={user.username} className="size-8 bg-navy text-white" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-navy">{user.username}</span>
                <span className="block truncate text-xs text-muted-foreground">{t(home.role)}</span>
              </span>
              <ChevronsUpDownIcon className="size-4 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-60">
            <DropdownMenuLabel>
              <span className="block font-semibold text-navy">{user.username}</span>
              <span className="block truncate text-xs font-normal text-muted-foreground">{user.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => logoutAction()}>
              <LogOutIcon className="rtl:-scale-x-100" /> {t("Se déconnecter")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

export function AppSidebar(props: { user: NavUser; area: Area }) {
  return (
    <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 border-e border-border lg:block">
      <SidebarBody {...props} />
    </aside>
  );
}

/** Barre du haut (ordinateur) : langue et notifications. */
export function AppTopBar({ notifications }: { notifications: AppNotification[] }) {
  return (
    <div className="sticky top-0 z-20 hidden h-14 items-center justify-end gap-1 border-b border-border bg-muted/85 px-6 backdrop-blur lg:flex lg:px-10">
      <LanguageSwitcher />
      <NotificationBell items={notifications} />
    </div>
  );
}

export function AppMobileBar({ notifications, ...props }: { user: NavUser; area: Area; notifications: AppNotification[] }) {
  const t = useT();
  const home = HOME[props.area];
  return (
    <div className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-white px-4 lg:hidden">
      <Link href={home.href} aria-label={t(home.label)}>
        <Logo className="scale-90" />
      </Link>
      <div className="flex items-center gap-0.5">
        <LanguageSwitcher />
        <NotificationBell items={notifications} />
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t("Ouvrir le menu")}>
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
    </div>
  );
}
