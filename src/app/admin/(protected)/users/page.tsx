import { cookies } from "next/headers";
import { UsersManager } from "@/components/admin/users-manager";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";
import { listAdminUsers } from "@/lib/admin/users-service";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const actor = await requireAdminPageAuth({ roles: ["admin"], require2FA: true });
  const [rows, cookieStore] = await Promise.all([listAdminUsers(), cookies()]);
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);

  const serialized = rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));

  return <UsersManager locale={locale} currentUserId={actor.id} items={serialized} />;
}
