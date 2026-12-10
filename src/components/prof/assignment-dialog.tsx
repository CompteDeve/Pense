"use client";

import { useActionState, useState } from "react";
import { LockIcon, PlusIcon, Trash2Icon } from "lucide-react";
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

let nextKey = 1;

export function AssignmentDialog({ subjectId }: { subjectId: string }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<number[]>([0]);
  const [state, action] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await createAssignmentAction(prev, formData);
    if (result.ok) {
      toast.success(result.message ?? "Devoir publié.");
      setOpen(false);
      setRows([nextKey++]);
    }
    return result;
  }, {});
  const fe = state.fieldErrors ?? {};

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon /> Nouveau devoir
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nouveau devoir</DialogTitle>
          <DialogDescription>Vos élèves feront les exercices avec l&apos;aide des indices de l&apos;IA.</DialogDescription>
        </DialogHeader>
        <form action={action} className="grid grid-cols-1 gap-4" noValidate>
          {state.error && <FormAlert>{state.error}</FormAlert>}
          <input type="hidden" name="subjectId" value={subjectId} />
          <FormField label="Titre du devoir" htmlFor="a-title" required error={fe.title}>
            <Input id="a-title" name="title" placeholder="Équations du premier degré" defaultValue={state.values?.title} aria-invalid={!!fe.title} />
          </FormField>
          <FormField label="Consignes" htmlFor="a-instr" hint="Facultatif.">
            <Textarea id="a-instr" name="instructions" rows={2} placeholder="Faites les exercices dans l'ordre. Prenez votre temps !" defaultValue={state.values?.instructions} />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="À rendre pour le" htmlFor="a-due" error={fe.dueAt} hint="Facultatif.">
              <Input id="a-due" name="dueAt" type="datetime-local" />
            </FormField>
            <FormField label="Indices maximum par exercice" htmlFor="a-hints" error={fe.maxHints}>
              <NativeSelect id="a-hints" name="maxHints" defaultValue="3">
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} indice{n > 1 ? "s" : ""}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-secondary/60 px-4 py-3 text-sm">
            <LockIcon className="mt-0.5 size-4 shrink-0 text-primary" />
            <p>
              <span className="font-semibold text-navy">Règle fixe :</span> l&apos;IA ne donne <strong>jamais</strong> la réponse.
              Elle donne seulement des indices, et l&apos;élève ne peut pas changer cette règle.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">
                Exercices <span className="text-primary">*</span>
              </p>
              <span className="text-xs text-muted-foreground">{rows.length} exercice(s)</span>
            </div>
            {fe.exercises && <p className="text-xs font-medium text-destructive">{fe.exercises}</p>}
            {rows.map((key, i) => (
              <div key={key} className="grid grid-cols-1 gap-2 rounded-xl border border-border p-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex size-6 items-center justify-center rounded-md bg-navy text-xs font-bold text-white">{i + 1}</span>
                  {rows.length > 1 && (
                    <Button type="button" variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-destructive" onClick={() => setRows((r) => r.filter((k) => k !== key))} aria-label="Supprimer l'exercice">
                      <Trash2Icon />
                    </Button>
                  )}
                </div>
                <Textarea name="statement" rows={2} placeholder="Énoncé : Trouve x dans 2x + 5 = 13" className="min-h-16" />
                <Input name="expectedAnswer" placeholder="Réponse attendue (visible seulement par vous et l'IA) : x = 4" />
              </div>
            ))}
            <Button type="button" variant="outline" onClick={() => setRows((r) => [...r, nextKey++])} disabled={rows.length >= 30}>
              <PlusIcon /> Ajouter un exercice
            </Button>
          </div>

          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <SubmitButton pendingText="Publication…">Publier le devoir</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
