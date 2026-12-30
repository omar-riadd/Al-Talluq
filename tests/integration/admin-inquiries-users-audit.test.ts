import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "better-auth/crypto";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as exportCsvRoute } from "@/app/api/admin/inquiries/export/route";
import { db } from "@/db";
import { account, rateLimit, session, twoFactor, user } from "@/db/schema/auth";
import { mediaAssets } from "@/db/schema/media";
import { auditLogs, inquiries } from "@/db/schema/ops";
import { runSeed } from "@/db/seed";
import { listAdminAuditLogs } from "@/lib/admin/audit-service";
import {
  countExpiredArchivedCvs,
  eraseAdminInquiryPdpl,
  exportAdminInquiriesCsv,
  listAdminInquiries,
  purgeExpiredArchivedCvs,
  StorageDeletionError,
  updateAdminInquiry,
} from "@/lib/admin/inquiries-service";
import {
  changeOwnPassword,
  createAdminUser,
  listAdminUsers,
  resetAdminUserPassword,
  resetAdminUserTwoFactor,
  updateAdminUser,
  UserManagementError,
} from "@/lib/admin/users-service";
import { auth } from "@/lib/auth";
import { AuthError, requireAuth } from "@/lib/auth-guard";
import {
  buildErasureTombstoneKey,
  deleteStorageObject,
  getStorageObjectBuffer,
  putErasureTombstone,
  putStorageObject,
} from "@/lib/storage/r2";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const runId = crypto.randomBytes(5).toString("hex");
const createdUserIds: string[] = [];
const createdInquiryIds: string[] = [];
const createdMediaIds: string[] = [];
const createdTombstoneKeys: string[] = [];
const deactivatedPreexistingAdminIds: string[] = [];

async function createSeededStaff(params: {
  email: string;
  password: string;
  role: "admin" | "editor";
  twoFactorEnabled?: boolean;
}) {
  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(params.password);
  await db.insert(user).values({
    id: userId,
    name: `Fake Staff ${params.role} ${runId}`,
    email: params.email,
    emailVerified: true,
    role: params.role,
    isActive: true,
    twoFactorEnabled: false,
    mustChangePassword: false,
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

async function createFakePrivateCv() {
  const storageKey = `private/${crypto.randomUUID()}.pdf`;
  const fakePdf = Buffer.from("%PDF-1.4\n% Fake synthetic test CV\n%%EOF");
  await putStorageObject({
    visibility: "private",
    storageKey,
    contentType: "application/pdf",
    body: fakePdf,
  });
  const [media] = await db
    .insert(mediaAssets)
    .values({
      storageKey,
      bucketVisibility: "private",
      publicUrl: null,
      mimeType: "application/pdf",
      sizeBytes: fakePdf.byteLength,
      altAr: "سيرة ذاتية تجريبية",
      altEn: "Fake test CV",
      sourceOrigin: "attachment",
    })
    .returning();
  createdMediaIds.push(media!.id);
  return media!;
}

async function createFakeInquiry(overrides: Partial<typeof inquiries.$inferInsert> = {}) {
  const [row] = await db
    .insert(inquiries)
    .values({
      inquiryType: "career",
      locale: "en",
      fullName: `Jane Test ${runId}`,
      companyName: "Synthetic Test Corp",
      phone: "+968 9000 0001",
      email: `fake-applicant-${runId}@example.invalid`,
      subjectOrCategory: "Fake Site Engineer Application",
      message: "Synthetic test inquiry message only.",
      consentAcceptedAt: new Date(),
      consentVersion: "v1.0",
      status: "new",
      internalNotes: "",
      ...overrides,
    })
    .returning();
  createdInquiryIds.push(row!.id);
  return row!;
}

describe.skipIf(!hasDatabase)(
  "Step 4.5 — Inquiries (PDPL, 12m Purge, CSV), Users (Last-Admin, Resets, First-Login), Audit Logs",
  () => {
    let adminAId: string;
    let adminAHeaders: Headers;
    let editorHeaders: Headers;

    beforeAll(async () => {
      await runSeed(process.env.DATABASE_URL!);

      const adminEmail = `step45-admin-${runId}@example.invalid`;
      const editorEmail = `step45-editor-${runId}@example.invalid`;
      const password = "TestAdminPassword!2026#";

      adminAId = await createSeededStaff({ email: adminEmail, password, role: "admin" });
      await createSeededStaff({ email: editorEmail, password, role: "editor" });

      const adminCookie = await signInCookie(adminEmail, password);
      const editorCookie = await signInCookie(editorEmail, password);
      await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, adminAId));

      adminAHeaders = new Headers({ cookie: adminCookie });
      editorHeaders = new Headers({ cookie: editorCookie });
    });

    afterAll(async () => {
      if (deactivatedPreexistingAdminIds.length > 0) {
        await db
          .update(user)
          .set({ isActive: true })
          .where(inArray(user.id, deactivatedPreexistingAdminIds));
      }
      if (createdInquiryIds.length > 0) {
        await db.delete(inquiries).where(inArray(inquiries.id, createdInquiryIds));
      }
      if (createdMediaIds.length > 0) {
        const rows = await db
          .select()
          .from(mediaAssets)
          .where(inArray(mediaAssets.id, createdMediaIds));
        await db.delete(mediaAssets).where(inArray(mediaAssets.id, createdMediaIds));
        for (const m of rows) {
          await deleteStorageObject({
            visibility: m.bucketVisibility as "public" | "private",
            storageKey: m.storageKey,
          }).catch(() => {});
        }
      }
      if (createdUserIds.length > 0) {
        await db.delete(auditLogs).where(inArray(auditLogs.userId, createdUserIds));
        await db.delete(twoFactor).where(inArray(twoFactor.userId, createdUserIds));
        await db.delete(session).where(inArray(session.userId, createdUserIds));
        await db.delete(account).where(inArray(account.userId, createdUserIds));
        await db.delete(user).where(inArray(user.id, createdUserIds));
      }
      for (const tombstoneKey of createdTombstoneKeys) {
        const localPath = path.resolve(process.cwd(), ".local-storage", "private", tombstoneKey);
        await fs.unlink(localPath).catch(() => {});
      }
      await db.delete(rateLimit);
    });

    // -----------------------------------------------------------------
    // 1. RBAC + Formula-Safe CSV Export Route
    // -----------------------------------------------------------------
    it("enforces admin-only CSV export with formula neutralization and blocks editor (403) & unauthenticated (401)", async () => {
      const fakeInq = await createFakeInquiry({
        fullName: `=HYPERLINK("https://evil.invalid","Click")`,
        phone: "+96890001111",
        internalNotes: "@SUM(1+1)",
      });

      // Unauthenticated -> 401
      const unauthRes = await exportCsvRoute(
        new Request("http://localhost:3000/api/admin/inquiries/export"),
      );
      expect(unauthRes.status).toBe(401);

      // Editor -> 403
      const editorRes = await exportCsvRoute(
        new Request("http://localhost:3000/api/admin/inquiries/export", { headers: editorHeaders }),
      );
      expect(editorRes.status).toBe(403);

      // Editor blocked from users & audit logs
      await expect(listAdminUsers({ headers: editorHeaders })).rejects.toMatchObject({
        status: 403,
      });
      await expect(listAdminAuditLogs({}, { headers: editorHeaders })).rejects.toMatchObject({
        status: 403,
      });

      // Admin -> 200 formula-safe CSV
      const adminRes = await exportCsvRoute(
        new Request("http://localhost:3000/api/admin/inquiries/export", { headers: adminAHeaders }),
      );
      expect(adminRes.status).toBe(200);
      expect(adminRes.headers.get("content-type")).toContain("text/csv");
      expect(adminRes.headers.get("x-content-type-options")).toBe("nosniff");
      const csvText = await adminRes.text();
      expect(csvText).toContain(`"'=HYPERLINK(""https://evil.invalid"",""Click"")"`);
      expect(csvText).toContain("'+96890001111");
      expect(csvText).toContain("'@SUM(1+1)");

      // Editor CAN list and update inquiry status/notes
      const list = await listAdminInquiries({ inquiryType: "career" }, { headers: editorHeaders });
      expect(list.some((r) => r.id === fakeInq.id)).toBe(true);
      const updated = await updateAdminInquiry(
        fakeInq.id,
        { status: "in_review", internalNotes: "Fake reviewer note" },
        { headers: editorHeaders },
      );
      expect(updated.status).toBe("in_review");
      expect(updated.archivedAt).toBeNull();

      // Direct service export also works for admin
      const directExport = await exportAdminInquiriesCsv({}, { headers: adminAHeaders });
      expect(directExport.rowCount).toBeGreaterThanOrEqual(1);
    });

    // -----------------------------------------------------------------
    // 2. Addition #1 & #2 — Tombstone-first PDPL erasure fails safely on R2 error AND scrubs notes & earlier audit entries
    // -----------------------------------------------------------------
    it("writes off-PC erasure tombstone before CV delete & DB commit, fails safely on R2 error, and scrubs PII", async () => {
      const cv = await createFakePrivateCv();
      const fakePiiEmail = `erasure-subject-${runId}@example.invalid`;
      const inq = await createFakeInquiry({
        fullName: `Erasure Subject ${runId}`,
        email: fakePiiEmail,
        internalNotes: `Private note containing ${fakePiiEmail}`,
        attachmentMediaId: cv.id,
      });

      // Simulate earlier audit entries containing personal data on both inquiry & CV
      await db.insert(auditLogs).values([
        {
          userId: adminAId,
          action: "update",
          entityType: "inquiries",
          entityId: inq.id,
          summary: `Legacy note mentioning ${fakePiiEmail}`,
        },
        {
          userId: adminAId,
          action: "download_cv",
          entityType: "media_assets",
          entityId: cv.id,
          summary: `Downloaded CV for ${fakePiiEmail}`,
        },
      ]);

      // Editor cannot erase
      await expect(eraseAdminInquiryPdpl(inq.id, { headers: editorHeaders })).rejects.toMatchObject(
        { status: 403 },
      );

      // Simulate tombstone write failure -> MUST abort BEFORE deleting CV or touching DB
      let deleteCalledWhenTombstoneFailed = false;
      await expect(
        eraseAdminInquiryPdpl(inq.id, {
          headers: adminAHeaders,
          writeTombstone: async () => {
            throw new Error("Simulated R2 tombstone write outage");
          },
          deleteObject: async () => {
            deleteCalledWhenTombstoneFailed = true;
          },
        }),
      ).rejects.toBeInstanceOf(StorageDeletionError);
      expect(deleteCalledWhenTombstoneFailed).toBe(false);

      // Simulate R2 CV deletion failure -> MUST throw StorageDeletionError and preserve DB rows for safe retry
      const failSteps: string[] = [];
      await expect(
        eraseAdminInquiryPdpl(inq.id, {
          headers: adminAHeaders,
          writeTombstone: async (t) => {
            failSteps.push("tombstone");
            return { storageKey: buildErasureTombstoneKey(t) };
          },
          deleteObject: async () => {
            failSteps.push("delete_cv");
            throw new Error("Simulated R2 outage");
          },
        }),
      ).rejects.toBeInstanceOf(StorageDeletionError);
      expect(failSteps).toEqual(["tombstone", "delete_cv"]);

      // Inquiry and media asset MUST still exist so retry is safe
      const [stillThere] = await db.select().from(inquiries).where(eq(inquiries.id, inq.id));
      expect(stillThere).toBeDefined();
      const [cvStillThere] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, cv.id));
      expect(cvStillThere).toBeDefined();

      // Now retry with real storage adapters while recording exact call order
      const successSteps: string[] = [];
      const expectedKey = `pdpl-erasures/inquiry-${inq.id.toLowerCase()}.json`;
      createdTombstoneKeys.push(expectedKey);

      const erased = await eraseAdminInquiryPdpl(inq.id, {
        headers: adminAHeaders,
        writeTombstone: async (tombstone) => {
          successSteps.push("tombstone");
          return putErasureTombstone(tombstone);
        },
        deleteObject: async (params) => {
          successSteps.push("delete_cv");
          return deleteStorageObject(params);
        },
      });
      expect(erased).toEqual({ erasedInquiryId: inq.id, deletedAttachment: true });
      expect(successSteps).toEqual(["tombstone", "delete_cv"]);

      // Verify written off-PC tombstone JSON exists and contains strictly PII-free metadata
      const tombstoneRaw = await fs.readFile(
        path.resolve(process.cwd(), ".local-storage", "private", expectedKey),
        "utf8",
      );
      expect(tombstoneRaw).not.toContain(fakePiiEmail);
      expect(tombstoneRaw).not.toContain("Erasure Subject");
      const tombstoneJson = JSON.parse(tombstoneRaw) as Record<string, unknown>;
      expect(Object.keys(tombstoneJson).sort()).toEqual([
        "attachmentMediaId",
        "erasedAt",
        "inquiryId",
        "kind",
      ]);
      expect(tombstoneJson.kind).toBe("inquiry_erasure");
      expect(tombstoneJson.inquiryId).toBe(inq.id.toLowerCase());
      expect(tombstoneJson.attachmentMediaId).toBe(cv.id.toLowerCase());

      // Inquiry & CV DB rows + R2 object are gone
      const [goneInq] = await db.select().from(inquiries).where(eq(inquiries.id, inq.id));
      expect(goneInq).toBeUndefined();
      const [goneCv] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, cv.id));
      expect(goneCv).toBeUndefined();
      await expect(
        getStorageObjectBuffer({ visibility: "private", storageKey: cv.storageKey }),
      ).rejects.toThrow();

      // Earlier audit entries MUST be scrubbed of personal data, and pdpl_erasure log must be PII-free
      const inquiryAuditRows = await db
        .select()
        .from(auditLogs)
        .where(and(eq(auditLogs.entityType, "inquiries"), eq(auditLogs.entityId, inq.id)));
      expect(inquiryAuditRows.length).toBeGreaterThanOrEqual(2);
      for (const log of inquiryAuditRows) {
        expect(log.summary ?? "").not.toContain(fakePiiEmail);
      }
      expect(inquiryAuditRows.some((l) => l.action === "pdpl_erasure")).toBe(true);

      const cvAuditRows = await db
        .select()
        .from(auditLogs)
        .where(and(eq(auditLogs.entityType, "media_assets"), eq(auditLogs.entityId, cv.id)));
      for (const log of cvAuditRows) {
        expect(log.summary ?? "").not.toContain(fakePiiEmail);
      }
    });

    // -----------------------------------------------------------------
    // 3. Addition #1 & #3 — 12-Month Archived CV Purge writes tombstones first & fails safely on R2 error
    // -----------------------------------------------------------------
    it("counts 12-month purge strictly from archivedAt, writes cv_purge tombstones before CV delete, and fails safely on R2 error", async () => {
      const now = new Date("2026-12-29T00:00:00.000Z");
      const eighteenMonthsAgo = new Date("2025-06-01T00:00:00.000Z");
      const sixMonthsAgo = new Date("2026-06-29T00:00:00.000Z");
      const thirteenMonthsAgo = new Date("2025-11-01T00:00:00.000Z");

      // Inquiry A: created 18m ago, but archived only 6m ago -> MUST NOT be purged
      const cvRecentArchive = await createFakePrivateCv();
      const recentArchived = await createFakeInquiry({
        status: "archived",
        createdAt: eighteenMonthsAgo,
        archivedAt: sixMonthsAgo,
        attachmentMediaId: cvRecentArchive.id,
      });

      // Inquiry B: archived 13m ago -> MUST be counted and purged
      const cvExpiredArchive = await createFakePrivateCv();
      const expiredArchived = await createFakeInquiry({
        status: "archived",
        createdAt: eighteenMonthsAgo,
        archivedAt: thirteenMonthsAgo,
        attachmentMediaId: cvExpiredArchive.id,
      });

      const countBefore = await countExpiredArchivedCvs({ now, headers: adminAHeaders });
      expect(countBefore.count).toBeGreaterThanOrEqual(1);

      // Simulate tombstone failure -> MUST NOT delete CV or clear DB reference
      let purgeDeleteCalled = false;
      await expect(
        purgeExpiredArchivedCvs({
          now,
          headers: adminAHeaders,
          writeTombstone: async () => {
            throw new Error("Simulated tombstone write failure");
          },
          deleteObject: async () => {
            purgeDeleteCalled = true;
          },
        }),
      ).rejects.toBeInstanceOf(StorageDeletionError);
      expect(purgeDeleteCalled).toBe(false);

      // Simulate R2 delete failure -> MUST throw StorageDeletionError and keep attachmentMediaId for retry
      await expect(
        purgeExpiredArchivedCvs({
          now,
          headers: adminAHeaders,
          writeTombstone: async (t) => ({ storageKey: buildErasureTombstoneKey(t) }),
          deleteObject: async () => {
            throw new Error("Simulated R2 purge error");
          },
        }),
      ).rejects.toBeInstanceOf(StorageDeletionError);

      const [stillAttached] = await db
        .select()
        .from(inquiries)
        .where(eq(inquiries.id, expiredArchived.id));
      expect(stillAttached!.attachmentMediaId).toBe(cvExpiredArchive.id);

      // Retry with real adapters while tracking exact order
      const purgeOrder: string[] = [];
      const expectedCvTombstoneKey = `pdpl-erasures/cv-${cvExpiredArchive.id.toLowerCase()}.json`;
      createdTombstoneKeys.push(expectedCvTombstoneKey);

      const purgeRes = await purgeExpiredArchivedCvs({
        now,
        headers: adminAHeaders,
        writeTombstone: async (tombstone) => {
          if (tombstone.attachmentMediaId === cvExpiredArchive.id) {
            purgeOrder.push("tombstone");
          }
          return putErasureTombstone(tombstone);
        },
        deleteObject: async (params) => {
          if (params.storageKey === cvExpiredArchive.storageKey) {
            purgeOrder.push("delete_cv");
          }
          return deleteStorageObject(params);
        },
      });
      expect(purgeRes.purgedCount).toBeGreaterThanOrEqual(1);
      expect(purgeOrder).toEqual(["tombstone", "delete_cv"]);

      // Verify cv_purge tombstone JSON was written with zero PII
      const cvTombstoneRaw = await fs.readFile(
        path.resolve(process.cwd(), ".local-storage", "private", expectedCvTombstoneKey),
        "utf8",
      );
      const cvTombstoneJson = JSON.parse(cvTombstoneRaw) as Record<string, unknown>;
      expect(cvTombstoneJson.kind).toBe("cv_purge");
      expect(cvTombstoneJson.inquiryId).toBe(expiredArchived.id.toLowerCase());
      expect(cvTombstoneJson.attachmentMediaId).toBe(cvExpiredArchive.id.toLowerCase());

      const [afterExpired] = await db
        .select()
        .from(inquiries)
        .where(eq(inquiries.id, expiredArchived.id));
      expect(afterExpired!.attachmentMediaId).toBeNull();

      const [afterRecent] = await db
        .select()
        .from(inquiries)
        .where(eq(inquiries.id, recentArchived.id));
      expect(afterRecent!.attachmentMediaId).toBe(cvRecentArchive.id);
    });

    // -----------------------------------------------------------------
    // 4. Addition #4 — Last-active-admin check holds under two simultaneous requests
    // -----------------------------------------------------------------
    it("preserves at least one active admin under two simultaneous deactivation requests", async () => {
      // Temporarily deactivate any pre-existing active admins other than adminA so we control exact count = 2
      const existingAdmins = await db
        .select({ id: user.id })
        .from(user)
        .where(and(eq(user.role, "admin"), eq(user.isActive, true)));
      for (const a of existingAdmins) {
        if (a.id !== adminAId) {
          await db.update(user).set({ isActive: false }).where(eq(user.id, a.id));
          deactivatedPreexistingAdminIds.push(a.id);
        }
      }

      const adminBEmail = `step45-adminb-${runId}@example.invalid`;
      const adminBPassword = "SecondAdminPassword!2026#";
      const adminBId = await createSeededStaff({
        email: adminBEmail,
        password: adminBPassword,
        role: "admin",
      });
      const adminBCookie = await signInCookie(adminBEmail, adminBPassword);
      await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, adminBId));
      const adminBHeaders = new Headers({ cookie: adminBCookie });

      // Fire two simultaneous requests: Admin A deactivates Admin B, while Admin B deactivates Admin A
      const results = await Promise.allSettled([
        updateAdminUser(adminBId, { role: "admin", isActive: false }, { headers: adminAHeaders }),
        updateAdminUser(adminAId, { role: "admin", isActive: false }, { headers: adminBHeaders }),
      ]);

      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      const rejectionReason = (rejected[0] as PromiseRejectedResult).reason;
      expect(
        rejectionReason instanceof UserManagementError || rejectionReason instanceof AuthError,
      ).toBe(true);
      expect(["LAST_ACTIVE_ADMIN", "ACCOUNT_INACTIVE", "UNAUTHENTICATED"]).toContain(
        (rejectionReason as { code: string }).code,
      );

      // Verify exactly 1 active admin remains in DB
      const remainingActiveAdmins = await db
        .select({ id: user.id })
        .from(user)
        .where(and(eq(user.role, "admin"), eq(user.isActive, true)));
      expect(remainingActiveAdmins).toHaveLength(1);

      // Re-activate adminA if adminB won the race so subsequent tests keep adminAHeaders valid
      if (remainingActiveAdmins[0]!.id !== adminAId) {
        await db
          .update(user)
          .set({ isActive: true, twoFactorEnabled: false })
          .where(eq(user.id, adminAId));
        const freshCookie = await signInCookie(
          `step45-admin-${runId}@example.invalid`,
          "TestAdminPassword!2026#",
        );
        await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, adminAId));
        adminAHeaders = new Headers({ cookie: freshCookie });
      }
    });

    // -----------------------------------------------------------------
    // 5. Addition #5 & #6 — First-login temporary password change + Admin password & 2FA reset
    // -----------------------------------------------------------------
    it("forces new users to change temporary password at first login and revokes sessions + logs on admin password/2FA resets", async () => {
      const newEmail = `step45-newstaff-${runId}@example.invalid`;
      const tempPw = "TempPassword!2026#Init";
      const personalPw = "PersonalStrongPass!2026#New";
      const resetTempPw = "ResetTempPassword!2026#2";

      // Create new editor user -> mustChangePassword = true
      const created = await createAdminUser(
        {
          name: "New Fake Editor",
          email: newEmail,
          temporaryPassword: tempPw,
          role: "editor",
        },
        { headers: adminAHeaders },
      );
      createdUserIds.push(created.id);
      expect(created.mustChangePassword).toBe(true);

      // Sign in with temporary password from two devices -> both blocked by PASSWORD_CHANGE_REQUIRED
      const firstCookie = await signInCookie(newEmail, tempPw);
      const firstHeaders = new Headers({ cookie: firstCookie });
      const secondCookie = await signInCookie(newEmail, tempPw);
      const secondHeaders = new Headers({ cookie: secondCookie });
      await expect(
        requireAuth({ roles: ["admin", "editor"], require2FA: false, headers: firstHeaders }),
      ).rejects.toMatchObject({ status: 403, code: "PASSWORD_CHANGE_REQUIRED" });

      // User changes temporary password -> current session unblocked, other session revoked
      const changeRes = await changeOwnPassword(
        { currentPassword: tempPw, newPassword: personalPw },
        { headers: firstHeaders },
      );
      expect(changeRes.userId).toBe(created.id);

      const verifiedUser = await requireAuth({
        roles: ["admin", "editor"],
        require2FA: false,
        headers: firstHeaders,
      });
      expect(verifiedUser.mustChangePassword).toBe(false);

      await expect(
        requireAuth({ roles: ["admin", "editor"], require2FA: false, headers: secondHeaders }),
      ).rejects.toMatchObject({ status: 401, code: "UNAUTHENTICATED" });

      const remainingUserSessions = await db
        .select({ id: session.id })
        .from(session)
        .where(eq(session.userId, created.id));
      expect(remainingUserSessions).toHaveLength(1);

      // Admin resets user password -> revokes active session, sets mustChangePassword = true, logs password_reset
      await resetAdminUserPassword(
        created.id,
        { temporaryPassword: resetTempPw },
        { headers: adminAHeaders },
      );

      await expect(
        requireAuth({ roles: ["admin", "editor"], require2FA: false, headers: firstHeaders }),
      ).rejects.toBeInstanceOf(AuthError);

      // Sign in with reset temporary password, simulate 2FA enrolled, then admin resets 2FA
      const postResetCookie = await signInCookie(newEmail, resetTempPw);
      const postResetHeaders = new Headers({ cookie: postResetCookie });
      await db.insert(twoFactor).values({
        id: crypto.randomUUID(),
        userId: created.id,
        secret: "FAKE_ENCRYPTED_SECRET",
        backupCodes: "[]",
        verified: true,
      });
      await db
        .update(user)
        .set({ twoFactorEnabled: true, mustChangePassword: false })
        .where(eq(user.id, created.id));

      await resetAdminUserTwoFactor(created.id, { headers: adminAHeaders });

      // Session revoked + two_factor row deleted + twoFactorEnabled = false
      await expect(
        requireAuth({ roles: ["admin", "editor"], require2FA: false, headers: postResetHeaders }),
      ).rejects.toMatchObject({ status: 401 });

      const [userAfter2faReset] = await db
        .select({ twoFactorEnabled: user.twoFactorEnabled })
        .from(user)
        .where(eq(user.id, created.id));
      expect(userAfter2faReset!.twoFactorEnabled).toBe(false);

      const tfRows = await db.select().from(twoFactor).where(eq(twoFactor.userId, created.id));
      expect(tfRows).toHaveLength(0);

      // Audit logs contain both password_reset and reset_2fa
      const userAudit = await listAdminAuditLogs(
        { entityType: "user" },
        { headers: adminAHeaders },
      );
      const actionsForTarget = userAudit
        .filter((l) => l.entityId === created.id)
        .map((l) => l.action);
      expect(actionsForTarget).toContain("password_reset");
      expect(actionsForTarget).toContain("reset_2fa");
      expect(actionsForTarget).toContain("password_change");
    });
  },
);
