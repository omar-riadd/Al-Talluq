import { expect, test } from "@playwright/test";

const THEMES = ["design-1", "design-2", "design-3", "design-4"] as const;

test.describe("Bilingual RTL/LTR Shell & Theme Integrity", () => {
  test("redirects / to /ar with RTL direction and switches cleanly to /en LTR and back", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/ar$/);

    const html = page.locator("html");
    await expect(html).toHaveAttribute("lang", "ar");
    await expect(html).toHaveAttribute("dir", "rtl");
    await expect(html).toHaveAttribute("data-theme", /^design-[1-4]$/);

    // Switch to English
    await page.getByTestId("lang-switcher").click();
    await expect(page).toHaveURL(/\/en$/);
    await expect(html).toHaveAttribute("lang", "en");
    await expect(html).toHaveAttribute("dir", "ltr");

    // Switch back to Arabic
    await page.getByTestId("lang-switcher").click();
    await expect(page).toHaveURL(/\/ar$/);
    await expect(html).toHaveAttribute("lang", "ar");
    await expect(html).toHaveAttribute("dir", "rtl");
  });

  test("footer renders verified Salalah HQ details, BidiLtr phone/C.R./VAT, and /privacy link", async ({
    page,
  }) => {
    await page.goto("/ar");
    const footer = page.locator("footer");
    await expect(footer).toBeVisible();
    await expect(footer.locator('bdi[dir="ltr"]', { hasText: "1066362" })).toBeVisible();
    await expect(footer.locator('bdi[dir="ltr"]', { hasText: "OM1100181500" })).toBeVisible();
    await expect(footer.locator('bdi[dir="ltr"]', { hasText: "+968 9224 4228" })).toBeVisible();
    await expect(footer.locator('a[href="/ar/privacy"]')).toBeVisible();
  });

  test("enforces v2 visibility decisions (hidden client count, hidden fleet/fax, GM message visible)", async ({
    page,
  }) => {
    // Home: client count KPI hidden (3 KPIs only)
    await page.goto("/ar");
    const kpiStrip = page.getByTestId("home-kpi-strip");
    await expect(kpiStrip).toBeVisible();
    await expect(kpiStrip.locator("strong")).toHaveCount(3);

    // About: General Manager's message visible
    await page.goto("/ar/about");
    await expect(page.getByTestId("gm-message-section")).toBeVisible();

    // Services: equipment/fleet section hidden
    await page.goto("/ar/services");
    await expect(page.getByTestId("fleet-section")).toHaveCount(0);

    // Contact: fax hidden, VAT & printed email visible
    await page.goto("/ar/contact");
    await expect(page.locator("body")).not.toContainText("23294645");
    await expect(page.locator('bdi[dir="ltr"]', { hasText: "OM1100181500" }).first()).toBeVisible();
    await expect(
      page.locator('bdi[dir="ltr"]', { hasText: "altalluqgoldentraed@gmail.com" }),
    ).toBeVisible();
  });

  test("mobile drawer opens via keyboard/click, closes with Escape, and returns focus", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "Mobile drawer test runs on mobile viewport (375x812)");

    await page.goto("/ar");
    const toggle = page.getByTestId("mobile-menu-toggle");
    await expect(toggle).toBeVisible();
    await toggle.focus();
    await page.keyboard.press("Enter");

    const drawer = page.getByTestId("mobile-nav-drawer");
    await expect(drawer).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toBeFocused();
  });

  test("has zero horizontal overflow across all 4 themes in both /ar and /en", async ({ page }) => {
    for (const locale of ["ar", "en"] as const) {
      await page.goto(`/${locale}`);

      for (const theme of THEMES) {
        await page.evaluate((t) => {
          document.documentElement.dataset.theme = t;
        }, theme);

        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

        const hasOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(hasOverflow, `Horizontal overflow detected in /${locale} with ${theme}`).toBe(false);
      }
    }
  });
});
