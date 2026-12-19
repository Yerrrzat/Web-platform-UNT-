import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { buyTestSubscription, login, logout, open, PASSWORD, startVersion, uniqueEmail, verifyEmail } from "./helpers";

/** Interface languages: Kazakh by default, Russian and English (FR-19, NFR-07). */

/** The switcher is in the side menu on a computer and in the top bar on a phone; only one of them is visible. */
async function switchTo(page: Page, name: "Қазақша" | "Русский" | "English") {
  await page.getByRole("button", { name, exact: true }).click();
  await expect(page.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");
}

/** Texts, labels and hints on the page that match, except the test content and the switcher, which are marked with lang. */
async function leftovers(page: Page, pattern: RegExp) {
  return page.evaluate((source) => {
    const re = new RegExp(source, "i");
    const found: string[] = [];
    const own = (el: Element | null) => !el?.closest("[lang=kk], [lang=ru], script, style, title");
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) if (own(walker.currentNode.parentElement) && re.test(walker.currentNode.textContent ?? "")) found.push(walker.currentNode.textContent!.trim());
    for (const el of document.querySelectorAll("[aria-label], [placeholder], [title]")) {
      for (const a of ["aria-label", "placeholder", "title"]) if (own(el) && re.test(el.getAttribute(a) ?? "")) found.push(`${a}: ${el.getAttribute(a)}`);
    }
    return found;
  }, pattern.source);
}

const CYRILLIC = /[\u0400-\u04ff]/;
const KAZAKH = /[әғқңөұүһі]/;

async function checkPage(page: Page, url: string, pattern: RegExp) {
  await open(page, url);
  await test.step(url, async () => {
    expect(await leftovers(page, pattern), url).toEqual([]);
    const [content, screen] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    expect(content, `${url} is wider than the screen`).toBeLessThanOrEqual(screen);
  });
}

test("a guest starts in Kazakh, changes the language and keeps it", async ({ page }) => {
  test.slow(); // many pages in two languages
  await open(page, "/login");
  await expect(page.locator("html")).toHaveAttribute("lang", "kk");
  await expect(page.getByRole("heading", { name: "Кіру" })).toBeVisible();

  await switchTo(page, "Русский");
  await expect(page.getByRole("heading", { name: "Вход" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page).toHaveTitle("ЕНТ Информатика");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Вход" })).toBeVisible();

  for (const [name, pattern] of [["Русский", KAZAKH], ["English", CYRILLIC]] as const) {
    await switchTo(page, name);
    for (const url of ["/", "/demo", "/start", "/python", "/login", "/register", "/forgot-password", "/reset-password"]) await checkPage(page, url, pattern);
  }
  await switchTo(page, "Қазақша");
  await open(page, "/login");
  await expect(page.getByRole("heading", { name: "Кіру" })).toBeVisible();
});

test("the language chosen before registration goes to the account: messages, email and the next login", async ({ page }) => {
  const email = uniqueEmail("lang");
  await open(page, "/register");
  await switchTo(page, "Русский");
  await page.getByLabel("Имя и фамилия").fill("Anna Test");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill("short");
  await page.getByLabel(/Принимаю политику/).check();
  await page.getByRole("button", { name: "Зарегистрироваться" }).click();
  await expect(page.getByText("Пароль должен быть не короче 8 символов")).toBeVisible();

  await page.getByLabel("Пароль", { exact: true }).fill(PASSWORD);
  await page.getByLabel(/Принимаю политику/).check();
  await page.getByRole("button", { name: "Зарегистрироваться" }).click();
  await expect(page.getByTestId("verify-banner")).toContainText("подтвердите email");

  const dir = process.env.MAIL_OUTBOX_DIR!;
  const subjects = async () => {
    const files = (await readdir(dir)).filter((f) => f.endsWith(`-${email}.json`));
    return Promise.all(files.map(async (f) => JSON.parse(await readFile(path.join(dir, f), "utf8")).subject));
  };
  await expect.poll(subjects).toEqual(["ЕНТ Информатика: подтвердите email"]);

  // another browser: the guest page is in Kazakh, the account is in Russian
  await logout(page);
  await login(page, email);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");

  // the profile and the switcher change the same setting
  await open(page, "/account");
  await page.getByLabel("Язык интерфейса").selectOption({ label: "English" });
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByText("Saved")).toBeVisible();
  await switchTo(page, "Русский");
  await expect(page.getByLabel("Язык интерфейса")).toHaveValue("ru");
});

test("every student page is translated; the questions stay in Kazakh", async ({ page }) => {
  test.slow(); // many pages in two languages
  const email = uniqueEmail("lang-all");
  await open(page, "/register");
  await page.getByLabel("Аты-жөні").fill("Anna Test");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Құпиясөз", { exact: true }).fill(PASSWORD);
  await page.getByLabel(/Құпиялылық саясатымен келісемін/).check();
  await page.getByRole("button", { name: "Тіркелу" }).click();
  await expect(page.getByTestId("verify-banner")).toBeVisible();
  await verifyEmail(page, email);
  await buyTestSubscription(page);

  // an answer is kept when the language changes in the middle of a test
  await startVersion(page, 3);
  await expect(page.getByTestId("item-badges")).toBeVisible();
  const attempt = new URL(page.url()).pathname;
  await page.locator(".runner-item input[type=radio]").first().check();
  await expect(page.getByText("Сақталды")).toBeVisible();
  await switchTo(page, "English");
  await expect(page.getByRole("heading", { name: "Question 1 / 40" })).toBeVisible();
  await expect(page.locator(".runner-item input[type=radio]").first()).toBeChecked();
  await expect(page.locator(".runner-item [lang=kk]").first()).toBeVisible();
  await checkPage(page, "/", CYRILLIC); // with the "continue" banner
  await checkPage(page, attempt, CYRILLIC);
  await page.getByRole("button", { name: "Finish the test" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Finish", exact: true }).click();
  await expect(page.getByTestId("result-score")).toBeVisible();

  const pages = ["/", "/start", "/practice", "/practice/PYLOOP", "/mistakes", "/progress", "/history", "/python", "/account", "/account/subscription", "/account/security", "/join", attempt.replace("test", "results")];
  for (const url of pages) await checkPage(page, url, CYRILLIC);
  await switchTo(page, "Русский");
  for (const url of pages) await checkPage(page, url, KAZAKH);
});

test("the admin pages are translated", async ({ page }) => {
  await login(page, "admin@unt.kz", "Admin12345");
  try {
    await switchTo(page, "Русский");
    for (const [url, title] of [
      ["/admin/versions", "Управление вариантами"],
      ["/admin/import", "Импорт варианта"],
      ["/admin/reports", "Сообщения об ошибках"],
      ["/admin/users", "Пользователи"],
      ["/admin/analytics", "Метрики пилота"],
      ["/teacher", "Мои классы"],
    ]) {
      await open(page, url);
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    }
    await open(page, "/admin/import");
    await page.getByLabel("Файл JSON").setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from('{"number": 1}') });
    await page.getByRole("button", { name: "Проверить и импортировать" }).click();
    await expect(page.getByText("нет списка items")).toBeVisible();
  } finally {
    await switchTo(page, "Қазақша"); // the other tests read this account in Kazakh
  }
});
