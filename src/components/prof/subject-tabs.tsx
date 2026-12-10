"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { BarChart3Icon, ClipboardListIcon, FileTextIcon, UsersIcon } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const TABS = [
  { value: "cours", label: "Cours", icon: FileTextIcon },
  { value: "devoirs", label: "Devoirs", icon: ClipboardListIcon },
  { value: "eleves", label: "Élèves", icon: UsersIcon },
  { value: "analyse", label: "Analyse IA", icon: BarChart3Icon },
] as const;

export function SubjectTabs({
  counts,
  panels,
}: {
  counts: Record<"cours" | "devoirs" | "eleves", number>;
  panels: Record<(typeof TABS)[number]["value"], React.ReactNode>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const current = params.get("onglet");
  const value = TABS.some((t) => t.value === current) ? current! : "cours";

  return (
    <Tabs value={value} onValueChange={(v) => router.replace(`${pathname}?onglet=${v}`, { scroll: false })}>
      <TabsList>
        {TABS.map(({ value: v, label, icon: Icon }) => (
          <TabsTrigger key={v} value={v}>
            <Icon /> {label}
            {v in counts && (
              <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[11px] font-semibold text-accent-foreground tabular-nums">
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
