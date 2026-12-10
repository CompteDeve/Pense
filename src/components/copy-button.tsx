"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CopyButton({
  value,
  label,
  toastText = "Copié !",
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
    toast.success(toastText);
    setTimeout(() => setDone(false), 1500);
  }
  return (
    <Button type="button" variant={variant} size={size} onClick={copy} className={cn(className)} aria-label={label ?? "Copier"}>
      {done ? <CheckIcon className="text-emerald-600" /> : <CopyIcon />}
      {label}
    </Button>
  );
}

export function SubjectCodeChip({ code, className }: { code: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-lg border border-dashed border-primary/40 bg-secondary/60 py-0.5 pr-0.5 pl-2.5 font-mono text-xs font-bold tracking-wider text-accent-foreground", className)}>
      {code}
      <CopyButton value={code} variant="ghost" size="icon" className="size-7" toastText={`Code ${code} copié`} />
    </span>
  );
}
