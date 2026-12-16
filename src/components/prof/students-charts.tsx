"use client";

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useT } from "@/lib/i18n/client";

const TOOLTIP_STYLE = { borderRadius: 8, border: "1px solid #E6E9F0", boxShadow: "0 8px 24px -12px rgba(15,27,61,.2)", fontSize: 13 };
const AXIS_TICK = { fill: "#64748B", fontSize: 12 };

/** Anneau : nombre d'élèves dans chaque niveau, avec la légende à côté (ou dessous sur petit écran). */
export function StudentsPerLevelChart({ data, total }: { data: { label: string; color: string; students: number }[]; total: number }) {
  const t = useT();
  const sum = data.reduce((n, d) => n + d.students, 0);
  const slices = sum === 0 ? [{ label: "", color: "#E6E9F0", students: 1 }] : data.filter((d) => d.students > 0);
  return (
    <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-[176px_minmax(0,1fr)]" data-testid="students-level-chart">
      <div className="relative mx-auto size-44" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={slices} dataKey="students" nameKey="label" innerRadius="64%" outerRadius="100%" paddingAngle={slices.length > 1 ? 2 : 0} stroke="none" isAnimationActive={false}>
              {slices.map((d, i) => (
                <Cell key={i} fill={d.color} />
              ))}
            </Pie>
            {sum > 0 && <Tooltip formatter={(v) => [t("{n} élève(s)", { n: String(v) }), ""]} separator="" contentStyle={TOOLTIP_STYLE} />}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl leading-none font-semibold text-navy tabular-nums">{total}</span>
          <span className="mt-1 text-xs text-muted-foreground">{t("élèves")}</span>
        </div>
      </div>
      <ul className="grid grid-cols-1 gap-2 text-sm">
        {data.map((d) => (
          <li key={d.label} className="flex items-center gap-2.5">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: d.color }} aria-hidden />
            <span className="min-w-0 flex-1 truncate text-foreground">{d.label}</span>
            <span className="shrink-0 font-semibold text-navy tabular-nums">{d.students}</span>
            <span className="w-10 shrink-0 text-end text-xs text-muted-foreground tabular-nums">{sum ? Math.round((d.students / sum) * 100) : 0} %</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Nom de classe sur une seule ligne (raccourci si trop long, nom complet au survol). */
function ClassTick({ x, y, payload }: { x?: number | string; y?: number | string; payload?: { value?: string } }) {
  const v = String(payload?.value ?? "");
  const text = v.length > 24 ? `${v.slice(0, 23)}…` : v;
  return (
    <text x={Number(x)} y={Number(y)} dy={4} textAnchor="end" fill="#334155" fontSize={12}>
      <title>{v}</title>
      {text}
    </text>
  );
}

/** Barres horizontales : nombre d'élèves dans chaque classe (couleur du niveau). */
export function StudentsPerClassChart({ data }: { data: { label: string; level: string; color: string; students: number }[] }) {
  const t = useT();
  const height = Math.max(120, data.length * 40 + 30);
  return (
    <div className="max-h-80 w-full overflow-y-auto" dir="ltr" data-testid="students-class-chart">
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid horizontal={false} stroke="#E6E9F0" strokeDasharray="3 3" />
            <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS_TICK} />
            <YAxis type="category" dataKey="label" width={168} tickLine={false} axisLine={false} interval={0} tick={ClassTick} />
            <Tooltip
              cursor={{ fill: "#F7F8FB" }}
              contentStyle={TOOLTIP_STYLE}
              labelFormatter={(label, p) => {
                const level = (p?.[0]?.payload as { level?: string } | undefined)?.level;
                return level ? `${label} · ${level}` : String(label);
              }}
              formatter={(v) => [t("{n} élève(s)", { n: String(v) }), ""]}
              separator=""
            />
            <Bar dataKey="students" isAnimationActive={false} radius={[0, 4, 4, 0]} maxBarSize={20}>
              {data.map((d) => (
                <Cell key={d.label} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Classement simple : élèves inscrits dans chaque matière (barres de progression, noms complets lisibles). */
export function StudentsPerSubjectList({ data }: { data: { id: string; name: string; className: string; color: string; students: number }[] }) {
  const t = useT();
  const sorted = [...data].sort((a, b) => b.students - a.students || a.name.localeCompare(b.name));
  const max = Math.max(1, ...sorted.map((d) => d.students));
  return (
    <ul className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2" data-testid="students-subject-list">
      {sorted.map((d) => (
        <li key={d.id} className="min-w-0">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">
              <span className="font-medium text-navy">{d.name}</span>
              <span className="text-muted-foreground"> · {d.className}</span>
            </span>
            <span className="shrink-0 font-semibold text-navy tabular-nums">{t("{n} élève(s)", { n: d.students })}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full" style={{ width: `${(d.students / max) * 100}%`, background: d.color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
