export const SUGGESTIONS = [
  {
    label: "Cours complet",
    hint: "objectifs, explications, exemples et exercices corrigés",
    prompt: "Prépare-moi un cours complet sur [thème] : objectifs, explications simples, exemples, puis 5 exercices avec un corrigé à la fin.",
  },
  {
    label: "Fiche d'exercices",
    hint: "8 exercices progressifs avec le corrigé",
    prompt: "Crée une fiche de 8 exercices progressifs sur [thème], du plus facile au plus difficile, avec le corrigé à la fin.",
  },
  {
    label: "Plan de séance",
    hint: "une séance de 55 minutes, minute par minute",
    prompt: "Propose un plan de séance de 55 minutes sur [thème] : introduction, activité, trace écrite et exercices, avec le temps de chaque partie.",
  },
  {
    label: "Évaluation",
    hint: "un contrôle de 30 minutes avec barème et corrigé",
    prompt: "Prépare une évaluation de 30 minutes sur [thème], avec un barème sur 20 et le corrigé.",
  },
] as const;
