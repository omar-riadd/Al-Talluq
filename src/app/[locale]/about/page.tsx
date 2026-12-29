import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CompanyTimeline } from "@/components/about/company-timeline";
import { OrgChart } from "@/components/about/org-chart";
import { JsonLd } from "@/components/seo/json-ld";
import type { AppLocale } from "@/i18n/routing";
import { BidiLtr } from "@/lib/format";
import {
  getPublicContentBlocks,
  getPublicOrgNodes,
  getPublicSiteSettings,
  getPublicTimelineMilestones,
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
  const [tAbout, settings] = await Promise.all([
    getTranslations({ locale, namespace: "about" }),
    getPublicSiteSettings(),
  ]);

  return buildLocalizedPageMetadata({
    locale,
    path: "/about",
    title: tAbout("eyebrow"),
    description: tAbout("subtitle"),
    settings,
  });
}

export default async function AboutPage({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  setRequestLocale(locale);

  const [tAbout, tNav, tCommon, settings, blocks, milestones, orgNodes] = await Promise.all([
    getTranslations("about"),
    getTranslations("nav"),
    getTranslations("common"),
    getPublicSiteSettings(),
    getPublicContentBlocks(),
    getPublicTimelineMilestones(),
    getPublicOrgNodes(),
  ]);

  const byKey = new Map(blocks.map((block) => [block.sectionKey, block]));
  const introBlock = byKey.get("intro");
  const aboutBlock = byKey.get("about");
  const gmMessageBlock = byKey.get("gm_message");
  const visionBlock = byKey.get("vision");
  const missionBlock = byKey.get("mission");
  const missionVisionBlock = byKey.get("mission_vision");
  const hseBlock = byKey.get("hse_policy");
  const valueBlocks = blocks.filter((b) => b.groupName === "values");

  const breadcrumbJsonLd = buildBreadcrumbJsonLd({
    locale,
    items: [
      { name: tNav("home"), path: "" },
      { name: tNav("about"), path: "/about" },
    ],
  });

  return (
    <main>
      <JsonLd data={breadcrumbJsonLd} />
      <section className="border-b border-line bg-brand py-16 text-on-brand md:py-20">
        <div className="theme-container space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-accent">
            {tAbout("eyebrow")}
          </p>
          <h1 className="max-w-3xl font-display text-3xl font-bold leading-tight md:text-5xl">
            {tAbout("title")}
          </h1>
          <p className="max-w-2xl text-base text-on-brand/85">{tAbout("subtitle")}</p>
          <p className="text-xs text-on-brand/75">
            {tCommon("crLabel")}: <BidiLtr>{settings.crNumber}</BidiLtr>
            {settings.vatNumber ? (
              <>
                {" · "}
                {tCommon("vatLabel")}: <BidiLtr>{settings.vatNumber}</BidiLtr>
              </>
            ) : null}
          </p>
        </div>
      </section>

      {settings.showRoyalTribute ? (
        <section className="border-b border-line bg-surface-alt py-12" data-testid="royal-tribute">
          <div className="theme-container max-w-3xl space-y-2 border-s-4 border-accent ps-5">
            <h2 className="font-display text-2xl font-bold text-ink">
              {tAbout("royalTributeTitle")}
            </h2>
            <p className="text-base text-ink-muted">{tAbout("royalTributeBody")}</p>
          </div>
        </section>
      ) : null}

      {/* Intro & Overview */}
      <section className="border-b border-line bg-paper py-16 md:py-20">
        <div className="theme-container grid gap-10 lg:grid-cols-2">
          {introBlock ? (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-ink md:text-3xl">
                {locale === "ar" ? introBlock.titleAr : introBlock.titleEn}
              </h2>
              <p className="whitespace-pre-line text-base leading-relaxed text-ink-muted">
                {locale === "ar" ? introBlock.bodyAr : introBlock.bodyEn}
              </p>
            </div>
          ) : null}

          {aboutBlock ? (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-ink md:text-3xl">
                {locale === "ar" ? aboutBlock.titleAr : aboutBlock.titleEn}
              </h2>
              <p className="whitespace-pre-line text-base leading-relaxed text-ink-muted">
                {locale === "ar" ? aboutBlock.bodyAr : aboutBlock.bodyEn}
              </p>
            </div>
          ) : null}
        </div>
      </section>

      {/* General Manager's Message (Decision #5: leadership message only, no staff profiles/CVs) */}
      {gmMessageBlock ? (
        <section
          className="border-b border-line bg-surface py-16 md:py-20"
          data-testid="gm-message-section"
        >
          <div className="theme-container max-w-4xl">
            <div
              className="border-s-4 border-accent bg-paper p-6 md:p-10"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              <p className="text-xs font-bold uppercase tracking-wider text-accent-text">
                {tAbout("gmMessageEyebrow")}
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-ink md:text-3xl">
                {locale === "ar" ? gmMessageBlock.titleAr : gmMessageBlock.titleEn}
              </h2>
              <p className="mt-5 whitespace-pre-line text-base leading-relaxed text-ink-muted">
                {locale === "ar" ? gmMessageBlock.bodyAr : gmMessageBlock.bodyEn}
              </p>
              <footer className="mt-6 border-t border-line pt-4">
                <p className="font-display text-lg font-bold text-ink">
                  {tAbout("gmMessageSignatory")}
                </p>
                <p className="text-xs text-ink-muted">{tAbout("gmMessageRole")}</p>
              </footer>
            </div>
          </div>
        </section>
      ) : null}

      {/* Vision, Mission & Core Values */}
      {visionBlock || missionBlock || missionVisionBlock || valueBlocks.length > 0 ? (
        <section className="border-b border-line bg-surface-alt py-16 md:py-20">
          <div className="theme-container space-y-12">
            {visionBlock || missionBlock ? (
              <div className="grid gap-6 lg:grid-cols-2">
                {visionBlock ? (
                  <article
                    className="border border-line bg-surface p-6 md:p-8"
                    style={{ borderRadius: "var(--theme-radius)" }}
                  >
                    <h2 className="font-display text-2xl font-bold text-ink md:text-3xl">
                      {locale === "ar" ? visionBlock.titleAr : visionBlock.titleEn}
                    </h2>
                    <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-ink-muted">
                      {locale === "ar" ? visionBlock.bodyAr : visionBlock.bodyEn}
                    </p>
                  </article>
                ) : null}

                {missionBlock ? (
                  <article
                    className="border border-line bg-surface p-6 md:p-8"
                    style={{ borderRadius: "var(--theme-radius)" }}
                  >
                    <h2 className="font-display text-2xl font-bold text-ink md:text-3xl">
                      {locale === "ar" ? missionBlock.titleAr : missionBlock.titleEn}
                    </h2>
                    <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-ink-muted">
                      {locale === "ar" ? missionBlock.bodyAr : missionBlock.bodyEn}
                    </p>
                  </article>
                ) : null}
              </div>
            ) : missionVisionBlock ? (
              <div
                className="border border-line bg-surface p-6 md:p-10"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                <h2 className="font-display text-2xl font-bold text-ink md:text-3xl">
                  {locale === "ar" ? missionVisionBlock.titleAr : missionVisionBlock.titleEn}
                </h2>
                <p className="mt-4 max-w-4xl whitespace-pre-line text-base leading-relaxed text-ink-muted">
                  {locale === "ar" ? missionVisionBlock.bodyAr : missionVisionBlock.bodyEn}
                </p>
              </div>
            ) : null}

            {valueBlocks.length > 0 ? (
              <div className="space-y-6">
                <h2 className="font-display text-2xl font-bold text-ink md:text-3xl">
                  {tAbout("valuesTitle")}
                </h2>
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {valueBlocks.map((val) => (
                    <article
                      key={val.id}
                      className="border border-line bg-surface p-6"
                      style={{ borderRadius: "var(--theme-radius)" }}
                    >
                      <h3 className="font-display text-xl font-bold text-ink">
                        {locale === "ar" ? val.titleAr : val.titleEn}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                        {locale === "ar" ? val.bodyAr : val.bodyEn}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Interactive 2000–2025 Timeline */}
      {milestones.length > 0 ? (
        <section className="border-b border-line bg-paper py-16 md:py-20">
          <div className="theme-container space-y-8">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-accent-text">
                {tAbout("timelineEyebrow")}
              </p>
              <h2 className="font-display text-3xl font-bold text-ink md:text-4xl">
                {tAbout("timelineTitle")}
              </h2>
            </div>
            <CompanyTimeline milestones={milestones} locale={locale} />
          </div>
        </section>
      ) : null}

      {/* Organizational Structure */}
      {orgNodes.length > 0 ? (
        <section className="border-b border-line bg-surface py-16 md:py-20">
          <div className="theme-container space-y-8">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-accent-text">
                {tAbout("orgEyebrow")}
              </p>
              <h2 className="font-display text-3xl font-bold text-ink md:text-4xl">
                {tAbout("orgTitle")}
              </h2>
            </div>
            <OrgChart nodes={orgNodes} locale={locale} />
          </div>
        </section>
      ) : null}

      {/* HSE & Quality Commitment */}
      {hseBlock ? (
        <section className="bg-paper py-16 md:py-20">
          <div className="theme-container">
            <div
              className="border-s-4 border-accent bg-surface p-6 md:p-10"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              <p className="text-xs font-bold uppercase tracking-wider text-accent-text">
                {tAbout("hseEyebrow")}
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-ink md:text-3xl">
                {locale === "ar" ? hseBlock.titleAr : hseBlock.titleEn}
              </h2>
              <p className="mt-4 max-w-4xl whitespace-pre-line text-base leading-relaxed text-ink-muted">
                {locale === "ar" ? hseBlock.bodyAr : hseBlock.bodyEn}
              </p>
            </div>
          </div>
        </section>
      ) : null}
    </main>
  );
}
