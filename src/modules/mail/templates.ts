import type { Mail } from "./mailer";

/** Email texts in Kazakh. */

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

export function verifyEmailMail(to: string, name: string, link: string): Mail {
  const subject = "ҰБТ Информатика: email-ді растаңыз";
  const lines = [`Сәлеметсіз бе, ${name}!`, "Тіркелу аяқталуы үшін email-ді растаңыз. Сілтеме 24 сағат жарамды."];
  return {
    to,
    subject,
    text: `${lines.join("\n")}\n\n${link}\n\nЕгер сіз тіркелмеген болсаңыз, бұл хатты елемеңіз.`,
    html: layout(subject, lines, link, "Email-ді растау"),
  };
}

export function resetPasswordMail(to: string, name: string, link: string): Mail {
  const subject = "ҰБТ Информатика: құпиясөзді қалпына келтіру";
  const lines = [`Сәлеметсіз бе, ${name}!`, "Жаңа құпиясөз орнату үшін сілтемені ашыңыз. Сілтеме 60 минут жарамды.", "Егер сұрауды сіз жібермеген болсаңыз, бұл хатты елемеңіз — құпиясөз өзгермейді."];
  return {
    to,
    subject,
    text: `${lines.join("\n")}\n\n${link}`,
    html: layout(subject, lines, link, "Жаңа құпиясөз орнату"),
  };
}
