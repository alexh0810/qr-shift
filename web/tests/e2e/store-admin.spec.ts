import { expect, test } from "@playwright/test";

const s1 = { id: "s1", name: "Main Cafe", qr_token: "qr-s1", created_at: "2026-04-01T00:00:00.000Z" };
const s2 = { id: "s2", name: "Harbor Bakery", qr_token: "qr-s2", created_at: "2026-05-11T00:00:00.000Z" };
const ana = { id: "e1", name: "Ana", store_id: "s1", status: "active", created_at: "2026-04-01T00:00:00.000Z" };

async function mockManager(page: import("@playwright/test").Page, added: string[] = []) {
  await page.context().route("**/api/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname === "/api/me") {
      await route.fulfill({
        json: { email: "mia@example.com", stores: [{ ...s1, role: "manager" }, { ...s2, role: "manager" }] },
      });
    } else if (pathname === "/api/admin/stores/s1/employees" && request.method() === "POST") {
      added.push(request.postDataJSON().name);
      await route.fulfill({ json: { employee: { ...ana, id: "e2", name: "Bo" } } });
    } else if (pathname === "/api/admin/stores/s1/employees") {
      await route.fulfill({ json: { store: s1, employees: [ana] } });
    } else if (pathname.startsWith("/api/manager/") && pathname.endsWith("/dashboard")) {
      const store = pathname.includes("qr-s2") ? s2 : s1;
      await route.fulfill({ json: { store, employees: [] } });
    } else {
      await route.abort();
    }
  });
}

test("a manager edits the roster from the store admin console", async ({ page }) => {
  const added: string[] = [];
  await mockManager(page, added);
  await page.goto("/roster/qr-s1");
  await expect(page.getByRole("heading", { name: "Roster", level: 1 })).toBeVisible();
  await expect(page.getByLabel("Name for Ana")).toHaveValue("Ana");
  await expect(page.getByText("Who can sign in")).toHaveCount(0);

  await page.getByLabel("New employee name").fill("Bo");
  await page.getByRole("button", { name: "Add employee" }).click();
  await expect.poll(() => added).toEqual(["Bo"]);

  const nav = page.getByRole("navigation", { name: "Manager navigation" });
  await expect(nav.getByRole("link", { name: "Roster" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "My stores" })).toHaveAttribute("href", "/stores");
});

test("the store switcher keeps the section and changes the store", async ({ page }) => {
  await mockManager(page);
  await page.goto("/dashboard/qr-s1");
  await page.getByLabel("Store").selectOption("qr-s2");
  await expect(page).toHaveURL(/\/dashboard\/qr-s2$/);
});
