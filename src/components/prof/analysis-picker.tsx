"use client";

import { useRouter } from "next/navigation";
import { NativeSelect } from "@/components/ui/select";
import { useT } from "@/lib/i18n/client";

/** Choix de la matière analysée (change l'adresse : ?matiere=…). */
export function AnalysisPicker({ subjects, value }: { subjects: { id: string; label: string }[]; value: string }) {
  const router = useRouter();
  const t = useT();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label htmlFor="analysis-subject" className="text-sm text-muted-foreground">
        {t("Matière analysée :")}
      </label>
      <NativeSelect
        id="analysis-subject"
        value={value}
        onChange={(e) => router.push(`/prof/analyse?matiere=${e.target.value}`)}
        className="h-9 w-auto max-w-full min-w-0 sm:min-w-64"
      >
        {subjects.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
