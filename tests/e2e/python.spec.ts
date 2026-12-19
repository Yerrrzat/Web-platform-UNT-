import { expect, test } from "@playwright/test";
import { open, readyStudent, startVersion } from "./helpers";

/** Python in the browser (Pyodide) and the "continue" banner on the home page. */

test("the Python sandbox runs code with input() and shows errors", async ({ page }) => {
  await open(page, "/python");
  const panel = page.getByTestId("code-panel");
  const editor = panel.locator(".cm-content");
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("a = int(input())\nprint('жауап:', a * 2)\n");
  await panel.getByText("input() деректері").click();
  await panel.getByRole("textbox", { name: "input() деректері" }).fill("21");
  await panel.getByRole("button", { name: /Іске қосу/ }).click();
  await expect(page.getByTestId("code-output")).toContainText("жауап: 42", { timeout: 90_000 });

  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("print(1/0)\n");
  await panel.getByRole("button", { name: /Іске қосу/ }).click();
  await expect(page.getByTestId("code-output")).toContainText("ZeroDivisionError");

  // the draft is kept after a reload
  await page.reload();
  await expect(page.getByTestId("code-panel").locator(".cm-content")).toContainText("print(1/0)");
});

test("an endless loop is stopped and Python restarts", async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, "/python");
  const panel = page.getByTestId("code-panel");
  const editor = panel.locator(".cm-content");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("print('ok')\n");
  await panel.getByRole("button", { name: /Іске қосу/ }).click();
  await expect(page.getByTestId("code-output")).toContainText("ok", { timeout: 90_000 });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("while True:\n    pass\n");
  await panel.getByRole("button", { name: /Іске қосу/ }).click();
  await expect(page.getByTestId("code-output")).toContainText("Уақыт бітті", { timeout: 30_000 });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("print('again')\n");
  await panel.getByRole("button", { name: /Іске қосу/ }).click();
  await expect(page.getByTestId("code-output")).toContainText("again", { timeout: 90_000 });
});

test("an unfinished test shows a continue banner; practice has the Python panel", async ({ page }) => {
  await readyStudent(page, "home");
  await startVersion(page, 5);
  await expect(page).toHaveURL(/\/test\//);
  const testUrl = page.url();
  await page.locator("label.option").first().click();
  await expect(page.getByText("Сақталды")).toBeVisible();

  await open(page, "/");
  const banner = page.getByTestId("continue-banner");
  await expect(banner).toContainText("Нұсқа 5");
  await banner.click();
  await expect(page).toHaveURL(testUrl);

  await open(page, "/practice/PYLOOP");
  await page.getByTestId("code-fab").click();
  await expect(page.getByTestId("code-panel")).toBeVisible();
});

test("the sandbox works when opened from the menu", async ({ page }) => {
  await open(page, "/start");
  const menu = page.locator("button[aria-expanded]:visible"); // only a phone has it
  if (await menu.count()) await menu.first().click();
  await page.locator('a[href="/python"]:visible').first().click();
  await expect(page).toHaveURL(/\/python$/);
  await page.getByTestId("code-panel").getByRole("button", { name: /Іске қосу/ }).click({ timeout: 90_000 });
  await expect(page.locator(".code-line.out")).toHaveText("4", { timeout: 30_000 });
});
