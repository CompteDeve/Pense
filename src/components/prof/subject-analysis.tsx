import Link from "next/link";
import { getAssignmentStats } from "@/lib/stats";
import { ClassInsights, type InsightSubject } from "@/components/prof/class-insights";
import { KpiStrip } from "@/components/prof/page-parts";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn, formatDate } from "@/lib/utils";
import { getI18n } from "@/lib/i18n/server";

function Meter({ value }: { value: number | null }) {
  if (value === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="flex items-center gap-2.5">
      <span className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-muted sm:w-24" aria-hidden>
        <span
          className={cn("block h-full rounded-full", value >= 75 ? "bg-emerald-500" : value >= 50 ? "bg-primary" : "bg-red-500")}
          style={{ width: `${value}%` }}
        />
      </span>
      <span className="font-medium text-navy tabular-nums">{value} %</span>
    </span>
  );
}

/** Analyse détaillée d'une matière : chiffres clés, erreurs, conseil de l'IA, résultats par élève et par devoir. */
export async function SubjectAnalysis({ subject, enrolled }: { subject: InsightSubject; enrolled: number }) {
  const { t, intl } = await getI18n();
  const assignments = await getAssignmentStats(subject.id);
  const { insights } = subject;
  const helpIds = new Set(insights.needHelp.map((s) => s.studentId));
  const autoIds = new Set(insights.autonomous.map((s) => s.studentId));

  return (
    <div className="grid grid-cols-1 gap-6" data-testid="subject-analysis">
      <KpiStrip
        items={[
          { label: t("Élèves actifs"), value: `${insights.activeStudents}/${enrolled}`, hint: t("Ont fait au moins un exercice") },
          { label: t("Réussite"), value: insights.successRate === null ? "—" : `${insights.successRate} %`, hint: t("Réponses justes") },
          { label: t("Indices par exercice"), value: insights.avgHints === null ? "—" : String(insights.avgHints), hint: t("En moyenne") },
          { label: t("Élèves à aider"), value: insights.needHelp.length, hint: t("{n} exercice(s) faits au total", { n: insights.attempts }) },
        ]}
      />

      <ClassInsights subjects={[subject]} showPicker={false} detailed />

      {insights.students.length > 0 && (
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>{t("Résultats par élève")}</CardTitle>
            <CardDescription>{t("Les élèves les plus en difficulté en premier.")}</CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm" data-testid="students-table">
                <thead>
                  <tr className="border-b border-border text-start text-xs text-muted-foreground">
                    <th className="px-6 py-2 text-start font-medium">{t("Élève")}</th>
                    <th className="px-3 py-2 text-start font-medium">{t("Exercices faits")}</th>
                    <th className="px-3 py-2 text-start font-medium">{t("Réussite")}</th>
                    <th className="px-3 py-2 text-start font-medium">{t("Indices par exercice")}</th>
                    <th className="px-6 py-2 text-end font-medium">{t("Statut")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {insights.students.map((s) => (
                    <tr key={s.studentId}>
                      <td className="px-6 py-3">
                        <span className="flex items-center gap-3">
                          <Avatar name={s.username} className="size-7 bg-secondary text-navy" />
                          <span className="truncate font-medium text-navy">{s.username}</span>
                        </span>
                      </td>
                      <td className="px-3 py-3 tabular-nums">{s.attempts}</td>
                      <td className="px-3 py-3">
                        <Meter value={s.successRate} />
                      </td>
                      <td className="px-3 py-3 tabular-nums">{s.avgHints}</td>
                      <td className="px-6 py-3 text-end">
                        {helpIds.has(s.studentId) ? (
                          <Badge variant="danger">{t("À aider")}</Badge>
                        ) : autoIds.has(s.studentId) ? (
                          <Badge variant="success">{t("Autonome")}</Badge>
                        ) : (
                          <Badge variant="soft">{t("En progrès")}</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>{t("Résultats par devoir")}</CardTitle>
          <CardDescription>{t("Combien d'élèves ont rendu chaque devoir, et avec quelle réussite.")}</CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          {assignments.length === 0 ? (
            <p className="px-6 text-sm text-muted-foreground">{t("Aucun devoir dans cette matière pour le moment.")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm" data-testid="assignments-table">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-6 py-2 text-start font-medium">{t("Devoir")}</th>
                    <th className="px-3 py-2 text-start font-medium">{t("Date limite")}</th>
                    <th className="px-3 py-2 text-start font-medium">{t("Rendus")}</th>
                    <th className="px-3 py-2 text-start font-medium">{t("Réussite")}</th>
                    <th className="px-6 py-2 text-end font-medium">{t("Indices par exercice")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {assignments.map((a) => (
                    <tr key={a.id}>
                      <td className="px-6 py-3">
                        <Link href={`/prof/matieres/${subject.id}?onglet=devoirs`} className="font-medium text-navy hover:underline">
                          {a.title}
                        </Link>
                        <span className="block text-xs text-muted-foreground">{t("{n} exercice(s)", { n: a.exercises })}</span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-muted-foreground">{a.dueAt ? formatDate(a.dueAt, false, intl) : "—"}</td>
                      <td className="px-3 py-3 whitespace-nowrap tabular-nums">
                        <span className="font-medium text-navy">
                          {a.handedIn}/{a.enrolled}
                        </span>
                        {a.late > 0 && <span className="ms-1.5 text-xs text-amber-700">{t("dont {n} en retard", { n: a.late })}</span>}
                      </td>
                      <td className="px-3 py-3">
                        <Meter value={a.successRate} />
                      </td>
                      <td className="px-6 py-3 text-end tabular-nums">{a.avgHints ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
