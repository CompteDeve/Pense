"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { joinSubjectAction } from "@/lib/actions/student";
import { FormAlert } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/validation";
import { useT } from "@/lib/i18n/client";

export function JoinForm({ onJoined }: { onJoined?: () => void }) {
  const [state, action] = useActionState<FormState, FormData>(joinSubjectAction, {});
  const t = useT();
  useEffect(() => {
    if (state.ok) {
      toast.success(t(state.message ?? ""));
      onJoined?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toast once per result, not when the language changes
  }, [state]);
  return (
    <form action={action} className="grid grid-cols-1 gap-3" noValidate>
      {state.error && <FormAlert tone="info">{t(state.error)}</FormAlert>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          name="code"
          placeholder="MAT-7K3QX9"
          defaultValue={state.values?.code}
          className="font-mono text-base tracking-widest uppercase"
          aria-invalid={!!state.fieldErrors?.code}
          autoComplete="off"
        />
        <SubmitButton pendingText={t("Vérification…")} className="h-10 sm:w-36">
          {t("Rejoindre")}
        </SubmitButton>
      </div>
      {state.fieldErrors?.code && <p className="text-xs font-medium text-destructive">{t(state.fieldErrors.code)}</p>}
    </form>
  );
}
