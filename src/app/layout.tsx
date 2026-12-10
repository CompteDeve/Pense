import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: { default: "Pensa — L'IA qui fait réfléchir", template: "%s · Pensa" },
  description:
    "Pensa aide l'élève à réfléchir avec des indices, et aide le professeur à voir ce que sa classe n'a pas compris.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body className="min-h-dvh font-sans">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
