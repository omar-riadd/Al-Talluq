import fs from "node:fs";
import path from "node:path";
import { count } from "drizzle-orm";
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

const databaseUrl = process.env.DATABASE_URL;
const hasDatabase = Boolean(databaseUrl);

const TABLE_ONLY_SLUGS = [
  "western-roads-interlock-dhofar",
  "housing-units-construction",
  "sahal-hamran-housing-units",
  "ghado-school-classrooms",
  "mirbat-fish-market-rehabilitation",
  "awqad-health-center-expansion",
];

describe("Seed data hygiene (zero PII & zero legacy mistranslations)", () => {
  const seedDataText = fs.readFileSync(path.resolve(process.cwd(), "src/db/seed-data.ts"), "utf8");
  const seedScriptText = fs.readFileSync(path.resolve(process.cwd(), "src/db/seed.ts"), "utf8");
  const combined = `${seedDataText}\n${seedScriptText}`;

  it("contains zero personal/unconfirmed Gmails or third-party designer credits", () => {
    const forbiddenPiiPatterns = [
      /musallam123/i,
      /altalluqgoldentraed/i,
      /altallugoman/i,
      /gmail\.com/i,
      /moryh/i,
      /00249121738686/,
      /249121738686/,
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
    ];

    for (const forbidden of forbiddenStrings) {
      expect(combined).not.toContain(forbidden);
    }
  });
});

describe.skipIf(!hasDatabase)("Idempotent database seed (Step 1.6)", () => {
  afterAll(async () => {
    await pool.end();
  });

  it("runs twice idempotently with exact expected counts and visibility defaults", async () => {
    await runSeed(databaseUrl!);
    await runSeed(databaseUrl!);

    const [
      settingsCount,
      blocksCount,
      timelineCount,
      orgCount,
      servicesCount,
      clientsCount,
      projectsCount,
      fleetCount,
      awardsCount,
      galleryCount,
    ] = await Promise.all([
      db.select({ value: count() }).from(siteSettings),
      db.select({ value: count() }).from(contentBlocks),
      db.select({ value: count() }).from(timelineMilestones),
      db.select({ value: count() }).from(orgNodes),
      db.select({ value: count() }).from(services),
      db.select({ value: count() }).from(clientEntities),
      db.select({ value: count() }).from(projects),
      db.select({ value: count() }).from(equipmentFleet),
      db.select({ value: count() }).from(awards),
      db.select({ value: count() }).from(galleryItems),
    ]);

    expect(settingsCount[0]?.value).toBe(1);
    expect(blocksCount[0]?.value).toBe(7);
    expect(timelineCount[0]?.value).toBe(5);
    expect(orgCount[0]?.value).toBe(14);
    expect(servicesCount[0]?.value).toBe(6);
    expect(clientsCount[0]?.value).toBe(13);
    expect(projectsCount[0]?.value).toBe(38);
    expect(fleetCount[0]?.value).toBe(4);
    expect(awardsCount[0]?.value).toBe(2);
    expect(galleryCount[0]?.value).toBe(3);

    // Verify site_settings core verified defaults & placeholder tracking
    const [settings] = await db.select().from(siteSettings).limit(1);
    expect(settings).toBeDefined();
    expect(settings?.crNumber).toBe("1066362");
    expect(settings?.foundedYear).toBe(2000);
    expect(settings?.activeTheme).toBe("design-1");
    expect(settings?.showProjectValues).toBe(false);
    expect(settings?.showNewsSection).toBe(false);
    expect(settings?.showRoyalTribute).toBe(false);
    expect(settings?.showAdminNavLink).toBe(false);
    expect(settings?.placeholderFields.length).toBeGreaterThan(0);

    // Verify projects: 32 published + 6 draft table-only placeholders, ALL showValuePublicly = false
    const allProjects = await db.select().from(projects);
    const publishedProjects = allProjects.filter((p) => p.publicationStatus === "published");
    const draftProjects = allProjects.filter((p) => p.publicationStatus === "draft");

    expect(publishedProjects).toHaveLength(32);
    expect(draftProjects).toHaveLength(6);
    expect(allProjects.every((p) => p.showValuePublicly === false)).toBe(true);

    for (const slug of TABLE_ONLY_SLUGS) {
      const row = allProjects.find((p) => p.slug === slug);
      expect(row?.publicationStatus).toBe("draft");
      expect(row?.isPlaceholder).toBe(true);
    }
  });
});
