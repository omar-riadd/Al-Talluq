import crypto from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db, pool } from "@/db";
import { account, rateLimit, session, user } from "@/db/schema/auth";
import { auth } from "@/lib/auth";
import { AuthError, requireAuth } from "@/lib/auth-guard";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const testRunId = crypto.randomBytes(6).toString("hex");
const createdUserIds: string[] = [];

async function createStaffUser(params: {
  email: string;
  password: string;
  role: "admin" | "editor";
  isActive: boolean;
  twoFactorEnabled: boolean;
}) {
  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(params.password);

  await db.insert(user).values({
    id: userId,
    name: `Test ${params.role}`,
    email: params.email,
    emailVerified: true,
    role: params.role,
    isActive: params.isActive,
    twoFactorEnabled: params.twoFactorEnabled,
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

async function signInAndGetCookieHeader(email: string, password: string): Promise<string> {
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

  const setCookies = res.headers.getSetCookie();
  expect(setCookies.length).toBeGreaterThan(0);
  return setCookies.map((c) => c.split(";")[0]).join("; ");
}

async function createDirectSessionCookie(email: string, password: string): Promise<string> {
  // For users with twoFactorEnabled=true, sign-in requires TOTP verification,
  // so for testing requireAuth with an active post-2FA session we sign in first
  // while 2FA is false, then enable twoFactorEnabled in DB to simulate completed 2FA.
  return signInAndGetCookieHeader(email, password);
}

describe.skipIf(!hasDatabase)("Better Auth + RBAC + Mandatory Admin 2FA", () => {
  const password = "TestPassword!2026#Secure";
  const adminNo2faEmail = `admin-no2fa-${testRunId}@test.local`;
  const admin2faEmail = `admin-2fa-${testRunId}@test.local`;
  const editorEmail = `editor-${testRunId}@test.local`;
  const inactiveEmail = `inactive-${testRunId}@test.local`;

  let adminNo2faCookie = "";
  let admin2faCookie = "";
  let editorCookie = "";
  let inactiveCookie = "";

  beforeAll(async () => {
    await createStaffUser({
      email: adminNo2faEmail,
      password,
      role: "admin",
      isActive: true,
      twoFactorEnabled: false,
    });
    const admin2faId = await createStaffUser({
      email: admin2faEmail,
      password,
      role: "admin",
      isActive: true,
      twoFactorEnabled: false,
    });
    await createStaffUser({
      email: editorEmail,
      password,
      role: "editor",
      isActive: true,
      twoFactorEnabled: false,
    });
    const inactiveId = await createStaffUser({
      email: inactiveEmail,
      password,
      role: "editor",
      isActive: true,
      twoFactorEnabled: false,
    });

    adminNo2faCookie = await signInAndGetCookieHeader(adminNo2faEmail, password);
    admin2faCookie = await createDirectSessionCookie(admin2faEmail, password);
    editorCookie = await signInAndGetCookieHeader(editorEmail, password);
    inactiveCookie = await signInAndGetCookieHeader(inactiveEmail, password);

    // Enable 2FA on admin2fa user and deactivate inactive user in DB after session issuance
    await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, admin2faId));
    await db.update(user).set({ isActive: false }).where(eq(user.id, inactiveId));
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await db.delete(session).where(inArray(session.userId, createdUserIds));
      await db.delete(account).where(inArray(account.userId, createdUserIds));
      await db.delete(user).where(inArray(user.id, createdUserIds));
    }
    await db.delete(rateLimit);
    await pool.end();
  });

  it("rejects public sign-up attempts", async () => {
    const publicEmail = `public-signup-${testRunId}@test.local`;
    const req = new Request("http://localhost:3000/api/auth/sign-up/email", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "cf-connecting-ip": "198.51.100.250",
      },
      body: JSON.stringify({
        name: "Unauthorized Public User",
        email: publicEmail,
        password,
      }),
    });

    const res = await auth.handler(req);
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);

    const rows = await db.select().from(user).where(eq(user.email, publicEmail));
    expect(rows).toHaveLength(0);
  });

  it("rejects unauthenticated requests with 401 UNAUTHENTICATED", async () => {
    await expect(requireAuth({ headers: new Headers() })).rejects.toMatchObject({
      name: "AuthError",
      status: 401,
      code: "UNAUTHENTICATED",
    });
  });

  it("rejects deactivated users with 401 ACCOUNT_INACTIVE even with a valid session", async () => {
    const headers = new Headers({ cookie: inactiveCookie });
    await expect(requireAuth({ headers })).rejects.toMatchObject({
      name: "AuthError",
      status: 401,
      code: "ACCOUNT_INACTIVE",
    });
  });

  it("rejects editor accessing admin-only action with 403 FORBIDDEN_ROLE", async () => {
    const headers = new Headers({ cookie: editorCookie });
    await expect(requireAuth({ roles: ["admin"], headers })).rejects.toMatchObject({
      name: "AuthError",
      status: 403,
      code: "FORBIDDEN_ROLE",
    });
  });

  it("allows active editor on editor-permitted action without requiring 2FA", async () => {
    const headers = new Headers({ cookie: editorCookie });
    const authed = await requireAuth({ roles: ["admin", "editor"], headers });
    expect(authed.email).toBe(editorEmail);
    expect(authed.role).toBe("editor");
  });

  it("rejects admin without 2FA on privileged action with 403 TWO_FACTOR_REQUIRED", async () => {
    const headers = new Headers({ cookie: adminNo2faCookie });
    try {
      await requireAuth({ roles: ["admin"], headers });
      expect.unreachable("Expected requireAuth to throw AuthError");
    } catch (err) {
      expect(err).toBeInstanceOf(AuthError);
      expect(err).toMatchObject({
        status: 403,
        code: "TWO_FACTOR_REQUIRED",
      });
    }
  });

  it("allows admin without 2FA only when require2FA is explicitly false (2FA enrollment)", async () => {
    const headers = new Headers({ cookie: adminNo2faCookie });
    const authed = await requireAuth({ roles: ["admin"], require2FA: false, headers });
    expect(authed.email).toBe(adminNo2faEmail);
    expect(authed.twoFactorEnabled).toBe(false);
  });

  it("allows admin with 2FA enabled on privileged admin actions", async () => {
    const headers = new Headers({ cookie: admin2faCookie });
    const authed = await requireAuth({ roles: ["admin"], headers });
    expect(authed.email).toBe(admin2faEmail);
    expect(authed.role).toBe("admin");
    expect(authed.twoFactorEnabled).toBe(true);
  });
});
