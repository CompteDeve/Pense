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
