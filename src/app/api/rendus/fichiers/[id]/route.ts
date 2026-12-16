import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { serveStoredFile } from "@/lib/serve-file";

/** Travail rendu par un élève (PDF ou photo) : seulement pour cet élève et le professeur de la matière. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Non autorisé", { status: 401 });

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response("Introuvable", { status: 404 });

  const [row] = await db
    .select({ submission: schema.submissions, teacherId: schema.subjects.teacherId })
    .from(schema.submissions)
    .innerJoin(schema.assignments, eq(schema.assignments.id, schema.submissions.assignmentId))
    .innerJoin(schema.subjects, eq(schema.subjects.id, schema.assignments.subjectId))
    .where(eq(schema.submissions.id, id))
    .limit(1);
  if (!row?.submission.storagePath) return new Response("Introuvable", { status: 404 });
  if (row.submission.studentId !== user.id && row.teacherId !== user.id) return new Response("Accès refusé", { status: 403 });

  const { storagePath, mimeType, fileName } = row.submission;
  return serveStoredFile(request, { storagePath, mimeType, fileName });
}
