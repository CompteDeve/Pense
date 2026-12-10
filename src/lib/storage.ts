import "server-only";
import path from "node:path";
import { mkdir, rm } from "node:fs/promises";

export const UPLOAD_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "./uploads");
export const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB ?? 100);

export const ALLOWED_EXTENSIONS = [
  "pdf", "doc", "docx", "odt", "ppt", "pptx", "odp", "xls", "xlsx", "ods", "txt", "md", "csv",
  "png", "jpg", "jpeg", "gif", "webp", "svg",
  "mp4", "webm", "mov", "mp3", "wav", "m4a",
  "zip",
];

export function safeFileName(name: string) {
  const base = path.basename(name).normalize("NFD").replace(/[̀-ͯ]/g, "");
  return base.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-120) || "fichier";
}

export function extensionOf(name: string) {
  return path.extname(name).slice(1).toLowerCase();
}

export async function ensureDir(dir: string) {
  await mkdir(dir, { recursive: true });
}

/** Chemin absolu d'un fichier stocké, sans jamais sortir du dossier d'upload. */
export function absolutePath(storagePath: string) {
  const abs = path.resolve(/*turbopackIgnore: true*/ UPLOAD_DIR, storagePath);
  if (!abs.startsWith(UPLOAD_DIR + path.sep)) throw new Error("Chemin de fichier invalide.");
  return abs;
}

export async function removeStored(storagePath: string | null | undefined) {
  if (!storagePath) return;
  try {
    await rm(absolutePath(storagePath), { force: true });
  } catch {
    /* rien à faire */
  }
}

export async function removeSubjectFolder(subjectId: string) {
  await rm(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, subjectId), { recursive: true, force: true });
}
