import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { and, eq, inArray } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { POST as confirmPost } from "@/app/api/admin/media/confirm/route";
import { POST as presignPost } from "@/app/api/admin/media/presign/route";
import { POST as uploadPost } from "@/app/api/admin/media/upload/route";
import { GET as attachmentGet } from "@/app/api/admin/attachments/[id]/route";
import { db } from "@/db";
import { account, rateLimit, session, user } from "@/db/schema/auth";
import { galleryItems } from "@/db/schema/cms";
import { mediaAssets } from "@/db/schema/media";
import { auditLogs } from "@/db/schema/ops";
import { deleteMediaAsset, MediaInUseError, publishPrivatePdf } from "@/lib/admin/media-service";
import { auth } from "@/lib/auth";
import { AuthError } from "@/lib/auth-guard";
import {
  MAX_PROXY_UPLOAD_BYTES,
  MediaValidationError,
  processRasterImage,
} from "@/lib/storage/media-processor";
import {
  deleteStorageObject,
  getStorageObjectBuffer,
  putStorageObject,
  resolveR2Config,
  StorageConfigError,
  StorageNotFoundError,
} from "@/lib/storage/r2";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const testRunId = crypto.randomBytes(6).toString("hex");
const createdUserIds: string[] = [];
const createdMediaIds: string[] = [];
const createdGalleryIds: string[] = [];

async function createStaffUser(params: {
  email: string;
  password: string;
  role: "admin" | "editor";
}) {
  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(params.password);
  await db.insert(user).values({
    id: userId,
    name: `Media Test ${params.role}`,
    email: params.email,
    emailVerified: true,
    role: params.role,
    isActive: true,
    twoFactorEnabled: false,
  });
  await db.insert(account).values({
    id: crypto.randomUUID(),
    userId,
    accountId: userId,
    providerId: "credential",
    password: passwordHash,
  });
  createdUserIds.push(userId);
  return userId;
}

async function signInCookie(email: string, password: string): Promise<string> {
  const req = new Request("http://localhost:3000/api/auth/sign-in/email", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "cf-connecting-ip": `198.51.100.${Math.floor(Math.random() * 200) + 1}`,
    },
    body: JSON.stringify({ email, password }),
  });
  const res = await auth.handler(req);
  expect(res.status).toBe(200);
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}

function makeUploadRequest(
  file: File,
  opts: { cookie?: string; origin?: string; visibility?: string; altAr?: string; altEn?: string },
): Request {
  const form = new FormData();
  form.append("file", file);
  if (opts.visibility) form.append("visibility", opts.visibility);
  if (opts.altAr) form.append("altAr", opts.altAr);
  if (opts.altEn) form.append("altEn", opts.altEn);

  const headers = new Headers();
  if (opts.cookie) headers.set("cookie", opts.cookie);
  headers.set("origin", opts.origin ?? "http://localhost:3000");

  return new Request("http://localhost:3000/api/admin/media/upload", {
    method: "POST",
    headers,
    body: form,
  });
}

describe.skipIf(!hasDatabase)(
  "Step 4.2 — R2 Storage, sharp Pipeline, Presign & Private Attachments",
  () => {
    const password = "MediaPipelinePassword!2026#";
    const adminEmail = `media-admin-${testRunId}@test.local`;
    const editorEmail = `media-editor-${testRunId}@test.local`;
    const inactiveEmail = `media-inactive-${testRunId}@test.local`;

    let adminId = "";
    let inactiveId = "";
    let adminCookie = "";
    let editorCookie = "";
    let inactiveCookie = "";

    beforeAll(async () => {
      adminId = await createStaffUser({ email: adminEmail, password, role: "admin" });
      await createStaffUser({ email: editorEmail, password, role: "editor" });
      inactiveId = await createStaffUser({ email: inactiveEmail, password, role: "editor" });

      adminCookie = await signInCookie(adminEmail, password);
      editorCookie = await signInCookie(editorEmail, password);
      inactiveCookie = await signInCookie(inactiveEmail, password);

      await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, adminId));
      await db.update(user).set({ isActive: false }).where(eq(user.id, inactiveId));
    });

    afterAll(async () => {
      if (createdGalleryIds.length > 0) {
        await db.delete(galleryItems).where(inArray(galleryItems.id, createdGalleryIds));
      }
      if (createdMediaIds.length > 0) {
        const assets = await db
          .select()
          .from(mediaAssets)
          .where(inArray(mediaAssets.id, createdMediaIds));
        for (const a of assets) {
          await deleteStorageObject({
            visibility: a.bucketVisibility === "private" ? "private" : "public",
            storageKey: a.storageKey,
          });
        }
        await db.delete(mediaAssets).where(inArray(mediaAssets.id, createdMediaIds));
      }
      if (createdUserIds.length > 0) {
        await db.delete(auditLogs).where(inArray(auditLogs.userId, createdUserIds));
        await db.delete(session).where(inArray(session.userId, createdUserIds));
        await db.delete(account).where(inArray(account.userId, createdUserIds));
        await db.delete(user).where(inArray(user.id, createdUserIds));
      }
      await db.delete(rateLimit);
    });

    it("throws a clear StorageConfigError in real production when R2 env vars are missing, and uses local fallback in dev/test/CI", () => {
      expect(() => resolveR2Config({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toThrow(
        StorageConfigError,
      );

      const localResolved = resolveR2Config({ NODE_ENV: "test" } as NodeJS.ProcessEnv);
      expect(localResolved.mode).toBe("local");

      const ciResolved = resolveR2Config({
        NODE_ENV: "production",
        CI: "true",
      } as NodeJS.ProcessEnv);
      expect(ciResolved.mode).toBe("local");
    });

    it("rejects cross-origin POST requests with 403 across upload, presign, and confirm endpoints", async () => {
      const tinyPdf = new File(
        [Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF")],
        "test.pdf",
        {
          type: "application/pdf",
        },
      );

      const uploadRes = await uploadPost(
        makeUploadRequest(tinyPdf, { cookie: adminCookie, origin: "https://evil.example" }),
      );
      expect(uploadRes.status).toBe(403);

      const presignRes = await presignPost(
        new Request("http://localhost:3000/api/admin/media/presign", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: adminCookie,
            origin: "https://evil.example",
          },
          body: JSON.stringify({ sizeBytes: 1024 }),
        }),
      );
      expect(presignRes.status).toBe(403);

      const confirmRes = await confirmPost(
        new Request("http://localhost:3000/api/admin/media/confirm", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: adminCookie,
            origin: "https://evil.example",
          },
          body: JSON.stringify({ uploadToken: "fake.token" }),
        }),
      );
      expect(confirmRes.status).toBe(403);
    });

    it("rejects SVG uploads, spoofed magic bytes, > 4 MB files, and pixel-limit bombs", async () => {
      // 1. SVG rejected (no SVG uploads accepted)
      const svgFile = new File(
        [
          Buffer.from(
            '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>',
          ),
        ],
        "logo.svg",
        { type: "image/svg+xml" },
      );
      const svgRes = await uploadPost(makeUploadRequest(svgFile, { cookie: adminCookie }));
      expect(svgRes.status).toBe(400);

      // 2. Spoofed PNG (plain text with image/png MIME) rejected
      const spoofFile = new File([Buffer.from("not actually a png file")], "fake.png", {
        type: "image/png",
      });
      const spoofRes = await uploadPost(makeUploadRequest(spoofFile, { cookie: adminCookie }));
      expect(spoofRes.status).toBe(400);

      // 3. > 4 MB file rejected
      const oversizedBuf = Buffer.alloc(MAX_PROXY_UPLOAD_BYTES + 1024, 0x20);
      oversizedBuf.write("%PDF-1.4", 0, "ascii");
      const bigFile = new File([oversizedBuf], "too-big.pdf", { type: "application/pdf" });
      const bigRes = await uploadPost(makeUploadRequest(bigFile, { cookie: adminCookie }));
      expect(bigRes.status).toBe(400);

      // 4. Pixel limit enforced by sharp processor
      const samplePng = await sharp({
        create: { width: 40, height: 40, channels: 3, background: { r: 10, g: 20, b: 30 } },
      })
        .png()
        .toBuffer();

      await expect(processRasterImage(samplePng, { maxPixels: 100 })).rejects.toMatchObject({
        name: "MediaValidationError",
        code: "IMAGE_PIXEL_LIMIT_EXCEEDED",
      } satisfies Partial<MediaValidationError>);
    });

    it("re-encodes JPEG to WebP, strips EXIF metadata, and stores public URL", async () => {
      const jpegWithExif = await sharp({
        create: { width: 120, height: 80, channels: 3, background: { r: 20, g: 45, b: 73 } },
      })
        .jpeg()
        .withMetadata({ exif: { IFD0: { Make: "SecretGPSCamera" } } })
        .toBuffer();

      const inputMeta = await sharp(jpegWithExif).metadata();
      expect(inputMeta.exif).toBeDefined();

      const file = new File([new Uint8Array(jpegWithExif)], "site-photo.jpg", {
        type: "image/jpeg",
      });
      const res = await uploadPost(
        makeUploadRequest(file, {
          cookie: editorCookie,
          altAr: "صورة موقع",
          altEn: "Site photo",
        }),
      );
      expect(res.status).toBe(201);
      const body = (await res.json()) as {
        asset: {
          id: string;
          storageKey: string;
          bucketVisibility: string;
          publicUrl: string | null;
          mimeType: string;
          width: number;
          height: number;
        };
      };
      createdMediaIds.push(body.asset.id);

      expect(body.asset.bucketVisibility).toBe("public");
      expect(body.asset.publicUrl).toBeTruthy();
      expect(body.asset.mimeType).toBe("image/webp");
      expect(body.asset.width).toBe(120);
      expect(body.asset.height).toBe(80);

      // Inspect stored WebP bytes and confirm EXIF metadata was stripped
      const storedBytes = await getStorageObjectBuffer({
        visibility: "public",
        storageKey: body.asset.storageKey,
      });
      const outMeta = await sharp(storedBytes).metadata();
      expect(outMeta.format).toBe("webp");
      expect(outMeta.exif).toBeUndefined();

      // Public assets MUST NOT be served by /api/admin/attachments/[id] (private files only)
      const attachRes = await attachmentGet(
        new Request(`http://localhost:3000/api/admin/attachments/${body.asset.id}`, {
          headers: { cookie: adminCookie },
        }),
        { params: Promise.resolve({ id: body.asset.id }) },
      );
      expect(attachRes.status).toBe(404);
    });

    it("stores new PDFs as private by default, serves them only to authenticated admin/editor with audit log, and allows explicit admin-only publication", async () => {
      const pdfBytes = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF");
      const pdfFile = new File([pdfBytes], "cv.pdf", { type: "application/pdf" });

      // Even if visibility="public" is passed, new PDFs MUST be stored private
      const uploadRes = await uploadPost(
        makeUploadRequest(pdfFile, { cookie: editorCookie, visibility: "public" }),
      );
      expect(uploadRes.status).toBe(201);
      const { asset } = (await uploadRes.json()) as {
        asset: { id: string; bucketVisibility: string; publicUrl: string | null; mimeType: string };
      };
      createdMediaIds.push(asset.id);

      expect(asset.bucketVisibility).toBe("private");
      expect(asset.publicUrl).toBeNull();
      expect(asset.mimeType).toBe("application/pdf");

      // 1. Unauthenticated download -> 401
      const unauthRes = await attachmentGet(
        new Request(`http://localhost:3000/api/admin/attachments/${asset.id}`),
        { params: Promise.resolve({ id: asset.id }) },
      );
      expect(unauthRes.status).toBe(401);

      // 2. Deactivated user download -> 401
      const inactiveRes = await attachmentGet(
        new Request(`http://localhost:3000/api/admin/attachments/${asset.id}`, {
          headers: { cookie: inactiveCookie },
        }),
        { params: Promise.resolve({ id: asset.id }) },
      );
      expect(inactiveRes.status).toBe(401);

      // 3. Editor download succeeds (per plan.md §6) with attachment + nosniff headers & audit log
      const editorRes = await attachmentGet(
        new Request(`http://localhost:3000/api/admin/attachments/${asset.id}`, {
          headers: { cookie: editorCookie },
        }),
        { params: Promise.resolve({ id: asset.id }) },
      );
      expect(editorRes.status).toBe(200);
      expect(editorRes.headers.get("content-disposition")).toContain("attachment");
      expect(editorRes.headers.get("x-content-type-options")).toBe("nosniff");
      expect(Buffer.from(await editorRes.arrayBuffer()).toString("utf8")).toContain("%PDF-1.4");

      const dlLogs = await db
        .select()
        .from(auditLogs)
        .where(and(eq(auditLogs.entityId, asset.id), eq(auditLogs.action, "download_cv")));
      expect(dlLogs.length).toBeGreaterThanOrEqual(1);

      // 4. Editor cannot explicitly publish PDF -> 403
      await expect(
        publishPrivatePdf({ id: asset.id, headers: new Headers({ cookie: editorCookie }) }),
      ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN_ROLE" } satisfies Partial<AuthError>);

      // 5. Admin explicitly publishes PDF -> moves to public bucket with publicUrl
      const published = await publishPrivatePdf({
        id: asset.id,
        headers: new Headers({ cookie: adminCookie }),
      });
      expect(published.bucketVisibility).toBe("public");
      expect(published.publicUrl).toBeTruthy();

      // Once public, /api/admin/attachments/[id] no longer serves it (private files only)
      const afterPubRes = await attachmentGet(
        new Request(`http://localhost:3000/api/admin/attachments/${asset.id}`, {
          headers: { cookie: adminCookie },
        }),
        { params: Promise.resolve({ id: asset.id }) },
      );
      expect(afterPubRes.status).toBe(404);
    });

    it("enforces server-chosen keys on presign, deletes invalid stored objects on confirm, and rejects arbitrary tokens", async () => {
      // Editor denied presign -> 403
      const editorPresign = await presignPost(
        new Request("http://localhost:3000/api/admin/media/presign", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: editorCookie,
            origin: "http://localhost:3000",
          },
          body: JSON.stringify({ sizeBytes: 1024 }),
        }),
      );
      expect(editorPresign.status).toBe(403);

      // Tampered / arbitrary uploadToken rejected -> 400
      const badTokenRes = await confirmPost(
        new Request("http://localhost:3000/api/admin/media/confirm", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: adminCookie,
            origin: "http://localhost:3000",
          },
          body: JSON.stringify({ uploadToken: "arbitrary.tamperedtoken" }),
        }),
      );
      expect(badTokenRes.status).toBe(400);

      // Admin presign #1 -> upload INVALID (non-PDF) bytes -> confirm MUST delete object and return 400
      const p1 = await presignPost(
        new Request("http://localhost:3000/api/admin/media/presign", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: adminCookie,
            origin: "http://localhost:3000",
          },
          body: JSON.stringify({ sizeBytes: 512 }),
        }),
      );
      expect(p1.status).toBe(200);
      const p1Data = (await p1.json()) as {
        storageKey: string;
        bucketVisibility: string;
        uploadToken: string;
      };
      expect(p1Data.bucketVisibility).toBe("private");
      expect(p1Data.storageKey.startsWith("private/")).toBe(true);

      await putStorageObject({
        visibility: "private",
        storageKey: p1Data.storageKey,
        body: Buffer.from("<html>not a pdf</html>"),
        contentType: "application/pdf",
      });

      const invalidConfirm = await confirmPost(
        new Request("http://localhost:3000/api/admin/media/confirm", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: adminCookie,
            origin: "http://localhost:3000",
          },
          body: JSON.stringify({ uploadToken: p1Data.uploadToken }),
        }),
      );
      expect(invalidConfirm.status).toBe(400);

      // Verify invalid object was deleted from storage
      await expect(
        getStorageObjectBuffer({ visibility: "private", storageKey: p1Data.storageKey }),
      ).rejects.toBeInstanceOf(StorageNotFoundError);

      // Admin presign #2 -> upload VALID PDF -> confirm succeeds
      const validPdf = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF");
      const p2 = await presignPost(
        new Request("http://localhost:3000/api/admin/media/presign", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: adminCookie,
            origin: "http://localhost:3000",
          },
          body: JSON.stringify({ sizeBytes: validPdf.byteLength + 100 }),
        }),
      );
      expect(p2.status).toBe(200);
      const p2Data = (await p2.json()) as { storageKey: string; uploadToken: string };

      await putStorageObject({
        visibility: "private",
        storageKey: p2Data.storageKey,
        body: validPdf,
        contentType: "application/pdf",
      });

      const validConfirm = await confirmPost(
        new Request("http://localhost:3000/api/admin/media/confirm", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: adminCookie,
            origin: "http://localhost:3000",
          },
          body: JSON.stringify({
            uploadToken: p2Data.uploadToken,
            altAr: "ملف الشركة",
            altEn: "Company Profile PDF",
          }),
        }),
      );
      expect(validConfirm.status).toBe(201);
      const confirmed = (await validConfirm.json()) as {
        asset: {
          id: string;
          bucketVisibility: string;
          publicUrl: string | null;
          sizeBytes: number;
        };
      };
      createdMediaIds.push(confirmed.asset.id);
      expect(confirmed.asset.bucketVisibility).toBe("private");
      expect(confirmed.asset.publicUrl).toBeNull();
      expect(confirmed.asset.sizeBytes).toBe(validPdf.byteLength);
    });

    it("blocks deleting media still referenced by any record, and allows admin delete once unreferenced", async () => {
      const pngBytes = await sharp({
        create: { width: 32, height: 32, channels: 3, background: { r: 100, g: 120, b: 140 } },
      })
        .png()
        .toBuffer();

      const uploadRes = await uploadPost(
        makeUploadRequest(new File([new Uint8Array(pngBytes)], "ref.png", { type: "image/png" }), {
          cookie: adminCookie,
        }),
      );
      expect(uploadRes.status).toBe(201);
      const { asset } = (await uploadRes.json()) as { asset: { id: string; storageKey: string } };
      createdMediaIds.push(asset.id);

      // Attach media to a gallery_items row
      const [galleryRow] = await db
        .insert(galleryItems)
        .values({
          mediaId: asset.id,
          category: "general",
          titleAr: "صورة مرجعية",
          titleEn: "Referenced photo",
          publicationStatus: "draft",
        })
        .returning();
      createdGalleryIds.push(galleryRow!.id);

      // Editor cannot delete -> 403
      await expect(
        deleteMediaAsset({ id: asset.id, headers: new Headers({ cookie: editorCookie }) }),
      ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN_ROLE" } satisfies Partial<AuthError>);

      // Admin CANNOT delete while referenced -> 409 MEDIA_IN_USE
      await expect(
        deleteMediaAsset({ id: asset.id, headers: new Headers({ cookie: adminCookie }) }),
      ).rejects.toMatchObject({
        name: "MediaInUseError",
        status: 409,
        code: "MEDIA_IN_USE",
        references: ["gallery_items"],
      } satisfies Partial<MediaInUseError>);

      // Remove reference -> Admin delete succeeds and removes stored object
      await db.delete(galleryItems).where(eq(galleryItems.id, galleryRow!.id));
      const delRes = await deleteMediaAsset({
        id: asset.id,
        headers: new Headers({ cookie: adminCookie }),
      });
      expect(delRes.deletedId).toBe(asset.id);

      await expect(
        getStorageObjectBuffer({ visibility: "public", storageKey: asset.storageKey }),
      ).rejects.toBeInstanceOf(StorageNotFoundError);
    });

    it("rejects oversized multipart streams with 413 PAYLOAD_TOO_LARGE and deletes uploaded storage objects when DB insert fails", async () => {
      // 1. > 4.25 MB stream aborted incrementally with 413 PAYLOAD_TOO_LARGE
      const hugeBuf = Buffer.alloc(MAX_PROXY_UPLOAD_BYTES + 300 * 1024, 0x20);
      hugeBuf.write("%PDF-1.4", 0, "ascii");
      const hugeFile = new File([hugeBuf], "huge.pdf", { type: "application/pdf" });
      const hugeRes = await uploadPost(makeUploadRequest(hugeFile, { cookie: adminCookie }));
      expect(hugeRes.status).toBe(413);
      const hugeBody = (await hugeRes.json()) as { code: string };
      expect(hugeBody.code).toBe("PAYLOAD_TOO_LARGE");

      // 2. DB insert failure cleans up the already-uploaded storage object
      const publicDir = path.resolve(process.cwd(), ".local-storage", "public", "public");
      const beforeFiles = new Set(await fs.readdir(publicDir).catch(() => []));

      const pngBytes = await sharp({
        create: { width: 24, height: 24, channels: 3, background: { r: 20, g: 45, b: 73 } },
      })
        .png()
        .toBuffer();

      const txSpy = vi
        .spyOn(db, "transaction")
        .mockRejectedValueOnce(new Error("Simulated DB down"));
      try {
        const failRes = await uploadPost(
          makeUploadRequest(
            new File([new Uint8Array(pngBytes)], "rollback.png", { type: "image/png" }),
            {
              cookie: adminCookie,
            },
          ),
        );
        expect(failRes.status).toBe(500);
      } finally {
        txSpy.mockRestore();
      }

      const afterFiles = await fs.readdir(publicDir).catch(() => []);
      const orphaned = afterFiles.filter((f) => !beforeFiles.has(f));
      expect(orphaned).toHaveLength(0);
    });
  },
);
