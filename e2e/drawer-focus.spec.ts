import { test, expect, type Page } from "@playwright/test";
import { demoPassword } from "./demo-auth";

/**
 * FE-02 (docs/review/2026-11-22): the Drawer's focus/keydown effect depended
 * on [open, onClose], and ~32 call sites pass an inline `onClose` (a new
 * identity on every parent render). Each keystroke in a drawer form updated
 * parent state → re-render → the effect's cleanup restored focus to the
 * trigger and the re-run called panel.focus(), so the field lost focus after
 * every character (keyboard entry needed a click per keystroke).
 *
 * `fill()` cannot expose this (it sets the value in one operation); only
 * per-character `pressSequentially` does — each keystroke re-renders the
 * parent, which is exactly what used to yank focus out of the input.
 */

// Seeded demo admin. Acme is an Enterprise org entitled to iso_27001 and
// seeded with ISO data, so the ISO "Add asset" drawer is reachable.
const ADMIN = { email: "admin@acme.test", password: demoPassword() };

async function login(page: Page, email: string, password: string) {
  await page.goto("/en/login");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("button", { name: /log in/i }).click();
  // A signed-in session lands on the user's appropriate home — /group,
  // /board, /frameworks, /consultant, /auditor, etc. We just need to leave
  // /login; the test then navigates explicitly to the page it needs.
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
}

test.describe("Drawer focus stability (FE-02)", () => {
  test("typing in a drawer field keeps focus and every character lands", async ({
    page,
  }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/iso/assets");

    const openButton = page.getByRole("button", { name: /add asset/i });
    await openButton.click();

    const dialog = page.getByRole("dialog", { name: "Add asset" });
    const input = dialog.getByPlaceholder(/Customer database/i);
    await expect(input).toBeVisible();

    // pressSequentially focuses the field once, then sends a real keydown/
    // keypress/keyup per character. Under the old effect ([open, onClose]),
    // each character re-rendered the parent, the effect re-ran and focus
    // jumped out of the input — so only the first character landed.
    await input.pressSequentially("E2E asset", { delay: 120 });

    // 1) Every character was accepted by the field.
    await expect(input).toHaveValue("E2E asset");
    // 2) The field still owns focus (not the trigger / panel).
    await expect(input).toBeFocused();
  });
});
