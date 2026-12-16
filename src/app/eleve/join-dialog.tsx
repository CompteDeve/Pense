"use client";

import { useState } from "react";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useT } from "@/lib/i18n/client";
import { JoinForm } from "./join-form";

/** Bouton « Rejoindre une matière » : l'élève entre le code d'invitation donné par son professeur. */
export function JoinDialog({ variant = "default" }: { variant?: "default" | "outline" }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant}>
          <PlusIcon />
          {t("Rejoindre une matière")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("Rejoindre une matière")}</DialogTitle>
          <DialogDescription>{t("Entrez le code d'invitation donné par votre professeur. Le code ressemble à MAT-7K3QX9.")}</DialogDescription>
        </DialogHeader>
        {/* Nouveau formulaire à chaque ouverture */}
        {open && <JoinForm onJoined={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
