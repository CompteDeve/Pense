"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { createDraftAction } from "@/lib/actions/assistant";
import { Composer, SubjectPill } from "./composer";
import { SUGGESTIONS } from "./suggestions";
import { useT } from "@/lib/i18n/client";

type SubjectOption = { id: string; name: string; level: string; color: string };

function Pending() {
  const { pending } = useFormStatus();
  const t = useT();
  return pending ? <p className="mt-3 text-center text-sm text-muted-foreground">{t("Ouverture de la discussion…")}</p> : null;
}

export function NewChat({ subjects, enabled }: { subjects: SubjectOption[]; enabled: boolean }) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const t = useT();

  function use(prompt: string) {
    const el = inputRef.current;
    if (!el) return;
    el.value = prompt;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.focus();
    const token = t("[thème]");
    const at = prompt.indexOf(token);
    if (at >= 0) el.setSelectionRange(at, at + token.length);
  }

  return (
    <div className="flex h-full overflow-y-auto">
      <div className="m-auto w-full max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-center text-2xl font-semibold tracking-tight text-navy sm:text-[28px]">{t("Par où commencer ?")}</h1>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          {t("Préparez un cours avec l'IA, de A à Z. Publiez ensuite le résultat sur Pensa en PDF ou en devoir.")}
        </p>

        {!enabled && (
          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {t("L'assistant IA n'est pas encore activé. Ajoutez votre clé")}{" "}
            <code className="rounded bg-amber-100 px-1 font-mono text-xs" dir="ltr">ANTHROPIC_API_KEY</code> {t("dans le fichier")}{" "}
            <code className="rounded bg-amber-100 px-1 font-mono text-xs" dir="ltr">.env</code>{t(", puis redémarrez Pensa.")}
          </div>
        )}

        <form
          ref={formRef}
          action={createDraftAction}
          className="mt-8"
          onSubmit={(e) => {
            if (!inputRef.current?.value.trim()) e.preventDefault();
          }}
        >
          <Composer
            inputRef={inputRef}
            name="prompt"
            autoFocus
            placeholder={t("Demander à l'assistant de cours")}
            onEnter={() => formRef.current?.requestSubmit()}
            left={<SubjectPill subjects={subjects} name="subjectId" value={subjectId} onChange={setSubjectId} />}
          />
          <Pending />
        </form>

        <ul className="mx-auto mt-6 grid max-w-2xl grid-cols-1 gap-1">
          {SUGGESTIONS.map((s, i) => (
            <li key={s.label}>
              <button
                type="button"
                onClick={() => use(t(s.prompt))}
                className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-start text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-navy"
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: ["#0F1B3D", "#2563EB", "#0EA5E9", "#60A5FA"][i % 4] }}
                  aria-hidden
                />
                <span>
                  <span className="font-medium text-navy">{t(s.label)}</span> — {t(s.hint)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
