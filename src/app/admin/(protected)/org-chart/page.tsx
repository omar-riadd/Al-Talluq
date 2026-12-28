import { cookies } from "next/headers";
import { OrgChartManager } from "@/components/admin/org-chart-manager";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";
import { listAdminOrgNodes } from "@/lib/admin/supporting-cms-service";

export const dynamic = "force-dynamic";

export default async function AdminOrgChartPage() {
  const user = await requireAdminPageAuth({ roles: ["admin", "editor"], require2FA: true });
  const [items, cookieStore] = await Promise.all([listAdminOrgNodes(), cookies()]);
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);

  return <OrgChartManager locale={locale} role={user.role} items={items} />;
}
