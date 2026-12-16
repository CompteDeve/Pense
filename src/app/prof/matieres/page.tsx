import type { Metadata } from "next";
import Link from "next/link";
import { requireTeacher } from "@/lib/auth/session";
import { getSubjectSummaries } from "@/lib/stats";
import { getClassOptions } from "@/lib/school";
import { SubjectFormDialog } from "@/components/prof/subject-form-dialog";
import { PageHeader } from "@/components/prof/page-parts";
import { SubjectCodeChip } from "@/components/copy-button";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Mes matières") };
}

export default async function SubjectsPage({ searchParams }: { searchParams: Promise<{ classe?: string }> }) {
  const teacher = await requireTeacher();
  const { classe } = await searchParams;
  const t = await getT();
  const [allSubjects, classOptions] = await Promise.all([getSubjectSummaries(teacher.id), getClassOptions(teacher.id)]);
  const allClasses = classOptions.flatMap((g) => g.options);
  const current = allClasses.find((c) => c.id === classe);
  const subjects = current ? allSubjects.filter((s) => s.classId === current.id) : allSubjects;

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        title={t("Mes matières")}
        description={`${
          current
            ? t("{n} matière(s) dans la classe « {name} ».", { n: subjects.length, name: current.label })
            : t("{n} matière(s).", { n: subjects.length })
        } ${t("Cliquez sur une matière pour gérer ses cours, devoirs et élèves.")}`}
      />

      {allClasses.length > 0 && (
        <nav className="-mt-3 flex flex-wrap gap-2" aria-label={t("Filtrer par classe")}>
          {[{ id: "", label: t("Toutes les classes") }, ...allClasses].map((c) => {
            const active = (current?.id ?? "") === c.id;
            return (
              <Link
                key={c.id || "all"}
                href={c.id ? `/prof/matieres?classe=${c.id}` : "/prof/matieres"}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "rounded-full bg-navy px-3 py-1.5 text-xs font-medium text-white"
                    : "rounded-full border border-border bg-white px-3 py-1.5 text-xs font-medium text-navy transition-colors hover:border-primary"
                }
              >
                {c.label}
              </Link>
            );
          })}
        </nav>
      )}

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
              </div>

              {s.description && <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{s.description}</p>}

              <dl className="mt-5 grid grid-cols-4 divide-x divide-border rounded-lg border border-border">
                {[
                  [s.students, t("élèves")],
                  [s.chapters, t("chapitres")],
                  [s.resources, t("cours")],
                  [s.assignments, t("devoirs")],
                ].map(([n, l]) => (
                  <div key={l} className="min-w-0 px-2 py-2.5 sm:px-3">
                    <dd className="text-lg font-semibold text-navy tabular-nums">{n}</dd>
                    <dt className="truncate text-xs text-muted-foreground">{l}</dt>
                  </div>
                ))}
              </dl>

              <div className="relative z-10 mt-5 flex items-center justify-between gap-2">
                <SubjectCodeChip code={s.code} />
                <span className="text-sm font-medium text-muted-foreground transition-colors group-hover:text-primary">
                  {t("Ouvrir")}
                </span>
              </div>
            </div>
          </article>
        ))}

        <SubjectFormDialog
          key={current?.id ?? "all"}
          classOptions={classOptions}
          fixedClass={current ? { id: current.id, label: current.label } : undefined}
          trigger={
            <button className="flex min-h-56 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-input bg-transparent text-center transition hover:border-primary hover:bg-white">
              <span className="text-sm font-semibold text-navy">{t("Nouvelle matière")}</span>
            </button>
          }
        />
      </div>
    </div>
  );
}
