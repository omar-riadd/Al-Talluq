import { cookies } from "next/headers";
import { ContentManager } from "@/components/admin/content-manager";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { listMediaAssets } from "@/lib/admin/media-service";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";
import { listAdminContentBlocks } from "@/lib/admin/supporting-cms-service";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const user = await requireAdminPageAuth({ roles: ["admin", "editor"], require2FA: true });
  const [items, media, cookieStore] = await Promise.all([
    listAdminContentBlocks(),
    listMediaAssets(),
    cookies(),
  ]);
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);
  const mediaOptions = media
    .filter((m) => m.bucketVisibility === "public")
    .map((m) => ({ id: m.id, label: m.altEn || m.altAr || m.storageKey }));

  return (
    <ContentManager locale={locale} role={user.role} items={items} mediaOptions={mediaOptions} />
  );
}
