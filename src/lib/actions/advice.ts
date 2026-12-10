"use server";

import { revalidatePath } from "next/cache";
import { db, schema } from "@/lib/db";
import { requireTeacher } from "@/lib/auth/session";
import { generateTeachingAdvice } from "@/lib/ai";
import { getSubjectInsights } from "@/lib/stats";
import { getOwnedSubject } from "./subjects";

export async function generateAdviceAction(subjectId: string): Promise<{ error?: string }> {
  const teacher = await requireTeacher();
  const subject = await getOwnedSubject(subjectId, teacher.id);
  if (!subject) return { error: "Matière introuvable." };

  const insights = (await getSubjectInsights([subject.id])).get(subject.id)!;
  if (!insights.activeStudents) {
    return { error: "Pas encore de travail d'élève dans cette matière : l'IA n'a rien à analyser." };
  }

  const advice = await generateTeachingAdvice({ subjectName: subject.name, level: subject.level, insights });
  await db.insert(schema.aiAdvice).values({ subjectId: subject.id, content: advice.content, source: advice.source });
  revalidatePath("/prof");
  revalidatePath(`/prof/matieres/${subject.id}`);
  return {};
}
