export const THEME_IDS = ["design-1", "design-2", "design-3", "design-4"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const DEFAULT_THEME: ThemeId = "design-1";

export interface ThemeMeta {
  id: ThemeId;
  labelAr: string;
  labelEn: string;
  descriptionAr: string;
  descriptionEn: string;
  allowDecorativeVectorFlip: boolean;
}

export const THEME_META: Record<ThemeId, ThemeMeta> = {
  "design-1": {
    id: "design-1",
    labelAr: "التصميم 1 — الكلاسيكي المؤسسي (كحلي وذهبي)",
    labelEn: "Design 1 — Classic Corporate Navy & Gold",
    descriptionAr: "هوية مؤسسية خليجية متزنة باللونين الكحلي والذهبي وخط Alexandria.",
    descriptionEn:
      "Institutional GCC corporate identity with navy blocks, muted gold accents, and Alexandria typography.",
    allowDecorativeVectorFlip: false,
  },
  "design-2": {
    id: "design-2",
    labelAr: "التصميم 2 — الطبقات الهندسية والإنشائية",
    labelEn: "Design 2 — Geological Engineering Strata",
    descriptionAr: "طبقات إنشائية هندسية وخطوط IBM Plex Sans Arabic وNoto Kufi Arabic.",
    descriptionEn:
      "Layered civil-engineering strata palette with IBM Plex Sans Arabic and Noto Kufi Arabic.",
    allowDecorativeVectorFlip: false,
  },
  "design-3": {
    id: "design-3",
    labelAr: "التصميم 3 — التحريري المعماري الهادئ",
    labelEn: "Design 3 — Dhofar Architectural Editorial",
    descriptionAr: "تصميم تحريري هادئ بألوان الضباب الأخضر وخطوط Markazi Text وReadex Pro.",
    descriptionEn:
      "Calm architectural editorial aesthetic in sage mist and forest green with Markazi Text and Readex Pro.",
    allowDecorativeVectorFlip: false,
  },
  "design-4": {
    id: "design-4",
    labelAr: "التصميم 4 — الصناعي الجريء (ذهبي وكحلي)",
    labelEn: "Design 4 — Industrial Poster Gold & Navy",
    descriptionAr: "طابع صناعي قوي للمعدات الثقيلة والمقاولات بخطوط Almarai وLalezar.",
    descriptionEn:
      "High-energy heavy contracting poster aesthetic in safety gold and deep navy with Almarai and Lalezar.",
    allowDecorativeVectorFlip: true,
  },
};

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return typeof value === "string" && (THEME_IDS as readonly string[]).includes(value);
}

/**
 * Resolves a stored or requested theme identifier to a valid `ThemeId`,
 * falling back to `design-1` when absent or invalid.
 */
export function resolveThemeId(value: string | null | undefined): ThemeId {
  return isThemeId(value) ? value : DEFAULT_THEME;
}
