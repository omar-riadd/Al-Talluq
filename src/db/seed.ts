import { fileURLToPath } from "node:url";
import { and, eq, notInArray } from "drizzle-orm";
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

export async function runSeed(databaseUrl: string) {
  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool, { schema });

  try {
    await db.transaction(async (tx) => {
      // 1. Placeholder Media Assets
      for (const media of SEED_PLACEHOLDER_MEDIA) {
        await tx
          .insert(mediaAssets)
          .values(media)
          .onConflictDoUpdate({
            target: mediaAssets.storageKey,
            set: {
              publicUrl: media.publicUrl,
              altAr: media.altAr,
              altEn: media.altEn,
              sourceOrigin: media.sourceOrigin,
            },
          });
      }

      // 2. Global Site Settings (singleton id = 1)
      await tx
        .insert(siteSettings)
        .values(SEED_SITE_SETTINGS)
        .onConflictDoUpdate({
          target: siteSettings.id,
          set: {
            activeTheme: SEED_SITE_SETTINGS.activeTheme,
            companyNameAr: SEED_SITE_SETTINGS.companyNameAr,
            companyNameEn: SEED_SITE_SETTINGS.companyNameEn,
            crNumber: SEED_SITE_SETTINGS.crNumber,
            vatNumber: SEED_SITE_SETTINGS.vatNumber,
            foundedYear: SEED_SITE_SETTINGS.foundedYear,
            addressAr: SEED_SITE_SETTINGS.addressAr,
            addressEn: SEED_SITE_SETTINGS.addressEn,
            poBox: SEED_SITE_SETTINGS.poBox,
            postalCode: SEED_SITE_SETTINGS.postalCode,
            phone: SEED_SITE_SETTINGS.phone,
            whatsapp: SEED_SITE_SETTINGS.whatsapp,
            fax: SEED_SITE_SETTINGS.fax,
            email: SEED_SITE_SETTINGS.email,
            workingHoursAr: SEED_SITE_SETTINGS.workingHoursAr,
            workingHoursEn: SEED_SITE_SETTINGS.workingHoursEn,
            googleMapsUrl: SEED_SITE_SETTINGS.googleMapsUrl,
            mapLat: SEED_SITE_SETTINGS.mapLat,
            mapLng: SEED_SITE_SETTINGS.mapLng,
            heroTitleAr: SEED_SITE_SETTINGS.heroTitleAr,
            heroTitleEn: SEED_SITE_SETTINGS.heroTitleEn,
            heroSubtitleAr: SEED_SITE_SETTINGS.heroSubtitleAr,
            heroSubtitleEn: SEED_SITE_SETTINGS.heroSubtitleEn,
            showRoyalTribute: SEED_SITE_SETTINGS.showRoyalTribute,
            showNewsSection: SEED_SITE_SETTINGS.showNewsSection,
            showFleetSection: SEED_SITE_SETTINGS.showFleetSection,
            showGallerySection: SEED_SITE_SETTINGS.showGallerySection,
            showProjectValues: SEED_SITE_SETTINGS.showProjectValues,
            showAdminNavLink: SEED_SITE_SETTINGS.showAdminNavLink,
            placeholderFields: SEED_SITE_SETTINGS.placeholderFields,
            updatedAt: new Date(),
          },
        });

      // 3. Content Blocks (About, GM Message, Vision, Mission, HSE, 5 Values, Directions, /privacy)
      for (const block of SEED_CONTENT_BLOCKS) {
        await tx
          .insert(contentBlocks)
          .values(block)
          .onConflictDoUpdate({
            target: contentBlocks.sectionKey,
            set: {
              groupName: block.groupName,
              titleAr: block.titleAr,
              titleEn: block.titleEn,
              bodyAr: block.bodyAr,
              bodyEn: block.bodyEn,
              sortOrder: block.sortOrder,
              publicationStatus: block.publicationStatus,
              isPlaceholder: block.isPlaceholder,
              updatedAt: new Date(),
            },
          });
      }
      await tx
        .update(contentBlocks)
        .set({ publicationStatus: "draft", updatedAt: new Date() })
        .where(
          and(
            eq(contentBlocks.publicationStatus, "published"),
            notInArray(
              contentBlocks.sectionKey,
              SEED_CONTENT_BLOCKS.map((b) => b.sectionKey),
            ),
          ),
        );

      // 4. Timeline Milestones (2000–2025)
      for (const milestone of SEED_TIMELINE_MILESTONES) {
        await tx
          .insert(timelineMilestones)
          .values(milestone)
          .onConflictDoUpdate({
            target: timelineMilestones.id,
            set: {
              year: milestone.year,
              titleAr: milestone.titleAr,
              titleEn: milestone.titleEn,
              descriptionAr: milestone.descriptionAr,
              descriptionEn: milestone.descriptionEn,
              sortOrder: milestone.sortOrder,
              publicationStatus: milestone.publicationStatus,
              isPlaceholder: milestone.isPlaceholder,
              updatedAt: new Date(),
            },
          });
      }
      await tx
        .update(timelineMilestones)
        .set({ publicationStatus: "draft", updatedAt: new Date() })
        .where(
          and(
            eq(timelineMilestones.publicationStatus, "published"),
            notInArray(
              timelineMilestones.id,
              SEED_TIMELINE_MILESTONES.map((m) => m.id),
            ),
          ),
        );

      // 5. Organizational Chart Nodes (parent rows ordered before children; unpublish replaced v1 nodes)
      for (const node of SEED_ORG_NODES) {
        await tx
          .insert(orgNodes)
          .values({
            ...node,
            publicationStatus: "published",
            isPlaceholder: false,
          })
          .onConflictDoUpdate({
            target: orgNodes.id,
            set: {
              parentId: node.parentId,
              titleAr: node.titleAr,
              titleEn: node.titleEn,
              departmentAr: node.departmentAr,
              departmentEn: node.departmentEn,
              sortOrder: node.sortOrder,
              publicationStatus: "published",
              isPlaceholder: false,
              updatedAt: new Date(),
            },
          });
      }
      await tx
        .update(orgNodes)
        .set({ publicationStatus: "draft", updatedAt: new Date() })
        .where(
          and(
            eq(orgNodes.publicationStatus, "published"),
            notInArray(
              orgNodes.id,
              SEED_ORG_NODES.map((n) => n.id),
            ),
          ),
        );

      // 6. Services (exact 6 v2 service lines; unpublish replaced v1 services)
      const serviceIdBySlug = new Map<string, string>();
      for (const svc of SEED_SERVICES) {
        const [row] = await tx
          .insert(services)
          .values(svc)
          .onConflictDoUpdate({
            target: services.slug,
            set: {
              pillarCode: svc.pillarCode,
              titleAr: svc.titleAr,
              titleEn: svc.titleEn,
              summaryAr: svc.summaryAr,
              summaryEn: svc.summaryEn,
              descriptionAr: svc.descriptionAr,
              descriptionEn: svc.descriptionEn,
              capabilitiesAr: svc.capabilitiesAr,
              capabilitiesEn: svc.capabilitiesEn,
              iconKey: svc.iconKey,
              sortOrder: svc.sortOrder,
              isFeatured: svc.isFeatured,
              publicationStatus: svc.publicationStatus,
              isPlaceholder: svc.isPlaceholder,
              updatedAt: new Date(),
            },
          })
          .returning({ id: services.id, slug: services.slug });
        if (row) {
          serviceIdBySlug.set(row.slug, row.id);
        }
      }
      await tx
        .update(services)
        .set({ publicationStatus: "draft", isFeatured: false, updatedAt: new Date() })
        .where(
          and(
            eq(services.publicationStatus, "published"),
            notInArray(
              services.slug,
              SEED_SERVICES.map((s) => s.slug),
            ),
          ),
        );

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
          .onConflictDoUpdate({
            target: clientEntities.slug,
            set: {
              nameAr: entity.nameAr,
              nameEn: entity.nameEn,
              sector: entity.sector,
              governorateAr: entity.governorateAr,
              governorateEn: entity.governorateEn,
              sortOrder: entity.sortOrder,
              publicationStatus: "published",
              isPlaceholder: false,
              updatedAt: new Date(),
            },
          })
          .returning({ id: clientEntities.id, slug: clientEntities.slug });
        if (row) {
          clientIdBySlug.set(row.slug, row.id);
        }
      }
      await tx
        .update(clientEntities)
        .set({ publicationStatus: "draft", updatedAt: new Date() })
        .where(
          and(
            eq(clientEntities.publicationStatus, "published"),
            notInArray(
              clientEntities.slug,
              SEED_CLIENT_ENTITIES.map((c) => c.slug),
            ),
          ),
        );

      // 8. Projects (30 scan-backed published + 2 Seeb/Sadah draft + 6 p.33 table-only draft)
      const projectIdBySlug = new Map<string, string>();
      for (const proj of SEED_PROJECTS) {
        const serviceId = serviceIdBySlug.get(proj.serviceSlug) ?? null;
        const clientEntityId = clientIdBySlug.get(proj.clientSlug) ?? null;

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
          .onConflictDoUpdate({
            target: projects.slug,
            set: {
              referenceCode: proj.referenceCode,
              titleAr: proj.titleAr,
              titleEn: proj.titleEn,
              summaryAr: proj.summaryAr,
              summaryEn: proj.summaryEn,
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
              updatedAt: new Date(),
            },
          })
          .returning({ id: projects.id, slug: projects.slug });

        if (row) {
          projectIdBySlug.set(row.slug, row.id);
        }
      }
      await tx
        .update(projects)
        .set({ publicationStatus: "draft", isFeatured: false, updatedAt: new Date() })
        .where(
          and(
            eq(projects.publicationStatus, "published"),
            notInArray(
              projects.slug,
              SEED_PROJECTS.map((p) => p.slug),
            ),
          ),
        );

      // 9. Equipment Fleet (kept draft & hidden per decision #8; unpublish any existing published rows)
      for (const item of SEED_EQUIPMENT_FLEET) {
        await tx
          .insert(equipmentFleet)
          .values(item)
          .onConflictDoUpdate({
            target: equipmentFleet.id,
            set: {
              nameAr: item.nameAr,
              nameEn: item.nameEn,
              categoryAr: item.categoryAr,
              categoryEn: item.categoryEn,
              capacitySpecAr: item.capacitySpecAr,
              capacitySpecEn: item.capacitySpecEn,
              modelYear: item.modelYear,
              ownership: item.ownership,
              quantity: item.quantity,
              sortOrder: item.sortOrder,
              publicationStatus: item.publicationStatus,
              isPlaceholder: item.isPlaceholder,
              updatedAt: new Date(),
            },
          });
      }
      await tx
        .update(equipmentFleet)
        .set({ publicationStatus: "draft", updatedAt: new Date() })
        .where(eq(equipmentFleet.publicationStatus, "published"));

      // 10. Official Classifications (text-only, mediaId = null; unpublish replaced placeholder awards)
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
          .onConflictDoUpdate({
            target: awards.slug,
            set: {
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
              updatedAt: new Date(),
            },
          });
      }
      await tx
        .update(awards)
        .set({ publicationStatus: "draft", updatedAt: new Date() })
        .where(
          and(
            eq(awards.publicationStatus, "published"),
            notInArray(
              awards.slug,
              SEED_AWARDS.map((a) => a.slug),
            ),
          ),
        );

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
          .onConflictDoUpdate({
            target: galleryItems.id,
            set: {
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
              updatedAt: new Date(),
            },
          });
      }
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
    .then(() => {
      console.log("Seed completed idempotently.");
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
