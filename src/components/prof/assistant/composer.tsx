"use client";

import { ArrowUpIcon, SquareIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";

/** Zone d'écriture façon ChatGPT : texte, options à gauche, bouton rond à droite. */
export function Composer({
  inputRef,
  name,
  placeholder,
  onEnter,
  left,
  streaming = false,
  onStop,
  disabled = false,
  autoFocus,
  className,
}: {
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  name?: string;
  placeholder: string;
  onEnter: () => void;
  left?: React.ReactNode;
  streaming?: boolean;
  onStop?: () => void;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
}) {
  const t = useT();
  function grow() {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }

  return (
    <div
      className={cn(
        "rounded-[1.75rem] border border-input bg-white shadow-[0_6px_28px_-14px_rgba(15,27,61,0.35)] transition focus-within:border-primary/60",
        className,
      )}
    >
      <label htmlFor="chat-input" className="sr-only">
        {t("Votre message")}
      </label>
      <textarea
        id="chat-input"
        ref={inputRef}
        name={name}
        rows={1}
        maxLength={20000}
        autoFocus={autoFocus}
        placeholder={placeholder}
        onInput={grow}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onEnter();
          }
        }}
        className="block max-h-56 min-h-12 w-full resize-none bg-transparent px-5 pt-4 pb-1 text-[15px] leading-relaxed outline-none placeholder:text-muted-foreground"
      />
      <div className="flex items-center gap-2 px-3 pb-3">
        <div className="min-w-0 flex-1">{left}</div>
        {streaming ? (
          <button
            type="button"
            onClick={onStop}
            aria-label={t("Arrêter la réponse")}
            className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-navy text-white transition hover:bg-navy/90"
          >
            <SquareIcon className="size-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={disabled}
            aria-label={t("Envoyer")}
            className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowUpIcon className="size-4.5" />
          </button>
        )}
      </div>
    </div>
  );
}

/** Petit choix de matière, discret, dans la zone d'écriture. */
export function SubjectPill({
  subjects,
  value,
  onChange,
  name,
}: {
  subjects: { id: string; name: string; level: string }[];
  value?: string;
  onChange?: (v: string) => void;
  name?: string;
}) {
  const t = useT();
  return (
    <select
      aria-label={t("Matière")}
      name={name}
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
      className="h-8 max-w-56 cursor-pointer truncate rounded-full border border-border bg-muted/60 px-3 text-xs font-medium text-navy outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <option value="">{t("Sans matière")}</option>
      {subjects.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name} — {s.level}
        </option>
      ))}
    </select>
  );
}
