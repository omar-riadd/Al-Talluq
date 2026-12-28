import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  awards,
  clientEntities,
  galleryItems,
  projectMedia,
  projects,
  services,
} from "@/db/schema/cms";
import { auditLogs } from "@/db/schema/ops";
import { assertPublicMediaIds } from "@/lib/admin/media-service";
import { AuthError, requireAuth } from "@/lib/auth-guard";
import { PUBLIC_CACHE_TAGS, revalidatePublicTags, type PublicCacheTag } from "@/lib/queries/public";
import {
  awardInputSchema,
  clientEntityInputSchema,
  galleryItemInputSchema,
  projectInputSchema,
  serviceInputSchema,
  type AwardInput,
  type ClientEntityInput,
  type GalleryItemInput,
  type ProjectInput,
  type ServiceInput,
} from "@/lib/validation/admin-cms";

export class CmsNotFoundError extends Error {
  readonly status = 404 as const;
  readonly code = "CMS_NOT_FOUND" as const;

  constructor(message = "Record not found.") {
    super(message);
    this.name = "CmsNotFoundError";
  }
}

const uuidSchema = z.string().uuid();

function safeRevalidateTags(...tags: PublicCacheTag[]): void {
  try {
    revalidatePublicTags(...tags);
  } catch {
    // Outside Next.js request lifecycle (e.g. Vitest direct server calls), skip Next cache invalidation
  }
}

// =====================================================================
// 1. SERVICES CRUD
// =====================================================================
export async function listAdminServices(options?: { headers?: Headers }) {
  await requireAuth({ roles: ["admin", "editor"], require2FA: true, headers: options?.headers });
  return db.select().from(services).orderBy(asc(services.sortOrder), asc(services.createdAt));
}

export async function createAdminService(input: ServiceInput, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = serviceInputSchema.parse(input);
  await assertPublicMediaIds([parsed.coverMediaId]);

  const [created] = await db
    .insert(services)
    .values({
      ...parsed,
      updatedAt: new Date(),
    })
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: parsed.publicationStatus === "published" ? "publish" : "create",
    entityType: "services",
    entityId: created!.id,
    summary: `Created service ${created!.slug} (${created!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.services);
  return created!;
}

export async function updateAdminService(
  id: string,
  input: ServiceInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const parsed = serviceInputSchema.parse(input);
  await assertPublicMediaIds([parsed.coverMediaId]);

  const [existing] = await db.select().from(services).where(eq(services.id, validId)).limit(1);
  if (!existing) throw new CmsNotFoundError("Service not found.");

  const [updated] = await db
    .update(services)
    .set({
      ...parsed,
      updatedAt: new Date(),
    })
    .where(eq(services.id, validId))
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action:
      existing.publicationStatus !== "published" && parsed.publicationStatus === "published"
        ? "publish"
        : "update",
    entityType: "services",
    entityId: updated!.id,
    summary: `Updated service ${updated!.slug} (${updated!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.services, PUBLIC_CACHE_TAGS.projects);
  return updated!;
}

export async function deleteAdminService(id: string, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const [deleted] = await db.delete(services).where(eq(services.id, validId)).returning();
  if (!deleted) throw new CmsNotFoundError("Service not found.");

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "delete",
    entityType: "services",
    entityId: deleted.id,
    summary: `Deleted service ${deleted.slug}.`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.services, PUBLIC_CACHE_TAGS.projects);
  return { deletedId: deleted.id };
}

// =====================================================================
// 2. PROJECTS CRUD (+ project_media gallery sync & admin-only showValuePublicly)
// =====================================================================
export async function listAdminProjects(options?: { headers?: Headers }) {
  await requireAuth({ roles: ["admin", "editor"], require2FA: true, headers: options?.headers });
  const [projectRows, mediaRows] = await Promise.all([
    db.select().from(projects).orderBy(asc(projects.sortOrder), asc(projects.createdAt)),
    db.select().from(projectMedia).orderBy(asc(projectMedia.sortOrder)),
  ]);

  const mediaByProject = new Map<string, typeof mediaRows>();
  for (const m of mediaRows) {
    const arr = mediaByProject.get(m.projectId) ?? [];
    arr.push(m);
    mediaByProject.set(m.projectId, arr);
  }

  return projectRows.map((p) => ({
    ...p,
    mediaItems: mediaByProject.get(p.id) ?? [],
  }));
}

export async function createAdminProject(input: ProjectInput, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = projectInputSchema.parse(input);

  // Security rule: ONLY admin can turn on showValuePublicly
  if (parsed.showValuePublicly && actor.role !== "admin") {
    throw new AuthError(
      403,
      "FORBIDDEN_ROLE",
      "Only administrators can enable public contract value visibility.",
    );
  }

  const mediaItems = parsed.mediaItems ?? [];
  await assertPublicMediaIds(mediaItems.map((m) => m.mediaId));

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(projects)
      .values({
        slug: parsed.slug,
        referenceCode: parsed.referenceCode,
        titleAr: parsed.titleAr,
        titleEn: parsed.titleEn,
        summaryAr: parsed.summaryAr,
        summaryEn: parsed.summaryEn,
        descriptionAr: parsed.descriptionAr,
        descriptionEn: parsed.descriptionEn,
        serviceId: parsed.serviceId,
        clientEntityId: parsed.clientEntityId,
        governorateAr: parsed.governorateAr,
        governorateEn: parsed.governorateEn,
        wilayatAr: parsed.wilayatAr,
        wilayatEn: parsed.wilayatEn,
        status: parsed.status,
        progressPct: parsed.progressPct,
        contractValueOmr: parsed.contractValueOmr,
        showValuePublicly: parsed.showValuePublicly,
        startDate: parsed.startDate,
        completionDate: parsed.completionDate,
        year: parsed.year ?? null,
        isFeatured: parsed.isFeatured,
        publicationStatus: parsed.publicationStatus,
        isPlaceholder: parsed.isPlaceholder,
        sortOrder: parsed.sortOrder,
        updatedAt: new Date(),
      })
      .returning();

    if (mediaItems.length > 0) {
      await tx.insert(projectMedia).values(
        mediaItems.map((item, idx) => ({
          projectId: row!.id,
          mediaId: item.mediaId,
          captionAr: item.captionAr,
          captionEn: item.captionEn,
          isCover: item.isCover,
          sortOrder: item.sortOrder ?? idx,
        })),
      );
    }

    return row!;
  });

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: parsed.publicationStatus === "published" ? "publish" : "create",
    entityType: "projects",
    entityId: created.id,
    summary: `Created project ${created.slug} (${created.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.projects, PUBLIC_CACHE_TAGS.kpis, PUBLIC_CACHE_TAGS.gallery);
  return created;
}

export async function updateAdminProject(
  id: string,
  input: ProjectInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const parsed = projectInputSchema.parse(input);

  const [existing] = await db.select().from(projects).where(eq(projects.id, validId)).limit(1);
  if (!existing) throw new CmsNotFoundError("Project not found.");

  // Security rule: ONLY admin can turn on showValuePublicly
  if (parsed.showValuePublicly && !existing.showValuePublicly && actor.role !== "admin") {
    throw new AuthError(
      403,
      "FORBIDDEN_ROLE",
      "Only administrators can enable public contract value visibility.",
    );
  }

  if (parsed.mediaItems) {
    await assertPublicMediaIds(parsed.mediaItems.map((m) => m.mediaId));
  }

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(projects)
      .set({
        slug: parsed.slug,
        referenceCode: parsed.referenceCode,
        titleAr: parsed.titleAr,
        titleEn: parsed.titleEn,
        summaryAr: parsed.summaryAr,
        summaryEn: parsed.summaryEn,
        descriptionAr: parsed.descriptionAr,
        descriptionEn: parsed.descriptionEn,
        serviceId: parsed.serviceId,
        clientEntityId: parsed.clientEntityId,
        governorateAr: parsed.governorateAr,
        governorateEn: parsed.governorateEn,
        wilayatAr: parsed.wilayatAr,
        wilayatEn: parsed.wilayatEn,
        status: parsed.status,
        progressPct: parsed.progressPct,
        contractValueOmr: parsed.contractValueOmr,
        showValuePublicly: parsed.showValuePublicly,
        startDate: parsed.startDate,
        completionDate: parsed.completionDate,
        year: parsed.year ?? null,
        isFeatured: parsed.isFeatured,
        publicationStatus: parsed.publicationStatus,
        isPlaceholder: parsed.isPlaceholder,
        sortOrder: parsed.sortOrder,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, validId))
      .returning();

    if (parsed.mediaItems !== undefined) {
      await tx.delete(projectMedia).where(eq(projectMedia.projectId, validId));
      if (parsed.mediaItems.length > 0) {
        await tx.insert(projectMedia).values(
          parsed.mediaItems.map((item, idx) => ({
            projectId: validId,
            mediaId: item.mediaId,
            captionAr: item.captionAr,
            captionEn: item.captionEn,
            isCover: item.isCover,
            sortOrder: item.sortOrder ?? idx,
          })),
        );
      }
    }

    return row!;
  });

  await db.insert(auditLogs).values({
    userId: actor.id,
    action:
      existing.publicationStatus !== "published" && parsed.publicationStatus === "published"
        ? "publish"
        : "update",
    entityType: "projects",
    entityId: updated.id,
    summary: `Updated project ${updated.slug} (${updated.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.projects, PUBLIC_CACHE_TAGS.kpis, PUBLIC_CACHE_TAGS.gallery);
  return updated;
}

export async function deleteAdminProject(id: string, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const [deleted] = await db.delete(projects).where(eq(projects.id, validId)).returning();
  if (!deleted) throw new CmsNotFoundError("Project not found.");

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "delete",
    entityType: "projects",
    entityId: deleted.id,
    summary: `Deleted project ${deleted.slug}.`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.projects, PUBLIC_CACHE_TAGS.kpis, PUBLIC_CACHE_TAGS.gallery);
  return { deletedId: deleted.id };
}

// =====================================================================
// 3. AWARDS & CREDENTIALS CRUD
// =====================================================================
export async function listAdminAwards(options?: { headers?: Headers }) {
  await requireAuth({ roles: ["admin", "editor"], require2FA: true, headers: options?.headers });
  return db.select().from(awards).orderBy(asc(awards.sortOrder), asc(awards.createdAt));
}

export async function createAdminAward(input: AwardInput, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = awardInputSchema.parse(input);
  await assertPublicMediaIds([parsed.mediaId]);

  const [created] = await db
    .insert(awards)
    .values({
      ...parsed,
      awardYear: parsed.awardYear ?? null,
      updatedAt: new Date(),
    })
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: parsed.publicationStatus === "published" ? "publish" : "create",
    entityType: "awards",
    entityId: created!.id,
    summary: `Created award/credential ${created!.slug} (${created!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.awards);
  return created!;
}

export async function updateAdminAward(
  id: string,
  input: AwardInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const parsed = awardInputSchema.parse(input);
  await assertPublicMediaIds([parsed.mediaId]);

  const [existing] = await db.select().from(awards).where(eq(awards.id, validId)).limit(1);
  if (!existing) throw new CmsNotFoundError("Award not found.");

  const [updated] = await db
    .update(awards)
    .set({
      ...parsed,
      awardYear: parsed.awardYear ?? null,
      updatedAt: new Date(),
    })
    .where(eq(awards.id, validId))
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action:
      existing.publicationStatus !== "published" && parsed.publicationStatus === "published"
        ? "publish"
        : "update",
    entityType: "awards",
    entityId: updated!.id,
    summary: `Updated award/credential ${updated!.slug} (${updated!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.awards);
  return updated!;
}

export async function deleteAdminAward(id: string, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const [deleted] = await db.delete(awards).where(eq(awards.id, validId)).returning();
  if (!deleted) throw new CmsNotFoundError("Award not found.");

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "delete",
    entityType: "awards",
    entityId: deleted.id,
    summary: `Deleted award/credential ${deleted.slug}.`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.awards);
  return { deletedId: deleted.id };
}

// =====================================================================
// 4. CLIENT ENTITIES CRUD
// =====================================================================
export async function listAdminClients(options?: { headers?: Headers }) {
  await requireAuth({ roles: ["admin", "editor"], require2FA: true, headers: options?.headers });
  return db
    .select()
    .from(clientEntities)
    .orderBy(asc(clientEntities.sortOrder), asc(clientEntities.createdAt));
}

export async function createAdminClient(input: ClientEntityInput, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = clientEntityInputSchema.parse(input);
  await assertPublicMediaIds([parsed.logoMediaId]);

  const [created] = await db
    .insert(clientEntities)
    .values({
      ...parsed,
      updatedAt: new Date(),
    })
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: parsed.publicationStatus === "published" ? "publish" : "create",
    entityType: "client_entities",
    entityId: created!.id,
    summary: `Created client entity ${created!.slug} (${created!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.clients, PUBLIC_CACHE_TAGS.kpis);
  return created!;
}

export async function updateAdminClient(
  id: string,
  input: ClientEntityInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const parsed = clientEntityInputSchema.parse(input);
  await assertPublicMediaIds([parsed.logoMediaId]);

  const [existing] = await db
    .select()
    .from(clientEntities)
    .where(eq(clientEntities.id, validId))
    .limit(1);
  if (!existing) throw new CmsNotFoundError("Client entity not found.");

  const [updated] = await db
    .update(clientEntities)
    .set({
      ...parsed,
      updatedAt: new Date(),
    })
    .where(eq(clientEntities.id, validId))
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action:
      existing.publicationStatus !== "published" && parsed.publicationStatus === "published"
        ? "publish"
        : "update",
    entityType: "client_entities",
    entityId: updated!.id,
    summary: `Updated client entity ${updated!.slug} (${updated!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.clients, PUBLIC_CACHE_TAGS.projects, PUBLIC_CACHE_TAGS.kpis);
  return updated!;
}

export async function deleteAdminClient(id: string, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const [deleted] = await db
    .delete(clientEntities)
    .where(eq(clientEntities.id, validId))
    .returning();
  if (!deleted) throw new CmsNotFoundError("Client entity not found.");

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "delete",
    entityType: "client_entities",
    entityId: deleted.id,
    summary: `Deleted client entity ${deleted.slug}.`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.clients, PUBLIC_CACHE_TAGS.projects, PUBLIC_CACHE_TAGS.kpis);
  return { deletedId: deleted.id };
}

// =====================================================================
// 5. GALLERY ITEMS CRUD
// =====================================================================
export async function listAdminGalleryItems(options?: { headers?: Headers }) {
  await requireAuth({ roles: ["admin", "editor"], require2FA: true, headers: options?.headers });
  return db
    .select()
    .from(galleryItems)
    .orderBy(asc(galleryItems.sortOrder), asc(galleryItems.createdAt));
}

export async function createAdminGalleryItem(
  input: GalleryItemInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = galleryItemInputSchema.parse(input);
  await assertPublicMediaIds([parsed.mediaId]);

  const [created] = await db
    .insert(galleryItems)
    .values({
      ...parsed,
      updatedAt: new Date(),
    })
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: parsed.publicationStatus === "published" ? "publish" : "create",
    entityType: "gallery_items",
    entityId: created!.id,
    summary: `Created gallery item (${created!.category}, ${created!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.gallery);
  return created!;
}

export async function updateAdminGalleryItem(
  id: string,
  input: GalleryItemInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const parsed = galleryItemInputSchema.parse(input);
  await assertPublicMediaIds([parsed.mediaId]);

  const [existing] = await db
    .select()
    .from(galleryItems)
    .where(eq(galleryItems.id, validId))
    .limit(1);
  if (!existing) throw new CmsNotFoundError("Gallery item not found.");

  const [updated] = await db
    .update(galleryItems)
    .set({
      ...parsed,
      updatedAt: new Date(),
    })
    .where(eq(galleryItems.id, validId))
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action:
      existing.publicationStatus !== "published" && parsed.publicationStatus === "published"
        ? "publish"
        : "update",
    entityType: "gallery_items",
    entityId: updated!.id,
    summary: `Updated gallery item (${updated!.category}, ${updated!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.gallery);
  return updated!;
}

export async function deleteAdminGalleryItem(id: string, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const [deleted] = await db.delete(galleryItems).where(eq(galleryItems.id, validId)).returning();
  if (!deleted) throw new CmsNotFoundError("Gallery item not found.");

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "delete",
    entityType: "gallery_items",
    entityId: deleted.id,
    summary: `Deleted gallery item (${deleted.category}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.gallery);
  return { deletedId: deleted.id };
}
