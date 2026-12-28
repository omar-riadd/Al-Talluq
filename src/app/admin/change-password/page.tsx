import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ChangePasswordForm } from "@/components/admin/change-password-form";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";

export const dynamic = "force-dynamic";

export default async function AdminChangePasswordPage() {
  const user = await requireAdminPageAuth({
    roles: ["admin", "editor"],
    require2FA: false,
    allowPasswordChangePending: true,
  });

  if (!user.mustChangePassword) {
    redirect(user.role === "admin" && !user.twoFactorEnabled ? "/admin/2fa" : "/admin");
  }

  const cookieStore = await cookies();
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);

  return <ChangePasswordForm locale={locale} />;
}
