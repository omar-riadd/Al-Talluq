import { cookies } from "next/headers";
import { GalleryManager } from "@/components/admin/gallery-manager";
import { listAdminGalleryItems, listAdminProjects } from "@/lib/admin/cms-service";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { listMediaAssets } from "@/lib/admin/media-service";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";

export const dynamic = "force-dynamic";

export default async function AdminGalleryPage() {
  const user = await requireAdminPageAuth({ roles: ["admin", "editor"], require2FA: true });
  const [items, projects, media, cookieStore] = await Promise.all([
    listAdminGalleryItems(),
    listAdminProjects(),
    listMediaAssets(),
    cookies(),
  ]);
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);
  const mediaOptions = media
    .filter((m) => m.bucketVisibility === "public")
    .map((m) => ({ id: m.id, label: m.altEn || m.altAr || m.storageKey }));

  return (
    <GalleryManager
      locale={locale}
      role={user.role}
      items={items}
      mediaOptions={mediaOptions}
      projects={projects.map((p) => ({
        id: p.id,
        label: locale === "ar" ? p.titleAr : p.titleEn,
      }))}
    />
  );
}
