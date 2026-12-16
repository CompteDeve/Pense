import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { canOpenSubjectFile, serveStoredFile } from "@/lib/serve-file";

/** Fichier d'un devoir (PDF ou image), pour le professeur de la matière et ses élèves. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Non autorisé", { status: 401 });

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response("Introuvable", { status: 404 });

  const [row] = await db
    .select({ file: schema.assignmentFiles, subjectId: schema.subjects.id, teacherId: schema.subjects.teacherId })
    .from(schema.assignmentFiles)
    .innerJoin(schema.assignments, eq(schema.assignments.id, schema.assignmentFiles.assignmentId))
    .innerJoin(schema.subjects, eq(schema.subjects.id, schema.assignments.subjectId))
    .where(eq(schema.assignmentFiles.id, id))
    .limit(1);
  if (!row) return new Response("Introuvable", { status: 404 });
  if (!(await canOpenSubjectFile(user, row.subjectId, row.teacherId))) return new Response("Accès refusé", { status: 403 });

  return serveStoredFile(request, row.file);
}
