import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { PublicServiceDTO, PublicSiteSettingsDTO } from "@/lib/queries/public";
import { buildContentSecurityPolicy, buildSecurityHeaders } from "@/lib/security/headers";
import {
  buildBreadcrumbJsonLd,
  buildOrganizationJsonLd,
  buildServiceJsonLd,
  serializeJsonLd,
} from "@/lib/seo/json-ld";
import { buildLocaleLayoutMetadata, buildLocalizedPageMetadata } from "@/lib/seo/metadata";
import { buildRobotsConfig } from "@/lib/seo/robots";
import { getSiteBaseUrl, isSearchIndexingAllowed, SiteUrlConfigError } from "@/lib/seo/site-url";

function makeCustomSettings(overrides: Partial<PublicSiteSettingsDTO> = {}): PublicSiteSettingsDTO {
  return {
    activeTheme: "design-1",
    companyNameAr: "شركة اختبار مخصصة للمقاولات",
    companyNameEn: "Custom Edited Contracting Est.",
    crNumber: "9988776",
    vatNumber: "OM9999888877",
    foundedYear: 2004,
    addressAr: "شارع الاختبار، صلالة، سلطنة عُمان",
    addressEn: "Custom Plaza – Floor 3, Salalah, Oman",
    poBox: "444",
    postalCode: "299",
    phone: "+968 9111 2233",
    whatsapp: null,
    fax: null,
    email: "custom-office@example.om",
    workingHoursAr: null,
    workingHoursEn: null,
    googleMapsUrl: null,
    mapLat: "17.123456",
    mapLng: "54.654321",
    socialLinks: {
      linkedin: "https://linkedin.com/company/custom-edited",
      instagram: "https://instagram.com/custom_edited",
    },
    numeralStyle: "western",
    heroTitleAr: "عنوان رئيسي مخصص",
    heroTitleEn: "Custom Hero Headline",
    heroSubtitleAr: "وصف مخصص للرئيسية",
    heroSubtitleEn: "Custom hero subtitle from admin settings.",
    logo: {
      id: "00000000-0000-4000-8000-000000000001",
      publicUrl: "https://media.example.om/public/logo.webp",
      mimeType: "image/webp",
      width: 240,
      height: 80,
      altAr: "شعار",
      altEn: "Logo",
    },
    ogImage: {
      id: "00000000-0000-4000-8000-000000000002",
      publicUrl: "https://media.example.om/public/og.webp",
      mimeType: "image/webp",
      width: 1200,
      height: 630,
      altAr: "صورة مشاركة",
      altEn: "OG Image",
    },
    profilePdf: null,
    showRoyalTribute: false,
    showNewsSection: false,
    showFleetSection: false,
    showGallerySection: true,
    showProjectValues: false,
    showAdminNavLink: false,
    ...overrides,
  };
}

describe("Step 5.2 — Security Headers & CSP Policy", () => {
  it("sets HSTS to max-age=63072000 ONLY (no includeSubDomains, no preload) and includes all required headers", () => {
    const prodEnv = {
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      SITE_URL: "https://altalluq.om",
      R2_PUBLIC_BASE_URL: "https://media.altalluq.om",
      R2_ACCOUNT_ID: "cfaccount123",
    } as unknown as NodeJS.ProcessEnv;

    const headers = buildSecurityHeaders(prodEnv);
    const map = new Map(headers.map((h) => [h.key, h.value]));

    expect(map.get("Strict-Transport-Security")).toBe("max-age=63072000");
    expect(map.get("Strict-Transport-Security")).not.toContain("includeSubDomains");
    expect(map.get("Strict-Transport-Security")).not.toContain("preload");
    expect(map.get("X-Frame-Options")).toBe("DENY");
    expect(map.get("X-Content-Type-Options")).toBe("nosniff");
    expect(map.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(map.get("Permissions-Policy")).toContain("camera=()");
    expect(map.get("X-Robots-Tag")).toBeUndefined();

    const csp = map.get("Content-Security-Policy") ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("https://challenges.cloudflare.com");
    expect(csp).toContain("https://media.altalluq.om");
    expect(csp).toContain("https://cfaccount123.eu.r2.cloudflarestorage.com");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).not.toContain("'unsafe-eval'");
  });

  it("omits upgrade-insecure-requests in local dev / HTTP CI while keeping unsafe-eval dev-only", () => {
    const devCsp = buildContentSecurityPolicy({
      NODE_ENV: "development",
    } as unknown as NodeJS.ProcessEnv);
    expect(devCsp).toContain("'unsafe-eval'");
    expect(devCsp).not.toContain("upgrade-insecure-requests");

    const ciHttpCsp = buildContentSecurityPolicy({
      NODE_ENV: "production",
      CI: "true",
      SITE_URL: "http://127.0.0.1:3000",
    } as unknown as NodeJS.ProcessEnv);
    expect(ciHttpCsp).not.toContain("'unsafe-eval'");
    expect(ciHttpCsp).not.toContain("upgrade-insecure-requests");
  });
});

describe("Step 5.2 — SITE_URL Environment Resolution & Staging/Preview Noindex", () => {
  it("resolves canonical URL strictly from env vars and fails clearly in production if missing or invalid", () => {
    expect(
      getSiteBaseUrl({
        NODE_ENV: "production",
        VERCEL_ENV: "production",
        SITE_URL: "https://altalluq.om/extra/path/",
      } as unknown as NodeJS.ProcessEnv),
    ).toBe("https://altalluq.om");

    // Missing in production -> throws clearly
    expect(() =>
      getSiteBaseUrl({
        NODE_ENV: "production",
      } as unknown as NodeJS.ProcessEnv),
    ).toThrow(SiteUrlConfigError);

    expect(() =>
      getSiteBaseUrl({
        NODE_ENV: "production",
        VERCEL_ENV: "production",
        CI: "true",
      } as unknown as NodeJS.ProcessEnv),
    ).toThrow(SiteUrlConfigError);

    // Non-HTTPS in Vercel production -> throws clearly
    expect(() =>
      getSiteBaseUrl({
        NODE_ENV: "production",
        VERCEL_ENV: "production",
        SITE_URL: "http://altalluq.om",
      } as unknown as NodeJS.ProcessEnv),
    ).toThrow(SiteUrlConfigError);

    // Malformed URL -> throws clearly
    expect(() =>
      getSiteBaseUrl({
        NODE_ENV: "development",
        SITE_URL: "not-a-valid-url",
      } as unknown as NodeJS.ProcessEnv),
    ).toThrow(SiteUrlConfigError);
  });

  it("enforces noindex across metadata, robots.txt, and X-Robots-Tag for staging and preview deployments", () => {
    const nonIndexableEnvs: NodeJS.ProcessEnv[] = [
      { NODE_ENV: "production", VERCEL_ENV: "preview", SITE_URL: "https://preview.altalluq.om" },
      { NODE_ENV: "production", VERCEL_ENV: "development", SITE_URL: "https://dev.altalluq.om" },
      { NODE_ENV: "production", APP_ENV: "staging", SITE_URL: "https://staging.altalluq.om" },
      { NODE_ENV: "production", APP_ENV: "preview", SITE_URL: "https://preview.altalluq.om" },
      { NODE_ENV: "production", ALLOW_INDEXING: "false", SITE_URL: "https://staging.altalluq.om" },
    ] as unknown as NodeJS.ProcessEnv[];

    const settings = makeCustomSettings();

    for (const env of nonIndexableEnvs) {
      expect(isSearchIndexingAllowed(env)).toBe(false);

      const headers = buildSecurityHeaders(env);
      expect(headers.find((h) => h.key === "X-Robots-Tag")?.value).toBe("noindex, nofollow");

      const meta = buildLocalizedPageMetadata({
        locale: "en",
        path: "/about",
        title: "About",
        description: "About desc",
        settings,
        env,
      });
      expect(meta.robots).toMatchObject({ index: false, follow: false });

      const robots = buildRobotsConfig(env);
      expect(robots.rules).toEqual({ userAgent: "*", disallow: "/" });
      expect(robots.sitemap).toBeUndefined();
    }
  });
});

describe("Step 5.2 — Dynamic site_settings Metadata & JSON-LD (Zero Hardcoded Facts)", () => {
  it("reads company details dynamically from site_settings in metadata, Organization JSON-LD, and Service JSON-LD", () => {
    const env = {
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      SITE_URL: "https://altalluq.om",
    } as unknown as NodeJS.ProcessEnv;
    const settings = makeCustomSettings();

    const layoutMeta = buildLocaleLayoutMetadata({ locale: "en", settings, env });
    expect(layoutMeta.metadataBase?.toString()).toBe("https://altalluq.om/");
    expect(layoutMeta.title).toEqual({
      default: "Custom Edited Contracting Est.",
      template: "%s | Custom Edited Contracting Est.",
    });

    const pageMeta = buildLocalizedPageMetadata({
      locale: "en",
      path: "/services",
      title: "Services",
      description: "Services overview",
      settings,
      env,
    });
    expect(pageMeta.alternates?.canonical).toBe("https://altalluq.om/en/services");
    expect(pageMeta.alternates?.languages).toEqual({
      "ar-OM": "https://altalluq.om/ar/services",
      "en-OM": "https://altalluq.om/en/services",
      "x-default": "https://altalluq.om/ar/services",
    });
    expect(pageMeta.openGraph?.siteName).toBe("Custom Edited Contracting Est.");
    expect(pageMeta.robots).toEqual({ index: true, follow: true });

    const orgLd = buildOrganizationJsonLd({ locale: "en", settings, env });
    expect(orgLd["@type"]).toEqual(["Organization", "ConstructionBusiness"]);
    expect(orgLd.name).toBe("Custom Edited Contracting Est.");
    expect(orgLd.alternateName).toBe("شركة اختبار مخصصة للمقاولات");
    expect(orgLd.telephone).toBe("+968 9111 2233");
    expect(orgLd.email).toBe("custom-office@example.om");
    expect(orgLd.foundingDate).toBe("2004");
    expect(orgLd.taxID).toBe("OM9999888877");
    expect(orgLd.identifier).toMatchObject({ value: "9988776" });
    expect(orgLd.geo).toEqual({
      "@type": "GeoCoordinates",
      latitude: 17.123456,
      longitude: 54.654321,
    });
    expect(orgLd.sameAs).toEqual([
      "https://instagram.com/custom_edited",
      "https://linkedin.com/company/custom-edited",
    ]);

    const fakeService: PublicServiceDTO = {
      id: "00000000-0000-4000-8000-000000000010",
      slug: "custom-civil-works",
      pillarCode: "infrastructure",
      titleAr: "أعمال مدنية",
      titleEn: "Custom Civil Works",
      summaryAr: "ملخص",
      summaryEn: "Civil summary",
      descriptionAr: "وصف",
      descriptionEn: "Full civil works description",
      capabilitiesAr: [],
      capabilitiesEn: [],
      iconKey: null,
      coverMedia: null,
      isFeatured: true,
      sortOrder: 1,
    };
    const svcLd = buildServiceJsonLd({ locale: "en", service: fakeService, settings, env });
    expect(svcLd["@type"]).toBe("Service");
    expect(svcLd.name).toBe("Custom Civil Works");
    expect((svcLd.provider as Record<string, unknown>).name).toBe("Custom Edited Contracting Est.");

    const crumbs = buildBreadcrumbJsonLd({
      locale: "ar",
      items: [
        { name: "الرئيسية", path: "" },
        { name: "خدماتنا", path: "/services" },
      ],
      env,
    });
    expect(crumbs["@type"]).toBe("BreadcrumbList");
    expect(crumbs.itemListElement).toHaveLength(2);
  });

  it("escapes script-breakout characters in JSON-LD and never uses dangerouslySetInnerHTML", () => {
    const serialized = serializeJsonLd({ name: '</script><script>alert("xss")</script>&' });
    expect(serialized).not.toContain("</script>");
    expect(serialized).toContain("\\u003c/script\\u003e");
    expect(serialized).toContain("\\u0026");

    const componentSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/seo/json-ld.tsx"),
      "utf8",
    );
    expect(componentSrc).not.toContain("dangerouslySetInnerHTML");
  });
});
