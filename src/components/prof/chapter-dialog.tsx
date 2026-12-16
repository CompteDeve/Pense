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
import { useT } from "@/lib/i18n/client";
import { chapterName } from "@/lib/chapter-label";

type ChapterValues = { id: string; title: string; description: string | null };

export function ChapterDialog({
  subjectId,
  chapter,
  trigger,
  nextNumber,
  number,
}: {
  subjectId: string;
  chapter?: ChapterValues;
  trigger?: React.ReactNode;
  nextNumber?: number;
  /** Numéro du chapitre modifié (Chapitre 1, 2…). */
  number?: number;
}) {
  const editing = !!chapter;
  const t = useT();
  const [open, setOpen] = useState(false);
  const serverAction = editing ? updateChapterAction : createChapterAction;
  const [state, action] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await serverAction(prev, formData);
    if (result.ok) {
      toast.success(t(result.message ?? "Enregistré."));
      setOpen(false);
    }
    return result;
  }, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <Button>{t("Nouveau chapitre")}</Button>}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? t("Modifier le chapitre") : t("Nouveau chapitre")}</DialogTitle>
          <DialogDescription>
            {editing ? t("Changez le titre ou la description du chapitre.") : t("Créez un chapitre, puis ajoutez-y vos cours (PDF, Word, vidéos, liens…).")}
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="grid grid-cols-1 gap-4" noValidate>
          {state.error && <FormAlert>{state.error}</FormAlert>}
          <input type="hidden" name="subjectId" value={subjectId} />
          {editing && <input type="hidden" name="chapterId" value={chapter.id} />}
          <FormField
            label={t("Nom du chapitre")}
            htmlFor="ch-title"
            required
            error={fe.title}
            hint={(editing ? number : nextNumber) ? t("Pensa numérote les chapitres tout seul : ce sera le Chapitre {n}.", { n: (editing ? number : nextNumber)! }) : undefined}
          >
            <Input
              id="ch-title"
              name="title"
              placeholder={t("Les équations")}
              defaultValue={v.title ?? (chapter ? (chapterName(chapter.title) ?? chapter.title) : undefined)}
              maxLength={120}
              aria-invalid={!!fe.title}
              autoFocus
            />
          </FormField>
          <FormField label={t("Description")} htmlFor="ch-desc" hint={t("Facultatif.")} error={fe.description}>
            <Textarea
              id="ch-desc"
              name="description"
              rows={3}
              maxLength={500}
              placeholder={t("Ce que les élèves vont apprendre dans ce chapitre.")}
              defaultValue={v.description ?? chapter?.description ?? ""}
            />
          </FormField>
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t("Annuler")}
            </Button>
            <SubmitButton pendingText={t("Enregistrement…")}>{editing ? t("Enregistrer") : t("Créer le chapitre")}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
