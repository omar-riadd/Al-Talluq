import { cookies } from "next/headers";
import { AdminShell } from "@/components/admin/admin-shell";
import { ADMIN_LOCALE_COOKIE, getAdminDictionary, parseAdminLocale } from "@/lib/admin/i18n";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";

export const dynamic = "force-dynamic";

export default async function AdminProtectedLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requireAdminPageAuth({ roles: ["admin", "editor"], require2FA: true });

  const cookieStore = await cookies();
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);
  const dict = getAdminDictionary(locale);

  return (
    <AdminShell
      locale={locale}
      dict={dict}
      user={{
        name: user.name,
        email: user.email,
        role: user.role,
        twoFactorEnabled: user.twoFactorEnabled,
      }}
    >
      {children}
    </AdminShell>
  );
}
