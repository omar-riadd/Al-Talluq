import { redirect } from "next/navigation";
import {
  AuthError,
  requireAuth,
  type AuthenticatedUser,
  type RequireAuthOptions,
} from "@/lib/auth-guard";

/**
 * Page/layout wrapper around `requireAuth` for Next.js App Router Server Components.
 * Because App Router evaluates layouts and pages in parallel, each protected page
 * calls this helper so auth failures cleanly redirect instead of throwing uncaught RSC errors.
 */
export async function requireAdminPageAuth(
  options: RequireAuthOptions = { roles: ["admin", "editor"], require2FA: true },
): Promise<AuthenticatedUser> {
  try {
    return await requireAuth(options);
  } catch (err) {
    if (err instanceof AuthError) {
      if (err.code === "PASSWORD_CHANGE_REQUIRED") {
        redirect("/admin/change-password");
      }
      if (err.code === "TWO_FACTOR_REQUIRED") {
        redirect("/admin/2fa");
      }
      if (err.code === "FORBIDDEN_ROLE") {
        redirect("/admin");
      }
      redirect("/admin/login");
    }
    throw err;
  }
}
