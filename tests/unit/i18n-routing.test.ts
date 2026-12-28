import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import arMessages from "../../messages/ar.json";
import enMessages from "../../messages/en.json";
import { getLocaleDir, isLocaleRoutingExcluded, routing } from "@/i18n/routing";
import { proxy } from "@/proxy";

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      keys.push(...collectLeafKeys(value as Record<string, unknown>, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys.sort();
}

describe("i18n routing configuration", () => {
  it("locks /ar as default RTL locale with always prefix and disabled auto-detection", () => {
    expect(routing.locales).toEqual(["ar", "en"]);
    expect(routing.defaultLocale).toBe("ar");
    expect(routing.localePrefix).toBe("always");
    expect(routing.localeDetection).toBe(false);
    expect(getLocaleDir("ar")).toBe("rtl");
    expect(getLocaleDir("en")).toBe("ltr");
  });

  it("excludes /admin, /api, /_next, /_vercel, and static files from locale routing", () => {
    expect(isLocaleRoutingExcluded("/admin")).toBe(true);
    expect(isLocaleRoutingExcluded("/admin/login")).toBe(true);
    expect(isLocaleRoutingExcluded("/admin/projects/123")).toBe(true);
    expect(isLocaleRoutingExcluded("/api")).toBe(true);
    expect(isLocaleRoutingExcluded("/api/auth/sign-in/email")).toBe(true);
    expect(isLocaleRoutingExcluded("/api/health")).toBe(true);
    expect(isLocaleRoutingExcluded("/_next/static/chunks/main.js")).toBe(true);
    expect(isLocaleRoutingExcluded("/_vercel/insights/script.js")).toBe(true);
    expect(isLocaleRoutingExcluded("/favicon.ico")).toBe(true);
    expect(isLocaleRoutingExcluded("/robots.txt")).toBe(true);
    expect(isLocaleRoutingExcluded("/sitemap.xml")).toBe(true);
    expect(isLocaleRoutingExcluded("/placeholders/hero.svg")).toBe(true);
  });

  it("does not exclude public routes or similarly named non-excluded segments", () => {
    expect(isLocaleRoutingExcluded("/")).toBe(false);
    expect(isLocaleRoutingExcluded("/ar")).toBe(false);
    expect(isLocaleRoutingExcluded("/en/projects/seeb-commercial-beautification")).toBe(false);
    expect(isLocaleRoutingExcluded("/about")).toBe(false);
    expect(isLocaleRoutingExcluded("/administration-services")).toBe(false);
    expect(isLocaleRoutingExcluded("/api-guide")).toBe(false);
  });
});

describe("proxy bilingual redirect & exclusion behavior", () => {
  it("redirects / to /ar even when Accept-Language prefers English", () => {
    const req = new NextRequest("http://localhost:3000/", {
      headers: { "accept-language": "en-US,en;q=0.9" },
    });
    const res = proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/ar");
  });

  it("passes through /admin and /api without locale prefixing", () => {
    for (const path of ["/admin", "/admin/login", "/api/health", "/api/auth/get-session"]) {
      const req = new NextRequest(`http://localhost:3000${path}`);
      const res = proxy(req);
      expect(res.headers.get("location")).toBeNull();
    }
  });
});

describe("bilingual message catalogs", () => {
  it("keeps identical translation keys between messages/ar.json and messages/en.json", () => {
    expect(collectLeafKeys(arMessages)).toEqual(collectLeafKeys(enMessages));
  });
});
