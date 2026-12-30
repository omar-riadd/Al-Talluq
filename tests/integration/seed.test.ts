import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db, pool } from "@/db";
import {
  awards,
  clientEntities,
  contentBlocks,
  equipmentFleet,
  galleryItems,
  orgNodes,
  projects,
  services,
  siteSettings,
  timelineMilestones,
} from "@/db/schema";
import { runSeed } from "@/db/seed";
import { getPublicProjectBySlug, getPublicServiceBySlug } from "@/lib/queries/public";

const databaseUrl = process.env.DATABASE_URL;
const hasDatabase = Boolean(databaseUrl);

const V2_SERVICE_SLUGS = [
  "buildings-general-construction",
  "residential-commercial-development",
  "infrastructure-projects",
  "road-works-maintenance",
  "landscaping",
  "public-supplies",
];

const TABLE_ONLY_SLUGS = [
  "branch-roads-interlock-dhofar",
  "housing-units-construction",
  "sahal-hamran-housing-units",
  "ghado-school-classrooms",
  "mirbat-fish-market-rehabilitation",
  "awqad-health-center-expansion",
];

const ONGOING_FLAGSHIP_SLUGS = ["seeb-commercial-beautification", "sadah-wali-residence"];

const CLIENT_LIST_NEW_DRAFT_SLUGS = [
  "shinas-annual-horticulture-maintenance",
  "itin-events-site-fencing",
  "tree-planting-pit-excavation-backfill",
  "zakhar-school-canteen-guard-court-admin-rooms",
  "cyclone-damage-maintenance-boundary-wall",
  "mirbat-hasik-road-slope-protection-works",
  "dhofar-roads-interlock-supply-installation",
  "dhofar-sports-club-youth-activities-building",
  "salalah-various-locations-interlock-paving",
  "salalah-central-market-restrooms-maintenance",
  "al-rubat-street-carrefour-barrier",
  "qayrun-hayriti-gullies-wire-protection-fence",
  "wooden-shades-supply-installation",
  "mekunu-debris-cleanup-dahariz-mughsayl-beaches",
  "rabkut-school-classrooms-facilities",
  "dhofar-social-development-hq-maintenance",
  "wadi-darbat-wooden-fence-maintenance",
];

describe("Seed data hygiene (zero personal PII & zero legacy mistranslations)", () => {
  const seedDataText = fs.readFileSync(path.resolve(process.cwd(), "src/db/seed-data.ts"), "utf8");
  const seedScriptText = fs.readFileSync(path.resolve(process.cwd(), "src/db/seed.ts"), "utf8");
  const combined = `${seedDataText}\n${seedScriptText}`;

  it("contains zero personal IDs, financial accounts, personal Gmails, or designer credits", () => {
    const forbiddenPiiPatterns = [
      /musallam123/i,
      /altallugoman/i,
      /moryh/i,
      /00249121738686/,
      /249121738686/,
      /\b609\d{4}\b/,
      /\bHL\d{6,}\b/i,
      /\b305\d{5}\b/,
      /\b0406\d{8,}\b/,
      /\b110143\b/,
    ];

    for (const pattern of forbiddenPiiPatterns) {
      expect(combined).not.toMatch(pattern);
    }
  });

  it("contains zero legacy prototype/PDF mistranslations", () => {
    const forbiddenStrings = [
      "The outcome",
      "Business president",
      "The Golden Shine Company",
      "Golden Excellence",
      "NATIONAL BANCORP",
      "يُضاف لاحقاً",
      "والمقولات",
      "يلدية ظفار",
      "الطرق الغربية",
    ];

    for (const forbidden of forbiddenStrings) {
      expect(combined).not.toContain(forbidden);
    }
  });
});

describe.skipIf(!hasDatabase)("Idempotent v2 database seed & unpublishing replaced records", () => {
  afterAll(async () => {
    await pool.end();
  });

  it("runs twice idempotently with v2 content, hidden values/fax/equipment, published ongoing Seeb/Sadah, and draft imports", async () => {
    await runSeed(databaseUrl!);
    await runSeed(databaseUrl!);

    const [
      pubBlocks,
      pubTimeline,
      pubOrg,
      pubServices,
      pubClients,
      pubProjects,
      allProjects,
      pubFleet,
      pubAwards,
      allGallery,
    ] = await Promise.all([
      db.select().from(contentBlocks).where(eq(contentBlocks.publicationStatus, "published")),
      db
        .select()
        .from(timelineMilestones)
        .where(eq(timelineMilestones.publicationStatus, "published")),
      db.select().from(orgNodes).where(eq(orgNodes.publicationStatus, "published")),
      db.select().from(services).where(eq(services.publicationStatus, "published")),
      db.select().from(clientEntities).where(eq(clientEntities.publicationStatus, "published")),
      db.select().from(projects).where(eq(projects.publicationStatus, "published")),
      db.select().from(projects),
      db.select().from(equipmentFleet).where(eq(equipmentFleet.publicationStatus, "published")),
      db.select().from(awards).where(eq(awards.publicationStatus, "published")),
      db.select().from(galleryItems),
    ]);

    expect(pubBlocks).toHaveLength(13);
    expect(pubBlocks.map((b) => b.sectionKey)).toContain("gm_message");
    expect(pubBlocks.map((b) => b.sectionKey)).toContain("vision");
    expect(pubBlocks.map((b) => b.sectionKey)).toContain("mission");
    expect(pubBlocks.map((b) => b.sectionKey)).toContain("office_directions");
    expect(pubBlocks.map((b) => b.sectionKey)).not.toContain("mission_vision");

    expect(pubTimeline).toHaveLength(5);
    expect(pubOrg).toHaveLength(15);

    // Exact 6 v2 services (no seventh)
    expect(pubServices).toHaveLength(6);
    expect(pubServices.map((s) => s.slug).sort()).toEqual([...V2_SERVICE_SLUGS].sort());
    expect(pubServices.every((s) => s.capabilitiesAr.length === 4)).toBe(true);
    expect(pubServices.every((s) => s.capabilitiesEn.length === 4)).toBe(true);

    expect(pubClients).toHaveLength(13);
    expect(pubFleet).toHaveLength(0);
    expect(allGallery.every((g) => g.publicationStatus === "draft")).toBe(true);

    // 5 published text-only official classifications (zero document scans)
    expect(pubAwards).toHaveLength(5);
    expect(pubAwards.every((a) => a.mediaId === null)).toBe(true);
    expect(pubAwards.every((a) => a.category === "classification")).toBe(true);

    // Site settings: v2 address, GPS, VAT, confirmed email & founding year 2000, hidden fax & fleet
    const [settings] = await db.select().from(siteSettings).limit(1);
    expect(settings).toBeDefined();
    expect(settings?.crNumber).toBe("1066362");
    expect(settings?.vatNumber).toBe("OM1100181500");
    expect(settings?.foundedYear).toBe(2000);
    expect(settings?.email).toBe("altalluqgoldentraed@gmail.com");
    expect(settings?.fax).toBeNull();
    expect(settings?.showFleetSection).toBe(false);
    expect(settings?.showProjectValues).toBe(false);
    expect(settings?.showNewsSection).toBe(false);
    expect(settings?.showRoyalTribute).toBe(false);
    expect(settings?.showAdminNavLink).toBe(false);
    expect(settings?.placeholderFields).not.toContain("founded_year");
    expect(settings?.placeholderFields).not.toContain("email");
    expect(settings?.placeholderFields).toContain("whatsapp");

    // Projects: 32 published (30 completed + Seeb & Sadah ongoing) + 6 table-only draft + 17 new client-list draft
    expect(pubProjects).toHaveLength(32);
    expect(allProjects.every((p) => p.showValuePublicly === false)).toBe(true);

    for (const slug of ONGOING_FLAGSHIP_SLUGS) {
      const row = allProjects.find((p) => p.slug === slug);
      expect(row?.publicationStatus).toBe("published");
      expect(row?.status).toBe("ongoing");
      expect(row?.progressPct).toBeNull();
      expect(row?.completionDate).toBeNull();
    }

    for (const slug of TABLE_ONLY_SLUGS) {
      const row = allProjects.find((p) => p.slug === slug);
      expect(row?.publicationStatus).toBe("draft");
      expect(row?.isPlaceholder).toBe(true);
    }

    for (const slug of CLIENT_LIST_NEW_DRAFT_SLUGS) {
      const row = allProjects.find((p) => p.slug === slug);
      expect(row?.publicationStatus).toBe("draft");
      expect(row?.status).toBe("completed");
      expect(row?.contractValueOmr).toBeNull();
      expect(row?.startDate).toBeNull();
      expect(row?.completionDate).toBeNull();
      expect(row?.year).toBeNull();
    }
  });

  it("never overwrites, unpublishes, or restores content edited, added, or deleted in /admin when re-seeded", async () => {
    const customServiceSlug = "admin-custom-service-preserve";
    const editedServiceSlug = "landscaping";
    const deletedProjectSlug = "sur-fishing-port-walkway";

    const [origService] = await db
      .select()
      .from(services)
      .where(eq(services.slug, editedServiceSlug))
      .limit(1);
    const [origProject] = await db
      .select()
      .from(projects)
      .where(eq(projects.slug, deletedProjectSlug))
      .limit(1);
    expect(origService).toBeDefined();
    expect(origProject).toBeDefined();

    try {
      // 1. Simulate /admin editing an existing seeded service
      await db
        .update(services)
        .set({ titleEn: "Edited Landscaping Title" })
        .where(eq(services.slug, editedServiceSlug));

      // 2. Simulate /admin creating & publishing a brand-new service
      await db.insert(services).values({
        slug: customServiceSlug,
        pillarCode: "custom",
        titleAr: "خدمة مضافة من لوحة الإدارة",
        titleEn: "Admin Added Service",
        summaryAr: "ملخص",
        summaryEn: "Summary",
        publicationStatus: "published",
        isFeatured: true,
      });

      // 3. Simulate /admin deleting a seeded project
      await db.delete(projects).where(eq(projects.slug, deletedProjectSlug));

      // Re-run seed against the already-initialized DB
      const result = await runSeed(databaseUrl!);
      expect(result.seeded).toBe(false);

      // Verify: edited service was NOT overwritten
      const [afterEdit] = await db
        .select()
        .from(services)
        .where(eq(services.slug, editedServiceSlug))
        .limit(1);
      expect(afterEdit?.titleEn).toBe("Edited Landscaping Title");

      // Verify: newly published admin service was NOT unpublished
      const [afterCustom] = await db
        .select()
        .from(services)
        .where(eq(services.slug, customServiceSlug))
        .limit(1);
      expect(afterCustom?.publicationStatus).toBe("published");

      // Verify: deleted project was NOT restored
      const afterDeleted = await db
        .select()
        .from(projects)
        .where(eq(projects.slug, deletedProjectSlug))
        .limit(1);
      expect(afterDeleted).toHaveLength(0);

      // Verify: public DAL reflects the current DB state cleanly
      const [pubSvc, pubDelProj] = await Promise.all([
        getPublicServiceBySlug(customServiceSlug),
        getPublicProjectBySlug(deletedProjectSlug),
      ]);
      expect(pubSvc?.slug).toBe(customServiceSlug);
      expect(pubDelProj).toBeNull();
    } finally {
      await db.delete(services).where(eq(services.slug, customServiceSlug));
      if (origService) {
        await db
          .update(services)
          .set({ titleEn: origService.titleEn })
          .where(eq(services.id, origService.id));
      }
      if (origProject) {
        await db.insert(projects).values(origProject).onConflictDoNothing();
      }
    }
  });
});
