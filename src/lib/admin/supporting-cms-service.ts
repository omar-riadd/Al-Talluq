import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  contentBlocks,
  equipmentFleet,
  newsPosts,
  orgNodes,
  timelineMilestones,
} from "@/db/schema/cms";
import { auditLogs } from "@/db/schema/ops";
import { CmsNotFoundError } from "@/lib/admin/cms-service";
import { assertPublicMediaIds } from "@/lib/admin/media-service";
import { requireAuth } from "@/lib/auth-guard";
import { PUBLIC_CACHE_TAGS, revalidatePublicTags, type PublicCacheTag } from "@/lib/queries/public";
import {
  contentBlockInputSchema,
  equipmentFleetInputSchema,
  newsPostInputSchema,
  orgNodeInputSchema,
  timelineMilestoneInputSchema,
  type ContentBlockInput,
  type EquipmentFleetInput,
  type NewsPostInput,
  type OrgNodeInput,
  type TimelineMilestoneInput,
} from "@/lib/validation/admin-cms";

export class CmsValidationError extends Error {
  readonly status = 400 as const;
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "CmsValidationError";
    this.code = code;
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
// 1. CONTENT BLOCKS CRUD
// =====================================================================
export async function listAdminContentBlocks(options?: { headers?: Headers }) {
  await requireAuth({ roles: ["admin", "editor"], require2FA: true, headers: options?.headers });
  return db
    .select()
    .from(contentBlocks)
    .orderBy(
      asc(contentBlocks.groupName),
      asc(contentBlocks.sortOrder),
      asc(contentBlocks.sectionKey),
    );
}

export async function createAdminContentBlock(
  input: ContentBlockInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = contentBlockInputSchema.parse(input);
  await assertPublicMediaIds([parsed.mediaId]);

  const [created] = await db
    .insert(contentBlocks)
    .values({
      ...parsed,
      updatedAt: new Date(),
    })
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: parsed.publicationStatus === "published" ? "publish" : "create",
    entityType: "content_blocks",
    entityId: created!.id,
    summary: `Created content block ${created!.sectionKey} (${created!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.contentBlocks);
  return created!;
}

export async function updateAdminContentBlock(
  id: string,
  input: ContentBlockInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const parsed = contentBlockInputSchema.parse(input);
  await assertPublicMediaIds([parsed.mediaId]);

  const [existing] = await db
    .select()
    .from(contentBlocks)
    .where(eq(contentBlocks.id, validId))
    .limit(1);
  if (!existing) throw new CmsNotFoundError("Content block not found.");

  const [updated] = await db
    .update(contentBlocks)
    .set({
      ...parsed,
      updatedAt: new Date(),
    })
    .where(eq(contentBlocks.id, validId))
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action:
      existing.publicationStatus !== "published" && parsed.publicationStatus === "published"
        ? "publish"
        : "update",
    entityType: "content_blocks",
    entityId: updated!.id,
    summary: `Updated content block ${updated!.sectionKey} (${updated!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.contentBlocks);
  return updated!;
}

export async function deleteAdminContentBlock(id: string, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const [deleted] = await db.delete(contentBlocks).where(eq(contentBlocks.id, validId)).returning();
  if (!deleted) throw new CmsNotFoundError("Content block not found.");

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "delete",
    entityType: "content_blocks",
    entityId: deleted.id,
    summary: `Deleted content block ${deleted.sectionKey}.`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.contentBlocks);
  return { deletedId: deleted.id };
}

// =====================================================================
// 2. TIMELINE MILESTONES CRUD
// =====================================================================
export async function listAdminTimelineMilestones(options?: { headers?: Headers }) {
  await requireAuth({ roles: ["admin", "editor"], require2FA: true, headers: options?.headers });
  return db
    .select()
    .from(timelineMilestones)
    .orderBy(asc(timelineMilestones.sortOrder), asc(timelineMilestones.year));
}

export async function createAdminTimelineMilestone(
  input: TimelineMilestoneInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = timelineMilestoneInputSchema.parse(input);

  const [created] = await db
    .insert(timelineMilestones)
    .values({
      ...parsed,
      updatedAt: new Date(),
    })
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: parsed.publicationStatus === "published" ? "publish" : "create",
    entityType: "timeline_milestones",
    entityId: created!.id,
    summary: `Created timeline milestone ${created!.year} (${created!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.timeline);
  return created!;
}

export async function updateAdminTimelineMilestone(
  id: string,
  input: TimelineMilestoneInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const parsed = timelineMilestoneInputSchema.parse(input);

  const [existing] = await db
    .select()
    .from(timelineMilestones)
    .where(eq(timelineMilestones.id, validId))
    .limit(1);
  if (!existing) throw new CmsNotFoundError("Timeline milestone not found.");

  const [updated] = await db
    .update(timelineMilestones)
    .set({
      ...parsed,
      updatedAt: new Date(),
    })
    .where(eq(timelineMilestones.id, validId))
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action:
      existing.publicationStatus !== "published" && parsed.publicationStatus === "published"
        ? "publish"
        : "update",
    entityType: "timeline_milestones",
    entityId: updated!.id,
    summary: `Updated timeline milestone ${updated!.year} (${updated!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.timeline);
  return updated!;
}

export async function deleteAdminTimelineMilestone(id: string, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const [deleted] = await db
    .delete(timelineMilestones)
    .where(eq(timelineMilestones.id, validId))
    .returning();
  if (!deleted) throw new CmsNotFoundError("Timeline milestone not found.");

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "delete",
    entityType: "timeline_milestones",
    entityId: deleted.id,
    summary: `Deleted timeline milestone ${deleted.year}.`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.timeline);
  return { deletedId: deleted.id };
}

// =====================================================================
// 3. ORG CHART NODES CRUD (with cycle & self-parent guard)
// =====================================================================
async function assertValidOrgParent(nodeId: string | null, parentId: string | null): Promise<void> {
  if (!parentId) return;
  if (nodeId && parentId === nodeId) {
    throw new CmsValidationError("ORG_CYCLE", "An org node cannot be its own parent.");
  }

  const allNodes = await db.select({ id: orgNodes.id, parentId: orgNodes.parentId }).from(orgNodes);
  const parentMap = new Map(allNodes.map((n) => [n.id, n.parentId]));

  if (!parentMap.has(parentId)) {
    throw new CmsValidationError("INVALID_PARENT", "Selected parent org node does not exist.");
  }

  if (nodeId) {
    let cursor: string | null = parentId;
    const visited = new Set<string>([nodeId]);
    while (cursor) {
      if (visited.has(cursor)) {
        throw new CmsValidationError(
          "ORG_CYCLE",
          "Cannot set parent to a descendant node (would create a cycle).",
        );
      }
      visited.add(cursor);
      cursor = parentMap.get(cursor) ?? null;
    }
  }
}

export async function listAdminOrgNodes(options?: { headers?: Headers }) {
  await requireAuth({ roles: ["admin", "editor"], require2FA: true, headers: options?.headers });
  return db.select().from(orgNodes).orderBy(asc(orgNodes.sortOrder), asc(orgNodes.createdAt));
}

export async function createAdminOrgNode(input: OrgNodeInput, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = orgNodeInputSchema.parse(input);
  await assertValidOrgParent(null, parsed.parentId);

  const [created] = await db
    .insert(orgNodes)
    .values({
      ...parsed,
      updatedAt: new Date(),
    })
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: parsed.publicationStatus === "published" ? "publish" : "create",
    entityType: "org_nodes",
    entityId: created!.id,
    summary: `Created org node ${created!.titleEn || created!.titleAr} (${created!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.orgNodes);
  return created!;
}

export async function updateAdminOrgNode(
  id: string,
  input: OrgNodeInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const parsed = orgNodeInputSchema.parse(input);

  const [existing] = await db.select().from(orgNodes).where(eq(orgNodes.id, validId)).limit(1);
  if (!existing) throw new CmsNotFoundError("Org node not found.");

  await assertValidOrgParent(validId, parsed.parentId);

  const [updated] = await db
    .update(orgNodes)
    .set({
      ...parsed,
      updatedAt: new Date(),
    })
    .where(eq(orgNodes.id, validId))
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action:
      existing.publicationStatus !== "published" && parsed.publicationStatus === "published"
        ? "publish"
        : "update",
    entityType: "org_nodes",
    entityId: updated!.id,
    summary: `Updated org node ${updated!.titleEn || updated!.titleAr} (${updated!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.orgNodes);
  return updated!;
}

export async function deleteAdminOrgNode(id: string, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const [deleted] = await db.delete(orgNodes).where(eq(orgNodes.id, validId)).returning();
  if (!deleted) throw new CmsNotFoundError("Org node not found.");

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "delete",
    entityType: "org_nodes",
    entityId: deleted.id,
    summary: `Deleted org node ${deleted.titleEn || deleted.titleAr}.`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.orgNodes);
  return { deletedId: deleted.id };
}

// =====================================================================
// 4. EQUIPMENT FLEET CRUD
// =====================================================================
export async function listAdminFleet(options?: { headers?: Headers }) {
  await requireAuth({ roles: ["admin", "editor"], require2FA: true, headers: options?.headers });
  return db
    .select()
    .from(equipmentFleet)
    .orderBy(asc(equipmentFleet.sortOrder), asc(equipmentFleet.nameEn));
}

export async function createAdminFleetItem(
  input: EquipmentFleetInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = equipmentFleetInputSchema.parse(input);

  const [created] = await db
    .insert(equipmentFleet)
    .values({
      ...parsed,
      updatedAt: new Date(),
    })
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: parsed.publicationStatus === "published" ? "publish" : "create",
    entityType: "equipment_fleet",
    entityId: created!.id,
    summary: `Created fleet item ${created!.nameEn || created!.nameAr} (${created!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.fleet, PUBLIC_CACHE_TAGS.kpis);
  return created!;
}

export async function updateAdminFleetItem(
  id: string,
  input: EquipmentFleetInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const parsed = equipmentFleetInputSchema.parse(input);

  const [existing] = await db
    .select()
    .from(equipmentFleet)
    .where(eq(equipmentFleet.id, validId))
    .limit(1);
  if (!existing) throw new CmsNotFoundError("Fleet item not found.");

  const [updated] = await db
    .update(equipmentFleet)
    .set({
      ...parsed,
      updatedAt: new Date(),
    })
    .where(eq(equipmentFleet.id, validId))
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action:
      existing.publicationStatus !== "published" && parsed.publicationStatus === "published"
        ? "publish"
        : "update",
    entityType: "equipment_fleet",
    entityId: updated!.id,
    summary: `Updated fleet item ${updated!.nameEn || updated!.nameAr} (${updated!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.fleet, PUBLIC_CACHE_TAGS.kpis);
  return updated!;
}

export async function deleteAdminFleetItem(id: string, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const [deleted] = await db
    .delete(equipmentFleet)
    .where(eq(equipmentFleet.id, validId))
    .returning();
  if (!deleted) throw new CmsNotFoundError("Fleet item not found.");

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "delete",
    entityType: "equipment_fleet",
    entityId: deleted.id,
    summary: `Deleted fleet item ${deleted.nameEn || deleted.nameAr}.`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.fleet, PUBLIC_CACHE_TAGS.kpis);
  return { deletedId: deleted.id };
}

// =====================================================================
// 5. NEWS POSTS CRUD
// =====================================================================
export async function listAdminNewsPosts(options?: { headers?: Headers }) {
  await requireAuth({ roles: ["admin", "editor"], require2FA: true, headers: options?.headers });
  return db
    .select()
    .from(newsPosts)
    .orderBy(desc(newsPosts.publishedAt), desc(newsPosts.createdAt));
}

export async function createAdminNewsPost(input: NewsPostInput, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = newsPostInputSchema.parse(input);
  await assertPublicMediaIds([parsed.coverMediaId]);

  const resolvedPublishedAt =
    parsed.publishedAt ?? (parsed.publicationStatus === "published" ? new Date() : null);

  const [created] = await db
    .insert(newsPosts)
    .values({
      ...parsed,
      publishedAt: resolvedPublishedAt,
      updatedAt: new Date(),
    })
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: parsed.publicationStatus === "published" ? "publish" : "create",
    entityType: "news_posts",
    entityId: created!.id,
    summary: `Created news post ${created!.slug} (${created!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.news);
  return created!;
}

export async function updateAdminNewsPost(
  id: string,
  input: NewsPostInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const parsed = newsPostInputSchema.parse(input);
  await assertPublicMediaIds([parsed.coverMediaId]);

  const [existing] = await db.select().from(newsPosts).where(eq(newsPosts.id, validId)).limit(1);
  if (!existing) throw new CmsNotFoundError("News post not found.");

  const resolvedPublishedAt =
    parsed.publishedAt ??
    (parsed.publicationStatus === "published" ? (existing.publishedAt ?? new Date()) : null);

  const [updated] = await db
    .update(newsPosts)
    .set({
      ...parsed,
      publishedAt: resolvedPublishedAt,
      updatedAt: new Date(),
    })
    .where(eq(newsPosts.id, validId))
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action:
      existing.publicationStatus !== "published" && parsed.publicationStatus === "published"
        ? "publish"
        : "update",
    entityType: "news_posts",
    entityId: updated!.id,
    summary: `Updated news post ${updated!.slug} (${updated!.publicationStatus}).`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.news);
  return updated!;
}

export async function deleteAdminNewsPost(id: string, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const [deleted] = await db.delete(newsPosts).where(eq(newsPosts.id, validId)).returning();
  if (!deleted) throw new CmsNotFoundError("News post not found.");

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "delete",
    entityType: "news_posts",
    entityId: deleted.id,
    summary: `Deleted news post ${deleted.slug}.`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.news);
  return { deletedId: deleted.id };
}
