import { expect, test, type Page } from "@playwright/test";

test.use({ timezoneId: "UTC" });

const qrToken = "e2e-pay-periods";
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
  const payPeriods: unknown[] = [];
  const closePosts: unknown[] = [];
  let correctionPosts = 0;

  await page.context().route("**/api/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname === "/api/me") {
      await route.fulfill({ json: me });
    } else if (pathname === `/api/manager/${qrToken}/pay-periods`) {
      const body = request.postDataJSON();
      closePosts.push(body);
      const period = { id: "pp1", ...body, closed_at: "2026-11-30T08:00:00.000Z", closed_by: me.email };
      payPeriods.push(period);
      await route.fulfill({ json: { pay_period: period } });
    } else if (pathname === `/api/manager/${qrToken}/reports`) {
      if (request.method() === "POST") {
        correctionPosts += 1;
        await route.fulfill({ json: { ok: true, clockOutLogId: "out-1" } });
      } else {
        await route.fulfill({
          json: { store, employees: [employee], timelogs, corrections: [], pay_periods: payPeriods },
        });
      }
    } else {
      await route.abort();
    }
  });

  await page.goto(`/reports/${qrToken}`);
  const dates = page.locator('input[type="date"]');
  await dates.nth(0).fill("2026-04-20");
  await dates.nth(1).fill("2026-04-20");
  await page.getByRole("combobox").selectOption(employee.id);
  return { closePosts, correctionPosts: () => correctionPosts };
}

test("closing a period shows the banner and blocks edits inside it", async ({ page }) => {
  const seen = await openReports(page);

  await page.getByRole("button", { name: "Close period" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Close period" }).click();

  await expect(page.getByText("Closed pay period 20-04-2026 to 20-04-2026")).toBeVisible();
  await expect(page.getByRole("button", { name: "Close period" })).toHaveCount(0);
  expect(seen.closePosts).toEqual([{ starts_on: "2026-04-20", ends_on: "2026-04-20" }]);

  const clockOut = page.locator('input[type="text"]:visible').nth(1);
  await clockOut.fill("17:00");
  await clockOut.press("Enter");

  await expect(page.getByText("This shift is in a closed pay period.")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(seen.correctionPosts()).toBe(0);
});

test("dismissing the confirm dialog closes nothing", async ({ page }) => {
  const seen = await openReports(page);

  await page.getByRole("button", { name: "Close period" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();

  await expect(page.getByRole("button", { name: "Close period" })).toBeVisible();
  expect(seen.closePosts).toEqual([]);
});
