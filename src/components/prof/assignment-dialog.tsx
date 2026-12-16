"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { FileTextIcon, PaperclipIcon, Trash2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { createAssignmentAction } from "@/lib/actions/content";
import { FormAlert, FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/validation";
import { useT } from "@/lib/i18n/client";
import { Rich } from "@/components/rich-text";
import { ASSIGNMENT_FILE_ACCEPT, MAX_ASSIGNMENT_FILE_MB, isAcceptedAssignmentFile, isImageFile } from "@/lib/assignment-files";
import { formatBytes } from "@/lib/utils";

let nextKey = 1;

type Row = { key: number; statement: string; expectedAnswer: string; file: File | null };
export type AssignmentInitial = {
  title: string;
  instructions: string;
  exercises: { statement: string; expectedAnswer: string }[];
};

const emptyRow = (): Row => ({ key: nextKey++, statement: "", expectedAnswer: "", file: null });
const rowsFrom = (initial?: AssignmentInitial): Row[] =>
  initial?.exercises.length ? initial.exercises.map((e) => ({ key: nextKey++, ...e, file: null })) : [emptyRow()];

/** Choisir un PDF ou une image ; montre le fichier choisi avec un bouton pour le retirer. */
function FilePicker({ file, onChange, label }: { file: File | null; onChange: (f: File | null) => void; label: string }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const preview = useMemo(() => (file && isImageFile(file.type || file.name) ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function pick(f: File | undefined) {
    if (input.current) input.current.value = "";
    if (!f) return;
    if (!isAcceptedAssignmentFile(f.name)) return setError(t("Seuls les PDF et les images (PNG, JPG, WEBP, GIF) sont acceptés."));
    if (f.size > MAX_ASSIGNMENT_FILE_MB * 1024 * 1024) return setError(t("Fichier trop lourd : 10 Mo maximum par fichier."));
    setError(null);
    onChange(f);
  }

  return (
    <div className="grid grid-cols-1 gap-1.5">
      <input ref={input} type="file" accept={ASSIGNMENT_FILE_ACCEPT} className="hidden" onChange={(e) => pick(e.target.files?.[0])} data-testid="file-input" />
      {file ? (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 p-2">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:)
            <img src={preview} alt="" className="size-12 shrink-0 rounded-md border border-border object-cover" />
          ) : (
            <span className="grid size-12 shrink-0 place-items-center rounded-md bg-red-50 text-red-600">
              <FileTextIcon className="size-5" />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-navy">{file.name}</span>
            <span className="block text-xs text-muted-foreground">{formatBytes(file.size, t)}</span>
          </span>
          <Button type="button" variant="ghost" size="icon" className="size-8 text-muted-foreground" onClick={() => onChange(null)} aria-label={t("Retirer le fichier")}>
            <XIcon />
          </Button>
        </div>
      ) : (
        <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => input.current?.click()}>
          <PaperclipIcon />
          {label}
        </Button>
      )}
      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}

type Props = {
  subjectId: string;
  /** Valeurs déjà remplies (par exemple préparées avec l'assistant IA). */
  initial?: AssignmentInitial;
  /** Contrôle externe de l'ouverture (sans bouton). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onPublished?: () => void;
};

export function AssignmentDialog({ subjectId, initial, open: openProp, onOpenChange, onPublished }: Props) {
  const [openState, setOpenState] = useState(false);
  const t = useT();
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : openState;
  const setOpen = (v: boolean) => (controlled ? onOpenChange?.(v) : setOpenState(v));
  const [rows, setRows] = useState<Row[]>(() => rowsFrom(initial));
  const [assignmentFile, setAssignmentFile] = useState<File | null>(null);
  const updateRow = (key: number, patch: Partial<Row>) => setRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const [state, action] = useActionState<FormState, FormData>(async (prev, formData) => {
    // Les fichiers sont gardés dans l'état : on les ajoute ici, dans l'ordre des exercices
    formData.delete("exerciseFile");
    for (const row of rows) formData.append("exerciseFile", row.file ?? new File([], ""));
    formData.delete("assignmentFile");
    if (assignmentFile) formData.append("assignmentFile", assignmentFile);
    const result = await createAssignmentAction(prev, formData);
    if (result.ok) {
      toast.success(t(result.message ?? "Devoir publié."));
      setOpen(false);
      setRows([emptyRow()]);
      setAssignmentFile(null);
      onPublished?.();
    }
    return result;
  }, {});
  const fe = state.fieldErrors ?? {};

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!controlled && (
        <DialogTrigger asChild>
          <Button>{t("Nouveau devoir")}</Button>
        </DialogTrigger>
      )}
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("Nouveau devoir")}</DialogTitle>
          <DialogDescription>{t("Vos élèves feront les exercices avec l'aide des indices de l'IA.")}</DialogDescription>
        </DialogHeader>
        <form action={action} className="grid grid-cols-1 gap-4" noValidate>
          {state.error && <FormAlert>{state.error}</FormAlert>}
          <input type="hidden" name="subjectId" value={subjectId} />
          <FormField label={t("Titre du devoir")} htmlFor="a-title" required error={fe.title}>
            <Input id="a-title" name="title" placeholder={t("Équations du premier degré")} defaultValue={state.values?.title ?? initial?.title} aria-invalid={!!fe.title} />
          </FormField>
          <FormField label={t("Consignes")} htmlFor="a-instr" hint={t("Facultatif.")}>
            <Textarea id="a-instr" name="instructions" rows={2} placeholder={t("Faites les exercices dans l'ordre. Prenez votre temps !")} defaultValue={state.values?.instructions ?? initial?.instructions} />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label={t("À rendre pour le")} htmlFor="a-due" error={fe.dueAt} hint={t("Facultatif.")}>
              <Input id="a-due" name="dueAt" type="datetime-local" />
            </FormField>
            <FormField label={t("Indices maximum par exercice")} htmlFor="a-hints" error={fe.maxHints}>
              <NativeSelect id="a-hints" name="maxHints" defaultValue="3">
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {t(n > 1 ? "{n} indices" : "{n} indice", { n })}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </div>
          <FormField label={t("Fichier du devoir")} htmlFor="a-file" hint={t("Facultatif. Le devoir complet en PDF ou en photo (10 Mo max).")}>
            <FilePicker file={assignmentFile} onChange={setAssignmentFile} label={t("Ajouter un PDF ou une image")} />
          </FormField>
          {fe.files && <FormAlert>{fe.files}</FormAlert>}
          <div className="rounded-lg border-s-2 border-primary bg-secondary/60 px-4 py-3 text-sm">
            <p>
              <span className="font-semibold text-navy">{t("Règle fixe :")}</span>{" "}
              <Rich
                strongClassName="font-bold"
                text={t("l'IA ne donne <b>jamais</b> la réponse. Elle donne seulement des indices, et l'élève ne peut pas changer cette règle.")}
              />
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">
                {t("Exercices")} <span className="text-primary">*</span>
              </p>
              <span className="text-xs text-muted-foreground">{t("{n} exercice(s)", { n: rows.length })}</span>
            </div>
            <p className="-mt-1 text-xs text-muted-foreground">{t("Pour chaque exercice : écrivez l'énoncé, ajoutez une photo ou un PDF, ou les deux.")}</p>
            {fe.exercises && <p className="text-xs font-medium text-destructive">{t(fe.exercises)}</p>}
            {rows.map(({ key, statement, expectedAnswer, file }, i) => (
              <div key={key} className="grid grid-cols-1 gap-2 rounded-lg border border-border p-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex size-6 items-center justify-center rounded-md bg-muted font-mono text-xs font-semibold text-navy">{i + 1}</span>
                  {rows.length > 1 && (
                    <Button type="button" variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-destructive" onClick={() => setRows((r) => r.filter((row) => row.key !== key))} aria-label={t("Supprimer l'exercice")}>
                      <Trash2Icon />
                    </Button>
                  )}
                </div>
                <Textarea name="statement" rows={2} value={statement} onChange={(e) => updateRow(key, { statement: e.target.value })} placeholder={t("Énoncé : Trouve x dans 2x + 5 = 13")} className="min-h-16" />
                <FilePicker file={file} onChange={(f) => updateRow(key, { file: f })} label={t("Photo ou PDF de l'exercice")} />
                <Input name="expectedAnswer" value={expectedAnswer} onChange={(e) => updateRow(key, { expectedAnswer: e.target.value })} placeholder={t("Réponse attendue (visible seulement par vous et l'IA) : x = 4")} />
              </div>
            ))}
            <Button type="button" variant="outline" onClick={() => setRows((r) => [...r, emptyRow()])} disabled={rows.length >= 30}>
              {t("Ajouter un exercice")}
            </Button>
          </div>

          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t("Annuler")}
            </Button>
            <SubmitButton pendingText={t("Publication…")}>{t("Publier le devoir")}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
