import { NextResponse } from "next/server";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getT } from "@/lib/i18n/server";
import { msg } from "@/lib/i18n/translate-core";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { getOwnedSubject } from "@/lib/actions/subjects";
import { getOwnedChapter } from "@/lib/chapters";
import { ALLOWED_EXTENSIONS, MAX_UPLOAD_MB, UPLOAD_DIR, ensureDir, extensionOf, safeFileName } from "@/lib/storage";

const metaSchema = z.object({
  title: z.string().trim().min(2, msg("Le titre est obligatoire.")).max(120),
  description: z.string().trim().max(500).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const user = await getCurrentUser();
  if (!user || user.role !== "teacher") return NextResponse.json({ error: t("Non autorisé.") }, { status: 401 });

  const { id } = await params;
  const subject = await getOwnedSubject(id, user.id);
  if (!subject) return NextResponse.json({ error: t("Matière introuvable.") }, { status: 404 });

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > (MAX_UPLOAD_MB + 1) * 1024 * 1024) {
    return NextResponse.json({ error: t("Fichier trop lourd. Maximum : {n} Mo.", { n: MAX_UPLOAD_MB }) }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: t("Envoi invalide.") }, { status: 400 });
  }

  const chapter = await getOwnedChapter(String(form.get("chapterId") ?? ""), user.id, subject.id);
  if (!chapter) return NextResponse.json({ error: t("Choisissez un chapitre.") }, { status: 400 });

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: t("Choisissez un fichier.") }, { status: 400 });
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
    return NextResponse.json({ error: t("Fichier trop lourd. Maximum : {n} Mo.", { n: MAX_UPLOAD_MB }) }, { status: 413 });
  }
  const ext = extensionOf(file.name);
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return NextResponse.json({ error: t("Type de fichier non accepté (.{ext}).", { ext: ext || "?" }) }, { status: 415 });
  }

  const meta = metaSchema.safeParse({ title: form.get("title"), description: form.get("description") || undefined });
  if (!meta.success) return NextResponse.json({ error: t(meta.error.issues[0]?.message ?? "Envoi invalide.") }, { status: 400 });

  const storedName = `${randomUUID()}-${safeFileName(file.name)}`;
  const storagePath = path.posix.join(subject.id, storedName);
  await ensureDir(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, subject.id));
  await writeFile(path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, subject.id, storedName), Buffer.from(await file.arrayBuffer()));

  const [resource] = await db
    .insert(schema.resources)
    .values({
      subjectId: subject.id,
      chapterId: chapter.id,
      title: meta.data.title,
      description: meta.data.description || null,
      kind: "file",
      fileName: file.name.slice(0, 200),
      storagePath,
      mimeType: file.type || "application/octet-stream",
      sizeBytes: file.size,
    })
    .returning({ id: schema.resources.id });

  revalidatePath(`/prof/matieres/${subject.id}`);
  revalidatePath("/prof");
  return NextResponse.json({ id: resource.id }, { status: 201 });
}
