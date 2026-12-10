import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "blue",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  tone?: "blue" | "navy" | "sky" | "green";
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl border border-border bg-white p-5 shadow-[0_1px_2px_rgba(15,27,61,0.04)]">
      <div className="min-w-0">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <p className="mt-2 text-3xl font-extrabold tracking-tight text-navy tabular-nums">{value}</p>
        {hint && <p className="mt-1 truncate text-xs text-muted-foreground">{hint}</p>}
      </div>
      <span
        className={cn(
          "inline-flex size-11 shrink-0 items-center justify-center rounded-xl",
          tone === "blue" && "bg-secondary text-primary",
          tone === "navy" && "bg-navy text-white",
          tone === "sky" && "bg-sky-50 text-sky-600",
          tone === "green" && "bg-emerald-50 text-emerald-600",
        )}
      >
        <Icon className="size-5" />
      </span>
    </div>
  );
}
