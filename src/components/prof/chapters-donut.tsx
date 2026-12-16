"use client";

import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { NativeSelect } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";
import { chapterHeading } from "@/lib/chapter-label";

export type DonutSlice = { id: string; title: string; resources: number };
type SubjectOption = { id: string; name: string; level: string; shortCode?: string };

const COLORS = ["#0F1B3D", "#2563EB", "#60A5FA", "#0EA5E9", "#4F46E5", "#0D9488", "#7C3AED", "#93C5FD", "#334155", "#14B8A6"];

/** Graphique en anneau : nombre de cours dans chaque chapitre. */
export function ChaptersDonut({
  slices,
  emptyText,
  stacked = false,
}: {
  slices: DonutSlice[];
  emptyText?: string;
  /** Graphique au-dessus de la légende (pour les cartes étroites). */
  stacked?: boolean;
}) {
  const t = useT();
  const total = slices.reduce((n, s) => n + s.resources, 0);
  if (slices.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{emptyText ?? t("Aucun chapitre pour l'instant.")}</p>;
  }
  const data = total === 0 ? [{ id: "vide", title: t("Aucun cours"), resources: 1 }] : slices.filter((s) => s.resources > 0);

  return (
    <div className={cn("grid grid-cols-1 items-center gap-5", !stacked && "sm:grid-cols-[176px_minmax(0,1fr)]")}>
      <div className="relative mx-auto size-44" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="resources"
              nameKey="title"
              innerRadius="64%"
              outerRadius="100%"
              paddingAngle={data.length > 1 ? 2 : 0}
              stroke="none"
              isAnimationActive={false}
            >
              {data.map((d) => (
                <Cell key={d.id} fill={total === 0 ? "#E6E9F0" : COLORS[slices.findIndex((s) => s.id === d.id) % COLORS.length]} />
              ))}
            </Pie>
            {total > 0 && (
              <Tooltip
                formatter={(v) => [t("{n} cours", { n: String(v) }), ""]}
                separator=""
                contentStyle={{ borderRadius: 8, border: "1px solid #E6E9F0", boxShadow: "0 8px 24px -12px rgba(15,27,61,.2)", fontSize: 13 }}
              />
            )}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl leading-none font-semibold text-navy tabular-nums">{total}</span>
          <span className="mt-1 text-xs text-muted-foreground">{t("cours")}</span>
        </div>
      </div>
      <ul className="grid grid-cols-1 gap-2 text-sm">
        {slices.map((s, i) => (
          <li key={s.id} className="flex items-center gap-2.5">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: COLORS[i % COLORS.length] }} aria-hidden />
            <span className="min-w-0 flex-1 truncate text-foreground">{s.title}</span>
            <span className="shrink-0 font-semibold text-navy tabular-nums">{s.resources}</span>
            <span className="w-10 shrink-0 text-end text-xs text-muted-foreground tabular-nums">
              {total ? Math.round((s.resources / total) * 100) : 0} %
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Même graphique, avec un choix de matière (tableau de bord). */
export function ChaptersDonutPicker({
  subjects,
  slices,
}: {
  subjects: SubjectOption[];
  slices: (DonutSlice & { subjectId: string })[];
}) {
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const t = useT();
  return (
    <div className="grid grid-cols-1 gap-4">
      {subjects.length > 1 && (
        <NativeSelect aria-label={t("Matière")} value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="h-9 text-sm">
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.shortCode ? `${s.shortCode} · ` : ""}
              {s.name} — {s.level}
            </option>
          ))}
        </NativeSelect>
      )}
      <ChaptersDonut
        slices={slices.filter((s) => s.subjectId === subjectId).map((s, i) => ({ ...s, title: chapterHeading(i, s.title, t).full }))}
        emptyText={t("Aucun chapitre dans cette matière. Ouvrez la matière pour créer un chapitre.")}
      />
    </div>
  );
}
