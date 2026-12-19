import { expect, test } from "@playwright/test";
import { buyTestSubscription, finishTest, linkFromEmail, login, logout, open, readyStudent, register, startVersion, uniqueEmail, verifyEmail, PASSWORD } from "./helpers";

/** Main student journey: register → verify email → pay (test mode) → take a test → results (FR-01, FR-05, FR-08, FR-12). */
test("a new student registers, verifies the email, subscribes and passes a test", async ({ page }) => {
  const email = uniqueEmail("student");
  await register(page, email);

  // FR-01: an unverified student cannot start a test
  await buyTestSubscription(page);
  page.once("dialog", (d) => d.accept());
  await startVersion(page, 1);
  await expect(page).toHaveURL(/\/start/);

  await verifyEmail(page, email);
  await page.goto("/");
  await expect(page.getByTestId("verify-banner")).toHaveCount(0);
  await startVersion(page, 1);
  await expect(page).toHaveURL(/\/test\//);
  await expect(page.getByTestId("timer")).toBeVisible();

  // the badges over the question follow the item type: item 1 is single choice, item 40 multiple choice
  const badges = page.getByTestId("item-badges");
  await expect(badges).toContainText("Бір жауапты");
  await expect(badges).toContainText("1 балл");
  const navigator = page.getByRole("navigation", { name: "Тапсырмалар бойынша навигация" });
  await navigator.getByRole("button", { name: "40", exact: true }).click();
  await expect(badges).toContainText("Көп жауапты");
  await expect(badges).toContainText("2 балл");
  await navigator.getByRole("button", { name: "1", exact: true }).click();

  // answer the first item and finish
  await page.locator("label.option").first().click();
  await expect(page.getByText("Сақталды")).toBeVisible();
  await finishTest(page);

  await expect(page).toHaveURL(/\/results\//);
  await expect(page.getByRole("heading", { name: "Тест нәтижесі" })).toBeVisible();
  await expect(page.getByText("Тақырыптар бойынша нәтиже")).toBeVisible();
  // points by item type: the four UNT types, 25 single-choice items; time spent as m:ss
  await expect(page.getByTestId("type-breakdown").locator("li")).toHaveCount(4);
  await expect(page.getByTestId("type-single")).toContainText("/ 25");
  await expect(page.getByTestId("result-time")).toHaveText(/^\d{1,2}:\d{2}$/);
  // every item has an explanation (FR-08)
  await expect(page.locator("article.result-item")).toHaveCount(40);
});

/** The login and registration tabs keep the page the visitor was going to. */
test("login and registration tabs keep the return address", async ({ page }) => {
  await open(page, "/login?next=/progress");
  const tabs = page.getByRole("navigation", { name: "Кіру немесе тіркелу" });
  await tabs.getByRole("link", { name: "Тіркелу" }).click();
  await expect(page).toHaveURL("/register?next=%2Fprogress");
  await expect(page.getByRole("heading", { name: "Тіркелу" })).toBeVisible();
  await tabs.getByRole("link", { name: "Кіру" }).click();
  await expect(page).toHaveURL("/login?next=%2Fprogress");
  await expect(page.getByRole("heading", { name: "Кіру" })).toBeVisible();
});

/** FR-02: password reset through the emailed link. */
test("a student resets a forgotten password", async ({ page }) => {
  const email = uniqueEmail("reset");
  await register(page, email);
  await logout(page);

  await open(page, "/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Сілтеме жіберу" }).click();
  await expect(page.getByRole("status")).toContainText("сілтеме жіберілді");

  await open(page, await linkFromEmail(email, "/reset-password"));
  await page.getByLabel("Жаңа құпиясөз", { exact: true }).fill("Jana2026pass");
  await page.getByLabel("Жаңа құпиясөзді қайталаңыз").fill("Jana2026pass");
  await page.getByRole("button", { name: "Құпиясөзді сақтау" }).click();
  await expect(page.getByText("Құпиясөз жаңартылды")).toBeVisible();

  await logout(page);
  await login(page, email, "Jana2026pass");
  await logout(page);
  await open(page, "/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Құпиясөз").fill(PASSWORD);
  await page.getByRole("button", { name: "Кіру" }).click();
  await expect(page.getByText("Email немесе құпиясөз қате")).toBeVisible();
});

/** NFR-02: answers given while offline are saved when the connection comes back. */
test("answers survive a lost connection and the attempt can be submitted", async ({ page, context }) => {
  await readyStudent(page, "offline");
  await startVersion(page, 2);
  await expect(page).toHaveURL(/\/test\//);
  // the network drops during the test, not while it is still loading
  await expect(page.locator("label.option").first()).toBeVisible();

  await context.setOffline(true);
  const picked: string[] = [];
  for (let i = 0; i < 3; i++) {
    const option = page.locator("label.option").nth(1);
    picked.push((await option.innerText()).trim());
    await option.click();
    await page.getByRole("button", { name: "Келесі →" }).click();
  }
  await expect(page.getByText("Байланыс жоқ")).toBeVisible();
  // the network stays down for 30 s (NFR-02)
  await page.waitForTimeout(30_000);
  await context.setOffline(false);
  await expect(page.getByText("Сақталды")).toBeVisible({ timeout: 20_000 });

  // after a reload the three answers are still there
  await page.reload();
  await expect(page.getByText("3 / 40")).toBeVisible();

  await finishTest(page);
  await expect(page).toHaveURL(/\/results\//);
});
