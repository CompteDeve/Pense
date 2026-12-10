import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { absolutePath } from "@/lib/storage";

const INLINE_TYPES = /^(application\/pdf|image\/|video\/|audio\/|text\/plain)/;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Non autorisé", { status: 401 });

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response("Introuvable", { status: 404 });

  const [row] = await db
    .select({ resource: schema.resources, teacherId: schema.subjects.teacherId })
    .from(schema.resources)
    .innerJoin(schema.subjects, eq(schema.subjects.id, schema.resources.subjectId))
    .where(eq(schema.resources.id, id))
    .limit(1);
  if (!row || row.resource.kind !== "file" || !row.resource.storagePath) return new Response("Introuvable", { status: 404 });

  // Accès : le professeur de la matière, ou un élève inscrit.
  let allowed = row.teacherId === user.id;
  if (!allowed && user.role === "student") {
    const [enrolled] = await db
      .select({ s: schema.enrollments.studentId })
      .from(schema.enrollments)
      .where(and(eq(schema.enrollments.subjectId, row.resource.subjectId), eq(schema.enrollments.studentId, user.id)))
      .limit(1);
    allowed = !!enrolled;
  }
  if (!allowed) return new Response("Accès refusé", { status: 403 });

  const filePath = absolutePath(row.resource.storagePath);
  let size: number;
  try {
    size = (await stat(filePath)).size;
  } catch {
    return new Response("Fichier introuvable sur le serveur", { status: 404 });
  }

  const type = row.resource.mimeType ?? "application/octet-stream";
  const disposition = INLINE_TYPES.test(type) ? "inline" : "attachment";
  const headers = new Headers({
    "Content-Type": type,
    "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(row.resource.fileName ?? "fichier")}`,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  });

  // Prise en charge des « Range » pour pouvoir avancer dans les vidéos.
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
