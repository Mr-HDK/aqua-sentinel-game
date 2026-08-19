import { expect, test } from "@playwright/test";

test("loads, enters the watershed, and opens field UI", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop");
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/");
  await expect(page).toHaveTitle("Aqua Sentinel V3");
  await expect(page.locator("#loading")).toBeHidden({ timeout: 20_000 });
  await page.locator("#skip-cinematic").click();
  await expect(page.locator("#start-game")).toBeVisible();
  await page.locator("#start-game").click();
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#objective-text")).toContainText("Speak with 3 residents");
  await expect(page.locator("#game-canvas")).toBeVisible();

  await page.keyboard.press("v");
  await expect(page.locator("#first-person-reticle")).toHaveClass(/is-visible/);
  await expect(page.locator("#camera-toggle")).toHaveText("3P");
  await page.keyboard.press("v");
  await expect(page.locator("#first-person-reticle")).not.toHaveClass(/is-visible/);

  await page.keyboard.down("w");
  await page.waitForTimeout(650);
  await page.keyboard.up("w");
  await page.locator("#settings-toggle").click();
  await expect(page.locator("#settings")).toBeVisible();
  await page.locator('[data-close="settings"]').click();
  await expect(page.locator("#settings")).toBeHidden();
  await page.waitForTimeout(5200);
  await page.screenshot({ path: testInfo.outputPath("aqua-sentinel-v3.png") });

  expect(errors).toEqual([]);
});

test("mobile layout exposes touch controls without overlap blockers", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile");
  await page.goto("/");
  await expect(page.locator("#loading")).toBeHidden({ timeout: 20_000 });
  await page.locator("#skip-cinematic").click();
  await page.locator("#start-game").click();
  await expect(page.locator("#touch-controls")).toBeVisible();
  await expect(page.locator("#touch-interact")).toBeVisible();
  await expect(page.locator("#objective")).toBeVisible();
  await page.waitForTimeout(5200);
  await page.screenshot({ path: testInfo.outputPath("aqua-sentinel-v3-mobile.png") });
});
