"use client";

import { useState } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/client";

export function PasswordInput(props: React.ComponentProps<typeof Input>) {
  const [visible, setVisible] = useState(false);
  const t = useT();
  return (
    <div className="relative">
      <Input type={visible ? "text" : "password"} className="pe-11" {...props} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute top-1/2 end-2 -translate-y-1/2 cursor-pointer rounded-md p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
        aria-label={visible ? t("Cacher le mot de passe") : t("Afficher le mot de passe")}
      >
        {visible ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
      </button>
    </div>
  );
}
