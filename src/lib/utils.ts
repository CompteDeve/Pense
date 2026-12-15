import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function formatDate(d: Date | string, withTime = false, intl = "fr-FR") {
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat(intl, {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

/** Taille lisible ; t traduit les unités (o, Ko, Mo). */
export function formatBytes(bytes: number, t: (k: string) => string = (k) => k) {
  if (bytes < 1024) return `${bytes} ${t("o")}`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} ${t("Ko")}`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} ${t("Mo")}`;
}
