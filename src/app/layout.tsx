import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { I18nProvider } from "@/lib/i18n/client";
import { dirFor } from "@/lib/i18n/config";
import { getI18n } from "@/lib/i18n/server";
import { messagesFor } from "@/lib/i18n/translate";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: { default: t("Pensa — L'IA qui fait réfléchir"), template: "%s · Pensa" },
    description: t(
      "Pensa aide l'élève à réfléchir avec des indices, et aide le professeur à voir ce que sa classe n'a pas compris.",
    ),
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { locale } = await getI18n();
  const dir = dirFor(locale);
  return (
    <html lang={locale} dir={dir}>
      <body className="min-h-dvh font-sans">
        <I18nProvider locale={locale} messages={messagesFor(locale)}>
          {children}
          <Toaster position={dir === "rtl" ? "top-left" : "top-right"} dir={dir} />
        </I18nProvider>
      </body>
    </html>
  );
}
