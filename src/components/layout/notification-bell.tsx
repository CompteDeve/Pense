"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { BellIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { markNotificationsSeenAction } from "@/lib/actions/notifications";
import { useI18n } from "@/lib/i18n/client";
import type { TFunction } from "@/lib/i18n/translate-core";
import type { AppNotification } from "@/lib/notifications";
import { cn } from "@/lib/utils";

function message(n: AppNotification, t: TFunction, intl: string) {
  const v = { student: n.student ?? "", subject: n.subject, title: n.title ?? "" };
  switch (n.kind) {
    case "join":
      return t("{student} a rejoint {subject}", v);
    case "submitted": {
      const date = new Intl.DateTimeFormat(intl, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(n.at));
      return t("{student} a rendu son devoir « {title} » ({subject}) le {date}", { ...v, date });
    }
    case "resource":
      return t("Nouveau cours « {title} » dans {subject}", v);
    case "assignment":
      return t("Nouveau devoir « {title} » dans {subject}", v);
    case "due": {
      const date = new Intl.DateTimeFormat(intl, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(
        new Date(n.dueAt!),
      );
      return t("Le devoir « {title} » ({subject}) se termine le {date}", { ...v, date });
    }
  }
}

function ago(iso: string, intl: string) {
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(intl, { numeric: "auto" });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}

/** Cloche de notifications avec le nombre de nouveautés. */
export function NotificationBell({ items }: { items: AppNotification[] }) {
  const { t, intl } = useI18n();
  const [, start] = useTransition();
  const [seenNow, setSeenNow] = useState(false);
  const unread = seenNow ? 0 : items.filter((n) => n.unread).length;

  function onOpenChange(open: boolean) {
    if (open && unread > 0) {
      setSeenNow(true);
      start(() => markNotificationsSeenAction());
    }
  }

  return (
    <DropdownMenu onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative text-muted-foreground hover:text-navy"
          aria-label={unread > 0 ? t("Notifications ({n} nouvelles)", { n: unread }) : t("Notifications")}
          data-testid="notif-bell"
        >
          <BellIcon className="size-5" />
          {unread > 0 && (
            <span
              data-testid="notif-badge"
              className="absolute -top-0.5 -end-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-bold text-white ring-2 ring-white"
            >
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-1.5rem))] p-0">
        <DropdownMenuLabel className="px-4 py-3">
          <span className="font-semibold text-navy">{t("Notifications")}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="mx-0 my-0" />
        {items.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">{t("Aucune notification pour le moment.")}</p>
        ) : (
          <div className="max-h-96 overflow-y-auto p-1.5" data-testid="notif-list">
            {items.map((n) => (
              <DropdownMenuItem key={n.id} asChild className="items-start gap-3 py-2.5">
                <Link href={n.href}>
                  <span
                    className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.unread ? "bg-primary" : "bg-transparent")}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-sm leading-snug", n.unread ? "font-medium text-navy" : "text-foreground/80")}>
                      {message(n, t, intl)}
                    </span>
                    {n.kind === "submitted" && (
                      <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                        {n.late !== undefined && (
                          <span
                            data-testid="notif-status"
                            className={cn(
                              "rounded-full px-2 py-0.5 font-medium",
                              n.late ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700",
                            )}
                          >
                            {n.late ? t("En retard") : t("À temps")}
                          </span>
                        )}
                        {n.total != null && (
                          <span className="text-muted-foreground">
                            {t("{correct}/{total} exercices réussis", { correct: n.correct ?? 0, total: n.total })}
                          </span>
                        )}
                      </span>
                    )}
                    <span className="mt-0.5 block text-xs text-muted-foreground">{ago(n.at, intl)}</span>
                  </span>
                </Link>
              </DropdownMenuItem>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
