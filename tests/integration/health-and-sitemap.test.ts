import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as healthRoute } from "@/app/api/health/route";
import { db } from "@/db";
import { newsPosts } from "@/db/schema/cms";
import { siteSettings } from "@/db/schema/media";
import { runSeed } from "@/db/seed";
import { checkHealthStatus } from "@/lib/health";
import { getPublicSiteSettings } from "@/lib/queries/public";
import { buildOrganizationJsonLd } from "@/lib/seo/json-ld";
import { buildLocalizedPageMetadata } from "@/lib/seo/metadata";
import { buildSitemapEntries } from "@/lib/seo/sitemap";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const runId = crypto.randomBytes(4).toString("hex");
let futureNewsId: string | null = null;
let originalSettings: { companyNameEn: string; phone: string; showNewsSection: boolean } | null =
  null;

describe.skipIf(!hasDatabase)("Step 5.2 — Health Endpoint, Sitemap & Dynamic Settings SEO", () => {
  beforeAll(async () => {
    await runSeed(process.env.DATABASE_URL!);

    const [current] = await db
      .select({
        companyNameEn: siteSettings.companyNameEn,
        phone: siteSettings.phone,
        showNewsSection: siteSettings.showNewsSection,
      })
      .from(siteSettings)
      .where(eq(siteSettings.id, 1))
      .limit(1);
    originalSettings = current ?? null;

    // Insert a future-scheduled published news post to prove sitemap excludes it
    const [futurePost] = await db
      .insert(newsPosts)
      .values({
        slug: `future-sitemap-news-${runId}`,
        titleAr: "خبر مستقبلي للاختبار",
        titleEn: "Future Scheduled Sitemap News",
        excerptAr: "ملخص",
        excerptEn: "Excerpt",
        bodyAr: "محتوى مستقبلي",
        bodyEn: "Future body content",
        publishedAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        publicationStatus: "published",
        isPlaceholder: false,
      })
      .returning({ id: newsPosts.id });
    futureNewsId = futurePost!.id;
  });

  afterAll(async () => {
    if (futureNewsId) {
      await db.delete(newsPosts).where(eq(newsPosts.id, futureNewsId));
    }
    if (originalSettings) {
      await db
        .update(siteSettings)
        .set({
          companyNameEn: originalSettings.companyNameEn,
          phone: originalSettings.phone,
          showNewsSection: originalSettings.showNewsSection,
        })
        .where(eq(siteSettings.id, 1));
    }
  });

  it("GET /api/health returns 200 when PostgreSQL is connected and 503 with zero secrets on failure", async () => {
    const res = await healthRoute();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const body = (await res.json()) as { status: string; database: string; timestamp: string };
    expect(body.status).toBe("ok");
    expect(body.database).toBe("connected");
    expect(body.timestamp).toBeTruthy();

    const failed = await checkHealthStatus({
      pingDb: async () => {
        throw new Error("postgresql://secret_user:super_secret_pw@db.internal:5432/prod");
      },
    });
    expect(failed.status).toBe(503);
    expect(failed.body.status).toBe("error");
    expect(failed.body.database).toBe("unavailable");
    const serialized = JSON.stringify(failed.body);
    expect(serialized).not.toContain("secret_user");
    expect(serialized).not.toContain("super_secret_pw");
    expect(serialized).not.toContain("db.internal");
  });

  it("sitemap strictly includes published slugs, excludes draft/private/future-news/admin, and is empty on preview", async () => {
    const prodEnv = {
      NODE_ENV: "production",
      SITE_URL: "https://altalluq.om",
    } as unknown as NodeJS.ProcessEnv;

    const entries = await buildSitemapEntries(prodEnv);
    const urls = entries.map((e) => e.url);

    // Core bilingual routes & published dynamic slugs included (including published ongoing Seeb & Sadah)
    expect(urls).toContain("https://altalluq.om/ar");
    expect(urls).toContain("https://altalluq.om/en");
    expect(urls).toContain("https://altalluq.om/ar/services/buildings-general-construction");
    expect(urls).toContain("https://altalluq.om/en/projects/sur-fishing-port-walkway");
    expect(urls).toContain("https://altalluq.om/ar/projects/seeb-commercial-beautification");
    expect(urls).toContain("https://altalluq.om/en/projects/sadah-wali-residence");

    // Draft projects, future news, /admin, and /api strictly excluded
    for (const url of urls) {
      expect(url).not.toContain("branch-roads-interlock-dhofar");
      expect(url).not.toContain("shinas-annual-horticulture-maintenance");
      expect(url).not.toContain(`future-sitemap-news-${runId}`);
      expect(url).not.toContain("/admin");
      expect(url).not.toContain("/api");
    }

    // Verify hreflang alternates on sitemap entries
    const homeEntry = entries.find((e) => e.url === "https://altalluq.om/ar");
    expect(homeEntry?.alternates?.languages).toEqual({
      "ar-OM": "https://altalluq.om/ar",
      "en-OM": "https://altalluq.om/en",
      "x-default": "https://altalluq.om/ar",
    });

    // Staging / preview deployment returns empty sitemap
    const previewEntries = await buildSitemapEntries({
      NODE_ENV: "production",
      APP_ENV: "staging",
      SITE_URL: "https://staging.al-talluq.com",
    } as unknown as NodeJS.ProcessEnv);
    expect(previewEntries).toEqual([]);
  });

  it("reflects admin site_settings edits immediately in JSON-LD and page metadata", async () => {
    const editedName = `Edited Company Name ${runId}`;
    const editedPhone = "+968 9555 0101";

    await db
      .update(siteSettings)
      .set({ companyNameEn: editedName, phone: editedPhone })
      .where(eq(siteSettings.id, 1));

    try {
      const updatedSettings = await getPublicSiteSettings();
      const env = {
        NODE_ENV: "production",
        SITE_URL: "https://altalluq.om",
      } as unknown as NodeJS.ProcessEnv;

      const orgLd = buildOrganizationJsonLd({ locale: "en", settings: updatedSettings, env });
      expect(orgLd.name).toBe(editedName);
      expect(orgLd.telephone).toBe(editedPhone);

      const meta = buildLocalizedPageMetadata({
        locale: "en",
        path: "",
        title: updatedSettings.companyNameEn,
        description: updatedSettings.heroSubtitleEn ?? "",
        settings: updatedSettings,
        useAbsoluteTitle: true,
        env,
      });
      expect(meta.openGraph?.siteName).toBe(editedName);
    } finally {
      if (originalSettings) {
        await db
          .update(siteSettings)
          .set({
            companyNameEn: originalSettings.companyNameEn,
            phone: originalSettings.phone,
          })
          .where(eq(siteSettings.id, 1));
      }
    }
  });
});
