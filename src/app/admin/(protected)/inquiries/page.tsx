import { cookies } from "next/headers";
import { InquiriesManager } from "@/components/admin/inquiries-manager";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { countExpiredArchivedCvs, listAdminInquiries } from "@/lib/admin/inquiries-service";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";

export const dynamic = "force-dynamic";

export default async function AdminInquiriesPage() {
  const user = await requireAdminPageAuth({ roles: ["admin", "editor"], require2FA: true });
  const [rows, expiredInfo, cookieStore] = await Promise.all([
    listAdminInquiries(),
    user.role === "admin"
      ? countExpiredArchivedCvs()
      : Promise.resolve({ count: 0, cutoffIso: "" }),
    cookies(),
  ]);
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);

  const serialized = rows.map((row) => ({
    ...row,
    consentAcceptedAt: row.consentAcceptedAt.toISOString(),
    archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }));

  return (
    <InquiriesManager
      locale={locale}
      role={user.role}
      items={serialized}
      expiredCvCount={expiredInfo.count}
    />
  );
}
