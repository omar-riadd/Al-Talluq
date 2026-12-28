import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/login-form";
import { ADMIN_LOCALE_COOKIE, getAdminDictionary, parseAdminLocale } from "@/lib/admin/i18n";
import { AuthError, requireAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  try {
    const user = await requireAuth({ roles: ["admin", "editor"], require2FA: false });
    if (user.role === "admin" && !user.twoFactorEnabled) {
      redirect("/admin/2fa");
    }
    redirect("/admin");
  } catch (err) {
    if (!(err instanceof AuthError)) {
      throw err;
    }
  }

  const cookieStore = await cookies();
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);
  const dict = getAdminDictionary(locale);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 p-4">
      <div className="mb-6 text-center">
        <p className="text-xl font-bold text-slate-900">{dict.brandTitle}</p>
        <p className="text-sm text-slate-600">{dict.brandSubtitle}</p>
      </div>
      <AdminLoginForm dict={dict} />
    </div>
  );
}
