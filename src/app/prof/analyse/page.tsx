import type { Metadata } from "next";
import Link from "next/link";
import { requireTeacher } from "@/lib/auth/session";
import { getSubjectSummaries } from "@/lib/stats";
import { buildInsightSubjects } from "@/lib/teacher-data";
import { PageHeader } from "@/components/prof/page-parts";
import { AnalysisPicker } from "@/components/prof/analysis-picker";
import { SubjectAnalysis } from "@/components/prof/subject-analysis";
import { Button } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Analyse de la classe") };
}

export default async function AnalysisPage({ searchParams }: { searchParams: Promise<{ matiere?: string }> }) {
  const teacher = await requireTeacher();
  const t = await getT();
  const { matiere } = await searchParams;
  const subjects = await getSubjectSummaries(teacher.id);
  const insightSubjects = await buildInsightSubjects(subjects);
  // Par défaut : la matière demandée, sinon la première avec des réponses d'élèves
  const selected =
    insightSubjects.find((s) => s.id === matiere) ?? insightSubjects.find((s) => s.insights.activeStudents > 0) ?? insightSubjects[0];

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader
        title={t("Analyse de la classe")}
        description={t("Ce que vos élèves n'ont pas compris, qui aider, et quoi revoir demain.")}
      />
      {!selected ? (
        <div className="rounded-xl border border-dashed border-input bg-white px-6 py-16 text-center">
          <p className="font-semibold text-navy">{t("Pas encore de matière à analyser")}</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            {t("Créez une matière et donnez des devoirs : Pensa analysera ici les réponses de vos élèves.")}
          </p>
          <Button asChild className="mt-6">
            <Link href="/prof/matieres">{t("Mes matières")}</Link>
          </Button>
        </div>
      ) : (
        <>
          <AnalysisPicker
            value={selected.id}
            subjects={subjects.map((s) => ({ id: s.id, label: `${s.name} — ${s.level}` }))}
          />
          <SubjectAnalysis
            key={selected.id}
            subject={selected}
            enrolled={subjects.find((s) => s.id === selected.id)?.students ?? 0}
          />
        </>
      )}
    </div>
  );
}
