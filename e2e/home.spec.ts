import { test, expect } from "@playwright/test";

test.describe("marketing home", () => {
  test("renders the hero and framework chips", async ({ page }) => {
    await page.goto("/en");
    await expect(
      page.getByRole("heading", { name: /Governance\. Compliance\. AI\./ }),
    ).toBeVisible();
    await expect(
      page.getByText("DPDP Act 2023", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Start Assessment/i }).first(),
    ).toBeVisible();
  });

  test("robots and sitemap are served", async ({ request }) => {
    expect((await request.get("/robots.txt")).status()).toBe(200);
    expect((await request.get("/sitemap.xml")).status()).toBe(200);
  });

  test("documentation is publicly accessible without authentication", async ({
    page,
  }) => {
    await page.goto("/en/docs");
    await expect(
      page.getByRole("heading", { name: "Governance work, made operational." }),
    ).toBeVisible();
    await expect(page.getByText("Sign in", { exact: true })).toBeVisible();
    await expect(page).not.toHaveURL(/login|signup/);
  });
});
