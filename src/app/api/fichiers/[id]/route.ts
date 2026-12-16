import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { canOpenSubjectFile, serveStoredFile } from "@/lib/serve-file";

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
  if (!(await canOpenSubjectFile(user, row.resource.subjectId, row.teacherId))) return new Response("Accès refusé", { status: 403 });

  return serveStoredFile(request, { storagePath: row.resource.storagePath, mimeType: row.resource.mimeType, fileName: row.resource.fileName });
}
