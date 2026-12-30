import crypto from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/db";
import { account, rateLimit, session, twoFactor, user } from "@/db/schema/auth";
import { runSeed } from "@/db/seed";
import { auth } from "@/lib/auth";
import { AuthError } from "@/lib/auth-guard";
import { getAdminDashboardData, getAdminSecurityOverview } from "@/lib/queries/admin-dashboard";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const testRunId = crypto.randomBytes(6).toString("hex");
const createdUserIds: string[] = [];

function base32Decode(encoded: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const cleaned = encoded.toUpperCase().replace(/=+$/g, "").replace(/\s+/g, "");
  let bits = "";
  for (const ch of cleaned) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) throw new Error(`Invalid base32 char: ${ch}`);
    bits += idx.toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(Number.parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

function generateTotpCode(secretBase32: string, timestampMs = Date.now()): string {
  const counter = Math.floor(timestampMs / 1000 / 30);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);

  const key = base32Decode(secretBase32);
  const hmac = crypto.createHmac("sha1", key).update(counterBuf).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const binary =
    (((hmac[offset] ?? 0) & 0x7f) << 24) |
    (((hmac[offset + 1] ?? 0) & 0xff) << 16) |
    (((hmac[offset + 2] ?? 0) & 0xff) << 8) |
    ((hmac[offset + 3] ?? 0) & 0xff);

  return String(binary % 1_000_000).padStart(6, "0");
}

async function createStaffUser(params: {
  email: string;
  password: string;
  role: "admin" | "editor";
  isActive?: boolean;
}) {
  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(params.password);

  await db.insert(user).values({
    id: userId,
    name: `Test ${params.role}`,
    email: params.email,
    emailVerified: true,
    role: params.role,
    isActive: params.isActive ?? true,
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

async function authPost(
  path: string,
  body: unknown,
  opts?: { cookie?: string; ip?: string; xForwardedFor?: string },
) {
  const headers = new Headers({
    "content-type": "application/json",
    "cf-connecting-ip": opts?.ip ?? `198.51.100.${Math.floor(Math.random() * 200) + 1}`,
  });
  if (opts?.xForwardedFor) {
    headers.set("x-forwarded-for", opts.xForwardedFor);
  }
  if (opts?.cookie) {
    headers.set("cookie", opts.cookie);
  }
  const req = new Request(`http://localhost:3000/api/auth${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  return auth.handler(req);
}

function extractCookieHeader(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}

describe.skipIf(!hasDatabase)(
  "Step 4.1 — Admin Queries, 2FA Backup Codes, Deactivation & Rate Limits",
  () => {
    const password = "AdminStrongPassword!2026#";
    const admin2faEmail = `step41-admin2fa-${testRunId}@test.local`;
    const adminNo2faEmail = `step41-adminno2fa-${testRunId}@test.local`;
    const editorEmail = `step41-editor-${testRunId}@test.local`;
    const deactivateEmail = `step41-deactivate-${testRunId}@test.local`;

    let admin2faId = "";
    let deactivateId = "";

    let admin2faCookie = "";
    let adminNo2faCookie = "";
    let editorCookie = "";
    let deactivateCookie = "";

    beforeAll(async () => {
      await runSeed(process.env.DATABASE_URL!);

      admin2faId = await createStaffUser({ email: admin2faEmail, password, role: "admin" });
      await createStaffUser({ email: adminNo2faEmail, password, role: "admin" });
      await createStaffUser({ email: editorEmail, password, role: "editor" });
      deactivateId = await createStaffUser({ email: deactivateEmail, password, role: "editor" });

      const r1 = await authPost("/sign-in/email", { email: admin2faEmail, password });
      expect(r1.status).toBe(200);
      admin2faCookie = extractCookieHeader(r1);

      const r2 = await authPost("/sign-in/email", { email: adminNo2faEmail, password });
      expect(r2.status).toBe(200);
      adminNo2faCookie = extractCookieHeader(r2);

      const r3 = await authPost("/sign-in/email", { email: editorEmail, password });
      expect(r3.status).toBe(200);
      editorCookie = extractCookieHeader(r3);

      const r4 = await authPost("/sign-in/email", { email: deactivateEmail, password });
      expect(r4.status).toBe(200);
      deactivateCookie = extractCookieHeader(r4);

      // Mark admin2fa as having 2FA enabled for dashboard query tests
      await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, admin2faId));
    });

    afterAll(async () => {
      if (createdUserIds.length > 0) {
        await db.delete(twoFactor).where(inArray(twoFactor.userId, createdUserIds));
        await db.delete(session).where(inArray(session.userId, createdUserIds));
        await db.delete(account).where(inArray(account.userId, createdUserIds));
        await db.delete(user).where(inArray(user.id, createdUserIds));
      }
      await db.delete(rateLimit);
    });

    it("enforces session, role, and mandatory admin 2FA directly inside admin queries", async () => {
      // 1. Unauthenticated -> 401
      await expect(getAdminDashboardData({ headers: new Headers() })).rejects.toMatchObject({
        name: "AuthError",
        status: 401,
        code: "UNAUTHENTICATED",
      } satisfies Partial<AuthError>);

      // 2. Admin without 2FA -> 403 TWO_FACTOR_REQUIRED
      await expect(
        getAdminDashboardData({ headers: new Headers({ cookie: adminNo2faCookie }) }),
      ).rejects.toMatchObject({
        name: "AuthError",
        status: 403,
        code: "TWO_FACTOR_REQUIRED",
      } satisfies Partial<AuthError>);

      // 3. Editor can call getAdminDashboardData, but is rejected (403) on admin-only getAdminSecurityOverview
      const editorDashboard = await getAdminDashboardData({
        headers: new Headers({ cookie: editorCookie }),
      });
      expect(editorDashboard.cmsCounts.projects.published).toBe(32);
      expect(editorDashboard.cmsCounts.services.published).toBe(6);

      await expect(
        getAdminSecurityOverview({ headers: new Headers({ cookie: editorCookie }) }),
      ).rejects.toMatchObject({
        name: "AuthError",
        status: 403,
        code: "FORBIDDEN_ROLE",
      } satisfies Partial<AuthError>);

      // 4. Admin with 2FA succeeds on both queries and sees accurate seeded placeholders
      const adminDashboard = await getAdminDashboardData({
        headers: new Headers({ cookie: admin2faCookie }),
      });
      expect(adminDashboard.placeholderSettingsFields).not.toContain("founded_year");
      expect(adminDashboard.placeholderSettingsFields).not.toContain("email");
      expect(adminDashboard.placeholderSettingsFields).toContain("whatsapp");
      expect(adminDashboard.totalPlaceholdersRemaining).toBe(
        adminDashboard.placeholderSettingsFields.length + adminDashboard.placeholderRecords.length,
      );

      const securityOverview = await getAdminSecurityOverview({
        headers: new Headers({ cookie: admin2faCookie }),
      });
      expect(securityOverview.totalStaff).toBeGreaterThanOrEqual(4);
      expect(securityOverview.adminsWith2FA).toBeGreaterThanOrEqual(1);
    });

    it("revokes access immediately for deactivated users including existing valid sessions", async () => {
      // Active session works before deactivation
      const before = await getAdminDashboardData({
        headers: new Headers({ cookie: deactivateCookie }),
      });
      expect(before.totals.published).toBeGreaterThan(0);

      // Deactivate user in DB while session cookie is still held
      await db.update(user).set({ isActive: false }).where(eq(user.id, deactivateId));

      // Existing session is immediately rejected with 401 ACCOUNT_INACTIVE
      await expect(
        getAdminDashboardData({ headers: new Headers({ cookie: deactivateCookie }) }),
      ).rejects.toMatchObject({
        name: "AuthError",
        status: 401,
        code: "ACCOUNT_INACTIVE",
      } satisfies Partial<AuthError>);

      // Existing DB sessions for the deactivated user were purged
      const remainingSessions = await db
        .select()
        .from(session)
        .where(eq(session.userId, deactivateId));
      expect(remainingSessions).toHaveLength(0);

      // New login attempt by deactivated user fails to issue a session
      const signInRes = await authPost("/sign-in/email", {
        email: deactivateEmail,
        password,
      });
      expect(signInRes.status).not.toBe(200);
    });

    it("stores backup codes encrypted and enforces single-use on verification", async () => {
      const email = `step41-backup-${testRunId}@test.local`;
      const userId = await createStaffUser({ email, password, role: "admin" });

      const loginRes = await authPost("/sign-in/email", { email, password });
      expect(loginRes.status).toBe(200);
      const sessionCookie = extractCookieHeader(loginRes);

      // Enable 2FA -> generates TOTP URI + backup codes
      const enableRes = await authPost(
        "/two-factor/enable",
        { password },
        { cookie: sessionCookie },
      );
      expect(enableRes.status).toBe(200);
      const enableData = (await enableRes.json()) as { totpURI: string; backupCodes: string[] };
      expect(enableData.totpURI).toContain("otpauth://totp/");
      expect(enableData.backupCodes.length).toBeGreaterThan(0);

      // Verify DB stores backup_codes encrypted (none of the plaintext codes appear in column)
      const [tfRow] = await db
        .select()
        .from(twoFactor)
        .where(eq(twoFactor.userId, userId))
        .limit(1);
      expect(tfRow).toBeDefined();
      for (const code of enableData.backupCodes) {
        expect(tfRow?.backupCodes).not.toContain(code);
      }

      // Complete 2FA enrollment by verifying a valid TOTP code
      const secret = new URL(enableData.totpURI).searchParams.get("secret");
      expect(secret).toBeTruthy();
      const validTotp = generateTotpCode(secret!);
      const confirmRes = await authPost(
        "/two-factor/verify-totp",
        { code: validTotp },
        { cookie: sessionCookie },
      );
      expect(confirmRes.status).toBe(200);

      // Sign in again -> triggers 2FA challenge cookie
      const challenge1 = await authPost("/sign-in/email", { email, password });
      expect(challenge1.status).toBe(200);
      const challenge1Cookie = extractCookieHeader(challenge1);
      const backupCode0 = enableData.backupCodes[0]!;

      // First use of backupCode0 succeeds
      const use1 = await authPost(
        "/two-factor/verify-backup-code",
        { code: backupCode0 },
        { cookie: challenge1Cookie },
      );
      expect(use1.status).toBe(200);

      // Sign in again and attempt to REUSE backupCode0 -> MUST fail (single-use)
      const challenge2 = await authPost("/sign-in/email", { email, password });
      expect(challenge2.status).toBe(200);
      const challenge2Cookie = extractCookieHeader(challenge2);

      const use2 = await authPost(
        "/two-factor/verify-backup-code",
        { code: backupCode0 },
        { cookie: challenge2Cookie },
      );
      expect(use2.status).toBeGreaterThanOrEqual(400);
      expect(use2.status).not.toBe(200);
    });

    it("rate limits login, TOTP, and backup-code verification attempts with HTTP 429", async () => {
      // 1. Login rate limit (max 10 / 15m)
      const loginIp = "203.0.113.11";
      let loginRateLimited = false;
      for (let i = 0; i < 12; i++) {
        const res = await authPost(
          "/sign-in/email",
          { email: "nobody@test.local", password: "WrongPassword123!" },
          { ip: loginIp },
        );
        if (res.status === 429) {
          loginRateLimited = true;
          break;
        }
      }
      expect(loginRateLimited).toBe(true);

      // 2. TOTP verification rate limit (max 5 / 15m)
      const totpIp = "203.0.113.12";
      let totpRateLimited = false;
      for (let i = 0; i < 7; i++) {
        const res = await authPost("/two-factor/verify-totp", { code: "000000" }, { ip: totpIp });
        if (res.status === 429) {
          totpRateLimited = true;
          break;
        }
      }
      expect(totpRateLimited).toBe(true);

      // 3. Backup-code verification rate limit (max 5 / 15m)
      const backupIp = "203.0.113.13";
      let backupRateLimited = false;
      for (let i = 0; i < 7; i++) {
        const res = await authPost(
          "/two-factor/verify-backup-code",
          { code: "INVALID-CODE" },
          { ip: backupIp },
        );
        if (res.status === 429) {
          backupRateLimited = true;
          break;
        }
      }
      expect(backupRateLimited).toBe(true);
    });

    it("ignores spoofed X-Forwarded-For headers and keys sign-in and TOTP rate-limit buckets strictly by cf-connecting-ip", async () => {
      // 1. Sign-in (/sign-in/email, max 10 / 15m):
      // Attacker rotates spoofed / multi-hop X-Forwarded-For while keeping the same cf-connecting-ip.
      const attackerLoginIp = "203.0.113.51";
      const victimLoginIp = "203.0.113.52";
      const sharedMultiHopXff = "198.51.100.77, 10.0.0.1";

      for (let i = 0; i < 10; i++) {
        const res = await authPost(
          "/sign-in/email",
          { email: "nobody@test.local", password: "WrongPassword123!" },
          {
            ip: attackerLoginIp,
            xForwardedFor: i % 2 === 0 ? `198.51.100.${i + 10}` : sharedMultiHopXff,
          },
        );
        expect(res.status).not.toBe(429);
      }

      // 11th request from the same cf-connecting-ip with a brand-new spoofed X-Forwarded-For MUST still hit 429
      const attackerBlocked = await authPost(
        "/sign-in/email",
        { email: "nobody@test.local", password: "WrongPassword123!" },
        { ip: attackerLoginIp, xForwardedFor: "198.51.100.240" },
      );
      expect(attackerBlocked.status).toBe(429);

      // A different cf-connecting-ip sending the SAME spoofed multi-hop X-Forwarded-For MUST NOT be merged into the blocked bucket
      const victimSignIn = await authPost(
        "/sign-in/email",
        { email: editorEmail, password },
        { ip: victimLoginIp, xForwardedFor: sharedMultiHopXff },
      );
      expect(victimSignIn.status).toBe(200);

      // 2. TOTP (/two-factor/verify-totp, max 5 / 15m):
      const attackerTotpIp = "203.0.113.61";
      const victimTotpIp = "203.0.113.62";

      for (let i = 0; i < 5; i++) {
        const res = await authPost(
          "/two-factor/verify-totp",
          { code: "000000" },
          {
            ip: attackerTotpIp,
            xForwardedFor: i % 2 === 0 ? `198.51.100.${i + 30}` : sharedMultiHopXff,
          },
        );
        expect(res.status).not.toBe(429);
      }

      // 6th TOTP attempt from the same cf-connecting-ip with a brand-new spoofed X-Forwarded-For MUST hit 429
      const attackerTotpBlocked = await authPost(
        "/two-factor/verify-totp",
        { code: "000000" },
        { ip: attackerTotpIp, xForwardedFor: "198.51.100.241" },
      );
      expect(attackerTotpBlocked.status).toBe(429);

      // A different cf-connecting-ip sending the SAME spoofed multi-hop X-Forwarded-For MUST NOT be rate-limited
      const victimTotpAttempt = await authPost(
        "/two-factor/verify-totp",
        { code: "000000" },
        { ip: victimTotpIp, xForwardedFor: sharedMultiHopXff },
      );
      expect(victimTotpAttempt.status).not.toBe(429);

      // Verify DB rate_limit rows are keyed by cf-connecting-ip, never by spoofed XFF or "no-trusted-ip"
      const rlRows = await db.select({ key: rateLimit.key }).from(rateLimit);
      const keys = rlRows.map((r) => r.key);
      expect(keys.some((k) => k.startsWith(`${attackerLoginIp}|`))).toBe(true);
      expect(keys.some((k) => k.startsWith(`${attackerTotpIp}|`))).toBe(true);
      expect(keys.some((k) => k.startsWith("no-trusted-ip|"))).toBe(false);
    });
  },
);
