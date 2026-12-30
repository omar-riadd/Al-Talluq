import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { BidiLtr } from "@/lib/format";
import {
  getPublicEquipmentFleet,
  getPublicProjects,
  getPublicServices,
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
  const [tServices, settings] = await Promise.all([
    getTranslations({ locale, namespace: "services" }),
    getPublicSiteSettings(),
  ]);

  return buildLocalizedPageMetadata({
    locale,
    path: "/services",
    title: tServices("eyebrow"),
    description: tServices("subtitle"),
    settings,
  });
}

export default async function ServicesPage({
  params,
}: Readonly<{
  params: Promise<{ locale: string }>;
}>) {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = rawLocale === "en" ? "en" : "ar";
  setRequestLocale(locale);

  const [tServices, tNav, tCommon, tEmpty, settings, servicesList, projectsList, fleetList] =
    await Promise.all([
      getTranslations("services"),
      getTranslations("nav"),
      getTranslations("common"),
      getTranslations("emptyStates"),
      getPublicSiteSettings(),
      getPublicServices(),
      getPublicProjects(),
      getPublicEquipmentFleet(),
    ]);

  const projectCountsByService = new Map<string, number>();
  for (const project of projectsList) {
    if (!project.serviceId) continue;
    projectCountsByService.set(
      project.serviceId,
      (projectCountsByService.get(project.serviceId) ?? 0) + 1,
    );
  }

  const breadcrumbJsonLd = buildBreadcrumbJsonLd({
    locale,
    items: [
      { name: tNav("home"), path: "" },
      { name: tNav("services"), path: "/services" },
    ],
  });

  return (
    <main>
      <JsonLd data={breadcrumbJsonLd} />
      <section className="border-b border-line bg-brand py-16 text-on-brand md:py-20">
        <div className="theme-container space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-accent">
            {tServices("eyebrow")}
          </p>
          <h1 className="max-w-3xl font-display text-3xl font-bold leading-tight md:text-5xl">
            {tServices("title")}
          </h1>
          <p className="max-w-2xl text-base text-on-brand/85">{tServices("subtitle")}</p>
        </div>
      </section>

      <section className="border-b border-line bg-paper py-16 md:py-20">
        <div className="theme-container">
          {servicesList.length === 0 ? (
            <p className="border border-line bg-surface p-8 text-center text-ink-muted">
              {tEmpty("noServices")}
            </p>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {servicesList.map((service, idx) => {
                const linkedCount = projectCountsByService.get(service.id) ?? 0;
                const serviceTitle = locale === "ar" ? service.titleAr : service.titleEn;
                const coverAlt =
                  (locale === "ar"
                    ? service.coverMedia?.altAr
                    : service.coverMedia?.altEn
                  )?.trim() || serviceTitle;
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
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-display font-bold tabular-nums text-accent-text">
                          <BidiLtr>{String(idx + 1).padStart(2, "0")}</BidiLtr>
                        </span>
                        {linkedCount > 0 ? (
                          <span className="border border-line bg-paper px-2.5 py-0.5 text-ink-muted">
                            {tServices("projectsCount", { count: linkedCount })}
                          </span>
                        ) : null}
                      </div>

                      <h2 className="mt-3 font-display text-2xl font-bold text-ink">
                        <Link href={`/services/${service.slug}`} className="hover:underline">
                          {serviceTitle}
                        </Link>
                      </h2>

                      <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-muted">
                        {locale === "ar" ? service.summaryAr : service.summaryEn}
                      </p>

                      {(locale === "ar" ? service.capabilitiesAr : service.capabilitiesEn).length >
                      0 ? (
                        <ul className="mt-4 flex flex-wrap gap-2">
                          {(locale === "ar" ? service.capabilitiesAr : service.capabilitiesEn).map(
                            (cap) => (
                              <li
                                key={cap}
                                className="border border-line bg-paper px-2.5 py-1 text-xs text-ink"
                              >
                                {cap}
                              </li>
                            ),
                          )}
                        </ul>
                      ) : null}

                      <div className="mt-6">
                        <Link
                          href={`/services/${service.slug}`}
                          className="inline-flex min-h-10 items-center border border-line bg-paper px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-accent hover:bg-accent hover:text-on-accent"
                          style={{ borderRadius: "var(--theme-radius)" }}
                        >
                          {tCommon("viewDetails")}
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {settings.showFleetSection ? (
        <section className="bg-surface-alt py-16 md:py-20" data-testid="fleet-section">
          <div className="theme-container space-y-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-accent-text">
                {tServices("fleetEyebrow")}
              </p>
              <h2 className="font-display text-3xl font-bold text-ink md:text-4xl">
                {tServices("fleetTitle")}
              </h2>
              <p className="text-base text-ink-muted">{tServices("fleetSubtitle")}</p>
            </div>

            {fleetList.length === 0 ? (
              <p className="border border-line bg-surface p-6 text-sm text-ink-muted">
                {tEmpty("noFleet")}
              </p>
            ) : (
              <div
                className="overflow-x-auto border border-line bg-surface"
                style={{ borderRadius: "var(--theme-radius)" }}
              >
                <table className="w-full border-collapse text-start text-sm">
                  <thead className="border-b-2 border-brand bg-brand text-on-brand">
                    <tr>
                      <th className="px-4 py-3 text-start font-semibold">
                        {tServices("fleetEquipment")}
                      </th>
                      <th className="px-4 py-3 text-start font-semibold">
                        {tServices("fleetCategory")}
                      </th>
                      <th className="px-4 py-3 text-start font-semibold">
                        {tServices("fleetCapacity")}
                      </th>
                      <th className="px-4 py-3 text-start font-semibold">
                        {tServices("fleetOwnership")}
                      </th>
                      <th className="px-4 py-3 text-end font-semibold">
                        {tServices("fleetQuantity")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {fleetList.map((item) => (
                      <tr key={item.id} className="hover:bg-paper/60">
                        <td className="px-4 py-3 font-semibold text-ink">
                          {locale === "ar" ? item.nameAr : item.nameEn}
                        </td>
                        <td className="px-4 py-3 text-ink-muted">
                          {(locale === "ar" ? item.categoryAr : item.categoryEn) ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-ink-muted">
                          {(locale === "ar" ? item.capacitySpecAr : item.capacitySpecEn) ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-ink-muted">
                          {item.ownership === "owned"
                            ? tServices("ownershipOwned")
                            : tServices("ownershipRented")}
                        </td>
                        <td className="px-4 py-3 text-end font-semibold tabular-nums text-ink">
                          <BidiLtr>{item.quantity}</BidiLtr>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      ) : null}
    </main>
  );
}
