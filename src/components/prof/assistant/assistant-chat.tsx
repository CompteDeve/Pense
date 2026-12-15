"use client";

import { useActionState, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2Icon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n/client";
import { draftTitle } from "@/lib/draft-title";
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
import { Composer, SubjectPill } from "./composer";
import { Markdown } from "./markdown";

type ChatMessage = { id: string; role: "user" | "assistant"; content: string };
type SubjectOption = { id: string; name: string; level: string; chapters: { id: string; title: string }[] };

type Props = {
  draft: { id: string; title: string; subjectId: string | null };
  initialMessages: ChatMessage[];
  subjects: SubjectOption[];
  enabled: boolean;
  autoPrompt?: string;
};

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
  const t = useT();
  const [, startTransition] = useTransition();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const autoSent = useRef(false);
  const stickToBottom = useRef(true);

  // Après une réponse, le serveur renvoie les vrais messages (avec leurs identifiants)
  const [syncedFrom, setSyncedFrom] = useState(initialMessages);
  if (initialMessages !== syncedFrom && !streaming) {
    setSyncedFrom(initialMessages);
    setMessages(initialMessages);
  }

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function onScroll() {
    const el = scrollRef.current;
    if (el) stickToBottom.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 120;
  }

  function setInput(text: string) {
    const el = inputRef.current;
    if (!el) return;
    el.value = text;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || streaming) return;
    if (!enabled) {
      // Le bandeau jaune explique déjà pourquoi : on garde juste le texte
      setInput(content);
      return;
    }
    setError(null);
    stickToBottom.current = true;
    const userMsg: ChatMessage = { id: `tmp-u-${Date.now()}`, role: "user", content };
    const botMsg: ChatMessage = { id: `tmp-a-${Date.now()}`, role: "assistant", content: "" };
    setMessages((m) => [...m, userMsg, botMsg]);
    setInput("");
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
        throw new Error(data.error ?? t("Une erreur est survenue. Réessayez dans un instant."));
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
      if (!controller.signal.aborted) {
        setMessages((m) => m.filter((x) => x.id !== userMsg.id && x.id !== botMsg.id));
        setError(e instanceof Error ? e.message : t("Une erreur est survenue."));
        setInput(content);
      }
      // Arrêt demandé : on garde ce qui a déjà été écrit
    } finally {
      abortRef.current = null;
      setStreaming(false);
      router.refresh();
    }
  }

  // Demande écrite sur la page « Nouveau chat » : envoyée une seule fois
  useEffect(() => {
    if (autoPrompt && !autoSent.current) {
      autoSent.current = true;
      window.history.replaceState(null, "", `/prof/assistant/${draft.id}`);
      void send(autoPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeSubject(value: string) {
    setSubjectId(value);
    startTransition(() => setDraftSubjectAction(draft.id, value));
  }

  async function prepareAssignment(msg: ChatMessage) {
    if (!subjectId) {
      toast.error(t("Choisissez d'abord une matière, en bas à gauche de la zone de message."));
      return;
    }
    setPreparingId(msg.id);
    const result = await prepareAssignmentAction(msg.id);
    setPreparingId(null);
    if (!result.ok) {
      toast.error(t(result.error));
      return;
    }
    setAssignment({ key: Date.now(), initial: result.draft });
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("Texte copié."));
    } catch {
      toast.error(t("Impossible de copier le texte."));
    }
  }

  const lastId = messages[messages.length - 1]?.id;

  return (
    <div className="flex h-full flex-col">
      {/* Barre du haut */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-4 sm:px-5">
        <h1 className="min-w-0 truncate text-sm font-semibold text-navy sm:text-base" title={draftTitle(draft.title, t)}>
          {draftTitle(draft.title, t)}
        </h1>
        <form
          action={deleteDraftAction}
          onSubmit={(e) => {
            if (!confirm(t("Supprimer cette discussion ?"))) e.preventDefault();
          }}
        >
          <input type="hidden" name="draftId" value={draft.id} />
          <Button type="submit" variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-destructive" aria-label={t("Supprimer la discussion")}>
            <Trash2Icon />
          </Button>
        </form>
      </div>

      {/* Messages */}
      <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-6" aria-live="polite">
          {!enabled && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {t("L'assistant IA n'est pas encore activé. Ajoutez votre clé")} <span dir="ltr">ANTHROPIC_API_KEY</span> {t("dans le fichier")}{" "}
              <span dir="ltr">.env</span>
              {t(", puis redémarrez Pensa.")}
            </div>
          )}

          {messages.length === 0 && enabled && (
            <p className="py-16 text-center text-sm text-muted-foreground">{t("Écrivez votre premier message ci-dessous.")}</p>
          )}

          {messages.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="flex justify-end">
                <div dir="auto" className="max-w-[85%] rounded-3xl bg-secondary px-5 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-navy">
                  {m.content}
                </div>
              </div>
            ) : (
              <article key={m.id} className="group">
                {m.content ? (
                  <Markdown>{m.content}</Markdown>
                ) : (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2Icon className="size-4 animate-spin" />
                    {t("L'IA prépare sa réponse…")}
                  </p>
                )}
                {m.content && !(streaming && m.id === lastId) && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <Button size="sm" variant="ghost" className="h-8 text-muted-foreground" onClick={() => copy(m.content)}>
                      {t("Copier")}
                    </Button>
                    <Button size="sm" variant="outline" className="h-8" disabled={m.id.startsWith("tmp-")} onClick={() => setPublishFor(m)}>
                      {t("Publier en PDF")}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8"
                      disabled={m.id.startsWith("tmp-") || preparingId !== null}
                      onClick={() => prepareAssignment(m)}
                    >
                      {preparingId === m.id && <Loader2Icon className="animate-spin" />}
                      {preparingId === m.id ? t("Préparation du devoir…") : t("Créer un devoir")}
                    </Button>
                  </div>
                )}
              </article>
            ),
          )}

          {error && <FormAlert>{error}</FormAlert>}
        </div>
      </div>

      {/* Zone d'écriture */}
      <div className="shrink-0 px-4 pt-2 pb-4 sm:px-6">
        <form
          className="mx-auto w-full max-w-3xl"
          onSubmit={(e) => {
            e.preventDefault();
            void send(inputRef.current?.value ?? "");
          }}
        >
          <Composer
            inputRef={inputRef}
            placeholder={t("Demander à l'assistant de cours")}
            onEnter={() => void send(inputRef.current?.value ?? "")}
            streaming={streaming}
            onStop={() => abortRef.current?.abort()}
            disabled={!enabled}
            left={<SubjectPill subjects={subjects} value={subjectId} onChange={changeSubject} />}
          />
          <p className="mt-2 text-center text-xs text-muted-foreground">
            {t("L'IA peut se tromper. Relisez toujours avant de publier pour vos élèves.")}
          </p>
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
  const t = useT();
  const [subjectId, setSubjectId] = useState(defaultSubjectId);
  const chapters = subjects.find((s) => s.id === subjectId)?.chapters ?? [];
  const [chapterId, setChapterId] = useState(chapters[0]?.id ?? "__new__");
  const [state, action] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await publishPdfAction(prev, formData);
    if (result.ok) {
      const target = result.values?.subjectId;
      toast.success(t(result.message ?? "Cours publié."), {
        action: target ? { label: t("Voir"), onClick: () => router.push(`/prof/matieres/${target}`) } : undefined,
      });
      onClose();
      router.refresh();
    }
    return result;
  }, {});
  const fe = state.fieldErrors ?? {};

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("Publier en PDF")}</DialogTitle>
          <DialogDescription>{t("Le texte de l'IA devient un cours PDF, rangé dans un chapitre de la matière et visible par les élèves.")}</DialogDescription>
        </DialogHeader>
        <form action={action} className="grid grid-cols-1 gap-4" noValidate>
          {state.error && <FormAlert>{state.error}</FormAlert>}
          <input type="hidden" name="messageId" value={message.id} />
          <FormField label={t("Matière")} htmlFor="p-subject" required error={fe.subjectId}>
            <NativeSelect
              id="p-subject"
              name="subjectId"
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setChapterId(subjects.find((s) => s.id === e.target.value)?.chapters[0]?.id ?? "__new__");
              }}
              aria-invalid={!!fe.subjectId}
            >
              <option value="">{t("Choisir une matière")}</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.level}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          {subjectId && (
            <FormField label={t("Chapitre")} htmlFor="p-chapter" required error={fe.chapterId}>
              <NativeSelect id="p-chapter" name="chapterId" value={chapterId} onChange={(e) => setChapterId(e.target.value)}>
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
                <option value="__new__">{t("+ Nouveau chapitre…")}</option>
              </NativeSelect>
            </FormField>
          )}
          {subjectId && chapterId === "__new__" && (
            <FormField label={t("Titre du nouveau chapitre")} htmlFor="p-newch" required error={fe.newChapter}>
              <Input id="p-newch" name="newChapter" defaultValue={state.values?.newChapter ?? defaultTitle} maxLength={120} aria-invalid={!!fe.newChapter} />
            </FormField>
          )}
          <FormField label={t("Titre du cours")} htmlFor="p-title" required error={fe.title}>
            <Input id="p-title" name="title" defaultValue={state.values?.title ?? defaultTitle} maxLength={120} aria-invalid={!!fe.title} />
          </FormField>
          <FormField label={t("Description")} htmlFor="p-desc" hint={t("Facultatif.")} error={fe.description}>
            <Textarea id="p-desc" name="description" rows={2} defaultValue={state.values?.description} maxLength={500} />
          </FormField>
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t("Annuler")}
            </Button>
            <SubmitButton pendingText={t("Création du PDF…")}>{t("Publier le cours")}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
