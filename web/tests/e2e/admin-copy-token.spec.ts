import { expect, test } from "@playwright/test";

const store = { id: "s1", name: "Main Cafe", qr_token: "qr-s1-full-token", created_at: "2026-04-01T00:00:00.000Z" };

test("a blocked clipboard shows the full token instead of a browser error", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new DOMException("Write permission denied.", "NotAllowedError")) },
    });
  });
  await page.context().route("**/api/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/me") {
      await route.fulfill({ json: { email: "owner@example.com", stores: [{ ...store, role: "owner" }] } });
    } else if (pathname === "/api/admin/stores") {
      await route.fulfill({ json: { stores: [store] } });
    } else {
      await route.fulfill({ status: 404, json: { error: "not_found", message: "Not found" } });
    }
  });

  await page.goto("/admin");
  await page.getByRole("button", { name: "Copy token for Main Cafe" }).click();
  await expect(page.getByText("Couldn't copy. Select the token and copy it: qr-s1-full-token")).toBeVisible();
});
