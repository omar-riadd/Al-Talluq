import { defineRouting } from "next-intl/routing";

export const LOCALES = ["ar", "en"] as const;
export type AppLocale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: AppLocale = "ar";

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: "always",
  // Always default `/` to `/ar` per plan.md §5 instead of browser Accept-Language negotiation.
  localeDetection: false,
});

export function getLocaleDir(locale: AppLocale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

export const LOCALE_ROUTING_EXCLUDED_PREFIXES = ["/admin", "/api", "/_next", "/_vercel"] as const;

const STATIC_FILE_PATTERN = /\/[^/]+\.[^/]+$/;

/**
 * Returns true if the given pathname must bypass `next-intl` locale routing
 * (e.g. `/admin`, `/api`, `/_next`, `/_vercel`, or static files with extensions).
 */
export function isLocaleRoutingExcluded(pathname: string): boolean {
  const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;

  for (const prefix of LOCALE_ROUTING_EXCLUDED_PREFIXES) {
    if (normalized === prefix || normalized.startsWith(`${prefix}/`)) {
      return true;
    }
  }

  return STATIC_FILE_PATTERN.test(normalized);
}
