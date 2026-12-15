import type { Metadata } from "next";
import { asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireStudent } from "@/lib/auth/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { JoinForm } from "./join-form";
import { PageHeader } from "@/components/prof/page-parts";
import { getT } from "@/lib/i18n/server";
import { translateClassText } from "@/lib/levels";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Mon espace") };
}

export default async function StudentHome() {
  const student = await requireStudent();
  const t = await getT();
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
      <PageHeader title={t("Salut, {name}", { name: student.username })} description={t("Rejoignez une matière avec le code donné par votre professeur.")} />

      <Card>
        <CardHeader>
          <CardTitle>{t("Rejoindre une matière")}</CardTitle>
          <CardDescription>{t("Le code ressemble à MAT-7K3QX9.")}</CardDescription>
        </CardHeader>
        <CardContent>
          <JoinForm />
        </CardContent>
      </Card>

      <section className="grid grid-cols-1 gap-4">
        <h2 className="text-lg font-semibold tracking-tight text-navy">
          {t("Mes matières")} <span className="font-normal text-muted-foreground">({subjects.length})</span>
        </h2>
        {subjects.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("Vous n'avez encore rejoint aucune matière.")}</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {subjects.map((s) => (
              <div key={s.id} className="relative flex items-center gap-4 overflow-hidden rounded-xl border border-border bg-white p-4 ps-5">
                <span className="absolute inset-y-0 start-0 w-1" style={{ background: s.color }} aria-hidden />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-navy">
                    {s.name} <span className="font-normal text-muted-foreground">· {translateClassText(s.level, t)}</span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {s.teacher} · {t("{n} cours", { n: s.resources })} · {t("{n} devoirs", { n: s.assignments })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="rounded-xl border-s-2 border-primary bg-white p-5 text-sm">
        <p>
          <span className="font-semibold text-navy">{t("L'espace élève complet arrive bientôt :")}</span>{" "}
          {t("lire les cours, faire les devoirs avec le tuteur à indices et voir ses progrès.")}
        </p>
      </div>
    </div>
  );
}
