"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { msg } from "@/lib/i18n/translate-core";
import { useT } from "@/lib/i18n/client";

const TABS = [
  { value: "chapitres", label: msg("Chapitres") },
  { value: "devoirs", label: msg("Devoirs") },
  { value: "eleves", label: msg("Élèves") },
  { value: "analyse", label: msg("Analyse IA") },
] as const;

export function SubjectTabs({
  counts,
  panels,
}: {
  counts: Record<"chapitres" | "devoirs" | "eleves", number>;
  panels: Record<(typeof TABS)[number]["value"], React.ReactNode>;
}) {
  const router = useRouter();
  const tr = useT();
  const pathname = usePathname();
  const params = useSearchParams();
  const current = params.get("onglet");
  const value = TABS.some((t) => t.value === current) ? current! : "chapitres";

  return (
    <Tabs value={value} onValueChange={(v) => router.replace(`${pathname}?onglet=${v}`, { scroll: false })}>
      <TabsList>
        {TABS.map(({ value: v, label }) => (
          <TabsTrigger key={v} value={v}>
            {tr(label)}
            {v in counts && (
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                {counts[v as keyof typeof counts]}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
      {TABS.map(({ value: v }) => (
        <TabsContent key={v} value={v}>
          {panels[v]}
        </TabsContent>
      ))}
    </Tabs>
  );
}
