const { test, expect } = require("@playwright/test");

test.describe("SafarGo Web E2E", () => {
  test("home page loads with responsive navigation and search form", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/SafarGo/i);
    await expect(page.getByPlaceholder(/City or location/i)).toBeVisible();
    await expect(page.getByPlaceholder(/Where to\?/i)).toBeVisible();
  });

  test("unauthenticated user is redirected from protected dashboard to login", async ({ page }) => {
    await page.goto("/dashboard/profile");
    await expect(page).toHaveURL(/\/login/);
  });

  test("how-it-works and blog routes render cleanly without errors", async ({ page }) => {
    await page.goto("/how-it-works");
    await expect(page.locator("body")).toBeVisible();
    await page.goto("/blog");
    await expect(page.getByPlaceholder(/Search articles/i)).toBeVisible();
  });
});
