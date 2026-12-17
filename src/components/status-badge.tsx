"use client";

import { CircleAlertIcon, CircleCheckIcon, ClockIcon, LockIcon } from "lucide-react";
import { STATUS_CLASS, STATUS_LABEL, type AssignmentStatus } from "@/lib/assignment-status";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const STATUS_ICON = { todo: ClockIcon, missing: CircleAlertIcon, done: CircleCheckIcon, late: CircleCheckIcon } as const;

/** Statut d'un devoir pour l'élève : À faire, Manquant, Rendu, Rendu en retard. `closed` : le devoir ne peut plus être rendu. */
export function StatusBadge({ status, closed = false, className }: { status: AssignmentStatus; closed?: boolean; className?: string }) {
  const t = useT();
  const Icon = closed ? LockIcon : STATUS_ICON[status];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset [&>svg]:size-3.5",
        STATUS_CLASS[status],
        className,
      )}
      data-status={status}
      data-closed={closed || undefined}
      title={closed ? t("La date limite est passée : ce devoir ne peut plus être rendu.") : undefined}
    >
      <Icon aria-hidden />
      {t(STATUS_LABEL[status])}
    </span>
  );
}
