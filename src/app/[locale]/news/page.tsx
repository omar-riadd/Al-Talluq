import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { formatDate } from "@/lib/format";
import { getPublicNewsPosts, getPublicSiteSettings } from "@/lib/queries/public";
import { buildBreadcrumbJsonLd } from "@/lib/seo/json-ld";
import { buildLocalizedPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  const [tNews, settings] = await Promise.all([
    getTranslations({ locale, namespace: "news" }),
    getPublicSiteSettings(),
  ]);

  return buildLocalizedPageMetadata({
    locale,
    path: "/news",
    title: tNews("eyebrow"),
    description: tNews("subtitle"),
    settings,
  });
}

export default async function NewsPage({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  setRequestLocale(locale);

  const [tNews, tNav, tEmpty, settings, posts] = await Promise.all([
    getTranslations("news"),
    getTranslations("nav"),
    getTranslations("emptyStates"),
    getPublicSiteSettings(),
    getPublicNewsPosts(),
  ]);

  const visiblePosts = settings.showNewsSection ? posts : [];
  const breadcrumbJsonLd = buildBreadcrumbJsonLd({
    locale,
    items: [
      { name: tNav("home"), path: "" },
      { name: tNav("news"), path: "/news" },
    ],
  });

  return (
    <main>
      <JsonLd data={breadcrumbJsonLd} />
      <section className="border-b border-line bg-brand py-16 text-on-brand md:py-20">
        <div className="theme-container space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-accent">
            {tNews("eyebrow")}
          </p>
          <h1 className="max-w-3xl font-display text-3xl font-bold leading-tight md:text-5xl">
            {tNews("title")}
          </h1>
          <p className="max-w-2xl text-base text-on-brand/85">{tNews("subtitle")}</p>
        </div>
      </section>

      <section className="bg-paper py-12 md:py-16">
        <div className="theme-container">
          {visiblePosts.length === 0 ? (
            <p className="border border-line bg-surface p-10 text-center text-ink-muted">
              {tEmpty("noNews")}
            </p>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {visiblePosts.map((post) => (
                <article
                  key={post.id}
                  className="flex flex-col border border-line bg-surface p-6 text-ink transition-colors hover:border-accent"
                  style={{ borderRadius: "var(--theme-radius)" }}
                >
                  {post.publishedAt ? (
                    <time
                      dateTime={post.publishedAt}
                      className="tabular-nums text-xs text-ink-muted"
                    >
                      {formatDate(post.publishedAt, {
                        locale,
                        numeralStyle: settings.numeralStyle,
                      })}
                    </time>
                  ) : null}
                  <h2 className="mt-2 font-display text-xl font-bold text-ink">
                    <Link href={`/news/${post.slug}`} className="hover:underline">
                      {locale === "ar" ? post.titleAr : post.titleEn}
                    </Link>
                  </h2>
                  {(locale === "ar" ? post.excerptAr : post.excerptEn) ? (
                    <p className="mt-3 flex-1 text-sm text-ink-muted">
                      {locale === "ar" ? post.excerptAr : post.excerptEn}
                    </p>
                  ) : null}
                  <div className="mt-5">
                    <Link
                      href={`/news/${post.slug}`}
                      className="inline-flex min-h-6 items-center text-xs font-semibold text-ink underline-offset-4 hover:text-accent-text hover:underline"
                    >
                      {tNews("readMore")}
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
