import type { Metadata } from "next";
import { cookies } from "next/headers";
import "@/app/globals.css";
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from "@/lib/admin/i18n";
import { alexandria } from "@/lib/themes/fonts";

export const metadata: Metadata = {
  title: "Al-Ta'lluq Golden — Admin",
  robots: { index: false, follow: false },
};

export default async function AdminRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);
  const dir = locale === "ar" ? "rtl" : "ltr";

  return (
    <html lang={locale} dir={dir} className={alexandria.variable}>
      <body
        className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased"
        style={{ fontFamily: "var(--font-alexandria), system-ui, sans-serif" }}
      >
        {children}
      </body>
    </html>
  );
}
