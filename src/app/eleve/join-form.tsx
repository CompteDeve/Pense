"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { joinSubjectAction } from "@/lib/actions/student";
import { FormAlert } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/validation";

export function JoinForm() {
  const [state, action] = useActionState<FormState, FormData>(joinSubjectAction, {});
  useEffect(() => {
    if (state.ok) toast.success(state.message);
  }, [state]);
  return (
    <form action={action} className="grid grid-cols-1 gap-3" noValidate>
      {state.error && <FormAlert tone="info">{state.error}</FormAlert>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          name="code"
          placeholder="MAT-7K3QX9"
          defaultValue={state.values?.code}
          className="font-mono text-base tracking-widest uppercase"
          aria-invalid={!!state.fieldErrors?.code}
          autoComplete="off"
        />
        <SubmitButton pendingText="Vérification…" className="h-10 sm:w-36">
          Rejoindre
        </SubmitButton>
      </div>
      {state.fieldErrors?.code && <p className="text-xs font-medium text-destructive">{state.fieldErrors.code}</p>}
    </form>
  );
}
