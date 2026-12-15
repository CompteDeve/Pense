import type { Metadata } from "next";
import Link from "next/link";
import { requireTeacher } from "@/lib/auth/session";
import { deleteClassAction, deleteLevelAction } from "@/lib/actions/levels";
import { getTeacherLevels } from "@/lib/school";
import { formatDate } from "@/lib/utils";
import { EmptyState, KpiStrip, PageHeader } from "@/components/prof/page-parts";
import { ClassDialog, LevelDialog } from "@/components/prof/level-dialogs";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Niveaux et classes" };

export default async function LevelsPage() {
  const teacher = await requireTeacher();
  const levels = await getTeacherLevels(teacher.id);
  const classCount = levels.reduce((n, l) => n + l.classes.length, 0);

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        title="Niveaux et classes"
        description="Organisez votre enseignement : un niveau contient des classes, et chaque classe contient des matières."
        actions={<LevelDialog existing={levels.map((l) => l.kind)} />}
      />

      {levels.length === 0 ? (
        <EmptyState
          title="Aucun niveau pour l'instant"
          text="Commencez par créer le niveau où vous enseignez (Primaire, Collège, Lycée ou Universitaire), puis ajoutez ses classes."
          action={<LevelDialog existing={[]} trigger={<Button>Créer un niveau</Button>} />}
        />
      ) : (
        <>
          <KpiStrip
            items={[
              { label: "Niveaux", value: levels.length, hint: "Sur 4 possibles" },
              { label: "Classes", value: classCount, hint: "Dans tous vos niveaux" },
              { label: "Matières rattachées", value: levels.reduce((n, l) => n + l.subjects, 0), hint: "Matières avec une classe" },
              { label: "Élèves", value: levels.reduce((n, l) => n + l.students, 0), hint: "Inscrits dans ces classes" },
            ]}
          />

          <div className="grid grid-cols-1 gap-5">
            {levels.map((l) => (
              <section key={l.id} className="overflow-hidden rounded-xl border border-border bg-white" aria-labelledby={`lv-${l.id}`}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: l.color }} aria-hidden />
                    <div className="min-w-0">
                      <h2 id={`lv-${l.id}`} className="font-semibold text-navy">
                        {l.label}{" "}
                        <span className="font-normal text-muted-foreground">
                          · <bdi lang="ar">{l.arabic}</bdi>
                        </span>
                      </h2>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {l.classes.length} classe(s) · {l.subjects} matière(s) · {l.students} élève(s)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <ClassDialog levelId={l.id} kind={l.kind} />
                    <ConfirmDelete
                      action={deleteLevelAction}
                      fields={{ levelId: l.id }}
                      title="Supprimer ce niveau ?"
                      description={`Le ${l.label} et ses ${l.classes.length} classe(s) seront supprimés. Les matières restent, sans classe.`}
                    />
                  </div>
                </div>

                {l.classes.length === 0 ? (
                  <p className="px-5 py-6 text-center text-sm text-muted-foreground">Aucune classe dans ce niveau. Ajoutez une classe.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {l.classes.map((c) => (
                      <li key={c.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-navy">{c.label}</p>
                          <p className="text-xs text-muted-foreground">Créée le {formatDate(c.createdAt)}</p>
                        </div>
                        <dl className="flex items-center gap-6 text-sm">
                          <div className="text-right">
                            <dd className="font-semibold text-navy tabular-nums">{c.subjects}</dd>
                            <dt className="text-xs text-muted-foreground">matières</dt>
                          </div>
                          <div className="text-right">
                            <dd className="font-semibold text-navy tabular-nums">{c.students}</dd>
                            <dt className="text-xs text-muted-foreground">élèves</dt>
                          </div>
                        </dl>
                        <div className="flex items-center gap-1">
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/prof/matieres?classe=${c.id}`}>Voir les matières</Link>
                          </Button>
                          <ConfirmDelete
                            action={deleteClassAction}
                            fields={{ classId: c.id }}
                            title="Supprimer cette classe ?"
                            description={`« ${c.label} » sera supprimée. Ses ${c.subjects} matière(s) restent, sans classe.`}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
