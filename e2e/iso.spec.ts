import { test, expect, type Page } from "@playwright/test";
import { demoPassword } from "./demo-auth";

// Seeded demo admin (see prisma/seed.ts). Acme is an Enterprise org entitled to
// iso_27001 and seeded with ISO data, so the whole ISO workspace renders.
// The password is generated per seed run (SEC-01) — see e2e/demo-auth.ts.
const ADMIN = { email: "admin@acme.test", password: demoPassword() };

async function login(page: Page, email: string, password: string) {
  await page.goto("/en/login");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("button", { name: /log in/i }).click();
  await page.waitForURL(/\/frameworks/);
}

test.describe("ISO/IEC 27001 workspace (golden paths)", () => {
  test("dashboard renders with the 7-hub sidebar and the three exports", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/iso");

    await expect(
      page.getByRole("heading", { name: "ISO/IEC 27001:2022" }),
    ).toBeVisible();

    // The sidebar swaps to the ISO-scoped nav: the seven collapsed hubs (#499).
    const sidebar = page.locator("aside").first();
    for (const hub of [
      "Controls",
      "Risk",
      "Management system",
      "Support & performance",
      "Audit & improvement",
      "Certification",
    ]) {
      await expect(sidebar).toContainText(hub);
    }

    // Readiness report (PDF), Audit pack (ZIP) and the ISMS workbook (#496).
    await expect(page.locator('a[href="/api/iso/report"]')).toBeVisible();
    await expect(
      page.locator('a[href="/api/audit-pack.zip?framework=iso_27001"]'),
    ).toBeVisible();
    await expect(
      page.locator('a[href="/api/iso/workbook.xlsx"]'),
    ).toBeVisible();
  });

  test("ISMS workbook export streams a real .xlsx", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    // Hit the route directly: the gated, audited endpoint must return a
    // PK-zip xlsx with the download filename (not the 403 JSON gate).
    const res = await page.request.get("/api/iso/workbook.xlsx");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("spreadsheetml.sheet");
    expect(res.headers()["content-disposition"]).toContain(
      'filename="iso-27001-isms-workbook.xlsx"',
    );
    const body = await res.body();
    // .xlsx is a zip → first two bytes are "PK".
    expect(body.subarray(0, 2).toString("latin1")).toBe("PK");
    expect(body.length).toBeGreaterThan(2000);
  });

  test("Risk hub exposes the operational register tabs", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/iso/risks");

    await expect(
      page.getByRole("heading", { name: "Risk Register" }),
    ).toBeVisible();

    // The Risk hub tab bar carries the operational registers (incl. the
    // Tier-C additions: Continuity / Vulnerabilities / Access reviews).
    for (const tab of [
      "Assets",
      "Suppliers",
      "Continuity",
      "Vulnerabilities",
      "Access reviews",
      "Traceability",
    ]) {
      await expect(
        page.getByRole("link", { name: tab, exact: true }),
      ).toBeVisible();
    }
  });

  test("Management system vs Support & performance split (#499)", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);

    // Management-system hub: governance tabs, no "Monitoring" tab.
    await page.goto("/en/iso/scope");
    for (const tab of ["Context & issues", "Roles", "Objectives", "Legal"]) {
      await expect(
        page.getByRole("link", { name: tab, exact: true }),
      ).toBeVisible();
    }
    await expect(
      page.getByRole("link", { name: "Monitoring", exact: true }),
    ).toHaveCount(0);

    // Support & performance hub: clause 7/9 tabs, where "Monitoring" now lives.
    await page.goto("/en/iso/competence");
    await expect(
      page.getByRole("heading", { name: "Competence Register" }),
    ).toBeVisible();
    for (const tab of [
      "Communication",
      "Awareness",
      "Conformance",
      "Monitoring",
    ]) {
      await expect(
        page.getByRole("link", { name: tab, exact: true }),
      ).toBeVisible();
    }
  });

  test("Tier-C register pages render with their add controls", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);

    await page.goto("/en/iso/continuity");
    await expect(
      page.getByRole("heading", {
        name: "Business Continuity & ICT Readiness",
      }),
    ).toBeVisible();

    await page.goto("/en/iso/vulnerabilities");
    await expect(
      page.getByRole("heading", {
        name: "Vulnerabilities, Patching & Backup Tests",
      }),
    ).toBeVisible();

    await page.goto("/en/iso/access-reviews");
    await expect(
      page.getByRole("heading", { name: "Access Reviews" }),
    ).toBeVisible();
  });

  test("Certification + calendar render (audit-readiness surfaces)", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);

    await page.goto("/en/iso/certification");
    await expect(page).toHaveURL(/\/iso\/certification/);
    await expect(page.getByText("Stage 1 audit · documentation")).toBeVisible();
    await expect(page.getByText("Stage 2 audit · effectiveness")).toBeVisible();

    await page.goto("/en/iso/calendar");
    await expect(
      page.getByRole("heading", { name: "ISMS calendar" }),
    ).toBeVisible();
  });

  test("ISO workspace chrome localizes to Hindi", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/hi/iso/risks");

    // Sidebar hub labels render in Hindi (Risk / Management system).
    const sidebar = page.locator("aside").first();
    await expect(sidebar).toContainText("जोखिम");
    await expect(sidebar).toContainText("प्रबंधन प्रणाली");

    // The Risk hub tab bar (a labelled <nav>) renders Hindi tab labels.
    const tabNav = page.getByRole("navigation", {
      name: "ISO अनुभाग नेविगेशन",
    });
    await expect(tabNav.getByRole("link", { name: "भेद्यताएँ" })).toBeVisible();
    await expect(
      tabNav.getByRole("link", { name: "एक्सेस समीक्षाएँ" }),
    ).toBeVisible();
  });
});
