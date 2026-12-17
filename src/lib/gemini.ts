import "server-only";

/**
 * Gemini (Google) par son API REST, sans bibliothèque en plus.
 * Clé gratuite sur Google AI Studio (avec des limites par minute et par jour).
 */

/** « gemini-flash-latest » suit toujours le dernier modèle Flash : rapide, et pas besoin de changer le nom quand Google le remplace. */
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";

const BASE_URL = (process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta").replace(/\/$/, "");

/** Erreur de Gemini : clé refusée, limite gratuite atteinte, modèle introuvable, temps dépassé, ou autre. */
export class GeminiError extends Error {
  constructor(
    public kind: "auth" | "quota" | "model" | "timeout" | "unreachable" | "other",
    message: string,
  ) {
    super(message);
    this.name = "GeminiError";
  }
}

export function geminiConfigured() {
  return (process.env.GEMINI_API_KEY?.trim() ?? "").length >= 20;
}

type Turn = { role: string; content: string };

export type GeminiArgs = {
  system?: string;
  messages: Turn[];
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  /** Schéma JSON (déjà converti) imposé à la réponse. */
  schema?: unknown;
};

/** Certains modèles refusent qu'on coupe la réflexion : on s'en souvient pour ne plus l'envoyer. */
let thinkingConfigRefused = false;

function body(args: GeminiArgs) {
  const thinkingOff = !thinkingConfigRefused;
  return {
    ...(args.system ? { systemInstruction: { parts: [{ text: args.system }] } } : {}),
    contents: args.messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
    generationConfig: {
      temperature: args.temperature ?? 0.4,
      // Sans la réflexion coupée, elle utilise une partie des mots : on laisse plus de marge
      maxOutputTokens: (args.maxTokens ?? 1024) + (thinkingOff ? 0 : 2048),
      // Réponse plus rapide : pas de « réflexion » avant d'écrire
      ...(thinkingOff ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      ...(args.schema ? { responseMimeType: "application/json", responseSchema: args.schema } : {}),
    },
  };
}

async function request(args: GeminiArgs, stream: boolean): Promise<Response> {
  const url = `${BASE_URL}/models/${encodeURIComponent(GEMINI_MODEL)}:${stream ? "streamGenerateContent?alt=sse" : "generateContent"}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY?.trim() ?? "" },
      signal: AbortSignal.timeout(args.timeoutMs ?? 60_000),
      body: JSON.stringify(body(args)),
    });
  } catch (e) {
    if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) throw new GeminiError("timeout", "Gemini : temps dépassé");
    throw new GeminiError("unreachable", "Gemini injoignable");
  }
  if (res.ok) return res;

  const detail = await res.text().catch(() => "");
  // Le modèle refuse « thinkingConfig » : on réessaie une fois sans
  if (res.status === 400 && /thinking/i.test(detail) && !thinkingConfigRefused) {
    thinkingConfigRefused = true;
    return request(args, stream);
  }
  if (/API_KEY_INVALID|API key not valid|API_KEY|PERMISSION_DENIED/i.test(detail) || res.status === 401 || res.status === 403) {
    throw new GeminiError("auth", "Clé GEMINI_API_KEY refusée");
  }
  if (res.status === 429 || /RESOURCE_EXHAUSTED/.test(detail)) throw new GeminiError("quota", "Gemini : limite gratuite atteinte");
  if (res.status === 404) throw new GeminiError("model", `Gemini : modèle ${GEMINI_MODEL} introuvable`);
  throw new GeminiError("other", `Gemini : erreur ${res.status} ${detail.slice(0, 200)}`);
}

type Chunk = {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
};

function textOf(chunk: Chunk) {
  return (chunk.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought)
    .map((p) => p.text ?? "")
    .join("");
}

/** Réponse complète (texte). */
export async function geminiChat(args: GeminiArgs): Promise<string> {
  const res = await request(args, false);
  const data = (await res.json()) as Chunk;
  return textOf(data).trim();
}

/** Réponse morceau par morceau (pour l'assistant de cours). */
export async function* geminiStream(args: GeminiArgs): AsyncGenerator<string> {
  const res = await request({ timeoutMs: 300_000, ...args }, true);
  if (!res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line.startsWith("data:")) continue;
        const chunk = JSON.parse(line.slice(5)) as Chunk;
        const text = textOf(chunk);
        if (text) yield text;
        if (chunk.candidates?.[0]?.finishReason === "MAX_TOKENS") yield "\n\n…";
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/** JSON Schema (zod) → schéma accepté par Gemini (type, properties, required, items, description, enum). */
export function toGeminiSchema(schema: unknown): unknown {
  if (!schema || typeof schema !== "object") return schema;
  const s = schema as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof s.type === "string") out.type = s.type.toUpperCase();
  if (typeof s.description === "string") out.description = s.description;
  if (Array.isArray(s.enum)) out.enum = s.enum;
  if (Array.isArray(s.required)) out.required = s.required;
  if (s.items) out.items = toGeminiSchema(s.items);
  if (s.properties && typeof s.properties === "object") {
    out.properties = Object.fromEntries(Object.entries(s.properties as Record<string, unknown>).map(([k, v]) => [k, toGeminiSchema(v)]));
  }
  return out;
}
