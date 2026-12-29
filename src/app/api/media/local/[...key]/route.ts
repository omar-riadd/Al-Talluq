import { NextResponse } from "next/server";
import { getStorageObjectBuffer, resolveR2Config, StorageNotFoundError } from "@/lib/storage/r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_LOCAL_CONTENT_TYPES: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  pdf: "application/pdf",
};

/**
 * Local development / CI-only static media handler for `.local-storage/public/*`.
 *
 * SECURITY INVARIANTS:
 * - Strictly disabled (404) whenever Cloudflare R2 is configured or in production runtime.
 * - Serves ONLY `public/*` keys (never `private/*` attachments or CVs).
 * - Serves ONLY safe raster/PDF extensions (never SVG/HTML) with `nosniff`.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> },
): Promise<NextResponse> {
  try {
    const resolved = resolveR2Config();
    if (resolved.mode !== "local") {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
  } catch {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const { key } = await context.params;
  const storageKey = Array.isArray(key) ? key.join("/") : "";

  if (!/^public\/[a-zA-Z0-9._-]+$/.test(storageKey) || storageKey.includes("..")) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const ext = storageKey.split(".").pop()?.toLowerCase() ?? "";
  const contentType = ALLOWED_LOCAL_CONTENT_TYPES[ext];
  if (!contentType) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  try {
    const body = await getStorageObjectBuffer({
      visibility: "public",
      storageKey,
    });

    return new NextResponse(new Uint8Array(body), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(body.byteLength),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=3600",
        ...(ext === "pdf" ? { "Content-Disposition": 'inline; filename="document.pdf"' } : {}),
      },
    });
  } catch (err) {
    if (err instanceof StorageNotFoundError) {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
}
