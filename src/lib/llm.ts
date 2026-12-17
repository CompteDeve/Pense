import "server-only";
import { z } from "zod";

/**
 * Quelle IA utiliser :
 * - Claude (Anthropic) si ANTHROPIC_API_KEY est configurée : la meilleure qualité, payante à l'usage ;
 * - sinon Ollama (modèle local gratuit, sans clé ni limite) si OLLAMA_URL est configurée ;
 * - sinon aucune : Pensa utilise ses réponses simples sans IA.
 */
export type AiProvider = "claude" | "ollama";

/** Clé Claude présente et bien écrite (« sk-ant-… ») ? Une clé d'exemple ou mal copiée est ignorée. */
function claudeKeyLooksValid() {
  const key = process.env.ANTHROPIC_API_KEY?.trim() ?? "";
  return /^sk-ant-[A-Za-z0-9_-]{20,}$/.test(key);
}

/** Vrai quand Claude a refusé la clé : on passe alors à l'IA gratuite jusqu'au redémarrage. */
let claudeKeyRejected = false;

export function aiProvider(): AiProvider | null {
  const claudeOk = claudeKeyLooksValid();
  if (claudeOk && !claudeKeyRejected) return "claude";
  if (process.env.OLLAMA_URL) return "ollama";
  // Clé refusée et pas d'IA gratuite : on garde Claude pour afficher le message « clé pas valide »
  return claudeOk ? "claude" : null;
}

/**
 * Après une erreur de Claude : si la clé est refusée (401), on passe à l'IA gratuite (Ollama).
 * Renvoie vrai si l'appel peut être refait avec Ollama.
 */
export function switchToLocalAi(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  if (status !== 401) return false;
  if (!claudeKeyRejected) console.error("[pensa] clé ANTHROPIC_API_KEY refusée : Pensa utilise l'IA gratuite (Ollama) si elle est configurée");
  claudeKeyRejected = true;
  return aiProvider() === "ollama";
}

export const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen2.5:3b";

/** Nom lisible de l'IA utilisée (état du serveur, journaux). */
export function aiLabel() {
  const p = aiProvider();
  if (p === "claude") return `claude (${process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5"})`;
  if (p === "ollama") return `ollama (${OLLAMA_MODEL})`;
  return "aucune";
}

/** Erreur d'Ollama : serveur injoignable, modèle pas encore téléchargé, temps dépassé, ou autre. */
export class OllamaError extends Error {
  constructor(
    public kind: "unreachable" | "model" | "timeout" | "other",
    message: string,
  ) {
    super(message);
    this.name = "OllamaError";
  }
}

export type OllamaMessage = { role: "system" | "user" | "assistant"; content: string; images?: string[] };

type ChatArgs = {
  system?: string;
  messages: OllamaMessage[];
  /** Nombre maximum de mots (tokens) dans la réponse. */
  maxTokens?: number;
  temperature?: number;
  /** Temps maximum (ms). */
  timeoutMs?: number;
  /** Schéma JSON imposé à la réponse (sorties structurées). */
  format?: unknown;
};

async function ollamaRequest(args: ChatArgs, stream: boolean) {
  const base = (process.env.OLLAMA_URL ?? "http://localhost:11434").replace(/\/$/, "");
  let res: Response;
  try {
    res = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(args.timeoutMs ?? 120_000),
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream,
        keep_alive: "30m",
        ...(args.format ? { format: args.format } : {}),
        options: { temperature: args.temperature ?? 0.4, num_predict: args.maxTokens ?? 1024, num_ctx: 8192 },
        messages: [...(args.system ? [{ role: "system", content: args.system }] : []), ...args.messages],
      }),
    });
  } catch (e) {
    if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) throw new OllamaError("timeout", "Ollama : temps dépassé");
    throw new OllamaError("unreachable", `Ollama injoignable (${base})`);
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    if (res.status === 404 || /not found|pull/i.test(detail)) throw new OllamaError("model", `Modèle ${OLLAMA_MODEL} pas encore téléchargé`);
    throw new OllamaError("other", `Ollama : erreur ${res.status} ${detail.slice(0, 200)}`);
  }
  return res;
}

/** Réponse complète d'Ollama (texte). */
export async function ollamaChat(args: ChatArgs): Promise<string> {
  const res = await ollamaRequest(args, false);
  const data = (await res.json()) as { message?: { content?: string } };
  return (data.message?.content ?? "").trim();
}

/** Réponse d'Ollama morceau par morceau (pour l'assistant de cours). */
export async function* ollamaStream(args: ChatArgs): AsyncGenerator<string> {
  const res = await ollamaRequest({ timeoutMs: 600_000, ...args }, true);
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
      // Une ligne JSON par morceau
      while ((nl = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line) continue;
        const chunk = JSON.parse(line) as { message?: { content?: string }; done?: boolean; done_reason?: string; error?: string };
        if (chunk.error) throw new OllamaError("other", chunk.error);
        if (chunk.message?.content) yield chunk.message.content;
        if (chunk.done && chunk.done_reason === "length") yield "\n\n…";
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/** Réponse d'Ollama au format JSON, vérifiée avec le schéma. Null si la réponse ne correspond pas. */
export async function ollamaJson<T extends z.ZodType>(schema: T, args: Omit<ChatArgs, "format">): Promise<z.infer<T> | null> {
  const text = await ollamaChat({ temperature: 0, ...args, format: z.toJSONSchema(schema) });
  try {
    const parsed = schema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
