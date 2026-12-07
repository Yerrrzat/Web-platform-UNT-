import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer, { type Transporter } from "nodemailer";

/**
 * Sends emails. With SMTP_HOST set, mail goes through that SMTP server.
 * Without it (local development, CI) the message is printed to the console and, if MAIL_OUTBOX_DIR is set,
 * saved there as JSON — the E2E tests read verification and reset links from it.
 */

export type Mail = { to: string; subject: string; text: string; html: string };

function smtpConfigured() {
  const host = process.env.SMTP_HOST;
  return Boolean(host && host !== "smtp.example.com");
}

let transport: Transporter | null = null;

function smtp() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 587);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    });
  }
  return transport;
}

export async function sendMail(mail: Mail) {
  if (smtpConfigured()) {
    await smtp().sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, ...mail });
    return;
  }
  console.info(`[mail] to=${mail.to} subject="${mail.subject}"\n${mail.text}`);
  const outbox = process.env.MAIL_OUTBOX_DIR;
  if (outbox) {
    await mkdir(outbox, { recursive: true });
    const name = `${Date.now()}-${mail.to.replace(/[^a-z0-9@._-]/gi, "_")}.json`;
    await writeFile(path.join(outbox, name), JSON.stringify(mail, null, 2));
  }
}
