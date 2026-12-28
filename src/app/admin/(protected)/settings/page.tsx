import { cookies } from "next/headers";
import { SettingsManager } from "@/components/admin/settings-manager";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { listMediaAssets } from "@/lib/admin/media-service";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";
import { getAdminSiteSettings } from "@/lib/admin/settings-service";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const user = await requireAdminPageAuth({ roles: ["admin", "editor"], require2FA: true });
  const [settings, media, cookieStore] = await Promise.all([
    getAdminSiteSettings(),
    listMediaAssets(),
    cookies(),
  ]);
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);

  const publicMedia = media.filter((m) => m.bucketVisibility === "public");
  const mediaOptions = publicMedia
    .filter((m) => m.mimeType.startsWith("image/"))
    .map((m) => ({ id: m.id, label: m.altEn || m.altAr || m.storageKey }));
  const pdfOptions = publicMedia
    .filter((m) => m.mimeType === "application/pdf")
    .map((m) => ({ id: m.id, label: m.altEn || m.altAr || m.storageKey }));

  return (
    <SettingsManager
      locale={locale}
      role={user.role}
      settings={settings}
      mediaOptions={mediaOptions}
      pdfOptions={pdfOptions}
    />
  );
}
