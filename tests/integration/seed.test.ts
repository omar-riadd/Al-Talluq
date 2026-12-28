import fs from "node:fs";
import path from "node:path";
import { eq, inArray } from "drizzle-orm";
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
import {
  getPublicAwards,
  getPublicContentBlocks,
  getPublicEquipmentFleet,
  getPublicOrgNodes,
  getPublicProjectBySlug,
  getPublicProjects,
  getPublicServiceBySlug,
  getPublicServices,
} from "@/lib/queries/public";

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

const DRAFT_FLAGSHIP_SLUGS = ["seeb-commercial-beautification", "sadah-wali-residence"];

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

  it("runs twice idempotently with v2 content, hidden values/fax/equipment, and draft Seeb/Sadah", async () => {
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

    // Projects: 30 published + Seeb & Sadah draft + 6 table-only draft, ALL values hidden
    expect(pubProjects).toHaveLength(30);
    expect(allProjects.every((p) => p.showValuePublicly === false)).toBe(true);

    for (const slug of DRAFT_FLAGSHIP_SLUGS) {
      const row = allProjects.find((p) => p.slug === slug);
      expect(row?.publicationStatus).toBe("draft");
      expect(row?.isFeatured).toBe(false);
    }

    for (const slug of TABLE_ONLY_SLUGS) {
      const row = allProjects.find((p) => p.slug === slug);
      expect(row?.publicationStatus).toBe("draft");
      expect(row?.isPlaceholder).toBe(true);
    }
  });

  it("unpublishes removed and replaced v1 records in an existing database when re-seeded", async () => {
    const legacyServiceSlugs = [
      "general-construction",
      "municipal-cleaning-fm-manpower",
      "heavy-equipment-recovery-rental",
    ];
    const legacyOrgId = "20000000-0000-4000-8000-000000000001";
    const legacyBlockKey = "mission_vision";
    const legacyAwardSlug = "placeholder-tender-board-classification";
    const legacyProjectSlug = "western-roads-interlock-dhofar";
    const fleetItemId = "30000000-0000-4000-8000-000000000001";

    // Simulate an existing v1 database with legacy published records + published Seeb/Sadah/fleet
    for (const slug of legacyServiceSlugs) {
      await db
        .insert(services)
        .values({
          slug,
          pillarCode: "legacy",
          titleAr: `خدمة قديمة ${slug}`,
          titleEn: `Legacy Service ${slug}`,
          summaryAr: "ملخص",
          summaryEn: "Summary",
          publicationStatus: "published",
          isFeatured: true,
        })
        .onConflictDoUpdate({
          target: services.slug,
          set: { publicationStatus: "published", isFeatured: true },
        });
    }

    await db
      .insert(contentBlocks)
      .values({
        sectionKey: legacyBlockKey,
        groupName: "about",
        titleAr: "مهمتنا ورؤيتنا",
        titleEn: "Our Mission & Vision",
        bodyAr: "نص قديم",
        bodyEn: "Legacy body",
        publicationStatus: "published",
      })
      .onConflictDoUpdate({
        target: contentBlocks.sectionKey,
        set: { publicationStatus: "published" },
      });

    await db
      .insert(orgNodes)
      .values({
        id: legacyOrgId,
        parentId: null,
        titleAr: "المدير التنفيذي",
        titleEn: "Executive Director",
        publicationStatus: "published",
      })
      .onConflictDoUpdate({
        target: orgNodes.id,
        set: { publicationStatus: "published" },
      });

    await db
      .insert(awards)
      .values({
        slug: legacyAwardSlug,
        category: "classification",
        titleAr: "[PLACEHOLDER] تصنيف قديم",
        titleEn: "[PLACEHOLDER] Legacy Classification",
        issuerAr: "جهة",
        issuerEn: "Issuer",
        publicationStatus: "published",
      })
      .onConflictDoUpdate({
        target: awards.slug,
        set: { publicationStatus: "published" },
      });

    await db
      .insert(projects)
      .values({
        slug: legacyProjectSlug,
        titleAr: "الطرق الغربية",
        titleEn: "Western Roads",
        governorateAr: "محافظة ظفار",
        governorateEn: "Dhofar",
        status: "completed",
        progressPct: 100,
        publicationStatus: "published",
        isFeatured: true,
      })
      .onConflictDoUpdate({
        target: projects.slug,
        set: { publicationStatus: "published", isFeatured: true },
      });

    // Also simulate Seeb, Sadah, and equipment fleet previously published
    await db
      .update(projects)
      .set({ publicationStatus: "published", isFeatured: true })
      .where(inArray(projects.slug, DRAFT_FLAGSHIP_SLUGS));

    await db
      .update(equipmentFleet)
      .set({ publicationStatus: "published" })
      .where(eq(equipmentFleet.id, fleetItemId));

    // Re-run v2 seed against the existing database
    await runSeed(databaseUrl!);

    // 1. Verify raw DB rows were unpublished (draft) rather than left published
    const [dbLegacyServices, dbLegacyBlock, dbLegacyOrg, dbLegacyAward, dbLegacyProj, dbFleet] =
      await Promise.all([
        db.select().from(services).where(inArray(services.slug, legacyServiceSlugs)),
        db.select().from(contentBlocks).where(eq(contentBlocks.sectionKey, legacyBlockKey)),
        db.select().from(orgNodes).where(eq(orgNodes.id, legacyOrgId)),
        db.select().from(awards).where(eq(awards.slug, legacyAwardSlug)),
        db
          .select()
          .from(projects)
          .where(inArray(projects.slug, [legacyProjectSlug, ...DRAFT_FLAGSHIP_SLUGS])),
        db.select().from(equipmentFleet).where(eq(equipmentFleet.id, fleetItemId)),
      ]);

    expect(dbLegacyServices.every((s) => s.publicationStatus === "draft")).toBe(true);
    expect(dbLegacyBlock[0]?.publicationStatus).toBe("draft");
    expect(dbLegacyOrg[0]?.publicationStatus).toBe("draft");
    expect(dbLegacyAward[0]?.publicationStatus).toBe("draft");
    expect(dbLegacyProj.every((p) => p.publicationStatus === "draft")).toBe(true);
    expect(dbFleet[0]?.publicationStatus).toBe("draft");

    // 2. Verify Public DAL excludes every replaced/removed/demoted record
    const [
      publicServices,
      publicProjects,
      publicAwards,
      publicBlocks,
      publicOrg,
      publicFleet,
      legacySvcBySlug,
      seebBySlug,
      sadahBySlug,
      legacyProjBySlug,
    ] = await Promise.all([
      getPublicServices(),
      getPublicProjects(),
      getPublicAwards(),
      getPublicContentBlocks(),
      getPublicOrgNodes(),
      getPublicEquipmentFleet(),
      getPublicServiceBySlug("municipal-cleaning-fm-manpower"),
      getPublicProjectBySlug("seeb-commercial-beautification"),
      getPublicProjectBySlug("sadah-wali-residence"),
      getPublicProjectBySlug(legacyProjectSlug),
    ]);

    expect(publicServices.map((s) => s.slug).sort()).toEqual([...V2_SERVICE_SLUGS].sort());
    expect(legacySvcBySlug).toBeNull();
    expect(seebBySlug).toBeNull();
    expect(sadahBySlug).toBeNull();
    expect(legacyProjBySlug).toBeNull();
    expect(publicProjects.map((p) => p.slug)).not.toContain(legacyProjectSlug);
    expect(publicProjects.map((p) => p.slug)).not.toContain("seeb-commercial-beautification");
    expect(publicProjects.map((p) => p.slug)).not.toContain("sadah-wali-residence");
    expect(publicAwards.map((a) => a.slug)).not.toContain(legacyAwardSlug);
    expect(publicBlocks.map((b) => b.sectionKey)).not.toContain(legacyBlockKey);
    expect(publicOrg.map((n) => n.id)).not.toContain(legacyOrgId);
    expect(publicFleet).toEqual([]);
  });
});
