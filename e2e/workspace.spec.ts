import { test, expect, type Page } from "@playwright/test";
import { demoPassword } from "./demo-auth";

// Seeded demo admin (see prisma/seed.ts). Enterprise org → all nav unlocked.
// The password is generated per seed run (SEC-01) — see e2e/demo-auth.ts.
const ADMIN = { email: "admin@acme.test", password: demoPassword() };

async function login(page: Page, email: string, password: string) {
  await page.goto("/en/login");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("button", { name: /log in/i }).click();
  // Post-login lands on the Framework launcher (Sprint 40).
  await page.waitForURL(/\/frameworks/);
}

test.describe("authenticated workspace (golden paths)", () => {
  test("login lands in the framework launcher with a context sidebar", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    // The shell sidebar is the first <aside> (page rails may add more).
    // On the launcher it shows the Frameworks entry + the Platform section.
    const sidebar = page.locator("aside").first();
    await expect(sidebar).toContainText("Frameworks");
    await expect(sidebar).toContainText("Platform");

    // Opening the DPDP workspace swaps in the DPDP / core GRC nav.
    await page.goto("/en/dashboard");
    await expect(sidebar).toContainText("Mission Control");
    await expect(sidebar).toContainText("Controls");
    await expect(sidebar).toContainText("Board");

    // Opening the SEBI workspace swaps in the SEBI nav.
    await page.goto("/en/sebi");
    await expect(sidebar).toContainText("Obligations");
    await expect(sidebar).toContainText("Incident Timeline");

    // A Platform route shows only Frameworks + Platform — no framework nav.
    await page.goto("/en/admin");
    await expect(sidebar).toContainText("Platform");
    await expect(sidebar).toContainText("Admin");
    await expect(sidebar).not.toContainText("Mission Control");
    await expect(sidebar).not.toContainText("Obligations");
  });

  test("executive dashboard shows KPIs and the compliance journey", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/dashboard");
    await expect(page.getByText("Readiness").first()).toBeVisible();
    await expect(page.getByText(/Compliance journey/i)).toBeVisible();
  });

  test("header has no framework switcher or global search (per-workspace model)", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/dashboard");
    const header = page.locator("header").first();
    // Removed: framework is chosen via the /frameworks launcher, not a header dropdown.
    await expect(
      header.getByRole("button", { name: /Search controls/i }),
    ).toHaveCount(0);
    await expect(
      header.getByRole("button", { name: /^Framework$/ }),
    ).toHaveCount(0);
  });

  test("Action Center renders the priority queue", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/action-center");
    await expect(
      page.getByRole("heading", { name: "Action Center" }),
    ).toBeVisible();
    await expect(
      page.getByText("Critical", { exact: true }).first(),
    ).toBeVisible();
  });

  test("Evidence Hub renders with no dead connector:// links", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/governance/evidence");
    await expect(
      page.getByRole("heading", { name: "Evidence Hub" }),
    ).toBeVisible();
    // The "Open" bug: connector/file evidence linked to non-navigable targets.
    // No anchor should point at the connector:// pseudo-scheme.
    await expect(page.locator('a[href^="connector://"]')).toHaveCount(0);
    // Any file evidence opens via the tenant-scoped streaming route.
    for (const href of await page
      .locator("main a")
      .evaluateAll((as) =>
        as
          .map((a) => a.getAttribute("href") ?? "")
          .filter((h) => h.includes("/evidence/")),
      )) {
      expect(href).toMatch(/\/api\/compliance\/evidence\/[^/]+\/file$/);
    }
  });

  test("Data Stores register renders (DPDP data inventory)", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/governance/data-stores");
    await expect(
      page.getByRole("heading", { name: "Data Stores" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Add data store/i }),
    ).toBeVisible();
  });

  test("Personnel register renders (training + access)", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/governance/personnel");
    await expect(
      page.getByRole("heading", { name: "Personnel" }),
    ).toBeVisible();
    await expect(page.getByText(/Training coverage/i)).toBeVisible();
  });

  test("Framework launcher lists frameworks (owned + buyable)", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/frameworks");
    await expect(
      page.getByRole("heading", { name: "Framework workspaces" }),
    ).toBeVisible();
    // The catalog table lists every framework product, including SEBI CSCRF.
    await expect(page.getByText("SEBI CSCRF").first()).toBeVisible();
    // An entitled org can open a framework workspace ("Open" action button).
    await expect(
      page.getByRole("button", { name: /^Open/ }).first(),
    ).toBeVisible();
  });

  test("Board Portal renders with a PDF export", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/board");
    await expect(
      page.getByRole("heading", { name: "Executive Board Portal" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Board Report PDF/i }),
    ).toBeVisible();
  });

  test("SEBI CSCRF workspace renders for an entitled org", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/sebi");
    await expect(
      page.getByRole("heading", { name: "SEBI CSCRF Workspace" }),
    ).toBeVisible();
    // The sidebar swaps to the SEBI-scoped nav.
    const sidebar = page.locator("aside").first();
    await expect(sidebar).toContainText("SEBI CSCRF");
    await expect(sidebar).toContainText("Obligations");
  });

  test("SEBI Assessment opens the SEBI assessment (not DPDP)", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    // The SEBI assessment renders IN PLACE under /sebi (keeps the SEBI nav).
    await page.goto("/en/sebi/assessment");
    await expect(page).toHaveURL(/\/sebi\/assessment/);
    // PageHeader eyebrow identifies the SEBI assessment (title is the org name).
    await expect(page.getByText("SEBI CSCRF · Assessment")).toBeVisible();
    // Native SEBI controls — not DPDP.
    await expect(page.getByText(/GV\.|PR\.AA|RC\.RP/).first()).toBeVisible();
    // Sidebar stays the SEBI workspace nav (does not flip to DPDP).
    const sidebar = page.locator("aside").first();
    await expect(sidebar).toContainText("SEBI CSCRF");
    await expect(sidebar).toContainText("Obligations");
    await expect(sidebar).not.toContainText("Mission Control");
    // No DPDP-workspace links (Governance / Reports) that would flip the nav.
    await expect(page.locator('main a[href*="/reports/"]')).toHaveCount(0);
    await expect(page.locator('main a[href*="/governance"]')).toHaveCount(0);
  });

  test("SEBI RE profile wizard shows graded categories", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/sebi/profile");
    await expect(
      page.getByRole("heading", { name: "SEBI CSCRF Profile" }),
    ).toBeVisible();
    // Graded scope chips reference standards in scope.
    await expect(page.getByText(/standards in scope/i).first()).toBeVisible();
  });

  test("SEBI incident timeline logs in place (no DPDP redirect)", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/sebi/incident-timeline");
    // Report happens in place — a Log incident button, not a link to governance.
    await expect(
      page.getByRole("button", { name: /Log incident/i }),
    ).toBeVisible();
    await expect(page.locator('main a[href*="/governance"]')).toHaveCount(0);
    // Sidebar stays SEBI.
    await expect(page.locator("aside").first()).toContainText(
      "Incident Timeline",
    );
  });
});
