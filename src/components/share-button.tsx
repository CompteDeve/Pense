"use client";

import { useSyncExternalStore } from "react";
import { Share2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";

const canShare = () => typeof navigator !== "undefined" && typeof navigator.share === "function";

/** Ouvre le menu « Partager » du téléphone (WhatsApp, SMS, e-mail…). Caché si le navigateur ne le propose pas. */
export function ShareButton({
  text,
  url,
  label,
  className,
  variant = "outline",
  size = "default",
}: {
  text: string;
  url?: string;
  label?: string;
  className?: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
}) {
  const t = useT();
  const supported = useSyncExternalStore(
    () => () => {},
    canShare,
    () => false,
  );
  if (!supported) return null;
  async function share() {
    try {
      await navigator.share({ title: "Pensa", text, url });
    } catch {
      /* partage annulé */
    }
  }
  return (
    <Button type="button" variant={variant} size={size} onClick={share} className={className} data-testid="share-button">
      <Share2Icon />
      {label ?? t("Partager")}
    </Button>
  );
}
