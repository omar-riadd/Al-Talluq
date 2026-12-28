import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BidiLtr, formatDate, formatOMR, normalizeArabic } from "@/lib/format";

describe("formatOMR", () => {
  it("formats non-zero baisas with 3 decimal places in Arabic (Western digits default) and English", () => {
    expect(formatOMR(332756.1, { locale: "ar" })).toBe("332,756.100 ر.ع.");
    expect(formatOMR("332756.100", { locale: "en" })).toBe("OMR 332,756.100");
    expect(formatOMR("77326.150", { locale: "ar" })).toBe("77,326.150 ر.ع.");
    expect(formatOMR("34832.480", { locale: "en" })).toBe("OMR 34,832.480");
  });

  it("omits decimals when baisas are zero", () => {
    expect(formatOMR(532937, { locale: "ar" })).toBe("532,937 ر.ع.");
    expect(formatOMR("532937.000", { locale: "en" })).toBe("OMR 532,937");
  });

  it("respects numeralStyle arabic_indic for Arabic and keeps Western digits for English", () => {
    const arIndic = formatOMR("332756.100", { locale: "ar", numeralStyle: "arabic_indic" });
    expect(arIndic).toMatch(/[٠-٩]/);
    expect(arIndic).toContain("ر.ع.");

    expect(formatOMR("332756.100", { locale: "en", numeralStyle: "arabic_indic" })).toBe(
      "OMR 332,756.100",
    );
  });

  it("supports includeCurrency: false", () => {
    expect(formatOMR(142920, { locale: "en", includeCurrency: false })).toBe("142,920");
  });

  it("throws on invalid numeric input", () => {
    expect(() => formatOMR("not-a-number")).toThrow(RangeError);
    expect(() => formatOMR(Number.NaN)).toThrow(RangeError);
  });
});

describe("formatDate", () => {
  it("forces Gregorian calendar in Arabic instead of Hijri", () => {
    const formatted = formatDate("2025-03-15T08:00:00Z", { locale: "ar" });
    expect(formatted).toContain("2025");
    expect(formatted).not.toContain("1446");
  });

  it("applies Asia/Muscat (UTC+4) timezone across UTC day boundaries", () => {
    // 2025-03-14 21:30 UTC is 2025-03-15 01:30 in Asia/Muscat (UTC+4)
    const formattedEn = formatDate("2025-03-14T21:30:00Z", { locale: "en", dateStyle: "medium" });
    expect(formattedEn).toContain("15");
    expect(formattedEn).toContain("2025");
  });

  it("supports arabic_indic numerals when requested for Arabic", () => {
    const formatted = formatDate("2025-03-15T08:00:00Z", {
      locale: "ar",
      numeralStyle: "arabic_indic",
    });
    expect(formatted).toContain("٢٠٢٥");
  });

  it("throws on invalid dates", () => {
    expect(() => formatDate("invalid-date")).toThrow(RangeError);
  });
});

describe("normalizeArabic", () => {
  it("normalizes alef variants, taa marbuta, and alef maqsura", () => {
    expect(normalizeArabic("الإبداع")).toBe(normalizeArabic("الابداع"));
    expect(normalizeArabic("آمال وأعمال وإنجاز")).toBe("امال واعمال وانجاز");
    expect(normalizeArabic("ممشى")).toBe(normalizeArabic("ممشي"));
    expect(normalizeArabic("بلدية ظفار")).toBe(normalizeArabic("بلديه ظفار"));
  });

  it("strips Arabic diacritics (tashkeel) and kashida (tatweel)", () => {
    expect(normalizeArabic("مُؤَسَّسَةُ التَّأَلُّقِ")).toBe("مؤسسه التالق");
    expect(normalizeArabic("التــــألق")).toBe("التالق");
  });

  it("lowercases Latin text and collapses whitespace", () => {
    expect(normalizeArabic("  PRE/24/157   Seeb  ")).toBe("pre/24/157 seeb");
  });
});

describe("BidiLtr", () => {
  it("renders a <bdi dir='ltr'> element with isolate bidi styling", () => {
    const html = renderToStaticMarkup(createElement(BidiLtr, null, "+968 92244228"));
    expect(html).toContain('<bdi dir="ltr"');
    expect(html).toContain("unicode-bidi:isolate");
    expect(html).toContain("+968 92244228");
  });
});
