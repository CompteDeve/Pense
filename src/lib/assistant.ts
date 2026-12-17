import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { AI_LANGUAGE } from "@/lib/ai";
import { aiProvider, chatJson, chatStream, OllamaError, switchToLocalAi } from "@/lib/llm";
import { GeminiError } from "@/lib/gemini";
import { plainMath } from "@/lib/plain-math";
import type { Locale } from "@/lib/i18n/config";
import { msg, type TFunction } from "@/lib/i18n/translate-core";

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5";
const BETAS = ["server-side-fallback-2026-07-01"];

/** L'assistant marche avec Claude (clé API) ou avec Ollama (gratuit, local). */
export function assistantEnabled() {
  return aiProvider() !== null;
}

export const NO_KEY_MESSAGE = msg(
  "L'assistant IA n'est pas encore activé. Ajoutez votre clé ANTHROPIC_API_KEY dans le fichier .env, puis redémarrez Pensa.",
);

export type ChatTurn = { role: "user" | "assistant"; content: string };

export function systemPrompt(subject: { name: string; level: string; description: string | null } | null | undefined, locale: Locale = "fr") {
  const context = subject
    ? `Le professeur prépare un cours pour la matière « ${subject.name} », niveau « ${subject.level} ».${
        subject.description ? ` Description de la matière : ${subject.description}` : ""
      }`
    : "Le professeur n'a pas encore choisi de matière : demande-lui la matière et le niveau si c'est utile.";

  return `Tu es l'assistant de préparation de cours de Pensa, une plateforme scolaire. Tu travailles avec un professeur, comme un collègue expérimenté.
${context}

Ce que tu fais :
- Tu aides à préparer un cours de A à Z : objectifs, plan, explications, exemples, activités, exercices, corrigés, évaluation.
- Tu réponds aux questions du professeur et tu proposes des idées adaptées au niveau des élèves.
- Si la demande est floue, pose une ou deux questions courtes avant d'écrire un long document.
- Quand le professeur demande un support de cours, écris un document complet et propre, prêt à être donné aux élèves.
- Quand tu écris des exercices, numérote-les et donne la réponse attendue de chaque exercice dans une partie « Corrigé » séparée, à la fin.

Format :
- Réponds en ${AI_LANGUAGE[locale]} clair (la langue choisie par le professeur dans Pensa). Si le professeur t'écrit dans une autre langue, réponds dans sa langue.
- Utilise le Markdown : titres (#, ##), listes, gras, tableaux si utile.
- Pour les maths, écris les formules en texte simple (par exemple 2x + 5 = 13, x² , √2), sans LaTeX.
- Pas d'emoji.`;
}

function client() {
  return new Anthropic();
}

/** Flux de texte de la réponse de l'IA (morceau par morceau). */
export async function* streamAssistantReply(system: string, history: ChatTurn[], t: TFunction): AsyncGenerator<string> {
  if (aiProvider() === "claude") {
    let started = false;
    try {
      for await (const chunk of streamClaude(system, history, t)) {
        started = true;
        yield chunk;
      }
      return;
    } catch (e) {
      // Clé Claude refusée avant le premier mot : on répond avec l'IA gratuite
      if (started || !switchToLocalAi(e)) throw e;
    }
  }
  yield* chatStream({ system, messages: history, maxTokens: 4096, temperature: 0.6 });
}

async function* streamClaude(system: string, history: ChatTurn[], t: TFunction): AsyncGenerator<string> {
  const stream = client().beta.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    betas: BETAS,
    fallbacks: "default",
    output_config: { effort: "medium" },
    system,
    messages: history.map((m) => ({ role: m.role, content: m.content })),
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      yield event.delta.text;
    }
  }

  const final = await stream.finalMessage();
  if (final.stop_reason === "refusal") {
    yield `\n\n_${t("L'IA n'a pas pu terminer cette réponse. Reformulez votre demande, s'il vous plaît.")}_`;
  } else if (final.stop_reason === "max_tokens") {
    yield `\n\n_${t("La réponse est trop longue et a été coupée. Demandez la suite.")}_`;
  }
}

/** Message d'erreur simple pour le professeur, dans sa langue. */
export function friendlyError(error: unknown, t: TFunction): string {
  if (error instanceof GeminiError) {
    if (error.kind === "auth") return t("La clé GEMINI_API_KEY n'est pas valide. Vérifiez le fichier .env.");
    if (error.kind === "quota") return t("La limite gratuite de Gemini est atteinte. Réessayez dans une minute.");
    if (error.kind === "model") return t("Le modèle Gemini choisi (GEMINI_MODEL) n'existe pas. Vérifiez le fichier .env.");
    if (error.kind === "timeout") return t("L'IA a mis trop de temps à répondre. Réessayez avec une demande plus courte.");
    if (error.kind === "unreachable") return t("Impossible de joindre l'IA. Vérifiez la connexion internet du serveur.");
    return t("L'IA a rencontré un problème. Réessayez dans un instant.");
  }
  if (error instanceof OllamaError) {
    if (error.kind === "model") return t("Le modèle IA gratuit est en cours de téléchargement (la première fois seulement). Réessayez dans quelques minutes.");
    if (error.kind === "unreachable") return t("Impossible de joindre l'IA locale (Ollama). Vérifiez qu'elle est bien lancée.");
    if (error.kind === "timeout") return t("L'IA a mis trop de temps à répondre. Réessayez avec une demande plus courte.");
    return t("L'IA a rencontré un problème. Réessayez dans un instant.");
  }
  if (error instanceof Anthropic.AuthenticationError) return t("La clé ANTHROPIC_API_KEY n'est pas valide. Vérifiez le fichier .env.");
  if (error instanceof Anthropic.RateLimitError) return t("L'IA reçoit trop de demandes. Réessayez dans une minute.");
  if (error instanceof Anthropic.APIConnectionError) return t("Impossible de joindre l'IA. Vérifiez la connexion internet du serveur.");
  if (error instanceof Anthropic.APIError) return t("L'IA a rencontré un problème. Réessayez dans un instant.");
  return t("Une erreur est survenue. Réessayez dans un instant.");
}

const assignmentDraftSchema = z.object({
  title: z.string().describe("Titre court du devoir, dans la langue du document."),
  instructions: z.string().describe("Consignes courtes pour les élèves. Chaîne vide si aucune."),
  exercises: z
    .array(
      z.object({
        statement: z.string().describe("Énoncé complet de l'exercice, tel que l'élève le lira."),
        expectedAnswer: z.string().describe("Réponse attendue, courte. Chaîne vide si inconnue."),
      }),
    )
    .describe("Les exercices, dans l'ordre. Au maximum 30."),
});

export type AssignmentDraft = z.infer<typeof assignmentDraftSchema>;

// Pour le petit modèle local : des longueurs maximales, sinon il peut répéter sa phrase sans fin.
const assignmentDraftSchemaLocal = z.object({
  title: z.string().max(120).describe("Titre court du devoir."),
  instructions: z.string().max(200).describe("Consignes courtes pour les élèves (une ou deux phrases). Chaîne vide si aucune."),
  exercises: z
    .array(
      z.object({
        statement: z.string().max(800).describe("Énoncé complet de l'exercice."),
        expectedAnswer: z.string().max(200).describe("Réponse attendue, courte. Chaîne vide si inconnue."),
      }),
    )
    .max(30),
});

/** Texte coupé à la limite de longueur : on garde seulement les phrases complètes. */
function wholeSentences(text: string, max: number) {
  const s = text.trim();
  if (s.length < max - 5) return s;
  const end = Math.max(s.lastIndexOf(". "), s.lastIndexOf(".\n"), s.endsWith(".") ? s.length - 1 : -1);
  return end > 0 ? s.slice(0, end + 1) : s;
}

const EXTRACT_SYSTEM =
  "Tu transformes un document de cours en devoir pour la plateforme Pensa. Garde les exercices du document, avec leurs réponses du corrigé. Si le document n'a pas d'exercices, crée 3 à 5 exercices courts sur son contenu. Ne mets pas la réponse dans l'énoncé. Écris dans la même langue que le document.";

/** Transforme un texte (cours, fiche d'exercices) en devoir Pensa prêt à relire. */
export async function extractAssignment(text: string): Promise<AssignmentDraft | null> {
  const provider = aiProvider();
  if (provider === "gemini" || provider === "ollama") {
    // Formules LaTeX remises en texte simple ; une limite de longueur courte pour le petit modèle
    const out = await chatJson(assignmentDraftSchemaLocal, { system: EXTRACT_SYSTEM, messages: [{ role: "user", content: plainMath(text) }], maxTokens: 1500, timeoutMs: 300_000 });
    if (!out) return null;
    return {
      title: plainMath(out.title),
      instructions: wholeSentences(plainMath(out.instructions), 200),
      exercises: out.exercises
        .filter((e) => e.statement.trim())
        .slice(0, 30)
        .map((e) => ({ statement: plainMath(e.statement), expectedAnswer: plainMath(e.expectedAnswer) })),
    };
  }
  let response;
  try {
    response = await client().beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: BETAS,
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(assignmentDraftSchema) },
      system: EXTRACT_SYSTEM,
      messages: [{ role: "user", content: text }],
    });
  } catch (e) {
    if (switchToLocalAi(e)) return extractAssignment(text);
    throw e;
  }
  if (response.stop_reason === "refusal" || !response.parsed_output) return null;
  const out = response.parsed_output;
  return { ...out, exercises: out.exercises.slice(0, 30) };
}
