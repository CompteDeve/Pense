"use client";

import { useRef } from "react";
import { createDraftAction } from "@/lib/actions/assistant";
import { SubmitButton } from "@/components/submit-button";
import { NativeSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SUGGESTIONS } from "./suggestions";

type SubjectOption = { id: string; name: string; level: string };

export function NewDraftForm({ subjects }: { subjects: SubjectOption[] }) {
  const promptRef = useRef<HTMLTextAreaElement>(null);

  const use = (text: string) => {
    const el = promptRef.current;
    if (!el) return;
    el.value = text;
    el.focus();
    const at = text.indexOf("[thème]");
    if (at >= 0) el.setSelectionRange(at, at + "[thème]".length);
  };

  return (
    <form action={createDraftAction} className="rounded-xl border border-border bg-white p-5 sm:p-6">
      <h2 className="font-semibold text-navy">Nouvelle préparation</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Écrivez ce que vous voulez préparer. Vous pourrez ensuite poser des questions et demander des changements.
      </p>

      <div className="mt-5 grid grid-cols-1 gap-4">
        <div className="grid grid-cols-1 gap-1.5">
          <label htmlFor="d-subject" className="text-sm font-medium">
            Matière
          </label>
          <NativeSelect id="d-subject" name="subjectId" defaultValue={subjects[0]?.id ?? ""}>
            <option value="">Sans matière pour l&apos;instant</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {s.level}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          <label htmlFor="d-prompt" className="text-sm font-medium">
            Votre demande
          </label>
          <Textarea
            id="d-prompt"
            ref={promptRef}
            name="prompt"
            rows={4}
            required
            maxLength={4000}
            placeholder="Ex. : Prépare un cours sur les fractions pour des élèves de 6e, avec des exemples de la vie de tous les jours."
          />
        </div>

        <div>
          <p className="text-xs font-medium text-muted-foreground">Idées pour commencer</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => use(s.prompt)}
                className="cursor-pointer rounded-full border border-border bg-white px-3 py-1.5 text-xs font-medium text-navy transition-colors hover:border-primary hover:bg-secondary"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <SubmitButton pendingText="Ouverture…">Commencer</SubmitButton>
        </div>
      </div>
    </form>
  );
}
