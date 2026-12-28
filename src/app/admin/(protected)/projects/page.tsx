import { cookies } from "next/headers";
import { ProjectsManager } from "@/components/admin/projects-manager";
import { listAdminClients, listAdminProjects, listAdminServices } from "@/lib/admin/cms-service";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { listMediaAssets } from "@/lib/admin/media-service";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";

export const dynamic = "force-dynamic";

export default async function AdminProjectsPage() {
  const user = await requireAdminPageAuth({ roles: ["admin", "editor"], require2FA: true });
  const [items, services, clients, media, cookieStore] = await Promise.all([
    listAdminProjects(),
    listAdminServices(),
    listAdminClients(),
    listMediaAssets(),
    cookies(),
  ]);
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);
  const mediaOptions = media
    .filter((m) => m.bucketVisibility === "public")
    .map((m) => ({ id: m.id, label: m.altEn || m.altAr || m.storageKey }));

  return (
    <ProjectsManager
      locale={locale}
      role={user.role}
      items={items}
      services={services.map((s) => ({
        id: s.id,
        label: locale === "ar" ? s.titleAr : s.titleEn,
      }))}
      clients={clients.map((c) => ({
        id: c.id,
        label: locale === "ar" ? c.nameAr : c.nameEn,
      }))}
      mediaOptions={mediaOptions}
    />
  );
}
