"use client";

import { useActionState, useState } from "react";
import { CheckIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { createSubjectAction, updateSubjectAction } from "@/lib/actions/subjects";
import { FormAlert, FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SUBJECT_COLORS, type FormState } from "@/lib/validation";
import { cn } from "@/lib/utils";

type SubjectValues = { id: string; name: string; level: string; description: string | null; color: string };

export function SubjectFormDialog({
  subject,
  trigger,
}: {
  subject?: SubjectValues;
  trigger?: React.ReactNode;
}) {
  const editing = !!subject;
  const [open, setOpen] = useState(false);
  const serverAction = editing ? updateSubjectAction : createSubjectAction;
  const [state, action] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await serverAction(prev, formData);
    if (result.ok) {
      toast.success(result.message ?? "Enregistré.");
      setOpen(false);
    }
    return result;
  }, {});
  const [color, setColor] = useState(subject?.color ?? SUBJECT_COLORS[0]);
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <PlusIcon /> Nouvelle matière
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Modifier la matière" : "Nouvelle matière"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Le code de la matière ne change jamais : vos élèves gardent le même code."
              : "Un code unique sera créé automatiquement. Vos élèves l'utiliseront pour rejoindre la matière."}
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="grid grid-cols-1 gap-4" noValidate>
          {state.error && <FormAlert>{state.error}</FormAlert>}
          {editing && <input type="hidden" name="subjectId" value={subject.id} />}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1.4fr_1fr]">
            <FormField label="Nom de la matière" htmlFor="name" required error={fe.name}>
              <Input id="name" name="name" placeholder="Mathématiques" defaultValue={v.name ?? subject?.name} aria-invalid={!!fe.name} autoFocus />
            </FormField>
            <FormField label="Classe / niveau" htmlFor="level" required error={fe.level}>
              <Input id="level" name="level" placeholder="3e B" defaultValue={v.level ?? subject?.level} aria-invalid={!!fe.level} />
            </FormField>
          </div>
          <FormField label="Description" htmlFor="description" error={fe.description} hint="Facultatif. Ex. : programme, objectifs, horaires…">
            <Textarea id="description" name="description" rows={3} placeholder="Équations, fonctions et géométrie pour la 3e B." defaultValue={v.description ?? subject?.description ?? ""} />
          </FormField>
          <fieldset className="grid grid-cols-1 gap-2">
            <legend className="mb-2 text-sm font-medium">Couleur</legend>
            <input type="hidden" name="color" value={color} />
            <div className="flex flex-wrap gap-2.5">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={cn(
                    "inline-flex size-9 cursor-pointer items-center justify-center rounded-full ring-offset-2 transition",
                    color === c ? "ring-2 ring-navy" : "hover:scale-105",
                  )}
                  style={{ background: c }}
                  aria-label={`Couleur ${c}`}
                >
                  {color === c && <CheckIcon className="size-4 text-white" />}
                </button>
              ))}
            </div>
          </fieldset>
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <SubmitButton pendingText={editing ? "Enregistrement…" : "Création…"}>
              {editing ? "Enregistrer" : "Créer la matière"}
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
