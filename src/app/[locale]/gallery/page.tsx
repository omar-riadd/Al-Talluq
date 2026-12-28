import { getTranslations, setRequestLocale } from "next-intl/server";
import { GalleryGrid } from "@/components/gallery/gallery-grid";
import type { AppLocale } from "@/i18n/routing";
import { getPublicGalleryItems } from "@/lib/queries/public";

export default async function GalleryPage({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  setRequestLocale(locale);

  const [tGallery, items] = await Promise.all([
    getTranslations("gallery"),
    getPublicGalleryItems(),
  ]);

  return (
    <main>
      <section className="border-b border-line bg-brand py-16 text-on-brand md:py-20">
        <div className="theme-container space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-accent">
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
