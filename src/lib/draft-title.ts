import type { TFunction } from "@/lib/i18n/translate-core";

export const NEW_DRAFT_TITLE = "Nouvelle conversation";

/** The default title is stored in French: show it in the user's language. */
export function draftTitle(title: string, t: TFunction) {
  return title === NEW_DRAFT_TITLE ? t(NEW_DRAFT_TITLE) : title;
}
