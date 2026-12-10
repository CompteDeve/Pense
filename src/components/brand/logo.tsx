import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={cn("size-9", className)} aria-hidden>
      <rect width="512" height="512" rx="112" fill="#0F1B3D" />
      <path d="M140 150 L180 210 L120 220 Z" fill="#2563EB" />
      <path d="M372 150 L332 210 L392 220 Z" fill="#2563EB" />
      <circle cx="190" cy="270" r="72" fill="#FFFFFF" />
      <circle cx="322" cy="270" r="72" fill="#FFFFFF" />
      <circle cx="200" cy="276" r="30" fill="#2563EB" />
      <circle cx="332" cy="276" r="30" fill="#2563EB" />
      <path d="M236 352 L276 352 L256 388 Z" fill="#60A5FA" />
    </svg>
  );
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={cn("size-9", light && "ring-1 ring-white/15 rounded-[10px]")} />
      <span className={cn("text-xl font-extrabold tracking-tight", light ? "text-white" : "text-navy")}>Pensa</span>
    </span>
  );
}
