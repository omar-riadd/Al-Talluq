import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { getLocaleDir, routing } from "@/i18n/routing";
import { DEFAULT_THEME } from "@/lib/themes";
import { THEME_FONT_CLASSNAMES } from "@/lib/themes/fonts";
import "../globals.css";

export const metadata: Metadata = {
  title: "Al-Ta'lluq Golden Trad. & Cont. Est.",
  description: "مؤسسة التألق الذهبية للتجارة والمقاولات — Al-Ta'lluq Golden Trad. & Cont. Est.",
};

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
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      dir={getLocaleDir(locale)}
      data-theme={DEFAULT_THEME}
      className={THEME_FONT_CLASSNAMES}
    >
      <body>
        <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
