import { NextResponse } from "next/server";
import { db } from "@/db";
import { mediaAssets } from "@/db/schema/media";
import { auditLogs } from "@/db/schema/ops";
import { AuthError, requireAuth } from "@/lib/auth-guard";
import { PayloadTooLargeError, readBoundedRequestBuffer } from "@/lib/security/body-limit";
import { assertSameOrigin, CsrfOriginError } from "@/lib/security/origin";
import {
  detectMagicBytes,
  MAX_PROXY_UPLOAD_BYTES,
  MediaValidationError,
  processRasterImage,
  validatePdfBuffer,
} from "@/lib/storage/media-processor";
import {
  buildStorageKey,
  deleteStorageObject,
  putStorageObject,
  StorageConfigError,
  type BucketVisibility,
} from "@/lib/storage/r2";

/** Hard multipart cap (4 MB file + 256 KB form overhead) enforced incrementally on the stream. */
const MAX_ADMIN_UPLOAD_MULTIPART_BYTES = MAX_PROXY_UPLOAD_BYTES + 256 * 1024;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const actor = await requireAuth({
      roles: ["admin", "editor"],
      require2FA: true,
      headers: request.headers,
    });

    const rawContentType = request.headers.get("content-type") ?? "";
    if (!rawContentType.toLowerCase().includes("multipart/form-data")) {
      return NextResponse.json(
        {
          error: "Unsupported Content-Type. Use multipart/form-data.",
          code: "UNSUPPORTED_CONTENT_TYPE",
        },
        { status: 415 },
      );
    }

    const boundedBuffer = await readBoundedRequestBuffer(request, MAX_ADMIN_UPLOAD_MULTIPART_BYTES);
    let formData: FormData;
    try {
      formData = await new Response(new Uint8Array(boundedBuffer), {
        headers: { "content-type": rawContentType },
      }).formData();
    } catch {
      return NextResponse.json(
        { error: "Invalid multipart form payload.", code: "INVALID_MULTIPART" },
        { status: 400 },
      );
    }

    const fileEntry = formData.get("file");
    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "Missing file field in multipart upload.", code: "MISSING_FILE" },
        { status: 400 },
      );
    }

    if (fileEntry.size === 0) {
      return NextResponse.json(
        { error: "Uploaded file is empty.", code: "EMPTY_FILE" },
        { status: 400 },
      );
    }

    if (fileEntry.size > MAX_PROXY_UPLOAD_BYTES) {
      return NextResponse.json(
        {
          error: `File exceeds the ${MAX_PROXY_UPLOAD_BYTES} byte (4 MB) server upload limit.`,
          code: "FILE_TOO_LARGE",
        },
        { status: 400 },
      );
    }

    const rawBuffer = Buffer.from(await fileEntry.arrayBuffer());
    if (rawBuffer.byteLength > MAX_PROXY_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "File exceeds the 4 MB server upload limit.", code: "FILE_TOO_LARGE" },
        { status: 400 },
      );
    }

    const detected = detectMagicBytes(rawBuffer);
    if (!detected) {
      return NextResponse.json(
        {
          error: "Unsupported file type. Only JPEG, PNG, WebP, and PDF files are accepted.",
          code: "UNSUPPORTED_MEDIA_TYPE",
        },
        { status: 400 },
      );
    }

    const altAr = String(formData.get("altAr") ?? "")
      .trim()
      .slice(0, 300);
    const altEn = String(formData.get("altEn") ?? "")
      .trim()
      .slice(0, 300);
    const requestedVisibility = String(formData.get("visibility") ?? "").trim();

    let finalBuffer: Buffer;
    let mimeType: string;
    let extension: string;
    let width: number | null = null;
    let height: number | null = null;
    let visibility: BucketVisibility;
    let sourceOrigin: "company" | "document" = "company";

    if (detected === "pdf") {
      validatePdfBuffer(rawBuffer, MAX_PROXY_UPLOAD_BYTES);
      finalBuffer = rawBuffer;
      mimeType = "application/pdf";
      extension = "pdf";
      // New PDFs are ALWAYS private by default; publishing a PDF is an explicit admin action.
      visibility = "private";
      sourceOrigin = "document";
    } else {
      const processed = await processRasterImage(rawBuffer);
      finalBuffer = processed.buffer;
      mimeType = processed.mimeType;
      extension = processed.extension;
      width = processed.width;
      height = processed.height;
      visibility = requestedVisibility === "private" ? "private" : "public";
    }

    const storageKey = buildStorageKey(visibility, extension);
    const { publicUrl } = await putStorageObject({
      visibility,
      storageKey,
      body: finalBuffer,
      contentType: mimeType,
    });

    let created: typeof mediaAssets.$inferSelect;
    try {
      created = await db.transaction(async (tx) => {
        const [inserted] = await tx
          .insert(mediaAssets)
          .values({
            storageKey,
            bucketVisibility: visibility,
            publicUrl: visibility === "private" ? null : publicUrl,
            mimeType,
            width,
            height,
            sizeBytes: finalBuffer.byteLength,
            altAr,
            altEn,
            sourceOrigin,
          })
          .returning();

        await tx.insert(auditLogs).values({
          userId: actor.id,
          action: "create",
          entityType: "media_assets",
          entityId: inserted!.id,
          summary: `Uploaded ${mimeType} (${visibility}, ${finalBuffer.byteLength} bytes).`,
        });

        return inserted!;
      });
    } catch (dbErr) {
      await deleteStorageObject({ visibility, storageKey }).catch(() => undefined);
      throw dbErr;
    }

    return NextResponse.json({ asset: created }, { status: 201 });
  } catch (err) {
    if (err instanceof CsrfOriginError || err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    if (err instanceof PayloadTooLargeError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 413 });
    }
    if (err instanceof MediaValidationError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    if (err instanceof StorageConfigError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 500 });
    }
    return NextResponse.json(
      { error: "Media upload failed.", code: "UPLOAD_ERROR" },
      { status: 500 },
    );
  }
}
