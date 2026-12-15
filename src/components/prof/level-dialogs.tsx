"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
import { createClassAction, createLevelAction } from "@/lib/actions/levels";
import { FormAlert, FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { LEVEL_KINDS, LEVELS, OTHER_GRADE, type LevelKind } from "@/lib/levels";
import type { FormState } from "@/lib/validation";
import { useT } from "@/lib/i18n/client";

export function LevelDialog({ existing, trigger }: { existing: LevelKind[]; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const available = LEVEL_KINDS.filter((k) => !existing.includes(k));
  const t = useT();
  const [state, action] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await createLevelAction(prev, formData);
    if (result.ok) {
      toast.success(t(result.message ?? "Niveau créé."));
      setOpen(false);
    }
    return result;
  }, {});
  const fe = state.fieldErrors ?? {};

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <Button disabled={available.length === 0}>{t("Nouveau niveau")}</Button>}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Nouveau niveau")}</DialogTitle>
          <DialogDescription>{t("Choisissez le niveau où vous enseignez. Vous ajouterez ensuite ses classes.")}</DialogDescription>
        </DialogHeader>
        <form action={action} className="grid grid-cols-1 gap-4" noValidate>
          {state.error && <FormAlert>{state.error}</FormAlert>}
          <FormField label={t("Niveau")} htmlFor="lv-kind" required error={fe.kind}>
            <NativeSelect id="lv-kind" name="kind" defaultValue={available[0] ?? ""} aria-invalid={!!fe.kind}>
              {available.map((k) => (
                <option key={k} value={k}>
                  {t(LEVELS[k].label)}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t("Annuler")}
            </Button>
            <SubmitButton pendingText={t("Création…")}>{t("Créer le niveau")}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ClassDialog({ levelId, kind, trigger }: { levelId: string; kind: LevelKind; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const grades = LEVELS[kind].grades;
  const [grade, setGrade] = useState(grades[0]);
  const t = useT();
  const [state, action] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await createClassAction(prev, formData);
    if (result.ok) {
      toast.success(t(result.message ?? "Classe créée."));
      setOpen(false);
    }
    return result;
  }, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <Button size="sm">{t("Nouvelle classe")}</Button>}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Nouvelle classe")}</DialogTitle>
          <DialogDescription>
            {t(LEVELS[kind].label)}. {t("Choisissez la classe, et ajoutez un groupe si vous avez plusieurs classes du même niveau.")}
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="grid grid-cols-1 gap-4" noValidate>
          {state.error && <FormAlert>{state.error}</FormAlert>}
          <input type="hidden" name="levelId" value={levelId} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1.6fr_1fr]">
            <FormField label={t("Classe")} htmlFor="cl-grade" required error={fe.grade}>
              <NativeSelect id="cl-grade" name="grade" value={grade} onChange={(e) => setGrade(e.target.value)} aria-invalid={!!fe.grade}>
                {grades.map((g) => (
                  <option key={g} value={g}>
                    {t(g)}
                  </option>
                ))}
                <option value={OTHER_GRADE}>{t("Autre (écrire le nom)…")}</option>
              </NativeSelect>
            </FormField>
            <FormField label={t("Groupe")} htmlFor="cl-section" hint={t("Facultatif. Ex. : A, B, 2…")} error={fe.section}>
              <Input id="cl-section" name="section" maxLength={20} placeholder="B" defaultValue={v.section} />
            </FormField>
          </div>
          {grade === OTHER_GRADE && (
            <FormField label={t("Nom de la classe")} htmlFor="cl-custom" required error={fe.customName}>
              <Input id="cl-custom" name="customName" maxLength={60} placeholder={t("Ex. : 4ème année collège")} defaultValue={v.customName} aria-invalid={!!fe.customName} autoFocus />
            </FormField>
          )}
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t("Annuler")}
            </Button>
            <SubmitButton pendingText={t("Création…")}>{t("Créer la classe")}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
