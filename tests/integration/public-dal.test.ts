import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/db";
import {
  awards,
  galleryItems,
  mediaAssets,
  newsPosts,
  projectMedia,
  projects,
  services,
  siteSettings,
} from "@/db/schema";
import { runSeed } from "@/db/seed";
import {
  getPublicAwards,
  getPublicEquipmentFleet,
  getPublicGalleryItems,
  getPublicKpis,
  getPublicNewsPosts,
  getPublicProjectBySlug,
  getPublicProjects,
  getPublicPublishedSlugs,
  getPublicServiceBySlug,
  getPublicServices,
  getPublicSiteSettings,
} from "@/lib/queries/public";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("Public Read-Only DAL & Strict DTO Projections (Step 3.1)", () => {
  const runId = randomUUID().slice(0, 8);
  const privateProjectSlug = `test-private-project-${runId}`;
  const draftProjectSlug = `test-draft-project-${runId}`;
  const valueAllowedSlug = `test-value-allowed-${runId}`;
  const valueHiddenSlug = `test-value-hidden-${runId}`;
  const privateServiceSlug = `test-private-service-${runId}`;
  const privateAwardSlug = `test-private-award-${runId}`;
  const privateNewsSlug = `test-private-news-${runId}`;

  const createdProjectIds: string[] = [];
  const createdServiceIds: string[] = [];
  const createdAwardIds: string[] = [];
  const createdNewsIds: string[] = [];
  const createdMediaIds: string[] = [];
  const createdGalleryIds: string[] = [];

  let originalShowProjectValues = false;
  let originalKpiOverrides: Record<string, number> = {};

  beforeAll(async () => {
    await runSeed(process.env.DATABASE_URL!);

    const currentSettings = await db
      .select({
        showProjectValues: siteSettings.showProjectValues,
        kpiOverrides: siteSettings.kpiOverrides,
      })
      .from(siteSettings)
      .where(eq(siteSettings.id, 1))
      .limit(1)
      .then((rows) => rows[0]);

    originalShowProjectValues = currentSettings?.showProjectValues ?? false;
    originalKpiOverrides = (currentSettings?.kpiOverrides as Record<string, number>) ?? {};

    // Insert a private media asset (publicUrl MUST be null per CHECK constraint)
    const privateMediaId = randomUUID();
    await db.insert(mediaAssets).values({
      id: privateMediaId,
      storageKey: `private/cv-${runId}.pdf`,
      bucketVisibility: "private",
      publicUrl: null,
      mimeType: "application/pdf",
      sizeBytes: 1024,
      altAr: "ملف خاص",
      altEn: "Private file",
      sourceOrigin: "attachment",
    });
    createdMediaIds.push(privateMediaId);

    // Insert private & draft projects + two published projects (one allowing value, one hiding value)
    const projectRows = [
      {
        id: randomUUID(),
        slug: privateProjectSlug,
        titleAr: "مشروع خاص سري",
        titleEn: "Private Secret Project",
        governorateAr: "ظفار",
        governorateEn: "Dhofar",
        status: "completed",
        progressPct: 100,
        contractValueOmr: "999999.000",
        showValuePublicly: true,
        sourcePages: "p.999-internal",
        publicationStatus: "private",
      },
      {
        id: randomUUID(),
        slug: draftProjectSlug,
        titleAr: "مشروع مسودة غير منشور",
        titleEn: "Draft Unpublished Project",
        governorateAr: "ظفار",
        governorateEn: "Dhofar",
        status: "preparation",
        progressPct: 0,
        contractValueOmr: "888888.000",
        showValuePublicly: true,
        sourcePages: "p.888-internal",
        publicationStatus: "draft",
      },
      {
        id: randomUUID(),
        slug: valueAllowedSlug,
        titleAr: "مشروع الإبداع التجريبي",
        titleEn: "Test Value Allowed Project",
        governorateAr: "ظفار",
        governorateEn: "Dhofar",
        status: "completed",
        progressPct: 100,
        contractValueOmr: "123456.789",
        showValuePublicly: true,
        sourcePages: "p.101-traceability",
        publicationStatus: "published",
      },
      {
        id: randomUUID(),
        slug: valueHiddenSlug,
        titleAr: "مشروع مخفي القيمة",
        titleEn: "Test Value Hidden Project",
        governorateAr: "مسقط",
        governorateEn: "Muscat",
        status: "ongoing",
        progressPct: 50,
        contractValueOmr: "543210.500",
        showValuePublicly: false,
        sourcePages: "p.102-traceability",
        publicationStatus: "published",
      },
    ];

    await db.insert(projects).values(projectRows);
    createdProjectIds.push(...projectRows.map((p) => p.id));

    // Attach private media to the published project to prove it is never exposed publicly
    await db.insert(projectMedia).values({
      projectId: projectRows[2]!.id,
      mediaId: privateMediaId,
      captionAr: "مرفق خاص",
      captionEn: "Private attachment",
      isCover: true,
      sortOrder: 0,
    });

    // Attach private media to a published gallery item to prove inner join filters it out
    const galleryId = randomUUID();
    await db.insert(galleryItems).values({
      id: galleryId,
      mediaId: privateMediaId,
      category: "general",
      titleAr: "عنصر معرض خاص",
      titleEn: "Private Media Gallery Item",
      publicationStatus: "published",
    });
    createdGalleryIds.push(galleryId);

    // Insert private service, award, news
    const serviceId = randomUUID();
    await db.insert(services).values({
      id: serviceId,
      slug: privateServiceSlug,
      pillarCode: "construction",
      titleAr: "خدمة خاصة",
      titleEn: "Private Service",
      summaryAr: "ملخص",
      summaryEn: "Summary",
      publicationStatus: "private",
    });
    createdServiceIds.push(serviceId);

    const awardId = randomUUID();
    await db.insert(awards).values({
      id: awardId,
      slug: privateAwardSlug,
      category: "award",
      titleAr: "جائزة خاصة",
      titleEn: "Private Award",
      issuerAr: "جهة",
      issuerEn: "Issuer",
      publicationStatus: "private",
    });
    createdAwardIds.push(awardId);

    const newsId = randomUUID();
    await db.insert(newsPosts).values({
      id: newsId,
      slug: privateNewsSlug,
      titleAr: "خبر خاص",
      titleEn: "Private News",
      bodyAr: "نص",
      bodyEn: "Body",
      publicationStatus: "private",
    });
    createdNewsIds.push(newsId);
  });

  afterAll(async () => {
    await db
      .update(siteSettings)
      .set({
        showProjectValues: originalShowProjectValues,
        kpiOverrides: originalKpiOverrides,
      })
      .where(eq(siteSettings.id, 1));

    if (createdGalleryIds.length > 0) {
      await db.delete(galleryItems).where(inArray(galleryItems.id, createdGalleryIds));
    }
    if (createdProjectIds.length > 0) {
      await db.delete(projects).where(inArray(projects.id, createdProjectIds));
    }
    if (createdServiceIds.length > 0) {
      await db.delete(services).where(inArray(services.id, createdServiceIds));
    }
    if (createdAwardIds.length > 0) {
      await db.delete(awards).where(inArray(awards.id, createdAwardIds));
    }
    if (createdNewsIds.length > 0) {
      await db.delete(newsPosts).where(inArray(newsPosts.id, createdNewsIds));
    }
    if (createdMediaIds.length > 0) {
      await db.delete(mediaAssets).where(inArray(mediaAssets.id, createdMediaIds));
    }
  });

  it("never returns draft or private records across any public query or sitemap slug list", async () => {
    const [allProjects, allServices, allAwards, allNews, slugs, privProj, draftProj, privSvc] =
      await Promise.all([
        getPublicProjects(),
        getPublicServices(),
        getPublicAwards(),
        getPublicNewsPosts(),
        getPublicPublishedSlugs(),
        getPublicProjectBySlug(privateProjectSlug),
        getPublicProjectBySlug(draftProjectSlug),
        getPublicServiceBySlug(privateServiceSlug),
      ]);

    const projectSlugs = allProjects.map((p) => p.slug);
    expect(projectSlugs).not.toContain(privateProjectSlug);
    expect(projectSlugs).not.toContain(draftProjectSlug);
    expect(projectSlugs).toContain(valueAllowedSlug);
    expect(privProj).toBeNull();
    expect(draftProj).toBeNull();

    expect(allServices.map((s) => s.slug)).not.toContain(privateServiceSlug);
    expect(privSvc).toBeNull();

    expect(allAwards.map((a) => a.slug)).not.toContain(privateAwardSlug);
    expect(allNews.map((n) => n.slug)).not.toContain(privateNewsSlug);

    expect(slugs.projects).not.toContain(privateProjectSlug);
    expect(slugs.projects).not.toContain(draftProjectSlug);
    expect(slugs.services).not.toContain(privateServiceSlug);
    expect(slugs.news).not.toContain(privateNewsSlug);

    // Seeded draft equipment/gallery items must not leak publicly
    const [fleet, gallery] = await Promise.all([
      getPublicEquipmentFleet(),
      getPublicGalleryItems(),
    ]);
    expect(fleet).toEqual([]);
    expect(gallery.map((g) => g.id)).not.toContain(createdGalleryIds[0]);
  });

  it("strips contractValueOmr whenever site_settings.show_project_values OR project.show_value_publicly is false", async () => {
    // 1. Site-wide toggle OFF: both projects MUST return null
    await db.update(siteSettings).set({ showProjectValues: false }).where(eq(siteSettings.id, 1));

    const [allowedWhenOff, hiddenWhenOff] = await Promise.all([
      getPublicProjectBySlug(valueAllowedSlug),
      getPublicProjectBySlug(valueHiddenSlug),
    ]);
    expect(allowedWhenOff?.contractValueOmr).toBeNull();
    expect(hiddenWhenOff?.contractValueOmr).toBeNull();

    // 2. Site-wide toggle ON: only showValuePublicly=true returns value; false remains null
    await db.update(siteSettings).set({ showProjectValues: true }).where(eq(siteSettings.id, 1));

    const [allowedWhenOn, hiddenWhenOn] = await Promise.all([
      getPublicProjectBySlug(valueAllowedSlug),
      getPublicProjectBySlug(valueHiddenSlug),
    ]);
    expect(allowedWhenOn?.contractValueOmr).toBe("123456.789");
    expect(hiddenWhenOn?.contractValueOmr).toBeNull();

    // Restore OFF
    await db.update(siteSettings).set({ showProjectValues: false }).where(eq(siteSettings.id, 1));
  });

  it("omits internal fields and private-bucket media from public DTOs", async () => {
    const [settings, projectDetail] = await Promise.all([
      getPublicSiteSettings(),
      getPublicProjectBySlug(valueAllowedSlug),
    ]);

    expect("placeholderFields" in settings).toBe(false);
    expect(projectDetail).not.toBeNull();
    if (projectDetail) {
      expect("sourcePages" in projectDetail).toBe(false);
      expect("internalNotes" in projectDetail).toBe(false);
      expect("ipHash" in projectDetail).toBe(false);
      expect("publicationStatus" in projectDetail).toBe(false);
      expect("showValuePublicly" in projectDetail).toBe(false);
      // Private media attached to this project MUST be excluded
      expect(projectDetail.coverMedia).toBeNull();
      expect(projectDetail.gallery).toEqual([]);
    }
  });

  it("supports Arabic-normalized keyword search on public projects", async () => {
    const matches = await getPublicProjects({ search: "الابداع التجريبي" });
    expect(matches.map((p) => p.slug)).toContain(valueAllowedSlug);
  });

  it("computes dynamic KPIs from published rows and merges optional kpi_overrides", async () => {
    await db.update(siteSettings).set({ kpiOverrides: {} }).where(eq(siteSettings.id, 1));
    const computed = await getPublicKpis();

    expect(computed.yearsInBusiness).toBeGreaterThanOrEqual(25);
    expect(computed.publishedProjects).toBeGreaterThanOrEqual(32); // 30 v2 seeded + 2 test published
    expect(computed.governoratesServed).toBeGreaterThanOrEqual(5);
    expect(computed.clientEntities).toBeGreaterThanOrEqual(10);
    expect(computed.fleetUnits).toBe(0); // seeded fleet entries are draft

    await db
      .update(siteSettings)
      .set({ kpiOverrides: { fleetUnits: 42, publishedProjects: 50 } })
      .where(eq(siteSettings.id, 1));
    const overridden = await getPublicKpis();
    expect(overridden.fleetUnits).toBe(42);
    expect(overridden.publishedProjects).toBe(50);
    expect(overridden.governoratesServed).toBe(computed.governoratesServed);
  });
});
