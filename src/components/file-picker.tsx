"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FileTextIcon, PaperclipIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";
import { ASSIGNMENT_FILE_ACCEPT, MAX_ASSIGNMENT_FILE_MB, isAcceptedAssignmentFile, isImageFile } from "@/lib/assignment-files";
import { formatBytes } from "@/lib/utils";

/** Choisir un PDF ou une image ; montre le fichier choisi avec un bouton pour le retirer. */
export function FilePicker({ file, onChange, label }: { file: File | null; onChange: (f: File | null) => void; label: string }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const preview = useMemo(() => (file && isImageFile(file.type || file.name) ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function pick(f: File | undefined) {
    if (input.current) input.current.value = "";
    if (!f) return;
    if (!isAcceptedAssignmentFile(f.name)) return setError(t("Seuls les PDF et les images (PNG, JPG, WEBP, GIF) sont acceptés."));
    if (f.size > MAX_ASSIGNMENT_FILE_MB * 1024 * 1024) return setError(t("Fichier trop lourd : 10 Mo maximum par fichier."));
    setError(null);
    onChange(f);
  }

  return (
    <div className="grid grid-cols-1 gap-1.5">
      <input ref={input} type="file" accept={ASSIGNMENT_FILE_ACCEPT} className="hidden" onChange={(e) => pick(e.target.files?.[0])} data-testid="file-input" />
      {file ? (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 p-2">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:)
            <img src={preview} alt="" className="size-12 shrink-0 rounded-md border border-border object-cover" />
          ) : (
            <span className="grid size-12 shrink-0 place-items-center rounded-md bg-red-50 text-red-600">
              <FileTextIcon className="size-5" />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-navy">{file.name}</span>
            <span className="block text-xs text-muted-foreground">{formatBytes(file.size, t)}</span>
          </span>
          <Button type="button" variant="ghost" size="icon" className="size-8 text-muted-foreground" onClick={() => onChange(null)} aria-label={t("Retirer le fichier")}>
            <XIcon />
          </Button>
        </div>
      ) : (
        <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => input.current?.click()}>
          <PaperclipIcon />
          {label}
        </Button>
      )}
      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}
