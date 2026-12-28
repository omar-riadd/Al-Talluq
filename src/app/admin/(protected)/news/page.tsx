import { cookies } from "next/headers";
import { NewsManager } from "@/components/admin/news-manager";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { listMediaAssets } from "@/lib/admin/media-service";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";
import { listAdminNewsPosts } from "@/lib/admin/supporting-cms-service";

export const dynamic = "force-dynamic";

export default async function AdminNewsPage() {
  const user = await requireAdminPageAuth({ roles: ["admin", "editor"], require2FA: true });
  const [items, media, cookieStore] = await Promise.all([
    listAdminNewsPosts(),
    listMediaAssets(),
    cookies(),
  ]);
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);
  const mediaOptions = media
    .filter((m) => m.bucketVisibility === "public")
    .map((m) => ({ id: m.id, label: m.altEn || m.altAr || m.storageKey }));

  const serialized = items.map((item) => ({
    ...item,
    publishedAt: item.publishedAt ? item.publishedAt.toISOString() : null,
  }));

  return (
    <NewsManager locale={locale} role={user.role} items={serialized} mediaOptions={mediaOptions} />
  );
}
