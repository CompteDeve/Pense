"use client";

import Link from "next/link";
import { useActionState, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2Icon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { deleteDraftAction, prepareAssignmentAction, publishPdfAction, setDraftSubjectAction } from "@/lib/actions/assistant";
import { AssignmentDialog, type AssignmentInitial } from "@/components/prof/assignment-dialog";
import { FormAlert, FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/validation";
import { cn } from "@/lib/utils";
import { Markdown } from "./markdown";
import { SUGGESTIONS } from "./suggestions";

type ChatMessage = { id: string; role: "user" | "assistant"; content: string };
type SubjectOption = { id: string; name: string; level: string };

type Props = {
  draft: { id: string; title: string; subjectId: string | null };
  initialMessages: ChatMessage[];
  subjects: SubjectOption[];
  enabled: boolean;
  autoPrompt?: string;
};

const NO_KEY =
  "L'assistant IA n'est pas encore activé. Ajoutez votre clé ANTHROPIC_API_KEY dans le fichier .env, puis redémarrez Pensa.";

function headingOf(markdown: string) {
  const m = markdown.match(/^#{1,3}\s+(.+)$/m);
  return m ? m[1].replace(/[*_`#]/g, "").trim().slice(0, 120) : "";
}

export function AssistantChat({ draft, initialMessages, subjects, enabled, autoPrompt }: Props) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subjectId, setSubjectId] = useState(draft.subjectId ?? "");
  const [publishFor, setPublishFor] = useState<ChatMessage | null>(null);
  const [assignment, setAssignment] = useState<{ key: number; initial: AssignmentInitial } | null>(null);
  const [preparingId, setPreparingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const autoSent = useRef(false);
  const stickToBottom = useRef(true);

  // Après une réponse, le serveur renvoie les vrais messages (avec leurs identifiants)
  const [syncedFrom, setSyncedFrom] = useState(initialMessages);
  if (initialMessages !== syncedFrom && !streaming) {
    setSyncedFrom(initialMessages);
    setMessages(initialMessages);
  }

  useEffect(() => {
    const onScroll = () => {
      stickToBottom.current = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useLayoutEffect(() => {
    if (stickToBottom.current) window.scrollTo({ top: document.documentElement.scrollHeight });
  }, [messages]);

  const subject = subjects.find((s) => s.id === subjectId);

  async function send(text: string) {
    const content = text.trim();
    if (!content || streaming) return;
    if (!enabled) {
      // Le bandeau jaune explique déjà pourquoi : on garde juste le texte
      if (inputRef.current) inputRef.current.value = content;
      return;
    }
    setError(null);
    stickToBottom.current = true;
    const userMsg: ChatMessage = { id: `tmp-u-${Date.now()}`, role: "user", content };
    const botMsg: ChatMessage = { id: `tmp-a-${Date.now()}`, role: "assistant", content: "" };
    setMessages((m) => [...m, userMsg, botMsg]);
    if (inputRef.current) inputRef.current.value = "";
    autoGrow();
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch(`/api/assistant/${draft.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Une erreur est survenue. Réessayez dans un instant.");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((m) => m.map((x) => (x.id === botMsg.id ? { ...x, content: x.content + chunk } : x)));
      }
    } catch (e) {
      if (controller.signal.aborted) {
        // Arrêt demandé : on garde ce qui a déjà été écrit
      } else {
        setMessages((m) => m.filter((x) => x.id !== userMsg.id && x.id !== botMsg.id));
        setError(e instanceof Error ? e.message : "Une erreur est survenue.");
        if (inputRef.current) inputRef.current.value = content;
        autoGrow();
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
      router.refresh();
    }
  }

  // Demande écrite sur la page précédente : envoyée une seule fois
  useEffect(() => {
    if (autoPrompt && !autoSent.current) {
      autoSent.current = true;
      window.history.replaceState(null, "", `/prof/assistant/${draft.id}`);
      void send(autoPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function autoGrow() {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
  }

  function changeSubject(value: string) {
    setSubjectId(value);
    startTransition(() => setDraftSubjectAction(draft.id, value));
  }

  async function prepareAssignment(msg: ChatMessage) {
    if (!subjectId) {
      toast.error("Choisissez d'abord une matière en haut de la page.");
      return;
    }
    setPreparingId(msg.id);
    const result = await prepareAssignmentAction(msg.id);
    setPreparingId(null);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setAssignment({ key: Date.now(), initial: result.draft });
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Texte copié.");
    } catch {
      toast.error("Impossible de copier le texte.");
    }
  }

  const lastId = messages[messages.length - 1]?.id;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/prof/assistant" className="text-sm text-muted-foreground hover:text-navy">
            ← Assistant de cours
          </Link>
          <h1 className="mt-1 truncate text-xl font-bold tracking-tight text-navy sm:text-2xl">{draft.title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="chat-subject" className="sr-only">
            Matière
          </label>
          <NativeSelect id="chat-subject" value={subjectId} onChange={(e) => changeSubject(e.target.value)} className="h-9 w-56 text-sm">
            <option value="">Choisir une matière</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {s.level}
              </option>
            ))}
          </NativeSelect>
          <form
            action={deleteDraftAction}
            onSubmit={(e) => {
              if (!confirm("Supprimer cette conversation ?")) e.preventDefault();
            }}
          >
            <input type="hidden" name="draftId" value={draft.id} />
            <Button type="submit" variant="outline" size="icon" className="size-9 text-muted-foreground hover:text-destructive" aria-label="Supprimer la conversation">
              <Trash2Icon />
            </Button>
          </form>
        </div>
      </div>

      {!enabled && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{NO_KEY}</div>
      )}

      <div className="mt-6 flex flex-col gap-6 pb-6" aria-live="polite">
        {messages.length === 0 && (
          <div className="rounded-xl border border-dashed border-input bg-white px-6 py-10 text-center">
            <p className="font-semibold text-navy">Que voulez-vous préparer ?</p>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
              Décrivez votre cours, posez une question ou choisissez une idée. L&apos;IA vous aide jusqu&apos;au document final.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => {
                    if (!inputRef.current) return;
                    inputRef.current.value = s.prompt;
                    autoGrow();
                    inputRef.current.focus();
                    const at = s.prompt.indexOf("[thème]");
                    if (at >= 0) inputRef.current.setSelectionRange(at, at + 7);
                  }}
                  className="cursor-pointer rounded-full border border-border bg-white px-3 py-1.5 text-xs font-medium text-navy transition-colors hover:border-primary hover:bg-secondary"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-navy px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-white">
                {m.content}
              </div>
            </div>
          ) : (
            <article key={m.id} className="rounded-xl border border-border bg-white">
              <div className="px-5 py-4 sm:px-6 sm:py-5">
                {m.content ? (
                  <Markdown>{m.content}</Markdown>
                ) : (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2Icon className="size-4 animate-spin" />
                    L&apos;IA prépare sa réponse…
                  </p>
                )}
              </div>
              {m.content && !(streaming && m.id === lastId) && (
                <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-2.5 sm:px-5">
                  <Button size="sm" variant="ghost" onClick={() => copy(m.content)}>
                    Copier
                  </Button>
                  <Button size="sm" variant="outline" disabled={m.id.startsWith("tmp-")} onClick={() => setPublishFor(m)}>
                    Publier en PDF
                  </Button>
                  <Button size="sm" variant="outline" disabled={m.id.startsWith("tmp-") || preparingId !== null} onClick={() => prepareAssignment(m)}>
                    {preparingId === m.id && <Loader2Icon className="animate-spin" />}
                    {preparingId === m.id ? "Préparation du devoir…" : "Créer un devoir"}
                  </Button>
                </div>
              )}
            </article>
          ),
        )}

        {error && <FormAlert>{error}</FormAlert>}
      </div>

      <div className="sticky bottom-0 -mx-1 bg-gradient-to-t from-muted via-muted to-transparent px-1 pt-4 pb-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(inputRef.current?.value ?? "");
          }}
          className="rounded-xl border border-input bg-white shadow-[0_8px_30px_-12px_rgba(15,27,61,0.25)] focus-within:border-primary focus-within:ring-[3px] focus-within:ring-ring/50"
        >
          <label htmlFor="chat-input" className="sr-only">
            Votre message
          </label>
          <Textarea
            id="chat-input"
            ref={inputRef}
            rows={2}
            maxLength={20000}
            placeholder={subject ? `Votre message pour le cours de ${subject.name}…` : "Votre message…"}
            onInput={autoGrow}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(e.currentTarget.value);
              }
            }}
            className="max-h-60 min-h-14 resize-none border-0 bg-transparent shadow-none focus-visible:border-0 focus-visible:ring-0"
          />
          <div className="flex items-center justify-between gap-3 px-3 pb-3">
            <p className="hidden text-xs text-muted-foreground sm:block">Entrée pour envoyer · Maj + Entrée pour aller à la ligne</p>
            {streaming ? (
              <Button type="button" variant="outline" size="sm" className="ml-auto" onClick={() => abortRef.current?.abort()}>
                Arrêter
              </Button>
            ) : (
              <Button type="submit" size="sm" className="ml-auto" disabled={!enabled}>
                Envoyer
              </Button>
            )}
          </div>
        </form>
      </div>

      {publishFor && (
        <PublishDialog
          key={publishFor.id}
          message={publishFor}
          subjects={subjects}
          defaultSubjectId={subjectId}
          defaultTitle={headingOf(publishFor.content) || draft.title}
          onClose={() => setPublishFor(null)}
        />
      )}

      {assignment && subjectId && (
        <AssignmentDialog
          key={assignment.key}
          subjectId={subjectId}
          initial={assignment.initial}
          open
          onOpenChange={(o) => !o && setAssignment(null)}
          onPublished={() => setAssignment(null)}
        />
      )}
    </div>
  );
}

function PublishDialog({
  message,
  subjects,
  defaultSubjectId,
  defaultTitle,
  onClose,
}: {
  message: ChatMessage;
  subjects: SubjectOption[];
  defaultSubjectId: string;
  defaultTitle: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [state, action] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await publishPdfAction(prev, formData);
    if (result.ok) {
      const target = result.values?.subjectId;
      toast.success(result.message ?? "Cours publié.", {
        action: target ? { label: "Voir", onClick: () => router.push(`/prof/matieres/${target}`) } : undefined,
      });
      onClose();
    }
    return result;
  }, {});
  const fe = state.fieldErrors ?? {};

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Publier en PDF</DialogTitle>
          <DialogDescription>Le texte de l&apos;IA devient un cours PDF, visible par les élèves de la matière.</DialogDescription>
        </DialogHeader>
        <form action={action} className="grid grid-cols-1 gap-4" noValidate>
          {state.error && <FormAlert>{state.error}</FormAlert>}
          <input type="hidden" name="messageId" value={message.id} />
          <FormField label="Matière" htmlFor="p-subject" required error={fe.subjectId}>
            <NativeSelect id="p-subject" name="subjectId" defaultValue={defaultSubjectId} aria-invalid={!!fe.subjectId}>
              <option value="">Choisir une matière</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.level}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="Titre du cours" htmlFor="p-title" required error={fe.title}>
            <Input id="p-title" name="title" defaultValue={state.values?.title ?? defaultTitle} maxLength={120} aria-invalid={!!fe.title} />
          </FormField>
          <FormField label="Description" htmlFor="p-desc" hint="Facultatif." error={fe.description}>
            <Textarea id="p-desc" name="description" rows={2} defaultValue={state.values?.description} maxLength={500} />
          </FormField>
          <DialogFooter className={cn("mt-2")}>
            <Button type="button" variant="outline" onClick={onClose}>
              Annuler
            </Button>
            <SubmitButton pendingText="Création du PDF…">Publier le cours</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
