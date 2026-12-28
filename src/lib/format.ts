import type { AppLocale } from "@/i18n/routing";

export { BidiLtr, type BidiLtrProps } from "@/components/bidi-ltr";

export type NumeralStyle = "western" | "arabic_indic";

export const OMAN_TIMEZONE = "Asia/Muscat";

export interface FormatOMROptions {
  locale?: AppLocale;
  numeralStyle?: NumeralStyle;
  includeCurrency?: boolean;
}

/**
 * Formats an Omani Rial (OMR) amount.
 * Uses 3 decimal places (baisas) when the fractional part is non-zero, and 0 decimals otherwise.
 * Respects `site_settings.numeral_style` (`western` default, or `arabic_indic` for Arabic).
 */
export function formatOMR(amount: number | string, options: FormatOMROptions = {}): string {
  const { locale = "ar", numeralStyle = "western", includeCurrency = true } = options;

  const numericValue = typeof amount === "string" ? Number(amount.trim()) : amount;
  if (!Number.isFinite(numericValue)) {
    throw new RangeError(`Invalid OMR amount: ${String(amount)}`);
  }

  const roundedMilli = Math.round(numericValue * 1000);
  const normalizedValue = roundedMilli / 1000;
  const hasBaisas = Math.abs(roundedMilli) % 1000 !== 0;

  const intlLocale = locale === "ar" ? "ar-OM" : "en-OM";
  const numberingSystem = locale === "ar" && numeralStyle === "arabic_indic" ? "arab" : "latn";

  const formattedNumber = new Intl.NumberFormat(intlLocale, {
    numberingSystem,
    minimumFractionDigits: hasBaisas ? 3 : 0,
    maximumFractionDigits: hasBaisas ? 3 : 0,
  }).format(normalizedValue);

  if (!includeCurrency) {
    return formattedNumber;
  }

  return locale === "ar" ? `${formattedNumber} ر.ع.` : `OMR ${formattedNumber}`;
}

export interface FormatDateOptions {
  locale?: AppLocale;
  numeralStyle?: NumeralStyle;
  dateStyle?: "short" | "medium" | "long" | "full";
}

/**
 * Formats a date using the Gregorian calendar (`calendar: 'gregory'`) in Oman time (`Asia/Muscat`).
 * Prevents `ar-OM` from unexpectedly falling back to Hijri dates.
 */
export function formatDate(date: Date | string | number, options: FormatDateOptions = {}): string {
  const { locale = "ar", numeralStyle = "western", dateStyle = "medium" } = options;

  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    throw new RangeError(`Invalid date value: ${String(date)}`);
  }

  const intlLocale = locale === "ar" ? "ar-OM" : "en-OM";
  const numberingSystem = locale === "ar" && numeralStyle === "arabic_indic" ? "arab" : "latn";

  return new Intl.DateTimeFormat(intlLocale, {
    calendar: "gregory",
    timeZone: OMAN_TIMEZONE,
    numberingSystem,
    dateStyle,
  }).format(parsed);
}

const ARABIC_DIACRITICS_AND_TATWEEL = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const ARABIC_ALEF_VARIANTS = /[أإآٱ]/g;

/**
 * Normalizes Arabic text for search and filtering:
 * - Strips diacritics (tashkeel) and kashida (tatweel)
 * - Normalizes `أ`, `إ`, `آ`, `ٱ` -> `ا`
 * - Normalizes `ة` -> `ه`
 * - Normalizes `ى` -> `ي`
 * - Lowercases Latin characters and collapses whitespace
 */
export function normalizeArabic(input: string): string {
  return input
    .normalize("NFC")
    .replace(ARABIC_DIACRITICS_AND_TATWEEL, "")
    .replace(ARABIC_ALEF_VARIANTS, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
