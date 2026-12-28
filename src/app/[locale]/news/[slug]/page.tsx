import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { formatDate } from "@/lib/format";
import { getPublicNewsPostBySlug, getPublicSiteSettings } from "@/lib/queries/public";

export const dynamic = "force-dynamic";

export default async function NewsDetailPage({
  params,
}: Readonly<{
  params: Promise<{ locale: string; slug: string }>;
}>) {
  const { locale: rawLocale, slug } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  setRequestLocale(locale);

  const [post, settings, tNews] = await Promise.all([
    getPublicNewsPostBySlug(slug),
    getPublicSiteSettings(),
    getTranslations("news"),
  ]);

  if (!post || !settings.showNewsSection) {
    notFound();
  }

  return (
    <main>
      <section className="border-b border-line bg-brand py-16 text-on-brand md:py-20">
        <div className="theme-container space-y-4">
          <Link
            href="/news"
            className="inline-flex text-xs font-semibold text-accent underline-offset-4 hover:underline"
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
