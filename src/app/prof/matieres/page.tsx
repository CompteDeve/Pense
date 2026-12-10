import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, BookOpenIcon, ClipboardListIcon, FileTextIcon, PlusIcon, UsersIcon } from "lucide-react";
import { requireTeacher } from "@/lib/auth/session";
import { getSubjectSummaries } from "@/lib/stats";
import { SubjectFormDialog } from "@/components/prof/subject-form-dialog";
import { SubjectCodeChip } from "@/components/copy-button";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Mes matières" };

export default async function SubjectsPage() {
  const teacher = await requireTeacher();
  const subjects = await getSubjectSummaries(teacher.id);

  return (
    <div className="grid grid-cols-1 gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-navy">Mes matières</h1>
          <p className="mt-1 text-muted-foreground">
            {subjects.length} matière(s). Cliquez sur une matière pour gérer ses cours, devoirs et élèves.
          </p>
        </div>
        <SubjectFormDialog />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {subjects.map((s) => (
          <div key={s.id} className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-white transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-navy/5">
            <Link href={`/prof/matieres/${s.id}`} className="relative block h-28 p-5 text-white" style={{ background: s.color }}>
              <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-black/20" />
              <BookOpenIcon className="absolute right-4 bottom-3 size-16 text-white/10" />
              <p className="relative text-xl font-bold">{s.name}</p>
              <p className="relative text-sm text-white/80">{s.level}</p>
            </Link>
            <div className="flex flex-1 flex-col gap-4 p-5">
              {s.description && <p className="line-clamp-2 text-sm text-muted-foreground">{s.description}</p>}
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  [UsersIcon, s.students, "élèves"],
                  [FileTextIcon, s.resources, "cours"],
                  [ClipboardListIcon, s.assignments, "devoirs"],
                ].map(([Icon, n, l]) => {
                  const I = Icon as typeof UsersIcon;
                  return (
                    <div key={l as string} className="rounded-xl bg-muted py-2.5">
                      <I className="mx-auto size-4 text-primary" />
                      <p className="mt-1 text-lg font-bold text-navy tabular-nums">{n as number}</p>
                      <p className="text-[11px] text-muted-foreground">{l as string}</p>
                    </div>
                  );
                })}
              </div>
              <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                <SubjectCodeChip code={s.code} />
                <Button asChild variant="ghost" size="sm">
                  <Link href={`/prof/matieres/${s.id}`}>
                    Ouvrir <ArrowRightIcon />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        ))}

        <SubjectFormDialog
          trigger={
            <button className="flex min-h-64 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-white/50 text-muted-foreground transition hover:border-primary hover:bg-secondary/40 hover:text-primary">
              <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
                <PlusIcon className="size-5" />
              </span>
              <span className="font-semibold">Nouvelle matière</span>
            </button>
          }
        />
      </div>
    </div>
  );
}
