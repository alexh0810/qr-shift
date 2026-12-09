import { expect, test, type Page } from "@playwright/test";

test.use({ timezoneId: "UTC" });

const qrToken = "e2e-reports-print";
const store = { id: "store-1", name: "Demo Store", qr_token: qrToken, timezone: "UTC" };
const employee = { id: "emp-1", name: "Alex", store_id: store.id, created_at: "2026-04-01T06:00:00.000Z" };
const me = {
  email: "manager@example.com",
  stores: [{ id: store.id, name: store.name, qr_token: qrToken, role: "manager" }],
};
const timelogs = [
  { id: "in-1", employee_id: employee.id, store_id: store.id, type: "IN", timestamp: "2026-04-20T08:00:00.000Z" },
  { id: "out-1", employee_id: employee.id, store_id: store.id, type: "OUT", timestamp: "2026-04-20T16:00:00.000Z" },
];

async function openReports(page: Page) {
  await page.context().route("**/api/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/me") {
      await route.fulfill({ json: me });
    } else if (pathname === `/api/manager/${qrToken}/reports`) {
      await route.fulfill({
        json: { store, employees: [employee], timelogs, corrections: [], pay_periods: [] },
      });
    } else {
      await route.abort();
    }
  });

  await page.goto(`/reports/${qrToken}`);
  const dates = page.locator('input[type="date"]');
  await dates.nth(0).fill("2026-04-20");
  await dates.nth(1).fill("2026-04-20");
  await page.getByRole("combobox").selectOption(employee.id);
}

test("print view hides controls and keeps the report", async ({ page }) => {
  await openReports(page);
  await expect(page.getByRole("button", { name: "Print / PDF" })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  for (const name of ["Print / PDF", "Export CSV", "Refresh", "Sign out"]) {
    await expect(page.getByRole("button", { name })).toBeHidden();
  }
  await expect(page.locator('input[type="date"]').first()).toBeHidden();
  await expect(page.getByRole("heading", { name: "Demo Store" })).toBeVisible();
  await expect(page.getByText("Alex").first()).toBeVisible();
});
