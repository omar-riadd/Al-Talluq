import { expect, test } from "@playwright/test";

test.describe("Hardening", () => {
  test("does not name the framework in response headers", async ({ request }) => {
    const res = await request.get("/ar");
    expect(res.headers()["x-powered-by"]).toBeUndefined();
  });

  test("made-up and malformed addresses are plain 404s", async ({ request }) => {
    for (const path of ["/ar/projects/no-such-project", "/en/services/No_Such%20Service"]) {
      expect((await request.get(path)).status()).toBe(404);
    }
  });

  for (const { locale, nextKey } of [
    { locale: "ar", nextKey: "ArrowLeft" },
    { locale: "en", nextKey: "ArrowRight" },
  ]) {
    test(`contact form works by keyboard and announces errors (${locale})`, async ({ page }) => {
      await page.goto(`/${locale}/contact`);
      await page.getByTestId("inquiry-tab-quote").focus();
      await page.keyboard.press(nextKey);
      const vendorTab = page.getByTestId("inquiry-tab-vendor");
      await expect(vendorTab).toHaveAttribute("aria-selected", "true");
      await expect(vendorTab).toBeFocused();

      await page.getByTestId("inquiry-submit-btn").click();
      const name = page.locator("#inquiry-fullName");
      await expect(name).toHaveAttribute("aria-invalid", "true");
      await expect(name).toHaveAccessibleDescription(/\S/);
    });
  }
});
