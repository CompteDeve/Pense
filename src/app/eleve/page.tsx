import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenIcon, ClipboardListIcon } from "lucide-react";
import { requireStudent } from "@/lib/auth/session";
import { PageHeader, EmptyState } from "@/components/prof/page-parts";
import { getI18n } from "@/lib/i18n/server";
import { getStudentSubjects } from "@/lib/student";
import { JoinDialog } from "./join-dialog";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t("Mes matières") };
}

export default async function StudentHome() {
  const student = await requireStudent();
  const { t } = await getI18n();
  const subjects = await getStudentSubjects(student.id, t);
  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow={t("Salut, {name}", { name: student.username })}
        title={t("Mes matières")}
        description={t("Rejoignez une matière avec le code donné par votre professeur.")}
        actions={<JoinDialog />}
      />

      {subjects.length === 0 ? (
        <EmptyState
          title={t("Vous n'avez encore rejoint aucune matière.")}
          text={t("Demandez le code d'invitation à votre professeur, puis cliquez sur « Rejoindre une matière ».")}
        />
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="subject-cards">
          {subjects.map((s) => (
            <li key={s.id}>
              <Link
                href={`/eleve/matieres/${s.id}`}
                className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-white transition hover:border-primary/40 hover:shadow-sm"
                data-testid="subject-card"
              >
                <div className="px-5 pt-5 pb-4 text-white" style={{ background: s.color }}>
                  <p className="truncate text-lg font-semibold group-hover:underline">{s.name}</p>
                  <p className="mt-0.5 truncate text-sm text-white/85" data-testid="subject-placement">
                    {s.className}
                    {s.levelName && <> · {s.levelName}</>}
                  </p>
                  <p className="mt-2 truncate text-xs text-white/80">{s.teacher}</p>
                </div>
                <div className="flex flex-1 flex-col gap-3 px-5 py-4">
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <BookOpenIcon className="size-4" />
                      {t("{n} cours", { n: s.resources })}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ClipboardListIcon className="size-4" />
                      {t("{n} devoirs", { n: s.assignments })}
                    </span>
                  </div>
                  <div className="mt-auto flex flex-wrap gap-2 text-xs font-semibold">
                    {s.missing > 0 && (
                      <span className="rounded-md bg-red-50 px-2 py-0.5 text-red-700 ring-1 ring-red-600/15 ring-inset">{t("{n} manquant(s)", { n: s.missing })}</span>
                    )}
                    {s.todo - s.missing > 0 && (
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-700 ring-1 ring-blue-600/15 ring-inset">{t("{n} à faire", { n: s.todo - s.missing })}</span>
                    )}
                    {s.todo === 0 && s.assignments > 0 && (
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-700 ring-1 ring-emerald-600/15 ring-inset">{t("Tout est rendu")}</span>
                    )}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

    </div>
  );
}
