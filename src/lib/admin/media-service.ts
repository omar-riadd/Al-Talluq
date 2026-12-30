import { and, desc, eq, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  awards,
  clientEntities,
  contentBlocks,
  galleryItems,
  newsPosts,
  projectMedia,
  projects,
  services,
} from "@/db/schema/cms";
import { mediaAssets, siteSettings } from "@/db/schema/media";
import { auditLogs, inquiries } from "@/db/schema/ops";
import { requireAuth } from "@/lib/auth-guard";
import {
  buildStorageKey,
  deleteStorageObject,
  getStorageObjectBuffer,
  putStorageObject,
} from "@/lib/storage/r2";

export class MediaNotFoundError extends Error {
  readonly status = 404 as const;
  readonly code = "MEDIA_NOT_FOUND" as const;

  constructor(message = "Media asset not found.") {
    super(message);
    this.name = "MediaNotFoundError";
  }
}

export class MediaInUseError extends Error {
  readonly status = 409 as const;
  readonly code = "MEDIA_IN_USE" as const;
  readonly references: string[];

  constructor(references: string[]) {
    super(`Cannot delete media asset while still referenced by: ${references.join(", ")}.`);
    this.name = "MediaInUseError";
    this.references = references;
  }
}

export class MediaVisibilityConflictError extends Error {
  readonly status = 409 as const;
  readonly code = "MEDIA_USED_BY_PUBLIC_RECORD" as const;
  readonly references: string[];

  constructor(references: string[]) {
    super(
      `Cannot change media asset to private while referenced by public records: ${references.join(", ")}.`,
    );
    this.name = "MediaVisibilityConflictError";
    this.references = references;
  }
}

export class MediaStateError extends Error {
  readonly status = 400 as const;
  readonly code = "MEDIA_INVALID_STATE" as const;

  constructor(message: string) {
    super(message);
    this.name = "MediaStateError";
  }
}

const uuidSchema = z.string().uuid();
const altUpdateSchema = z.object({
  id: z.string().uuid(),
  altAr: z.string().trim().max(300),
  altEn: z.string().trim().max(300),
});

export interface AdminMediaAssetDTO {
  id: string;
  storageKey: string;
  bucketVisibility: "public" | "private";
  publicUrl: string | null;
  mimeType: string;
  width: number | null;
  height: number | null;
  sizeBytes: number;
  altAr: string;
  altEn: string;
  sourceOrigin: string;
  createdAt: Date;
}

export async function listMediaAssets(options?: {
  headers?: Headers;
}): Promise<AdminMediaAssetDTO[]> {
  await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });

  const rows = await db
    .select({
      id: mediaAssets.id,
      storageKey: mediaAssets.storageKey,
      bucketVisibility: mediaAssets.bucketVisibility,
      publicUrl: mediaAssets.publicUrl,
      mimeType: mediaAssets.mimeType,
      width: mediaAssets.width,
      height: mediaAssets.height,
      sizeBytes: mediaAssets.sizeBytes,
      altAr: mediaAssets.altAr,
      altEn: mediaAssets.altEn,
      sourceOrigin: mediaAssets.sourceOrigin,
      createdAt: mediaAssets.createdAt,
    })
    .from(mediaAssets)
    .orderBy(desc(mediaAssets.createdAt));

  return rows.map((r) => ({
    ...r,
    bucketVisibility: r.bucketVisibility === "private" ? "private" : "public",
  }));
}

/**
 * Checks every table with a foreign key to `media_assets.id`.
 * Returns the list of table names currently referencing the given asset.
 */
export async function findMediaAssetReferences(mediaId: string): Promise<string[]> {
  const validId = uuidSchema.parse(mediaId);

  const [
    settingsRef,
    contentRef,
    serviceRef,
    clientRef,
    projectMediaRef,
    awardRef,
    galleryRef,
    newsRef,
    inquiryRef,
  ] = await Promise.all([
    db
      .select({ id: siteSettings.id })
      .from(siteSettings)
      .where(
        or(
          eq(siteSettings.logoMediaId, validId),
          eq(siteSettings.ogImageMediaId, validId),
          eq(siteSettings.profilePdfMediaId, validId),
        ),
      )
      .limit(1),
    db
      .select({ id: contentBlocks.id })
      .from(contentBlocks)
      .where(eq(contentBlocks.mediaId, validId))
      .limit(1),
    db
      .select({ id: services.id })
      .from(services)
      .where(eq(services.coverMediaId, validId))
      .limit(1),
    db
      .select({ id: clientEntities.id })
      .from(clientEntities)
      .where(eq(clientEntities.logoMediaId, validId))
      .limit(1),
    db
      .select({ id: projectMedia.id })
      .from(projectMedia)
      .where(eq(projectMedia.mediaId, validId))
      .limit(1),
    db.select({ id: awards.id }).from(awards).where(eq(awards.mediaId, validId)).limit(1),
    db
      .select({ id: galleryItems.id })
      .from(galleryItems)
      .where(eq(galleryItems.mediaId, validId))
      .limit(1),
    db
      .select({ id: newsPosts.id })
      .from(newsPosts)
      .where(eq(newsPosts.coverMediaId, validId))
      .limit(1),
    db
      .select({ id: inquiries.id })
      .from(inquiries)
      .where(eq(inquiries.attachmentMediaId, validId))
      .limit(1),
  ]);

  const refs: string[] = [];
  if (settingsRef.length > 0) refs.push("site_settings");
  if (contentRef.length > 0) refs.push("content_blocks");
  if (serviceRef.length > 0) refs.push("services");
  if (clientRef.length > 0) refs.push("client_entities");
  if (projectMediaRef.length > 0) refs.push("project_media");
  if (awardRef.length > 0) refs.push("awards");
  if (galleryRef.length > 0) refs.push("gallery_items");
  if (newsRef.length > 0) refs.push("news_posts");
  if (inquiryRef.length > 0) refs.push("inquiries");
  return refs;
}

export async function updateMediaAlt(params: {
  id: string;
  altAr: string;
  altEn: string;
  headers?: Headers;
}): Promise<AdminMediaAssetDTO> {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: params.headers,
  });

  const parsed = altUpdateSchema.parse({
    id: params.id,
    altAr: params.altAr,
    altEn: params.altEn,
  });

  const [updated] = await db
    .update(mediaAssets)
    .set({ altAr: parsed.altAr, altEn: parsed.altEn })
    .where(eq(mediaAssets.id, parsed.id))
    .returning();

  if (!updated) {
    throw new MediaNotFoundError();
  }

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "update",
    entityType: "media_assets",
    entityId: updated.id,
    summary: "Updated media bilingual alt text.",
  });

  return {
    ...updated,
    bucketVisibility: updated.bucketVisibility === "private" ? "private" : "public",
  };
}

/**
 * Explicit admin-only action to promote a private PDF asset to the public bucket.
 */
export async function publishPrivatePdf(params: {
  id: string;
  headers?: Headers;
}): Promise<AdminMediaAssetDTO> {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: params.headers,
  });

  const validId = uuidSchema.parse(params.id);
  const [existing] = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.id, validId))
    .limit(1);

  if (!existing) {
    throw new MediaNotFoundError();
  }
  if (existing.mimeType !== "application/pdf") {
    throw new MediaStateError("Only PDF assets can be promoted with this action.");
  }
  if (existing.bucketVisibility === "public") {
    throw new MediaStateError("This PDF asset is already public.");
  }

  // Applicant CVs are personal data and must never reach the public bucket.
  const [linkedInquiry] = await db
    .select({ id: inquiries.id })
    .from(inquiries)
    .where(eq(inquiries.attachmentMediaId, validId))
    .limit(1);
  if (existing.sourceOrigin === "attachment" || linkedInquiry) {
    throw new MediaStateError("Files sent by applicants or visitors can never be published.");
  }

  const pdfBuffer = await getStorageObjectBuffer({
    visibility: "private",
    storageKey: existing.storageKey,
  });

  const newPublicKey = buildStorageKey("public", "pdf");
  const { publicUrl } = await putStorageObject({
    visibility: "public",
    storageKey: newPublicKey,
    body: pdfBuffer,
    contentType: "application/pdf",
  });

  if (!publicUrl) {
    throw new MediaStateError("Failed to assign public URL for published PDF.");
  }

  let updated: typeof mediaAssets.$inferSelect | undefined;
  try {
    [updated] = await db
      .update(mediaAssets)
      .set({
        storageKey: newPublicKey,
        bucketVisibility: "public",
        publicUrl,
      })
      .where(eq(mediaAssets.id, existing.id))
      .returning();
    if (!updated) throw new MediaNotFoundError();
  } catch (err) {
    // Never leave a public copy behind that no database row knows about
    await deleteStorageObject({ visibility: "public", storageKey: newPublicKey }).catch(
      () => undefined,
    );
    throw err;
  }

  // Remove old private copy after DB update succeeds
  await deleteStorageObject({
    visibility: "private",
    storageKey: existing.storageKey,
  });

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "publish",
    entityType: "media_assets",
    entityId: existing.id,
    summary: "Explicitly published private PDF asset to public bucket.",
  });

  return {
    ...updated!,
    bucketVisibility: "public",
  };
}

/**
 * Admin-only safe delete: blocks deletion if ANY record still references the asset.
 */
export async function deleteMediaAsset(params: {
  id: string;
  headers?: Headers;
}): Promise<{ deletedId: string }> {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: params.headers,
  });

  const validId = uuidSchema.parse(params.id);
  const [existing] = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.id, validId))
    .limit(1);

  if (!existing) {
    throw new MediaNotFoundError();
  }

  const references = await findMediaAssetReferences(validId);
  if (references.length > 0) {
    throw new MediaInUseError(references);
  }

  // Storage first: if it fails the row stays, so the admin can retry and no file is orphaned.
  await deleteStorageObject({
    visibility: existing.bucketVisibility === "private" ? "private" : "public",
    storageKey: existing.storageKey,
  });
  await db.delete(mediaAssets).where(eq(mediaAssets.id, validId));

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "delete",
    entityType: "media_assets",
    entityId: validId,
    summary: `Deleted unreferenced media asset (${existing.mimeType}).`,
  });

  return { deletedId: validId };
}

/**
 * Checks every public-facing table and column (including single, logo, OG, profile PDF,
 * cover, and project_media images) to see if any published/public record references `mediaId`.
 */
export async function findPublicMediaReferences(mediaId: string): Promise<string[]> {
  const validId = uuidSchema.parse(mediaId);

  const [
    settingsRef,
    contentRef,
    serviceRef,
    clientRef,
    projectMediaRef,
    awardRef,
    galleryRef,
    newsRef,
  ] = await Promise.all([
    db
      .select({ id: siteSettings.id })
      .from(siteSettings)
      .where(
        or(
          eq(siteSettings.logoMediaId, validId),
          eq(siteSettings.ogImageMediaId, validId),
          eq(siteSettings.profilePdfMediaId, validId),
        ),
      )
      .limit(1),
    db
      .select({ id: contentBlocks.id })
      .from(contentBlocks)
      .where(
        and(eq(contentBlocks.mediaId, validId), eq(contentBlocks.publicationStatus, "published")),
      )
      .limit(1),
    db
      .select({ id: services.id })
      .from(services)
      .where(and(eq(services.coverMediaId, validId), eq(services.publicationStatus, "published")))
      .limit(1),
    db
      .select({ id: clientEntities.id })
      .from(clientEntities)
      .where(
        and(
          eq(clientEntities.logoMediaId, validId),
          eq(clientEntities.publicationStatus, "published"),
        ),
      )
      .limit(1),
    db
      .select({ id: projectMedia.id })
      .from(projectMedia)
      .innerJoin(projects, eq(projectMedia.projectId, projects.id))
      .where(and(eq(projectMedia.mediaId, validId), eq(projects.publicationStatus, "published")))
      .limit(1),
    db
      .select({ id: awards.id })
      .from(awards)
      .where(and(eq(awards.mediaId, validId), eq(awards.publicationStatus, "published")))
      .limit(1),
    db
      .select({ id: galleryItems.id })
      .from(galleryItems)
      .where(
        and(eq(galleryItems.mediaId, validId), eq(galleryItems.publicationStatus, "published")),
      )
      .limit(1),
    db
      .select({ id: newsPosts.id })
      .from(newsPosts)
      .where(and(eq(newsPosts.coverMediaId, validId), eq(newsPosts.publicationStatus, "published")))
      .limit(1),
  ]);

  const refs: string[] = [];
  if (settingsRef.length > 0) refs.push("site_settings");
  if (contentRef.length > 0) refs.push("content_blocks");
  if (serviceRef.length > 0) refs.push("services");
  if (clientRef.length > 0) refs.push("client_entities");
  if (projectMediaRef.length > 0) refs.push("project_media");
  if (awardRef.length > 0) refs.push("awards");
  if (galleryRef.length > 0) refs.push("gallery_items");
  if (newsRef.length > 0) refs.push("news_posts");
  return refs;
}

/**
 * Admin-only action to move a public media asset back to the private bucket.
 * Blocked (409 MEDIA_USED_BY_PUBLIC_RECORD) if ANY published/public record references it.
 */
export async function makeMediaPrivate(params: {
  id: string;
  headers?: Headers;
}): Promise<AdminMediaAssetDTO> {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: params.headers,
  });

  const validId = uuidSchema.parse(params.id);
  const [existing] = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.id, validId))
    .limit(1);

  if (!existing) {
    throw new MediaNotFoundError();
  }
  if (existing.bucketVisibility === "private") {
    throw new MediaStateError("This media asset is already private.");
  }

  const publicRefs = await findPublicMediaReferences(validId);
  if (publicRefs.length > 0) {
    throw new MediaVisibilityConflictError(publicRefs);
  }

  const bytes = await getStorageObjectBuffer({
    visibility: "public",
    storageKey: existing.storageKey,
  });

  const ext = existing.storageKey.split(".").pop() || "bin";
  const newPrivateKey = buildStorageKey("private", ext);
  await putStorageObject({
    visibility: "private",
    storageKey: newPrivateKey,
    body: bytes,
    contentType: existing.mimeType,
  });

  const [updated] = await db
    .update(mediaAssets)
    .set({
      storageKey: newPrivateKey,
      bucketVisibility: "private",
      publicUrl: null,
    })
    .where(eq(mediaAssets.id, existing.id))
    .returning();

  try {
    await deleteStorageObject({
      visibility: "public",
      storageKey: existing.storageKey,
    });
  } catch (err) {
    // The file is still public, so the record must keep saying so until a retry succeeds.
    await db
      .update(mediaAssets)
      .set({
        storageKey: existing.storageKey,
        bucketVisibility: "public",
        publicUrl: existing.publicUrl,
      })
      .where(eq(mediaAssets.id, existing.id));
    await deleteStorageObject({ visibility: "private", storageKey: newPrivateKey }).catch(
      () => undefined,
    );
    throw err;
  }

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "update",
    entityType: "media_assets",
    entityId: existing.id,
    summary: "Moved unreferenced public media asset to private bucket.",
  });

  return {
    ...updated!,
    bucketVisibility: "private",
  };
}

/**
 * Ensures every provided mediaId exists and has `bucket_visibility = 'public'` with a non-null `public_url`.
 * Prevents attaching private media (CVs, private PDFs, etc.) to any public CMS entity field.
 */
export async function assertPublicMediaIds(
  mediaIds: Array<string | null | undefined>,
): Promise<void> {
  const uniqueIds = Array.from(
    new Set(mediaIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0)),
  );
  if (uniqueIds.length === 0) return;

  for (const id of uniqueIds) {
    const validId = uuidSchema.parse(id);
    const [row] = await db
      .select({
        id: mediaAssets.id,
        bucketVisibility: mediaAssets.bucketVisibility,
        publicUrl: mediaAssets.publicUrl,
      })
      .from(mediaAssets)
      .where(eq(mediaAssets.id, validId))
      .limit(1);

    if (!row) {
      throw new MediaNotFoundError(`Referenced media asset (${validId}) does not exist.`);
    }
    if (row.bucketVisibility !== "public" || !row.publicUrl) {
      throw new MediaStateError(
        `Private media asset (${validId}) cannot be attached to a public CMS record.`,
      );
    }
  }
}
