"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
import { createChapterAction, updateChapterAction } from "@/lib/actions/content";
import { FormAlert, FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/validation";

type ChapterValues = { id: string; title: string; description: string | null };

export function ChapterDialog({
  subjectId,
  chapter,
  trigger,
  nextNumber,
}: {
  subjectId: string;
  chapter?: ChapterValues;
  trigger?: React.ReactNode;
  nextNumber?: number;
}) {
  const editing = !!chapter;
  const [open, setOpen] = useState(false);
  const serverAction = editing ? updateChapterAction : createChapterAction;
  const [state, action] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await serverAction(prev, formData);
    if (result.ok) {
      toast.success(result.message ?? "Enregistré.");
      setOpen(false);
    }
    return result;
  }, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <Button>Nouveau chapitre</Button>}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Modifier le chapitre" : "Nouveau chapitre"}</DialogTitle>
          <DialogDescription>
            {editing ? "Changez le titre ou la description du chapitre." : "Créez un chapitre, puis ajoutez-y vos cours (PDF, Word, vidéos, liens…)."}
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="grid grid-cols-1 gap-4" noValidate>
          {state.error && <FormAlert>{state.error}</FormAlert>}
          <input type="hidden" name="subjectId" value={subjectId} />
          {editing && <input type="hidden" name="chapterId" value={chapter.id} />}
          <FormField label="Titre du chapitre" htmlFor="ch-title" required error={fe.title}>
            <Input
              id="ch-title"
              name="title"
              placeholder={nextNumber ? `Chapitre ${nextNumber} — Les équations` : "Les équations"}
              defaultValue={v.title ?? chapter?.title}
              maxLength={120}
              aria-invalid={!!fe.title}
              autoFocus
            />
          </FormField>
          <FormField label="Description" htmlFor="ch-desc" hint="Facultatif." error={fe.description}>
            <Textarea
              id="ch-desc"
              name="description"
              rows={3}
              maxLength={500}
              placeholder="Ce que les élèves vont apprendre dans ce chapitre."
              defaultValue={v.description ?? chapter?.description ?? ""}
            />
          </FormField>
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <SubmitButton pendingText="Enregistrement…">{editing ? "Enregistrer" : "Créer le chapitre"}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
