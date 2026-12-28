"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ADMIN_LOCALE_COOKIE, type AdminLocale } from "@/lib/admin/i18n";
import { requireAuth } from "@/lib/auth-guard";

const localeSchema = z.enum(["ar", "en"]);

/**
 * Switches the authenticated admin UI language cookie (`ar` RTL / `en` LTR).
 * Verifies session and role directly on the server.
 */
export async function setAdminLocaleAction(
  nextLocale: AdminLocale,
): Promise<{ locale: AdminLocale }> {
  await requireAuth({ roles: ["admin", "editor"], require2FA: false });

  const parsed = localeSchema.parse(nextLocale);
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_LOCALE_COOKIE, parsed, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: 60 * 60 * 24 * 365,
  });

  revalidatePath("/admin", "layout");
  return { locale: parsed };
}
