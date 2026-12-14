import type { Metadata } from "next";
import { asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireStudent } from "@/lib/auth/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { JoinForm } from "./join-form";
import { PageHeader } from "@/components/prof/page-parts";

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
      <PageHeader title={`Bonjour, ${student.username}`} description="Rejoignez une matière avec le code donné par votre professeur." />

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
        <h2 className="text-lg font-semibold tracking-tight text-navy">
          Mes matières <span className="font-normal text-muted-foreground">({subjects.length})</span>
        </h2>
        {subjects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-input bg-white px-6 py-10 text-center text-sm text-muted-foreground">
            Vous n&apos;avez encore rejoint aucune matière.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {subjects.map((s) => (
              <div key={s.id} className="relative flex items-center gap-4 overflow-hidden rounded-xl border border-border bg-white p-4 pl-5">
                <span className="absolute inset-y-0 left-0 w-1" style={{ background: s.color }} aria-hidden />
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

      <div className="rounded-xl border-l-2 border-primary bg-white p-5 text-sm">
        <p>
          <span className="font-semibold text-navy">L&apos;espace élève complet arrive bientôt :</span> lire les cours, faire les
          devoirs avec le tuteur à indices et voir ses progrès.
        </p>
      </div>
    </div>
  );
}
