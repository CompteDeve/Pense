import { msg } from "@/lib/i18n/translate-core";

export const SUGGESTIONS = [
  {
    label: msg("Cours complet"),
    hint: msg("objectifs, explications, exemples et exercices corrigés"),
    prompt: msg("Prépare-moi un cours complet sur [thème] : objectifs, explications simples, exemples, puis 5 exercices avec un corrigé à la fin."),
  },
  {
    label: msg("Fiche d'exercices"),
    hint: msg("8 exercices progressifs avec le corrigé"),
    prompt: msg("Crée une fiche de 8 exercices progressifs sur [thème], du plus facile au plus difficile, avec le corrigé à la fin."),
  },
  {
    label: msg("Plan de séance"),
    hint: msg("une séance de 55 minutes, minute par minute"),
    prompt: msg("Propose un plan de séance de 55 minutes sur [thème] : introduction, activité, trace écrite et exercices, avec le temps de chaque partie."),
  },
  {
    label: msg("Évaluation"),
    hint: msg("un contrôle de 30 minutes avec barème et corrigé"),
    prompt: msg("Prépare une évaluation de 30 minutes sur [thème], avec un barème sur 20 et le corrigé."),
  },
] as const;
