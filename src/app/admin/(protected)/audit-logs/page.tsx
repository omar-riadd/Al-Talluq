import { cookies } from "next/headers";
import { AuditLogsViewer } from "@/components/admin/audit-logs-viewer";
import { listAdminAuditLogs } from "@/lib/admin/audit-service";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  await requireAdminPageAuth({ roles: ["admin"], require2FA: true });
  const [rows, cookieStore] = await Promise.all([listAdminAuditLogs({ limit: 200 }), cookies()]);
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);

  const serialized = rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));

  return <AuditLogsViewer locale={locale} items={serialized} />;
}
