import { expect, test } from "@playwright/test";

const s1 = { id: "s1", name: "Main Cafe", qr_token: "qr-s1", created_at: "2026-04-01T00:00:00.000Z" };
const s2 = { id: "s2", name: "Harbor Bakery", qr_token: "qr-s2", created_at: "2026-05-11T00:00:00.000Z" };

test("Users lists everyone per store and adds a manager to the picked stores", async ({ page }) => {
  const added: string[] = [];
  await page.context().route("**/api/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname === "/api/me") {
      await route.fulfill({ json: { email: "owner@example.com", stores: [{ ...s1, role: "owner" }, { ...s2, role: "owner" }] } });
    } else if (pathname === "/api/admin/stores") {
      await route.fulfill({ json: { stores: [s1, s2] } });
    } else if (pathname.endsWith("/members") && request.method() === "POST") {
      added.push(`${pathname.split("/")[4]}:${request.postDataJSON().email}`);
      await route.fulfill({ json: { member: { email: "leo@example.com", role: "manager" } } });
    } else if (pathname === "/api/admin/stores/s1/members") {
      await route.fulfill({
        json: { members: [{ email: "owner@example.com", role: "owner" }, { email: "mia@example.com", role: "manager" }] },
      });
    } else if (pathname === "/api/admin/stores/s2/members") {
      await route.fulfill({ json: { members: [{ email: "owner@example.com", role: "owner" }] } });
    } else {
      await route.abort();
    }
  });

  await page.goto("/admin/users");
  await expect(page.getByRole("heading", { name: "Users", level: 1 })).toBeVisible();
  await expect(page.getByRole("rowheader", { name: "mia@example.com" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove mia@example.com from Main Cafe" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Remove owner@example.com/ })).toHaveCount(0);

  await page.getByLabel("Email").fill("leo@example.com");
  await page.getByRole("checkbox", { name: "Harbor Bakery" }).check();
  await page.getByRole("button", { name: "Add manager" }).click();
  await expect.poll(() => added).toEqual(["s2:leo@example.com"]);
});

test("Admin console nav links Stores and Users", async ({ page }) => {
  await page.context().route("**/api/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/me") {
      await route.fulfill({ json: { email: "owner@example.com", stores: [{ ...s1, role: "owner" }] } });
    } else if (pathname === "/api/admin/stores") {
      await route.fulfill({ json: { stores: [s1] } });
    } else {
      await route.abort();
    }
  });
  await page.goto("/admin");
  const nav = page.getByRole("navigation", { name: "Manager navigation" });
  await expect(nav.getByRole("link", { name: "Stores" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Users" })).toHaveAttribute("href", "/admin/users");
});
