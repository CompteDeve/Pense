const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O ni 1/I

import { randomInt } from "node:crypto";

/** Ex. « MAT-7K3QX9 » : préfixe tiré du nom de la matière + 6 caractères aléatoires. */
export function generateSubjectCode(subjectName: string) {
  const prefix =
    subjectName
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-zA-Z]/g, "")
      .slice(0, 3)
      .toUpperCase()
      .padEnd(3, "X") || "PEN";
  let suffix = "";
  for (let i = 0; i < 6; i++) suffix += ALPHABET[randomInt(0, ALPHABET.length)];
  return `${prefix}-${suffix}`;
}

/**
 * Code court de la matière, ex. « MAT482 » : 3 lettres tirées du nom + 3 chiffres.
 * Il identifie la matière dans les graphiques (pas d'invitation avec ce code).
 */
export function generateShortCode(subjectName: string, digits: 3 | 4 = 3) {
  const words = subjectName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter(Boolean);
  const letters = words.join("");
  const prefix = (words.length >= 3 ? words.map((w) => w[0]).join("") : letters).slice(0, 3).padEnd(3, "X");
  return `${prefix}${digits === 3 ? randomInt(100, 1000) : randomInt(1000, 10000)}`;
}
