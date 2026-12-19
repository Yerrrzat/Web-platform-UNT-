import { expect, test, type Page } from "@playwright/test";
import { finishTest, login, logout, open, readyStudent, register, startVersion, uniqueEmail, verifyEmail, versionOption } from "./helpers";

/** Demo, practice, mistakes, progress, error reports and teacher classes. */

async function answerAndCheck(page: Page, container: string) {
  const item = page.getByTestId(container);
  const check = item.getByRole("button", { name: "Тексеру" });
  await expect(check).toBeVisible();
  // items are random: a matching item has one list per row instead of option labels
  if ((await item.locator("label.option").count()) > 0) {
    await item.locator("label.option").first().click();
  } else {
    for (const list of await item.locator("select").all()) await list.selectOption({ index: 1 });
  }
  await check.click();
  await expect(page.getByTestId("check-result")).toBeVisible();
  return (await page.getByTestId("check-result").locator(".status").innerText()).trim();
}

test("FR-04: a guest tries 5 demo items and is offered to sign up", async ({ page }) => {
  await open(page, "/");
  await page.getByTestId("demo-cta").getByRole("link", { name: "Демоны бастау" }).click();
  await expect(page).toHaveURL(/\/demo/);
  for (let i = 0; i < 5; i++) {
    await answerAndCheck(page, "demo-item");
    await expect(page.getByTestId("check-result")).toContainText("Түсіндірме");
    await page.getByTestId("demo-item").getByRole("button", { name: i === 4 ? "Аяқтау" : "Келесі сұрақ →" }).click();
  }
  const done = page.getByTestId("demo-done");
  await expect(done).toContainText(/Нәтиже: \d+ \/ 6/);
  await done.getByRole("link", { name: "Тегін тіркелу" }).click();
  await expect(page).toHaveURL(/\/register/);
});

test("practice by topic, a mistake report, mistakes review and the progress forecast", async ({ page }) => {
  await readyStudent(page, "practice");

  // practice by topic with an instant check
  await open(page, "/practice");
  await page.getByTestId("topic-LOG").getByRole("link", { name: "Бастау" }).click();
  await expect(page.getByTestId("practice-item")).toBeVisible(); // the list of topics has a bar in every card
  await expect(page.getByTestId("topic-progress")).toContainText("Дұрыс: 0");
  await expect(page.getByTestId("topic-progress")).toContainText("Қатемен: 0");
  let status = "";
  for (let i = 0; i < 8 && !status.startsWith("Қате"); i++) {
    if (i > 0) await page.getByRole("button", { name: "Келесі сұрақ →" }).click();
    status = await answerAndCheck(page, "practice-item");
  }
  expect(status.startsWith("Қате")).toBe(true);
  await expect(page.getByTestId("practice-stats")).not.toContainText(": 0 ");
  await expect(page.getByTestId("topic-progress")).not.toContainText("Қатемен: 0");

  // FR-18: report a mistake in the item
  await page.getByRole("button", { name: /Сұрақта қате бар ма\?/ }).click();
  await page.getByRole("textbox", { name: /Сұрақта қате бар ма\?/ }).fill("Мысал: дұрыс жауапты тексеріңізші");
  await page.getByRole("button", { name: "Жіберу" }).click();
  await expect(page.getByText("Рақмет!")).toBeVisible();

  // the wrong answer is now in mistakes
  await open(page, "/mistakes");
  await expect(page.getByTestId("mistakes-count")).not.toHaveText("0");
  await page.getByRole("link", { name: "Қайта шешу" }).click();
  await expect(page.getByTestId("practice-item")).toBeVisible();

  // a full test gives a score forecast
  await startVersion(page, 3);
  await expect(page).toHaveURL(/\/test\//);
  await page.locator("label.option").first().click();
  await expect(page.getByText("Сақталды")).toBeVisible();
  await finishTest(page);
  await expect(page).toHaveURL(/\/results\//);
  await open(page, "/progress");
  await expect(page.getByTestId("forecast")).toContainText("/ 50");
  await open(page, "/");
  await expect(page.getByTestId("progress-tiles")).toContainText("/50");
  await expect(page.getByTestId("streak")).toContainText("1");
});

test("a teacher creates a class, a student joins with the code and takes the assigned premium version", async ({ page }) => {
  // teacher: new class
  await login(page, "teacher@unt.kz", "Teacher12345");
  await open(page, "/teacher");
  await page.getByLabel("Сынып атауы").fill(`11 E2E ${Date.now() % 10000}`);
  await page.getByRole("button", { name: "Жасау" }).click();
  await expect(page).toHaveURL(/\/teacher\/.+/);
  const classUrl = page.url();
  const code = (await page.getByTestId("join-code").innerText()).trim();
  expect(code).toMatch(/^[A-Z2-9]{6}$/);
  await page.getByLabel("Нұсқа", { exact: true }).selectOption({ label: "Нұсқа 7" });
  await page.getByRole("button", { name: "Тапсыру" }).click();
  await expect(page.getByText("Нұсқа 7").first()).toBeVisible();
  await logout(page);

  // student without a subscription joins
  const email = uniqueEmail("pupil");
  await register(page, email, "Сынып оқушысы");
  await verifyEmail(page, email);
  await open(page, `/join?code=${code.toLowerCase()}`);
  await page.getByRole("button", { name: "Қосылу" }).click();
  await expect(page.getByRole("status")).toContainText("Сыныпқа қосылдыңыз");

  // the assigned premium version is open, others stay locked
  await open(page, "/start?v=8");
  await expect(versionOption(page, 7)).toContainText("сынып үшін ашық");
  await expect(page.getByRole("link", { name: /Жазылыммен ашу/ })).toBeVisible();
  await startVersion(page, 7);
  await expect(page).toHaveURL(/\/test\//);
  await page.locator("label.option").first().click();
  await expect(page.getByText("Сақталды")).toBeVisible();
  await finishTest(page);
  await expect(page).toHaveURL(/\/results\//);
  await logout(page);

  // teacher sees the result
  await login(page, "teacher@unt.kz", "Teacher12345");
  await open(page, classUrl);
  const row = page.getByTestId("class-results").getByRole("row", { name: /Сынып оқушысы/ });
  await expect(row).toContainText(/\d+\/50/);
});

test("the admin closes a mistake report and gives the teacher role", async ({ page }) => {
  // a student reports from the results page
  const email = await readyStudent(page, "reporter");
  await startVersion(page, 4);
  await expect(page).toHaveURL(/\/test\//);
  await finishTest(page);
  await expect(page).toHaveURL(/\/results\//);
  await page.getByRole("button", { name: /Сұрақта қате бар ма\?/ }).first().click();
  await page.getByRole("textbox", { name: /Сұрақта қате бар ма\?/ }).fill(`E2E report ${email}`);
  await page.getByRole("button", { name: "Жіберу" }).click();
  await expect(page.getByText("Рақмет!")).toBeVisible();
  await logout(page);

  await login(page, "admin@unt.kz", "Admin12345");
  await open(page, "/admin/reports");
  const report = page.getByTestId("report").filter({ hasText: `E2E report ${email}` });
  await expect(report).toBeVisible();
  await report.getByRole("button", { name: "Түзетілді" }).click();
  await expect(page.getByTestId("report").filter({ hasText: `E2E report ${email}` })).toHaveCount(0);

  await open(page, `/admin/users?q=${encodeURIComponent(email)}`);
  const user = page.getByTestId(`user-${email}`);
  await user.getByRole("button", { name: "Мұғалім ету" }).click();
  await expect(page.getByTestId(`user-${email}`)).toContainText("Мұғалім");
});
