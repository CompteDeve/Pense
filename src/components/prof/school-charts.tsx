"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useT } from "@/lib/i18n/client";

const TOOLTIP_STYLE = { borderRadius: 8, border: "1px solid #E6E9F0", boxShadow: "0 8px 24px -12px rgba(15,27,61,.2)", fontSize: 13 };
const AXIS_TICK = { fill: "#64748B", fontSize: 12 };

/** Barres verticales : nombre de classes dans chaque niveau. */
export function ClassesPerLevelChart({ data }: { data: { short: string; label: string; color: string; classes: number }[] }) {
  const t = useT();
  return (
    <div className="h-60 w-full" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#E6E9F0" strokeDasharray="3 3" />
          <XAxis dataKey="short" tickLine={false} axisLine={false} tick={AXIS_TICK} interval={0} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS_TICK} />
          <Tooltip
            cursor={{ fill: "#F7F8FB" }}
            contentStyle={TOOLTIP_STYLE}
            labelFormatter={(_, p) => (p?.[0]?.payload as { label?: string } | undefined)?.label ?? ""}
            formatter={(v) => [t("{n} classe(s)", { n: String(v) }), ""]}
            separator=""
          />
          <Bar dataKey="classes" isAnimationActive={false} radius={[4, 4, 0, 0]} maxBarSize={44}>
            {data.map((d) => (
              <Cell key={d.short} fill={d.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Libellé de classe sur une seule ligne (pas de retour à la ligne qui chevauche). */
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

/** Barres horizontales : nombre de matières dans chaque classe (les noms restent lisibles). */
export function SubjectsPerClassChart({ data }: { data: { label: string; level: string; color: string; subjects: number }[] }) {
  const height = Math.max(120, data.length * 40 + 30);
  const t = useT();
  return (
    <div className="max-h-80 w-full overflow-y-auto" dir="ltr">
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid horizontal={false} stroke="#E6E9F0" strokeDasharray="3 3" />
            <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS_TICK} />
            <YAxis
              type="category"
              dataKey="label"
              width={168}
              tickLine={false}
              axisLine={false}
              interval={0}
              tick={ClassTick}
            />
            <Tooltip
              cursor={{ fill: "#F7F8FB" }}
              contentStyle={TOOLTIP_STYLE}
              labelFormatter={(label, p) => {
                const level = (p?.[0]?.payload as { level?: string } | undefined)?.level;
                return level ? `${label} · ${level}` : String(label);
              }}
              formatter={(v) => [t("{n} matière(s)", { n: String(v) }), ""]}
              separator=""
            />
            <Bar dataKey="subjects" isAnimationActive={false} radius={[0, 4, 4, 0]} maxBarSize={20}>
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
