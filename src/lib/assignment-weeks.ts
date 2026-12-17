import { assignmentStatus, isClosed, type AssignmentStatus } from "@/lib/assignment-status";
import type { TFunction } from "@/lib/i18n/translate-core";

/** Semaine de la date limite, par rapport à aujourd'hui (les semaines commencent le lundi). */
export type WeekKey = "earlier" | "last" | "this" | "next" | "later" | "none";

const DAY = 86_400_000;

function mondayOf(now: Date) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export function weekOf(dueAt: Date | null, now = new Date()): WeekKey {
  if (!dueAt) return "none";
  const start = mondayOf(now).getTime();
  const at = dueAt.getTime();
  if (at < start - 7 * DAY) return "earlier";
  if (at < start) return "last";
  if (at < start + 7 * DAY) return "this";
  if (at < start + 14 * DAY) return "next";
  return "later";
}

export type WeekRanges = Record<"last" | "this" | "next", string>;

/** « Du lun. 14 déc. au dim. 20 déc. » pour la semaine passée, cette semaine et la semaine prochaine. */
export function weekRanges(t: TFunction, intl: string, now = new Date()): WeekRanges {
  const fmt = new Intl.DateTimeFormat(intl, { weekday: "short", day: "numeric", month: "short" });
  const start = mondayOf(now).getTime();
  const range = (offset: number) =>
    t("Du {from} au {to}", { from: fmt.format(new Date(start + offset * DAY)), to: fmt.format(new Date(start + (offset + 6) * DAY)) });
  return { last: range(-7), this: range(0), next: range(7) };
}

export type FeedItem = {
  id: string;
  title: string;
  subject: string;
  className: string;
  color: string;
  status: AssignmentStatus;
  closed: boolean;
  week: WeekKey;
  /** « Pour le lun. 21 déc., 23:59 », « Rendu le … » ou « Pas de date limite ». */
  dateLabel: string;
  /** Tri : date limite (ms), les devoirs sans date à la fin. */
  sort: number;
};

/** Devoirs prêts pour la liste de l'élève (statut, semaine, date lisible). */
export function toFeedItems(
  rows: { id: string; subjectId: string; title: string; dueAt: Date | null; lockAfterDue: boolean; submittedAt: Date | null }[],
  subjectOf: Map<string, { name: string; className: string; color: string }>,
  t: TFunction,
  intl: string,
  now = new Date(),
): FeedItem[] {
  const fmt = new Intl.DateTimeFormat(intl, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return rows.map((a) => {
    const s = subjectOf.get(a.subjectId);
    return {
      id: a.id,
      title: a.title,
      subject: s?.name ?? "",
      className: s?.className ?? "",
      color: s?.color ?? "#2563EB",
      status: assignmentStatus(a.dueAt, a.submittedAt, now),
      closed: isClosed(a, now),
      week: weekOf(a.dueAt, now),
      dateLabel: a.submittedAt
        ? t("Rendu le {date}", { date: fmt.format(a.submittedAt) })
        : a.dueAt
          ? t("Pour le {date}", { date: fmt.format(a.dueAt) })
          : t("Pas de date limite"),
      sort: a.dueAt?.getTime() ?? Number.MAX_SAFE_INTEGER,
    };
  });
}
