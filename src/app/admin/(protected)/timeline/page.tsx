import { cookies } from "next/headers";
import { TimelineManager } from "@/components/admin/timeline-manager";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";
import { listAdminTimelineMilestones } from "@/lib/admin/supporting-cms-service";

export const dynamic = "force-dynamic";

export default async function AdminTimelinePage() {
  const user = await requireAdminPageAuth({ roles: ["admin", "editor"], require2FA: true });
  const [items, cookieStore] = await Promise.all([listAdminTimelineMilestones(), cookies()]);
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);

  return <TimelineManager locale={locale} role={user.role} items={items} />;
}
