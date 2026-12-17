"use client";

import { useActionState, useState } from "react";
import { LockIcon, Trash2Icon } from "lucide-react";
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
import { FilePicker } from "@/components/file-picker";
import { cn } from "@/lib/utils";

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
  // Date limite : l'option « refuser après la date limite » n'a de sens qu'avec une date
  const [due, setDue] = useState("");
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
      setDue("");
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
              <Input id="a-due" name="dueAt" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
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
          <label
            className={cn(
              "flex items-start gap-3 rounded-lg border border-border px-3.5 py-3 text-sm transition",
              due ? "cursor-pointer hover:bg-muted/50" : "cursor-not-allowed opacity-60",
            )}
          >
            <input type="checkbox" name="lockAfterDue" disabled={!due} className="mt-0.5 size-4 shrink-0 accent-primary" data-testid="lock-after-due" />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 font-medium text-navy">
                <LockIcon className="size-3.5 shrink-0" />
                {t("Refuser les rendus après la date limite")}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {due ? t("Après la date limite, l'élève ne peut plus rendre ce devoir : il reste « Manquant ».") : t("Choisissez d'abord une date limite.")}
              </span>
            </span>
          </label>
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
