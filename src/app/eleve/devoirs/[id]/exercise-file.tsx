import { FileTextIcon } from "lucide-react";
import { isImageFile } from "@/lib/assignment-files";

export type FileInfo = { id: string; fileName: string; mimeType: string };

/** Photo (affichée) ou PDF (lien) joint à un exercice. */
export function ExerciseFile({ file }: { file: FileInfo }) {
  const href = `/api/devoirs/fichiers/${file.id}`;
  return isImageFile(file.mimeType) ? (
    <a href={href} target="_blank" rel="noreferrer" className="mt-2 block w-fit" data-testid="exercise-file">
      {/* eslint-disable-next-line @next/next/no-img-element -- fichier privé servi par l'API */}
      <img src={href} alt={file.fileName} className="max-h-72 max-w-full rounded-md border border-border object-contain" />
    </a>
  ) : (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="mt-2 inline-flex max-w-full items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-navy hover:border-primary/40"
      data-testid="exercise-file"
    >
      <FileTextIcon className="size-4 shrink-0 text-red-600" />
      <span className="truncate">{file.fileName}</span>
    </a>
  );
}
