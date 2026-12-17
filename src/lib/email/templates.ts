import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { routing } from "@/i18n/routing";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function safeLocale(locale: string | null | undefined) {
  return (routing.locales as readonly string[]).includes(locale ?? "") ? (locale as string) : routing.defaultLocale;
}

/** Minimal, robust HTML layout that renders well in common mail clients. */
function layout(opts: { greeting: string; lines: string[]; button?: { label: string; url: string }; footer: string }) {
  const body = opts.lines.map((l) => `<p style="margin:0 0 16px;line-height:1.6">${esc(l)}</p>`).join("");
  const button = opts.button
    ? `<p style="margin:24px 0"><a href="${esc(opts.button.url)}" style="display:inline-block;background:${brand.themeColor};color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">${esc(opts.button.label)}</a></p>
       <p style="margin:0 0 16px;font-size:12px;color:#6b7587;word-break:break-all">${esc(opts.button.url)}</p>`
    : "";
  const html = `<!doctype html><html><body style="margin:0;background:#f7f8fa;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1b1f26">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table role="presentation" width="100%" style="max-width:560px;background:#fff;border-radius:12px;border:1px solid #dde1e7" cellpadding="0" cellspacing="0">
<tr><td style="padding:24px 28px;border-bottom:1px solid #eef0f3;font-weight:700;font-size:18px;color:${brand.themeColor}">${esc(brand.name)}</td></tr>
<tr><td style="padding:28px">
<p style="margin:0 0 16px;font-weight:600">${esc(opts.greeting)}</p>${body}${button}
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #eef0f3;font-size:12px;color:#6b7587">${esc(opts.footer)}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [opts.greeting, "", ...opts.lines, ...(opts.button ? ["", `${opts.button.label}: ${opts.button.url}`] : []), "", "—", opts.footer].join("\n");
  return { html, text };
}

async function t(locale: string | null | undefined) {
  return getTranslations({ locale: safeLocale(locale), namespace: "email" });
}

export async function verificationEmail(p: { name: string; url: string; locale?: string | null; offersEmail?: boolean }) {
  const tr = await t(p.locale);
  return {
    subject: tr("verifySubject"),
    ...layout({
      greeting: tr("greeting", { name: p.name }),
      // Confirms the optional e-mail consent given at sign-up (docs/AFFILIATE.md 4.6).
      lines: [tr("verifyText", { brand: brand.name }), ...(p.offersEmail ? [tr("verifyOffersConsent")] : [])],
      button: { label: tr("verifyButton"), url: p.url },
      footer: tr("footer", { brand: brand.name }),
    }),
  };
}

export async function resetPasswordEmail(p: { name: string; url: string; locale?: string | null }) {
  const tr = await t(p.locale);
  return {
    subject: tr("resetSubject"),
    ...layout({
      greeting: tr("greeting", { name: p.name }),
      lines: [tr("resetText")],
      button: { label: tr("resetButton"), url: p.url },
      footer: tr("footer", { brand: brand.name }),
    }),
  };
}

export async function magicLinkEmail(p: { url: string; locale?: string | null }) {
  const tr = await t(p.locale);
  return {
    subject: tr("magicSubject"),
    ...layout({
      greeting: tr("greeting", { name: "" }).replace(/\s+$/, ""),
      lines: [tr("magicText")],
      button: { label: tr("magicButton"), url: p.url },
      footer: tr("footer", { brand: brand.name }),
    }),
  };
}

export async function reminderEmail(p: {
  name: string;
  items: { title: string; date: string; vehicle?: string | null }[];
  url: string;
  locale?: string | null;
}) {
  const tr = await t(p.locale);
  const lines = p.items.map((i) =>
    i.vehicle ? tr("reminderLineVehicle", { title: i.title, date: i.date, vehicle: i.vehicle }) : tr("reminderLine", { title: i.title, date: i.date }),
  );
  return {
    subject: p.items.length === 1 ? tr("reminderSubject", { title: p.items[0].title }) : tr("reminderDigestSubject", { count: p.items.length }),
    ...layout({
      greeting: tr("greeting", { name: p.name }),
      lines: [tr("reminderIntro"), ...lines],
      button: { label: tr("reminderButton"), url: p.url },
      footer: tr("footer", { brand: brand.name }),
    }),
  };
}

export async function accountDeletedEmail(p: { name: string; locale?: string | null }) {
  const tr = await t(p.locale);
  return {
    subject: tr("deletedSubject"),
    ...layout({ greeting: tr("greeting", { name: p.name }), lines: [tr("deletedText")], footer: brand.name }),
  };
}

export async function contactNotificationEmail(p: { name: string; email: string; message: string }) {
  const tr = await t("de");
  return {
    subject: tr("contactSubject", { name: p.name }),
    ...layout({ greeting: `${p.name} <${p.email}>`, lines: p.message.split(/\n+/), footer: brand.name }),
  };
}
