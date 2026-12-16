import nodemailer, { type Transporter } from "nodemailer";
import { db, schema } from "@/lib/db";
import { brand } from "@/config/brand";

export type EmailMessage = { to: string; subject: string; html: string; text: string; replyTo?: string };

let transporter: Transporter | undefined;

function smtp() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    });
  }
  return transporter;
}

/**
 * Sends an email. Driver "console" (default) stores the message in the
 * email_outbox table and logs the subject – used locally and in E2E tests.
 */
export async function sendEmail(msg: EmailMessage): Promise<void> {
  const driver = process.env.EMAIL_DRIVER ?? "console";
  if (driver === "smtp") {
    await smtp().sendMail({
      from: process.env.EMAIL_FROM ?? `${brand.name} <${brand.supportEmail}>`,
      to: msg.to,
      replyTo: msg.replyTo,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
    });
    return;
  }
  await db.insert(schema.emailOutbox).values({ to: msg.to, subject: msg.subject, html: msg.html, text: msg.text });
  if (process.env.NODE_ENV !== "test") console.info(`[email:console] to=${msg.to} subject="${msg.subject}"`);
}
