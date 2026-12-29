export class PayloadTooLargeError extends Error {
  readonly status = 413 as const;
  readonly code = "PAYLOAD_TOO_LARGE" as const;
  readonly maxBytes: number;

  constructor(maxBytes: number, message?: string) {
    super(message ?? `Request body exceeds the maximum allowed size of ${maxBytes} bytes.`);
    this.name = "PayloadTooLargeError";
    this.maxBytes = maxBytes;
  }
}

/**
 * Reads a Request body stream while enforcing a strict maximum byte limit
 * incrementally on actual received chunks (never trusting Content-Length alone).
 * Cancels the underlying stream immediately if received bytes exceed `maxBytes`.
 */
export async function readBoundedRequestBuffer(
  request: Request,
  maxBytes: number,
): Promise<Buffer> {
  if (maxBytes <= 0) {
    throw new RangeError("maxBytes must be a positive integer.");
  }

  // Fast-path reject when an honest Content-Length already exceeds maxBytes.
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    const parsed = Number(declaredLength.trim());
    if (Number.isFinite(parsed) && parsed > maxBytes) {
      if (request.body) {
        try {
          await request.body.cancel();
        } catch {
          // Ignore stream cancel errors on early reject
        }
      }
      throw new PayloadTooLargeError(maxBytes);
    }
  }

  if (!request.body) {
    return Buffer.alloc(0);
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new PayloadTooLargeError(maxBytes);
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks, totalBytes);
}
