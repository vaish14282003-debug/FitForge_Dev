import { expect, test } from "@playwright/test";
import { DEMO, logIn, writesAllowed } from "./helpers";

test.beforeEach(async ({ page }) => {
  await logIn(page, DEMO.member);
});

test("member dashboard shows streak, today's workout and the tab bar on phones @mobile", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Vaishnavi");
  await expect(page.getByText("Day streak")).toBeVisible();
  await expect(page.getByRole("link", { name: /start workout/i })).toBeVisible();
});

test("workouts, progress and nutrition pages load", async ({ page }) => {
  await page.getByRole("link", { name: "Workouts" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("workouts");
  await page.getByRole("link", { name: "Progress" }).first().click();
  await expect(page.getByRole("heading", { name: "Body weight" }).first()).toBeVisible();
  await page.getByRole("link", { name: "Nutrition" }).first().click();
  await expect(page.getByText("Calories").first()).toBeVisible();
});

test("the bell opens notifications", async ({ page }) => {
  await page.getByRole("button", { name: /^Notifications/ }).click();
  await expect(page.getByRole("dialog", { name: "Notifications" })).toBeVisible();
});

test("logging a weigh-in updates progress", async ({ page }) => {
  test.skip(!writesAllowed, "writes a weigh-in");
  await page.goto("/progress");
  await page.getByRole("button", { name: "Log weigh-in" }).click();
  await page.getByLabel("Weight (kg)").fill("61.4");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Weigh-in saved")).toBeVisible();
  await expect(page.getByText("61.4 kg").first()).toBeVisible();
});

test("the welcome tour can be replayed from the profile and points at the phone tab bar @mobile", async ({ page, isMobile }) => {
  await page.goto("/profile");
  await page.getByRole("button", { name: "Take the tour again" }).click();

  const tour = page.getByRole("dialog");
  await expect(tour.getByRole("heading", { name: /Welcome to FitForge/ })).toBeVisible();
  await tour.getByRole("button", { name: "Show me around" }).click();
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(tour.getByRole("heading", { name: "Workouts" })).toBeVisible();

  // The card stays on screen, and on phones it sits above the bottom tab bar it points at.
  // It slides into place, so wait until it stops moving.
  let previous = -1;
  await expect
    .poll(async () => {
      const y = (await tour.boundingBox())!.y;
      const settled = Math.abs(y - previous) < 0.5;
      previous = y;
      return settled;
    }, { intervals: [150] })
    .toBe(true);
  const box = (await tour.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  if (isMobile) {
    const tab = page.locator('nav[aria-label="Main"] >> visible=true').getByRole("link", { name: "Workouts" });
    expect(box.y + box.height).toBeLessThanOrEqual((await tab.boundingBox())!.y);
  }

  await page.keyboard.press("Escape");
  await expect(tour).toBeHidden();
});

test("a workout finished without signal is kept on the phone and uploaded later", async ({ page, context }) => {
  test.skip(!writesAllowed, "logs a workout");
  await page.goto("/workouts");
  await page.getByRole("link", { name: /^Start (this )?workout$/ }).first().click();
  await page.getByRole("button", { name: "Mark set 1 done" }).first().click();

  await context.setOffline(true);
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByText("Workout saved on this phone")).toBeVisible();
  await expect(page.getByText("1 workout waiting to upload")).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText("Offline workout uploaded")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/waiting to upload/)).toBeHidden();
});

test("the installed app opens pages without signal @mobile", async ({ page, context }) => {
  await page.goto("/workouts");
  const hasWorker = await page.evaluate(async () => {
    const registration = await Promise.race([
      navigator.serviceWorker?.ready,
      new Promise((resolve) => setTimeout(() => resolve(null), 5000)),
    ]);
    return !!registration;
  });
  test.skip(!hasWorker, "the service worker only runs in production builds");
  // The first visit installed the worker; this one is served through it and remembered.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("You're offline. Workouts save to this phone.")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Start (this )?workout$/ }).first()).toBeVisible();
  await context.setOffline(false);
});

test("adding a meal asks for missing portions and shows the numbers before saving @mobile", async ({ page }) => {
  // The save is answered here, so this test never writes to the diary.
  let saved: Record<string, unknown> | undefined;
  await page.route("**/api/nutrition/entries", async (route) => {
    saved = route.request().postDataJSON();
    await route.fulfill({ status: 201, json: {} });
  });
  await page.route("**/api/nutrition/attempts", (route) => route.fulfill({ status: 204 }));
  await page.goto("/nutrition");
  const addButton = page.getByRole("button", { name: "Add", exact: true }).first();
  // Clear of the tab bar that floats over the bottom of the page on phones.
  await addButton.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await addButton.click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByLabel("What did you eat?").fill("Paneer bhurji with 2 rotis");
  await dialog.getByRole("button", { name: "Continue" }).click();

  await expect(dialog.getByRole("heading", { name: "Let's confirm your portions" })).toBeVisible();
  await dialog.getByRole("button", { name: "50 g", exact: true }).click();
  await dialog.getByRole("button", { name: "1 tsp", exact: true }).click();
  await dialog.getByRole("button", { name: /^Medium/ }).click();
  await dialog.getByRole("button", { name: "See nutrition" }).click();

  await expect(dialog.getByText("Portions confirmed")).toBeVisible();
  expect(saved).toBeUndefined();
  await dialog.getByRole("button", { name: "Confirm and add" }).click();
  await expect.poll(() => saved).toMatchObject({ meal: "BREAKFAST", name: "Paneer bhurji with 2 rotis", calories: 440, source: "describe", portionsAsked: 3, portionsConfirmed: 3 });
});

test("a meal photo that can't be read leads back to describing it, and nothing is saved @mobile", async ({ page }) => {
  // The photo reader's download is refused, as on a bad connection; no saves reach the diary.
  await page.route("https://huggingface.co/**", (route) => route.abort());
  await page.route("**/api/nutrition/attempts", (route) => route.fulfill({ status: 204 }));
  let saves = 0;
  await page.route("**/api/nutrition/entries", (route) => (saves++, route.fulfill({ status: 201, json: {} })));
  await page.goto("/nutrition");
  const addButton = page.getByRole("button", { name: "Add", exact: true }).first();
  await addButton.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await addButton.click();
  const dialog = page.locator("dialog[open]");
  await expect(dialog.getByRole("button", { name: /Snap your plate/ })).toBeVisible();
  // A tiny real PNG (1 × 1 pixel).
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==", "base64");
  await dialog.getByLabel("Meal photo").setInputFiles({ name: "plate.png", mimeType: "image/png", buffer: png });
  await expect(dialog.getByRole("img", { name: "Your meal photo" })).toBeVisible();
  await expect(dialog.getByText(/read on this device and never uploaded/)).toBeVisible();
  await dialog.getByRole("button", { name: "Describe it instead" }).click({ timeout: 30_000 });
  await expect(dialog.getByLabel("What did you eat?")).toBeVisible();
  expect(saves).toBe(0);
});

test("recovery: readiness, muscle recovery and a check-in that marks sore muscles @mobile", async ({ page }) => {
  // The check-in is answered here, so this test never writes one.
  let sent: Record<string, unknown> | undefined;
  await page.route("**/api/intelligence/check-in", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { checkIn: { id: "x", ...sent } } });
  });
  await page.goto("/recovery");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ready");
  await expect(page.getByRole("img", { name: /Readiness \d+ out of 100/ }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Muscle recovery" })).toBeVisible();
  await expect(page.getByText(/not a medical assessment/i).first()).toBeVisible();

  const checkIn = page.locator("#check-in");
  await checkIn.getByRole("button", { name: /Good/ }).click();
  const quads = checkIn.locator("g[role=button][aria-label^='Legs (quads)']");
  // Each tap steps not sore → a little → sore → very sore → not sore, whatever was saved before.
  const soreChip = checkIn.getByRole("button", { name: /^Legs: Sore\./ });
  for (let i = 0; i < 4 && !(await soreChip.isVisible()); i++) await quads.click();
  await expect(soreChip).toBeVisible();
  await checkIn.getByRole("button", { name: /check-in$/ }).click();
  await expect.poll(() => sent).toMatchObject({ energy: 4, soreness: [{ group: "LEGS", level: 2 }] });
});

test("festive theme shows around a festival and can be turned off @mobile", async ({ page }) => {
  // Preview Christmas whatever today's date is; the choice is stored on this device only.
  await page.goto("/member?festival=christmas");
  await expect(page.locator("canvas[data-festive=snow]")).toBeAttached();
  await expect(page.getByText("Merry Christmas!")).toBeVisible();
  await page.getByRole("button", { name: "Close greeting" }).click();
  await expect(page.getByText("Merry Christmas!")).toBeHidden();
  // A bauble hangs from the page title, and snow sits on the stat tiles.
  await expect(page.locator("h1 svg.festive-swing")).toBeVisible();

  // Good news gets a burst of snow; the check-in is answered here, so nothing is saved.
  await page.route("**/api/intelligence/check-in", (route) => route.fulfill({ json: { checkIn: { id: "x" } } }));
  await page.goto("/recovery");
  await page.locator("#check-in").getByRole("button", { name: /Good/ }).click();
  await page.locator("#check-in").getByRole("button", { name: /check-in$/ }).click();
  // One burst from the tapped button, one from the "Checked in" message.
  await expect(page.locator("canvas[data-festive-burst=snow]").first()).toBeAttached();
  await page.goto("/member");

  await page.getByRole("button", { name: "Turn off snowfall" }).click();
  await expect(page.locator("canvas[data-festive]")).toHaveCount(0);
  await expect(page.locator("h1 svg.festive-swing")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Turn on snowfall" })).toBeVisible();
  await expect(page.locator("canvas[data-festive]")).toHaveCount(0);

  // The profile switch turns every festival off, including the switch in the header.
  await page.getByRole("button", { name: "Turn on snowfall" }).click();
  await page.goto("/profile");
  await page.getByRole("switch", { name: "Festive themes" }).click();
  await expect(page.locator("canvas[data-festive]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /snowfall/ })).toHaveCount(0);
  await page.goto("/member?festival=none");
});
