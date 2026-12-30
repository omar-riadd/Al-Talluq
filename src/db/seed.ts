import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema/index.ts";
import {
  awards,
  clientEntities,
  contentBlocks,
  equipmentFleet,
  galleryItems,
  mediaAssets,
  orgNodes,
  projects,
  services,
  siteSettings,
  timelineMilestones,
} from "./schema/index.ts";
import {
  SEED_AWARDS,
  SEED_CLIENT_ENTITIES,
  SEED_CONTENT_BLOCKS,
  SEED_EQUIPMENT_FLEET,
  SEED_GALLERY_ITEMS,
  SEED_ORG_NODES,
  SEED_PLACEHOLDER_MEDIA,
  SEED_PROJECTS,
  SEED_SERVICES,
  SEED_SITE_SETTINGS,
  SEED_TIMELINE_MILESTONES,
} from "./seed-data.ts";

/**
 * Bootstrap-only idempotent seed.
 *
 * Safety invariant: once `site_settings` (id = 1) exists in the database,
 * re-running `runSeed()` is a strict no-op — it NEVER overwrites, unpublishes,
 * or restores content edited or deleted in `/admin`.
 */
export async function runSeed(databaseUrl: string): Promise<{ seeded: boolean }> {
  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool, { schema });

  try {
    return await db.transaction(async (tx) => {
      const existingSettings = await tx
        .select({ id: siteSettings.id })
        .from(siteSettings)
        .where(eq(siteSettings.id, 1))
        .limit(1);

      if (existingSettings.length > 0) {
        return { seeded: false };
      }

      // 1. Placeholder Media Assets
      for (const media of SEED_PLACEHOLDER_MEDIA) {
        await tx.insert(mediaAssets).values(media).onConflictDoNothing();
      }

      // 2. Global Site Settings (singleton id = 1)
      await tx.insert(siteSettings).values(SEED_SITE_SETTINGS).onConflictDoNothing();

      // 3. Content Blocks (About, GM Message, Vision, Mission, HSE, 5 Values, Directions, /privacy)
      for (const block of SEED_CONTENT_BLOCKS) {
        await tx.insert(contentBlocks).values(block).onConflictDoNothing();
      }

      // 4. Timeline Milestones (2000–2025)
      for (const milestone of SEED_TIMELINE_MILESTONES) {
        await tx.insert(timelineMilestones).values(milestone).onConflictDoNothing();
      }

      // 5. Organizational Chart Nodes (parent rows ordered before children)
      for (const node of SEED_ORG_NODES) {
        await tx
          .insert(orgNodes)
          .values({
            ...node,
            publicationStatus: "published",
            isPlaceholder: false,
          })
          .onConflictDoNothing();
      }

      // 6. Services (exact 6 v2 service lines)
      const serviceIdBySlug = new Map<string, string>();
      for (const svc of SEED_SERVICES) {
        const [row] = await tx
          .insert(services)
          .values(svc)
          .onConflictDoNothing()
          .returning({ id: services.id, slug: services.slug });
        if (row) {
          serviceIdBySlug.set(row.slug, row.id);
        }
      }

      // 7. Client Entities (verified Omani government ministries & municipalities)
      const clientIdBySlug = new Map<string, string>();
      for (const entity of SEED_CLIENT_ENTITIES) {
        const [row] = await tx
          .insert(clientEntities)
          .values({
            ...entity,
            publicationStatus: "published",
            isPlaceholder: false,
          })
          .onConflictDoNothing()
          .returning({ id: clientEntities.id, slug: clientEntities.slug });
        if (row) {
          clientIdBySlug.set(row.slug, row.id);
        }
      }

      // 8. Projects (30 scan-backed published + 2 Seeb/Sadah draft + 6 p.33 table-only draft)
      const projectIdBySlug = new Map<string, string>();
      for (const proj of SEED_PROJECTS) {
        const serviceId = serviceIdBySlug.get(proj.serviceSlug) ?? null;
        const clientEntityId = proj.clientSlug
          ? (clientIdBySlug.get(proj.clientSlug) ?? null)
          : null;

        const [row] = await tx
          .insert(projects)
          .values({
            slug: proj.slug,
            referenceCode: proj.referenceCode,
            titleAr: proj.titleAr,
            titleEn: proj.titleEn,
            summaryAr: proj.summaryAr,
            summaryEn: proj.summaryEn,
            descriptionAr: proj.summaryAr,
            descriptionEn: proj.summaryEn,
            serviceId,
            clientEntityId,
            governorateAr: proj.governorateAr,
            governorateEn: proj.governorateEn,
            wilayatAr: proj.wilayatAr,
            wilayatEn: proj.wilayatEn,
            status: proj.status,
            progressPct: proj.progressPct,
            contractValueOmr: proj.contractValueOmr,
            showValuePublicly: false,
            startDate: proj.startDate,
            completionDate: proj.completionDate,
            year: proj.year,
            sourcePages: proj.sourcePages,
            isFeatured: proj.isFeatured,
            publicationStatus: proj.publicationStatus,
            isPlaceholder: proj.isPlaceholder,
            sortOrder: proj.sortOrder,
          })
          .onConflictDoNothing()
          .returning({ id: projects.id, slug: projects.slug });

        if (row) {
          projectIdBySlug.set(row.slug, row.id);
        }
      }

      // 9. Equipment Fleet (kept draft & hidden per decision #8)
      for (const item of SEED_EQUIPMENT_FLEET) {
        await tx.insert(equipmentFleet).values(item).onConflictDoNothing();
      }

      // 10. Official Classifications (text-only, mediaId = null)
      for (const award of SEED_AWARDS) {
        const clientEntityId = award.clientSlug
          ? (clientIdBySlug.get(award.clientSlug) ?? null)
          : null;
        await tx
          .insert(awards)
          .values({
            slug: award.slug,
            category: award.category,
            titleAr: award.titleAr,
            titleEn: award.titleEn,
            issuerAr: award.issuerAr,
            issuerEn: award.issuerEn,
            summaryAr: award.summaryAr,
            summaryEn: award.summaryEn,
            awardYear: award.awardYear,
            clientEntityId,
            mediaId: null,
            sortOrder: award.sortOrder,
            publicationStatus: award.publicationStatus,
            isPlaceholder: award.isPlaceholder,
          })
          .onConflictDoNothing();
      }

      // 11. Gallery Items (draft placeholders linked to safe placeholder frames)
      for (const item of SEED_GALLERY_ITEMS) {
        const projectId = item.projectSlug ? (projectIdBySlug.get(item.projectSlug) ?? null) : null;
        await tx
          .insert(galleryItems)
          .values({
            id: item.id,
            mediaId: item.mediaId,
            projectId,
            category: item.category,
            titleAr: item.titleAr,
            titleEn: item.titleEn,
            captionAr: item.captionAr,
            captionEn: item.captionEn,
            sortOrder: item.sortOrder,
            publicationStatus: item.publicationStatus,
            isPlaceholder: item.isPlaceholder,
          })
          .onConflictDoNothing();
      }

      return { seeded: true };
    });
  } finally {
    await pool.end();
  }
}

const isCliEntry = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isCliEntry) {
  const databaseUrl = process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("Missing required env var: DATABASE_URL or DATABASE_URL_DIRECT.");
    process.exit(1);
  }
  runSeed(databaseUrl)
    .then(({ seeded }) => {
      console.log(
        seeded
          ? "Initial seed completed."
          : "Database already initialized; skipped seed to preserve /admin changes.",
      );
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
