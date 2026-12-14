import type { Metadata } from "next";
import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { assistantEnabled } from "@/lib/assistant";
import { PageHeader } from "@/components/prof/page-parts";
import { NewDraftForm } from "@/components/prof/assistant/new-draft-form";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Assistant de cours" };

export default async function AssistantPage() {
  const teacher = await requireTeacher();
  const [subjects, drafts] = await Promise.all([
    db
      .select({ id: schema.subjects.id, name: schema.subjects.name, level: schema.subjects.level, color: schema.subjects.color })
      .from(schema.subjects)
      .where(eq(schema.subjects.teacherId, teacher.id))
      .orderBy(asc(schema.subjects.name)),
    db
      .select({
        id: schema.courseDrafts.id,
        title: schema.courseDrafts.title,
        updatedAt: schema.courseDrafts.updatedAt,
        subjectName: schema.subjects.name,
        subjectColor: schema.subjects.color,
      })
      .from(schema.courseDrafts)
      .leftJoin(schema.subjects, eq(schema.subjects.id, schema.courseDrafts.subjectId))
      .where(eq(schema.courseDrafts.teacherId, teacher.id))
      .orderBy(desc(schema.courseDrafts.updatedAt))
      .limit(50),
  ]);

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        title="Assistant de cours"
        description="Préparez vos cours avec l'IA, de A à Z : plan, explications, exercices, corrigés. Publiez ensuite le résultat sur Pensa en PDF ou en devoir."
      />

      {!assistantEnabled() && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <p className="font-semibold">L&apos;assistant IA n&apos;est pas encore activé.</p>
          <p className="mt-1">
            Ajoutez votre clé <code className="rounded bg-amber-100 px-1 font-mono text-xs">ANTHROPIC_API_KEY</code> dans le fichier{" "}
            <code className="rounded bg-amber-100 px-1 font-mono text-xs">.env</code>, puis redémarrez Pensa.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <NewDraftForm subjects={subjects} />

        <section className="rounded-xl border border-border bg-white" aria-labelledby="drafts-title">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 id="drafts-title" className="font-semibold text-navy">
              Mes conversations
            </h2>
            <span className="text-xs text-muted-foreground tabular-nums">{drafts.length}</span>
          </div>
          {drafts.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">
              Aucune conversation pour l&apos;instant. Commencez par écrire ce que vous voulez préparer.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {drafts.map((d) => (
                <li key={d.id}>
                  <Link href={`/prof/assistant/${d.id}`} className="block px-5 py-3.5 transition-colors hover:bg-muted/60">
                    <p className="truncate text-sm font-medium text-navy">{d.title}</p>
                    <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      {d.subjectName && (
                        <span className="inline-flex min-w-0 items-center gap-1.5">
                          <span className="size-2 shrink-0 rounded-full" style={{ background: d.subjectColor ?? undefined }} aria-hidden />
                          <span className="truncate">{d.subjectName}</span>
                          <span aria-hidden>·</span>
                        </span>
                      )}
                      <span className="shrink-0">{formatDate(d.updatedAt, true)}</span>
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
