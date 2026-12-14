import { cn } from "@/lib/utils";

export type Kpi = { label: string; value: string | number; hint?: string };

/** Bande d'indicateurs : une seule carte, cellules séparées par des traits fins. */
export function KpiStrip({ items, className }: { items: Kpi[]; className?: string }) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-border gap-px xl:grid-cols-4",
        className,
      )}
    >
      {items.map((k) => (
        <div key={k.label} className="bg-white px-5 py-4">
          <dt className="text-sm text-muted-foreground">{k.label}</dt>
          <dd className="mt-1.5 text-[28px] leading-none font-semibold tracking-tight text-navy tabular-nums">{k.value}</dd>
          {k.hint && <dd className="mt-2 text-xs leading-snug text-muted-foreground">{k.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="text-sm text-muted-foreground first-letter:uppercase">{eyebrow}</p>}
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-navy sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-input bg-white px-6 py-14 text-center">
      <p className="font-semibold text-navy">{title}</p>
      <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
