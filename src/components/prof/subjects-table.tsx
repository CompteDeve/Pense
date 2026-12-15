"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { SubjectCodeChip } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/utils";

export type SubjectRow = {
  id: string;
  name: string;
  level: string;
  color: string;
  code: string;
  shortCode: string;
  createdAt: Date;
  students: number;
  chapters: number;
  resources: number;
  assignments: number;
  successRate: number | null;
};

export const PAGE_SIZE = 10;

/** Flèches « précédentes / suivantes » : on voit toujours 10 matières au maximum. */
function Pager({ page, pages, total, onChange }: { page: number; pages: number; total: number; onChange: (p: number) => void }) {
  if (total <= PAGE_SIZE) return null;
  const from = page * PAGE_SIZE + 1;
  const to = Math.min(total, (page + 1) * PAGE_SIZE);
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground tabular-nums">
        {from}–{to} sur {total}
      </span>
      <Button
        variant="outline"
        size="icon"
        className="size-8"
        onClick={() => onChange(page - 1)}
        disabled={page === 0}
        aria-label="Voir les 10 matières précédentes"
        title="10 précédentes"
      >
        <ChevronUpIcon />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="size-8"
        onClick={() => onChange(page + 1)}
        disabled={page >= pages - 1}
        aria-label="Voir les 10 matières suivantes"
        title="10 suivantes"
      >
        <ChevronDownIcon />
      </Button>
    </div>
  );
}

export function SubjectsTable({ rows }: { rows: SubjectRow[] }) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const visible = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="flex justify-end px-3 empty:hidden">
        <Pager page={page} pages={pages} total={rows.length} onChange={setPage} />
      </div>

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Matière</TableHead>
            <TableHead>Code matière</TableHead>
            <TableHead className="hidden md:table-cell">Code d&apos;invitation</TableHead>
            <TableHead className="hidden lg:table-cell">Créée le</TableHead>
            <TableHead className="text-right">Élèves</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Chapitres</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Cours</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Devoirs</TableHead>
            <TableHead className="hidden xl:table-cell">Réussite</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((s) => (
            <TableRow key={s.id}>
              <TableCell className="max-w-56">
                <Link href={`/prof/matieres/${s.id}`} className="group flex items-center gap-3">
                  <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-navy group-hover:text-primary" title={s.name}>
                      {s.name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{s.level}</span>
                  </span>
                </Link>
              </TableCell>
              <TableCell>
                <span className="inline-flex rounded-md bg-secondary px-2 py-1 font-mono text-xs font-semibold tracking-wider text-navy">
                  {s.shortCode}
                </span>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <SubjectCodeChip code={s.code} />
              </TableCell>
              <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">{formatDate(s.createdAt)}</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{s.students}</TableCell>
              <TableCell className="hidden text-right tabular-nums sm:table-cell">{s.chapters}</TableCell>
              <TableCell className="hidden text-right tabular-nums sm:table-cell">{s.resources}</TableCell>
              <TableCell className="hidden text-right tabular-nums sm:table-cell">{s.assignments}</TableCell>
              <TableCell className="hidden min-w-36 xl:table-cell">
                {s.successRate === null ? (
                  <span className="text-xs text-muted-foreground">—</span>
                ) : (
                  <div className="flex items-center gap-2">
                    <Progress value={s.successRate} className="h-1.5" />
                    <span className="w-9 text-right text-xs font-semibold tabular-nums">{s.successRate}%</span>
                  </div>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <div className="flex justify-end px-3 empty:hidden">
        <Pager page={page} pages={pages} total={rows.length} onChange={setPage} />
      </div>
    </div>
  );
}
