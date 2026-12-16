"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LightbulbIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { requestHintAction, submitAssignmentAction } from "@/lib/actions/learn";
import { FilePicker } from "@/components/file-picker";
import { FormAlert } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/validation";
import { useT } from "@/lib/i18n/client";
import { ExerciseFile, type FileInfo } from "./exercise-file";

export type WorkExercise = { id: string; position: number; statement: string; file: FileInfo | null; hints: string[] };

/** Un exercice : énoncé, réponse de l'élève et indices de l'IA (jamais la réponse). */
function ExerciseCard({
  exercise,
  maxHints,
  answer,
  onAnswer,
  invalid,
}: {
  exercise: WorkExercise;
  maxHints: number;
  answer: string;
  onAnswer: (v: string) => void;
  invalid: boolean;
}) {
  const t = useT();
  const [hints, setHints] = useState(exercise.hints);
  const [pending, startTransition] = useTransition();
  const left = maxHints - hints.length;

  function askHint() {
    startTransition(async () => {
      const result = await requestHintAction(exercise.id, answer);
      if (result.ok) setHints((h) => [...h, result.hint]);
      else toast.error(result.error);
    });
  }

  return (
    <li className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-white p-4 sm:p-5" data-testid="exercise">
      <div className="flex gap-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-primary tabular-nums">{exercise.position}</span>
        <div className="min-w-0 flex-1 pt-0.5">
          {exercise.statement && <p className="whitespace-pre-line text-foreground">{exercise.statement}</p>}
          {exercise.file && <ExerciseFile file={exercise.file} />}
        </div>
      </div>

      <Textarea
        name={`answer_${exercise.id}`}
        value={answer}
        onChange={(e) => onAnswer(e.target.value)}
        placeholder={t("Votre réponse…")}
        rows={3}
        aria-label={t("Réponse à l'exercice {n}", { n: exercise.position })}
        aria-invalid={invalid}
      />

      {hints.length > 0 && (
        <ol className="grid grid-cols-1 gap-2" data-testid="hints">
          {hints.map((h, i) => (
            <li key={i} className="flex gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
              <LightbulbIcon className="mt-0.5 size-4 shrink-0" />
              <span>
                <span className="font-semibold">{t("Indice {n}", { n: i + 1 })} :</span> {h}
              </span>
            </li>
          ))}
        </ol>
      )}

      {maxHints > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" size="sm" onClick={askHint} disabled={pending || left <= 0} data-testid="hint-button">
            {pending ? <Loader2Icon className="animate-spin" /> : <LightbulbIcon />}
            {pending ? t("L'IA réfléchit…") : t("Demander un indice")}
          </Button>
          <span className="text-xs text-muted-foreground">
            {left > 0 ? t("{used}/{max} indices utilisés", { used: hints.length, max: maxHints }) : t("Tous les indices sont utilisés.")}
          </span>
        </div>
      )}
    </li>
  );
}

export function AssignmentWork({
  assignmentId,
  maxHints,
  exercises,
  overdue,
}: {
  assignmentId: string;
  maxHints: number;
  exercises: WorkExercise[];
  overdue: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [workFile, setWorkFile] = useState<File | null>(null);
  const [state, action] = useActionState<FormState, FormData>(async (prev, formData) => {
    formData.delete("workFile");
    if (workFile) formData.append("workFile", workFile);
    return submitAssignmentAction(prev, formData);
  }, {});

  useEffect(() => {
    if (state.ok) {
      toast.success(t(state.message ?? "Devoir rendu."));
      router.refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- un seul message par résultat
  }, [state]);

  const missing = !workFile && state.error ? new Set(exercises.filter((e) => !answers[e.id]?.trim()).map((e) => e.id)) : new Set<string>();

  return (
    <form action={action} className="grid grid-cols-1 gap-5" noValidate>
      <input type="hidden" name="assignmentId" value={assignmentId} />
      {exercises.length > 0 && (
        <ol className="grid grid-cols-1 gap-4">
          {exercises.map((e) => (
            <ExerciseCard
              key={e.id}
              exercise={e}
              maxHints={maxHints}
              answer={answers[e.id] ?? ""}
              onAnswer={(v) => setAnswers((a) => ({ ...a, [e.id]: v }))}
              invalid={missing.has(e.id)}
            />
          ))}
        </ol>
      )}

      <div className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-white p-4 sm:p-5">
        <div>
          <p className="font-semibold text-navy">{t("Votre travail")}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {exercises.length
              ? t("Facultatif : ajoutez une photo ou un PDF de votre travail sur papier.")
              : t("Ajoutez une photo ou un PDF de votre travail pour rendre ce devoir.")}
          </p>
        </div>
        <FilePicker file={workFile} onChange={setWorkFile} label={t("Ajouter un fichier")} />
        {state.fieldErrors?.workFile && <p className="text-xs font-medium text-destructive">{t(state.fieldErrors.workFile)}</p>}
        {state.error && <FormAlert>{state.error}</FormAlert>}
        {overdue && <FormAlert tone="info">{t("La date limite est passée : votre devoir sera marqué « Rendu en retard ».")}</FormAlert>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs text-muted-foreground">{t("Une fois rendu, vous ne pourrez plus changer vos réponses.")}</p>
          <SubmitButton pendingText={t("Envoi…")} data-testid="submit-assignment">
            {t("Rendre le devoir")}
          </SubmitButton>
        </div>
      </div>
    </form>
  );
}
