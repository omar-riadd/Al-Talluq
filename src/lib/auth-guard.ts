import { and, eq, like } from "drizzle-orm";
import { headers as nextHeaders } from "next/headers";
import { db } from "@/db";
import { session, user, verification } from "@/db/schema/auth";
import { auth } from "@/lib/auth";

export type UserRole = "admin" | "editor";

export type AuthErrorCode =
  | "UNAUTHENTICATED"
  | "ACCOUNT_INACTIVE"
  | "FORBIDDEN_ROLE"
  | "TWO_FACTOR_REQUIRED"
  | "PASSWORD_CHANGE_REQUIRED";

export class AuthError extends Error {
  readonly status: 401 | 403;
  readonly code: AuthErrorCode;

  constructor(status: 401 | 403, code: AuthErrorCode, message: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
    this.code = code;
  }
}

export interface AuthenticatedUser {
  id: string;
  sessionId: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  twoFactorEnabled: boolean;
  mustChangePassword: boolean;
}

export interface RequireAuthOptions {
  /** Allowed roles. If omitted, any active authenticated staff user ('admin' | 'editor') is allowed. */
  roles?: readonly UserRole[];
  /**
   * Enforce TOTP 2FA for `admin` accounts.
   * Defaults to `true` for defense-in-depth; set to `false` only on the 2FA enrollment flow itself.
   */
  require2FA?: boolean;
  /**
   * Allow users with `mustChangePassword = true`.
   * Defaults to `false`; set to `true` only on the first-login password change flow itself.
   */
  allowPasswordChangePending?: boolean;
  /** Optional explicit request headers (used in Route Handlers and tests). */
  headers?: Headers;
}

/** Immediately invalidates all active sessions for a user in PostgreSQL. */
export async function revokeUserSessions(userId: string): Promise<void> {
  await db.delete(session).where(eq(session.userId, userId));
}

/** Matches the identifier Better Auth gives "trust this device" records. */
const TRUSTED_DEVICE_PREFIX = "trust-device-";

/**
 * Deletes a user's "trust this device" records. Better Auth keeps them for 30 days, and a
 * remembered device skips the TOTP step, so any credential reset must also forget devices.
 */
export async function revokeTrustedDevices(
  userId: string,
  executor: Pick<typeof db, "delete"> = db,
): Promise<void> {
  await executor
    .delete(verification)
    .where(
      and(
        eq(verification.value, userId),
        like(verification.identifier, `${TRUSTED_DEVICE_PREFIX}%`),
      ),
    );
}

export async function requireAuth(options: RequireAuthOptions = {}): Promise<AuthenticatedUser> {
  const reqHeaders = options.headers ?? (await nextHeaders());
  const sessionResult = await auth.api.getSession({ headers: reqHeaders });

  if (!sessionResult?.user?.id || !sessionResult.session?.id) {
    throw new AuthError(401, "UNAUTHENTICATED", "Authentication required.");
  }

  const rows = await db
    .select({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isActive: user.isActive,
      twoFactorEnabled: user.twoFactorEnabled,
      mustChangePassword: user.mustChangePassword,
    })
    .from(user)
    .where(eq(user.id, sessionResult.user.id))
    .limit(1);

  const dbUser = rows[0];

  if (!dbUser || !dbUser.isActive) {
    await revokeUserSessions(sessionResult.user.id);
    throw new AuthError(401, "ACCOUNT_INACTIVE", "User account is inactive or does not exist.");
  }

  if (dbUser.role !== "admin" && dbUser.role !== "editor") {
    throw new AuthError(403, "FORBIDDEN_ROLE", "Invalid user role.");
  }

  const verifiedRole: UserRole = dbUser.role;

  if (options.roles && !options.roles.includes(verifiedRole)) {
    throw new AuthError(403, "FORBIDDEN_ROLE", "Insufficient permissions for this action.");
  }

  if (!options.allowPasswordChangePending && dbUser.mustChangePassword) {
    throw new AuthError(
      403,
      "PASSWORD_CHANGE_REQUIRED",
      "You must change your temporary password before continuing.",
    );
  }

  const enforce2FA = options.require2FA ?? true;
  if (enforce2FA && verifiedRole === "admin" && !dbUser.twoFactorEnabled) {
    throw new AuthError(
      403,
      "TWO_FACTOR_REQUIRED",
      "Two-factor authentication must be enabled for admin accounts.",
    );
  }

  return {
    id: dbUser.id,
    sessionId: sessionResult.session.id,
    email: dbUser.email,
    name: dbUser.name,
    role: verifiedRole,
    isActive: dbUser.isActive,
    twoFactorEnabled: dbUser.twoFactorEnabled,
    mustChangePassword: dbUser.mustChangePassword,
  };
}
