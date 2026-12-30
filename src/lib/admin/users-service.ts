import crypto from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { account, session, twoFactor, user } from "@/db/schema/auth";
import { auditLogs } from "@/db/schema/ops";
import { CmsNotFoundError } from "@/lib/admin/cms-service";
import { AuthError, requireAuth, revokeTrustedDevices } from "@/lib/auth-guard";

export class UserManagementError extends Error {
  readonly status: 400 | 409;
  readonly code: string;

  constructor(status: 400 | 409, code: string, message: string) {
    super(message);
    this.name = "UserManagementError";
    this.status = status;
    this.code = code;
  }
}

export const createStaffUserSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(120),
  email: z.string().trim().toLowerCase().email("Valid email is required.").max(200),
  temporaryPassword: z
    .string()
    .min(12, "Temporary password must be at least 12 characters.")
    .max(128),
  role: z.enum(["admin", "editor"]).default("editor"),
});

export const updateStaffUserSchema = z.object({
  role: z.enum(["admin", "editor"]),
  isActive: z.boolean(),
});

export const resetUserPasswordSchema = z.object({
  temporaryPassword: z
    .string()
    .min(12, "Temporary password must be at least 12 characters.")
    .max(128),
});

export const changeOwnPasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required.").max(128),
    newPassword: z.string().min(12, "New password must be at least 12 characters.").max(128),
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    path: ["newPassword"],
    message: "New password must be different from your temporary password.",
  });

export type CreateStaffUserInput = z.infer<typeof createStaffUserSchema>;
export type UpdateStaffUserInput = z.infer<typeof updateStaffUserSchema>;
export type ResetUserPasswordInput = z.infer<typeof resetUserPasswordSchema>;
export type ChangeOwnPasswordInput = z.infer<typeof changeOwnPasswordSchema>;

export async function listAdminUsers(options?: { headers?: Headers }) {
  await requireAuth({ roles: ["admin"], require2FA: true, headers: options?.headers });
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      twoFactorEnabled: user.twoFactorEnabled,
      mustChangePassword: user.mustChangePassword,
      createdAt: user.createdAt,
    })
    .from(user)
    .orderBy(asc(user.createdAt));
}

export async function createAdminUser(
  input: CreateStaffUserInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = createStaffUserSchema.parse(input);
  const passwordHash = await hashPassword(parsed.temporaryPassword);
  const userId = crypto.randomUUID();
  const now = new Date();

  const created = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, parsed.email))
      .limit(1);
    if (existing) {
      throw new UserManagementError(
        409,
        "DUPLICATE_EMAIL",
        "A staff account with this email already exists.",
      );
    }

    const [inserted] = await tx
      .insert(user)
      .values({
        id: userId,
        name: parsed.name,
        email: parsed.email,
        emailVerified: true,
        role: parsed.role,
        isActive: true,
        twoFactorEnabled: false,
        mustChangePassword: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        twoFactorEnabled: user.twoFactorEnabled,
        mustChangePassword: user.mustChangePassword,
        createdAt: user.createdAt,
      });

    await tx.insert(account).values({
      id: crypto.randomUUID(),
      userId,
      accountId: userId,
      providerId: "credential",
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(auditLogs).values({
      userId: actor.id,
      action: "create",
      entityType: "user",
      entityId: userId,
      summary: `Created staff account (${parsed.role}) with temporary password requiring first-login change.`,
    });

    return inserted!;
  });

  return created;
}

/**
 * Updates a staff member's role and active status.
 * Uses a PostgreSQL transaction-scoped advisory lock (`pg_advisory_xact_lock`)
 * so two simultaneous requests can NEVER deactivate or demote the last active admin.
 */
export async function updateAdminUser(
  targetUserId: string,
  input: UpdateStaffUserInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = updateStaffUserSchema.parse(input);

  if (!targetUserId || targetUserId.trim().length === 0) {
    throw new UserManagementError(400, "INVALID_USER_ID", "Invalid user ID.");
  }

  return db.transaction(async (tx) => {
    // Serialize all admin role/status mutations across concurrent transactions
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('admin_last_active_guard'))`);

    // Re-verify the acting admin is still active & admin after acquiring the lock
    const [freshActor] = await tx
      .select({ role: user.role, isActive: user.isActive })
      .from(user)
      .where(eq(user.id, actor.id))
      .limit(1);
    if (!freshActor || !freshActor.isActive) {
      throw new AuthError(401, "ACCOUNT_INACTIVE", "User account is inactive or does not exist.");
    }
    if (freshActor.role !== "admin") {
      throw new AuthError(403, "FORBIDDEN_ROLE", "Insufficient permissions for this action.");
    }

    const [target] = await tx
      .select({
        id: user.id,
        role: user.role,
        isActive: user.isActive,
      })
      .from(user)
      .where(eq(user.id, targetUserId))
      .limit(1);

    if (!target) {
      throw new CmsNotFoundError("Staff user not found.");
    }

    if (target.id === actor.id && (!parsed.isActive || parsed.role !== "admin")) {
      throw new UserManagementError(
        400,
        "SELF_LOCKOUT",
        "You cannot deactivate or demote your own admin account.",
      );
    }

    const removingActiveAdmin =
      target.role === "admin" && target.isActive && (parsed.role !== "admin" || !parsed.isActive);

    if (removingActiveAdmin) {
      const activeAdmins = await tx
        .select({ id: user.id })
        .from(user)
        .where(and(eq(user.role, "admin"), eq(user.isActive, true)));

      if (activeAdmins.length <= 1) {
        throw new UserManagementError(
          409,
          "LAST_ACTIVE_ADMIN",
          "Cannot deactivate or demote the last active admin account.",
        );
      }
    }

    const [updated] = await tx
      .update(user)
      .set({
        role: parsed.role,
        isActive: parsed.isActive,
        updatedAt: new Date(),
      })
      .where(eq(user.id, targetUserId))
      .returning({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        twoFactorEnabled: user.twoFactorEnabled,
        mustChangePassword: user.mustChangePassword,
      });

    // Immediately revoke all active sessions on deactivation or role downgrade
    if (!parsed.isActive || (target.role === "admin" && parsed.role !== "admin")) {
      await tx.delete(session).where(eq(session.userId, targetUserId));
      await revokeTrustedDevices(targetUserId, tx);
    }

    await tx.insert(auditLogs).values({
      userId: actor.id,
      action: "update",
      entityType: "user",
      entityId: targetUserId,
      summary: `Updated staff account (role: ${target.role} -> ${parsed.role}, active: ${target.isActive} -> ${parsed.isActive}).`,
    });

    return updated!;
  });
}

/**
 * Admin-initiated password reset: replaces credential password hash, sets
 * `mustChangePassword = true`, revokes all target sessions, and logs the action.
 */
export async function resetAdminUserPassword(
  targetUserId: string,
  input: ResetUserPasswordInput,
  options?: { headers?: Headers },
): Promise<{ userId: string }> {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = resetUserPasswordSchema.parse(input);
  const passwordHash = await hashPassword(parsed.temporaryPassword);
  const now = new Date();

  await db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, targetUserId))
      .limit(1);
    if (!target) {
      throw new CmsNotFoundError("Staff user not found.");
    }

    const updatedAccount = await tx
      .update(account)
      .set({ password: passwordHash, updatedAt: now })
      .where(and(eq(account.userId, targetUserId), eq(account.providerId, "credential")))
      .returning({ id: account.id });

    if (updatedAccount.length === 0) {
      await tx.insert(account).values({
        id: crypto.randomUUID(),
        userId: targetUserId,
        accountId: targetUserId,
        providerId: "credential",
        password: passwordHash,
        createdAt: now,
        updatedAt: now,
      });
    }

    await tx
      .update(user)
      .set({ mustChangePassword: true, updatedAt: now })
      .where(eq(user.id, targetUserId));

    await tx.delete(session).where(eq(session.userId, targetUserId));
    await revokeTrustedDevices(targetUserId, tx);

    await tx.insert(auditLogs).values({
      userId: actor.id,
      action: "password_reset",
      entityType: "user",
      entityId: targetUserId,
      summary: "Admin reset user password to a temporary password and revoked active sessions.",
    });
  });

  return { userId: targetUserId };
}

/**
 * Admin-initiated 2FA reset: removes TOTP secret/backup codes, disables 2FA,
 * revokes all target sessions, and logs the action.
 */
export async function resetAdminUserTwoFactor(
  targetUserId: string,
  options?: { headers?: Headers },
): Promise<{ userId: string }> {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const now = new Date();

  await db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, targetUserId))
      .limit(1);
    if (!target) {
      throw new CmsNotFoundError("Staff user not found.");
    }

    await tx.delete(twoFactor).where(eq(twoFactor.userId, targetUserId));
    await tx
      .update(user)
      .set({ twoFactorEnabled: false, updatedAt: now })
      .where(eq(user.id, targetUserId));
    await tx.delete(session).where(eq(session.userId, targetUserId));
    await revokeTrustedDevices(targetUserId, tx);

    await tx.insert(auditLogs).values({
      userId: actor.id,
      action: "reset_2fa",
      entityType: "user",
      entityId: targetUserId,
      summary: "Admin reset user 2FA enrollment and revoked active sessions.",
    });
  });

  return { userId: targetUserId };
}

/**
 * Self-service password change for users with a pending temporary password
 * (`mustChangePassword = true`). Verifies current password before updating.
 */
export async function changeOwnPassword(
  input: ChangeOwnPasswordInput,
  options?: { headers?: Headers },
): Promise<{ userId: string; requires2fa: boolean }> {
  const actor = await requireAuth({
    roles: ["admin", "editor"],
    require2FA: false,
    allowPasswordChangePending: true,
    headers: options?.headers,
  });
  const parsed = changeOwnPasswordSchema.parse(input);

  const [cred] = await db
    .select({ id: account.id, password: account.password })
    .from(account)
    .where(and(eq(account.userId, actor.id), eq(account.providerId, "credential")))
    .limit(1);

  if (!cred?.password) {
    throw new UserManagementError(400, "NO_PASSWORD_ACCOUNT", "Credential account not found.");
  }

  const validCurrent = await verifyPassword({
    hash: cred.password,
    password: parsed.currentPassword,
  });
  if (!validCurrent) {
    throw new UserManagementError(
      400,
      "INVALID_CURRENT_PASSWORD",
      "Current password is incorrect.",
    );
  }

  const newHash = await hashPassword(parsed.newPassword);
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(account)
      .set({ password: newHash, updatedAt: now })
      .where(eq(account.id, cred.id));
    await tx
      .update(user)
      .set({ mustChangePassword: false, updatedAt: now })
      .where(eq(user.id, actor.id));
    await tx
      .delete(session)
      .where(and(eq(session.userId, actor.id), ne(session.id, actor.sessionId)));
    await revokeTrustedDevices(actor.id, tx);
    await tx.insert(auditLogs).values({
      userId: actor.id,
      action: "password_change",
      entityType: "user",
      entityId: actor.id,
      summary: "User changed temporary password on first login and revoked other sessions.",
    });
  });

  return {
    userId: actor.id,
    requires2fa: actor.role === "admin" && !actor.twoFactorEnabled,
  };
}
