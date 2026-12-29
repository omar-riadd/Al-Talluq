import { expect, test } from "@playwright/test";
import {
  evaluateReleaseGateDatabase,
  evaluateReleaseGateEnv,
  evaluateRenderedHtmlForRelease,
  isTestRecordSlug,
  type ReleaseGateViolation,
} from "../../src/lib/release-gate";

/**
 * Pre-Launch Placeholder & Production Readiness Release Gate (`pnpm test:release-gate`).
 *
 * STRICTLY READ-ONLY:
 * - Never sends POST/PUT/PATCH/DELETE requests to the target.
 * - Opens PostgreSQL with `default_transaction_read_only=on`.
 * - Never prints environment variable values, secrets, tokens, or connection strings.
 * - Fails clearly (never skips) if the database cannot be reached or required
 *   production services (R2, Resend, Turnstile, SITE_URL) are missing or in test mode.
 */

const PUBLIC_LOCALE_ROUTES = [
  "",
  "/about",
  "/services",
  "/projects",
  "/credentials",
  "/gallery",
  "/news",
  "/contact",
  "/privacy",
];

function formatViolations(violations: ReleaseGateViolation[]): string {
  return violations
    .map((v, idx) => `${idx + 1}. [${v.category}:${v.code}] ${v.message}`)
    .join("\n");
}

test.describe("Pre-Launch Release Gate (Strictly Read-Only)", () => {
  test("1. Production environment settings (Site URL, R2, Resend, Turnstile, indexing, secrets) are configured and not in test mode", () => {
    const violations = evaluateReleaseGateEnv(process.env);
    expect(
      violations,
      violations.length > 0
        ? `Release gate environment check failed:\n${formatViolations(violations)}`
        : undefined,
    ).toEqual([]);
  });

  test("2. Database is reachable (read-only) with zero published placeholders and zero published test records", async () => {
    const violations = await evaluateReleaseGateDatabase(process.env.DATABASE_URL);
    expect(
      violations,
      violations.length > 0
        ? `Release gate database check failed:\n${formatViolations(violations)}`
        : undefined,
    ).toEqual([]);
  });

  test("3. Read-only HTTP health, robots.txt, and sitemap.xml pass production checks", async ({
    request,
  }) => {
    // Health endpoint
    const healthRes = await request.get("/api/health");
    expect(healthRes.status(), "GET /api/health must return 200").toBe(200);
    const healthJson = (await healthRes.json()) as { status?: string };
    expect(healthJson.status).toBe("ok");

    // Robots.txt (must allow public crawling & disallow /admin and /api)
    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain("Disallow: /admin");
    expect(robotsText).toContain("Disallow: /api");
    expect(robotsText).not.toMatch(/Disallow:\s*\/\s*$/m);

    // Sitemap.xml (must exclude /admin and contain zero test slugs)
    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain("/ar");
    expect(sitemapXml).toContain("/en");
    expect(sitemapXml).not.toContain("/admin");

    const locMatches = Array.from(sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) => m[1]!);
    expect(locMatches.length).toBeGreaterThan(0);

    const testSlugHits: string[] = [];
    for (const loc of locMatches) {
      const urlPath = new URL(loc).pathname;
      const segments = urlPath.split("/").filter(Boolean);
      const lastSegment = segments[segments.length - 1] ?? "";
      if (isTestRecordSlug(lastSegment)) {
        testSlugHits.push(urlPath);
      }
    }
    expect(testSlugHits, `sitemap.xml contains test slugs: ${testSlugHits.join(", ")}`).toEqual([]);
  });

  test("4. Rendered /ar and /en public HTML contains zero [PLACEHOLDER] markers, legacy typos, local-storage URLs, or noindex", async ({
    request,
    page,
  }) => {
    const violations: ReleaseGateViolation[] = [];

    // Discover detail routes from sitemap.xml (read-only GET)
    const sitemapRes = await request.get("/sitemap.xml");
    const routePaths = new Set<string>();
    for (const locale of ["ar", "en"]) {
      for (const suffix of PUBLIC_LOCALE_ROUTES) {
        routePaths.add(`/${locale}${suffix}`);
      }
    }
    if (sitemapRes.ok()) {
      const sitemapXml = await sitemapRes.text();
      for (const match of sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
        try {
          const parsed = new URL(match[1]!);
          if (parsed.pathname.startsWith("/ar") || parsed.pathname.startsWith("/en")) {
            routePaths.add(parsed.pathname);
          }
        } catch {
          // Ignore malformed loc; caught by sitemap test
        }
      }
    }

    for (const routePath of Array.from(routePaths)) {
      const response = await page.goto(routePath, { waitUntil: "domcontentloaded" });
      if (!response || response.status() !== 200) {
        violations.push({
          category: "html",
          code: "NON_200_ROUTE",
          message: `Route "${routePath}" returned HTTP ${response?.status() ?? "no-response"}.`,
        });
        continue;
      }

      const html = await page.content();
      const bodyText = await page.locator("body").innerText();
      const robotsHeader = response.headers()["x-robots-tag"] ?? null;

      violations.push(
        ...evaluateRenderedHtmlForRelease({
          routePath,
          html,
          bodyText,
          robotsHeader,
        }),
      );
    }

    expect(
      violations,
      violations.length > 0
        ? `Release gate rendered HTML check failed:\n${formatViolations(violations)}`
        : undefined,
    ).toEqual([]);
  });
});
