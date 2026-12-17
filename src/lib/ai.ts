import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { SubjectInsights } from "@/lib/stats";
import { aiProvider, chatText, switchToLocalAi } from "@/lib/llm";
import type { Locale } from "@/lib/i18n/config";
import type { TFunction } from "@/lib/i18n/translate-core";

export type AdviceInput = {
  subjectName: string;
  level: string;
  insights: SubjectInsights;
  locale: Locale;
  t: TFunction;
};

/** Langue de la réponse de l'IA, selon la langue choisie dans l'application. */
export const AI_LANGUAGE: Record<Locale, string> = { fr: "français", en: "anglais (English)", ar: "arabe (العربية)" };

/** Rappel de la langue, écrit dans cette langue : les petits modèles suivent mieux la consigne. */
export const LANGUAGE_REMINDER: Record<Locale, string> = { fr: "", en: "\n\nWrite your answer in English.", ar: "\n\nاكتب إجابتك باللغة العربية." };

export type AdviceResult = { content: string; source: "ia" | "regles" };

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5";

const system = (locale: Locale) => `Tu es l'assistant pédagogique de Pensa. Tu aides un professeur à préparer son prochain cours.
On te donne les erreurs fréquentes de sa classe et les élèves en difficulté.
Réponds en ${AI_LANGUAGE[locale]} simple, en 90 mots maximum, avec exactement ce format :
1. Une phrase qui dit quoi revoir demain en priorité (et combien de temps, par exemple 10 minutes).
2. Un exemple concret à faire au tableau.
3. Une phrase sur les élèves à aider en petit groupe (cite leurs noms s'ils sont donnés).
Pas de titre, pas de gras, pas d'introduction.`;

/** Pour une application en anglais ou en arabe : la consigne en anglais (les petits modèles la suivent mieux). */
const systemEnglish = (locale: Locale) => `You are the teaching assistant of Pensa. You help a teacher prepare the next lesson.
You get the common mistakes of the class and the students who struggle.
Answer in simple ${locale === "ar" ? "Arabic" : "English"}, 90 words maximum, with exactly this format:
1. One sentence saying what to review tomorrow first (and for how long, for example 10 minutes).
2. A concrete example to do on the board.
3. One sentence about the students to help in a small group (name them if given).
No title, no bold, no introduction.`;

/** Conseil de secours, sans IA, si aucune clé API n'est configurée. */
function ruleBasedAdvice({ subjectName, insights, t }: AdviceInput): string {
  const top = insights.errors[0];
  const help = insights.needHelp.slice(0, 3).map((s) => s.username);
  const lines: string[] = [];
  if (top) {
    lines.push(
      t("Commencez le prochain cours de {subject} par 10 minutes sur « {tag} » : {percent} % des élèves actifs ont fait cette erreur.", {
        subject: subjectName,
        tag: top.tag,
        percent: top.percent,
      }),
    );
    lines.push(t("Faites un exemple au tableau en montrant l'erreur, puis demandez à la classe de la corriger."));
  } else {
    lines.push(t("Pas encore d'erreur fréquente en {subject}. Continuez la progression prévue.", { subject: subjectName }));
  }
  if (help.length) lines.push(t("Prenez quelques minutes en petit groupe avec {names}.", { names: help.join(", ") }));
  return lines.join("\n");
}

export async function generateTeachingAdvice(input: AdviceInput): Promise<AdviceResult> {
  const provider = aiProvider();
  if (!provider) return { content: ruleBasedAdvice(input), source: "regles" };

  const { insights } = input;
  if (input.locale !== "fr" && provider !== "claude") {
    const dataEn = [
      `Subject: ${input.subjectName} (${input.level})`,
      `Active students: ${insights.activeStudents}`,
      `Common mistakes: ${insights.errors.map((e) => `${e.tag} (${e.percent} % of students)`).join("; ") || "none"}`,
      `Students who need help: ${insights.needHelp.map((s) => s.username).join(", ") || "none"}`,
    ].join("\n");
    try {
      const text = await chatText({ system: systemEnglish(input.locale), messages: [{ role: "user", content: dataEn + LANGUAGE_REMINDER[input.locale] }], maxTokens: 400, timeoutMs: 90_000 });
      return text ? { content: cleanLocal(text), source: "ia" } : { content: ruleBasedAdvice(input), source: "regles" };
    } catch (e) {
      console.error("[pensa] conseil IA (gratuite) indisponible", e instanceof Error ? e.message : e);
      return { content: ruleBasedAdvice(input), source: "regles" };
    }
  }
  const data = [
    `Matière : ${input.subjectName} (${input.level})`,
    `Élèves actifs : ${insights.activeStudents}`,
    `Erreurs fréquentes : ${insights.errors.map((e) => `${e.tag} (${e.percent} % des élèves)`).join(" ; ") || "aucune"}`,
    `Élèves qui ont besoin d'aide : ${insights.needHelp.map((s) => `${s.username} (${s.reason})`).join(" ; ") || "aucun"}`,
  ].join("\n");

  // IA gratuite : Gemini ou Ollama
  if (provider !== "claude") {
    try {
      const text = await chatText({ system: system(input.locale), messages: [{ role: "user", content: data + LANGUAGE_REMINDER[input.locale] }], maxTokens: 400, timeoutMs: 90_000 });
      return text ? { content: cleanLocal(text), source: "ia" } : { content: ruleBasedAdvice(input), source: "regles" };
    } catch (e) {
      console.error("[pensa] conseil IA (gratuite) indisponible", e instanceof Error ? e.message : e);
      return { content: ruleBasedAdvice(input), source: "regles" };
    }
  }

  try {
    const client = new Anthropic();
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: system(input.locale),
      messages: [{ role: "user", content: data }],
    });
    if (response.stop_reason === "refusal") return { content: ruleBasedAdvice(input), source: "regles" };
    const text = response.content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("\n")
      .trim();
    return text ? { content: cleanLocal(text), source: "ia" } : { content: ruleBasedAdvice(input), source: "regles" };
  } catch (e) {
    if (switchToLocalAi(e)) return generateTeachingAdvice(input);
    if (e instanceof Anthropic.AuthenticationError) console.error("[pensa] clé ANTHROPIC_API_KEY invalide");
    else if (e instanceof Anthropic.RateLimitError) console.error("[pensa] limite de requêtes IA atteinte");
    else if (e instanceof Anthropic.APIError) console.error(`[pensa] erreur API IA (${e.status})`, e.message);
    else console.error("[pensa] erreur IA", e);
    return { content: ruleBasedAdvice(input), source: "regles" };
  }
}

/** Le petit modèle local recopie parfois la consigne (« 1. », « Phrase sur… : ») : on l'enlève. */
function cleanLocal(text: string) {
  return text
    .replace(/^\s*\d+[.)]\s*/gm, "")
    .replace(/^\s*(?:une\s+)?phrase\s+(?:sur|qui)[^:\n]{0,60}:\s*/gim, "")
    .replace(/^\s*(?:one\s+)?sentence\s+(?:about|saying)[^:\n]{0,60}:\s*/gim, "")
    .replace(/\*\*/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
