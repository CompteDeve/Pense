/** Niveaux d'enseignement et classes proposées (utilisable côté client et serveur). */

export const LEVEL_KINDS = ["primaire", "college", "lycee", "universitaire"] as const;
export type LevelKind = (typeof LEVEL_KINDS)[number];

export const LEVELS: Record<LevelKind, { label: string; arabic: string; color: string; grades: string[] }> = {
  primaire: {
    label: "Niveau Primaire",
    arabic: "مستوى إبتدائي",
    color: "#60A5FA",
    grades: [
      "1ère année primaire",
      "2ème année primaire",
      "3ème année primaire",
      "4ème année primaire",
      "5ème année primaire",
      "6ème année primaire",
    ],
  },
  college: {
    label: "Niveau Collège",
    arabic: "مستوى اعدادي",
    color: "#2563EB",
    grades: ["1ère année collège", "2ème année collège", "3ème année collège"],
  },
  lycee: {
    label: "Niveau Lycée",
    arabic: "مستوى ثانوي",
    color: "#4F46E5",
    grades: ["Tronc commun", "1ère année Bac", "2ème année Bac"],
  },
  universitaire: {
    label: "Niveau Universitaire",
    arabic: "مستوى جامعي",
    color: "#0F1B3D",
    grades: ["Licence 1 (L1)", "Licence 2 (L2)", "Licence 3 (L3)", "Master 1 (M1)", "Master 2 (M2)", "Doctorat"],
  },
};

/** Valeur spéciale du menu « Classe » : le professeur écrit lui-même le nom. */
export const OTHER_GRADE = "__autre__";

/** Nom affiché d'une classe : « 3ème année collège B ». */
export function classLabel(c: { name: string; section: string | null }) {
  return c.section ? `${c.name} ${c.section}` : c.name;
}
