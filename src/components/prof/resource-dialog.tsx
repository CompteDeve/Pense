"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUpIcon, LinkIcon, Loader2Icon, PlusIcon, UploadCloudIcon, XIcon } from "lucide-react";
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

const ACCEPT = ".pdf,.doc,.docx,.odt,.ppt,.pptx,.odp,.xls,.xlsx,.ods,.txt,.md,.csv,.png,.jpg,.jpeg,.gif,.webp,.svg,.mp4,.webm,.mov,.mp3,.wav,.m4a,.zip";

export function ResourceDialog({ subjectId, maxMb }: { subjectId: string; maxMb: number }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"file" | "link">("file");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon /> Ajouter un cours
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ajouter un cours</DialogTitle>
          <DialogDescription>Déposez un fichier (PDF, Word, PowerPoint, vidéo…) ou ajoutez un lien.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
          {(
            [
              ["file", FileUpIcon, "Fichier"],
              ["link", LinkIcon, "Lien"],
            ] as const
          ).map(([m, Icon, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn(
                "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition",
                mode === m ? "bg-white text-navy shadow-sm" : "text-muted-foreground hover:text-navy",
              )}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
        {mode === "file" ? (
          <FileForm subjectId={subjectId} maxMb={maxMb} onDone={() => setOpen(false)} />
        ) : (
          <LinkForm subjectId={subjectId} onDone={() => setOpen(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FileForm({ subjectId, maxMb, onDone }: { subjectId: string; maxMb: number; onDone: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  function pick(f: File | undefined) {
    if (!f) return;
    setError(null);
    if (f.size > maxMb * 1024 * 1024) {
      setError(`Fichier trop lourd (${formatBytes(f.size)}). Maximum : ${maxMb} Mo.`);
      return;
    }
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setError("Choisissez un fichier.");
    if (title.trim().length < 2) return setError("Le titre est obligatoire.");
    const data = new FormData();
    data.set("file", file);
    data.set("title", title.trim());
    data.set("description", description.trim());

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/matieres/${subjectId}/cours`);
    xhr.upload.onprogress = (ev) => ev.lengthComputable && setProgress(Math.round((ev.loaded / ev.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        toast.success("Cours ajouté !");
        onDone();
        router.refresh();
      } else {
        let msg = "Le dépôt a échoué.";
        try {
          msg = JSON.parse(xhr.responseText).error ?? msg;
        } catch {}
        setError(msg);
      }
    };
    xhr.onerror = () => {
      setProgress(null);
      setError("Problème de connexion pendant le dépôt.");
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
            "flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition",
            dragging ? "border-primary bg-secondary" : "border-border hover:border-primary/50 hover:bg-secondary/40",
          )}
        >
          <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
            <UploadCloudIcon className="size-6" />
          </span>
          <span className="font-semibold text-navy">Glissez un fichier ici ou cliquez</span>
          <span className="text-xs text-muted-foreground">PDF, Word, PowerPoint, Excel, images, vidéos, audio, ZIP · max {maxMb} Mo</span>
        </button>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-border bg-muted p-3">
          <span className="inline-flex size-10 items-center justify-center rounded-lg bg-white text-primary">
            <FileUpIcon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-navy">{file.name}</p>
            <p className="text-xs text-muted-foreground">{formatBytes(file.size)}</p>
          </div>
          {progress === null && (
            <Button type="button" variant="ghost" size="icon" onClick={() => setFile(null)} aria-label="Retirer le fichier">
              <XIcon />
            </Button>
          )}
        </div>
      )}
      <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      <FormField label="Titre du cours" htmlFor="res-title" required>
        <Input id="res-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Chapitre 3 — Les équations" />
      </FormField>
      <FormField label="Description" htmlFor="res-desc" hint="Facultatif.">
        <Textarea id="res-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="À lire avant le devoir de jeudi." />
      </FormField>
      {progress !== null && (
        <div className="grid grid-cols-1 gap-1.5">
          <Progress value={progress} />
          <p className="text-right text-xs text-muted-foreground tabular-nums">{progress} %</p>
        </div>
      )}
      <DialogFooter>
        <Button type="submit" disabled={progress !== null}>
          {progress !== null ? <Loader2Icon className="animate-spin" /> : <UploadCloudIcon />}
          {progress !== null ? "Dépôt en cours…" : "Déposer le cours"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function LinkForm({ subjectId, onDone }: { subjectId: string; onDone: () => void }) {
  const [state, action] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await addLinkResourceAction(prev, formData);
    if (result.ok) {
      toast.success(result.message ?? "Lien ajouté.");
      onDone();
    }
    return result;
  }, {});
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="grid grid-cols-1 gap-4" noValidate>
      {state.error && <FormAlert>{state.error}</FormAlert>}
      <input type="hidden" name="subjectId" value={subjectId} />
      <FormField label="Lien" htmlFor="url" required error={fe.url} hint="Vidéo YouTube, site, document en ligne…">
        <Input id="url" name="url" type="url" placeholder="https://www.youtube.com/watch?v=…" defaultValue={state.values?.url} aria-invalid={!!fe.url} />
      </FormField>
      <FormField label="Titre" htmlFor="link-title" required error={fe.title}>
        <Input id="link-title" name="title" placeholder="Vidéo : résoudre une équation" defaultValue={state.values?.title} aria-invalid={!!fe.title} />
      </FormField>
      <FormField label="Description" htmlFor="link-desc" hint="Facultatif.">
        <Textarea id="link-desc" name="description" rows={2} defaultValue={state.values?.description} />
      </FormField>
      <DialogFooter>
        <SubmitButton pendingText="Ajout…">
          <LinkIcon /> Ajouter le lien
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
