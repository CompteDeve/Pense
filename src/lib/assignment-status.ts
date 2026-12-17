import { msg } from "@/lib/i18n/translate-core";

/** État d'un devoir pour un élève, comme dans Google Classroom. */
export type AssignmentStatus = "todo" | "missing" | "done" | "late";

export function assignmentStatus(dueAt: Date | string | null, submittedAt: Date | string | null, now = new Date()): AssignmentStatus {
  const due = dueAt ? new Date(dueAt) : null;
  if (submittedAt) return due && new Date(submittedAt) > due ? "late" : "done";
  return due && due < now ? "missing" : "todo";
}

/** Le devoir ne peut plus être rendu : date limite passée et le professeur refuse les rendus en retard. */
export function isClosed(a: { dueAt: Date | string | null; lockAfterDue: boolean; submittedAt?: Date | string | null }, now = new Date()) {
  return !a.submittedAt && a.lockAfterDue && !!a.dueAt && new Date(a.dueAt) < now;
}

export const STATUS_LABEL: Record<AssignmentStatus, string> = {
  todo: msg("À faire"),
  missing: msg("Manquant"),
  done: msg("Rendu"),
  late: msg("Rendu en retard"),
};

export const STATUS_CLASS: Record<AssignmentStatus, string> = {
  todo: "bg-blue-50 text-blue-700 ring-blue-600/15",
  missing: "bg-red-50 text-red-700 ring-red-600/15",
  done: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  late: "bg-amber-50 text-amber-800 ring-amber-600/20",
};
