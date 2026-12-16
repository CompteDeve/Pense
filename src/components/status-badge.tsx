"use client";

import { STATUS_CLASS, STATUS_LABEL, type AssignmentStatus } from "@/lib/assignment-status";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** Statut d'un devoir pour l'élève : À faire, Manquant, Rendu, Rendu en retard. */
export function StatusBadge({ status, className }: { status: AssignmentStatus; className?: string }) {
  const t = useT();
  return (
    <span
      className={cn("inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset", STATUS_CLASS[status], className)}
      data-status={status}
    >
      {t(STATUS_LABEL[status])}
    </span>
  );
}
