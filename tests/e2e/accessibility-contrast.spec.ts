import { expect, test, type Locator, type Page } from "@playwright/test";

const ALL_THEMES = ["design-1", "design-2", "design-3", "design-4"] as const;

interface ContrastFailure {
  selector: string;
  text: string;
  fg: string;
  bg: string;
  ratio: number;
  required: number;
  fontSize: number;
  fontWeight: number;
}

interface ElementContrastResult {
  fg: string;
  bg: string;
  ratio: number;
  required: number;
  fontSize: number;
  fontWeight: number;
}

/**
 * Evaluates live computed WCAG 2.1 contrast ratio for a specific DOM element,
 * properly alpha-compositing semi-transparent foreground and background colors
 * up the ancestor tree.
 */
async function measureElementContrast(locator: Locator): Promise<ElementContrastResult> {
  return locator.evaluate((el) => {
    type Rgba = [number, number, number, number];

    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

    const parseColor = (cssColor: string): Rgba => {
      if (!cssColor || cssColor === "transparent") return [0, 0, 0, 0];
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "rgba(0, 0, 0, 0)";
      ctx.fillStyle = cssColor;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0]!, d[1]!, d[2]!, d[3]! / 255];
    };

    const composite = (top: Rgba, bottom: Rgba): Rgba => {
      const a = top[3] + bottom[3] * (1 - top[3]);
      if (a <= 0) return [0, 0, 0, 0];
      return [
        (top[0] * top[3] + bottom[0] * bottom[3] * (1 - top[3])) / a,
        (top[1] * top[3] + bottom[1] * bottom[3] * (1 - top[3])) / a,
        (top[2] * top[3] + bottom[2] * bottom[3] * (1 - top[3])) / a,
        a,
      ];
    };

    const luminance = (rgb: Rgba): number => {
      const [r, g, b] = [rgb[0], rgb[1], rgb[2]].map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };

    const contrast = (c1: Rgba, c2: Rgba): number => {
      const l1 = luminance(c1);
      const l2 = luminance(c2);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    const resolveEffectiveBg = (node: Element): Rgba => {
      const chain: Rgba[] = [];
      let cur: Element | null = node;
      while (cur) {
        const bg = parseColor(getComputedStyle(cur).backgroundColor);
        if (bg[3] > 0) {
          chain.push(bg);
          if (bg[3] >= 0.999) break;
        }
        cur = cur.parentElement;
      }
      let acc: Rgba = [255, 255, 255, 1];
      for (let i = chain.length - 1; i >= 0; i--) {
        acc = composite(chain[i]!, acc);
      }
      return acc;
    };

    const style = getComputedStyle(el);
    const bg = resolveEffectiveBg(el);
    const rawFg = parseColor(style.color);
    const fg = composite(rawFg, bg);
    const fontSize = parseFloat(style.fontSize) || 16;
    const fontWeight = parseInt(style.fontWeight, 10) || 400;
    const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
    const required = isLarge ? 3.0 : 4.5;

    return {
      fg: `rgb(${Math.round(fg[0])}, ${Math.round(fg[1])}, ${Math.round(fg[2])})`,
      bg: `rgb(${Math.round(bg[0])}, ${Math.round(bg[1])}, ${Math.round(bg[2])})`,
      ratio: Number(contrast(fg, bg).toFixed(2)),
      required,
      fontSize,
      fontWeight,
    };
  });
}

/**
 * Audits all visible text-bearing elements on the current page for WCAG 2.1 AA contrast.
 */
async function auditPageContrast(page: Page): Promise<ContrastFailure[]> {
  return page.evaluate(() => {
    type Rgba = [number, number, number, number];

    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

    const parseColor = (cssColor: string): Rgba => {
      if (!cssColor || cssColor === "transparent") return [0, 0, 0, 0];
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "rgba(0, 0, 0, 0)";
      ctx.fillStyle = cssColor;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0]!, d[1]!, d[2]!, d[3]! / 255];
    };

    const composite = (top: Rgba, bottom: Rgba): Rgba => {
      const a = top[3] + bottom[3] * (1 - top[3]);
      if (a <= 0) return [0, 0, 0, 0];
      return [
        (top[0] * top[3] + bottom[0] * bottom[3] * (1 - top[3])) / a,
        (top[1] * top[3] + bottom[1] * bottom[3] * (1 - top[3])) / a,
        (top[2] * top[3] + bottom[2] * bottom[3] * (1 - top[3])) / a,
        a,
      ];
    };

    const luminance = (rgb: Rgba): number => {
      const [r, g, b] = [rgb[0], rgb[1], rgb[2]].map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };

    const contrast = (c1: Rgba, c2: Rgba): number => {
      const l1 = luminance(c1);
      const l2 = luminance(c2);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    const resolveEffectiveBg = (node: Element): Rgba => {
      const chain: Rgba[] = [];
      let cur: Element | null = node;
      while (cur) {
        const bg = parseColor(getComputedStyle(cur).backgroundColor);
        if (bg[3] > 0) {
          chain.push(bg);
          if (bg[3] >= 0.999) break;
        }
        cur = cur.parentElement;
      }
      let acc: Rgba = [255, 255, 255, 1];
      for (let i = chain.length - 1; i >= 0; i--) {
        acc = composite(chain[i]!, acc);
      }
      return acc;
    };

    const hasDirectText = (el: Element): boolean => {
      for (const child of Array.from(el.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE && (child.textContent ?? "").trim().length > 0) {
          return true;
        }
      }
      return false;
    };

    const failures: ContrastFailure[] = [];
    const candidates = document.querySelectorAll(
      "header a, header button, header span, main h1, main h2, main h3, main p, main a, main button, main span, main strong, main li, main label, main th, main td, footer h2, footer h3, footer p, footer a",
    );

    for (const el of Array.from(candidates)) {
      if (!hasDirectText(el)) continue;
      if (el.closest("dialog:not([open])") || el.closest("[aria-hidden='true']")) continue;

      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
        continue;
      }
      const rect = el.getBoundingClientRect();
      // Skip sr-only or zero-size elements
      if (rect.width <= 1 || rect.height <= 1) continue;

      const bg = resolveEffectiveBg(el);
      const rawFg = parseColor(style.color);
      const fg = composite(rawFg, bg);
      const fontSize = parseFloat(style.fontSize) || 16;
      const fontWeight = parseInt(style.fontWeight, 10) || 400;
      const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      const required = isLarge ? 3.0 : 4.5;
      const ratio = Number(contrast(fg, bg).toFixed(2));

      if (ratio < required) {
        failures.push({
          selector: `${el.tagName.toLowerCase()}.${Array.from(el.classList).slice(0, 3).join(".")}`,
          text: (el.textContent ?? "").trim().slice(0, 50),
          fg: `rgb(${Math.round(fg[0])}, ${Math.round(fg[1])}, ${Math.round(fg[2])})`,
          bg: `rgb(${Math.round(bg[0])}, ${Math.round(bg[1])}, ${Math.round(bg[2])})`,
          ratio,
          required,
          fontSize,
          fontWeight,
        });
      }
    }

    return failures;
  });
}

test.describe("Step 5.3 — WCAG AA Contrast, Hover States, Form Errors & Keyboard Accessibility", () => {
  test("passes WCAG 2.1 AA contrast on /en and /ar across all 4 design themes (including Design 2 stone bands, Design 3 Khareef sage, and Design 4 gold/navy)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Desktop contrast audit");

    for (const locale of ["en", "ar"] as const) {
      await page.goto(`/${locale}`, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);

      for (const theme of ALL_THEMES) {
        await page.evaluate((t) => {
          document.documentElement.setAttribute("data-theme", t);
        }, theme);
        await page.waitForTimeout(50);

        const failures = await auditPageContrast(page);
        expect(
          failures,
          `WCAG AA contrast failures on /${locale} (${theme}):\n${JSON.stringify(failures, null, 2)}`,
        ).toEqual([]);
      }
    }
  });

  test("maintains WCAG 2.1 AA contrast in HOVER states on light and dark surfaces across all 4 design themes", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Desktop hover contrast audit");

    await page.goto("/en", { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);

    const hoverTargets: Array<{ name: string; locator: () => Locator }> = [
      {
        name: "header nav link",
        locator: () => page.locator("header nav a").nth(1),
      },
      {
        name: "header locale switcher",
        locator: () => page.getByTestId("lang-switcher"),
      },
      {
        name: "hero primary CTA on bg-brand",
        locator: () => page.locator("main section").first().locator("a").first(),
      },
      {
        name: "hero secondary CTA on bg-brand",
        locator: () => page.locator("main section").first().locator("a").nth(1),
      },
      {
        name: "services All Services button on bg-surface-alt",
        locator: () => page.locator("section.bg-surface-alt").first().locator("a").first(),
      },
      {
        name: "services Learn more link on bg-surface",
        locator: () => page.locator("section.bg-surface-alt article a").nth(1),
      },
      {
        name: "footer quick link on bg-brand",
        locator: () => page.locator("footer a").first(),
      },
      {
        name: "footer privacy link on bg-brand",
        locator: () => page.locator('footer a[href="/en/privacy"]'),
      },
    ];

    for (const theme of ALL_THEMES) {
      await page.evaluate((t) => {
        document.documentElement.setAttribute("data-theme", t);
      }, theme);
      await page.waitForTimeout(50);

      for (const target of hoverTargets) {
        const el = target.locator();
        await el.scrollIntoViewIfNeeded();
        await el.hover();
        // Wait for CSS transition-colors (150ms) to finish before reading computed style
        await page.waitForTimeout(220);

        const result = await measureElementContrast(el);
        expect(
          result.ratio,
          `Hover contrast failed for "${target.name}" in ${theme}: got ${result.ratio}:1 (${result.fg} on ${result.bg}), required >= ${result.required}:1`,
        ).toBeGreaterThanOrEqual(result.required);
      }
    }
  });

  test("maintains WCAG 2.1 AA contrast for FORM ERROR states (inline errors, PDPL error, invalid CV error) across all 4 design themes", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Desktop form error contrast audit");

    await page.goto("/en/contact", { waitUntil: "domcontentloaded" });
    await page.getByTestId("contact-inquiry-form").waitFor({ state: "visible" });
    await page.evaluate(() => document.fonts.ready);

    // Trigger all inline validation errors + PDPL consent error
    await page.getByTestId("inquiry-submit-btn").click();
    await page.getByTestId("pdpl-consent-error").waitFor({ state: "visible" });

    // Switch to Career tab and trigger invalid CV file error
    await page.getByTestId("inquiry-tab-career").click();
    await page.getByTestId("career-cv-input").setInputFiles({
      name: "not-a-pdf.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("plain text file"),
    });
    await page.getByTestId("career-cv-error").waitFor({ state: "visible" });
    // Trigger submit again on Career tab so required + consent + cv errors are all visible
    await page.getByTestId("inquiry-submit-btn").click();
    await page.getByTestId("pdpl-consent-error").waitFor({ state: "visible" });

    const errorLocators: Array<{ name: string; locator: () => Locator }> = [
      {
        name: "inline required field error",
        locator: () => page.locator('[data-testid="contact-inquiry-form"] p.text-red-700').first(),
      },
      {
        name: "career CV invalid file error",
        locator: () => page.getByTestId("career-cv-error"),
      },
      {
        name: "PDPL consent required error",
        locator: () => page.getByTestId("pdpl-consent-error"),
      },
    ];

    for (const theme of ALL_THEMES) {
      await page.evaluate((t) => {
        document.documentElement.setAttribute("data-theme", t);
      }, theme);
      await page.waitForTimeout(50);

      for (const errItem of errorLocators) {
        const el = errItem.locator();
        await expect(el).toBeVisible();
        const result = await measureElementContrast(el);
        expect(
          result.ratio,
          `Form error contrast failed for "${errItem.name}" in ${theme}: got ${result.ratio}:1 (${result.fg} on ${result.bg}), required >= 4.5:1`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test("supports keyboard-only navigation, visible focus rings on light & dark surfaces, accessible landmarks, and <dialog> Escape/focus-return", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Desktop keyboard navigation audit");

    await page.goto("/en", { waitUntil: "load" });

    // 1. Semantic landmarks & single H1
    await expect(page.locator("header")).toHaveCount(1);
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.locator("footer")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveCount(1);

    // 2. First Tab reaches skip-to-content link and makes it visible
    await page.keyboard.press("Tab");
    const focusedHref = await page.evaluate(() => {
      const active = document.activeElement as HTMLAnchorElement | null;
      return active?.getAttribute("href") ?? null;
    });
    expect(focusedHref).toBe("#main-content");

    // 3. Verify visible :focus-visible outline on both light header link and dark footer link in all 4 themes
    for (const theme of ALL_THEMES) {
      await page.evaluate((t) => {
        document.documentElement.setAttribute("data-theme", t);
      }, theme);

      // Focus light-surface nav link via keyboard
      const navLink = page.locator("header nav a").first();
      await navLink.focus();
      const lightOutline = await navLink.evaluate((el) => {
        const s = getComputedStyle(el);
        return {
          style: s.outlineStyle,
          width: parseFloat(s.outlineWidth) || 0,
          color: s.outlineColor,
        };
      });
      expect(lightOutline.style, `Header focus outline missing in ${theme}`).not.toBe("none");
      expect(
        lightOutline.width,
        `Header focus outline too thin in ${theme}`,
      ).toBeGreaterThanOrEqual(2);

      // Focus dark-surface footer link via keyboard
      const footerLink = page.locator("footer a").first();
      await footerLink.scrollIntoViewIfNeeded();
      await footerLink.focus();
      const darkOutline = await footerLink.evaluate((el) => {
        const s = getComputedStyle(el);
        return {
          style: s.outlineStyle,
          width: parseFloat(s.outlineWidth) || 0,
          color: s.outlineColor,
          bg: getComputedStyle(el.closest("footer")!).backgroundColor,
        };
      });
      expect(darkOutline.style, `Footer focus outline missing in ${theme}`).not.toBe("none");
      expect(darkOutline.width, `Footer focus outline too thin in ${theme}`).toBeGreaterThanOrEqual(
        2,
      );
      expect(
        darkOutline.color,
        `Footer focus outline must not blend into footer bg in ${theme}`,
      ).not.toBe(darkOutline.bg);
    }

    // 4. Keyboard-only <dialog> Quick View open, Escape close, and focus return
    const quickViewBtn = page.locator('[data-testid^="quick-view-"]').first();
    await quickViewBtn.scrollIntoViewIfNeeded();
    await quickViewBtn.focus();
    await page.keyboard.press("Enter");

    const dialog = page.getByTestId("project-quick-view-dialog");
    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();

    const returnedTestId = await page.evaluate(
      () => document.activeElement?.getAttribute("data-testid") ?? null,
    );
    const expectedTestId = await quickViewBtn.getAttribute("data-testid");
    expect(returnedTestId).toBe(expectedTestId);
  });
});
