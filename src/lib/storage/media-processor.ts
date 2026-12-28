import sharp from "sharp";

/** 4 MB cap for server-proxied uploads (respecting Vercel 4.5 MB request body limit). */
export const MAX_PROXY_UPLOAD_BYTES = 4 * 1024 * 1024;

/** 20 MB cap for admin-only presigned PDF uploads. */
export const MAX_PRESIGNED_PDF_BYTES = 20 * 1024 * 1024;

/** 25 megapixel limit to prevent image decompression bombs. */
export const MAX_IMAGE_PIXELS = 25_000_000;

export type DetectedFileKind = "jpeg" | "png" | "webp" | "pdf";

export class MediaValidationError extends Error {
  readonly status = 400 as const;
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "MediaValidationError";
    this.code = code;
  }
}

/**
 * Inspects real file magic bytes. Strictly allows JPEG, PNG, WebP, and PDF only.
 * SVG and all other formats are rejected.
 */
export function detectMagicBytes(buffer: Buffer): DetectedFileKind | null {
  if (buffer.byteLength < 12) {
    if (buffer.byteLength >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
      return "pdf";
    }
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }

  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return "pdf";
  }

  return null;
}

export interface ProcessedImageResult {
  buffer: Buffer;
  mimeType: "image/webp";
  extension: "webp";
  width: number;
  height: number;
  sizeBytes: number;
}

/**
 * Re-encodes JPEG/PNG/WebP through sharp with a strict pixel limit,
 * auto-orienting while stripping all EXIF/GPS/camera metadata, and outputs WebP.
 */
export async function processRasterImage(
  input: Buffer,
  options?: { maxPixels?: number; maxWidth?: number },
): Promise<ProcessedImageResult> {
  const maxPixels = options?.maxPixels ?? MAX_IMAGE_PIXELS;
  const maxWidth = options?.maxWidth ?? 2400;

  const detected = detectMagicBytes(input);
  if (detected !== "jpeg" && detected !== "png" && detected !== "webp") {
    throw new MediaValidationError(
      "UNSUPPORTED_MEDIA_TYPE",
      "Only JPEG, PNG, and WebP images are accepted.",
    );
  }

  try {
    const pipeline = sharp(input, {
      limitInputPixels: maxPixels,
      failOn: "error",
    });

    const meta = await pipeline.metadata();
    if (!meta.width || !meta.height) {
      throw new MediaValidationError("INVALID_IMAGE", "Unable to read image dimensions.");
    }
    if (meta.width * meta.height > maxPixels) {
      throw new MediaValidationError(
        "IMAGE_PIXEL_LIMIT_EXCEEDED",
        `Image exceeds maximum allowed resolution (${maxPixels} pixels).`,
      );
    }

    // .rotate() applies EXIF orientation; omitting .withMetadata() strips all EXIF/ICC/XMP/GPS.
    const { data, info } = await pipeline
      .rotate()
      .resize({ width: maxWidth, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });

    return {
      buffer: data,
      mimeType: "image/webp",
      extension: "webp",
      width: info.width,
      height: info.height,
      sizeBytes: data.byteLength,
    };
  } catch (err) {
    if (err instanceof MediaValidationError) throw err;
    const msg = err instanceof Error ? err.message : "Image processing failed.";
    if (msg.toLowerCase().includes("pixel limit")) {
      throw new MediaValidationError(
        "IMAGE_PIXEL_LIMIT_EXCEEDED",
        "Image exceeds maximum allowed pixel limit.",
      );
    }
    throw new MediaValidationError("INVALID_IMAGE", "Invalid or corrupted image file.");
  }
}

export function validatePdfBuffer(buffer: Buffer, maxBytes: number): void {
  if (buffer.byteLength === 0) {
    throw new MediaValidationError("EMPTY_FILE", "Uploaded PDF file is empty.");
  }
  if (buffer.byteLength > maxBytes) {
    throw new MediaValidationError(
      "FILE_TOO_LARGE",
      `PDF exceeds maximum allowed size of ${maxBytes} bytes.`,
    );
  }
  if (detectMagicBytes(buffer) !== "pdf") {
    throw new MediaValidationError("INVALID_PDF_MAGIC", "File does not have a valid %PDF- header.");
  }
}
