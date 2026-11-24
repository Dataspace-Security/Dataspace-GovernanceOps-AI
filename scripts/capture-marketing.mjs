// One-off: capture real app screenshots for the marketing page.
// Usage: node scripts/capture-marketing.mjs  (dev server must be on :3000)
//
// The SEBI shot uses the Dataspace Demo org (healthy CSCRF posture seeded by
// scripts/seed-demo-sebi-healthy.ts); the rest use Acme.
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync } from "fs";

// Demo password is generated per seed run (SEC-01) — read it from the
// gitignored file prisma/.secrets/demo-password.txt or the DEMO_PASSWORD env.
function demoPassword() {
  const explicit = process.env.DEMO_PASSWORD?.trim();
  if (explicit) return explicit;
  const file = new URL("../prisma/.secrets/demo-password.txt", import.meta.url);
  if (existsSync(file)) return readFileSync(file, "utf8").trim();
  throw new Error(
    "demo password not found — run `npm run db:seed` first or set DEMO_PASSWORD",
  );
}

const BASE = "http://localhost:3000";
const OUT = "public/marketing";
const SESSIONS = [
  {
    // Acme: rich operational registers make the governance hub look lived-in.
    email: "admin@acme.test",
    shots: [
      { path: "/en/governance", file: "shot-governance.png", settle: 2000 },
    ],
  },
  {
    // Demo org: healthy DPDP + SEBI posture (seed-demo-*-healthy.ts).
    email: "demo@dataspace.test",
    shots: [
      { path: "/en/dashboard", file: "shot-dpdp-dashboard.png", settle: 2500 },
      { path: "/en/sebi", file: "shot-sebi-workspace.png", settle: 2000 },
    ],
  },
];

// Hide dev-only chrome (Next.js dev overlay, floating theme switcher)
const hideCss =
  "nextjs-portal{display:none!important} [data-nextjs-toast]{display:none!important} .fixed.bottom-6.right-6,.fixed.right-6.bottom-6{display:none!important} button[aria-label='Appearance']{display:none!important}";

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();

for (const session of SESSIONS) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await ctx.newPage();

  await page.goto(`${BASE}/en/login`, { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', session.email);
  await page.fill('input[type="password"]', demoPassword());
  await page.getByRole("button", { name: /^log in$/i }).click();
  await page.waitForURL((u) => !u.pathname.includes("login"), {
    timeout: 15000,
  });

  for (const shot of session.shots) {
    await page.goto(`${BASE}${shot.path}`, { waitUntil: "networkidle" });
    await page.addStyleTag({ content: hideCss });
    await page.waitForTimeout(shot.settle); // let count-ups/transitions finish
    await page.screenshot({ path: `${OUT}/${shot.file}` });
    console.log(`captured ${shot.file} (${session.email})`);
  }
  await ctx.close();
}

await browser.close();
console.log("done");
