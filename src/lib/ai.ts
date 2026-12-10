import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { SubjectInsights } from "@/lib/stats";

export type AdviceInput = {
  subjectName: string;
  level: string;
  insights: SubjectInsights;
};

export type AdviceResult = { content: string; source: "ia" | "regles" };

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5";

const SYSTEM = `Tu es l'assistant pédagogique de Pensa. Tu aides un professeur à préparer son prochain cours.
On te donne les erreurs fréquentes de sa classe et les élèves en difficulté.
Réponds en français simple, en 90 mots maximum, avec exactement ce format :
1. Une phrase qui dit quoi revoir demain en priorité (et combien de temps, par exemple 10 minutes).
2. Un exemple concret à faire au tableau.
3. Une phrase sur les élèves à aider en petit groupe (cite leurs noms s'ils sont donnés).
Pas de titre, pas de gras, pas d'introduction.`;

/** Conseil de secours, sans IA, si aucune clé API n'est configurée. */
function ruleBasedAdvice({ subjectName, insights }: AdviceInput): string {
  const top = insights.errors[0];
  const help = insights.needHelp.slice(0, 3).map((s) => s.username);
  const lines: string[] = [];
  if (top) {
    lines.push(`Commencez le prochain cours de ${subjectName} par 10 minutes sur « ${top.tag} » : ${top.percent} % des élèves actifs ont fait cette erreur.`);
    lines.push(`Faites un exemple au tableau en montrant l'erreur, puis demandez à la classe de la corriger.`);
  } else {
    lines.push(`Pas encore d'erreur fréquente en ${subjectName}. Continuez la progression prévue.`);
  }
  if (help.length) lines.push(`Prenez quelques minutes en petit groupe avec ${help.join(", ")}.`);
  return lines.join("\n");
}

export async function generateTeachingAdvice(input: AdviceInput): Promise<AdviceResult> {
  if (!process.env.ANTHROPIC_API_KEY) return { content: ruleBasedAdvice(input), source: "regles" };

  const { insights } = input;
  const data = [
    `Matière : ${input.subjectName} (${input.level})`,
    `Élèves actifs : ${insights.activeStudents}`,
    `Erreurs fréquentes : ${insights.errors.map((e) => `${e.tag} (${e.percent} % des élèves)`).join(" ; ") || "aucune"}`,
    `Élèves qui ont besoin d'aide : ${insights.needHelp.map((s) => `${s.username} (${s.reason})`).join(" ; ") || "aucun"}`,
  ].join("\n");

  try {
    const client = new Anthropic();
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: SYSTEM,
      messages: [{ role: "user", content: data }],
    });
    if (response.stop_reason === "refusal") return { content: ruleBasedAdvice(input), source: "regles" };
    const text = response.content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("\n")
      .trim();
    return text ? { content: text, source: "ia" } : { content: ruleBasedAdvice(input), source: "regles" };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) console.error("[pensa] clé ANTHROPIC_API_KEY invalide");
    else if (e instanceof Anthropic.RateLimitError) console.error("[pensa] limite de requêtes IA atteinte");
    else if (e instanceof Anthropic.APIError) console.error(`[pensa] erreur API IA (${e.status})`, e.message);
    else console.error("[pensa] erreur IA", e);
    return { content: ruleBasedAdvice(input), source: "regles" };
  }
}
