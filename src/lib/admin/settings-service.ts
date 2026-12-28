import { eq } from "drizzle-orm";
import { db } from "@/db";
import { siteSettings } from "@/db/schema/media";
import { auditLogs } from "@/db/schema/ops";
import { CmsNotFoundError } from "@/lib/admin/cms-service";
import { assertPublicMediaIds } from "@/lib/admin/media-service";
import { requireAuth } from "@/lib/auth-guard";
import { PUBLIC_CACHE_TAGS, revalidatePublicTags, type PublicCacheTag } from "@/lib/queries/public";
import type { ThemeId } from "@/lib/themes";
import {
  siteSettingsInputSchema,
  themeSwitchSchema,
  type SiteSettingsInput,
} from "@/lib/validation/admin-cms";

function safeRevalidateTags(...tags: PublicCacheTag[]): void {
  try {
    revalidatePublicTags(...tags);
  } catch {
    // Outside Next.js request lifecycle (e.g. Vitest direct server calls), skip Next cache invalidation
  }
}

export async function getAdminSiteSettings(options?: { headers?: Headers }) {
  await requireAuth({ roles: ["admin", "editor"], require2FA: true, headers: options?.headers });
  const [row] = await db.select().from(siteSettings).where(eq(siteSettings.id, 1)).limit(1);
  if (!row) {
    throw new CmsNotFoundError("Site settings row (id = 1) is not initialized.");
  }
  return row;
}

export async function updateAdminSiteSettings(
  input: SiteSettingsInput,
  options?: { headers?: Headers },
) {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = siteSettingsInputSchema.parse(input);

  await assertPublicMediaIds([parsed.logoMediaId, parsed.ogImageMediaId, parsed.profilePdfMediaId]);

  const [existing] = await db.select().from(siteSettings).where(eq(siteSettings.id, 1)).limit(1);
  if (!existing) {
    throw new CmsNotFoundError("Site settings row (id = 1) is not initialized.");
  }

  const [updated] = await db
    .update(siteSettings)
    .set({
      ...parsed,
      updatedAt: new Date(),
    })
    .where(eq(siteSettings.id, 1))
    .returning();

  const themeChanged = existing.activeTheme !== parsed.activeTheme;

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: themeChanged ? "theme_change" : "update",
    entityType: "site_settings",
    entityId: "1",
    summary: themeChanged
      ? `Updated site settings and switched theme from ${existing.activeTheme} to ${parsed.activeTheme}.`
      : "Updated global site settings.",
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.siteSettings, PUBLIC_CACHE_TAGS.kpis);
  return updated!;
}

export async function switchAdminTheme(activeTheme: ThemeId, options?: { headers?: Headers }) {
  const actor = await requireAuth({
    roles: ["admin"],
    require2FA: true,
    headers: options?.headers,
  });
  const parsed = themeSwitchSchema.parse({ activeTheme });

  const [existing] = await db
    .select({ id: siteSettings.id, activeTheme: siteSettings.activeTheme })
    .from(siteSettings)
    .where(eq(siteSettings.id, 1))
    .limit(1);
  if (!existing) {
    throw new CmsNotFoundError("Site settings row (id = 1) is not initialized.");
  }

  const [updated] = await db
    .update(siteSettings)
    .set({
      activeTheme: parsed.activeTheme,
      updatedAt: new Date(),
    })
    .where(eq(siteSettings.id, 1))
    .returning();

  await db.insert(auditLogs).values({
    userId: actor.id,
    action: "theme_change",
    entityType: "site_settings",
    entityId: "1",
    summary: `Switched active theme from ${existing.activeTheme} to ${parsed.activeTheme}.`,
  });

  safeRevalidateTags(PUBLIC_CACHE_TAGS.siteSettings);
  return updated!;
}
