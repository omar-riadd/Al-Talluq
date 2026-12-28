import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlaceholderFrame } from "@/components/placeholder-frame";
import { DEFAULT_THEME, isThemeId, resolveThemeId, THEME_IDS, THEME_META } from "@/lib/themes";

const ROOT_DIR = resolve(process.cwd());

describe("theme resolver & metadata", () => {
  it("resolves all 4 valid design theme IDs and falls back safely to design-1", () => {
    expect(DEFAULT_THEME).toBe("design-1");
    for (const id of THEME_IDS) {
      expect(isThemeId(id)).toBe(true);
      expect(resolveThemeId(id)).toBe(id);
      expect(THEME_META[id].labelAr.length).toBeGreaterThan(0);
      expect(THEME_META[id].labelEn.length).toBeGreaterThan(0);
    }

    expect(isThemeId("design-5")).toBe(false);
    expect(resolveThemeId("design-5")).toBe("design-1");
    expect(resolveThemeId(null)).toBe("design-1");
    expect(resolveThemeId(undefined)).toBe("design-1");
    expect(resolveThemeId("")).toBe("design-1");
  });
});

describe("tokenized CSS theme sheet (src/styles/themes.css)", () => {
  const css = readFileSync(resolve(ROOT_DIR, "src/styles/themes.css"), "utf8");

  it("defines token blocks for all 4 design themes", () => {
    for (const id of THEME_IDS) {
      expect(css).toContain(`[data-theme="${id}"]`);
    }

    for (const token of [
      "--theme-ink",
      "--theme-paper",
      "--theme-surface",
      "--theme-brand",
      "--theme-accent",
      "--theme-on-accent",
      "--theme-line",
      "--theme-font-body",
      "--theme-font-display",
    ]) {
      expect(css).toContain(token);
    }
  });

  it("uses logical CSS only and never flips real photographs in RTL", () => {
    const physicalPatterns = [
      /\bmargin-left\s*:/,
      /\bmargin-right\s*:/,
      /\bpadding-left\s*:/,
      /\bpadding-right\s*:/,
      /\btext-align\s*:\s*(left|right)\b/,
      /\bborder-left\s*:/,
      /\bborder-right\s*:/,
    ];
    for (const pattern of physicalPatterns) {
      expect(css).not.toMatch(pattern);
    }

    // Never apply scaleX(-1) to img elements
    expect(css).not.toMatch(/img[^{]*\{[^}]*scaleX\(-1\)/i);
  });
});

describe("clean SVG placeholder assets and PlaceholderFrame", () => {
  const seededPlaceholders = [
    "public/placeholders/construction-frame.svg",
    "public/placeholders/landscaping-frame.svg",
    "public/placeholders/infrastructure-frame.svg",
  ];

  it("provides all seeded placeholder SVGs on disk with zero base64 raster blobs", () => {
    for (const relPath of seededPlaceholders) {
      const svg = readFileSync(resolve(ROOT_DIR, relPath), "utf8");
      expect(svg).toContain("<svg");
      expect(svg).not.toContain("data:image/");
    }
  });

  it("renders PlaceholderFrame with accessible label and configurable preview badge", () => {
    const withBadge = renderToStaticMarkup(
      createElement(PlaceholderFrame, {
        variant: "construction",
        label: "Construction showcase",
        showPreviewBadge: true,
      }),
    );
    expect(withBadge).toContain('aria-label="Construction showcase"');
    expect(withBadge).toContain("[PLACEHOLDER]");
    expect(withBadge).toContain("<svg");

    const withoutBadge = renderToStaticMarkup(
      createElement(PlaceholderFrame, {
        variant: "landscaping",
        label: "Landscaping showcase",
        showPreviewBadge: false,
      }),
    );
    expect(withoutBadge).not.toContain("[PLACEHOLDER]");
  });
});
