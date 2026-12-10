import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, BookOpenIcon, ClipboardListIcon, FileTextIcon, PlusIcon, UsersIcon, SparklesIcon } from "lucide-react";
import { requireTeacher } from "@/lib/auth/session";
import { countDistinctStudents, getSubjectSummaries } from "@/lib/stats";
import { buildInsightSubjects } from "@/lib/teacher-data";
import { ClassInsights } from "@/components/prof/class-insights";
import { StatCard } from "@/components/prof/stat-card";
import { ChartLegend, SubjectsChart } from "@/components/prof/subjects-chart";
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
  const [studentCount, insightSubjects] = await Promise.all([
    countDistinctStudents(subjects.map((s) => s.id)),
    buildInsightSubjects(subjects),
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground first-letter:uppercase">{today}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-navy">
            {greeting()}, {teacher.username} 👋
          </h1>
          <p className="mt-1 text-muted-foreground">Voici le résumé de vos classes.</p>
        </div>
        <SubjectFormDialog />
      </div>

      {subjects.length === 0 ? (
        <Card className="items-center overflow-hidden py-14 text-center">
          <CardContent className="max-w-lg">
            <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-secondary text-primary">
              <BookOpenIcon className="size-6" />
            </span>
            <h2 className="mt-5 text-xl font-bold text-navy">Créez votre première matière</h2>
            <p className="mt-2 text-muted-foreground">
              Chaque matière reçoit un <strong className="text-navy">code unique</strong>. Partagez-le avec vos élèves pour
              qu&apos;ils rejoignent votre cours, voient vos supports et fassent vos devoirs.
            </p>
            <div className="mt-6 flex justify-center">
              <SubjectFormDialog
                trigger={
                  <Button size="lg">
                    <PlusIcon /> Créer une matière
                  </Button>
                }
              />
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Matières" value={subjects.length} hint="Chacune avec son code unique" icon={BookOpenIcon} tone="navy" />
            <StatCard label="Élèves" value={studentCount} hint="Élèves différents inscrits" icon={UsersIcon} />
            <StatCard label="Cours déposés" value={totals.resources} hint="PDF, Word, vidéos, liens…" icon={FileTextIcon} tone="sky" />
            <StatCard label="Devoirs" value={totals.assignments} hint={`${totals.exercises} exercice(s) au total`} icon={ClipboardListIcon} tone="green" />
          </div>

          <div className="grid grid-cols-1 gap-5 2xl:grid-cols-5">
            <Card className="2xl:col-span-3">
              <CardHeader className="flex-row items-center justify-between">
                <div className="grid grid-cols-1 gap-1.5">
                  <CardTitle>Vos matières</CardTitle>
                  <CardDescription>Partagez le code avec vos élèves pour qu&apos;ils rejoignent la matière.</CardDescription>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/prof/matieres">
                    Tout voir <ArrowRightIcon />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="px-3">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Matière</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead className="text-right">Élèves</TableHead>
                      <TableHead className="text-right">Cours</TableHead>
                      <TableHead className="text-right">Devoirs</TableHead>
                      <TableHead>Réussite</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subjects.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>
                          <Link href={`/prof/matieres/${s.id}`} className="group flex items-center gap-3">
                            <span className="size-8 shrink-0 rounded-lg" style={{ background: s.color }} />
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
                        <TableCell className="text-right tabular-nums">{s.resources}</TableCell>
                        <TableCell className="text-right tabular-nums">{s.assignments}</TableCell>
                        <TableCell className="min-w-32">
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

          <section className="grid grid-cols-1 gap-4">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-bold text-navy">
                <SparklesIcon className="size-5 text-primary" /> Analyse de la classe
              </h2>
              <p className="text-sm text-muted-foreground">Ce que vos élèves n&apos;ont pas compris, qui aider, et quoi revoir demain.</p>
            </div>
            <ClassInsights subjects={insightSubjects} />
          </section>
        </>
      )}
    </div>
  );
}
