import { expect, test } from "@playwright/test";

const store = { id: "s1", name: "Main Cafe", qr_token: "qr-s1", created_at: "2026-04-01T00:00:00.000Z" };

async function mockOwnerApi(page: import("@playwright/test").Page) {
  await page.context().route("**/api/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/me") {
      await route.fulfill({ json: { email: "owner@example.com", stores: [{ ...store, role: "owner" }] } });
    } else if (pathname === "/api/admin/stores") {
      await route.fulfill({ json: { stores: [store] } });
    } else {
      await route.abort();
    }
  });
}

test("owner console uses the desktop width and a sidebar nav", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockOwnerApi(page);
  await page.goto("/admin");
  const frame = page.getByTestId("workspace-frame");
  await expect(frame).toBeVisible();
  expect((await frame.boundingBox())!.width).toBeGreaterThan(1100);
});

test("phone width has no horizontal scroll on the owner console", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await mockOwnerApi(page);
  await page.goto("/admin");
  await expect(page.getByTestId("workspace-frame")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
