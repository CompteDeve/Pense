"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useT } from "@/lib/i18n/client";

/** `code` = code court de la matière (ex. MAT482), `name` = vrai nom affiché au survol / au clic. */
type Row = {
  code: string;
  name: string;
  students: number;
  resources: number;
  assignments: number;
};

/** Largeur minimale d'un groupe de barres : au-delà, le graphique défile au lieu de se chevaucher. */
const MIN_GROUP_WIDTH = 72;

export function SubjectsChart({ data }: { data: Row[] }) {
  const t = useT();
  return (
    <div className="w-full overflow-x-auto" dir="ltr">
      <div
        className="h-72"
        style={{ minWidth: Math.max(280, data.length * MIN_GROUP_WIDTH) }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            barGap={3}
            barCategoryGap="22%"
            margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
          >
            <CartesianGrid
              vertical={false}
              stroke="#E6E9F0"
              strokeDasharray="3 3"
            />
            <XAxis
              dataKey="code"
              tickLine={false}
              axisLine={false}
              interval={0}
              tick={{
                fill: "#334155",
                fontSize: 11,
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                fontWeight: 600,
              }}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#64748B", fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: "#F7F8FB" }}
              labelFormatter={(code, payload) => {
                const row = payload?.[0]?.payload as Row | undefined;
                return row ? `${row.name} (${code})` : String(code);
              }}
              labelStyle={{
                color: "#0F1B3D",
                fontWeight: 600,
                marginBottom: 4,
              }}
              contentStyle={{
                borderRadius: 8,
                border: "1px solid #E6E9F0",
                boxShadow: "0 8px 24px -12px rgba(15,27,61,.2)",
                fontSize: 13,
              }}
            />
            <Bar
              dataKey="students"
              name={t("Élèves")}
              fill="#0F1B3D"
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
            />
            <Bar
              dataKey="resources"
              name={t("Cours")}
              fill="#2563EB"
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
            />
            <Bar
              dataKey="assignments"
              name={t("Devoirs")}
              fill="#60A5FA"
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function ChartLegend() {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
      {[
        ["#0F1B3D", "Élèves"],
        ["#2563EB", "Cours"],
        ["#60A5FA", "Devoirs"],
      ].map(([c, l]) => (
        <span key={l} className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-[2px]" style={{ background: c }} />{" "}
          {t(l)}
        </span>
      ))}
    </div>
  );
}
