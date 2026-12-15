import type { Metadata } from "next";
import Link from "next/link";
import { requireTeacher } from "@/lib/auth/session";
import { countDistinctStudents, getChapterBreakdown, getSubjectSummaries } from "@/lib/stats";
import { getClassOptions, getTeacherLevels } from "@/lib/school";
import { ClassesPerLevelChart, SubjectsPerClassChart } from "@/components/prof/school-charts";
import { buildInsightSubjects } from "@/lib/teacher-data";
import { ClassInsights } from "@/components/prof/class-insights";
import { ChartLegend, SubjectsChart } from "@/components/prof/subjects-chart";
import { ChaptersDonutPicker } from "@/components/prof/chapters-donut";
import { KpiStrip, PageHeader } from "@/components/prof/page-parts";
import { SubjectFormDialog } from "@/components/prof/subject-form-dialog";
import { SubjectsTable } from "@/components/prof/subjects-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Tableau de bord" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hour12: false, timeZone: process.env.TZ ?? "Europe/Paris" }).format(new Date()));
  return h >= 18 || h < 5 ? "Bonsoir" : "Bonjour";
}

export default async function DashboardPage() {
  const teacher = await requireTeacher();
  const subjects = await getSubjectSummaries(teacher.id);
  const [studentCount, insightSubjects, chapterSlices, levels, classOptions] = await Promise.all([
    countDistinctStudents(subjects.map((s) => s.id)),
    buildInsightSubjects(subjects),
    getChapterBreakdown(teacher.id),
    getTeacherLevels(teacher.id),
    getClassOptions(teacher.id),
  ]);
  const allClasses = levels.flatMap((l) => l.classes.map((c) => ({ ...c, levelLabel: l.label, color: l.color })));

  const totals = subjects.reduce(
    (acc, s) => ({
      resources: acc.resources + s.resources,
      assignments: acc.assignments + s.assignments,
      exercises: acc.exercises + s.exercises,
    }),
    { resources: 0, assignments: 0, exercises: 0 },
  );
  const today = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

  const schoolSection =
    levels.length === 0 ? null : (
      <>
            <section className="grid grid-cols-1 gap-4">
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <Card className="min-w-0">
                  <CardHeader>
                    <CardTitle>Classes par niveau</CardTitle>
                    <CardDescription>Le nombre de classes créées dans chaque niveau.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ClassesPerLevelChart
                      data={levels.map((l) => ({ short: l.label.replace(/^Niveau /, ""), label: `${l.label} · ${l.arabic}`, color: l.color, classes: l.classes.length }))}
                    />
                  </CardContent>
                </Card>
                <Card className="min-w-0">
                  <CardHeader>
                    <CardTitle>Matières par classe</CardTitle>
                    <CardDescription>Le nombre de matières rattachées à chaque classe.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {allClasses.length === 0 ? (
                      <p className="py-10 text-center text-sm text-muted-foreground">Aucune classe pour le moment.</p>
                    ) : (
                      <SubjectsPerClassChart
                        data={allClasses.map((c) => ({ label: c.label, level: c.levelLabel, color: c.color, subjects: c.subjects }))}
                      />
                    )}
                  </CardContent>
                </Card>
              </div>
            </section>
        </>
    );

  return (
    <div className="grid grid-cols-1 gap-8">
      <PageHeader
        eyebrow={today}
        title={`${greeting()}, ${teacher.username}`}
        description="Voici le résumé de vos classes."
      />


      {subjects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-input bg-white px-6 py-16 text-center">
          <h2 className="text-lg font-semibold text-navy">Créez votre première matière</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            Chaque matière reçoit un <strong className="font-semibold text-navy">code unique</strong>. Partagez-le avec vos
            élèves pour qu&apos;ils rejoignent votre cours, voient vos supports et fassent vos devoirs.
          </p>
          <div className="mt-6 flex justify-center">
            {classOptions.length === 0 ? (
              <Button asChild>
                <Link href="/prof/niveaux">Créer un niveau et une classe</Link>
              </Button>
            ) : (
              <SubjectFormDialog classOptions={classOptions} trigger={<Button>Créer une matière</Button>} />
            )}
          </div>
        </div>
      ) : null}
      {subjects.length === 0 && schoolSection}
      {subjects.length > 0 && (
        <>
          <KpiStrip
            items={[
              { label: "Matières", value: subjects.length, hint: "Chacune avec son code unique" },
              { label: "Élèves", value: studentCount, hint: "Élèves différents inscrits" },
              { label: "Cours déposés", value: totals.resources, hint: "PDF, Word, vidéos, liens…" },
              { label: "Devoirs", value: totals.assignments, hint: `${totals.exercises} exercice(s) au total` },
            ]}
          />

          {schoolSection}

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-4">
              <div className="grid grid-cols-1 gap-1.5">
                <CardTitle>Vos matières</CardTitle>
                <CardDescription>
                  Les plus récentes en premier. Partagez le code d&apos;invitation avec vos élèves pour qu&apos;ils rejoignent la matière.
                </CardDescription>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/prof/matieres">Tout voir</Link>
              </Button>
            </CardHeader>
            <CardContent className="px-2">
              <SubjectsTable rows={subjects} />
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Vue d&apos;ensemble</CardTitle>
                <CardDescription>Élèves, cours et devoirs par matière. Survolez ou touchez une barre pour voir le nom de la matière.</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4">
                <SubjectsChart
                  data={subjects.map((s) => ({ code: s.shortCode, name: s.name, students: s.students, resources: s.resources, assignments: s.assignments }))}
                />
                <ChartLegend />
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Cours par chapitre</CardTitle>
                <CardDescription>Le nombre de cours dans chaque chapitre de la matière.</CardDescription>
              </CardHeader>
              <CardContent>
                <ChaptersDonutPicker
                  subjects={subjects.map((s) => ({ id: s.id, name: s.name, level: s.level, shortCode: s.shortCode }))}
                  slices={chapterSlices}
                />
              </CardContent>
            </Card>
          </div>


          <section className="grid grid-cols-1 gap-4">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-navy">Analyse de la classe</h2>
              <p className="mt-1 text-sm text-muted-foreground">Ce que vos élèves n&apos;ont pas compris, qui aider, et quoi revoir demain.</p>
            </div>
            <ClassInsights subjects={insightSubjects} />
          </section>
        </>
      )}
    </div>
  );
}
