import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { getLocaleDir, routing, type AppLocale } from "@/i18n/routing";
import { getPublicSiteSettings } from "@/lib/queries/public";
import { getPublicShellSettings } from "@/lib/queries/shell";
import { buildLocaleLayoutMetadata } from "@/lib/seo/metadata";
import { THEME_FONT_CLASSNAMES } from "@/lib/themes/fonts";
import "../globals.css";

export async function generateMetadata({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  const settings = await getPublicSiteSettings();
  return buildLocaleLayoutMetadata({ locale, settings });
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const [messages, settings] = await Promise.all([getMessages(), getPublicShellSettings()]);
  const companyName = locale === "ar" ? settings.companyNameAr : settings.companyNameEn;

  return (
    <html
      lang={locale}
      dir={getLocaleDir(locale)}
      data-theme={settings.activeTheme}
      data-scroll-behavior="smooth"
      className={THEME_FONT_CLASSNAMES}
    >
      <body className="flex min-h-screen flex-col">
        <NextIntlClientProvider messages={messages}>
          <SiteHeader
            locale={locale}
            companyName={companyName}
            logo={settings.logo}
            showNews={settings.showNewsSection}
            showGallery={settings.showGallerySection}
            showAdminLink={settings.showAdminNavLink}
          />
          <div id="main-content" className="flex-1">
            {children}
          </div>
          <SiteFooter locale={locale} settings={settings} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
