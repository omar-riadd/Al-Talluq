import type { MetadataRoute } from "next";
import {
  getPublicNewsPosts,
  getPublicProjects,
  getPublicServices,
  getPublicSiteSettings,
} from "@/lib/queries/public";
import { getSiteBaseUrl, isSearchIndexingAllowed } from "@/lib/seo/site-url";

function makeLocalizedEntries(params: {
  baseUrl: string;
  subPath: string;
  lastModified?: Date;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}): MetadataRoute.Sitemap {
  const { baseUrl, subPath, lastModified, changeFrequency, priority } = params;
  const arUrl = `${baseUrl}/ar${subPath}`;
  const enUrl = `${baseUrl}/en${subPath}`;
  const alternates = {
    languages: {
      "ar-OM": arUrl,
      "en-OM": enUrl,
      "x-default": arUrl,
    },
  };

  return [
    {
      url: arUrl,
      ...(lastModified ? { lastModified } : {}),
      changeFrequency,
      priority,
      alternates,
    },
    {
      url: enUrl,
      ...(lastModified ? { lastModified } : {}),
      changeFrequency,
      priority,
      alternates,
    },
  ];
}

/**
 * Generates dynamic sitemap entries strictly from published public DAL records.
 * - Returns an empty sitemap on staging/preview deployments (`!isSearchIndexingAllowed`).
 * - Excludes `/admin`, `/api`, `draft`/`private` records, hidden sections, and future-scheduled news.
 */
export async function buildSitemapEntries(
  env: NodeJS.ProcessEnv = process.env,
): Promise<MetadataRoute.Sitemap> {
  if (!isSearchIndexingAllowed(env)) {
    return [];
  }

  const baseUrl = getSiteBaseUrl(env);
  const [settings, servicesList, projectsList, newsList] = await Promise.all([
    getPublicSiteSettings(),
    getPublicServices(),
    getPublicProjects(),
    getPublicNewsPosts(),
  ]);

  const entries: MetadataRoute.Sitemap = [];

  // Core static public routes (both /ar and /en)
  const staticRoutes: Array<{
    subPath: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { subPath: "", changeFrequency: "weekly", priority: 1.0 },
    { subPath: "/about", changeFrequency: "monthly", priority: 0.8 },
    { subPath: "/services", changeFrequency: "monthly", priority: 0.9 },
    { subPath: "/projects", changeFrequency: "weekly", priority: 0.9 },
    { subPath: "/credentials", changeFrequency: "monthly", priority: 0.8 },
    { subPath: "/contact", changeFrequency: "monthly", priority: 0.8 },
    { subPath: "/privacy", changeFrequency: "yearly", priority: 0.4 },
  ];

  if (settings.showGallerySection) {
    staticRoutes.push({ subPath: "/gallery", changeFrequency: "monthly", priority: 0.7 });
  }

  if (settings.showNewsSection && newsList.length > 0) {
    staticRoutes.push({ subPath: "/news", changeFrequency: "weekly", priority: 0.7 });
  }

  for (const route of staticRoutes) {
    entries.push(
      ...makeLocalizedEntries({
        baseUrl,
        subPath: route.subPath,
        changeFrequency: route.changeFrequency,
        priority: route.priority,
      }),
    );
  }

  // Published services
  for (const service of servicesList) {
    entries.push(
      ...makeLocalizedEntries({
        baseUrl,
        subPath: `/services/${service.slug}`,
        changeFrequency: "monthly",
        priority: 0.8,
      }),
    );
  }

  // Published projects
  for (const project of projectsList) {
    entries.push(
      ...makeLocalizedEntries({
        baseUrl,
        subPath: `/projects/${project.slug}`,
        changeFrequency: "monthly",
        priority: 0.7,
      }),
    );
  }

  // Published, non-future news posts (only when news section is enabled)
  if (settings.showNewsSection) {
    for (const post of newsList) {
      entries.push(
        ...makeLocalizedEntries({
          baseUrl,
          subPath: `/news/${post.slug}`,
          lastModified: post.publishedAt ? new Date(post.publishedAt) : undefined,
          changeFrequency: "monthly",
          priority: 0.6,
        }),
      );
    }
  }

  return entries;
}
