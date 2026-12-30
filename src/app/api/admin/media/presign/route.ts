import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireAuth } from "@/lib/auth-guard";
import { assertSameOrigin, CsrfOriginError } from "@/lib/security/origin";
import { MAX_PRESIGNED_PDF_BYTES } from "@/lib/storage/media-processor";
import {
  buildStorageKey,
  createPresignedPdfPutUrl,
  signPresignTicket,
  StorageConfigError,
} from "@/lib/storage/r2";

const presignRequestSchema = z.object({
  sizeBytes: z.number().int().min(1).max(MAX_PRESIGNED_PDF_BYTES),
});

/**
 * Admin-only presigned PUT URL issuer for large PDF uploads (up to 20 MB).
 * Server strictly chooses the storage key and private bucket, and returns a
 * signed uploadToken required by /api/admin/media/confirm.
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
    const parsed = presignRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: `sizeBytes must be an integer between 1 and ${MAX_PRESIGNED_PDF_BYTES}.`,
          code: "INVALID_PAYLOAD",
        },
        { status: 400 },
      );
    }

    const storageKey = buildStorageKey("private", "pdf");
    const expiresInSeconds = 600;
    const { uploadUrl, mode } = await createPresignedPdfPutUrl({
      storageKey,
      contentLength: parsed.data.sizeBytes,
      expiresInSeconds,
    });

    const uploadToken = signPresignTicket({
      storageKey,
      bucketVisibility: "private",
      maxSizeBytes: parsed.data.sizeBytes,
      issuedBy: actor.id,
      expiresAt: Date.now() + expiresInSeconds * 1000,
    });

    return NextResponse.json({
      uploadUrl,
      uploadToken,
      storageKey,
      bucketVisibility: "private",
      contentType: "application/pdf",
      maxSizeBytes: parsed.data.sizeBytes,
      mode,
    });
  } catch (err) {
    if (err instanceof CsrfOriginError || err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    if (err instanceof StorageConfigError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 500 });
    }
    return NextResponse.json(
      { error: "Unable to create presigned upload URL.", code: "PRESIGN_ERROR" },
      { status: 500 },
    );
  }
}
