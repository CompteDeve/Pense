import type { Metadata } from "next";
import Link from "next/link";
import { requireTeacher } from "@/lib/auth/session";
import { countDistinctStudents, getChapterBreakdown, getSubjectSummaries, getUpcomingAssignments } from "@/lib/stats";
import { getClassOptions, getTeacherLevels } from "@/lib/school";
import { Check } from "lucide-react";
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
  const [studentCount, insightSubjects, chapterSlices, levels, classOptions, upcoming] = await Promise.all([
    countDistinctStudents(subjects.map((s) => s.id)),
    buildInsightSubjects(subjects),
    getChapterBreakdown(teacher.id),
    getTeacherLevels(teacher.id),
    getClassOptions(teacher.id),
    getUpcomingAssignments(teacher.id),
  ]);
  const allClasses = levels.flatMap((l) => l.classes.map((c) => ({ ...c, levelLabel: l.label, color: l.color })));
  const emptyClasses = allClasses.filter((c) => c.subjects === 0);
  const unclassed = subjects.filter((s) => !s.classId);
  const dateFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const steps = [
    { done: levels.length > 0, label: "Créer un niveau", href: "/prof/niveaux" },
    { done: allClasses.length > 0, label: "Ajouter une classe", href: "/prof/niveaux" },
    { done: subjects.length > 0, label: "Créer une matière", href: "/prof/matieres" },
    { done: studentCount > 0, label: "Partager le code avec les élèves", href: "/prof/matieres" },
  ];
  const nextStep = steps.find((st) => !st.done);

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
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-navy">Niveaux et classes</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {levels.length} niveau(x), {allClasses.length} classe(s) dans votre établissement.
                  </p>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link href="/prof/niveaux">Gérer</Link>
                </Button>
              </div>
  
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {levels.map((l) => (
                  <Link
                    key={l.id}
                    href="/prof/niveaux"
                    data-testid="level-card"
                    className="group relative min-w-0 overflow-hidden rounded-xl border bg-white p-4 transition-shadow hover:shadow-md"
                  >
                    <span className="absolute inset-y-0 left-0 w-1" style={{ background: l.color }} />
                    <p className="truncate font-semibold text-navy">{l.label}</p>
                    <p className="truncate text-left text-sm text-muted-foreground" dir="rtl" lang="ar">{l.arabic}</p>
                    <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
                      <span><strong className="text-base font-semibold text-navy">{l.classes.length}</strong> classe(s)</span>
                      <span><strong className="text-base font-semibold text-navy">{l.subjects}</strong> matière(s)</span>
                      <span><strong className="text-base font-semibold text-navy">{l.students}</strong> élève(s)</span>
                    </div>
                  </Link>
                ))}
              </div>
  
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

      {nextStep && (
        <Card>
          <CardHeader>
            <CardTitle>Bien démarrer</CardTitle>
            <CardDescription>Niveau, puis classe, puis matière : suivez les étapes dans l&apos;ordre.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((st, i) => (
                <li key={st.label}>
                  <Link
                    href={st.href}
                    className={`flex h-full items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors hover:bg-muted/60 ${
                      st === nextStep ? "border-brand bg-brand/5 font-medium text-navy" : "border-border text-muted-foreground"
                    }`}
                  >
                    <span
                      className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                        st.done ? "bg-emerald-600 text-white" : st === nextStep ? "bg-brand text-white" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {st.done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                    </span>
                    <span className={st.done ? "line-through decoration-muted-foreground/50" : ""}>{st.label}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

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


          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Prochains devoirs</CardTitle>
                <CardDescription>Les devoirs à rendre bientôt, et combien d&apos;élèves ont commencé.</CardDescription>
              </CardHeader>
              <CardContent>
                {upcoming.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">Aucun devoir avec une date limite à venir.</p>
                ) : (
                  <ul className="divide-y">
                    {upcoming.map((a) => (
                      <li key={a.id}>
                        <Link href={`/prof/matieres/${a.subjectId}`} className="flex items-center gap-3 py-2.5 text-sm hover:text-brand">
                          <span className="shrink-0 rounded-md px-2 py-0.5 font-mono text-xs font-semibold text-white" style={{ background: a.color }}>
                            {a.shortCode}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-navy">{a.title}</span>
                            <span className="block truncate text-xs text-muted-foreground">{dateFmt.format(a.dueAt)}</span>
                          </span>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {a.started}/{a.enrolled} élève(s)
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>À faire</CardTitle>
                <CardDescription>Les points à compléter dans votre organisation.</CardDescription>
              </CardHeader>
              <CardContent>
                {emptyClasses.length === 0 && unclassed.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">Tout est en ordre : chaque classe a au moins une matière.</p>
                ) : (
                  <ul className="grid grid-cols-1 gap-2 text-sm">
                    {emptyClasses.slice(0, 5).map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
                        <span className="min-w-0 truncate">
                          <strong className="font-medium text-navy">{c.label}</strong>
                          <span className="text-muted-foreground"> n&apos;a pas encore de matière</span>
                        </span>
                        <Link href="/prof/matieres" className="shrink-0 text-xs font-medium text-brand hover:underline">Ajouter</Link>
                      </li>
                    ))}
                    {unclassed.slice(0, 5).map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
                        <span className="min-w-0 truncate">
                          <strong className="font-medium text-navy">{s.name}</strong>
                          <span className="text-muted-foreground"> n&apos;est rattachée à aucune classe</span>
                        </span>
                        <Link href={`/prof/matieres/${s.id}`} className="shrink-0 text-xs font-medium text-brand hover:underline">Modifier</Link>
                      </li>
                    ))}
                  </ul>
                )}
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
