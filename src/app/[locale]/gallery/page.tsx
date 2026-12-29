import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { GalleryGrid } from "@/components/gallery/gallery-grid";
import { JsonLd } from "@/components/seo/json-ld";
import type { AppLocale } from "@/i18n/routing";
import { getPublicGalleryItems, getPublicSiteSettings } from "@/lib/queries/public";
import { buildBreadcrumbJsonLd } from "@/lib/seo/json-ld";
import { buildLocalizedPageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  const [tGallery, settings] = await Promise.all([
    getTranslations({ locale, namespace: "gallery" }),
    getPublicSiteSettings(),
  ]);

  return buildLocalizedPageMetadata({
    locale,
    path: "/gallery",
    title: tGallery("eyebrow"),
    description: tGallery("subtitle"),
    settings,
  });
}

export default async function GalleryPage({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  setRequestLocale(locale);

  const [tGallery, tNav, items] = await Promise.all([
    getTranslations("gallery"),
    getTranslations("nav"),
    getPublicGalleryItems(),
  ]);

  const breadcrumbJsonLd = buildBreadcrumbJsonLd({
    locale,
    items: [
      { name: tNav("home"), path: "" },
      { name: tNav("gallery"), path: "/gallery" },
    ],
  });

  return (
    <main>
      <JsonLd data={breadcrumbJsonLd} />
      <section className="border-b border-line bg-brand py-16 text-on-brand md:py-20">
        <div className="theme-container space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-accent">
            {tGallery("eyebrow")}
          </p>
          <h1 className="max-w-3xl font-display text-3xl font-bold leading-tight md:text-5xl">
            {tGallery("title")}
          </h1>
          <p className="max-w-2xl text-base text-on-brand/85">{tGallery("subtitle")}</p>
        </div>
      </section>

      <section className="bg-paper py-12 md:py-16">
        <div className="theme-container">
          <GalleryGrid items={items} locale={locale} />
        </div>
      </section>
    </main>
  );
}
