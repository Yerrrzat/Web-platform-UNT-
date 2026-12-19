import { expect, test } from "@playwright/test";
import { login, open } from "./helpers";

/** The intro plays by itself once, closes itself and can be started again from the footer. */
test("the intro plays on the first visit only and can be replayed", async ({ page }) => {
  const intro = page.getByTestId("intro");
  await page.goto("/");
  await expect(intro).toBeVisible();
  await expect(intro).toContainText("Білім әлемі дайын!");
  await expect(intro).toHaveCount(0);
  await expect(page.getByTestId("demo-cta")).toBeVisible();

  await open(page, "/");
  await expect(intro).toHaveCount(0);

  const replay = page.getByRole("button", { name: "Кіріспе анимацияны көру" });
  await replay.click();
  await expect(intro).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(intro).toHaveCount(0);
  await expect(replay).toBeFocused();
});

test("the intro can be skipped and is not shown to a logged-in student", async ({ page }) => {
  const intro = page.getByTestId("intro");
  // the clock stands still: on a slow machine the intro would end by itself before the click
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.goto("/");
  await expect(intro).toHaveAttribute("data-playing"); // the scripts are running
  await intro.getByRole("button", { name: "Өткізіп жіберу" }).click();
  await page.clock.runFor(1000); // only the fade, not the whole intro
  await expect(intro).toHaveCount(0);
  await page.clock.resume();

  await page.context().clearCookies();
  await login(page, "demo@unt.kz", "Demo12345");
  await open(page, "/");
  await expect(page.getByTestId("progress-tiles")).toBeVisible();
  await expect(intro).toHaveCount(0);
});

test("the intro is off when the visitor prefers reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByTestId("demo-cta")).toBeVisible();
  await expect(page.getByTestId("intro")).toBeHidden();
  await expect(page.getByRole("button", { name: "Кіріспе анимацияны көру" })).toBeHidden();
});

test("without JavaScript the page is not covered by the intro", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByTestId("intro")).toBeHidden();
  await expect(page.getByTestId("demo-cta")).toBeVisible();
  await context.close();
});
