import { cn, initials } from "@/lib/utils";

function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-accent-foreground", className)}
    >
      {initials(name)}
    </span>
  );
}

export { Avatar };
