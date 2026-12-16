import "server-only";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { UPLOAD_DIR, ensureDir, safeFileName } from "@/lib/storage";
import { MAX_ASSIGNMENT_FILE_MB, assignmentFileExtension, isAcceptedAssignmentFile } from "@/lib/assignment-files";
import { msg } from "@/lib/i18n/translate-core";

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

/** Un fichier envoyé par le formulaire (les champs fichier vides arrivent comme un fichier de 0 octet). */
export function realFile(v: FormDataEntryValue | null | undefined): File | null {
  return v instanceof File && v.size > 0 ? v : null;
}

export function checkAssignmentFile(file: File): string | null {
  if (!isAcceptedAssignmentFile(file.name)) return msg("Seuls les PDF et les images (PNG, JPG, WEBP, GIF) sont acceptés.");
  if (file.size > MAX_ASSIGNMENT_FILE_MB * 1024 * 1024) return msg("Fichier trop lourd : 10 Mo maximum par fichier.");
  return null;
}

/** Enregistre un PDF ou une image dans un sous-dossier de la matière et renvoie ses informations. */
export async function storeAssignmentFile(subjectId: string, file: File, folder: "devoirs" | "rendus" = "devoirs") {
  const storedName = `${randomUUID()}-${safeFileName(file.name)}`;
  const storagePath = path.posix.join(subjectId, folder, storedName);
  await ensureDir(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, subjectId, folder));
  await writeFile(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, storagePath), Buffer.from(await file.arrayBuffer()));
  return {
    storagePath,
    fileName: file.name.slice(0, 200),
    mimeType: MIME_BY_EXT[assignmentFileExtension(file.name)] ?? "application/octet-stream",
    fileSize: file.size,
  };
}
