import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { login, open, versionOption } from "./helpers";

/** Admin content management (FR-14, FR-15). Uses the seeded admin account. */

const ADMIN = { email: "admin@unt.kz", password: "Admin12345" };
const IMPORT_NUMBER = 900 + Math.floor(Math.random() * 99);

test.beforeEach(async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
});

test("the admin unpublishes and publishes a version, the catalogue follows at once and the change is logged", async ({ page }) => {
  await page.goto("/admin/versions");
  const row = page.getByTestId("admin-version-50");
  await row.getByRole("button", { name: "Жариялаудан алу" }).click();
  await expect(row.getByText("Жоба")).toBeVisible();

  await page.goto("/start");
  await expect(versionOption(page, 50)).toHaveCount(0);

  await page.goto("/admin/versions");
  await page.getByTestId("admin-version-50").getByRole("button", { name: "Жариялау", exact: true }).click();
  await expect(page.getByTestId("admin-version-50").getByText("Жарияланған")).toBeVisible();
  await expect(page.locator(".log li").first()).toContainText("Нұсқа 50");

  await page.goto("/start");
  await expect(versionOption(page, 50)).toHaveCount(1);
});

test("the admin makes a version free and premium again", async ({ page }) => {
  await page.goto("/admin/versions");
  const row = page.getByTestId("admin-version-49");
  // an interrupted earlier run may have left it free: start from premium
  const toPremium = row.getByRole("button", { name: "Премиум ету" });
  if (await toPremium.isVisible()) {
    await toPremium.click();
    await expect(row.getByText("Премиум", { exact: true })).toBeVisible();
  }
  await row.getByRole("button", { name: "Тегін ету" }).click();
  await expect(row.getByText("Тегін", { exact: true })).toBeVisible();
  await page.goto("/start");
  await expect(versionOption(page, 49)).toContainText("тегін");

  await page.goto("/admin/versions");
  await page.getByTestId("admin-version-49").getByRole("button", { name: "Премиум ету" }).click();
  await expect(page.getByTestId("admin-version-49").getByText("Премиум", { exact: true })).toBeVisible();
});

test("a broken file is rejected with errors by item number", async ({ page }) => {
  const data = JSON.parse(readFileSync(path.join("content", "versions", "01.json"), "utf8"));
  data.number = IMPORT_NUMBER;
  data.items[4].answerKey = { correct: "Z" };
  data.items[9].explanation = "";
  await open(page, "/admin/import");
  await page.getByLabel("JSON файл").setInputFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) });
  await page.getByRole("button", { name: "Тексеру және импорттау" }).click();
  const alert = page.locator(".notice[role=alert]");
  await expect(alert).toContainText("Тапсырма 5");
  await expect(alert).toContainText("Тапсырма 10");
});

test("a valid file becomes a draft with a preview, and can be published", async ({ page }) => {
  const data = JSON.parse(readFileSync(path.join("content", "versions", "02.json"), "utf8"));
  data.number = IMPORT_NUMBER;
  await open(page, "/admin/import");
  await page.getByLabel("JSON файл").setInputFiles({ name: "new.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) });
  await page.getByRole("button", { name: "Тексеру және импорттау" }).click();

  await expect(page).toHaveURL(/\/admin\/versions\/.+\?imported=/);
  await expect(page.getByTestId("preview-item-40")).toBeVisible();

  // a draft is not in the catalogue; after publishing it is
  await page.goto("/start");
  await expect(versionOption(page, IMPORT_NUMBER)).toHaveCount(0);
  await page.goBack();
  await page.getByRole("button", { name: "Жариялау", exact: true }).click();
  await page.goto("/start");
  await expect(versionOption(page, IMPORT_NUMBER)).toHaveCount(1);

  // clean up: back to draft
  await page.goto("/admin/versions");
  await page.getByTestId(`admin-version-${IMPORT_NUMBER}`).getByRole("button", { name: "Жариялаудан алу" }).click();
});

test("pilot analytics: periods, the full funnel, pseudonymous students and a CSV for Excel", async ({ page }) => {
  await page.goto("/admin/analytics?days=all");
  await expect(page.getByRole("link", { name: "Барлық уақыт" })).toHaveAttribute("aria-current", "page");

  const funnel = page.getByTestId("funnel");
  await expect(funnel.getByText("Демоны ашу")).toBeVisible();
  await expect(funnel.getByText("Поштаны растау")).toBeVisible();
  await expect(page.getByTestId("weekly-active").locator(".bar-col")).toHaveCount(8);

  const table = page.getByTestId("pilot-students");
  await expect(table.locator("tbody th").first()).toHaveText(/^S-\d{3}$/);
  await expect(table).not.toContainText("@"); // no emails

  const res = await page.request.get("/api/admin/students?days=all");
  expect(res.status()).toBe(200);
  const csv = await res.text();
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv.slice(1).split("\n")[0]).toBe("ID;Сынып;Тест;Бірінші балл;Соңғы балл;Өсім;Жазылым");
  expect(csv).not.toContain("@");
});

test("a student cannot open the admin pages", async ({ page }) => {
  await page.context().clearCookies();
  await login(page, "demo@unt.kz", "Demo12345");
  await page.goto("/admin/versions");
  await expect(page).not.toHaveURL(/\/admin/);
  expect((await page.request.get("/api/admin/students?days=all")).status()).toBe(403);
});
