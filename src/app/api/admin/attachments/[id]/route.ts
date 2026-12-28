import path from "node:path";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { mediaAssets } from "@/db/schema/media";
import { auditLogs } from "@/db/schema/ops";
import { AuthError, requireAuth } from "@/lib/auth-guard";
import { getStorageObjectBuffer, StorageConfigError, StorageNotFoundError } from "@/lib/storage/r2";

const idSchema = z.string().uuid();

/**
 * Authenticated private attachment download route.
 * - Per plan.md §6: both `admin` and `editor` roles may download private CVs/attachments.
 * - Strictly serves private files only (`bucket_visibility = 'private'`); public assets return 404.
 * - Writes a `download_cv` entry to `audit_logs`.
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireAuth({
      roles: ["admin", "editor"],
      require2FA: true,
      headers: request.headers,
    });

    const { id } = await context.params;
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { error: "Invalid attachment ID.", code: "INVALID_ID" },
        { status: 400 },
      );
    }

    const [asset] = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, parsedId.data))
      .limit(1);

    // Strictly serve private files only
    if (!asset || asset.bucketVisibility !== "private") {
      return NextResponse.json(
        { error: "Private attachment not found.", code: "NOT_FOUND" },
        { status: 404 },
      );
    }

    const buffer = await getStorageObjectBuffer({
      visibility: "private",
      storageKey: asset.storageKey,
    });

    await db.insert(auditLogs).values({
      userId: actor.id,
      action: "download_cv",
      entityType: "media_assets",
      entityId: asset.id,
      summary: `Downloaded private attachment (${asset.mimeType}).`,
    });

    const safeFilename = path.basename(asset.storageKey).replace(/[^a-zA-Z0-9._-]/g, "_");

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Length": String(buffer.byteLength),
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    if (err instanceof StorageNotFoundError) {
      return NextResponse.json(
        { error: "Stored private attachment not found.", code: err.code },
        { status: 404 },
      );
    }
    if (err instanceof StorageConfigError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 500 });
    }
    return NextResponse.json(
      { error: "Failed to download private attachment.", code: "DOWNLOAD_ERROR" },
      { status: 500 },
    );
  }
}
