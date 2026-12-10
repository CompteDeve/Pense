import "server-only";
import { getLatestAdvice, getSubjectInsights, type SubjectSummary } from "@/lib/stats";
import type { InsightSubject } from "@/components/prof/class-insights";

export async function buildInsightSubjects(subjects: Pick<SubjectSummary, "id" | "name" | "level" | "color">[]): Promise<InsightSubject[]> {
  const ids = subjects.map((s) => s.id);
  const [insights, advice] = await Promise.all([getSubjectInsights(ids), getLatestAdvice(ids)]);
  return subjects.map((s) => ({
    id: s.id,
    name: s.name,
    level: s.level,
    color: s.color,
    insights: insights.get(s.id)!,
    advice: advice.get(s.id) ?? null,
  }));
}
