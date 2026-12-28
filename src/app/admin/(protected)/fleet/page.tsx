import { cookies } from "next/headers";
import { FleetManager } from "@/components/admin/fleet-manager";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";
import { listAdminFleet } from "@/lib/admin/supporting-cms-service";

export const dynamic = "force-dynamic";

export default async function AdminFleetPage() {
  const user = await requireAdminPageAuth({ roles: ["admin", "editor"], require2FA: true });
  const [items, cookieStore] = await Promise.all([listAdminFleet(), cookies()]);
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);

  return <FleetManager locale={locale} role={user.role} items={items} />;
}
