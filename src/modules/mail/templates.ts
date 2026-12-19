import type { Dictionary } from "@/i18n";
import type { Mail } from "./mailer";

/** Emails with a one-time link, in the language of the account. */

type Texts = Dictionary["mail"];

function escape(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

function layout(title: string, lines: string[], link: string, button: string) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;color:#1e2b30">
<h2 style="color:#1e4e57">${escape(title)}</h2>
${lines.map((l) => `<p>${escape(l)}</p>`).join("\n")}
<p><a href="${escape(link)}" style="display:inline-block;background:#1e4e57;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${escape(button)}</a></p>
<p style="color:#5b6b70;font-size:13px">${escape(link)}</p>
</div>`;
}

function linkMail(t: Texts, kind: "verify" | "reset", to: string, name: string, link: string): Mail {
  const { subject, text, button, ignore } = t[kind];
  const lines = [t.hello(name), text, ignore];
  return { to, subject, text: `${lines.join("\n")}\n\n${link}`, html: layout(subject, lines, link, button) };
}

export function verifyEmailMail(t: Texts, to: string, name: string, link: string): Mail {
  return linkMail(t, "verify", to, name, link);
}

export function resetPasswordMail(t: Texts, to: string, name: string, link: string): Mail {
  return linkMail(t, "reset", to, name, link);
}
