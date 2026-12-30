import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { mediaAssets } from "@/db/schema/media";
import { auditLogs } from "@/db/schema/ops";
import { AuthError, requireAuth } from "@/lib/auth-guard";
import { assertSameOrigin, CsrfOriginError } from "@/lib/security/origin";
import { MediaValidationError, validatePdfBuffer } from "@/lib/storage/media-processor";
import {
  deleteStorageObject,
  getStorageObjectBuffer,
  StorageConfigError,
  StorageNotFoundError,
  verifyPresignTicket,
} from "@/lib/storage/r2";

const confirmRequestSchema = z.object({
  uploadToken: z.string().min(10),
  altAr: z.string().trim().max(300).optional().default(""),
  altEn: z.string().trim().max(300).optional().default(""),
});

/**
 * Admin-only presigned upload confirmation endpoint.
 * Never accepts arbitrary keys: verifies the server-signed uploadToken, reads the
 * stored object, checks real size and %PDF- magic bytes, and deletes it if invalid.
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const actor = await requireAuth({
      roles: ["admin"],
      require2FA: true,
      headers: request.headers,
    });

    const json: unknown = await request.json().catch(() => null);
    const parsed = confirmRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Missing or invalid uploadToken.", code: "INVALID_PAYLOAD" },
        { status: 400 },
      );
    }

    let ticket;
    try {
      ticket = verifyPresignTicket(parsed.data.uploadToken, actor.id);
    } catch (err) {
      return NextResponse.json(
        {
          error: err instanceof Error ? err.message : "Invalid upload token.",
          code: "INVALID_UPLOAD_TOKEN",
        },
        { status: 400 },
      );
    }

    const storedBuffer = await getStorageObjectBuffer({
      visibility: ticket.bucketVisibility,
      storageKey: ticket.storageKey,
    });

    try {
      validatePdfBuffer(storedBuffer, ticket.maxSizeBytes);
    } catch (validationErr) {
      // Immediately remove invalid/oversized/non-PDF object from storage
      await deleteStorageObject({
        visibility: ticket.bucketVisibility,
        storageKey: ticket.storageKey,
      });

      const message =
        validationErr instanceof MediaValidationError
          ? validationErr.message
          : "Uploaded object failed PDF validation and was deleted.";
      const code =
        validationErr instanceof MediaValidationError ? validationErr.code : "INVALID_PDF";
      return NextResponse.json({ error: message, code }, { status: 400 });
    }

    const [created] = await db
      .insert(mediaAssets)
      .values({
        storageKey: ticket.storageKey,
        bucketVisibility: "private",
        publicUrl: null,
        mimeType: "application/pdf",
        width: null,
        height: null,
        sizeBytes: storedBuffer.byteLength,
        altAr: parsed.data.altAr,
        altEn: parsed.data.altEn,
        sourceOrigin: "document",
      })
      .returning();

    await db.insert(auditLogs).values({
      userId: actor.id,
      action: "create",
      entityType: "media_assets",
      entityId: created!.id,
      summary: `Confirmed presigned private PDF upload (${storedBuffer.byteLength} bytes).`,
    });

    return NextResponse.json({ asset: created }, { status: 201 });
  } catch (err) {
    if (err instanceof CsrfOriginError || err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    if (err instanceof StorageNotFoundError) {
      return NextResponse.json(
        { error: "Uploaded object not found in private storage.", code: err.code },
        { status: 404 },
      );
    }
    if (err instanceof StorageConfigError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 500 });
    }
    return NextResponse.json(
      { error: "Failed to confirm presigned upload.", code: "CONFIRM_ERROR" },
      { status: 500 },
    );
  }
}
