import "server-only";
import nodemailer from "nodemailer";
import type { Locale } from "@/lib/i18n/config";
import type { TFunction } from "@/lib/i18n/translate-core";

function transport() {
  if (!process.env.SMTP_HOST) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
  });
}

export async function sendResetCodeEmail(to: string, username: string, code: string, tr: TFunction = (k) => k, locale: Locale = "fr") {
  const subject = tr("{code} est votre code Pensa", { code });
  const text = [
    tr("Bonjour {name},", { name: username }),
    tr("Voici votre code pour changer votre mot de passe Pensa : {code}", { code }),
    tr("Ce code est valable 15 minutes. Si vous n'avez rien demandé, ignorez cet e-mail."),
    tr("L'équipe Pensa"),
  ].join("\n\n");
  const dir = locale === "ar" ? "rtl" : "ltr";
  const html = `<!doctype html><html lang="${locale}" dir="${dir}"><body style="margin:0;background:#EFF6FF;font-family:Inter,Arial,sans-serif;color:#0F1B3D">
  <div style="max-width:480px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0">
    <div style="background:#0F1B3D;padding:24px 28px;color:#fff;font-size:22px;font-weight:800">Pensa</div>
    <div style="padding:28px">
      <p style="margin:0 0 12px">${escapeHtml(tr("Bonjour {name},", { name: username }))}</p>
      <p style="margin:0 0 20px;color:#475569">${escapeHtml(tr("Voici votre code pour changer votre mot de passe :"))}</p>
      <div dir="ltr" style="font-size:34px;letter-spacing:10px;font-weight:800;text-align:center;background:#EFF6FF;color:#1D4ED8;border-radius:12px;padding:18px 0">${code}</div>
      <p style="margin:20px 0 0;color:#64748B;font-size:13px">${escapeHtml(tr("Ce code est valable 15 minutes. Si vous n'avez rien demandé, ignorez cet e-mail."))}</p>
    </div>
  </div></body></html>`;

  const t = transport();
  if (!t) {
    console.info(`[pensa] SMTP non configuré : code de réinitialisation pour ${to} = ${code}`);
    return;
  }
  await t.sendMail({ from: process.env.MAIL_FROM ?? "Pensa <no-reply@pensa.local>", to, subject, text, html });
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
