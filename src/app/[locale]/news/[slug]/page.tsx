import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { formatDate } from "@/lib/format";
import { getPublicNewsPostBySlug, getPublicSiteSettings } from "@/lib/queries/public";
import { buildBreadcrumbJsonLd } from "@/lib/seo/json-ld";
import { buildLocalizedPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: Readonly<{
  params: Promise<{ locale: string; slug: string }>;
}>): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  const [post, settings] = await Promise.all([
    getPublicNewsPostBySlug(slug),
    getPublicSiteSettings(),
  ]);

  if (!post || !settings.showNewsSection) {
    return buildLocalizedPageMetadata({
      locale,
      path: `/news/${slug}`,
      title: locale === "ar" ? "الخبر غير موجود" : "Announcement Not Found",
      description: "",
      settings,
      noIndex: true,
    });
  }

  const title = locale === "ar" ? post.titleAr : post.titleEn;
  const excerpt = locale === "ar" ? post.excerptAr : post.excerptEn;

  return buildLocalizedPageMetadata({
    locale,
    path: `/news/${post.slug}`,
    title,
    description: excerpt || title,
    settings,
    ogImageUrl: post.coverMedia?.publicUrl ?? null,
  });
}

export default async function NewsDetailPage({
  params,
}: Readonly<{
  params: Promise<{ locale: string; slug: string }>;
}>) {
  const { locale: rawLocale, slug } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  setRequestLocale(locale);

  const [post, settings, tNews, tNav] = await Promise.all([
    getPublicNewsPostBySlug(slug),
    getPublicSiteSettings(),
    getTranslations("news"),
    getTranslations("nav"),
  ]);

  if (!post || !settings.showNewsSection) {
    notFound();
  }

  const breadcrumbJsonLd = buildBreadcrumbJsonLd({
    locale,
    items: [
      { name: tNav("home"), path: "" },
      { name: tNav("news"), path: "/news" },
      { name: locale === "ar" ? post.titleAr : post.titleEn, path: `/news/${post.slug}` },
    ],
  });

  return (
    <main>
      <JsonLd data={breadcrumbJsonLd} />
      <section className="border-b border-line bg-brand py-16 text-on-brand md:py-20">
        <div className="theme-container space-y-4">
          <Link
            href="/news"
            className="inline-flex min-h-6 items-center text-xs font-semibold text-brand-accent underline-offset-4 hover:underline"
          >
            {tNews("backToNews")}
          </Link>
          {post.publishedAt ? (
            <time
              dateTime={post.publishedAt}
              className="block tabular-nums text-xs text-on-brand/75"
            >
              {formatDate(post.publishedAt, {
                locale,
                numeralStyle: settings.numeralStyle,
                dateStyle: "long",
              })}
            </time>
          ) : null}
          <h1 className="max-w-4xl font-display text-3xl font-bold leading-tight md:text-5xl">
            {locale === "ar" ? post.titleAr : post.titleEn}
          </h1>
        </div>
      </section>

      <article className="bg-paper py-12 md:py-16">
        <div className="theme-container max-w-3xl space-y-6">
          {post.coverMedia ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.coverMedia.publicUrl}
              alt={locale === "ar" ? post.coverMedia.altAr : post.coverMedia.altEn}
              className="aspect-[16/9] w-full border border-line object-cover"
              style={{ borderRadius: "var(--theme-radius)" }}
            />
          ) : null}
          <div className="whitespace-pre-line text-base leading-relaxed text-ink-muted">
            {locale === "ar" ? post.bodyAr : post.bodyEn}
          </div>
        </div>
      </article>
    </main>
  );
}
