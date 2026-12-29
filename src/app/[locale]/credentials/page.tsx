import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import type { AppLocale } from "@/i18n/routing";
import { BidiLtr } from "@/lib/format";
import {
  getPublicAwards,
  getPublicClientEntities,
  getPublicSiteSettings,
} from "@/lib/queries/public";
import { buildBreadcrumbJsonLd } from "@/lib/seo/json-ld";
import { buildLocalizedPageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  const [tCred, settings] = await Promise.all([
    getTranslations({ locale, namespace: "credentials" }),
    getPublicSiteSettings(),
  ]);

  return buildLocalizedPageMetadata({
    locale,
    path: "/credentials",
    title: tCred("eyebrow"),
    description: tCred("subtitle"),
    settings,
  });
}

export default async function CredentialsPage({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  setRequestLocale(locale);

  const [tCred, tNav, tCommon, tEmpty, settings, clients, awardsList] = await Promise.all([
    getTranslations("credentials"),
    getTranslations("nav"),
    getTranslations("common"),
    getTranslations("emptyStates"),
    getPublicSiteSettings(),
    getPublicClientEntities(),
    getPublicAwards(),
  ]);

  const sectorLabel = (sector: "government" | "semi_government" | "private") => {
    if (sector === "government") return tCred("sectorGovernment");
    if (sector === "semi_government") return tCred("sectorSemiGovernment");
    return tCred("sectorPrivate");
  };

  const awardCategoryLabel = (
    cat: "award" | "certification" | "classification" | "appreciation",
  ) => {
    if (cat === "certification") return tCred("awardCategoryCertification");
    if (cat === "classification") return tCred("awardCategoryClassification");
    if (cat === "appreciation") return tCred("awardCategoryAppreciation");
    return tCred("awardCategoryAward");
  };

  const breadcrumbJsonLd = buildBreadcrumbJsonLd({
    locale,
    items: [
      { name: tNav("home"), path: "" },
      { name: tNav("credentials"), path: "/credentials" },
    ],
  });

  return (
    <main>
      <JsonLd data={breadcrumbJsonLd} />
      <section className="border-b border-line bg-brand py-16 text-on-brand md:py-20">
        <div className="theme-container flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-3xl space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-accent">
              {tCred("eyebrow")}
            </p>
            <h1 className="font-display text-3xl font-bold leading-tight md:text-5xl">
              {tCred("title")}
            </h1>
            <p className="text-base text-on-brand/85">{tCred("subtitle")}</p>
          </div>

          <div
            className="border border-brand-accent/60 bg-on-brand/5 p-5 text-on-brand"
            style={{ borderRadius: "var(--theme-radius)" }}
          >
            <p className="text-xs font-semibold text-brand-accent">{tCred("crBadgeTitle")}</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums">
              {tCommon("crLabel")}: <BidiLtr>{settings.crNumber}</BidiLtr>
            </p>
            {settings.vatNumber ? (
              <p className="mt-1 text-sm font-semibold tabular-nums text-on-brand/90">
                {tCommon("vatLabel")}: <BidiLtr>{settings.vatNumber}</BidiLtr>
              </p>
            ) : null}
            {settings.profilePdf ? (
              <a
                href={settings.profilePdf.publicUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex min-h-10 items-center bg-brand-accent px-4 py-2 text-xs font-bold text-on-brand-accent"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                {tCred("downloadProfilePdf")}
              </a>
            ) : null}
          </div>
        </div>
      </section>

      {/* Government & Client Entities Directory */}
      <section className="border-b border-line bg-paper py-16 md:py-20">
        <div className="theme-container space-y-8">
          <h2 className="font-display text-2xl font-bold text-ink md:text-3xl">
            {tCred("clientsTitle")}
          </h2>

          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {clients.map((client) => (
              <li
                key={client.id}
                className="flex flex-col justify-between border border-line bg-surface p-5"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                <p className="font-display text-lg font-bold text-ink">
                  {locale === "ar" ? client.nameAr : client.nameEn}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <span className="border border-accent/60 bg-accent/15 px-2 py-0.5 font-semibold text-ink">
                    {sectorLabel(client.sector)}
                  </span>
                  {(locale === "ar" ? client.governorateAr : client.governorateEn) ? (
                    <span>{locale === "ar" ? client.governorateAr : client.governorateEn}</span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Awards, Certifications & Classifications */}
      <section className="bg-surface-alt py-16 md:py-20">
        <div className="theme-container space-y-8">
          <h2 className="font-display text-2xl font-bold text-ink md:text-3xl">
            {tCred("awardsTitle")}
          </h2>

          {awardsList.length === 0 ? (
            <p className="border border-line bg-surface p-8 text-sm text-ink-muted">
              {tEmpty("noAwards")}
            </p>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {awardsList.map((award) => (
                <article
                  key={award.id}
                  className="border border-line bg-surface p-6"
                  style={{ borderRadius: "var(--theme-radius)" }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="border border-accent/60 bg-accent/15 px-2 py-0.5 font-semibold text-ink">
                      {awardCategoryLabel(award.category)}
                    </span>
                    {award.awardYear ? (
                      <span className="tabular-nums text-ink-muted">
                        <BidiLtr>{award.awardYear}</BidiLtr>
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-3 font-display text-xl font-bold text-ink">
                    {locale === "ar" ? award.titleAr : award.titleEn}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-ink-muted">
                    {locale === "ar" ? award.issuerAr : award.issuerEn}
                  </p>
                  {(locale === "ar" ? award.summaryAr : award.summaryEn) ? (
                    <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                      {locale === "ar" ? award.summaryAr : award.summaryEn}
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
