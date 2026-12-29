import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import type { AppLocale } from "@/i18n/routing";
import { BidiLtr } from "@/lib/format";
import { getPublicContentBlockByKey, getPublicSiteSettings } from "@/lib/queries/public";
import { buildBreadcrumbJsonLd } from "@/lib/seo/json-ld";
import { buildLocalizedPageMetadata } from "@/lib/seo/metadata";
import { PDPL_CONSENT_VERSION } from "@/lib/validation/inquiry";

export async function generateMetadata({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  const [tPrivacy, settings] = await Promise.all([
    getTranslations({ locale, namespace: "privacy" }),
    getPublicSiteSettings(),
  ]);

  return buildLocalizedPageMetadata({
    locale,
    path: "/privacy",
    title: tPrivacy("title"),
    description: tPrivacy("subtitle"),
    settings,
  });
}

export default async function PrivacyPolicyPage({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  setRequestLocale(locale);

  const [tPrivacy, tNav, tCommon, policyBlock, settings] = await Promise.all([
    getTranslations("privacy"),
    getTranslations("nav"),
    getTranslations("common"),
    getPublicContentBlockByKey("privacy_policy"),
    getPublicSiteSettings(),
  ]);

  const title = policyBlock
    ? locale === "ar"
      ? policyBlock.titleAr
      : policyBlock.titleEn
    : tPrivacy("title");
  const body = policyBlock ? (locale === "ar" ? policyBlock.bodyAr : policyBlock.bodyEn) : "";
  const telHref = `tel:${settings.phone.replace(/\s+/g, "")}`;
  const breadcrumbJsonLd = buildBreadcrumbJsonLd({
    locale,
    items: [
      { name: tNav("home"), path: "" },
      { name: tNav("privacy"), path: "/privacy" },
    ],
  });

  return (
    <main>
      <JsonLd data={breadcrumbJsonLd} />
      <section className="border-b border-line bg-brand py-16 text-on-brand md:py-20">
        <div className="theme-container space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-accent">
            {tPrivacy("eyebrow")}
          </p>
          <h1 className="max-w-3xl font-display text-3xl font-bold leading-tight md:text-5xl">
            {title}
          </h1>
          <p className="max-w-2xl text-base text-on-brand/85">{tPrivacy("subtitle")}</p>
          <p className="text-xs text-on-brand/75">
            {tPrivacy("versionLabel")}: <BidiLtr>{PDPL_CONSENT_VERSION}</BidiLtr>
          </p>
        </div>
      </section>

      <section className="bg-paper py-12 md:py-16">
        <div className="theme-container max-w-4xl space-y-10">
          {body ? (
            <div
              className="whitespace-pre-line border border-line bg-surface p-6 text-base leading-relaxed text-ink-muted md:p-10"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              {body}
            </div>
          ) : null}

          <div
            className="border border-line bg-surface p-6 md:p-8"
            style={{ borderRadius: "var(--theme-radius)" }}
            data-testid="privacy-processors-section"
          >
            <h2 className="font-display text-xl font-bold text-ink">
              {tPrivacy("processorsTitle")}
            </h2>
            <p className="mt-2 text-sm text-ink-muted">{tPrivacy("processorsSubtitle")}</p>
            <dl className="mt-5 divide-y divide-line text-sm">
              <div className="py-3 first:pt-0">
                <dt className="font-semibold text-ink">{tPrivacy("processors.hostTitle")}</dt>
                <dd className="mt-1 text-ink-muted">{tPrivacy("processors.hostDesc")}</dd>
              </div>
              <div className="py-3">
                <dt className="font-semibold text-ink">
                  {tPrivacy("processors.cloudflareTunnelTitle")}
                </dt>
                <dd className="mt-1 text-ink-muted">
                  {tPrivacy("processors.cloudflareTunnelDesc")}
                </dd>
              </div>
              <div className="py-3">
                <dt className="font-semibold text-ink">{tPrivacy("processors.turnstileTitle")}</dt>
                <dd className="mt-1 text-ink-muted">{tPrivacy("processors.turnstileDesc")}</dd>
              </div>
              <div className="py-3">
                <dt className="font-semibold text-ink">{tPrivacy("processors.r2Title")}</dt>
                <dd className="mt-1 text-ink-muted">{tPrivacy("processors.r2Desc")}</dd>
              </div>
              <div className="py-3 last:pb-0">
                <dt className="font-semibold text-ink">{tPrivacy("processors.resendTitle")}</dt>
                <dd className="mt-1 text-ink-muted">{tPrivacy("processors.resendDesc")}</dd>
              </div>
            </dl>
          </div>

          <div
            className="border-s-4 border-accent bg-surface p-6"
            style={{ borderRadius: "var(--theme-radius)" }}
          >
            <h2 className="font-display text-xl font-bold text-ink">
              {tPrivacy("erasureContactTitle")}
            </h2>
            <p className="mt-2 text-sm text-ink-muted">{tPrivacy("erasureContactBody")}</p>
            <dl className="mt-4 space-y-2 text-sm">
              <div>
                <dt className="inline font-semibold text-ink">{tCommon("phoneLabel")}: </dt>
                <dd className="inline text-ink-muted">
                  <a
                    href={telHref}
                    className="underline-offset-4 hover:text-accent-text hover:underline"
                  >
                    <BidiLtr>{settings.phone}</BidiLtr>
                  </a>
                </dd>
              </div>
              {settings.email ? (
                <div>
                  <dt className="inline font-semibold text-ink">{tCommon("emailLabel")}: </dt>
                  <dd className="inline text-ink-muted">
                    <BidiLtr>{settings.email}</BidiLtr>
                  </dd>
                </div>
              ) : null}
              <div>
                <dt className="inline font-semibold text-ink">{tCommon("addressLabel")}: </dt>
                <dd className="inline text-ink-muted">
                  {locale === "ar" ? settings.addressAr : settings.addressEn}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>
    </main>
  );
}
