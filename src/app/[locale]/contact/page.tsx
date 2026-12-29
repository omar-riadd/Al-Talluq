import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { InquiryForm } from "@/components/contact/inquiry-form";
import { JsonLd } from "@/components/seo/json-ld";
import type { AppLocale } from "@/i18n/routing";
import { BidiLtr } from "@/lib/format";
import {
  getPublicContentBlockByKey,
  getPublicServices,
  getPublicSiteSettings,
} from "@/lib/queries/public";
import { resolveTurnstileSiteKey } from "@/lib/security/turnstile";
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
  const [tContact, settings] = await Promise.all([
    getTranslations({ locale, namespace: "contact" }),
    getPublicSiteSettings(),
  ]);

  return buildLocalizedPageMetadata({
    locale,
    path: "/contact",
    title: tContact("eyebrow"),
    description: tContact("subtitle"),
    settings,
  });
}

export default async function ContactPage({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  setRequestLocale(locale);

  const turnstileSiteKey = resolveTurnstileSiteKey();

  const [tContact, tNav, tCommon, settings, services, directionsBlock] = await Promise.all([
    getTranslations("contact"),
    getTranslations("nav"),
    getTranslations("common"),
    getPublicSiteSettings(),
    getPublicServices(),
    getPublicContentBlockByKey("office_directions"),
  ]);

  const address = locale === "ar" ? settings.addressAr : settings.addressEn;
  const workingHours = locale === "ar" ? settings.workingHoursAr : settings.workingHoursEn;
  const directionsBody = directionsBlock
    ? locale === "ar"
      ? directionsBlock.bodyAr
      : directionsBlock.bodyEn
    : null;
  const telHref = `tel:${settings.phone.replace(/\s+/g, "")}`;
  const breadcrumbJsonLd = buildBreadcrumbJsonLd({
    locale,
    items: [
      { name: tNav("home"), path: "" },
      { name: tNav("contact"), path: "/contact" },
    ],
  });

  return (
    <main>
      <JsonLd data={breadcrumbJsonLd} />
      <section className="border-b border-line bg-brand py-16 text-on-brand md:py-20">
        <div className="theme-container space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-accent">
            {tContact("eyebrow")}
          </p>
          <h1 className="max-w-3xl font-display text-3xl font-bold leading-tight md:text-5xl">
            {tContact("title")}
          </h1>
          <p className="max-w-2xl text-base text-on-brand/85">{tContact("subtitle")}</p>
        </div>
      </section>

      <section className="bg-paper py-12 md:py-16">
        <div className="theme-container grid gap-10 lg:grid-cols-12">
          <aside className="space-y-6 lg:col-span-5">
            <div
              className="space-y-5 border border-line bg-surface p-6 md:p-8"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              <h2 className="font-display text-2xl font-bold text-ink">{tContact("hqTitle")}</h2>

              <dl className="space-y-4 divide-y divide-line text-sm">
                <div className="pt-3 first:pt-0">
                  <dt className="text-xs text-ink-muted">{tCommon("addressLabel")}</dt>
                  <dd className="mt-1 font-semibold text-ink">{address}</dd>
                  {settings.poBox || settings.postalCode ? (
                    <dd className="mt-1 text-xs text-ink-muted">
                      {settings.poBox ? (
                        <>
                          {tCommon("poBoxLabel")}: <BidiLtr>{settings.poBox}</BidiLtr>
                        </>
                      ) : null}
                      {settings.poBox && settings.postalCode ? " · " : null}
                      {settings.postalCode ? (
                        <>
                          {tCommon("postalCodeLabel")}: <BidiLtr>{settings.postalCode}</BidiLtr>
                        </>
                      ) : null}
                    </dd>
                  ) : null}
                </div>

                <div className="pt-3 first:pt-0">
                  <dt className="text-xs text-ink-muted">{tCommon("phoneLabel")}</dt>
                  <dd className="mt-1 font-semibold text-ink">
                    <a
                      href={telHref}
                      className="underline-offset-4 hover:text-accent-text hover:underline"
                    >
                      <BidiLtr>{settings.phone}</BidiLtr>
                    </a>
                  </dd>
                </div>

                {settings.whatsapp ? (
                  <div className="pt-3 first:pt-0">
                    <dt className="text-xs text-ink-muted">{tCommon("whatsappLabel")}</dt>
                    <dd className="mt-1 font-semibold text-ink">
                      <BidiLtr>{settings.whatsapp}</BidiLtr>
                    </dd>
                  </div>
                ) : null}

                {settings.email ? (
                  <div className="pt-3 first:pt-0">
                    <dt className="text-xs text-ink-muted">{tCommon("emailLabel")}</dt>
                    <dd className="mt-1 font-semibold text-ink">
                      <BidiLtr>{settings.email}</BidiLtr>
                    </dd>
                  </div>
                ) : null}

                {settings.fax ? (
                  <div className="pt-3 first:pt-0">
                    <dt className="text-xs text-ink-muted">{tCommon("faxLabel")}</dt>
                    <dd className="mt-1 font-semibold text-ink">
                      <BidiLtr>{settings.fax}</BidiLtr>
                    </dd>
                  </div>
                ) : null}

                {workingHours ? (
                  <div className="pt-3 first:pt-0">
                    <dt className="text-xs text-ink-muted">{tCommon("workingHoursLabel")}</dt>
                    <dd className="mt-1 font-semibold text-ink">{workingHours}</dd>
                  </div>
                ) : null}

                <div className="pt-3 first:pt-0">
                  <dt className="text-xs text-ink-muted">{tCommon("crLabel")}</dt>
                  <dd className="mt-1 font-semibold text-ink">
                    <BidiLtr>{settings.crNumber}</BidiLtr>
                  </dd>
                </div>

                {settings.vatNumber ? (
                  <div className="pt-3 first:pt-0">
                    <dt className="text-xs text-ink-muted">{tCommon("vatLabel")}</dt>
                    <dd className="mt-1 font-semibold text-ink">
                      <BidiLtr>{settings.vatNumber}</BidiLtr>
                    </dd>
                  </div>
                ) : null}
              </dl>

              {directionsBody ? (
                <div className="border-t border-line pt-4">
                  <h3 className="font-display text-sm font-bold text-ink">
                    {tContact("directionsTitle")}
                  </h3>
                  <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-ink-muted">
                    {directionsBody}
                  </p>
                </div>
              ) : null}

              {settings.googleMapsUrl ? (
                <a
                  href={settings.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center border border-line bg-paper px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-accent hover:bg-accent hover:text-on-accent"
                  style={{ borderRadius: "var(--theme-radius)" }}
                >
                  {tContact("openMap")}
                </a>
              ) : null}
            </div>
          </aside>

          <div className="lg:col-span-7">
            <InquiryForm locale={locale} services={services} turnstileSiteKey={turnstileSiteKey} />
          </div>
        </div>
      </section>
    </main>
  );
}
