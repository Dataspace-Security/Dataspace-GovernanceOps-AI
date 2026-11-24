import {
  test,
  expect,
  type Page,
  type Browser,
  type BrowserContext,
  type Cookie,
} from "@playwright/test";
import { demoPassword } from "./demo-auth";

/**
 * FE-03 (docs/review/2026-11-22): the embeddable consent + DPR widgets live
 * inside a customer's page (a third-party iframe) and previously POSTed to the
 * cookie-protected /api/consent/<token> and /api/dpr/<token> routes, reading
 * the double-submit `csrf_token` from document.cookie. In a third-party frame
 * that cookie is unavailable — Safari, all iOS browsers, Brave and Chrome
 * Incognito block third-party cookies, and SameSite=Lax withholds it for
 * cross-site requests — so every grant/withdrawal and every rights request
 * 403'd. The widgets now call the token-scoped, cookie-free /embed/api routes.
 *
 * How the third-party condition is reproduced deterministically:
 *  - the widget document is served under a public hostname
 *    (widget.example.com) via Playwright route interception — the app itself,
 *    with every Set-Cookie stripped, so the frame's cookie jar stays empty
 *    (the third-party-cookie-blocked condition);
 *  - a second fake public hostname (customer.example.com) hosts the iframe,
 *    so the frame is genuinely cross-origin to the top-level document;
 *  - the hostnames avoid Chrome's Local Network Access check, which blocks
 *    cross-site navigation to localhost in this headless shell.
 *
 * Both tests also assert the contrast — the legacy cookie-protected route
 * 403s in the same cookie-less context — and that the action actually
 * reached the database, not just that the widget's UI flipped.
 */
const ADMIN = { email: "admin@acme.test", password: demoPassword() };
const APP = "http://localhost:3000";
const WIDGET_HOST = "https://widget.example.com"; // app, cookie-stripped
const CUSTOMER_HOST = "https://customer.example.com"; // iframe host page

async function login(page: Page) {
  await page.goto("/en/login");
  await page.locator('input[type="email"]').fill(ADMIN.email);
  await page.locator('input[type="password"]').fill(ADMIN.password);
  await page.getByRole("button", { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
}

/**
 * The admin share/creation endpoints are cookie-CSRF protected (the in-app
 * UI sends the double-submit x-csrf-token header via csrfHeaders()).
 * Playwright's request API carries the cookies but not that header, so
 * read the csrf_token cookie from the context and send it — the same pair
 * the browser would send.
 */
async function adminPost(
  context: BrowserContext,
  page: Page,
  url: string,
  data: object,
) {
  const csrf = (await context.cookies(APP)).find(
    (c) => c.name === "csrf_token",
  );
  return page.request.post(url, {
    data,
    headers: csrf ? { "x-csrf-token": csrf.value } : {},
  });
}

/** Log in (fresh context, cookies kept) and create an enabled consent share. */
async function createConsentShare(
  browser: Browser,
): Promise<{ context: BrowserContext; token: string; purposeId: string }> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page);

  const purpose = await adminPost(context, page, "/api/consent-purpose", {
    name: `E2E embed ${Date.now()}`,
  });
  expect(purpose.ok()).toBeTruthy();
  const purposeId = (await purpose.json()).id as string;

  const share = await adminPost(context, page, "/api/consent-share", {
    enabled: true,
  });
  expect(share.ok()).toBeTruthy();
  const token = ((await share.json()) as { token: string }).token;

  return { context, token, purposeId };
}

/** Log in (fresh context, cookies kept) and enable the org's public DPR share. */
async function createDprShare(browser: Browser): Promise<{
  context: BrowserContext;
  token: string;
}> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page);

  const share = await adminPost(context, page, "/api/dpr-share", {
    enabled: true,
  });
  expect(share.ok()).toBeTruthy();
  return { context, token: ((await share.json()) as { token: string }).token };
}

/**
 * The cross-site embedding setup: the app served under WIDGET_HOST with
 * every Set-Cookie stripped (third-party cookies blocked — no csrf_token,
 * no session can ever exist in the frame), hosted as an iframe by a page
 * under CUSTOMER_HOST (a genuinely different public origin).
 */
async function openEmbeddedWidget(
  browser: Browser,
  embedPath: string,
): Promise<{
  context: BrowserContext;
  hostPage: Page;
  frame: ReturnType<Page["frameLocator"]>;
  /** Cookies (if any) that were stored on the fake hosts before the
   *  defensive clear — asserted empty by the caller to document the
   *  third-party (no-cookie) precondition. */
  storedCookies: Cookie[];
}> {
  const context = await browser.newContext();

  // The widget origin: the app itself, under a hostname that is not the
  // app's own — cross-origin to the host page, public (no LNA block).
  // Strip Set-Cookie: that is exactly the cookie blocking a real third-party
  // frame experiences. A Node-level fetch keeps the app's own cookie jar
  // out of the loop.
  await context.route(
    (url) => url.href.startsWith(WIDGET_HOST),
    async (route) => {
      const req = route.request();
      const u = new URL(req.url());
      const hasBody =
        req.method() === "POST" ||
        req.method() === "PUT" ||
        req.method() === "PATCH";
      const res = await fetch(APP + u.pathname + u.search, {
        method: req.method(),
        headers: hasBody ? { "Content-Type": "application/json" } : {},
        body: hasBody ? (req.postData() ?? undefined) : undefined,
      });
      const headers: Record<string, string> = {};
      res.headers.forEach((value, key) => {
        // set-cookie is the whole point of this test; content-encoding is
        // invalid on the (decompressed) body we hand back.
        if (key === "set-cookie" || key === "content-encoding") return;
        headers[key] = value;
      });
      delete headers["content-length"];
      await route.fulfill({
        status: res.status,
        headers,
        body: Buffer.from(await res.arrayBuffer()),
      });
    },
  );

  // The customer's page: an opaque host that iframes the widget.
  await context.route(
    (url) => url.href.startsWith(CUSTOMER_HOST),
    (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<html><body style="margin:0"><iframe src="${WIDGET_HOST}${embedPath}" style="width:100%;height:900px"></iframe></body></html>`,
      }),
  );

  const hostPage = await context.newPage();
  // The widget surfaces successes/failures with alert() (the embed page
  // mounts no Toaster) — accept every dialog so a regression can't wedge
  // the run.
  hostPage.on("dialog", (d) => d.accept());
  await hostPage.goto(`${CUSTOMER_HOST}/`);
  const frame = hostPage.frameLocator("iframe");
  await expect(
    frame
      .getByText(
        embedPath.includes("/consent/")
          ? "Consent preferences"
          : /Data Principal Request/,
      )
      .first(),
  ).toBeVisible({ timeout: 20_000 });
  // The third-party precondition, asserted before any defensive clear:
  // nothing on either fake host may have been stored.
  const storedCookies = await context.cookies();
  await context.clearCookies();
  return { context, hostPage, frame, storedCookies };
}

test.describe("Embedded widgets in a cross-site iframe (FE-03)", () => {
  test("consent widget records a grant with no CSRF cookie available", async ({
    browser,
  }) => {
    const {
      context: adminContext,
      token,
      purposeId,
    } = await createConsentShare(browser);
    const admin = await adminContext.newPage();

    const {
      context: embedContext,
      frame,
      storedCookies,
    } = await openEmbeddedWidget(browser, `/embed/consent/${token}`);
    // The third-party precondition: before the widget was interacted with,
    // nothing was stored on either fake host — no csrf_token, no session.
    expect(
      storedCookies,
      "the frame's origins must hold no cookies at all",
    ).toHaveLength(0);

    await frame.getByLabel("Your email").fill("iframe-principal@example.com");
    await frame.getByRole("button", { name: /grant/i }).first().click();
    await expect(frame.getByText("✓ Granted")).toBeVisible({ timeout: 10_000 });

    // Contrast: the same operation against the legacy cookie-protected
    // route 403s in this cookie-less context — the defect this fix removes.
    const legacy = await embedContext.request.post(
      `${APP}/api/consent/${token}`,
      {
        data: {
          subjectRef: "iframe-principal@example.com",
          purposeId,
          granted: true,
        },
      },
    );
    expect(legacy.status()).toBe(403);

    // The ledger actually recorded the grant (proves it reached the DB, not
    // just that the widget's UI flipped): the admin consent console lists
    // the subject under recent activity.
    await admin.goto("/en/governance/consent");
    await expect(
      admin.getByText("iframe-principal@example.com").first(),
    ).toBeVisible({ timeout: 10_000 });

    await embedContext.close();
    await adminContext.close();
  });

  test("DPR widget files a request via OTP with no CSRF cookie available", async ({
    browser,
  }) => {
    const { context: adminContext, token } = await createDprShare(browser);
    const admin = await adminContext.newPage();

    const {
      context: embedContext,
      frame,
      storedCookies,
    } = await openEmbeddedWidget(browser, `/embed/dpr/${token}`);
    expect(
      storedCookies,
      "the frame's origins must hold no cookies at all",
    ).toHaveLength(0);

    // Phase 1: intake → a code is "sent" (the widget reached
    // /embed/api/dpr/<token> with no cookies at all).
    await frame.getByLabel("Full name").fill("Iframe Principal");
    await frame.getByLabel("Email").fill("iframe-dpr@example.com");
    await frame.getByRole("button", { name: /continue/i }).click();

    // Phase 2: deterministic OTP — the e2e server runs with E2E_FIXED_OTP
    // set and email sending disabled, so the route issues the fixed code.
    await frame.getByLabel("Verification code").fill("000000");
    await frame.getByRole("button", { name: /verify & submit/i }).click();
    await expect(frame.getByText(/request has been submitted/i)).toBeVisible({
      timeout: 10_000,
    });

    // Contrast: the legacy intake 403s in this cookie-less context.
    const legacy = await embedContext.request.post(`${APP}/api/dpr/${token}`, {
      data: {
        type: "access",
        principalName: "Iframe Principal",
        principalEmail: "iframe-dpr-legacy@example.com",
      },
    });
    expect(legacy.status()).toBe(403);

    // The verified request is now listed in the admin DPR console.
    await admin.goto("/en/governance/dpr");
    await expect(admin.getByText("iframe-dpr@example.com").first()).toBeVisible(
      { timeout: 10_000 },
    );

    await embedContext.close();
    await adminContext.close();
  });
});
