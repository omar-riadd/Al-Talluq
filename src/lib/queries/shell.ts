import { and, eq, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { newsPosts, siteSettings } from "@/db/schema";
import { DEFAULT_THEME, resolveThemeId, type ThemeId } from "@/lib/themes";

export interface PublicShellSettings {
  activeTheme: ThemeId;
  companyNameAr: string;
  companyNameEn: string;
  crNumber: string;
  vatNumber: string | null;
  foundedYear: number;
  addressAr: string;
  addressEn: string;
  poBox: string | null;
  postalCode: string | null;
  phone: string;
  showNewsSection: boolean;
  showGallerySection: boolean;
  showAdminNavLink: boolean;
}

export const FALLBACK_SHELL_SETTINGS: PublicShellSettings = {
  activeTheme: DEFAULT_THEME,
  companyNameAr: "مؤسسة التألق الذهبية للتجارة والمقاولات",
  companyNameEn: "Al-Ta'lluq Golden Trading & Contracting Est.",
  crNumber: "1066362",
  vatNumber: "OM1100181500",
  foundedYear: 2000,
  addressAr:
    "بناية مسقط للأعمال – الطابق الميزانين، شارع المركز التجاري، صلالة، محافظة ظفار، سلطنة عُمان",
  addressEn:
    "Muscat Business Centre – Mezzanine Floor, Al Markaz Al Tijari St, Salalah, Dhofar Governorate, Sultanate of Oman",
  poBox: "98",
  postalCode: "215",
  phone: "+968 9224 4228",
  showNewsSection: false,
  showGallerySection: true,
  showAdminNavLink: false,
};

/**
 * Loads minimal public shell settings (strict column allow-list, no internal/PII fields).
 * Falls back safely to verified company defaults when DATABASE_URL is absent (e.g. static builds).
 */
export async function getPublicShellSettings(): Promise<PublicShellSettings> {
  if (!process.env.DATABASE_URL) {
    return FALLBACK_SHELL_SETTINGS;
  }

  try {
    const [settingsRow, newsCountRows] = await Promise.all([
      db
        .select({
          activeTheme: siteSettings.activeTheme,
          companyNameAr: siteSettings.companyNameAr,
          companyNameEn: siteSettings.companyNameEn,
          crNumber: siteSettings.crNumber,
          vatNumber: siteSettings.vatNumber,
          foundedYear: siteSettings.foundedYear,
          addressAr: siteSettings.addressAr,
          addressEn: siteSettings.addressEn,
          poBox: siteSettings.poBox,
          postalCode: siteSettings.postalCode,
          phone: siteSettings.phone,
          showNewsSection: siteSettings.showNewsSection,
          showGallerySection: siteSettings.showGallerySection,
          showAdminNavLink: siteSettings.showAdminNavLink,
        })
        .from(siteSettings)
        .where(eq(siteSettings.id, 1))
        .limit(1)
        .then((rows) => rows[0]),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(newsPosts)
        .where(
          and(
            eq(newsPosts.publicationStatus, "published"),
            or(isNull(newsPosts.publishedAt), lte(newsPosts.publishedAt, new Date())),
          ),
        ),
    ]);

    if (!settingsRow) {
      return FALLBACK_SHELL_SETTINGS;
    }

    const publishedNewsCount = newsCountRows[0]?.count ?? 0;

    return {
      activeTheme: resolveThemeId(settingsRow.activeTheme),
      companyNameAr: settingsRow.companyNameAr,
      companyNameEn: settingsRow.companyNameEn,
      crNumber: settingsRow.crNumber,
      vatNumber: settingsRow.vatNumber,
      foundedYear: settingsRow.foundedYear,
      addressAr: settingsRow.addressAr,
      addressEn: settingsRow.addressEn,
      poBox: settingsRow.poBox,
      postalCode: settingsRow.postalCode,
      phone: settingsRow.phone,
      showNewsSection: settingsRow.showNewsSection && publishedNewsCount > 0,
      showGallerySection: settingsRow.showGallerySection,
      showAdminNavLink: settingsRow.showAdminNavLink,
    };
  } catch {
    return FALLBACK_SHELL_SETTINGS;
  }
}
