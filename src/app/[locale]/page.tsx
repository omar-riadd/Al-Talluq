import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FeaturedProjectsSection } from "@/components/home/featured-projects-section";
import { PlaceholderFrame } from "@/components/placeholder-frame";
import { JsonLd } from "@/components/seo/json-ld";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { BidiLtr, formatDate } from "@/lib/format";
import {
  getPublicClientEntities,
  getPublicContentBlockByKey,
  getPublicFeaturedProjects,
  getPublicKpis,
  getPublicNewsPosts,
  getPublicProjects,
  getPublicServices,
  getPublicSiteSettings,
} from "@/lib/queries/public";
import { buildOrganizationJsonLd } from "@/lib/seo/json-ld";
import { buildLocalizedPageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  const settings = await getPublicSiteSettings();
  const companyName = locale === "ar" ? settings.companyNameAr : settings.companyNameEn;
  const heroTitle = locale === "ar" ? settings.heroTitleAr : settings.heroTitleEn;
  const heroSubtitle = locale === "ar" ? settings.heroSubtitleAr : settings.heroSubtitleEn;

  return buildLocalizedPageMetadata({
    locale,
    path: "",
    title: companyName,
    description: heroSubtitle || heroTitle || companyName,
    settings,
    useAbsoluteTitle: true,
  });
}

export default async function LocaleHomePage({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  setRequestLocale(locale);

  const [
    tHome,
    tCommon,
    settings,
    kpis,
    introBlock,
    servicesList,
    featuredProjects,
    clientsList,
    latestNews,
  ] = await Promise.all([
    getTranslations("home"),
    getTranslations("common"),
    getPublicSiteSettings(),
    getPublicKpis(),
    getPublicContentBlockByKey("intro"),
    getPublicServices(),
    getPublicFeaturedProjects(6),
    getPublicClientEntities(),
    getPublicNewsPosts(3),
  ]);

  const projectsToShow =
    featuredProjects.length > 0 ? featuredProjects : (await getPublicProjects()).slice(0, 6);

  const heroTitle = locale === "ar" ? settings.heroTitleAr : settings.heroTitleEn;
  const heroSubtitle = locale === "ar" ? settings.heroSubtitleAr : settings.heroSubtitleEn;
  const introTitle = introBlock
    ? locale === "ar"
      ? introBlock.titleAr
      : introBlock.titleEn
    : locale === "ar"
      ? settings.companyNameAr
      : settings.companyNameEn;
  const introBody = introBlock ? (locale === "ar" ? introBlock.bodyAr : introBlock.bodyEn) : "";

  const kpiItems = [
    { value: `${kpis.yearsInBusiness}+`, label: tHome("kpis.yearsLabel") },
    { value: `${kpis.publishedProjects}+`, label: tHome("kpis.projectsLabel") },
    { value: `${kpis.governoratesServed}`, label: tHome("kpis.governoratesLabel") },
    ...(settings.showFleetSection && kpis.fleetUnits > 0
      ? [{ value: `${kpis.fleetUnits}+`, label: tHome("kpis.fleetLabel") }]
      : []),
  ];

  const telHref = `tel:${settings.phone.replace(/\s+/g, "")}`;
  const organizationJsonLd = buildOrganizationJsonLd({ locale, settings });

  return (
    <main>
      <JsonLd data={organizationJsonLd} />
      {/* 1. Theme-Adaptive Hero */}
      <section className="relative overflow-hidden border-b border-line bg-brand text-on-brand">
        <div className="theme-container grid items-center gap-10 py-16 md:py-24 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex flex-wrap items-center gap-3 border border-brand-accent/60 bg-on-brand/5 px-3.5 py-1.5 text-xs font-semibold text-brand-accent">
              <span>{tHome("heroBadge")}</span>
              <span aria-hidden="true">·</span>
              <span>
                {tCommon("crLabel")}: <BidiLtr>{settings.crNumber}</BidiLtr>
              </span>
              {settings.vatNumber ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {tCommon("vatLabel")}: <BidiLtr>{settings.vatNumber}</BidiLtr>
                  </span>
                </>
              ) : null}
            </div>

            <h1 className="font-display text-4xl font-bold leading-tight text-on-brand sm:text-5xl lg:text-6xl">
              {heroTitle}
            </h1>

            {heroSubtitle ? (
              <p className="max-w-2xl text-base text-on-brand/85 sm:text-lg">{heroSubtitle}</p>
            ) : null}

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/projects"
                className="inline-flex min-h-12 items-center bg-brand-accent px-6 py-3 text-sm font-bold text-on-brand-accent transition-opacity hover:opacity-90"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                {tHome("heroPrimaryCta")}
              </Link>
              <Link
                href="/contact"
                className="inline-flex min-h-12 items-center border border-on-brand/40 px-6 py-3 text-sm font-semibold text-on-brand transition-colors hover:border-brand-accent hover:text-brand-accent"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                {tHome("heroSecondaryCta")}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <PlaceholderFrame
              variant="construction"
              label={locale === "ar" ? settings.companyNameAr : settings.companyNameEn}
              aspectClassName="aspect-[4/3]"
              showPreviewBadge={false}
              className="border-on-brand/20"
            />
          </div>
        </div>
      </section>

      {/* 2. Dynamic KPI Strip (client count & fleet hidden per approved v2 decisions) */}
      <section className="border-b border-line bg-surface text-ink" data-testid="home-kpi-strip">
        <div
          className={`theme-container grid gap-6 py-10 sm:grid-cols-2 ${
            kpiItems.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"
          }`}
        >
          {kpiItems.map((item) => (
            <div key={item.label} className="border-s-4 border-accent ps-4">
              <strong className="block font-display text-4xl font-bold tabular-nums text-ink md:text-5xl">
                <BidiLtr>{item.value}</BidiLtr>
              </strong>
              <span className="mt-1 block text-sm text-ink-muted">{item.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Company Intro */}
      {introBody ? (
        <section className="border-b border-line bg-paper py-16 md:py-24">
          <div className="theme-container grid items-start gap-10 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-4">
              <p className="text-xs font-bold uppercase tracking-wider text-accent-text">
                {tHome("introEyebrow")}
              </p>
              <h2 className="font-display text-3xl font-bold text-ink md:text-4xl">{introTitle}</h2>
            </div>
            <div className="space-y-6 lg:col-span-8">
              <p className="max-w-3xl whitespace-pre-line text-base leading-relaxed text-ink-muted sm:text-lg">
                {introBody}
              </p>
              <Link
                href="/about"
                className="inline-flex min-h-11 items-center border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-accent hover:bg-accent hover:text-on-accent"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                {tHome("introCta")}
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {/* 4. Core Services Grid */}
      <section className="border-b border-line bg-surface-alt py-16 md:py-24">
        <div className="theme-container">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-accent-text">
                {tHome("servicesEyebrow")}
              </p>
              <h2 className="font-display text-3xl font-bold text-ink md:text-4xl">
                {tHome("servicesTitle")}
              </h2>
              <p className="text-base text-ink-muted">{tHome("servicesSubtitle")}</p>
            </div>
            <Link
              href="/services"
              className="inline-flex min-h-11 items-center border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-accent hover:bg-accent hover:text-on-accent"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              {tHome("servicesViewAll")}
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {servicesList.map((service, index) => {
              const serviceTitle = locale === "ar" ? service.titleAr : service.titleEn;
              const coverAlt =
                (locale === "ar" ? service.coverMedia?.altAr : service.coverMedia?.altEn)?.trim() ||
                serviceTitle;
              return (
                <article
                  key={service.id}
                  className="flex flex-col overflow-hidden border border-line bg-surface text-ink transition-colors hover:border-accent"
                  style={{ borderRadius: "var(--theme-radius)" }}
                >
                  {service.coverMedia ? (
                    <Link
                      href={`/services/${service.slug}`}
                      className="block border-b border-line bg-paper"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={service.coverMedia.publicUrl}
                        alt={coverAlt}
                        className="aspect-[16/10] w-full object-cover"
                        loading="lazy"
                      />
                    </Link>
                  ) : null}
                  <div className="flex flex-1 flex-col p-6">
                    <span className="font-display text-xs font-bold tabular-nums text-accent-text">
                      <BidiLtr>{String(index + 1).padStart(2, "0")}</BidiLtr>
                    </span>
                    <h3 className="mt-2 font-display text-xl font-bold text-ink">
                      <Link href={`/services/${service.slug}`} className="hover:underline">
                        {serviceTitle}
                      </Link>
                    </h3>
                    <p className="mt-3 flex-1 text-sm text-ink-muted">
                      {locale === "ar" ? service.summaryAr : service.summaryEn}
                    </p>
                    <div className="mt-5">
                      <Link
                        href={`/services/${service.slug}`}
                        className="inline-flex min-h-6 items-center text-xs font-semibold text-ink underline-offset-4 hover:text-accent-text hover:underline"
                      >
                        {tCommon("learnMore")}
                        <span className="sr-only"> — {serviceTitle}</span>
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Featured Projects (interactive status filter + accessible <dialog> modal) */}
      <FeaturedProjectsSection
        projects={projectsToShow}
        locale={locale}
        numeralStyle={settings.numeralStyle}
      />

      {/* 6. Government Entities / Clients Strip */}
      {clientsList.length > 0 ? (
        <section className="border-b border-line bg-surface py-16 md:py-20">
          <div className="theme-container">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-accent-text">
                  {tHome("clientsEyebrow")}
                </p>
                <h2 className="font-display text-3xl font-bold text-ink md:text-4xl">
                  {tHome("clientsTitle")}
                </h2>
                <p className="text-base text-ink-muted">{tHome("clientsSubtitle")}</p>
              </div>
              <Link
                href="/credentials"
                className="inline-flex min-h-11 items-center border border-line bg-paper px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-accent hover:bg-accent hover:text-on-accent"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                {tHome("clientsViewAll")}
              </Link>
            </div>

            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {clientsList.map((client) => (
                <li
                  key={client.id}
                  className="flex items-center border border-line bg-paper px-4 py-4 text-sm font-semibold text-ink"
                  style={{ borderRadius: "var(--theme-radius)" }}
                >
                  {locale === "ar" ? client.nameAr : client.nameEn}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* 7. Latest News (automatically hidden when showNewsSection is false or 0 published posts) */}
      {settings.showNewsSection && latestNews.length > 0 ? (
        <section className="border-b border-line bg-paper py-16 md:py-20">
          <div className="theme-container">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-accent-text">
                  {tHome("newsEyebrow")}
                </p>
                <h2 className="font-display text-3xl font-bold text-ink md:text-4xl">
                  {tHome("newsTitle")}
                </h2>
              </div>
              <Link
                href="/news"
                className="inline-flex min-h-11 items-center border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-accent hover:bg-accent hover:text-on-accent"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                {tHome("newsViewAll")}
              </Link>
            </div>

            <ul className="mt-8 divide-y divide-line border-y border-line">
              {latestNews.map((post) => (
                <li
                  key={post.id}
                  className="flex flex-wrap items-baseline justify-between gap-4 py-5"
                >
                  <Link
                    href={`/news/${post.slug}`}
                    className="font-display text-xl font-bold text-ink hover:text-accent-text"
                  >
                    {locale === "ar" ? post.titleAr : post.titleEn}
                  </Link>
                  {post.publishedAt ? (
                    <time
                      dateTime={post.publishedAt}
                      className="tabular-nums text-sm text-ink-muted"
                    >
                      {formatDate(post.publishedAt, {
                        locale,
                        numeralStyle: settings.numeralStyle,
                      })}
                    </time>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* 8. Contact CTA Band */}
      <section className="bg-surface-alt py-16 md:py-20">
        <div className="theme-container flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-display text-3xl font-bold text-ink md:text-4xl">
              {tHome("ctaTitle")}
            </h2>
            <p className="text-base text-ink-muted">{tHome("ctaSubtitle")}</p>
            <p className="text-sm font-medium text-ink">
              {tCommon("phoneLabel")}:{" "}
              <a
                href={telHref}
                className="underline-offset-4 hover:text-accent-text hover:underline"
              >
                <BidiLtr>{settings.phone}</BidiLtr>
              </a>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/contact"
              className="inline-flex min-h-12 items-center bg-accent px-6 py-3 text-sm font-bold text-on-accent transition-opacity hover:opacity-90"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              {tHome("ctaPrimary")}
            </Link>
            <Link
              href="/credentials"
              className="inline-flex min-h-12 items-center border border-line bg-surface px-6 py-3 text-sm font-semibold text-ink transition-colors hover:border-accent"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              {tHome("ctaSecondary")}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
