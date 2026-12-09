import { expect, test } from "@playwright/test";

test("creating a store adds the listed managers and reports failures", async ({ page }) => {
  const added: string[] = [];
  await page.context().route("**/api/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname === "/api/me") {
      await route.fulfill({ json: { email: "owner@example.com", stores: [] } });
    } else if (pathname === "/api/admin/stores" && request.method() === "POST") {
      await route.fulfill({ json: { storeId: "s9", storeName: "Harbor", qrToken: "qr-s9" } });
    } else if (pathname === "/api/admin/stores") {
      await route.fulfill({ json: { stores: [] } });
    } else if (pathname === "/api/admin/stores/s9/members") {
      const { email } = request.postDataJSON();
      if (email === "bad") {
        await route.fulfill({ status: 400, json: { error: "invalid_email", message: "Enter a valid email address." } });
      } else {
        added.push(email);
        await route.fulfill({ json: { member: { email, role: "manager" } } });
      }
    } else {
      await route.abort();
    }
  });

  await page.goto("/admin");
  await page.getByLabel("Store Name").fill("Harbor");
  await page.getByLabel("Employee Roster").fill("Ana");
  await page.getByLabel("Manager emails (optional)").fill("mia@example.com\nbad");
  await page.getByRole("button", { name: "Create store and generate QR" }).click();

  await expect(page.getByText("Store created")).toBeVisible();
  expect(added).toEqual(["mia@example.com"]);
  await expect(page.getByText("bad: Enter a valid email address.")).toBeVisible();
});
