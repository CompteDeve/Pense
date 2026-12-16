import type { TFunction } from "@/lib/i18n/translate-core";

/** Petite étiquette de type de fichier (PDF, DOCX, MP4…), avec une couleur par famille. */
export function resourceType(r: { kind: string; mimeType: string | null; fileName: string | null }, t: TFunction) {
  if (r.kind === "link") return { tag: t("LIEN"), tone: "bg-sky-50 text-sky-700" };
  const m = r.mimeType ?? "";
  const ext = (r.fileName ?? "").split(".").pop()?.toLowerCase() ?? "";
  const tag = (ext || "fich").slice(0, 4).toUpperCase();
  if (ext === "pdf") return { tag, tone: "bg-red-50 text-red-700" };
  if (["doc", "docx", "odt", "txt", "md"].includes(ext)) return { tag, tone: "bg-blue-50 text-blue-700" };
  if (["ppt", "pptx", "odp"].includes(ext)) return { tag, tone: "bg-orange-50 text-orange-700" };
  if (["xls", "xlsx", "ods", "csv"].includes(ext)) return { tag, tone: "bg-emerald-50 text-emerald-700" };
  if (m.startsWith("video/") || m.startsWith("audio/")) return { tag, tone: "bg-violet-50 text-violet-700" };
  return { tag, tone: "bg-muted text-muted-foreground" };
}

export function resourceLabel(r: { kind: string; fileName: string | null; url: string | null }, t: TFunction) {
  if (r.kind === "link") {
    try {
      return new URL(r.url!).hostname.replace(/^www\./, "");
    } catch {
      return t("Lien");
    }
  }
  return (r.fileName ?? "").split(".").pop()?.toUpperCase() ?? t("Fichier");
}
