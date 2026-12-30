import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PlaceholderFrame } from "@/components/placeholder-frame";
import { JsonLd } from "@/components/seo/json-ld";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { BidiLtr, formatDate, formatOMR } from "@/lib/format";
import { getPublicProjectBySlug, getPublicSiteSettings } from "@/lib/queries/public";
import { buildBreadcrumbJsonLd } from "@/lib/seo/json-ld";
import { buildLocalizedPageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: Readonly<{
  params: Promise<{ locale: string; slug: string }>;
}>): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  const [project, settings] = await Promise.all([
    getPublicProjectBySlug(slug),
    getPublicSiteSettings(),
  ]);

  if (!project) {
    return buildLocalizedPageMetadata({
      locale,
      path: `/projects/${slug}`,
      title: locale === "ar" ? "المشروع غير موجود" : "Project Not Found",
      description: "",
      settings,
      noIndex: true,
    });
  }

  const title = locale === "ar" ? project.titleAr : project.titleEn;
  const summary = locale === "ar" ? project.summaryAr : project.summaryEn;
  const coverUrl = project.coverMedia?.publicUrl ?? project.gallery[0]?.media.publicUrl ?? null;

  return buildLocalizedPageMetadata({
    locale,
    path: `/projects/${project.slug}`,
    title,
    description: summary || title,
    settings,
    ogImageUrl: coverUrl,
  });
}

export default async function ProjectDetailPage({
  params,
}: Readonly<{
  params: Promise<{ locale: string; slug: string }>;
}>) {
  const { locale: rawLocale, slug } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  setRequestLocale(locale);

  const [project, settings, tProjects, tNav, tHome, tStatus] = await Promise.all([
    getPublicProjectBySlug(slug),
    getPublicSiteSettings(),
    getTranslations("projects"),
    getTranslations("nav"),
    getTranslations("home"),
    getTranslations("projectStatus"),
  ]);

  if (!project) {
    notFound();
  }

  const title = locale === "ar" ? project.titleAr : project.titleEn;
  const summary = locale === "ar" ? project.summaryAr : project.summaryEn;
  const description = locale === "ar" ? project.descriptionAr : project.descriptionEn;
  const clientName = locale === "ar" ? project.clientNameAr : project.clientNameEn;
  const serviceTitle = locale === "ar" ? project.serviceTitleAr : project.serviceTitleEn;
  const gov = locale === "ar" ? project.governorateAr : project.governorateEn;
  const wilayat = locale === "ar" ? project.wilayatAr : project.wilayatEn;
  const location = wilayat ? `${wilayat}، ${gov}` : gov;

  const breadcrumbJsonLd = buildBreadcrumbJsonLd({
    locale,
    items: [
      { name: tNav("home"), path: "" },
      { name: tNav("projects"), path: "/projects" },
      { name: title, path: `/projects/${project.slug}` },
    ],
  });

  return (
    <main>
      <JsonLd data={breadcrumbJsonLd} />
      <section className="border-b border-line bg-brand py-16 text-on-brand md:py-20">
        <div className="theme-container space-y-4">
          <Link
            href="/projects"
            className="inline-flex min-h-6 items-center text-xs font-semibold text-brand-accent underline-offset-4 hover:underline"
          >
            {tProjects("backToProjects")}
          </Link>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="border border-brand-accent bg-brand-accent px-2.5 py-0.5 font-bold text-on-brand-accent">
              {tStatus(project.status)}
            </span>
            {project.year ? (
              <span className="border border-on-brand/30 px-2.5 py-0.5 tabular-nums text-on-brand/90">
                <BidiLtr>{project.year}</BidiLtr>
              </span>
            ) : null}
            {project.referenceCode ? (
              <span className="border border-on-brand/30 px-2.5 py-0.5 text-on-brand/90">
                {tHome("referenceLabel")}: <BidiLtr>{project.referenceCode}</BidiLtr>
              </span>
            ) : null}
          </div>

          <h1 className="max-w-4xl font-display text-3xl font-bold leading-tight md:text-5xl">
            {title}
          </h1>

          {summary ? <p className="max-w-3xl text-base text-on-brand/85">{summary}</p> : null}
        </div>
      </section>

      <section className="border-b border-line bg-paper py-12 md:py-16">
        <div className="theme-container grid gap-10 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-8">
            {description ? (
              <div className="space-y-3">
                <p className="whitespace-pre-line text-base leading-relaxed text-ink-muted">
                  {description}
                </p>
              </div>
            ) : null}

            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-ink">
                {tProjects("galleryTitle")}
              </h2>

              {project.gallery.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {project.gallery.map((item) => (
                    <figure
                      key={item.id}
                      className="overflow-hidden border border-line bg-surface"
                      style={{ borderRadius: "var(--theme-radius)" }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.media.publicUrl}
                        alt={locale === "ar" ? item.media.altAr : item.media.altEn}
                        className="aspect-[16/10] w-full object-cover"
                      />
                      {(locale === "ar" ? item.captionAr : item.captionEn) ? (
                        <figcaption className="px-4 py-2.5 text-xs text-ink-muted">
                          {locale === "ar" ? item.captionAr : item.captionEn}
                        </figcaption>
                      ) : null}
                    </figure>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  <PlaceholderFrame
                    variant={
                      project.serviceSlug?.includes("landscap")
                        ? "landscaping"
                        : project.serviceSlug?.includes("infra")
                          ? "infrastructure"
                          : "construction"
                    }
                    label={title}
                    aspectClassName="aspect-[16/9]"
                    showPreviewBadge={false}
                  />
                  <p className="text-xs text-ink-muted">{tProjects("galleryEmpty")}</p>
                </div>
              )}
            </div>
          </div>

          <aside className="space-y-6 lg:col-span-4">
            <div
              className="border border-line bg-surface p-6"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              <h2 className="font-display text-xl font-bold text-ink">
                {tProjects("metadataTitle")}
              </h2>

              <dl className="mt-5 space-y-4 divide-y divide-line text-sm">
                {clientName ? (
                  <div className="pt-3 first:pt-0">
                    <dt className="text-xs text-ink-muted">{tHome("clientLabel")}</dt>
                    <dd className="mt-1 font-semibold text-ink">{clientName}</dd>
                  </div>
                ) : null}

                {serviceTitle && project.serviceSlug ? (
                  <div className="pt-3 first:pt-0">
                    <dt className="text-xs text-ink-muted">{tProjects("serviceLabel")}</dt>
                    <dd className="mt-1 font-semibold text-ink">
                      <Link
                        href={`/services/${project.serviceSlug}`}
                        className="underline-offset-4 hover:text-accent-text hover:underline"
                      >
                        {serviceTitle}
                      </Link>
                    </dd>
                  </div>
                ) : null}

                <div className="pt-3 first:pt-0">
                  <dt className="text-xs text-ink-muted">{tHome("locationLabel")}</dt>
                  <dd className="mt-1 font-semibold text-ink">{location}</dd>
                </div>

                <div className="pt-3 first:pt-0">
                  <dt className="text-xs text-ink-muted">{tHome("statusLabel")}</dt>
                  <dd className="mt-1 font-semibold text-ink">{tStatus(project.status)}</dd>
                </div>

                {project.progressPct !== null &&
                (project.status === "ongoing" || project.progressPct < 100) ? (
                  <div className="pt-3 first:pt-0">
                    <dt className="text-xs text-ink-muted">{tHome("progressLabel")}</dt>
                    <dd className="mt-2 space-y-1">
                      <span className="tabular-nums font-semibold text-ink">
                        <BidiLtr>{`${project.progressPct}%`}</BidiLtr>
                      </span>
                      <div className="h-2 w-full bg-surface-alt">
                        <div
                          className="h-full bg-accent"
                          style={{ width: `${project.progressPct}%` }}
                        />
                      </div>
                    </dd>
                  </div>
                ) : null}

                {project.startDate ? (
                  <div className="pt-3 first:pt-0">
                    <dt className="text-xs text-ink-muted">{tProjects("startDateLabel")}</dt>
                    <dd className="mt-1 tabular-nums font-semibold text-ink">
                      {formatDate(project.startDate, {
                        locale,
                        numeralStyle: settings.numeralStyle,
                      })}
                    </dd>
                  </div>
                ) : null}

                {project.completionDate ? (
                  <div className="pt-3 first:pt-0">
                    <dt className="text-xs text-ink-muted">{tProjects("completionDateLabel")}</dt>
                    <dd className="mt-1 tabular-nums font-semibold text-ink">
                      {formatDate(project.completionDate, {
                        locale,
                        numeralStyle: settings.numeralStyle,
                      })}
                    </dd>
                  </div>
                ) : null}

                {project.contractValueOmr ? (
                  <div className="pt-3 first:pt-0">
                    <dt className="text-xs text-ink-muted">{tHome("valueLabel")}</dt>
                    <dd className="mt-1 tabular-nums font-semibold text-ink">
                      <BidiLtr>
                        {formatOMR(project.contractValueOmr, {
                          locale,
                          numeralStyle: settings.numeralStyle,
                        })}
                      </BidiLtr>
                    </dd>
                  </div>
                ) : null}
              </dl>

              <Link
                href="/contact"
                className="mt-6 inline-flex min-h-11 w-full items-center justify-center bg-accent px-5 py-2.5 text-sm font-bold text-on-accent"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                {tProjects("inquireSimilar")}
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
