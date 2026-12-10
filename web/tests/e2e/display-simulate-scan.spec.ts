import { expect, test } from "@playwright/test";

const qr = { store_name: "Harbor Bakery", qr_token: "qr-h", window: 42, sig: "sig-1", refresh_in_ms: 30_000 };

test.beforeEach(async ({ page }) => {
  await page.context().route("**/api/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/display/s1/qr") await route.fulfill({ json: qr });
    else await route.abort();
  });
});

test("demo display link opens the current scan URL in a phone-sized window", async ({ page }) => {
  await page.goto("/display/s1?demo=1#key-one");
  await expect(page.getByRole("heading", { name: "Harbor Bakery" })).toBeVisible();

  const popupPromise = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Simulate scan" }).click();
  const popup = await popupPromise;
  expect(popup.url()).toMatch(/\/scan\/qr-h\?w=42&sig=sig-1$/);
});

test("the normal display link has no Simulate scan button", async ({ page }) => {
  await page.goto("/display/s1#key-one");
  await expect(page.getByRole("heading", { name: "Harbor Bakery" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Simulate scan" })).toHaveCount(0);
});
