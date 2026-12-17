"use client";

import { useState, useTransition } from "react";
import { Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { generateAdviceAction } from "@/lib/actions/advice";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/select";
import { cn, formatDate } from "@/lib/utils";
import type { SubjectInsights } from "@/lib/stats";
import { useI18n } from "@/lib/i18n/client";

export type InsightSubject = {
  id: string;
  name: string;
  level: string;
  color: string;
  insights: SubjectInsights;
  advice: { content: string; source: string; createdAt: Date } | null;
};

/** `detailed` : page d'analyse, toutes les erreurs et tous les élèves (pas seulement les premiers). */
export function ClassInsights({ subjects, showPicker = true, detailed = false }: { subjects: InsightSubject[]; showPicker?: boolean; detailed?: boolean }) {
  const firstWithData = subjects.find((s) => s.insights.activeStudents > 0) ?? subjects[0];
  const [selectedId, setSelectedId] = useState(firstWithData?.id);
  const subject = subjects.find((s) => s.id === selectedId) ?? subjects[0];
  const [pending, startTransition] = useTransition();
  const { t, intl } = useI18n();

  if (!subject) return null;
  const { insights, advice } = subject;
  const hasData = insights.activeStudents > 0;

  function generate() {
    startTransition(async () => {
      const res = await generateAdviceAction(subject.id);
      if (res.error) toast.error(t(res.error));
      else toast.success(t("Nouveau conseil prêt !"));
    });
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      {showPicker && subjects.length > 1 && (
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="insight-subject" className="text-sm text-muted-foreground">
            {t("Matière analysée :")}
          </label>
          <NativeSelect
            id="insight-subject"
            value={subject.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="h-9 w-auto max-w-full min-w-0 sm:min-w-56"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {s.level}
              </option>
            ))}
          </NativeSelect>
          <Badge variant="soft">{t("{n} élève(s) actif(s)", { n: insights.activeStudents })}</Badge>
        </div>
      )}

      {!hasData ? (
        <div className="rounded-xl border border-dashed border-input bg-white px-6 py-12 text-center">
          <p className="font-semibold text-navy">{t("Pas encore de données pour {name}", { name: subject.name })}</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            {t("Dès que vos élèves feront les devoirs, Pensa affichera ici leurs erreurs fréquentes, les élèves à aider et un conseil de l'IA.")}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {/* Erreurs fréquentes */}
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>{t("Erreurs fréquentes de la classe")}</CardTitle>
              <CardDescription>{t("Part des élèves actifs qui ont fait chaque erreur.")}</CardDescription>
            </CardHeader>
            <CardContent>
              {insights.errors.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("Aucune erreur répétée. Bravo à la classe !")}</p>
              ) : (
                <ol className="grid grid-cols-1 gap-4">
                  {insights.errors.slice(0, detailed ? 20 : 5).map((e, i) => (
                    <li key={e.tag}>
                      <div className="mb-2 flex items-start justify-between gap-3 text-sm">
                        <span className="flex min-w-0 gap-2.5">
                          <span className="pt-px font-mono text-xs text-muted-foreground tabular-nums">{i + 1}.</span>
                          <span className={cn("", i === 0 ? "font-semibold text-navy" : "text-foreground")}>{e.tag}</span>
                        </span>
                        <span className="shrink-0 tabular-nums">
                          <span className="font-semibold text-navy">{e.percent} %</span>
                          <span className="text-muted-foreground"> · {e.students}/{insights.activeStudents}</span>
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn("h-full rounded-full", e.percent >= 50 ? "bg-navy" : e.percent >= 25 ? "bg-primary" : "bg-sky")}
                          style={{ width: `${e.percent}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          {/* Conseil IA */}
          <Card className="border-navy bg-navy text-white">
            <CardHeader>
              <CardTitle className="text-white">{t("Conseil de l'IA pour demain")}</CardTitle>
              <CardDescription className="text-blue-100/60">
                {advice
                  ? `${advice.source === "ia" ? t("Généré par l'IA") : t("Généré sans IA (aucune clé API)")} · ${formatDate(advice.createdAt, true, intl)}`
                  : t("Pensa analyse les erreurs et vous dit quoi revoir.")}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid flex-1 content-between gap-5">
              <p className="text-sm leading-relaxed whitespace-pre-line text-blue-50">
                {advice ? advice.content : t("Cliquez sur le bouton pour obtenir un conseil adapté à votre classe.")}
              </p>
              <Button onClick={generate} disabled={pending} className="w-full bg-white text-navy hover:bg-blue-50">
                {pending && <Loader2Icon className="animate-spin" />}
                {pending ? t("Analyse en cours…") : advice ? t("Nouveau conseil") : t("Obtenir un conseil")}
              </Button>
            </CardContent>
          </Card>

          {/* Élèves à aider */}
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>{t("Élèves qui ont besoin d'aide")}</CardTitle>
              <CardDescription>{t("Beaucoup d'indices utilisés ou peu de réussite.")}</CardDescription>
            </CardHeader>
            <CardContent>
              {insights.needHelp.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("Personne n'est en difficulté pour l'instant.")}</p>
              ) : (
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {insights.needHelp.slice(0, detailed ? 50 : 8).map((s) => (
                    <li key={s.studentId} className="flex items-center gap-3 rounded-lg border border-border p-3">
                      <Avatar name={s.username} className="size-8 bg-red-50 text-red-700" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy">{s.username}</p>
                        <p className="truncate text-xs text-muted-foreground">{s.reason}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Élèves autonomes */}
          <Card>
            <CardHeader>
              <CardTitle>{t("Élèves autonomes")}</CardTitle>
              <CardDescription>{t("Réussite sans (presque) aucun indice.")}</CardDescription>
            </CardHeader>
            <CardContent>
              {insights.autonomous.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("Pas encore d'élève autonome.")}</p>
              ) : (
                <ul className="grid grid-cols-1 divide-y divide-border">
                  {insights.autonomous.slice(0, detailed ? 50 : 5).map((s) => (
                    <li key={s.studentId} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                      <Avatar name={s.username} className="size-8 bg-emerald-50 text-emerald-700" />
                      <span className="flex-1 truncate text-sm font-medium text-navy">{s.username}</span>
                      <Badge variant="success">{s.successRate} %</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
