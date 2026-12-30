import { and, desc, eq, isNotNull, lte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { services } from "@/db/schema/cms";
import { mediaAssets } from "@/db/schema/media";
import { auditLogs, inquiries } from "@/db/schema/ops";
import { CmsNotFoundError } from "@/lib/admin/cms-service";
import { requireAuth } from "@/lib/auth-guard";
import { buildFormulaSafeCsv } from "@/lib/security/csv";
import {
  deleteStorageObject,
  putErasureTombstone,
  type BucketVisibility,
  type PdplErasureTombstone,
} from "@/lib/storage/r2";

export class StorageDeletionError extends Error {
  readonly status = 502 as const;
  readonly code = "STORAGE_DELETE_FAILED" as const;
  readonly failedCount: number;
  readonly purgedCount: number;

  constructor(message: string, failedCount = 1, purgedCount = 0) {
    super(message);
    this.name = "StorageDeletionError";
    this.failedCount = failedCount;
    this.purgedCount = purgedCount;
  }
}

export type StorageDeleter = (params: {
  visibility: BucketVisibility;
  storageKey: string;
}) => Promise<void>;

export type ErasureTombstoneWriter = (
  tombstone: PdplErasureTombstone,
) => Promise<{ storageKey: string }>;

export const inquiryTypeFilterSchema = z.enum(["quote", "vendor", "career", "general"]);
export const inquiryStatusSchema = z.enum(["new", "in_review", "replied", "archived"]);

export const updateInquiryInputSchema = z.object({
  status: inquiryStatusSchema,
  internalNotes: z.string().max(5000).default(""),
});

export type InquiryTypeFilter = z.infer<typeof inquiryTypeFilterSchema>;
export type InquiryStatus = z.infer<typeof inquiryStatusSchema>;
export type UpdateInquiryInput = z.infer<typeof updateInquiryInputSchema>;

const uuidSchema = z.string().uuid();

/** Computes the exact 12-month retention cutoff matching the Oman PDPL privacy policy. */
export function getCvRetentionCutoff(now: Date = new Date()): Date {
  const cutoff = new Date(now.getTime());
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
  return cutoff;
}

/**
 * Computes the 12-month threshold for flagging unarchived inquiries (`status !== 'archived'`)
 * so inquiries left open indefinitely still surface for staff archival or PDPL erasure review.
 */
export function getOldUnarchivedCutoff(now: Date = new Date()): Date {
  const cutoff = new Date(now.getTime());
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
  return cutoff;
}

export interface ListInquiriesFilters {
  inquiryType?: InquiryTypeFilter;
  status?: InquiryStatus;
}

export async function listAdminInquiries(
  filters: ListInquiriesFilters = {},
  options?: { headers?: Headers },
) {
  await requireAuth({ roles: ["admin", "editor"], require2FA: true, headers: options?.headers });

  const conditions = [];
  if (filters.inquiryType) {
    conditions.push(eq(inquiries.inquiryType, inquiryTypeFilterSchema.parse(filters.inquiryType)));
  }
  if (filters.status) {
    conditions.push(eq(inquiries.status, inquiryStatusSchema.parse(filters.status)));
  }

  const rows = await db
    .select({
      id: inquiries.id,
      inquiryType: inquiries.inquiryType,
      locale: inquiries.locale,
      fullName: inquiries.fullName,
      companyName: inquiries.companyName,
      phone: inquiries.phone,
      email: inquiries.email,
      serviceId: inquiries.serviceId,
      serviceTitleAr: services.titleAr,
      serviceTitleEn: services.titleEn,
      subjectOrCategory: inquiries.subjectOrCategory,
      extraFields: inquiries.extraFields,
      message: inquiries.message,
      attachmentMediaId: inquiries.attachmentMediaId,
      attachmentMimeType: mediaAssets.mimeType,
      attachmentSizeBytes: mediaAssets.sizeBytes,
      consentAcceptedAt: inquiries.consentAcceptedAt,
      consentVersion: inquiries.consentVersion,
      status: inquiries.status,
      archivedAt: inquiries.archivedAt,
      internalNotes: inquiries.internalNotes,
      createdAt: inquiries.createdAt,
      updatedAt: inquiries.updatedAt,
    })
    .from(inquiries)
    .leftJoin(services, eq(inquiries.serviceId, services.id))
    .leftJoin(mediaAssets, eq(inquiries.attachmentMediaId, mediaAssets.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(inquiries.createdAt));

  return rows;
}

export async function updateAdminInquiry(
  id: string,
  input: UpdateInquiryInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const parsed = updateInquiryInputSchema.parse(input);

  const [existing] = await db
    .select({ id: inquiries.id, status: inquiries.status, archivedAt: inquiries.archivedAt })
    .from(inquiries)
    .where(eq(inquiries.id, validId))
    .limit(1);
  if (!existing) throw new CmsNotFoundError("Inquiry not found.");

  const now = new Date();
  let nextArchivedAt: Date | null = existing.archivedAt;
  if (parsed.status === "archived" && existing.status !== "archived") {
    nextArchivedAt = now;
  } else if (parsed.status !== "archived") {
    nextArchivedAt = null;
  }

  const [updated] = await db
    .update(inquiries)
    .set({
      status: parsed.status,
      archivedAt: nextArchivedAt,
      internalNotes: parsed.internalNotes,
      updatedAt: now,
    })
    .where(eq(inquiries.id, validId))
    .returning();

  // Keep audit log strictly PII-free
  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "update",
    entityType: "inquiries",
    entityId: updated!.id,
    summary: `Updated inquiry status from ${existing.status} to ${parsed.status}.`,
  });

  return updated!;
}

export async function exportAdminInquiriesCsv(
  filters: ListInquiriesFilters = {},
  options?: { headers?: Headers },
): Promise<{ csv: string; rowCount: number }> {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });

  const rows = await listAdminInquiries(filters, options);

  const headers = [
    "ID",
    "Type",
    "Status",
    "Locale",
    "Full Name",
    "Company",
    "Phone",
    "Email",
    "Service",
    "Subject / Category",
    "Message",
    "Internal Notes",
    "Has CV Attachment",
    "Consent Version",
    "Consent Accepted At",
    "Archived At",
    "Created At",
  ];

  const dataRows = rows.map((row) => [
    row.id,
    row.inquiryType,
    row.status,
    row.locale,
    row.fullName,
    row.companyName ?? "",
    row.phone ?? "",
    row.email ?? "",
    row.serviceTitleEn ?? row.serviceTitleAr ?? "",
    row.subjectOrCategory ?? "",
    row.message,
    row.internalNotes,
    row.attachmentMediaId ? "yes" : "no",
    row.consentVersion,
    row.consentAcceptedAt,
    row.archivedAt ?? "",
    row.createdAt,
  ]);

  const csv = buildFormulaSafeCsv(headers, dataRows);

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "export_csv",
    entityType: "inquiries",
    entityId: null,
    summary: `Exported ${rows.length} inquiries to formula-safe CSV.`,
  });

  return { csv, rowCount: rows.length };
}

/**
 * 1-Click Oman PDPL Data Subject Erasure (`admin` only).
 *
 * Safety invariants:
 * 1. Writes a PII-free off-PC erasure tombstone (`pdpl-erasures/inquiry-<id>.json`)
 *    to R2 FIRST; if this write fails, aborts with `StorageDeletionError` before
 *    touching the CV or database so post-restore erasure re-application is guaranteed.
 * 2. Deletes the linked private R2 CV object SECOND; if R2 deletion fails, aborts
 *    with `StorageDeletionError` and preserves DB rows so the admin can safely retry.
 * 3. Permanently removes the inquiry row (including internal_notes & all PII)
 *    and its private `media_assets` row inside a DB transaction.
 * 4. Scrubs any earlier audit_logs entries referencing this inquiry or its CV
 *    attachment so no personal data survives in audit history, then records a
 *    PII-free `pdpl_erasure` audit entry.
 */
export async function eraseAdminInquiryPdpl(
  id: string,
  options?: {
    headers?: Headers;
    deleteObject?: StorageDeleter;
    writeTombstone?: ErasureTombstoneWriter;
  },
): Promise<{ erasedInquiryId: string; deletedAttachment: boolean }> {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const validId = uuidSchema.parse(id);
  const deleteObj = options?.deleteObject ?? deleteStorageObject;
  const writeTombstone = options?.writeTombstone ?? putErasureTombstone;

  const [row] = await db
    .select({
      id: inquiries.id,
      attachmentMediaId: inquiries.attachmentMediaId,
      storageKey: mediaAssets.storageKey,
      bucketVisibility: mediaAssets.bucketVisibility,
    })
    .from(inquiries)
    .leftJoin(mediaAssets, eq(inquiries.attachmentMediaId, mediaAssets.id))
    .where(eq(inquiries.id, validId))
    .limit(1);

  if (!row) {
    throw new CmsNotFoundError("Inquiry not found.");
  }

  let deletedAttachment = false;
  // Erase the CV wherever it is stored: a CV that somehow became public must go as well.
  const attachment =
    row.attachmentMediaId && row.storageKey
      ? {
          mediaId: row.attachmentMediaId,
          storageKey: row.storageKey,
          visibility: (row.bucketVisibility === "public"
            ? "public"
            : "private") as BucketVisibility,
        }
      : null;

  // Step 1: Write PII-free off-PC erasure tombstone FIRST (fail closed before mutating CV or DB)
  try {
    await writeTombstone({
      kind: "inquiry_erasure",
      inquiryId: validId,
      attachmentMediaId: attachment?.mediaId ?? null,
      erasedAt: new Date().toISOString(),
    });
  } catch (err) {
    throw new StorageDeletionError(
      `Failed to record off-PC PDPL erasure tombstone in storage; erasure aborted so you can retry safely. (${
        err instanceof Error ? err.message : "storage error"
      })`,
      1,
      0,
    );
  }

  // Step 2: Delete CV from R2 SECOND
  if (attachment) {
    try {
      await deleteObj({
        visibility: attachment.visibility,
        storageKey: attachment.storageKey,
      });
      deletedAttachment = true;
    } catch (err) {
      throw new StorageDeletionError(
        `Failed to delete attached CV from storage; erasure aborted so you can retry safely. (${
          err instanceof Error ? err.message : "storage error"
        })`,
        1,
        0,
      );
    }
  }

  // Step 3: Commit DB deletion and audit redaction THIRD
  await db.transaction(async (tx) => {
    await tx.delete(inquiries).where(eq(inquiries.id, validId));

    if (attachment) {
      await tx.delete(mediaAssets).where(eq(mediaAssets.id, attachment.mediaId));
      // Scrub earlier audit entries referencing this private CV attachment
      await tx
        .update(auditLogs)
        .set({ summary: "Redacted via Oman PDPL data subject erasure." })
        .where(
          and(eq(auditLogs.entityType, "media_assets"), eq(auditLogs.entityId, attachment.mediaId)),
        );
    }

    // Scrub earlier audit entries referencing this inquiry
    await tx
      .update(auditLogs)
      .set({ summary: "Redacted via Oman PDPL data subject erasure." })
      .where(and(eq(auditLogs.entityType, "inquiries"), eq(auditLogs.entityId, validId)));

    await tx.insert(auditLogs).values({
      userId: actor.id,
      action: "pdpl_erasure",
      entityType: "inquiries",
      entityId: validId,
      summary: deletedAttachment
        ? "Completed Oman PDPL data subject erasure (inquiry record and private CV deleted)."
        : "Completed Oman PDPL data subject erasure (inquiry record deleted).",
    });
  });

  return { erasedInquiryId: validId, deletedAttachment };
}

/**
 * Counts archived inquiries whose `archived_at` is at least 12 months old and
 * still have an attached private CV file — used to show an explicit confirmation count.
 */
export async function countExpiredArchivedCvs(options?: {
  now?: Date;
  headers?: Headers;
}): Promise<{ count: number; cutoffIso: string }> {
  await requireAuth({ roles: ["admin"], require2FA: true, headers: options?.headers });
  const cutoff = getCvRetentionCutoff(options?.now);

  const rows = await db
    .select({ id: inquiries.id })
    .from(inquiries)
    .innerJoin(
      mediaAssets,
      and(
        eq(inquiries.attachmentMediaId, mediaAssets.id),
        eq(mediaAssets.bucketVisibility, "private"),
      ),
    )
    .where(
      and(
        eq(inquiries.status, "archived"),
        isNotNull(inquiries.archivedAt),
        lte(inquiries.archivedAt, cutoff),
        isNotNull(inquiries.attachmentMediaId),
      ),
    );

  return { count: rows.length, cutoffIso: cutoff.toISOString() };
}

/**
 * Purges private CV attachments from inquiries archived >= 12 months ago.
 * For each eligible CV:
 * 1. Writes an off-PC `cv_purge` tombstone to R2 FIRST (`pdpl-erasures/cv-<mediaId>.json`).
 * 2. Deletes the private R2 CV object SECOND.
 * 3. Clears `inquiries.attachment_media_id`, deletes the private `media_assets` row, and
 *    redacts `media_assets` audit entries THIRD.
 * If either R2 step fails, that inquiry stays untouched for safe retry and the function
 * throws `StorageDeletionError`.
 */
export async function purgeExpiredArchivedCvs(options?: {
  now?: Date;
  headers?: Headers;
  deleteObject?: StorageDeleter;
  writeTombstone?: ErasureTombstoneWriter;
}): Promise<{ purgedCount: number; cutoffIso: string }> {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const cutoff = getCvRetentionCutoff(options?.now);
  const deleteObj = options?.deleteObject ?? deleteStorageObject;
  const writeTombstone = options?.writeTombstone ?? putErasureTombstone;

  const eligible = await db
    .select({
      inquiryId: inquiries.id,
      attachmentMediaId: inquiries.attachmentMediaId,
      storageKey: mediaAssets.storageKey,
      bucketVisibility: mediaAssets.bucketVisibility,
    })
    .from(inquiries)
    .innerJoin(
      mediaAssets,
      and(
        eq(inquiries.attachmentMediaId, mediaAssets.id),
        eq(mediaAssets.bucketVisibility, "private"),
      ),
    )
    .where(
      and(
        eq(inquiries.status, "archived"),
        isNotNull(inquiries.archivedAt),
        lte(inquiries.archivedAt, cutoff),
        isNotNull(inquiries.attachmentMediaId),
      ),
    );

  let purgedCount = 0;
  let failedCount = 0;

  for (const item of eligible) {
    if (!item.attachmentMediaId) continue;

    // Step 1: Write PII-free off-PC cv_purge tombstone FIRST
    try {
      await writeTombstone({
        kind: "cv_purge",
        inquiryId: item.inquiryId,
        attachmentMediaId: item.attachmentMediaId,
        erasedAt: new Date().toISOString(),
      });
    } catch {
      failedCount += 1;
      continue;
    }

    // Step 2: Delete private CV from R2 SECOND
    try {
      await deleteObj({
        visibility: item.bucketVisibility as BucketVisibility,
        storageKey: item.storageKey,
      });
    } catch {
      failedCount += 1;
      // Leave DB attachment reference intact so this item can be safely retried
      continue;
    }

    // Step 3: Commit DB updates THIRD
    await db.transaction(async (tx) => {
      await tx
        .update(inquiries)
        .set({ attachmentMediaId: null, updatedAt: new Date() })
        .where(eq(inquiries.id, item.inquiryId));
      await tx.delete(mediaAssets).where(eq(mediaAssets.id, item.attachmentMediaId!));
      await tx
        .update(auditLogs)
        .set({ summary: "Redacted via 12-month archived CV retention purge." })
        .where(
          and(
            eq(auditLogs.entityType, "media_assets"),
            eq(auditLogs.entityId, item.attachmentMediaId!),
          ),
        );
    });

    purgedCount += 1;
  }

  if (purgedCount > 0) {
    await db.insert(auditLogs).values({
      userId: actor.id,
      action: "pdpl_erasure",
      entityType: "inquiries",
      entityId: null,
      summary: `Purged ${purgedCount} archived CV attachment(s) older than 12 months.`,
    });
  }

  if (failedCount > 0) {
    throw new StorageDeletionError(
      `Failed to delete ${failedCount} CV file(s) from storage (${purgedCount} purged). Retry to complete purge.`,
      failedCount,
      purgedCount,
    );
  }

  return { purgedCount, cutoffIso: cutoff.toISOString() };
}
