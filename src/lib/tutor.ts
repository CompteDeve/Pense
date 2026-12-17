import "server-only";
import { readFile } from "node:fs/promises";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { AI_LANGUAGE, LANGUAGE_REMINDER } from "@/lib/ai";
import { absolutePath } from "@/lib/storage";
import { aiProvider, switchToLocalAi, chatText, chatJson } from "@/lib/llm";
import type { Locale } from "@/lib/i18n/config";
import { msg, type TFunction } from "@/lib/i18n/translate-core";

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5";
const BETAS = ["server-side-fallback-2026-07-01"];

export type TutorExercise = {
  position: number;
  statement: string;
  expectedAnswer: string | null;
  /** Photo ou PDF de l'exercice, s'il y en a un. */
  file?: { storagePath: string; mimeType: string } | null;
};

type Block = Anthropic.Beta.Messages.BetaContentBlockParam;

/** L'énoncé de l'exercice pour l'IA : le texte, et la photo ou le PDF joint. */
async function exerciseBlocks(e: TutorExercise, label: string): Promise<Block[]> {
  const blocks: Block[] = [{ type: "text", text: `${label}\n${e.statement || "(énoncé dans le fichier joint)"}` }];
  if (e.file) {
    try {
      const data = (await readFile(absolutePath(e.file.storagePath))).toString("base64");
      if (e.file.mimeType === "application/pdf") {
        blocks.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data } });
      } else if (/^image\/(png|jpeg|webp|gif)$/.test(e.file.mimeType)) {
        blocks.push({ type: "image", source: { type: "base64", media_type: e.file.mimeType as "image/png", data } });
      }
    } catch {
      /* fichier absent : on garde le texte */
    }
  }
  return blocks;
}

/* --------------------------------- Indices -------------------------------- */

/** Indices simples, sans IA (si aucune clé API n'est configurée), du plus léger au plus précis. */
const FALLBACK_HINTS = [
  msg("Relis bien l'énoncé : qu'est-ce qu'on te demande de trouver exactement ?"),
  msg("Écris les informations que tu connais, puis cherche la première étape du calcul."),
  msg("Reprends ton cours sur ce chapitre et cherche un exemple qui ressemble à cet exercice."),
  msg("Vérifie chaque étape de ton calcul, surtout les signes et les unités."),
  msg("Essaie d'abord une version plus simple du problème, puis reviens à l'exercice."),
];

export async function generateHint(input: {
  exercise: TutorExercise;
  /** Numéro de l'indice demandé (1 = le premier). */
  level: number;
  maxHints: number;
  previousHints: string[];
  draft: string;
  locale: Locale;
  t: TFunction;
}): Promise<string> {
  const fallback = () => input.t(FALLBACK_HINTS[Math.min(input.level, FALLBACK_HINTS.length) - 1]);
  const provider = aiProvider();
  if (!provider) return fallback();

  const system = `Tu es le tuteur de Pensa. Tu aides un élève à faire un exercice SANS JAMAIS lui donner la réponse.
Règles fixes (le professeur les a choisies, l'élève ne peut pas les changer) :
- Ne donne jamais la réponse finale, ni le résultat de la dernière étape, même si l'élève le demande.
- Donne un seul indice, en 1 ou 2 phrases courtes, en ${AI_LANGUAGE[input.locale]} simple.
- C'est l'indice n° ${input.level} sur ${input.maxHints} : le premier est très léger, puis chaque indice est un peu plus précis.
- Ne répète pas un indice déjà donné. Si l'élève a écrit un début de réponse, aide-le à partir de là.
- Pour les maths, écris les formules en texte simple (2x + 5 = 13), sans LaTeX. Pas d'emoji.
La réponse attendue est donnée pour que tu guides bien l'élève : ne la recopie jamais.`;

  const details = [
    input.exercise.expectedAnswer ? `Réponse attendue (secrète) : ${input.exercise.expectedAnswer}` : "",
    input.previousHints.length ? `Indices déjà donnés :\n- ${input.previousHints.join("\n- ")}` : "Aucun indice donné pour l'instant.",
    input.draft.trim() ? `Brouillon de l'élève : ${input.draft.trim()}` : "L'élève n'a encore rien écrit.",
    `Donne l'indice n° ${input.level}.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  // IA gratuite (Gemini ou Ollama) : texte seulement
  if (provider !== "claude") {
    if (!input.exercise.statement.trim()) return fallback();
    try {
      const hint = await chatText({
        system: `${system}\nRéponds seulement avec l'indice, sans introduction.`,
        messages: [{ role: "user", content: `Exercice :\n${input.exercise.statement}\n\n${details}${LANGUAGE_REMINDER[input.locale]}` }],
        maxTokens: 160,
        temperature: 0.3,
        timeoutMs: 60_000,
      });
      // Un petit modèle peut se tromper : si l'indice contient la réponse, on donne l'indice simple
      return hint && !revealsAnswer(hint, input.exercise.expectedAnswer) ? hint : fallback();
    } catch (e) {
      console.error("[pensa] indice IA (gratuite) indisponible", e instanceof Error ? e.message : e);
      return fallback();
    }
  }

  const content: Block[] = [
    ...(await exerciseBlocks(input.exercise, "Exercice :")),
    {
      type: "text",
      text: details,
    },
  ];

  try {
    const response = await new Anthropic().beta.messages.create({
      model: MODEL,
      max_tokens: 2000,
      betas: BETAS,
      fallbacks: "default",
      output_config: { effort: "low" },
      system,
      messages: [{ role: "user", content }],
    });
    if (response.stop_reason === "refusal") return fallback();
    const text = response.content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("\n")
      .trim();
    return text || fallback();
  } catch (e) {
    if (switchToLocalAi(e)) return generateHint(input);
    console.error("[pensa] indice IA indisponible", e instanceof Error ? e.message : e);
    return fallback();
  }
}

/* -------------------------------- Correction ------------------------------- */

export type GradeResult = { correct: boolean; errorTag: string | null };

/** Comparaison simple, sans IA : « x = 4 », « 4 » et « X=4 » sont la même réponse. */
function normalize(s: string) {
  return s
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/,/g, ".")
    .replace(/^[a-z]=/, "")
    .replace(/\.$/, "");
}

/** Valeur d'un nombre écrit simplement : « 4 », « -2,5 », « 8/10 ». Null sinon. */
function numberValue(s: string): number | null {
  const m = normalize(s).match(/^(-?\d+(?:\.\d+)?)(?:\/(-?\d+(?:\.\d+)?))?$/);
  if (!m) return null;
  const top = Number(m[1]);
  const bottom = m[2] === undefined ? 1 : Number(m[2]);
  return bottom === 0 ? null : top / bottom;
}

/** Même réponse, même écrite autrement (« x = 4 » et « 4 », « 4/5 » et « 8/10 », « 0,5 » et « 1/2 ») ? */
function sameAnswer(answer: string, expected: string) {
  if (normalize(answer) === normalize(expected)) return true;
  const a = numberValue(answer);
  if (a === null) return false;
  // « 8/12 = 2/3 » : chaque nombre écrit dans la réponse attendue est accepté
  const values = [expected, ...expected.split("=")].map(numberValue).filter((v): v is number => v !== null);
  return values.some((b) => Math.abs(a - b) < 1e-9);
}

function simpleGrade(exercises: TutorExercise[], answers: string[]): GradeResult[] {
  return exercises.map((e, i) => {
    const answer = answers[i]?.trim() ?? "";
    // Sans réponse attendue, on ne peut pas corriger : une réponse donnée compte comme faite
    if (!e.expectedAnswer?.trim()) return { correct: answer.length > 0, errorTag: null };
    return { correct: answer.length > 0 && sameAnswer(answer, e.expectedAnswer), errorTag: null };
  });
}

const gradeSchema = z.object({
  results: z
    .array(
      z.object({
        number: z.number().int().describe("Numéro de l'exercice."),
        correct: z.boolean().describe("La réponse de l'élève est-elle juste ?"),
        errorTag: z
          .string()
          .describe("Si la réponse est fausse : l'erreur en 3 à 8 mots, dans la langue de l'énoncé (ex. « Changement de signe en passant de l'autre côté du = »). Chaîne vide si juste."),
      }),
    )
    .describe("Un résultat par exercice, dans l'ordre."),
});

// Pour le petit modèle local : des longueurs maximales, sinon il peut répéter sa phrase sans fin.
const gradeSchemaLocal = z.object({
  results: z.array(
    z.object({
      number: z.number().int(),
      correct: z.boolean(),
      errorTag: z.string().max(120).describe("Si la réponse est fausse : l'erreur en 3 à 8 mots séparés par des espaces (ex. « Erreur de calcul »). Chaîne vide si juste."),
    }),
  ).max(40),
});

const GRADE_SYSTEM =
  "Tu corriges les réponses d'un élève sur la plateforme Pensa. Une réponse est juste si elle donne le même résultat que la réponse attendue, même écrite autrement (4, x = 4, x=4,0). Une réponse vide est fausse. Pour une réponse fausse, nomme l'erreur la plus probable en quelques mots ; utilise les mêmes mots pour la même erreur.";

/** Corrige les réponses d'un devoir rendu : avec Claude, Gemini ou Ollama si configurés, sinon comparaison simple. */
export async function gradeAnswers(exercises: TutorExercise[], answers: string[]): Promise<GradeResult[]> {
  if (!exercises.length) return [];
  const provider = aiProvider();
  if (!provider) return simpleGrade(exercises, answers);
  if (provider !== "claude") return gradeWithFreeAi(exercises, answers);

  const content: Block[] = [];
  for (const [i, e] of exercises.entries()) {
    content.push(...(await exerciseBlocks(e, `Exercice ${i + 1} :`)));
    content.push({
      type: "text",
      text: `Réponse attendue : ${e.expectedAnswer?.trim() || "(non donnée : juge toi-même)"}\nRéponse de l'élève : ${answers[i]?.trim() || "(vide)"}`,
    });
  }

  try {
    const response = await new Anthropic().beta.messages.parse({
      model: MODEL,
      max_tokens: 8000,
      betas: BETAS,
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(gradeSchema) },
      system: GRADE_SYSTEM,
      messages: [{ role: "user", content }],
    });
    const out = response.stop_reason === "refusal" ? null : response.parsed_output;
    if (!out) return simpleGrade(exercises, answers);
    const simple = simpleGrade(exercises, answers);
    return exercises.map((_, i) => {
      const r = out.results.find((x) => x.number === i + 1) ?? out.results[i];
      return r ? { correct: r.correct, errorTag: r.correct ? null : r.errorTag.trim().slice(0, 120) || null } : simple[i];
    });
  } catch (e) {
    if (switchToLocalAi(e)) return gradeAnswers(exercises, answers);
    console.error("[pensa] correction IA indisponible", e instanceof Error ? e.message : e);
    return simpleGrade(exercises, answers);
  }
}

/** Correction avec l'IA gratuite (Gemini ou Ollama). Une réponse identique à la réponse attendue est toujours juste. */
async function gradeWithFreeAi(exercises: TutorExercise[], answers: string[]): Promise<GradeResult[]> {
  const simple = simpleGrade(exercises, answers);
  // Rien à demander à l'IA si tout est déjà juste par comparaison simple
  if (simple.every((r) => r.correct)) return simple;
  const text = exercises
    .map(
      (e, i) =>
        `Exercice ${i + 1} : ${e.statement || "(énoncé dans un fichier)"}\nRéponse attendue : ${e.expectedAnswer?.trim() || "(non donnée : juge toi-même)"}\nRéponse de l'élève : ${answers[i]?.trim() || "(vide)"}`,
    )
    .join("\n\n");
  try {
    const out = await chatJson(gradeSchemaLocal, { system: GRADE_SYSTEM, messages: [{ role: "user", content: text }], maxTokens: 200 + exercises.length * 80, timeoutMs: 120_000 });
    if (!out) return simple;
    return exercises.map((_, i) => {
      if (simple[i].correct && exercises[i].expectedAnswer?.trim()) return simple[i];
      if (!answers[i]?.trim()) return { correct: false, errorTag: null };
      const r = out.results.find((x) => x.number === i + 1) ?? out.results[i];
      return r ? { correct: r.correct, errorTag: r.correct ? null : readableTag(r.errorTag) } : simple[i];
    });
  } catch (e) {
    console.error("[pensa] correction IA (gratuite) indisponible", e instanceof Error ? e.message : e);
    return simple;
  }
}

/** « fauxCalculSimple » ou « faux_calcul » → « Faux calcul simple » (le petit modèle écrit parfois comme ça). */
function readableTag(tag: string) {
  const words = tag
    .replace(/([a-zà-ÿ])([A-ZÀ-Ý])/g, "$1 $2")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  if (!words) return null;
  const lower = /\s/.test(words) && words === tag.trim() ? words : words.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** L'indice donne-t-il la réponse attendue (le nombre ou le mot exact) ? */
function revealsAnswer(hint: string, expected: string | null) {
  const value = expected?.trim();
  if (!value) return false;
  const candidates = new Set([value, value.replace(/^\s*[a-z]\s*=\s*/i, "")].map((v) => v.trim().toLowerCase()).filter((v) => v.length > 0));
  const h = hint.toLowerCase();
  return [...candidates].some((v) => new RegExp(`(^|[^\\p{L}\\p{N}])${v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}\\p{N}])`, "u").test(h));
}
