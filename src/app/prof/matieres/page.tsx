import type { Metadata } from "next";
import Link from "next/link";
import { requireTeacher } from "@/lib/auth/session";
import { getSubjectSummaries } from "@/lib/stats";
import { SubjectFormDialog } from "@/components/prof/subject-form-dialog";
import { PageHeader } from "@/components/prof/page-parts";
import { SubjectCodeChip } from "@/components/copy-button";

export const metadata: Metadata = { title: "Mes matières" };

export default async function SubjectsPage() {
  const teacher = await requireTeacher();
  const subjects = await getSubjectSummaries(teacher.id);

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        title="Mes matières"
        description={`${subjects.length} matière(s). Ouvrez une matière pour gérer ses cours, devoirs et élèves.`}
        actions={<SubjectFormDialog />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {subjects.map((s) => (
          <article
            key={s.id}
            className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-white transition hover:border-navy/20 hover:shadow-[0_6px_24px_-12px_rgba(15,27,61,0.25)]"
          >
            <span className="h-1 w-full" style={{ background: s.color }} aria-hidden />
            <div className="flex flex-1 flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold text-navy">
                    <Link href={`/prof/matieres/${s.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
                      {s.name}
                    </Link>
                  </h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">{s.level}</p>
                </div>
                {s.successRate !== null && (
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-semibold text-navy tabular-nums">{s.successRate} %</span>
                    <span className="block text-[11px] text-muted-foreground">réussite</span>
                  </span>
                )}
              </div>

              {s.description && <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{s.description}</p>}

              <dl className="mt-5 grid grid-cols-3 divide-x divide-border rounded-lg border border-border">
                {[
                  [s.students, "élèves"],
                  [s.resources, "cours"],
                  [s.assignments, "devoirs"],
                ].map(([n, l]) => (
                  <div key={l} className="px-3 py-2.5">
                    <dd className="text-lg font-semibold text-navy tabular-nums">{n}</dd>
                    <dt className="text-xs text-muted-foreground">{l}</dt>
                  </div>
                ))}
              </dl>

              <div className="relative z-10 mt-5 flex items-center justify-between gap-2">
                <SubjectCodeChip code={s.code} />
                <span className="text-sm font-medium text-muted-foreground transition-colors group-hover:text-primary">
                  Ouvrir
                </span>
              </div>
            </div>
          </article>
        ))}

        <SubjectFormDialog
          trigger={
            <button className="flex min-h-56 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-input bg-transparent text-center transition hover:border-primary hover:bg-white">
              <span className="text-sm font-semibold text-navy">Nouvelle matière</span>
              <span className="text-xs text-muted-foreground">Un code unique sera créé</span>
            </button>
          }
        />
      </div>
    </div>
  );
}
