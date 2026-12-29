import type { MetadataRoute } from "next";
import { getSiteBaseUrl, isSearchIndexingAllowed } from "@/lib/seo/site-url";

/**
 * Generates robots.txt directives.
 * - Staging / preview deployments: strictly `Disallow: /` (no indexing, no sitemap advertised).
 * - Production deployments: allows public pages, disallows `/admin` & `/api`, and advertises `sitemap.xml`.
 */
export function buildRobotsConfig(env: NodeJS.ProcessEnv = process.env): MetadataRoute.Robots {
  if (!isSearchIndexingAllowed(env)) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    };
  }

  const baseUrl = getSiteBaseUrl(env);
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/admin/", "/api", "/api/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
