import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { BidiLtr } from "@/lib/format";
import {
  getPublicProjects,
  getPublicServiceBySlug,
  getPublicSiteSettings,
} from "@/lib/queries/public";
import { buildBreadcrumbJsonLd, buildServiceJsonLd } from "@/lib/seo/json-ld";
import { buildLocalizedPageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: Readonly<{
  params: Promise<{ locale: string; slug: string }>;
}>): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  const [service, settings] = await Promise.all([
    getPublicServiceBySlug(slug),
    getPublicSiteSettings(),
  ]);

  if (!service) {
    return buildLocalizedPageMetadata({
      locale,
      path: `/services/${slug}`,
      title: locale === "ar" ? "الخدمة غير موجودة" : "Service Not Found",
      description: "",
      settings,
      noIndex: true,
    });
  }

  return buildLocalizedPageMetadata({
    locale,
    path: `/services/${service.slug}`,
    title: locale === "ar" ? service.titleAr : service.titleEn,
    description: locale === "ar" ? service.summaryAr : service.summaryEn,
    settings,
    ogImageUrl: service.coverMedia?.publicUrl ?? null,
  });
}

export default async function ServiceDetailPage({
  params,
}: Readonly<{
  params: Promise<{ locale: string; slug: string }>;
}>) {
  const { locale: rawLocale, slug } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  setRequestLocale(locale);

  const [service, settings] = await Promise.all([
    getPublicServiceBySlug(slug),
    getPublicSiteSettings(),
  ]);
  if (!service) {
    notFound();
  }

  const [tServices, tNav, tStatus, linkedProjects] = await Promise.all([
    getTranslations("services"),
    getTranslations("nav"),
    getTranslations("projectStatus"),
    getPublicProjects({ serviceSlug: service.slug }),
  ]);

  const title = locale === "ar" ? service.titleAr : service.titleEn;
  const summary = locale === "ar" ? service.summaryAr : service.summaryEn;
  const description = locale === "ar" ? service.descriptionAr : service.descriptionEn;
  const capabilities = locale === "ar" ? service.capabilitiesAr : service.capabilitiesEn;

  const coverAlt =
    (locale === "ar" ? service.coverMedia?.altAr : service.coverMedia?.altEn)?.trim() || title;

  const serviceJsonLd = buildServiceJsonLd({ locale, service, settings });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd({
    locale,
    items: [
      { name: tNav("home"), path: "" },
      { name: tNav("services"), path: "/services" },
      { name: title, path: `/services/${service.slug}` },
    ],
  });

  return (
    <main>
      <JsonLd data={serviceJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <section className="border-b border-line bg-brand py-16 text-on-brand md:py-20">
        <div className="theme-container space-y-4">
          <Link
            href="/services"
            className="inline-flex min-h-6 items-center text-xs font-semibold text-brand-accent underline-offset-4 hover:underline"
          >
            {tServices("backToServices")}
          </Link>
          <h1 className="max-w-3xl font-display text-3xl font-bold leading-tight md:text-5xl">
            {title}
          </h1>
          <p className="max-w-3xl text-base text-on-brand/85">{summary}</p>
        </div>
      </section>

      <section className="border-b border-line bg-paper py-16">
        <div
          className={
            service.coverMedia
              ? "theme-container grid items-start gap-8 lg:grid-cols-12"
              : "theme-container flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between"
          }
        >
          <div className={service.coverMedia ? "space-y-6 lg:col-span-7" : "max-w-3xl space-y-6"}>
            <p className="whitespace-pre-line text-base leading-relaxed text-ink-muted">
              {description || summary}
            </p>
            {capabilities.length > 0 ? (
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-ink">
                  {tServices("capabilitiesTitle")}
                </h2>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {capabilities.map((cap) => (
                    <li
                      key={cap}
                      className="border-s-4 border-accent bg-surface px-4 py-2.5 text-sm font-medium text-ink"
                    >
                      {cap}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {service.coverMedia ? (
              <div className="pt-2">
                <Link
                  href="/contact"
                  className="inline-flex min-h-12 items-center bg-accent px-6 py-3 text-sm font-bold text-on-accent"
                  style={{ borderRadius: "var(--theme-radius)" }}
                >
                  {tServices("requestQuoteForService")}
                </Link>
              </div>
            ) : null}
          </div>

          {service.coverMedia ? (
            <div
              className="overflow-hidden border border-line bg-surface lg:col-span-5"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={service.coverMedia.publicUrl}
                alt={coverAlt}
                className="aspect-[16/10] w-full object-cover"
              />
            </div>
          ) : (
            <div className="shrink-0">
              <Link
                href="/contact"
                className="inline-flex min-h-12 items-center bg-accent px-6 py-3 text-sm font-bold text-on-accent"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                {tServices("requestQuoteForService")}
              </Link>
            </div>
          )}
        </div>
      </section>

      <section className="bg-surface-alt py-16">
        <div className="theme-container space-y-6">
          <h2 className="font-display text-2xl font-bold text-ink md:text-3xl">
            {tServices("relatedProjectsTitle")}
          </h2>

          {linkedProjects.length === 0 ? (
            <p className="border border-line bg-surface p-6 text-sm text-ink-muted">
              {tServices("relatedProjectsEmpty")}
            </p>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {linkedProjects.map((project) => (
                <article
                  key={project.id}
                  className="flex flex-col border border-line bg-surface p-5 text-ink transition-colors hover:border-accent"
                  style={{ borderRadius: "var(--theme-radius)" }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="border border-accent/60 bg-accent/15 px-2 py-0.5 font-semibold text-ink">
                      {tStatus(project.status)}
                    </span>
                    {project.year ? (
                      <span className="tabular-nums text-ink-muted">
                        <BidiLtr>{project.year}</BidiLtr>
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold text-ink">
                    <Link href={`/projects/${project.slug}`} className="hover:underline">
                      {locale === "ar" ? project.titleAr : project.titleEn}
                    </Link>
                  </h3>
                  <p className="mt-2 text-xs text-ink-muted">
                    {locale === "ar" ? project.governorateAr : project.governorateEn}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
