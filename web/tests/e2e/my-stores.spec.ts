import { expect, test } from "@playwright/test";

test("My stores lists each store once, linking to its dashboard", async ({
  page,
}) => {
  await page.context().route("**/api/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/me") {
      await route.fulfill({
        json: {
          email: "mia@example.com",
          stores: [
            { id: "s1", name: "Main Cafe", qr_token: "qr-s1", role: "manager" },
            { id: "s2", name: "Harbor", qr_token: "qr-s2", role: "owner" },
          ],
        },
      });
    } else {
      await route.abort();
    }
  });

  await page.goto("/stores");
  await expect(
    page.getByRole("link", { name: /Main Cafe\s*Manager/ }),
  ).toHaveAttribute("href", "/dashboard/qr-s1");
  await expect(
    page.getByRole("link", { name: /Harbor\s*Owner/ }),
  ).toHaveAttribute("href", "/dashboard/qr-s2");
});

test("landing page has a sign-in entry to My stores", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Sign in" }),
  ).toHaveAttribute("href", "/stores");
});

test("signed-out visitors on My stores see the sign-in form", async ({
  page,
}) => {
  await page
    .context()
    .route("**/api/**", (route) =>
      route.fulfill({
        status: 401,
        json: { error: "unauthenticated", message: "Sign in to continue." },
      }),
    );
  await page.goto("/stores");
  await expect(
    page.getByRole("heading", { name: "Sign in to QRShift" }),
  ).toBeVisible();
});

test("landing header fits on one line at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  const box = await page
    .getByRole("banner")
    .getByRole("link", { name: "Sign in" })
    .boundingBox();
  expect(box!.height).toBeLessThan(50);
});

test("My stores shows an empty state when the user has no stores", async ({
  page,
}) => {
  await page
    .context()
    .route("**/api/me", (route) =>
      route.fulfill({ json: { email: "mia@example.com", stores: [] } }),
    );
  await page.goto("/stores");
  await expect(page.getByText("No stores yet")).toBeVisible();
});

test("owner console links back to My stores", async ({ page }) => {
  await page.context().route("**/api/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/me") {
      await route.fulfill({ json: { email: "mia@example.com", stores: [] } });
    } else if (pathname === "/api/admin/stores") {
      await route.fulfill({ json: { stores: [] } });
    } else {
      await route.abort();
    }
  });
  await page.goto("/admin");
  await expect(page.getByRole("link", { name: "My stores" })).toHaveAttribute(
    "href",
    "/stores",
  );
});
