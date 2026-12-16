import type { TFunction } from "@/lib/i18n/translate-core";

/** Retire un « Chapitre 2 — » écrit au début du titre (la numérotation est faite par Pensa). */
export function chapterName(title: string): string | null {
  const name = title.replace(/^\s*(chapitre|chapter|chap\.?|الفصل)\s*\d+\s*([—–:\-.]\s*)?/i, "").trim();
  return name || null;
}

/** Chapitre numéroté automatiquement : « Chapitre 2 » en titre, le nom donné par le professeur en sous-titre. */
export function chapterHeading(index: number, title: string, t: TFunction) {
  const heading = t("Chapitre {n}", { n: index + 1 });
  const name = chapterName(title);
  return { heading, name, full: name ? `${heading} · ${name}` : heading };
}
