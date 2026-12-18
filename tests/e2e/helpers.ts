import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { expect, type Page } from "@playwright/test";

/** Helpers shared by the E2E tests. */

export const PASSWORD = "Parol2026";

/** Opens a page and waits until React is ready, so typed values are not lost on hydration. */
export async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForLoadState("networkidle");
}

export function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@e2e.local`;
}

/** Waits for the latest email to this address in the outbox and returns the link in it. */
export async function linkFromEmail(to: string, pathname: string): Promise<string> {
  const dir = process.env.MAIL_OUTBOX_DIR!;
  const safe = to.replace(/[^a-z0-9@._-]/gi, "_");
  let link: string | undefined;
  await expect
    .poll(
      async () => {
        const files = (await readdir(dir).catch(() => [] as string[])).filter((f) => f.endsWith(`-${safe}.json`)).sort();
        for (const f of files.reverse()) {
          const mail = JSON.parse(await readFile(path.join(dir, f), "utf8")) as { text: string };
          const m = mail.text.match(new RegExp(`https?://\\S+${pathname}\\?token=\\S+`));
          if (m) {
            link = m[0];
            return true;
          }
        }
        return false;
      },
      { timeout: 20_000 },
    )
    .toBe(true);
  // the link may point to APP_URL; open it on the server under test
  const url = new URL(link!);
  return `${url.pathname}${url.search}`;
}

export async function register(page: Page, email: string, name = "E2E Оқушы") {
  await open(page, "/register");
  await page.getByLabel("Аты-жөні").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Құпиясөз", { exact: true }).fill(PASSWORD);
  await page.getByLabel(/Құпиялылық саясатымен келісемін/).check();
  await page.getByRole("button", { name: "Тіркелу" }).click();
  await expect(page.getByTestId("verify-banner")).toBeVisible();
}

export async function verifyEmail(page: Page, email: string) {
  await page.goto(await linkFromEmail(email, "/verify-email"));
  await expect(page.getByText("Email расталды!")).toBeVisible();
}

/** Test-mode payment: no real money (FR-12). */
export async function buyTestSubscription(page: Page) {
  await open(page, "/account/subscription");
  await page.getByRole("button", { name: "Төлеу (тест режимі)" }).first().click();
  await expect(page.getByText(/Белсенді жазылым/)).toBeVisible();
}

/** New verified student with a subscription, logged in. */
export async function readyStudent(page: Page, prefix: string) {
  const email = uniqueEmail(prefix);
  await register(page, email);
  await verifyEmail(page, email);
  await buyTestSubscription(page);
  return email;
}

export async function login(page: Page, email: string, password = PASSWORD) {
  await open(page, "/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Құпиясөз").fill(password);
  await page.getByRole("button", { name: "Кіру" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

export async function logout(page: Page) {
  await page.context().clearCookies();
}

/** The version in the picker on /start (one list instead of a card per version). */
export function versionOption(page: Page, number: number) {
  return page.getByTestId("version-select").locator(`option[data-number="${number}"]`);
}

/** Opens /start with this version chosen and starts it. */
export async function startVersion(page: Page, number: number) {
  await open(page, `/start?v=${number}`);
  await page.getByRole("button", { name: "Тестті бастау" }).click();
}

/** Finishes the test through the confirmation window. */
export async function finishTest(page: Page) {
  await page.getByRole("button", { name: "Тестті аяқтау" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Аяқтау", exact: true }).click();
}
