import { expect, test } from "@playwright/test";
import { login, open, PASSWORD, register, uniqueEmail } from "./helpers";

test("a new password signs the student out on other devices", async ({ page, browser }) => {
  const email = uniqueEmail("sessions");
  await register(page, email);
  const other = await browser.newContext();
  const phone = await other.newPage();
  await login(phone, email);

  await open(page, "/account/security");
  await page.locator('input[name="current"]').fill(PASSWORD);
  await page.locator('input[name="next"]').fill("Jana2026pass");
  await page.locator('input[name="repeat"]').fill("Jana2026pass");
  await page.locator('input[name="repeat"]').press("Enter");
  await expect(page.locator(".success")).toBeVisible();

  // this device stays logged in, the other one does not
  await open(page, "/account/security");
  await expect(page).toHaveURL(/\/account\/security/);
  await phone.goto("/account/security");
  await expect(phone).toHaveURL(/\/login/);
  await other.close();
});

test("login never sends a logged-in student to another site", async ({ page }) => {
  await register(page, uniqueEmail("redirect"));
  for (const next of ["/\\example.invalid/x", "//example.invalid/x"]) {
    const r = await page.request.get(`/login?next=${encodeURIComponent(next)}`, { maxRedirects: 0 });
    expect(r.status()).toBe(307);
    expect(r.headers().location).toBe("/");
  }
});

test("wrong passwords are limited and pages send security headers", async ({ page }) => {
  const r = await page.request.get("/login");
  expect(r.headers()).toMatchObject({ "x-frame-options": "DENY", "x-content-type-options": "nosniff" });
  expect(r.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(r.headers()["x-powered-by"]).toBeUndefined();

  await open(page, "/login");
  const email = uniqueEmail("guess");
  for (let i = 0; i <= 10; i++) {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Құпиясөз").fill(`Wrong${i}pass`);
    const answer = page.waitForResponse((x) => x.request().method() === "POST" && x.url().includes("/login"));
    await page.getByRole("button", { name: "Кіру" }).click();
    await answer;
    await expect(page.locator("form .notice")).toBeVisible();
    await expect(page.locator("main form button")).toBeEnabled();
  }
  await expect(page.locator("form .notice")).toContainText("Әрекет саны тым көп");
});
