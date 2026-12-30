import crypto from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { expect, test, type Page } from "@playwright/test";
import { account, rateLimit, session, twoFactor, user } from "../../src/db/schema/auth";
import { mediaAssets } from "../../src/db/schema/media";
import { auditLogs } from "../../src/db/schema/ops";
import { deleteStorageObject } from "../../src/lib/storage/r2";

const DATABASE_URL = process.env.DATABASE_URL;

// Minimal valid 1x1 PNG (68 bytes) for synthetic admin media upload test under CSP
const SYNTHETIC_1X1_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

interface CspViolationRecord {
  violatedDirective: string;
  effectiveDirective: string;
  blockedURI: string;
  sourceFile: string;
}

declare global {
  interface Window {
    __cspViolations?: CspViolationRecord[];
  }
}

function base32Decode(encoded: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const cleaned = encoded.toUpperCase().replace(/=+$/g, "").replace(/\s+/g, "");
  let bits = "";
  for (const ch of cleaned) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) throw new Error(`Invalid base32 char: ${ch}`);
    bits += idx.toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(Number.parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

function generateTotpCode(secretBase32: string, timestampMs = Date.now()): string {
  const counter = Math.floor(timestampMs / 1000 / 30);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);

  const key = base32Decode(secretBase32);
  const hmac = crypto.createHmac("sha1", key).update(counterBuf).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const binary =
    (((hmac[offset] ?? 0) & 0x7f) << 24) |
    (((hmac[offset + 1] ?? 0) & 0xff) << 16) |
    (((hmac[offset + 2] ?? 0) & 0xff) << 8) |
    ((hmac[offset + 3] ?? 0) & 0xff);

  return String(binary % 1_000_000).padStart(6, "0");
}

async function attachCspViolationMonitor(page: Page) {
  const consoleCspErrors: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (/content security policy|refused to (load|execute|connect|frame|apply)/i.test(text)) {
        consoleCspErrors.push(text);
      }
    }
  });

  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__cspViolations?.push({
        violatedDirective: event.violatedDirective,
        effectiveDirective: event.effectiveDirective,
        blockedURI: event.blockedURI,
        sourceFile: event.sourceFile,
      });
    });
  });

  return {
    async assertZeroViolations(contextLabel: string) {
      const domViolations = await page.evaluate(() => window.__cspViolations ?? []);
      expect(
        domViolations,
        `CSP SecurityPolicyViolationEvent(s) on ${contextLabel}: ${JSON.stringify(domViolations)}`,
      ).toEqual([]);
      expect(
        consoleCspErrors,
        `CSP console error(s) on ${contextLabel}: ${consoleCspErrors.join("; ")}`,
      ).toEqual([]);
    },
  };
}

test.describe("Step 5.2 — Security Headers, /api/health, SEO & Zero-CSP-Violation E2E", () => {
  const createdUserIds: string[] = [];
  const createdMediaIds: string[] = [];
  const createdStorageKeys: string[] = [];
  let pool: Pool | null = null;

  test.beforeAll(() => {
    if (DATABASE_URL) {
      pool = new Pool({ connectionString: DATABASE_URL });
    }
  });

  test.afterAll(async () => {
    if (pool) {
      const db = drizzle(pool);
      if (createdMediaIds.length > 0) {
        await db.delete(mediaAssets).where(inArray(mediaAssets.id, createdMediaIds));
      }
      for (const key of createdStorageKeys) {
        await deleteStorageObject({ visibility: "public", storageKey: key }).catch(() => undefined);
      }
      if (createdUserIds.length > 0) {
        await db.delete(auditLogs).where(inArray(auditLogs.userId, createdUserIds));
        await db.delete(twoFactor).where(inArray(twoFactor.userId, createdUserIds));
        await db.delete(session).where(inArray(session.userId, createdUserIds));
        await db.delete(account).where(inArray(account.userId, createdUserIds));
        await db.delete(user).where(inArray(user.id, createdUserIds));
      }
      await db.delete(rateLimit);
      await pool.end();
    }
  });

  test("returns hardened HTTP security headers (HSTS without includeSubDomains/preload), healthy /api/health, /robots.txt, and published-only /sitemap.xml", async ({
    request,
  }) => {
    for (const path of ["/ar", "/en", "/en/contact"]) {
      const res = await request.get(path);
      expect(res.status()).toBe(200);
      const headers = res.headers();

      expect(headers["content-security-policy"]).toContain("default-src 'self'");
      expect(headers["strict-transport-security"]).toBe("max-age=63072000");
      expect(headers["strict-transport-security"]).not.toContain("includeSubDomains");
      expect(headers["strict-transport-security"]).not.toContain("preload");
      expect(headers["x-frame-options"]).toBe("DENY");
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(headers["permissions-policy"]).toContain("camera=()");
    }

    // Admin & API carry X-Robots-Tag: noindex, nofollow
    const adminLoginRes = await request.get("/admin/login");
    expect(adminLoginRes.headers()["x-robots-tag"]).toBe("noindex, nofollow");

    // GET /api/health
    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    expect(healthRes.headers()["cache-control"]).toContain("no-store");
    expect(healthRes.headers()["x-robots-tag"]).toBe("noindex, nofollow");
    const healthBody = (await healthRes.json()) as { status: string; database: string };
    expect(healthBody.status).toBe("ok");
    expect(healthBody.database).toBe("connected");

    // GET /robots.txt
    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain("Disallow: /admin");
    expect(robotsText).toContain("Disallow: /api");
    expect(robotsText).toContain("Sitemap:");
    expect(robotsText).toContain("/sitemap.xml");

    // GET /sitemap.xml
    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain("/ar/services/buildings-general-construction");
    expect(sitemapXml).toContain("/en/projects/sur-fishing-port-walkway");
    expect(sitemapXml).toContain("/ar/projects/seeb-commercial-beautification");
    expect(sitemapXml).toContain("/en/projects/sadah-wali-residence");
    expect(sitemapXml).not.toContain("branch-roads-interlock-dhofar");
    expect(sitemapXml).not.toContain("shinas-annual-horticulture-maintenance");
    expect(sitemapXml).not.toContain("/admin");
    expect(sitemapXml).not.toContain("/api");
  });

  test("renders bilingual titles, meta descriptions, canonicals, Oman hreflang, JSON-LD, and zero CSP violations across public routes (including Turnstile)", async ({
    page,
  }) => {
    const cspMonitor = await attachCspViolationMonitor(page);

    // Home (/ar and /en): Organization + ConstructionBusiness JSON-LD & hreflang
    for (const locale of ["ar", "en"] as const) {
      await page.goto(`/${locale}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      const title = await page.title();
      expect(title.trim().length).toBeGreaterThan(5);

      const description = await page
        .locator('meta[name="description"]')
        .first()
        .getAttribute("content");
      expect(description?.trim().length).toBeGreaterThan(10);

      const canonical = await page.locator('link[rel="canonical"]').first().getAttribute("href");
      expect(canonical).toMatch(new RegExp(`/${locale}$`));

      const arAlt = await page
        .locator('link[rel="alternate"][hreflang="ar-OM"]')
        .first()
        .getAttribute("href");
      const enAlt = await page
        .locator('link[rel="alternate"][hreflang="en-OM"]')
        .first()
        .getAttribute("href");
      const xDefault = await page
        .locator('link[rel="alternate"][hreflang="x-default"]')
        .first()
        .getAttribute("href");
      expect(arAlt).toMatch(/\/ar$/);
      expect(enAlt).toMatch(/\/en$/);
      expect(xDefault).toMatch(/\/ar$/);

      const jsonLdScripts = await page
        .locator('script[type="application/ld+json"]')
        .allTextContents();
      expect(jsonLdScripts.length).toBeGreaterThanOrEqual(1);
      const parsed = jsonLdScripts.map((s) => JSON.parse(s) as Record<string, unknown>);
      const orgLd = parsed.find((d) => Array.isArray(d["@type"]));
      expect(orgLd).toBeDefined();
      expect(orgLd!["@type"]).toEqual(["Organization", "ConstructionBusiness"]);
      expect(orgLd!.telephone).toBe("+968 9224 4228");
      expect(orgLd!.taxID).toBe("OM1100181500");

      await cspMonitor.assertZeroViolations(`/${locale}`);
    }

    // Service detail: Service + BreadcrumbList JSON-LD
    await page.goto("/en/services/buildings-general-construction");
    const serviceScripts = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    const serviceParsed = serviceScripts.map((s) => JSON.parse(s) as Record<string, unknown>);
    expect(serviceParsed.some((d) => d["@type"] === "Service")).toBe(true);
    expect(serviceParsed.some((d) => d["@type"] === "BreadcrumbList")).toBe(true);
    await cspMonitor.assertZeroViolations("/en/services/buildings-general-construction");

    // Contact page with live Cloudflare Turnstile test widget under CSP
    await page.goto("/en/contact");
    const turnstileInput = page.locator(
      '[data-testid="turnstile-widget"] input[name="cf-turnstile-response"]',
    );
    await expect(turnstileInput).toHaveValue(/.+/, { timeout: 25_000 });
    await cspMonitor.assertZeroViolations("/en/contact (with Turnstile)");
  });

  test("causes zero CSP violations during admin login, 2FA QR enrollment, and admin media upload", async ({
    page,
    isMobile,
  }) => {
    test.skip(
      !DATABASE_URL || isMobile,
      "Runs once on desktop Chromium with DATABASE_URL to exercise admin login, 2FA QR, and media upload under CSP.",
    );
    test.setTimeout(90_000);

    const db = drizzle(pool!);
    await db.delete(rateLimit);

    const runId = crypto.randomBytes(4).toString("hex");
    const adminId = crypto.randomUUID();
    const adminEmail = `e2e-csp-admin-${runId}@example.invalid`;
    const adminPassword = `CspAdmin!${runId}99`;
    createdUserIds.push(adminId);

    await db.insert(user).values({
      id: adminId,
      name: `Synthetic CSP Admin ${runId}`,
      email: adminEmail,
      emailVerified: true,
      role: "admin",
      isActive: true,
      twoFactorEnabled: false,
      mustChangePassword: false,
    });
    await db.insert(account).values({
      id: crypto.randomUUID(),
      userId: adminId,
      accountId: adminId,
      providerId: "credential",
      password: await hashPassword(adminPassword),
    });

    const cspMonitor = await attachCspViolationMonitor(page);

    // 1. Admin Login under CSP
    await page.goto("/admin/login");
    await page.getByTestId("admin-login-email").fill(adminEmail);
    await page.getByTestId("admin-login-password").fill(adminPassword);
    await cspMonitor.assertZeroViolations("/admin/login");

    await page.getByTestId("admin-login-submit").click();
    await expect(page).toHaveURL(/\/admin\/2fa$/, { timeout: 15_000 });
    await page.waitForLoadState("networkidle");

    // 2. Admin 2FA QR generation (`data:image/png;base64,...`) & TOTP verification under CSP
    await page.getByTestId("2fa-enroll-password").fill(adminPassword);
    await page.getByTestId("2fa-generate-qr-btn").click();
    const secretEl = page.getByTestId("2fa-manual-secret");
    await expect(secretEl).toBeVisible({ timeout: 15_000 });

    const qrImg = page.locator('img[src^="data:image/png;base64,"]').first();
    await expect(qrImg).toBeVisible();
    const qrLoaded = await qrImg.evaluate(
      (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
    );
    expect(qrLoaded).toBe(true);
    await cspMonitor.assertZeroViolations("/admin/2fa (QR code)");

    const secret = (await secretEl.innerText()).trim();
    await page.getByTestId("2fa-totp-input").fill(generateTotpCode(secret));
    await page.getByTestId("2fa-verify-submit").click();
    await expect(page).toHaveURL(/\/admin$/, { timeout: 15_000 });
    await cspMonitor.assertZeroViolations("/admin dashboard");

    // 3. Admin Media Upload under CSP
    await page.goto("/admin/media");
    await expect(page.getByTestId("admin-media-library")).toBeVisible();

    await page.getByTestId("media-file-input").setInputFiles({
      name: `csp-test-${runId}.png`,
      mimeType: "image/png",
      buffer: SYNTHETIC_1X1_PNG,
    });

    const [uploadRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith("/api/admin/media/upload") && res.request().method() === "POST",
      ),
      page.getByTestId("media-upload-submit").click(),
    ]);
    expect(uploadRes.status()).toBe(201);
    const uploadBody = (await uploadRes.json()) as {
      asset?: { id: string; storageKey: string; publicUrl: string | null };
    };
    expect(uploadBody.asset?.id).toBeTruthy();
    if (uploadBody.asset?.id) {
      createdMediaIds.push(uploadBody.asset.id);
    }
    if (uploadBody.asset?.storageKey) {
      createdStorageKeys.push(uploadBody.asset.storageKey);
    }

    await expect(page.getByTestId("media-success-alert")).toBeVisible();
    await cspMonitor.assertZeroViolations("/admin/media (upload & preview)");
  });
});
