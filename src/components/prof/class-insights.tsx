"use client";

import { useState, useTransition } from "react";
import { AlertTriangleIcon, Loader2Icon, RefreshCwIcon, SparklesIcon, StarIcon, UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { generateAdviceAction } from "@/lib/actions/advice";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/select";
import { cn, formatDate } from "@/lib/utils";
import type { SubjectInsights } from "@/lib/stats";

export type InsightSubject = {
  id: string;
  name: string;
  level: string;
  color: string;
  insights: SubjectInsights;
  advice: { content: string; source: string; createdAt: Date } | null;
};

export function ClassInsights({ subjects, showPicker = true }: { subjects: InsightSubject[]; showPicker?: boolean }) {
  const firstWithData = subjects.find((s) => s.insights.activeStudents > 0) ?? subjects[0];
  const [selectedId, setSelectedId] = useState(firstWithData?.id);
  const subject = subjects.find((s) => s.id === selectedId) ?? subjects[0];
  const [pending, startTransition] = useTransition();

  if (!subject) return null;
  const { insights, advice } = subject;
  const hasData = insights.activeStudents > 0;

  function generate() {
    startTransition(async () => {
      const res = await generateAdviceAction(subject.id);
      if (res.error) toast.error(res.error);
      else toast.success("Nouveau conseil prêt !");
    });
  }

  return (
    <div className="grid grid-cols-1 gap-5">
      {showPicker && subjects.length > 1 && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-muted-foreground">Matière analysée :</span>
          <NativeSelect value={subject.id} onChange={(e) => setSelectedId(e.target.value)} className="h-9 w-auto max-w-full min-w-0 sm:min-w-56">
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {s.level}
              </option>
            ))}
          </NativeSelect>
          <Badge variant="soft">
            <UsersIcon /> {insights.activeStudents} élève(s) actif(s)
          </Badge>
        </div>
      )}

      {!hasData ? (
        <Card className="items-center py-12 text-center">
          <CardContent className="max-w-md">
            <span className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
              <SparklesIcon className="size-5" />
            </span>
            <p className="mt-4 font-semibold text-navy">Pas encore de données pour {subject.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Dès que vos élèves feront les devoirs, Pensa affichera ici leurs erreurs fréquentes, les élèves à aider et un conseil de l&apos;IA.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          {/* Erreurs */}
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangleIcon className="size-4.5 text-amber-500" /> Erreurs fréquentes de la classe
              </CardTitle>
              <CardDescription>Part des élèves actifs qui ont fait chaque erreur.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4">
              {insights.errors.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aucune erreur répétée. Bravo à la classe !</p>
              ) : (
                insights.errors.slice(0, 5).map((e, i) => (
                  <div key={e.tag}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                      <span className={cn("font-medium", i === 0 ? "text-navy" : "text-foreground")}>
                        {i === 0 && <span className="mr-1.5">📌</span>}
                        {e.tag}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        <span className="text-base font-bold text-navy">{e.percent} %</span>
                        <span className="text-muted-foreground"> · {e.students}/{insights.activeStudents}</span>
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-secondary">
                      <div
                        className={cn("h-full rounded-full", e.percent >= 50 ? "bg-navy" : e.percent >= 25 ? "bg-primary" : "bg-sky")}
                        style={{ width: `${e.percent}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Conseil IA */}
          <Card className="relative overflow-hidden border-0 bg-navy text-white">
            <div className="absolute -top-16 -right-16 size-48 rounded-full bg-primary/40 blur-3xl" />
            <CardHeader className="relative">
              <CardTitle className="flex items-center gap-2 text-white">
                <SparklesIcon className="size-4.5 text-sky" /> Conseil de l&apos;IA pour demain
              </CardTitle>
              <CardDescription className="text-blue-100/60">
                {advice
                  ? `${advice.source === "ia" ? "Généré par l'IA" : "Généré sans IA (aucune clé API)"} · ${formatDate(advice.createdAt, true)}`
                  : "Pensa analyse les erreurs et vous dit quoi revoir."}
              </CardDescription>
            </CardHeader>
            <CardContent className="relative grid flex-1 content-between gap-5">
              <p className="text-sm leading-relaxed whitespace-pre-line text-blue-50">
                {advice ? advice.content : "Cliquez sur le bouton pour obtenir un conseil adapté à votre classe."}
              </p>
              <Button onClick={generate} disabled={pending} className="w-full bg-white text-navy hover:bg-blue-50">
                {pending ? <Loader2Icon className="animate-spin" /> : advice ? <RefreshCwIcon /> : <SparklesIcon />}
                {pending ? "Analyse en cours…" : advice ? "Nouveau conseil" : "Obtenir un conseil"}
              </Button>
            </CardContent>
          </Card>

          {/* Élèves à aider */}
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-red-500" /> Élèves qui ont besoin d&apos;aide
              </CardTitle>
              <CardDescription>Beaucoup d&apos;indices utilisés ou peu de réussite.</CardDescription>
            </CardHeader>
            <CardContent>
              {insights.needHelp.length === 0 ? (
                <p className="text-sm text-muted-foreground">Personne n&apos;est en difficulté pour l&apos;instant. 🎉</p>
              ) : (
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {insights.needHelp.slice(0, 8).map((s) => (
                    <li key={s.studentId} className="flex items-center gap-3 rounded-xl border border-red-100 bg-red-50/50 p-3">
                      <Avatar name={s.username} className="bg-red-100 text-red-700" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy">{s.username}</p>
                        <p className="truncate text-xs text-red-700/80">{s.reason}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Autonomes */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <StarIcon className="size-4.5 text-emerald-500" /> Élèves autonomes
              </CardTitle>
              <CardDescription>Réussite sans (presque) aucun indice.</CardDescription>
            </CardHeader>
            <CardContent>
              {insights.autonomous.length === 0 ? (
                <p className="text-sm text-muted-foreground">Pas encore d&apos;élève autonome.</p>
              ) : (
                <ul className="grid grid-cols-1 gap-2">
                  {insights.autonomous.slice(0, 5).map((s) => (
                    <li key={s.studentId} className="flex items-center gap-3">
                      <Avatar name={s.username} className="size-8 bg-emerald-50 text-emerald-700" />
                      <span className="flex-1 truncate text-sm font-medium">{s.username}</span>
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
