import { cookies } from "next/headers";
import { MediaLibrary } from "@/components/admin/media-library";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { listMediaAssets } from "@/lib/admin/media-service";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";

export const dynamic = "force-dynamic";

export default async function AdminMediaPage() {
  const user = await requireAdminPageAuth({ roles: ["admin", "editor"], require2FA: true });
  const [assets, cookieStore] = await Promise.all([listMediaAssets(), cookies()]);
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);

  return <MediaLibrary locale={locale} role={user.role} assets={assets} />;
}
