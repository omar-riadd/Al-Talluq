import { expect, test } from "@playwright/test";

const LOCALES = ["ar", "en"] as const;
const THEMES = ["design-1", "design-2", "design-3", "design-4"] as const;

const PUBLIC_PATHS = [
  "",
  "/about",
  "/services",
  "/services/buildings-general-construction",
  "/projects",
  "/projects/sur-fishing-port-walkway",
  "/credentials",
  "/gallery",
  "/news",
  "/privacy",
  "/contact",
] as const;

const FORBIDDEN_LEGACY_STRINGS = [
  "مثال",
  "يُضاف لاحقاً",
  "The outcome",
  "Business president",
  "Golden Excellence",
  "NATIONAL BANCORP",
] as const;

const ONGOING_PROJECT_SLUGS = ["seeb-commercial-beautification", "sadah-wali-residence"] as const;
const DRAFT_PROJECT_SLUGS = [
  "branch-roads-interlock-dhofar",
  "shinas-annual-horticulture-maintenance",
] as const;

test.describe("Step 3.6 — Public Bilingual E2E Suite", () => {
  test("preserves dynamic slugs when switching languages between /ar and /en", async ({ page }) => {
    const dynamicPaths = [
      "/services/buildings-general-construction",
      "/projects/sur-fishing-port-walkway",
    ];

    for (const subPath of dynamicPaths) {
      await page.goto(`/ar${subPath}`);
      await expect(page.locator("html")).toHaveAttribute("lang", "ar");
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      await page.getByTestId("lang-switcher").click();
      await expect(page).toHaveURL(new RegExp(`/en${subPath}$`));
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      await page.getByTestId("lang-switcher").click();
      await expect(page).toHaveURL(new RegExp(`/ar${subPath}$`));
      await expect(page.locator("html")).toHaveAttribute("lang", "ar");
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    }
  });

  test("filters projects with Arabic search normalization, syncs URL params, and toggles Grid/Table view", async ({
    page,
  }) => {
    await page.goto("/ar/projects");
    await expect(page.getByTestId("projects-card-grid")).toBeVisible();
    await expect(page.getByTestId("projects-results-count")).toContainText("32");

    // Arabic search normalization: un-hamzated "الابداع" must match "مدرسة الإبداع"
    const searchInput = page.getByTestId("projects-search-input");
    await searchInput.fill("الابداع");
    await expect(page).toHaveURL(/q=%D8%A7%D9%84%D8%A7%D8%A8%D8%AF%D8%A7%D8%B9/);
    await expect(page.getByTestId("projects-results-count")).toContainText("1");
    await expect(
      page.locator('a[href="/ar/projects/al-ebdaa-school-maintenance-saham"]').first(),
    ).toBeVisible();

    // Reset filters restores all 32 published projects
    await page.getByTestId("reset-filters-btn").click();
    await expect(page.getByTestId("projects-results-count")).toContainText("32");

    // Facet filter by service
    await page.getByTestId("filter-service").selectOption("landscaping");
    await expect(page).toHaveURL(/service=landscaping/);
    const filteredText = await page.getByTestId("projects-results-count").innerText();
    expect(filteredText).not.toContain("32");

    // Toggle to Engineering Register Table view and confirm hidden OMR values are absent
    await page.getByTestId("view-toggle-table").click();
    await expect(page).toHaveURL(/view=table/);
    const table = page.getByTestId("projects-register-table");
    await expect(table).toBeVisible();
    await expect(table).not.toContainText("ر.ع");
    await expect(table).not.toContainText("OMR");

    // Toggle back to Card Grid
    await page.getByTestId("view-toggle-grid").click();
    await expect(page.getByTestId("projects-card-grid")).toBeVisible();
  });

  test("opens featured project quick-view <dialog>, closes with Escape, and returns focus to trigger", async ({
    page,
  }) => {
    for (const locale of LOCALES) {
      await page.goto(`/${locale}`, { waitUntil: "networkidle" });
      const firstQuickViewBtn = page.locator('[data-testid^="quick-view-"]').first();
      await expect(firstQuickViewBtn).toBeVisible();

      await firstQuickViewBtn.click();

      const dialog = page.getByTestId("project-quick-view-dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveAttribute("open", "");

      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(firstQuickViewBtn).toBeFocused();
    }
  });

  test("renders bidi-isolated phone, C.R., VAT, confirmed email, and Oman PDPL /privacy in both locales", async ({
    page,
  }) => {
    for (const locale of LOCALES) {
      // /privacy page
      const privacyRes = await page.goto(`/${locale}/privacy`);
      expect(privacyRes?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(
        page.locator('bdi[dir="ltr"]', { hasText: "+968 9224 4228" }).first(),
      ).toBeVisible();
      await expect(
        page.locator('bdi[dir="ltr"]', { hasText: "altalluqgoldentraed@gmail.com" }).first(),
      ).toBeVisible();

      // /contact page
      const contactRes = await page.goto(`/${locale}/contact`);
      expect(contactRes?.status()).toBe(200);
      await expect(
        page.locator('bdi[dir="ltr"]', { hasText: "+968 9224 4228" }).first(),
      ).toBeVisible();
      await expect(page.locator('bdi[dir="ltr"]', { hasText: "1066362" }).first()).toBeVisible();
      await expect(
        page.locator('bdi[dir="ltr"]', { hasText: "OM1100181500" }).first(),
      ).toBeVisible();
      await expect(
        page.locator('bdi[dir="ltr"]', { hasText: "altalluqgoldentraed@gmail.com" }).first(),
      ).toBeVisible();
      await expect(page.locator("body")).not.toContainText("23294645");
    }
  });

  test("enforces v2 visibility guards, renders ongoing Seeb/Sadah without progress bar or completion date, and returns 404 for drafts", async ({
    page,
  }) => {
    for (const locale of LOCALES) {
      // Home: exactly 3 KPIs (client count hidden)
      await page.goto(`/${locale}`);
      await expect(page.getByTestId("home-kpi-strip").locator("strong")).toHaveCount(3);

      // About: General Manager's message visible
      await page.goto(`/${locale}/about`);
      await expect(page.getByTestId("gm-message-section")).toBeVisible();

      // Services: equipment/fleet section hidden
      await page.goto(`/${locale}/services`);
      await expect(page.getByTestId("fleet-section")).toHaveCount(0);

      // Credentials: 5 text-only classifications and zero document scans
      await page.goto(`/${locale}/credentials`);
      await expect(page.locator("main article")).toHaveCount(5);
      await expect(page.locator("main img")).toHaveCount(0);

      // Ongoing filter on /projects must list Seeb & Sadah with no progress bar
      await page.goto(`/${locale}/projects?status=ongoing`);
      await expect(page.getByTestId("projects-results-count")).toContainText("2");
      const ongoingGridText = await page.getByTestId("projects-card-grid").innerText();
      expect(ongoingGridText).not.toContain("%");
      expect(ongoingGridText).not.toContain(locale === "ar" ? "نسبة الإنجاز" : "Progress");

      // Published ongoing Seeb & Sadah must render 200 with no progress bar and no completion date
      for (const ongoingSlug of ONGOING_PROJECT_SLUGS) {
        const res = await page.goto(`/${locale}/projects/${ongoingSlug}`);
        expect(res?.status(), `Expected 200 for ongoing /${locale}/projects/${ongoingSlug}`).toBe(
          200,
        );
        const bodyText = await page.locator("main").innerText();
        expect(bodyText).not.toContain("%");
        expect(bodyText).not.toContain(locale === "ar" ? "نسبة الإنجاز" : "Progress");
        expect(bodyText).not.toContain(locale === "ar" ? "تاريخ الانتهاء" : "Completion Date");
      }

      // Draft projects must return 404 publicly
      for (const draftSlug of DRAFT_PROJECT_SLUGS) {
        const res = await page.goto(`/${locale}/projects/${draftSlug}`);
        expect(res?.status(), `Expected 404 for draft /${locale}/projects/${draftSlug}`).toBe(404);
      }

      // Invalid service slug must return 404
      const invalidServiceRes = await page.goto(`/${locale}/services/nonexistent-service-slug`);
      expect(invalidServiceRes?.status()).toBe(404);
    }
  });

  test("switches cleanly across design-1..4 with zero horizontal overflow on key inner routes", async ({
    page,
  }) => {
    const routesToCheck = ["/ar/projects", "/en/contact", "/ar/about"];

    for (const route of routesToCheck) {
      await page.goto(route);
      for (const theme of THEMES) {
        await page.evaluate((t) => {
          document.documentElement.dataset.theme = t;
        }, theme);

        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

        const hasOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(hasOverflow, `Horizontal overflow detected on ${route} with ${theme}`).toBe(false);
      }
    }
  });
});

test.describe("Step 3.6 — Regression Content Guard", () => {
  test("renders zero forbidden legacy/mistranslated strings or hidden contract values across all public routes in AR & EN", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    for (const locale of LOCALES) {
      for (const subPath of PUBLIC_PATHS) {
        const url = `/${locale}${subPath}`;
        const res = await page.goto(url);
        expect(res?.status(), `Expected HTTP 200 for ${url}`).toBe(200);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

        const html = await page.content();
        const bodyText = await page.locator("body").innerText();

        for (const forbidden of FORBIDDEN_LEGACY_STRINGS) {
          expect(html, `Forbidden string "${forbidden}" found in HTML of ${url}`).not.toContain(
            forbidden,
          );
          expect(
            bodyText,
            `Forbidden string "${forbidden}" found in body text of ${url}`,
          ).not.toContain(forbidden);
        }

        // Hidden contract values must never leak publicly
        if (subPath.startsWith("/projects")) {
          for (const hiddenValue of ["532,937", "332,756.100", "142,920"]) {
            expect(
              bodyText,
              `Hidden contract value "${hiddenValue}" leaked on ${url}`,
            ).not.toContain(hiddenValue);
          }
        }

        // Zero horizontal overflow on every public route
        const hasOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(hasOverflow, `Horizontal overflow detected on ${url}`).toBe(false);
      }
    }

    expect(pageErrors, `Uncaught page errors: ${pageErrors.join("; ")}`).toEqual([]);
  });
});
