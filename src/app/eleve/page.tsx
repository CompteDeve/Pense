import type { Metadata } from "next";
import { asc, eq, sql } from "drizzle-orm";
import { BookOpenIcon, ConstructionIcon } from "lucide-react";
import { db, schema } from "@/lib/db";
import { requireStudent } from "@/lib/auth/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { JoinForm } from "./join-form";

export const metadata: Metadata = { title: "Mon espace" };

export default async function StudentHome() {
  const student = await requireStudent();
  const subjects = await db
    .select({
      id: schema.subjects.id,
      name: schema.subjects.name,
      level: schema.subjects.level,
      color: schema.subjects.color,
      teacher: schema.users.username,
      resources: sql<number>`(select count(*) from resources r where r.subject_id = "subjects"."id")`.mapWith(Number),
      assignments: sql<number>`(select count(*) from assignments a where a.subject_id = "subjects"."id")`.mapWith(Number),
    })
    .from(schema.enrollments)
    .innerJoin(schema.subjects, eq(schema.subjects.id, schema.enrollments.subjectId))
    .innerJoin(schema.users, eq(schema.users.id, schema.subjects.teacherId))
    .where(eq(schema.enrollments.studentId, student.id))
    .orderBy(asc(schema.subjects.name));

  return (
    <div className="grid grid-cols-1 gap-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-navy">Salut, {student.username} 👋</h1>
        <p className="mt-1 text-muted-foreground">Rejoignez une matière avec le code donné par votre professeur.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Rejoindre une matière</CardTitle>
          <CardDescription>Le code ressemble à MAT-7K3QX9.</CardDescription>
        </CardHeader>
        <CardContent>
          <JoinForm />
        </CardContent>
      </Card>

      <section className="grid grid-cols-1 gap-4">
        <h2 className="text-lg font-bold text-navy">Mes matières ({subjects.length})</h2>
        {subjects.length === 0 ? (
          <p className="text-sm text-muted-foreground">Vous n&apos;avez encore rejoint aucune matière.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {subjects.map((s) => (
              <div key={s.id} className="flex items-center gap-4 rounded-2xl border border-border bg-white p-4">
                <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: s.color }}>
                  <BookOpenIcon className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-navy">
                    {s.name} <span className="font-normal text-muted-foreground">· {s.level}</span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {s.teacher} · {s.resources} cours · {s.assignments} devoirs
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-secondary/60 p-5 text-sm">
        <ConstructionIcon className="mt-0.5 size-5 shrink-0 text-primary" />
        <p>
          <span className="font-semibold text-navy">L&apos;espace élève complet arrive bientôt :</span> lire les cours, faire les
          devoirs avec le tuteur à indices et voir ses progrès.
        </p>
      </div>
    </div>
  );
}
