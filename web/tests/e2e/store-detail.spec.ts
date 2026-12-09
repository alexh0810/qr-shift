import { expect, test } from "@playwright/test";

const store = { id: "s1", name: "Main Cafe", qr_token: "qr-s1", created_at: "2026-04-01T00:00:00.000Z" };
const settings = { qr_mode: "printed", has_location: false, lat: null, lng: null, radius_m: 100, display_key: null };

test("Manage roster opens the store page with roster, managers and QR settings", async ({ page }) => {
  let added: unknown;
  await page.context().route("**/api/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname === "/api/me") {
      await route.fulfill({ json: { email: "owner@example.com", stores: [{ ...store, role: "owner" }] } });
    } else if (pathname === "/api/admin/stores") {
      await route.fulfill({ json: { stores: [store] } });
    } else if (pathname === "/api/admin/stores/s1/employees" && request.method() === "POST") {
      added = request.postDataJSON();
      await route.fulfill({ json: { employee: { id: "e2", name: "Bo", status: "active" } } });
    } else if (pathname === "/api/admin/stores/s1/employees") {
      await route.fulfill({ json: { store, employees: [{ id: "e1", name: "Ana", status: "active" }] } });
    } else if (pathname === "/api/admin/stores/s1/members") {
      await route.fulfill({ json: { members: [{ email: "owner@example.com", role: "owner" }] } });
    } else if (pathname === "/api/admin/stores/s1/qr-settings") {
      await route.fulfill({ json: settings });
    } else {
      await route.fulfill({ status: 404, json: { error: "not_found", message: "Not found" } });
    }
  });

  await page.goto("/admin");
  await page.getByRole("link", { name: "Manage roster" }).click();
  await expect(page).toHaveURL(/\/admin\/stores\/s1$/);
  await expect(page.getByRole("heading", { name: "Main Cafe" })).toBeVisible();
  await expect(page.getByLabel("Name for Ana")).toHaveValue("Ana");
  await expect(page.getByText("owner@example.com")).toBeVisible();

  await page.getByPlaceholder("Add employee name").fill("Bo");
  await page.getByRole("button", { name: "Add employee" }).click();
  await expect.poll(() => added).toEqual({ name: "Bo" });

  await page.getByRole("link", { name: "Stores", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
});

test("a store the owner cannot access shows the error and a way back", async ({ page }) => {
  await page.context().route("**/api/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/me") {
      await route.fulfill({ json: { email: "owner@example.com", stores: [{ ...store, role: "owner" }] } });
    } else {
      await route.fulfill({ status: 403, json: { error: "forbidden", message: "You don't have access to this store." } });
    }
  });

  await page.goto("/admin/stores/s1");
  await expect(page.getByRole("alert").filter({ hasText: "You don't have access to this store." }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "All stores" }).first()).toBeVisible();
});
