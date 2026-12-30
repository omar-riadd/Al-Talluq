import crypto from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as exportCsvRoute } from "@/app/api/admin/inquiries/export/route";
import { POST as confirmPost } from "@/app/api/admin/media/confirm/route";
import { POST as presignPost } from "@/app/api/admin/media/presign/route";
import { db, pool } from "@/db";
import { account, rateLimit, session, user, verification } from "@/db/schema/auth";
import { services } from "@/db/schema/cms";
import { mediaAssets } from "@/db/schema/media";
import { auditLogs, inquiries } from "@/db/schema/ops";
import { createAdminService } from "@/lib/admin/cms-service";
import { eraseAdminInquiryPdpl } from "@/lib/admin/inquiries-service";
import { deleteMediaAsset, makeMediaPrivate, publishPrivatePdf } from "@/lib/admin/media-service";
import {
  resetAdminUserPassword,
  resetAdminUserTwoFactor,
  updateAdminUser,
} from "@/lib/admin/users-service";
import { auth } from "@/lib/auth";
import { getPgErrorCode, PG_UNIQUE_VIOLATION } from "@/lib/db/pg-error";
import { getStorageObjectBuffer, putStorageObject, StorageNotFoundError } from "@/lib/storage/r2";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const runId = crypto.randomBytes(5).toString("hex");
const password = `Local-${crypto.randomBytes(9).toString("base64url")}`;
const userIds: string[] = [];
const mediaIds: string[] = [];
const inquiryIds: string[] = [];

function authRequest(path: string, body: unknown, headers: Record<string, string> = {}) {
  return auth.handler(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin,
        "cf-connecting-ip": `198.18.${crypto.randomInt(256)}.${crypto.randomInt(1, 255)}`,
        ...headers,
      },
      body: JSON.stringify(body),
    }),
  );
}

async function createStaff(role: "admin" | "editor") {
  const id = crypto.randomUUID();
  const email = `${role}-${id.slice(0, 8)}-${runId}@test.local`;
  await db.insert(user).values({ id, name: `Test ${role}`, email, emailVerified: true, role });
  await db.insert(account).values({
    id: crypto.randomUUID(),
    userId: id,
    accountId: id,
    providerId: "credential",
    password: await hashPassword(password),
  });
  userIds.push(id);
  return { id, email };
}

async function signIn(email: string): Promise<Headers> {
  const res = await authRequest("/sign-in/email", { email, password });
  expect(res.status).toBe(200);
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  return new Headers({ cookie, origin: "http://localhost:3000" });
}

async function createCvInquiry(visibility: "public" | "private") {
  const storageKey = `${visibility}/${crypto.randomUUID()}.pdf`;
  const body = Buffer.from("%PDF-1.4\n% synthetic CV\n%%EOF");
  const { publicUrl } = await putStorageObject({
    visibility,
    storageKey,
    contentType: "application/pdf",
    body,
  });
  const [media] = await db
    .insert(mediaAssets)
    .values({
      storageKey,
      bucketVisibility: visibility,
      publicUrl,
      mimeType: "application/pdf",
      sizeBytes: body.byteLength,
      sourceOrigin: "attachment",
    })
    .returning();
  mediaIds.push(media!.id);
  const [inquiry] = await db
    .insert(inquiries)
    .values({
      inquiryType: "career",
      fullName: "Synthetic Applicant",
      phone: "+968 90000000",
      message: "Synthetic application message",
      attachmentMediaId: media!.id,
      consentAcceptedAt: new Date(),
      consentVersion: "v1.1",
    })
    .returning();
  inquiryIds.push(inquiry!.id);
  return { media: media!, inquiry: inquiry! };
}

describe.skipIf(!hasDatabase)("security hardening", () => {
  let adminHeaders: Headers;

  beforeAll(async () => {
    const admin = await createStaff("admin");
    adminHeaders = await signIn(admin.email);
    await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, admin.id));
  });

  afterAll(async () => {
    await db.delete(inquiries).where(inArray(inquiries.id, inquiryIds));
    await db.delete(mediaAssets).where(inArray(mediaAssets.id, mediaIds));
    await db.delete(services).where(like(services.slug, `%${runId}`));
    await db.delete(auditLogs).where(inArray(auditLogs.userId, userIds));
    await db.delete(verification).where(inArray(verification.value, userIds));
    await db.delete(session).where(inArray(session.userId, userIds));
    await db.delete(account).where(inArray(account.userId, userIds));
    await db.delete(user).where(inArray(user.id, userIds));
    await db.delete(rateLimit);
    await pool.end();
  });

  it("limits password guesses sent at the same moment, not only one by one", async () => {
    const editor = await createStaff("editor");
    const ip = "198.18.255.1";
    const responses = await Promise.all(
      Array.from({ length: 40 }, () =>
        authRequest(
          "/sign-in/email",
          { email: editor.email, password: "wrong-password-value" },
          { "cf-connecting-ip": ip },
        ),
      ),
    );
    const guesses = responses.filter((r) => r.status === 401).length;
    expect(guesses).toBeGreaterThan(0);
    expect(guesses).toBeLessThanOrEqual(10);
    expect(responses.filter((r) => r.status === 429)).toHaveLength(40 - guesses);

    const rows = await db
      .select()
      .from(rateLimit)
      .where(like(rateLimit.key, `%${ip}%`));
    expect(rows).toHaveLength(1);
  });

  it("applies the 12-character rule to the raw change-password endpoint", async () => {
    const editor = await createStaff("editor");
    const headers = await signIn(editor.email);
    const res = await authRequest(
      "/change-password",
      { currentPassword: password, newPassword: "tenchars10" },
      { cookie: headers.get("cookie")! },
    );
    expect(res.status).toBe(400);
  });

  it("forgets remembered devices on every credential reset", async () => {
    const actions: Array<(id: string) => Promise<unknown>> = [
      (id) => resetAdminUserTwoFactor(id, { headers: adminHeaders }),
      (id) =>
        resetAdminUserPassword(
          id,
          { temporaryPassword: `Temp-${crypto.randomUUID()}` },
          { headers: adminHeaders },
        ),
      (id) => updateAdminUser(id, { role: "editor", isActive: false }, { headers: adminHeaders }),
    ];
    const bystander = await createStaff("editor");
    const remember = (userId: string) =>
      db.insert(verification).values({
        id: crypto.randomUUID(),
        identifier: `trust-device-${crypto.randomUUID()}`,
        value: userId,
        expiresAt: new Date(Date.now() + 86_400_000),
      });
    await remember(bystander.id);

    for (const action of actions) {
      const target = await createStaff("editor");
      await remember(target.id);
      await action(target.id);
      expect(
        await db.select().from(verification).where(eq(verification.value, target.id)),
      ).toHaveLength(0);
    }
    expect(
      await db.select().from(verification).where(eq(verification.value, bystander.id)),
    ).toHaveLength(1);
  });

  it("never publishes a file sent by an applicant", async () => {
    const { media } = await createCvInquiry("private");
    await expect(publishPrivatePdf({ id: media.id, headers: adminHeaders })).rejects.toMatchObject({
      code: "MEDIA_INVALID_STATE",
    });

    const [after] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, media.id));
    expect(after!.bucketVisibility).toBe("private");
    expect(after!.publicUrl).toBeNull();
  });

  it("erases the CV even if it had become public", async () => {
    const { media, inquiry } = await createCvInquiry("public");
    const tombstones: string[] = [];
    const result = await eraseAdminInquiryPdpl(inquiry.id, {
      headers: adminHeaders,
      writeTombstone: async (t) => {
        tombstones.push(String(t.attachmentMediaId));
        return { storageKey: "unit" };
      },
    });
    expect(result.deletedAttachment).toBe(true);
    expect(tombstones).toEqual([media.id]);
    expect(await db.select().from(mediaAssets).where(eq(mediaAssets.id, media.id))).toHaveLength(0);
    await expect(
      getStorageObjectBuffer({ visibility: "public", storageKey: media.storageKey }),
    ).rejects.toBeInstanceOf(StorageNotFoundError);
  });

  it("moves and deletes media without leaving copies behind", async () => {
    const storageKey = `public/${crypto.randomUUID()}.webp`;
    const { publicUrl } = await putStorageObject({
      visibility: "public",
      storageKey,
      contentType: "image/webp",
      body: Buffer.from("synthetic"),
    });
    const [media] = await db
      .insert(mediaAssets)
      .values({ storageKey, publicUrl, mimeType: "image/webp", sizeBytes: 9 })
      .returning();
    mediaIds.push(media!.id);

    const moved = await makeMediaPrivate({ id: media!.id, headers: adminHeaders });
    await expect(
      getStorageObjectBuffer({ visibility: "public", storageKey }),
    ).rejects.toBeInstanceOf(StorageNotFoundError);

    await deleteMediaAsset({ id: media!.id, headers: adminHeaders });
    await expect(
      getStorageObjectBuffer({ visibility: "private", storageKey: moved.storageKey }),
    ).rejects.toBeInstanceOf(StorageNotFoundError);
  });

  it("recognises a duplicate slug so staff see a useful message", async () => {
    const input = {
      slug: `dup-${runId}`,
      pillarCode: "test",
      titleAr: "خدمة",
      titleEn: "Service",
      publicationStatus: "draft",
    } as Parameters<typeof createAdminService>[0];
    await createAdminService(input, { headers: adminHeaders });
    const err = await createAdminService(input, { headers: adminHeaders }).catch((e) => e);
    expect(getPgErrorCode(err)).toBe(PG_UNIQUE_VIOLATION);
  });

  it("exports a CSV that Excel opens with readable Arabic", async () => {
    const res = await exportCsvRoute(
      new Request("http://localhost:3000/api/admin/inquiries/export", { headers: adminHeaders }),
    );
    expect(res.status).toBe(200);
    const bytes = Buffer.from(await res.arrayBuffer());
    expect(bytes.subarray(0, 3).toString("hex")).toBe("efbbbf");
  });

  it("answers broken JSON on admin upload endpoints with 400", async () => {
    for (const handler of [presignPost, confirmPost]) {
      const res = await handler(
        new Request("http://localhost:3000/api/admin/media/x", {
          method: "POST",
          headers: { cookie: adminHeaders.get("cookie")!, "content-type": "application/json" },
          body: "{broken",
        }),
      );
      expect(res.status).toBe(400);
    }
  });
});
