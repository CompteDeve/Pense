import type { Metadata } from "next";
import Link from "next/link";
import { requireTeacher } from "@/lib/auth/session";
import { countDistinctStudents, getChapterBreakdown, getSubjectSummaries } from "@/lib/stats";
import { buildInsightSubjects } from "@/lib/teacher-data";
import { ClassInsights } from "@/components/prof/class-insights";
import { ChartLegend, SubjectsChart } from "@/components/prof/subjects-chart";
import { ChaptersDonutPicker } from "@/components/prof/chapters-donut";
import { KpiStrip, PageHeader } from "@/components/prof/page-parts";
import { SubjectFormDialog } from "@/components/prof/subject-form-dialog";
import { SubjectCodeChip } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Tableau de bord" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hour12: false, timeZone: process.env.TZ ?? "Europe/Paris" }).format(new Date()));
  return h >= 18 || h < 5 ? "Bonsoir" : "Bonjour";
}

export default async function DashboardPage() {
  const teacher = await requireTeacher();
  const subjects = await getSubjectSummaries(teacher.id);
  const [studentCount, insightSubjects, chapterSlices] = await Promise.all([
    countDistinctStudents(subjects.map((s) => s.id)),
    buildInsightSubjects(subjects),
    getChapterBreakdown(teacher.id),
  ]);

  const totals = subjects.reduce(
    (acc, s) => ({
      resources: acc.resources + s.resources,
      assignments: acc.assignments + s.assignments,
      exercises: acc.exercises + s.exercises,
    }),
    { resources: 0, assignments: 0, exercises: 0 },
  );
  const today = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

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
            <SubjectFormDialog trigger={<Button>Créer une matière</Button>} />
          </div>
        </div>
      ) : (
        <>
          <KpiStrip
            items={[
              { label: "Matières", value: subjects.length, hint: "Chacune avec son code unique" },
              { label: "Élèves", value: studentCount, hint: "Élèves différents inscrits" },
              { label: "Cours déposés", value: totals.resources, hint: "PDF, Word, vidéos, liens…" },
              { label: "Devoirs", value: totals.assignments, hint: `${totals.exercises} exercice(s) au total` },
            ]}
          />

          <div className="grid grid-cols-1 gap-4 2xl:grid-cols-5">
            <Card className="2xl:col-span-3">
              <CardHeader className="flex-row items-start justify-between gap-4">
                <div className="grid grid-cols-1 gap-1.5">
                  <CardTitle>Vos matières</CardTitle>
                  <CardDescription>Partagez le code avec vos élèves pour qu&apos;ils rejoignent la matière.</CardDescription>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link href="/prof/matieres">Tout voir</Link>
                </Button>
              </CardHeader>
              <CardContent className="px-2">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Matière</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead className="text-right">Élèves</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Chapitres</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Cours</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Devoirs</TableHead>
                      <TableHead className="hidden md:table-cell">Réussite</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subjects.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>
                          <Link href={`/prof/matieres/${s.id}`} className="group flex items-center gap-3">
                            <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
                            <span>
                              <span className="block font-semibold text-navy group-hover:text-primary">{s.name}</span>
                              <span className="block text-xs text-muted-foreground">{s.level}</span>
                            </span>
                          </Link>
                        </TableCell>
                        <TableCell>
                          <SubjectCodeChip code={s.code} />
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">{s.students}</TableCell>
                        <TableCell className="hidden text-right tabular-nums sm:table-cell">{s.chapters}</TableCell>
                        <TableCell className="hidden text-right tabular-nums sm:table-cell">{s.resources}</TableCell>
                        <TableCell className="hidden text-right tabular-nums sm:table-cell">{s.assignments}</TableCell>
                        <TableCell className="hidden min-w-40 md:table-cell">
                          {s.successRate === null ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <Progress value={s.successRate} className="h-1.5" />
                              <span className="w-9 text-right text-xs font-semibold tabular-nums">{s.successRate}%</span>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>


            <Card className="2xl:col-span-2">
              <CardHeader>
                <CardTitle>Vue d&apos;ensemble</CardTitle>
                <CardDescription>Élèves, cours et devoirs par matière.</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4">
                <SubjectsChart data={subjects.map((s) => ({ name: s.name.length > 12 ? `${s.name.slice(0, 11)}…` : s.name, students: s.students, resources: s.resources, assignments: s.assignments }))} />
                <ChartLegend />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Cours par chapitre</CardTitle>
              <CardDescription>Le nombre de cours dans chaque chapitre de la matière.</CardDescription>
            </CardHeader>
            <CardContent className="max-w-3xl">
              <ChaptersDonutPicker
                subjects={subjects.map((s) => ({ id: s.id, name: s.name, level: s.level }))}
                slices={chapterSlices}
              />
            </CardContent>
          </Card>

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
