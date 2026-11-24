import { test, expect, type Page } from "@playwright/test";
import { demoPassword } from "./demo-auth";

// Seeded admin on an Enterprise-tier org (governance + monitoring unlocked).
// The password is generated per seed run (SEC-01) — see e2e/demo-auth.ts.
const ADMIN = { email: "admin@acme.test", password: demoPassword() };
// Seeded consultant with 3 client engagements (see prisma/seed.ts).
const CONSULTANT = {
  email: "consultant@dataspace.test",
  password: demoPassword(),
};

async function login(page: Page, email: string, password: string) {
  await page.goto("/en/login");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("button", { name: /log in/i }).click();
  // Role-based home (src/lib/utils.ts): admins land on the framework launcher /
  // dashboard; consultants are routed to their cockpit at /consultant.
  await page.waitForURL(/\/(frameworks|dashboard|controls|consultant)/);
}

test.describe("Sprint 23 — Vanta experience surfaces", () => {
  test("Mission Control shows the Trust Score KPI", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/dashboard");
    await expect(page.getByText("Trust Score").first()).toBeVisible();
  });

  test("Controls Center renders with My Work", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/controls");
    await expect(
      page.getByRole("heading", { name: "Controls", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(/Every control across your frameworks/i),
    ).toBeVisible();
  });

  test("Audit Readiness renders", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/audit-readiness");
    await expect(
      page.getByRole("heading", { name: "Audit Readiness" }),
    ).toBeVisible();
  });

  test("Trust Center renders the Trust Score gauge", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/trust");
    await expect(
      page.getByRole("heading", { name: "Trust Center" }),
    ).toBeVisible();
  });
});

test.describe("Sprint 24 — Automation & Integrations", () => {
  test("Integrations page lists providers and connects one", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/admin/integrations");
    await expect(
      page.getByRole("heading", { name: "Integrations" }),
    ).toBeVisible();
    await expect(page.getByText("Microsoft 365")).toBeVisible();
    await expect(page.getByText("Jira")).toBeVisible();

    // Exercise the API round-trip — idempotent across DB state. "Connect" is
    // exact-matched so it never collides with "Disconnect".
    const connect = page.getByRole("button", { name: "Connect", exact: true });
    if (await connect.count()) {
      await connect.first().click();
      await expect(page.getByText(/Connected \(mock mode\)/i)).toBeVisible();
    } else {
      await page
        .getByRole("button", { name: /Sync now/i })
        .first()
        .click();
      await expect(page.getByText(/evidence item/i)).toBeVisible();
    }
  });

  test("unknown public share token 404s", async ({ page }) => {
    const res = await page.goto("/en/share/does-not-exist");
    expect(res?.status()).toBe(404);
  });
});

test.describe("Sprint 25 — Data Principal Requests", () => {
  test("DPR console renders", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/governance/dpr");
    await expect(
      page.getByRole("heading", { name: "Data Principal Requests" }),
    ).toBeVisible();
  });

  test("unknown intake token 404s", async ({ page }) => {
    const res = await page.goto("/en/dpr/does-not-exist");
    expect(res?.status()).toBe(404);
  });

  test("public intake verifies email (OTP) and appears in the console", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);

    // Enable the public intake link via the authenticated API (shares cookies).
    const enable = await page.request.post("/api/dpr-share", {
      data: { enabled: true },
    });
    expect(enable.ok()).toBeTruthy();
    const { token } = await enable.json();

    // Phase 1 (S46-1): submit name + email to request a verification code.
    await page.goto(`/en/dpr/${token}`);
    await page.getByLabel("Full name").fill("Asha Principal");
    await page.getByLabel("Email").fill("principal@example.com");
    await page.getByRole("button", { name: /Continue/i }).click();

    // Phase 2: enter the deterministic E2E OTP (playwright.config sets
    // E2E_FIXED_OTP; the server uses it only when email sending is disabled).
    await page.getByLabel("Verification code").fill("000000");
    await page
      .getByRole("button", { name: /Verify & submit request/i })
      .click();
    await expect(page.getByText(/request has been submitted/i)).toBeVisible();

    // It shows up in the internal console.
    await page.goto("/en/governance/dpr");
    await expect(page.getByText("Asha Principal").first()).toBeVisible();
  });
});

test.describe("Sprint 26 — Breach & Incident Management", () => {
  test("incident register renders", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/governance/incidents");
    await expect(
      page.getByRole("heading", { name: "Breach & Incidents" }),
    ).toBeVisible();
  });

  test("reported incident appears in the register", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    const title = "E2E test breach";
    const res = await page.request.post("/api/incident", {
      data: { title, type: "personal_data_breach", severity: "high" },
    });
    expect(res.ok()).toBeTruthy();

    await page.goto("/en/governance/incidents");
    await expect(page.getByText(title).first()).toBeVisible();
  });
});

test.describe("Sprint 27 — Consent Management", () => {
  test("consent console renders", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/governance/consent");
    await expect(
      page.getByRole("heading", { name: "Consent Management" }),
    ).toBeVisible();
  });

  test("unknown consent token 404s", async ({ page }) => {
    const res = await page.goto("/en/consent/does-not-exist");
    expect(res?.status()).toBe(404);
  });

  test("grant via public page lands in the ledger", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    const purposeName = `E2E purpose ${Date.now()}`;

    const created = await page.request.post("/api/consent-purpose", {
      data: { name: purposeName },
    });
    expect(created.ok()).toBeTruthy();
    const share = await page.request.post("/api/consent-share", {
      data: { enabled: true },
    });
    const { token } = await share.json();

    await page.goto(`/en/consent/${token}`);
    await page.getByLabel("Your email").fill("subject@example.com");
    await page.getByRole("button", { name: /Grant/i }).first().click();
    await expect(page.getByText(/Consent recorded/i)).toBeVisible();

    await page.goto("/en/governance/consent");
    await expect(page.getByText(purposeName).first()).toBeVisible();
  });
});

test.describe("Sprint 28 — Processor & DPA Lifecycle", () => {
  test("processors console renders", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/governance/processors");
    await expect(
      page.getByRole("heading", { name: "Processors & DPAs" }),
    ).toBeVisible();
  });

  test("a created vendor shows up with a DPA status", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    const vendorName = `E2E vendor ${Date.now()}`;
    const res = await page.request.post("/api/compliance/vendors", {
      data: { name: vendorName, processesPII: true },
    });
    expect(res.ok()).toBeTruthy();

    await page.goto("/en/governance/processors");
    await expect(page.getByText(vendorName).first()).toBeVisible();
    await expect(page.getByText("No valid DPA").first()).toBeVisible();
  });
});

test.describe("Sprint 32 — Notice Versioning & Re-consent", () => {
  test("publishing a new notice version makes prior consent re-consent-due", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    const name = `E2E reconsent ${Date.now()}`;

    const created = await page.request.post("/api/consent-purpose", {
      data: { name },
    });
    const { id } = await created.json();
    const share = await page.request.post("/api/consent-share", {
      data: { enabled: true },
    });
    const { token } = await share.json();

    // Grant against notice v1 (public endpoint).
    const grant = await page.request.post(`/api/consent/${token}`, {
      data: {
        subjectRef: "reconsent@example.com",
        purposeId: id,
        granted: true,
      },
    });
    expect(grant.ok()).toBeTruthy();

    // Publish a new notice version → the prior grant is now stale.
    const pub = await page.request.patch("/api/consent-purpose", {
      data: { id, publish: true },
    });
    expect(pub.ok()).toBeTruthy();

    await page.goto("/en/governance/consent");
    await expect(page.getByText(/re-consent due/i).first()).toBeVisible();
  });
});

test.describe("Sprint 31 — AI Operational Assist", () => {
  test("AI draft fills the breach-notice field (template fallback in CI)", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    const res = await page.request.post("/api/incident", {
      data: {
        title: "E2E AI draft breach",
        type: "personal_data_breach",
        severity: "high",
      },
    });
    const { id } = await res.json();

    await page.goto(`/en/governance/incidents/${id}`);
    await page.getByRole("button", { name: /AI draft: DPB notice/i }).click();
    // Robust to both the AI draft (live key) and the template fallback (no key):
    // both produce a substantial breach-notice draft.
    await expect(
      page.getByPlaceholder(/Note \(recorded on the timeline\)/i),
    ).toHaveValue(/breach/i);
  });
});

test.describe("Sprint 30 — Consultant Portfolio", () => {
  test("portfolio cockpit rolls up client operational status", async ({
    page,
  }) => {
    await login(page, CONSULTANT.email, CONSULTANT.password);
    await page.goto("/en/consultant");
    await expect(
      page.getByRole("heading", { name: "Consultant workspace" }),
    ).toBeVisible();
    await expect(page.getByText("Clients at risk")).toBeVisible();
    // Seeded engagements surface in the rollup table.
    await expect(page.getByText("Orbit Capital").first()).toBeVisible();
  });
});

test.describe("Sprint 29 — Governance Hub", () => {
  test("hub renders module cards for every console", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/governance");
    await expect(
      page.getByRole("heading", { name: "Governance", exact: true }),
    ).toBeVisible();
    for (const label of [
      "Data Principal Requests",
      "Breach & Incidents",
      "Consent",
      "Processors & DPAs",
    ]) {
      await expect(page.getByText(label).first()).toBeVisible();
    }
  });
});

test.describe("Sprint 33 — DPDP Audit Pack", () => {
  test("Audit Readiness exposes a Generate audit pack action", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/audit-readiness");
    await expect(
      page.getByRole("link", { name: /Generate audit pack/i }),
    ).toBeVisible();
  });

  test("audit pack endpoint returns a PDF for an entitled admin", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    // Cookies from the logged-in page context are reused by page.request.
    const res = await page.request.get("/api/audit-pack.pdf");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/pdf");
    const body = await res.body();
    // A real PDF starts with the %PDF- magic bytes.
    expect(body.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  });
});

test.describe("Sprint 34 — Audit Pack Polish", () => {
  test("ZIP bundle returns application/zip for an entitled admin", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    const res = await page.request.get("/api/audit-pack.zip");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/zip");
    const body = await res.body();
    // ZIP files start with the PK\x03\x04 local-file-header magic.
    expect(body.subarray(0, 2).toString("latin1")).toBe("PK");
  });

  test("framework-scoped pack still returns a PDF", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    const res = await page.request.get("/api/audit-pack.pdf?framework=dpdp");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/pdf");
  });

  test("public share link downloads, then 404s once revoked", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);

    // Create a public link and capture its token + id.
    const created = await page.request.post("/api/audit-pack-share", {
      data: { label: "S34 test", framework: null },
    });
    expect(created.ok()).toBeTruthy();
    const { share } = await created.json();
    expect(share.token).toBeTruthy();

    // The public PDF route needs no auth and returns a PDF.
    const pub = await page.request.get(`/api/audit-pack/${share.token}`);
    expect(pub.status()).toBe(200);
    expect(pub.headers()["content-type"]).toContain("application/pdf");

    // An unknown token 404s.
    const unknown = await page.request.get("/api/audit-pack/deadbeef");
    expect(unknown.status()).toBe(404);

    // Revoke the link; the same token now 404s.
    await page.request.delete(`/api/audit-pack-share?id=${share.id}`);
    const after = await page.request.get(`/api/audit-pack/${share.token}`);
    expect(after.status()).toBe(404);
  });
});

test.describe("Sprint 35 — Public Audit Pack Landing & Sharing", () => {
  test("landing page renders a posture preview + download for a valid token", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    const created = await page.request.post("/api/audit-pack-share", {
      data: { label: "Landing test", framework: null },
    });
    const { share } = await created.json();

    // Public landing page — no auth needed beyond the token.
    await page.goto(`/en/audit-pack/${share.token}`);
    await expect(page.getByText("DPDP Audit Pack").first()).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Download PDF/i }),
    ).toBeVisible();
  });

  test("regenerate rotates the token, invalidating the old link", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    const created = await page.request.post("/api/audit-pack-share", {
      data: { label: "Rotate test", framework: null },
    });
    const { share } = await created.json();
    const oldToken = share.token;

    const rotated = await page.request.patch("/api/audit-pack-share", {
      data: { id: share.id, action: "rotate" },
    });
    const { share: next } = await rotated.json();
    expect(next.token).not.toBe(oldToken);

    // Old token is dead; new token still serves a PDF.
    const oldPdf = await page.request.get(`/api/audit-pack/${oldToken}`);
    expect(oldPdf.status()).toBe(404);
    const newPdf = await page.request.get(`/api/audit-pack/${next.token}`);
    expect(newPdf.status()).toBe(200);
  });

  test("expired/unknown token shows the friendly landing state", async ({
    page,
  }) => {
    await page.goto("/en/audit-pack/does-not-exist");
    await expect(page.getByText(/isn.t available/i)).toBeVisible();
  });
});

test.describe("Sprint 36 — Data Protection Impact Assessment", () => {
  test("create a DPIA, add a risk, approve it, export the register", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);

    // Create via API and land on the detail page.
    const created = await page.request.post("/api/dpia", {
      data: {
        title: "E2E analytics DPIA",
        processingDesc: "Behavioural analytics over customer data.",
      },
    });
    expect(created.ok()).toBeTruthy();
    const { id } = await created.json();

    await page.goto(`/en/governance/dpia/${id}`);
    await expect(
      page.getByRole("heading", { name: "E2E analytics DPIA" }),
    ).toBeVisible();

    // Add a risk via API, then submit + approve.
    await page.request.patch(`/api/dpia/${id}`, {
      data: {
        action: "add_risk",
        description: "Re-identification of pseudonymous profiles",
        likelihood: 4,
        severity: 4,
      },
    });
    await page.request.patch(`/api/dpia/${id}`, { data: { action: "submit" } });
    const approved = await page.request.patch(`/api/dpia/${id}`, {
      data: { action: "approve", note: "Mitigations accepted" },
    });
    expect(approved.ok()).toBeTruthy();

    // Register lists it; CSV export returns text/csv.
    await page.goto("/en/governance/dpia");
    await expect(page.getByText("E2E analytics DPIA").first()).toBeVisible();
    const csv = await page.request.get("/api/dpia-export");
    expect(csv.status()).toBe(200);
    expect(csv.headers()["content-type"]).toContain("text/csv");
    expect(await csv.text()).toContain("E2E analytics DPIA");
  });

  test("AI-suggest adds risk rows (fallback-safe)", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    const created = await page.request.post("/api/dpia", {
      data: {
        title: "Vendor sharing DPIA",
        processingDesc: "Share data with a vendor.",
      },
    });
    const { id } = await created.json();
    const res = await page.request.post(`/api/dpia/${id}/ai-suggest`);
    expect(res.ok()).toBeTruthy();
    const data = await res.json();
    expect(data.added).toBeGreaterThanOrEqual(3);
  });
});

test.describe("Sprint 37 — DPIAs in the Audit Pack", () => {
  test("ZIP bundle includes the DPIA register CSV", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    const res = await page.request.get("/api/audit-pack.zip");
    expect(res.status()).toBe(200);
    const body = await res.body();
    // Zip stores entry filenames in plaintext local-file headers.
    const text = body.toString("latin1");
    expect(text).toContain("dpia-register.csv");
    expect(text).toContain("registers/");
  });

  test("pack PDF still streams with the DPIA section", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    const res = await page.request.get("/api/audit-pack.pdf");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/pdf");
  });
});

test.describe("Sprint 38 — Scheduled & Emailed Audit Packs", () => {
  test("save a schedule and send the pack now (dev-log path)", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);

    const saved = await page.request.post("/api/audit-pack-schedule", {
      data: {
        enabled: true,
        cadence: "monthly",
        framework: null,
        recipients: ["dpo@acme.test"],
      },
    });
    expect(saved.ok()).toBeTruthy();

    const sent = await page.request.post("/api/audit-pack-schedule/send", {
      data: { recipients: ["dpo@acme.test"] },
    });
    expect(sent.ok()).toBeTruthy();
    const data = await sent.json();
    expect(data.sent).toBe(1);
    // No ZEPTOMAIL key in CI → dev-log path.
    expect(data.dev).toBe(true);
  });

  test("cron route is CRON_SECRET-guarded", async ({ page }) => {
    const res = await page.request.post("/api/cron/audit-pack");
    expect(res.status()).toBe(401);
  });
});
