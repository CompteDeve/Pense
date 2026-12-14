"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Row = { name: string; students: number; resources: number; assignments: number };

export function SubjectsChart({ data }: { data: Row[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={4} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#E6E9F0" strokeDasharray="3 3" />
          <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: "#64748B", fontSize: 12 }} interval={0} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#64748B", fontSize: 12 }} />
          <Tooltip
            cursor={{ fill: "#F7F8FB" }}
            contentStyle={{ borderRadius: 8, border: "1px solid #E6E9F0", boxShadow: "0 8px 24px -12px rgba(15,27,61,.2)", fontSize: 13 }}
          />
          <Bar dataKey="students" name="Élèves" fill="#0F1B3D" radius={[4, 4, 0, 0]} maxBarSize={32} />
          <Bar dataKey="resources" name="Cours" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={32} />
          <Bar dataKey="assignments" name="Devoirs" fill="#60A5FA" radius={[4, 4, 0, 0]} maxBarSize={32} />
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
          <span className="size-2 rounded-[2px]" style={{ background: c }} /> {l}
        </span>
      ))}
    </div>
  );
}
