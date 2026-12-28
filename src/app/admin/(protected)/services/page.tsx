import { cookies } from "next/headers";
import { ServicesManager } from "@/components/admin/services-manager";
import { listAdminServices } from "@/lib/admin/cms-service";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { listMediaAssets } from "@/lib/admin/media-service";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";

export const dynamic = "force-dynamic";

export default async function AdminServicesPage() {
  const user = await requireAdminPageAuth({ roles: ["admin", "editor"], require2FA: true });
  const [items, media, cookieStore] = await Promise.all([
    listAdminServices(),
    listMediaAssets(),
    cookies(),
  ]);
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);
  const mediaOptions = media
    .filter((m) => m.bucketVisibility === "public")
    .map((m) => ({ id: m.id, label: m.altEn || m.altAr || m.storageKey }));

  return (
    <ServicesManager locale={locale} role={user.role} items={items} mediaOptions={mediaOptions} />
  );
}
