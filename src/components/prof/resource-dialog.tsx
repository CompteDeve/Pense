"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { addLinkResourceAction } from "@/lib/actions/content";
import { FormAlert, FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatBytes } from "@/lib/utils";
import type { FormState } from "@/lib/validation";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/translate-core";

const ACCEPT = ".pdf,.doc,.docx,.odt,.ppt,.pptx,.odp,.xls,.xlsx,.ods,.txt,.md,.csv,.png,.jpg,.jpeg,.gif,.webp,.svg,.mp4,.webm,.mov,.mp3,.wav,.m4a,.zip";

export function ResourceDialog({
  subjectId,
  chapterId,
  chapterTitle,
  maxMb,
  trigger,
}: {
  subjectId: string;
  chapterId: string;
  chapterTitle: string;
  maxMb: number;
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"file" | "link">("file");
  const t = useT();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <Button>{t("Ajouter un cours")}</Button>}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Ajouter un cours")}</DialogTitle>
          <DialogDescription>
            {t("Chapitre « {title} ». Déposez un fichier (PDF, Word, PowerPoint, vidéo…) ou ajoutez un lien.", { title: chapterTitle })}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1" role="tablist">
          {(
            [
              ["file", msg("Fichier")],
              ["link", msg("Lien")],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                "inline-flex cursor-pointer items-center justify-center rounded-md py-1.5 text-sm font-medium transition",
                mode === m ? "bg-white text-navy shadow-sm" : "text-muted-foreground hover:text-navy",
              )}
            >
              {t(label)}
            </button>
          ))}
        </div>
        {mode === "file" ? (
          <FileForm subjectId={subjectId} chapterId={chapterId} maxMb={maxMb} onDone={() => setOpen(false)} />
        ) : (
          <LinkForm subjectId={subjectId} chapterId={chapterId} onDone={() => setOpen(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FileForm({ subjectId, chapterId, maxMb, onDone }: { subjectId: string; chapterId: string; maxMb: number; onDone: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const t = useT();

  function pick(f: File | undefined) {
    if (!f) return;
    setError(null);
    if (f.size > maxMb * 1024 * 1024) {
      setError(t("Fichier trop lourd ({size}). Maximum : {max} Mo.", { size: formatBytes(f.size, t), max: maxMb }));
      return;
    }
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setError(t("Choisissez un fichier."));
    if (title.trim().length < 2) return setError(t("Le titre est obligatoire."));
    const data = new FormData();
    data.set("file", file);
    data.set("chapterId", chapterId);
    data.set("title", title.trim());
    data.set("description", description.trim());

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/matieres/${subjectId}/cours`);
    xhr.upload.onprogress = (ev) => ev.lengthComputable && setProgress(Math.round((ev.loaded / ev.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        toast.success(t("Cours ajouté !"));
        onDone();
        router.refresh();
      } else {
        let message = t("Le dépôt a échoué.");
        try {
          message = JSON.parse(xhr.responseText).error ?? message;
        } catch {}
        setError(message);
      }
    };
    xhr.onerror = () => {
      setProgress(null);
      setError(t("Problème de connexion pendant le dépôt."));
    };
    setProgress(0);
    xhr.send(data);
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-4" noValidate>
      {error && <FormAlert>{error}</FormAlert>}
      {!file ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files[0]);
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-dashed px-6 py-10 text-center transition",
            dragging ? "border-primary bg-secondary" : "border-input hover:border-primary hover:bg-secondary/40",
          )}
        >
          <span className="text-sm font-semibold text-navy">{t("Glissez un fichier ici ou cliquez")}</span>
          <span className="text-xs text-muted-foreground">{t("PDF, Word, PowerPoint, Excel, images, vidéos, audio, ZIP · max {max} Mo", { max: maxMb })}</span>
        </button>
      ) : (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-muted p-3">
          <span className="inline-flex h-10 w-9 items-center justify-center rounded-md bg-white font-mono text-[10px] font-semibold text-navy">
            {(file.name.split(".").pop() ?? "").slice(0, 4).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-navy">{file.name}</p>
            <p className="text-xs text-muted-foreground">{formatBytes(file.size, t)}</p>
          </div>
          {progress === null && (
            <Button type="button" variant="ghost" size="icon" onClick={() => setFile(null)} aria-label={t("Retirer le fichier")}>
              <XIcon />
            </Button>
          )}
        </div>
      )}
      <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      <FormField label={t("Titre du cours")} htmlFor="res-title" required>
        <Input id="res-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("Chapitre 3 — Les équations")} />
      </FormField>
      <FormField label={t("Description")} htmlFor="res-desc" hint={t("Facultatif.")}>
        <Textarea id="res-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("À lire avant le devoir de jeudi.")} />
      </FormField>
      {progress !== null && (
        <div className="grid grid-cols-1 gap-1.5">
          <Progress value={progress} />
          <p className="text-end text-xs text-muted-foreground tabular-nums">{progress} %</p>
        </div>
      )}
      <DialogFooter>
        <Button type="submit" disabled={progress !== null}>
          {progress !== null && <Loader2Icon className="animate-spin" />}
          {progress !== null ? t("Dépôt en cours…") : t("Déposer le cours")}
        </Button>
      </DialogFooter>
    </form>
  );
}

function LinkForm({ subjectId, chapterId, onDone }: { subjectId: string; chapterId: string; onDone: () => void }) {
  const t = useT();
  const [state, action] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await addLinkResourceAction(prev, formData);
    if (result.ok) {
      toast.success(t(result.message ?? "Lien ajouté."));
      onDone();
    }
    return result;
  }, {});
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="grid grid-cols-1 gap-4" noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <input type="hidden" name="subjectId" value={subjectId} />
      <input type="hidden" name="chapterId" value={chapterId} />
      <FormField label={t("Lien")} htmlFor="url" required error={fe.url} hint={t("Vidéo YouTube, site, document en ligne…")}>
        <Input id="url" name="url" type="url" placeholder="https://www.youtube.com/watch?v=…" defaultValue={state.values?.url} aria-invalid={!!fe.url} />
      </FormField>
      <FormField label={t("Titre")} htmlFor="link-title" required error={fe.title}>
        <Input id="link-title" name="title" placeholder={t("Vidéo : résoudre une équation")} defaultValue={state.values?.title} aria-invalid={!!fe.title} />
      </FormField>
      <FormField label={t("Description")} htmlFor="link-desc" hint={t("Facultatif.")}>
        <Textarea id="link-desc" name="description" rows={2} defaultValue={state.values?.description} />
      </FormField>
      <DialogFooter>
        <SubmitButton pendingText={t("Ajout…")}>
          {t("Ajouter le lien")}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
