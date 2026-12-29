import type { Metadata } from "next";
import type { AppLocale } from "@/i18n/routing";
import type { PublicSiteSettingsDTO } from "@/lib/queries/public";
import { getSiteBaseUrl, isSearchIndexingAllowed, toAbsoluteSiteUrl } from "@/lib/seo/site-url";

function normalizeSubPath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed || trimmed === "/") return "";
  return trimmed.startsWith("/") ? trimmed.replace(/\/+$/, "") : `/${trimmed.replace(/\/+$/, "")}`;
}

function buildRobotsMetadata(
  options: { noIndex?: boolean; env?: NodeJS.ProcessEnv } = {},
): Metadata["robots"] {
  const allowIndex = !options.noIndex && isSearchIndexingAllowed(options.env);
  if (!allowIndex) {
    return {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
      },
    };
  }
  return {
    index: true,
    follow: true,
  };
}

/**
 * Builds root bilingual layout metadata strictly from `site_settings` and `SITE_URL` env.
 */
export function buildLocaleLayoutMetadata(params: {
  locale: AppLocale;
  settings: PublicSiteSettingsDTO;
  env?: NodeJS.ProcessEnv;
}): Metadata {
  const { locale, settings, env } = params;
  const baseUrl = getSiteBaseUrl(env);
  const companyName = locale === "ar" ? settings.companyNameAr : settings.companyNameEn;
  const description =
    (locale === "ar" ? settings.heroSubtitleAr : settings.heroSubtitleEn)?.trim() ||
    (locale === "ar" ? settings.heroTitleAr : settings.heroTitleEn).trim() ||
    companyName;

  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: companyName,
      template: `%s | ${companyName}`,
    },
    description,
    robots: buildRobotsMetadata({ env }),
  };
}

/**
 * Builds page-level bilingual metadata with unique title, description,
 * canonical URL, Oman `hreflang` alternates (`ar-OM`, `en-OM`, `x-default`),
 * OpenGraph, Twitter cards, and staging/preview `noindex` enforcement.
 */
export function buildLocalizedPageMetadata(params: {
  locale: AppLocale;
  path: string;
  title: string;
  description: string;
  settings: PublicSiteSettingsDTO;
  ogImageUrl?: string | null;
  useAbsoluteTitle?: boolean;
  noIndex?: boolean;
  env?: NodeJS.ProcessEnv;
}): Metadata {
  const { locale, settings, env } = params;
  const baseUrl = getSiteBaseUrl(env);
  const subPath = normalizeSubPath(params.path);

  const arUrl = `${baseUrl}/ar${subPath}`;
  const enUrl = `${baseUrl}/en${subPath}`;
  const canonicalUrl = locale === "ar" ? arUrl : enUrl;

  const companyName = locale === "ar" ? settings.companyNameAr : settings.companyNameEn;
  const cleanTitle = params.title.trim() || companyName;
  const cleanDescription =
    params.description.trim() ||
    (locale === "ar" ? settings.heroSubtitleAr : settings.heroSubtitleEn)?.trim() ||
    companyName;

  const rawImage = params.ogImageUrl?.trim() || settings.ogImage?.publicUrl?.trim() || null;
  const resolvedImage = rawImage ? toAbsoluteSiteUrl(rawImage, env) : null;

  return {
    title: params.useAbsoluteTitle ? { absolute: cleanTitle } : cleanTitle,
    description: cleanDescription,
    alternates: {
      canonical: canonicalUrl,
      languages: {
        "ar-OM": arUrl,
        "en-OM": enUrl,
        "x-default": arUrl,
      },
    },
    openGraph: {
      type: "website",
      locale: locale === "ar" ? "ar_OM" : "en_OM",
      alternateLocale: locale === "ar" ? ["en_OM"] : ["ar_OM"],
      siteName: companyName,
      title: cleanTitle,
      description: cleanDescription,
      url: canonicalUrl,
      ...(resolvedImage ? { images: [{ url: resolvedImage, alt: cleanTitle }] } : {}),
    },
    twitter: {
      card: resolvedImage ? "summary_large_image" : "summary",
      title: cleanTitle,
      description: cleanDescription,
      ...(resolvedImage ? { images: [resolvedImage] } : {}),
    },
    robots: buildRobotsMetadata({ noIndex: params.noIndex, env }),
  };
}
