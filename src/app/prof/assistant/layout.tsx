export default function AssistantLayout({ children }: { children: React.ReactNode }) {
  // Le bouton « Nouveau chat » et les discussions récentes sont dans la barre latérale.
  return (
    <div className="flex h-[calc(100dvh-6.5rem)] overflow-hidden rounded-xl border border-border bg-white lg:h-[calc(100dvh-7.5rem)]">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="min-h-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
