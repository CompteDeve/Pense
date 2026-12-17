import type { Metadata } from "next";
import Link from "next/link";
import { requireTeacher } from "@/lib/auth/session";
import { countDistinctStudents, getChapterBreakdown, getHandInCounts, getSubjectSummaries } from "@/lib/stats";
import { getClassOptions, getTeacherLevels } from "@/lib/school";
import { ClassesPerLevelChart, SubjectsPerClassChart } from "@/components/prof/school-charts";
import { StudentsPerClassChart, StudentsPerLevelChart, StudentsPerSubjectList } from "@/components/prof/students-charts";
import { buildInsightSubjects } from "@/lib/teacher-data";
import { ChartLegend, SubjectsChart } from "@/components/prof/subjects-chart";
import { ChaptersDonutPicker } from "@/components/prof/chapters-donut";
import { KpiStrip, PageHeader } from "@/components/prof/page-parts";
import { SubjectFormDialog } from "@/components/prof/subject-form-dialog";
import { SubjectsTable } from "@/components/prof/subjects-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Rich } from "@/components/rich-text";
import { getI18n, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Tableau de bord") };
}

function greeting() {
  const h = Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hour12: false, timeZone: process.env.TZ ?? "Europe/Paris" }).format(new Date()));
  return h >= 18 || h < 5 ? "Bonsoir" : "Bonjour";
}

export default async function DashboardPage() {
  const teacher = await requireTeacher();
  const { t, intl } = await getI18n();
  const subjects = await getSubjectSummaries(teacher.id);
  const [studentCount, insightSubjects, chapterSlices, levels, classOptions, handIn] = await Promise.all([
    countDistinctStudents(subjects.map((s) => s.id)),
    buildInsightSubjects(subjects),
    getChapterBreakdown(teacher.id),
    getTeacherLevels(teacher.id),
    getClassOptions(teacher.id),
    getHandInCounts(teacher.id),
  ]);
  const allClasses = levels.flatMap((l) => l.classes.map((c) => ({ ...c, levelLabel: l.label, levelShort: l.short, color: l.color })));
  const classById = new Map(allClasses.map((c) => [c.id, c]));
  // Pour le tableau : la classe et le niveau de chaque matière
  const tableRows = subjects.map((s) => {
    const c = s.classId ? classById.get(s.classId) : undefined;
    return { ...s, className: c?.label ?? s.level, levelName: c?.levelShort ?? null };
  });

  const totals = subjects.reduce(
    (acc, s) => ({
      resources: acc.resources + s.resources,
      assignments: acc.assignments + s.assignments,
      exercises: acc.exercises + s.exercises,
    }),
    { resources: 0, assignments: 0, exercises: 0 },
  );
  // Analyse : seulement l'essentiel sur le tableau de bord
  const allInsights = insightSubjects.map((s) => s.insights);
  const attemptsTotal = allInsights.reduce((n, i) => n + i.attempts, 0);
  const topError = allInsights.flatMap((i) => i.errors).sort((a, b) => b.students - a.students || b.percent - a.percent)[0];
  const analysis = {
    successRate: attemptsTotal
      ? Math.round(allInsights.reduce((n, i) => n + (i.successRate ?? 0) * i.attempts, 0) / attemptsTotal)
      : null,
    needHelp: new Set(allInsights.flatMap((i) => i.needHelp.map((s) => s.studentId))).size,
    topError: topError?.tag ?? null,
  };
  const today = new Intl.DateTimeFormat(intl, { weekday: "long", day: "numeric", month: "long" }).format(new Date());

  const schoolSection =
    levels.length === 0 ? null : (
      <>
            <section className="grid grid-cols-1 gap-4">
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <Card className="min-w-0">
                  <CardHeader>
                    <CardTitle>{t("Classes par niveau")}</CardTitle>
                    <CardDescription>{t("Le nombre de classes créées dans chaque niveau.")}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ClassesPerLevelChart
                      data={levels.map((l) => ({ short: l.short, label: l.label, color: l.color, classes: l.classes.length }))}
                    />
                  </CardContent>
                </Card>
                <Card className="min-w-0">
                  <CardHeader>
                    <CardTitle>{t("Matières par classe")}</CardTitle>
                    <CardDescription>{t("Le nombre de matières rattachées à chaque classe.")}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {allClasses.length === 0 ? (
                      <p className="py-10 text-center text-sm text-muted-foreground">{t("Aucune classe pour le moment.")}</p>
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
        title={t("{hello}, {name}", { hello: t(greeting()), name: teacher.username })}
        description={t("Voici le résumé de vos classes.")}
      />


      {subjects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-input bg-white px-6 py-16 text-center">
          <h2 className="text-lg font-semibold text-navy">{t("Créez votre première matière")}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            <Rich
              text={t("Chaque matière reçoit un <b>code unique</b>. Partagez-le avec vos élèves pour qu'ils rejoignent votre cours, voient vos supports et fassent vos devoirs.")}
            />
          </p>
          <div className="mt-6 flex justify-center">
            {classOptions.length === 0 ? (
              <Button asChild>
                <Link href="/prof/niveaux">{t("Créer un niveau et une classe")}</Link>
              </Button>
            ) : (
              <SubjectFormDialog classOptions={classOptions} trigger={<Button>{t("Créer une matière")}</Button>} />
            )}
          </div>
        </div>
      ) : null}
      {subjects.length === 0 && schoolSection}
      {subjects.length > 0 && (
        <>
          <KpiStrip
            items={[
              { label: t("Niveaux"), value: levels.length, hint: t("Sur 4 possibles") },
              { label: t("Classes"), value: allClasses.length, hint: t("Dans tous vos niveaux") },
              { label: t("Matières"), value: subjects.length, hint: t("Chacune avec son code unique") },
              { label: t("Élèves"), value: studentCount, hint: t("Élèves différents inscrits") },
              { label: t("Cours déposés"), value: totals.resources, hint: t("PDF, Word, vidéos, liens…") },
              { label: t("Devoirs"), value: totals.assignments, hint: t("{n} exercice(s) au total", { n: totals.exercises }) },
              { label: t("Devoirs rendus"), value: handIn.handedIn, hint: t("Dont {n} en retard", { n: handIn.late }) },
              { label: t("Devoirs non rendus"), value: handIn.missing, hint: t("Dont {n} après la date limite", { n: handIn.overdue }) },
            ]}
          />

          {schoolSection}

          <section className="grid grid-cols-1 gap-4" data-testid="students-section">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-navy">{t("Vos élèves")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("Combien d'élèves dans chaque niveau, chaque classe et chaque matière.")}</p>
            </div>
            {levels.length > 0 && (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <Card className="min-w-0">
                  <CardHeader>
                    <CardTitle>{t("Élèves par niveau")}</CardTitle>
                    <CardDescription>{t("Un élève inscrit dans plusieurs matières d'un niveau compte une seule fois.")}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <StudentsPerLevelChart total={studentCount} data={levels.map((l) => ({ label: l.label, color: l.color, students: l.students }))} />
                  </CardContent>
                </Card>
                <Card className="min-w-0">
                  <CardHeader>
                    <CardTitle>{t("Élèves par classe")}</CardTitle>
                    <CardDescription>{t("Le nombre d'élèves inscrits dans les matières de chaque classe.")}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {allClasses.length === 0 ? (
                      <p className="py-10 text-center text-sm text-muted-foreground">{t("Aucune classe pour le moment.")}</p>
                    ) : (
                      <StudentsPerClassChart data={allClasses.map((c) => ({ label: c.label, level: c.levelLabel, color: c.color, students: c.students }))} />
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>{t("Élèves par matière")}</CardTitle>
                <CardDescription>{t("Les matières avec le plus d'élèves en premier.")}</CardDescription>
              </CardHeader>
              <CardContent>
                <StudentsPerSubjectList data={tableRows.map((s) => ({ id: s.id, name: s.name, className: s.className, color: s.color, students: s.students }))} />
              </CardContent>
            </Card>
          </section>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-4">
              <div className="grid grid-cols-1 gap-1.5">
                <CardTitle>{t("Vos matières")}</CardTitle>
                <CardDescription>
                  {t("Les plus récentes en premier. Partagez le code d'invitation avec vos élèves pour qu'ils rejoignent la matière.")}
                </CardDescription>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/prof/matieres">{t("Tout voir")}</Link>
              </Button>
            </CardHeader>
            <CardContent className="px-2">
              <SubjectsTable rows={tableRows} />
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>{t("Vue d'ensemble")}</CardTitle>
                <CardDescription>{t("Élèves, cours et devoirs par matière. Survolez ou touchez une barre pour voir le nom de la matière.")}</CardDescription>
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
                <CardTitle>{t("Cours par chapitre")}</CardTitle>
                <CardDescription>{t("Le nombre de cours dans chaque chapitre de la matière.")}</CardDescription>
              </CardHeader>
              <CardContent>
                <ChaptersDonutPicker
                  subjects={subjects.map((s) => ({ id: s.id, name: s.name, level: s.level, shortCode: s.shortCode }))}
                  slices={chapterSlices}
                />
              </CardContent>
            </Card>
          </div>


          <Card className="min-w-0" data-testid="analysis-summary">
            <CardHeader className="flex-row items-start justify-between gap-4">
              <div className="grid grid-cols-1 gap-1.5">
                <CardTitle>{t("Analyse de la classe")}</CardTitle>
                <CardDescription>{t("L'essentiel en chiffres. Le détail par élève et par devoir est sur la page d'analyse.")}</CardDescription>
              </div>
              <Button asChild variant="outline" size="sm" className="shrink-0">
                <Link href="/prof/analyse">{t("Voir l'analyse")}</Link>
              </Button>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3">
                <div className="bg-white px-4 py-3">
                  <dt className="text-sm text-muted-foreground">{t("Réussite moyenne")}</dt>
                  <dd className="mt-1 text-2xl font-semibold text-navy tabular-nums">{analysis.successRate === null ? "—" : `${analysis.successRate} %`}</dd>
                </div>
                <div className="bg-white px-4 py-3">
                  <dt className="text-sm text-muted-foreground">{t("Élèves à aider")}</dt>
                  <dd className="mt-1 text-2xl font-semibold text-navy tabular-nums">{analysis.needHelp}</dd>
                </div>
                <div className="min-w-0 bg-white px-4 py-3">
                  <dt className="text-sm text-muted-foreground">{t("Erreur la plus fréquente")}</dt>
                  <dd className="mt-1 truncate text-base font-semibold text-navy" title={analysis.topError ?? undefined}>
                    {analysis.topError ?? t("Aucune")}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
