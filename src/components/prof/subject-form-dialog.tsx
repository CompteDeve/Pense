"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { toast } from "sonner";
import { createSubjectAction, updateSubjectAction } from "@/lib/actions/subjects";
import { FormAlert, FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SUBJECT_COLORS, type FormState } from "@/lib/validation";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";

type SubjectValues = { id: string; name: string; level: string; classId: string | null; description: string | null; color: string };
export type ClassOptionGroup = { label: string; options: { id: string; label: string }[] };

export function SubjectFormDialog({
  subject,
  trigger,
  classOptions,
  fixedClass,
}: {
  subject?: SubjectValues;
  /** Classe imposée (page filtrée sur une classe) : affichée sans pouvoir la changer. */
  fixedClass?: { id: string; label: string };
  trigger?: React.ReactNode;
  /** Classes créées par le professeur, groupées par niveau. */
  classOptions: ClassOptionGroup[];
}) {
  const editing = !!subject;
  const t = useT();
  const [open, setOpen] = useState(false);
  const serverAction = editing ? updateSubjectAction : createSubjectAction;
  const [state, action] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await serverAction(prev, formData);
    if (result.ok) {
      toast.success(t(result.message ?? "Enregistré."));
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
          <Button>{t("Nouvelle matière")}</Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? t("Modifier la matière") : t("Nouvelle matière")}</DialogTitle>
          <DialogDescription>
            {editing
              ? t("Le code de la matière ne change jamais : vos élèves gardent le même code.")
              : t("Un code unique sera créé automatiquement. Vos élèves l'utiliseront pour rejoindre la matière.")}
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="grid grid-cols-1 gap-4" noValidate>
          {state.error && <FormAlert>{state.error}</FormAlert>}
          {classOptions.length === 0 && (
            <FormAlert tone="info">
              {t("Créez d'abord un niveau et une classe dans")}{" "}
              <Link href="/prof/niveaux" className="font-semibold underline underline-offset-2" onClick={() => setOpen(false)}>
                {t("Niveaux et classes")}
              </Link>
              {t(". La matière sera rattachée à une classe.")}
            </FormAlert>
          )}
          {editing && <input type="hidden" name="subjectId" value={subject.id} />}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1.4fr_1fr]">
            <FormField label={t("Nom de la matière")} htmlFor="name" required error={fe.name}>
              <Input id="name" name="name" placeholder={t("Mathématiques")} defaultValue={v.name ?? subject?.name} aria-invalid={!!fe.name} autoFocus />
            </FormField>
            <FormField label={t("Classe")} htmlFor="classId" required error={fe.classId}>
              {fixedClass ? (
                <>
                  <input type="hidden" name="classId" value={fixedClass.id} />
                  <Input id="classId" value={fixedClass.label} readOnly aria-readonly className="cursor-not-allowed bg-muted text-muted-foreground" />
                </>
              ) : (
                <NativeSelect id="classId" name="classId" defaultValue={v.classId ?? subject?.classId ?? ""} aria-invalid={!!fe.classId}>
                  <option value="">{editing && !subject.classId ? t("Garder « {level} »", { level: subject.level }) : t("Choisir une classe")}</option>
                  {classOptions.map((g) => (
                    <optgroup key={g.label} label={g.label}>
                      {g.options.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </NativeSelect>
              )}
            </FormField>
          </div>
          <FormField label={t("Description")} htmlFor="description" error={fe.description} hint={t("Facultatif. Ex. : programme, objectifs, horaires…")}>
            <Textarea id="description" name="description" rows={3} placeholder={t("Équations, fonctions et géométrie pour la 3e B.")} defaultValue={v.description ?? subject?.description ?? ""} />
          </FormField>
          <fieldset className="grid grid-cols-1 gap-2">
            <legend className="mb-2 text-sm font-medium">{t("Couleur")}</legend>
            <input type="hidden" name="color" value={color} />
            <div className="flex flex-wrap gap-2.5">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={cn(
                    "inline-flex size-8 cursor-pointer items-center justify-center rounded-full ring-offset-2 transition",
                    color === c ? "ring-2 ring-navy" : "hover:ring-2 hover:ring-border",
                  )}
                  style={{ background: c }}
                  aria-label={t("Couleur {c}", { c })}
                  aria-pressed={color === c}
                />
              ))}
            </div>
          </fieldset>
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t("Annuler")}
            </Button>
            <SubmitButton pendingText={editing ? t("Enregistrement…") : t("Création…")}>
              {editing ? t("Enregistrer") : t("Créer la matière")}
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
