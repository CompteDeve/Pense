"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";

export function CopyButton({
  value,
  label,
  toastText,
  className,
  variant = "outline",
  size = "sm",
}: {
  value: string;
  label?: string;
  toastText?: string;
  className?: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
}) {
  const [done, setDone] = useState(false);
  const t = useT();
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setDone(true);
    toast.success(toastText ?? t("Copié !"));
    setTimeout(() => setDone(false), 1500);
  }
  return (
    <Button type="button" variant={variant} size={size} onClick={copy} className={cn(className)} aria-label={label ?? t("Copier")}>
      {done ? <CheckIcon className="text-emerald-600" /> : <CopyIcon />}
      {label}
    </Button>
  );
}

export function SubjectCodeChip({ code, className }: { code: string; className?: string }) {
  const t = useT();
  return (
    <span className={cn("inline-flex items-center gap-0.5 rounded-md border border-border bg-muted py-0.5 ps-2 pe-0.5 font-mono text-xs font-semibold tracking-wider text-navy", className)}>
      {code}
      <CopyButton value={code} variant="ghost" size="icon" className="size-6 text-muted-foreground hover:text-navy [&_svg:not([class*='size-'])]:size-3.5" toastText={t("Code {code} copié", { code })} />
    </span>
  );
}
