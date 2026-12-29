import type { AppLocale } from "@/i18n/routing";
import type { PublicServiceDTO, PublicSiteSettingsDTO } from "@/lib/queries/public";
import { getSiteBaseUrl, toAbsoluteSiteUrl } from "@/lib/seo/site-url";

/**
 * Escapes HTML-significant characters and Unicode line separators so serialized JSON-LD
 * can never break out of a `<script type="application/ld+json">` tag.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}

function extractHttpsSocialUrls(settings: PublicSiteSettingsDTO): string[] {
  const candidates = [
    settings.socialLinks.instagram,
    settings.socialLinks.linkedin,
    settings.socialLinks.x,
  ];
  const valid: string[] = [];
  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:") {
        valid.push(parsed.toString());
      }
    } catch {
      // Ignore invalid social URLs
    }
  }
  return valid;
}

/**
 * Builds Organization + ConstructionBusiness JSON-LD strictly from `site_settings`
 * (zero hardcoded company facts, so admin edits immediately update structured data).
 */
export function buildOrganizationJsonLd(params: {
  locale: AppLocale;
  settings: PublicSiteSettingsDTO;
  env?: NodeJS.ProcessEnv;
}): Record<string, unknown> {
  const { locale, settings, env } = params;
  const baseUrl = getSiteBaseUrl(env);
  const name = locale === "ar" ? settings.companyNameAr : settings.companyNameEn;
  const alternateName = locale === "ar" ? settings.companyNameEn : settings.companyNameAr;
  const streetAddress = locale === "ar" ? settings.addressAr : settings.addressEn;
  const description =
    (locale === "ar" ? settings.heroSubtitleAr : settings.heroSubtitleEn)?.trim() ||
    (locale === "ar" ? settings.heroTitleAr : settings.heroTitleEn).trim();

  const address: Record<string, unknown> = {
    "@type": "PostalAddress",
    streetAddress,
    addressCountry: "OM",
  };
  if (settings.poBox?.trim()) {
    address.postOfficeBoxNumber = settings.poBox.trim();
  }
  if (settings.postalCode?.trim()) {
    address.postalCode = settings.postalCode.trim();
  }

  const lat = settings.mapLat ? Number(settings.mapLat) : Number.NaN;
  const lng = settings.mapLng ? Number(settings.mapLng) : Number.NaN;
  const hasGeo = Number.isFinite(lat) && Number.isFinite(lng);

  const sameAs = extractHttpsSocialUrls(settings);
  const logoUrl = settings.logo?.publicUrl ? toAbsoluteSiteUrl(settings.logo.publicUrl, env) : null;

  return {
    "@context": "https://schema.org",
    "@type": ["Organization", "ConstructionBusiness"],
    "@id": `${baseUrl}/#organization`,
    name,
    alternateName,
    url: `${baseUrl}/${locale}`,
    description,
    foundingDate: String(settings.foundedYear),
    telephone: settings.phone,
    ...(settings.email?.trim() ? { email: settings.email.trim() } : {}),
    ...(logoUrl ? { logo: logoUrl } : {}),
    identifier: {
      "@type": "PropertyValue",
      name: "Commercial Registration (C.R.)",
      value: settings.crNumber,
    },
    ...(settings.vatNumber?.trim() ? { taxID: settings.vatNumber.trim() } : {}),
    address,
    ...(hasGeo
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: lat,
            longitude: lng,
          },
        }
      : {}),
    areaServed: {
      "@type": "Country",
      name: "Oman",
    },
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

/**
 * Builds Service JSON-LD strictly from public service & `site_settings` DTOs.
 */
export function buildServiceJsonLd(params: {
  locale: AppLocale;
  service: PublicServiceDTO;
  settings: PublicSiteSettingsDTO;
  env?: NodeJS.ProcessEnv;
}): Record<string, unknown> {
  const { locale, service, settings, env } = params;
  const baseUrl = getSiteBaseUrl(env);
  const name = locale === "ar" ? service.titleAr : service.titleEn;
  const description =
    (locale === "ar" ? service.descriptionAr : service.descriptionEn).trim() ||
    (locale === "ar" ? service.summaryAr : service.summaryEn).trim();
  const providerName = locale === "ar" ? settings.companyNameAr : settings.companyNameEn;

  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name,
    description,
    url: `${baseUrl}/${locale}/services/${service.slug}`,
    serviceType: service.pillarCode,
    provider: {
      "@type": "Organization",
      "@id": `${baseUrl}/#organization`,
      name: providerName,
      url: `${baseUrl}/${locale}`,
    },
    areaServed: {
      "@type": "Country",
      name: "Oman",
    },
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

/**
 * Builds BreadcrumbList JSON-LD for inner public routes.
 */
export function buildBreadcrumbJsonLd(params: {
  locale: AppLocale;
  items: BreadcrumbItem[];
  env?: NodeJS.ProcessEnv;
}): Record<string, unknown> {
  const { locale, items, env } = params;
  const baseUrl = getSiteBaseUrl(env);

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => {
      const normalized =
        !item.path || item.path === "/"
          ? ""
          : item.path.startsWith("/")
            ? item.path
            : `/${item.path}`;
      return {
        "@type": "ListItem",
        position: idx + 1,
        name: item.name,
        item: `${baseUrl}/${locale}${normalized}`,
      };
    }),
  };
}
