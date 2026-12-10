"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Row = { name: string; students: number; resources: number; assignments: number };

export function SubjectsChart({ data }: { data: Row[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={4} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#E5EAF2" />
          <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: "#64748B", fontSize: 12 }} interval={0} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#64748B", fontSize: 12 }} />
          <Tooltip
            cursor={{ fill: "#EFF6FF" }}
            contentStyle={{ borderRadius: 12, border: "1px solid #E5EAF2", boxShadow: "0 8px 24px -8px rgba(15,27,61,.15)", fontSize: 13 }}
          />
          <Bar dataKey="students" name="Élèves" fill="#0F1B3D" radius={[6, 6, 0, 0]} maxBarSize={28} />
          <Bar dataKey="resources" name="Cours" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={28} />
          <Bar dataKey="assignments" name="Devoirs" fill="#60A5FA" radius={[6, 6, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChartLegend() {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
      {[
        ["#0F1B3D", "Élèves"],
        ["#2563EB", "Cours"],
        ["#60A5FA", "Devoirs"],
      ].map(([c, l]) => (
        <span key={l} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: c }} /> {l}
        </span>
      ))}
    </div>
  );
}
