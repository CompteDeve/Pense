import "server-only";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { absolutePath } from "@/lib/storage";

const INLINE_TYPES = /^(application\/pdf|image\/|video\/|audio\/|text\/plain)/;

/** Le professeur de la matière, ou un élève inscrit, peut ouvrir les fichiers de la matière. */
export async function canOpenSubjectFile(user: { id: string; role: string }, subjectId: string, teacherId: string) {
  if (teacherId === user.id) return true;
  if (user.role !== "student") return false;
  const [enrolled] = await db
    .select({ s: schema.enrollments.studentId })
    .from(schema.enrollments)
    .where(and(eq(schema.enrollments.subjectId, subjectId), eq(schema.enrollments.studentId, user.id)))
    .limit(1);
  return !!enrolled;
}

/** Envoie un fichier stocké (avec la prise en charge des « Range » pour les vidéos). */
export async function serveStoredFile(request: Request, file: { storagePath: string; mimeType: string | null; fileName: string | null }) {
  const filePath = absolutePath(file.storagePath);
  let size: number;
  try {
    size = (await stat(filePath)).size;
  } catch {
    return new Response("Fichier introuvable sur le serveur", { status: 404 });
  }

  const type = file.mimeType ?? "application/octet-stream";
  const disposition = INLINE_TYPES.test(type) ? "inline" : "attachment";
  const headers = new Headers({
    "Content-Type": type,
    "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(file.fileName ?? "fichier")}`,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  });

  const range = request.headers.get("range");
  const match = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (match && (match[1] || match[2])) {
    let start = match[1] ? Number(match[1]) : size - Number(match[2]);
    let end = match[1] && match[2] ? Number(match[2]) : size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    headers.set("Content-Length", String(end - start + 1));
    const stream = Readable.toWeb(createReadStream(filePath, { start, end })) as ReadableStream;
    return new Response(stream, { status: 206, headers });
  }

  headers.set("Content-Length", String(size));
  return new Response(Readable.toWeb(createReadStream(filePath)) as ReadableStream, { status: 200, headers });
}
