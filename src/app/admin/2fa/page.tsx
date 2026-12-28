import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { TwoFactorPanel } from "@/components/admin/two-factor-panel";
import { ADMIN_LOCALE_COOKIE, getAdminDictionary, parseAdminLocale } from "@/lib/admin/i18n";
import { AuthError, requireAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export default async function AdminTwoFactorPage({
  searchParams,
}: Readonly<{
  searchParams: Promise<{ mode?: string }>;
}>) {
  const { mode: queryMode } = await searchParams;
  const cookieStore = await cookies();
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);
  const dict = getAdminDictionary(locale);

  let mode: "verify" | "enroll" | "enabled" = "enroll";
  let isAdminMandatory = false;

  try {
    const user = await requireAuth({ roles: ["admin", "editor"], require2FA: false });
    if (user.twoFactorEnabled) {
      mode = "enabled";
    } else {
      mode = "enroll";
      isAdminMandatory = user.role === "admin";
    }
  } catch (err) {
    if (err instanceof AuthError && err.code === "PASSWORD_CHANGE_REQUIRED") {
      redirect("/admin/change-password");
    } else if (
      err instanceof AuthError &&
      err.code === "UNAUTHENTICATED" &&
      queryMode === "verify"
    ) {
      // Better Auth sets a temporary 2FA verification cookie after password sign-in
      mode = "verify";
    } else {
      redirect("/admin/login");
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 p-4">
      <div className="mb-6 text-center">
        <p className="text-xl font-bold text-slate-900">{dict.brandTitle}</p>
        <p className="text-sm text-slate-600">{dict.brandSubtitle}</p>
      </div>
      <TwoFactorPanel mode={mode} isAdminMandatory={isAdminMandatory} dict={dict} />
    </div>
  );
}
