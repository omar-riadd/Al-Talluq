import { and, asc, desc, eq, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { revalidateTag, unstable_cache } from "next/cache";
import { db } from "@/db";
import {
  awards,
  clientEntities,
  contentBlocks,
  equipmentFleet,
  galleryItems,
  mediaAssets,
  newsPosts,
  orgNodes,
  projectMedia,
  projects,
  services,
  siteSettings,
  timelineMilestones,
  type KpiOverrides,
  type SocialLinks,
} from "@/db/schema";
import { normalizeArabic, type NumeralStyle } from "@/lib/format";
import { DEFAULT_THEME, resolveThemeId, type ThemeId } from "@/lib/themes";

export const PUBLIC_CACHE_TAGS = {
  siteSettings: "public:site-settings",
  kpis: "public:kpis",
  contentBlocks: "public:content-blocks",
  timeline: "public:timeline",
  orgNodes: "public:org-nodes",
  services: "public:services",
  clients: "public:clients",
  projects: "public:projects",
  awards: "public:awards",
  gallery: "public:gallery",
  fleet: "public:fleet",
  news: "public:news",
} as const;

export type PublicCacheTag = (typeof PUBLIC_CACHE_TAGS)[keyof typeof PUBLIC_CACHE_TAGS];

/**
 * Invalidates one or more public cache tags immediately using Next.js 16's 2-argument `revalidateTag`.
 */
export function revalidatePublicTags(...tags: PublicCacheTag[]): void {
  for (const tag of tags) {
    revalidateTag(tag, { expire: 0 });
  }
}

const DEFAULT_REVALIDATE_SECONDS = 300;

function withPublicCache<TArgs extends unknown[], TResult>(
  keyParts: string[],
  tags: PublicCacheTag[],
  fn: (...args: TArgs) => Promise<TResult>,
): (...args: TArgs) => Promise<TResult> {
  const cached = unstable_cache(fn, keyParts, {
    tags,
    revalidate: DEFAULT_REVALIDATE_SECONDS,
  });

  return (...args: TArgs) => {
    // Bypass Next.js incremental cache when running inside Vitest unit/integration tests.
    if (process.env.VITEST) {
      return fn(...args);
    }
    return cached(...args);
  };
}

// ============================================================================
// Public DTO Types (Strict allow-lists — zero internal or private fields)
// ============================================================================

export interface PublicMediaDTO {
  id: string;
  publicUrl: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  altAr: string;
  altEn: string;
}

export interface PublicSiteSettingsDTO {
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
  whatsapp: string | null;
  fax: string | null;
  email: string;
  workingHoursAr: string | null;
  workingHoursEn: string | null;
  googleMapsUrl: string | null;
  mapLat: string | null;
  mapLng: string | null;
  socialLinks: SocialLinks;
  numeralStyle: NumeralStyle;
  heroTitleAr: string;
  heroTitleEn: string;
  heroSubtitleAr: string | null;
  heroSubtitleEn: string | null;
  logo: PublicMediaDTO | null;
  ogImage: PublicMediaDTO | null;
  profilePdf: PublicMediaDTO | null;
  showRoyalTribute: boolean;
  showNewsSection: boolean;
  showFleetSection: boolean;
  showGallerySection: boolean;
  showProjectValues: boolean;
  showAdminNavLink: boolean;
}

export interface PublicKpisDTO {
  yearsInBusiness: number;
  publishedProjects: number;
  governoratesServed: number;
  clientEntities: number;
  fleetUnits: number;
}

export interface PublicContentBlockDTO {
  id: string;
  sectionKey: string;
  groupName: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  sortOrder: number;
  media: PublicMediaDTO | null;
}

export interface PublicTimelineMilestoneDTO {
  id: string;
  year: number;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  sortOrder: number;
}

export interface PublicOrgNodeDTO {
  id: string;
  parentId: string | null;
  titleAr: string;
  titleEn: string;
  departmentAr: string | null;
  departmentEn: string | null;
  sortOrder: number;
}

export interface PublicServiceDTO {
  id: string;
  slug: string;
  pillarCode: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  descriptionAr: string;
  descriptionEn: string;
  capabilitiesAr: string[];
  capabilitiesEn: string[];
  iconKey: string | null;
  sortOrder: number;
  isFeatured: boolean;
  coverMedia: PublicMediaDTO | null;
}

export interface PublicClientEntityDTO {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  sector: "government" | "semi_government" | "private";
  governorateAr: string | null;
  governorateEn: string | null;
  sortOrder: number;
  logoMedia: PublicMediaDTO | null;
}

export type PublicProjectStatus = "preparation" | "ongoing" | "paused" | "completed";

export interface PublicProjectDTO {
  id: string;
  slug: string;
  referenceCode: string | null;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  descriptionAr: string;
  descriptionEn: string;
  serviceId: string | null;
  serviceSlug: string | null;
  serviceTitleAr: string | null;
  serviceTitleEn: string | null;
  clientEntityId: string | null;
  clientSlug: string | null;
  clientNameAr: string | null;
  clientNameEn: string | null;
  governorateAr: string;
  governorateEn: string;
  wilayatAr: string | null;
  wilayatEn: string | null;
  status: PublicProjectStatus;
  progressPct: number | null;
  /**
   * Always `null` when `site_settings.show_project_values === false` OR
   * `projects.show_value_publicly === false`.
   */
  contractValueOmr: string | null;
  startDate: string | null;
  completionDate: string | null;
  year: number | null;
  isFeatured: boolean;
  sortOrder: number;
  coverMedia: PublicMediaDTO | null;
}

export interface PublicProjectMediaItemDTO {
  id: string;
  captionAr: string;
  captionEn: string;
  isCover: boolean;
  sortOrder: number;
  media: PublicMediaDTO;
}

export interface PublicProjectDetailDTO extends PublicProjectDTO {
  gallery: PublicProjectMediaItemDTO[];
}

export interface PublicAwardDTO {
  id: string;
  slug: string;
  category: "award" | "certification" | "classification" | "appreciation";
  titleAr: string;
  titleEn: string;
  issuerAr: string;
  issuerEn: string;
  summaryAr: string;
  summaryEn: string;
  awardYear: number | null;
  sortOrder: number;
  media: PublicMediaDTO | null;
}

export interface PublicGalleryItemDTO {
  id: string;
  projectId: string | null;
  category: "construction" | "landscaping" | "supplies" | "infrastructure" | "fleet" | "general";
  titleAr: string;
  titleEn: string;
  captionAr: string;
  captionEn: string;
  sortOrder: number;
  media: PublicMediaDTO;
}

export interface PublicEquipmentFleetDTO {
  id: string;
  nameAr: string;
  nameEn: string;
  categoryAr: string | null;
  categoryEn: string | null;
  capacitySpecAr: string | null;
  capacitySpecEn: string | null;
  modelYear: number | null;
  ownership: "owned" | "rented";
  quantity: number;
  sortOrder: number;
}

export interface PublicNewsPostDTO {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  excerptAr: string;
  excerptEn: string;
  bodyAr: string;
  bodyEn: string;
  publishedAt: string | null;
  coverMedia: PublicMediaDTO | null;
}

export interface PublicProjectFilters {
  serviceSlug?: string;
  clientSlug?: string;
  governorate?: string;
  year?: number;
  status?: PublicProjectStatus;
  search?: string;
  featuredOnly?: boolean;
}

// ============================================================================
// Internal Helpers
// ============================================================================

async function fetchPublicMediaMap(
  ids: Array<string | null | undefined>,
): Promise<Map<string, PublicMediaDTO>> {
  const uniqueIds = Array.from(new Set(ids.filter((id): id is string => Boolean(id))));
  const map = new Map<string, PublicMediaDTO>();
  if (uniqueIds.length === 0) return map;

  const rows = await db
    .select({
      id: mediaAssets.id,
      publicUrl: mediaAssets.publicUrl,
      mimeType: mediaAssets.mimeType,
      width: mediaAssets.width,
      height: mediaAssets.height,
      altAr: mediaAssets.altAr,
      altEn: mediaAssets.altEn,
    })
    .from(mediaAssets)
    .where(
      and(
        inArray(mediaAssets.id, uniqueIds),
        eq(mediaAssets.bucketVisibility, "public"),
        isNotNull(mediaAssets.publicUrl),
      ),
    );

  for (const row of rows) {
    if (!row.publicUrl) continue;
    map.set(row.id, {
      id: row.id,
      publicUrl: row.publicUrl,
      mimeType: row.mimeType,
      width: row.width,
      height: row.height,
      altAr: row.altAr,
      altEn: row.altEn,
    });
  }

  return map;
}

const PUBLIC_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Gate in front of the per-slug caches. Every cached slug is a file on disk, so caching made-up
 * addresses would let a bot fill the drive of the self-hosted PC. The cached list answers normal
 * visits; anything else is checked in the database, so a row that was just added is found at once.
 */
async function isPublishedSlug(
  slug: string,
  table: typeof projects | typeof services | typeof newsPosts,
  listPublished: () => Promise<Array<{ slug: string }>>,
): Promise<boolean> {
  if (!process.env.DATABASE_URL || slug.length > 120 || !PUBLIC_SLUG_PATTERN.test(slug)) {
    return false;
  }
  if ((await listPublished()).some((item) => item.slug === slug)) return true;

  const [row] = await db
    .select({ id: table.id })
    .from(table)
    .where(and(eq(table.slug, slug), eq(table.publicationStatus, "published")))
    .limit(1);
  return Boolean(row);
}

function normalizeNumeralStyle(value: string): NumeralStyle {
  return value === "arabic_indic" ? "arabic_indic" : "western";
}

function resolvePublicContractValue(
  siteAllowsValues: boolean,
  projectAllowsValue: boolean,
  rawValue: string | null,
): string | null {
  if (!siteAllowsValues || !projectAllowsValue) {
    return null;
  }
  return rawValue;
}

export const FALLBACK_PUBLIC_SITE_SETTINGS: PublicSiteSettingsDTO = {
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
  whatsapp: null,
  fax: null,
  email: "altalluqgoldentraed@gmail.com",
  workingHoursAr: null,
  workingHoursEn: null,
  googleMapsUrl: "https://maps.google.com/?q=17.02260,54.09309",
  mapLat: "17.022600",
  mapLng: "54.093090",
  socialLinks: {},
  numeralStyle: "western",
  heroTitleAr: "مؤسسة التألق الذهبية للتجارة والمقاولات",
  heroTitleEn: "Al-Ta'lluq Golden Trading & Contracting Est.",
  heroSubtitleAr: null,
  heroSubtitleEn: null,
  logo: null,
  ogImage: null,
  profilePdf: null,
  showRoyalTribute: false,
  showNewsSection: false,
  showFleetSection: false,
  showGallerySection: true,
  showProjectValues: false,
  showAdminNavLink: false,
};

// ============================================================================
// Public Read-Only Queries
// ============================================================================

async function queryPublicSiteSettings(): Promise<PublicSiteSettingsDTO> {
  if (!process.env.DATABASE_URL) {
    return FALLBACK_PUBLIC_SITE_SETTINGS;
  }

  const row = await db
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
      whatsapp: siteSettings.whatsapp,
      fax: siteSettings.fax,
      email: siteSettings.email,
      workingHoursAr: siteSettings.workingHoursAr,
      workingHoursEn: siteSettings.workingHoursEn,
      googleMapsUrl: siteSettings.googleMapsUrl,
      mapLat: siteSettings.mapLat,
      mapLng: siteSettings.mapLng,
      socialLinks: siteSettings.socialLinks,
      numeralStyle: siteSettings.numeralStyle,
      heroTitleAr: siteSettings.heroTitleAr,
      heroTitleEn: siteSettings.heroTitleEn,
      heroSubtitleAr: siteSettings.heroSubtitleAr,
      heroSubtitleEn: siteSettings.heroSubtitleEn,
      logoMediaId: siteSettings.logoMediaId,
      ogImageMediaId: siteSettings.ogImageMediaId,
      profilePdfMediaId: siteSettings.profilePdfMediaId,
      showRoyalTribute: siteSettings.showRoyalTribute,
      showNewsSection: siteSettings.showNewsSection,
      showFleetSection: siteSettings.showFleetSection,
      showGallerySection: siteSettings.showGallerySection,
      showProjectValues: siteSettings.showProjectValues,
      showAdminNavLink: siteSettings.showAdminNavLink,
    })
    .from(siteSettings)
    .where(eq(siteSettings.id, 1))
    .limit(1)
    .then((rows) => rows[0]);

  if (!row) {
    return FALLBACK_PUBLIC_SITE_SETTINGS;
  }

  const mediaMap = await fetchPublicMediaMap([
    row.logoMediaId,
    row.ogImageMediaId,
    row.profilePdfMediaId,
  ]);

  function sanitizeHttpsUrl(value: string | null | undefined): string | null {
    if (!value) return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:" || !parsed.hostname) return null;
      return parsed.toString();
    } catch {
      return null;
    }
  }

  function sanitizeSocialLinks(raw: SocialLinks | null | undefined): SocialLinks {
    if (!raw || typeof raw !== "object") return {};
    const result: SocialLinks = {};
    const instagram = sanitizeHttpsUrl(raw.instagram);
    const linkedin = sanitizeHttpsUrl(raw.linkedin);
    const x = sanitizeHttpsUrl(raw.x);
    if (instagram) result.instagram = instagram;
    if (linkedin) result.linkedin = linkedin;
    if (x) result.x = x;
    return result;
  }

  return {
    activeTheme: resolveThemeId(row.activeTheme),
    companyNameAr: row.companyNameAr,
    companyNameEn: row.companyNameEn,
    crNumber: row.crNumber,
    vatNumber: row.vatNumber,
    foundedYear: row.foundedYear,
    addressAr: row.addressAr,
    addressEn: row.addressEn,
    poBox: row.poBox,
    postalCode: row.postalCode,
    phone: row.phone,
    whatsapp: row.whatsapp,
    fax: row.fax,
    email: row.email,
    workingHoursAr: row.workingHoursAr,
    workingHoursEn: row.workingHoursEn,
    googleMapsUrl: sanitizeHttpsUrl(row.googleMapsUrl),
    mapLat: row.mapLat,
    mapLng: row.mapLng,
    socialLinks: sanitizeSocialLinks(row.socialLinks),
    numeralStyle: normalizeNumeralStyle(row.numeralStyle),
    heroTitleAr: row.heroTitleAr,
    heroTitleEn: row.heroTitleEn,
    heroSubtitleAr: row.heroSubtitleAr,
    heroSubtitleEn: row.heroSubtitleEn,
    logo: row.logoMediaId ? (mediaMap.get(row.logoMediaId) ?? null) : null,
    ogImage: row.ogImageMediaId ? (mediaMap.get(row.ogImageMediaId) ?? null) : null,
    profilePdf: row.profilePdfMediaId ? (mediaMap.get(row.profilePdfMediaId) ?? null) : null,
    showRoyalTribute: row.showRoyalTribute,
    showNewsSection: row.showNewsSection,
    showFleetSection: row.showFleetSection,
    showGallerySection: row.showGallerySection,
    showProjectValues: row.showProjectValues,
    showAdminNavLink: row.showAdminNavLink,
  };
}

export const getPublicSiteSettings = withPublicCache(
  ["public-site-settings"],
  [PUBLIC_CACHE_TAGS.siteSettings],
  queryPublicSiteSettings,
);

/**
 * Computes dynamic KPIs from published database records merged with optional `site_settings.kpi_overrides`.
 */
async function queryPublicKpis(): Promise<PublicKpisDTO> {
  const currentYear = new Date().getUTCFullYear();
  if (!process.env.DATABASE_URL) {
    return {
      yearsInBusiness: Math.max(1, currentYear - 2000),
      publishedProjects: 0,
      governoratesServed: 0,
      clientEntities: 0,
      fleetUnits: 0,
    };
  }

  const [settingsRow, projectStats, clientCountRow, fleetSumRow] = await Promise.all([
    db
      .select({
        foundedYear: siteSettings.foundedYear,
        kpiOverrides: siteSettings.kpiOverrides,
      })
      .from(siteSettings)
      .where(eq(siteSettings.id, 1))
      .limit(1)
      .then((rows) => rows[0]),
    db
      .select({
        publishedProjects: sql<number>`count(*)::int`,
        governoratesServed: sql<number>`count(distinct ${projects.governorateEn})::int`,
      })
      .from(projects)
      .where(eq(projects.publicationStatus, "published"))
      .then((rows) => rows[0]),
    db
      .select({
        count: sql<number>`count(*)::int`,
      })
      .from(clientEntities)
      .where(eq(clientEntities.publicationStatus, "published"))
      .then((rows) => rows[0]),
    db
      .select({
        units: sql<number>`coalesce(sum(${equipmentFleet.quantity}), 0)::int`,
      })
      .from(equipmentFleet)
      .where(eq(equipmentFleet.publicationStatus, "published"))
      .then((rows) => rows[0]),
  ]);

  const foundedYear = settingsRow?.foundedYear ?? 2000;
  const overrides: KpiOverrides = settingsRow?.kpiOverrides ?? {};

  const computed: PublicKpisDTO = {
    yearsInBusiness: Math.max(1, currentYear - foundedYear),
    publishedProjects: projectStats?.publishedProjects ?? 0,
    governoratesServed: projectStats?.governoratesServed ?? 0,
    clientEntities: clientCountRow?.count ?? 0,
    fleetUnits: fleetSumRow?.units ?? 0,
  };

  return {
    yearsInBusiness:
      typeof overrides.yearsInBusiness === "number"
        ? overrides.yearsInBusiness
        : computed.yearsInBusiness,
    publishedProjects:
      typeof overrides.publishedProjects === "number"
        ? overrides.publishedProjects
        : computed.publishedProjects,
    governoratesServed:
      typeof overrides.governoratesServed === "number"
        ? overrides.governoratesServed
        : computed.governoratesServed,
    clientEntities:
      typeof overrides.clientEntities === "number"
        ? overrides.clientEntities
        : computed.clientEntities,
    fleetUnits:
      typeof overrides.fleetUnits === "number" ? overrides.fleetUnits : computed.fleetUnits,
  };
}

export const getPublicKpis = withPublicCache(
  ["public-kpis"],
  [
    PUBLIC_CACHE_TAGS.kpis,
    PUBLIC_CACHE_TAGS.siteSettings,
    PUBLIC_CACHE_TAGS.projects,
    PUBLIC_CACHE_TAGS.clients,
    PUBLIC_CACHE_TAGS.fleet,
  ],
  queryPublicKpis,
);

async function queryPublicContentBlocks(groupName?: string): Promise<PublicContentBlockDTO[]> {
  if (!process.env.DATABASE_URL) return [];

  const condition = groupName
    ? and(eq(contentBlocks.publicationStatus, "published"), eq(contentBlocks.groupName, groupName))
    : eq(contentBlocks.publicationStatus, "published");

  const rows = await db
    .select({
      id: contentBlocks.id,
      sectionKey: contentBlocks.sectionKey,
      groupName: contentBlocks.groupName,
      titleAr: contentBlocks.titleAr,
      titleEn: contentBlocks.titleEn,
      bodyAr: contentBlocks.bodyAr,
      bodyEn: contentBlocks.bodyEn,
      mediaId: contentBlocks.mediaId,
      sortOrder: contentBlocks.sortOrder,
    })
    .from(contentBlocks)
    .where(condition)
    .orderBy(asc(contentBlocks.sortOrder), asc(contentBlocks.sectionKey));

  const mediaMap = await fetchPublicMediaMap(rows.map((r) => r.mediaId));

  return rows.map((row) => ({
    id: row.id,
    sectionKey: row.sectionKey,
    groupName: row.groupName,
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    bodyAr: row.bodyAr,
    bodyEn: row.bodyEn,
    sortOrder: row.sortOrder,
    media: row.mediaId ? (mediaMap.get(row.mediaId) ?? null) : null,
  }));
}

export const getPublicContentBlocks = withPublicCache(
  ["public-content-blocks"],
  [PUBLIC_CACHE_TAGS.contentBlocks],
  queryPublicContentBlocks,
);

async function queryPublicContentBlockByKey(
  sectionKey: string,
): Promise<PublicContentBlockDTO | null> {
  if (!process.env.DATABASE_URL) return null;

  const row = await db
    .select({
      id: contentBlocks.id,
      sectionKey: contentBlocks.sectionKey,
      groupName: contentBlocks.groupName,
      titleAr: contentBlocks.titleAr,
      titleEn: contentBlocks.titleEn,
      bodyAr: contentBlocks.bodyAr,
      bodyEn: contentBlocks.bodyEn,
      mediaId: contentBlocks.mediaId,
      sortOrder: contentBlocks.sortOrder,
    })
    .from(contentBlocks)
    .where(
      and(
        eq(contentBlocks.sectionKey, sectionKey),
        eq(contentBlocks.publicationStatus, "published"),
      ),
    )
    .limit(1)
    .then((rows) => rows[0]);

  if (!row) return null;

  const mediaMap = await fetchPublicMediaMap([row.mediaId]);

  return {
    id: row.id,
    sectionKey: row.sectionKey,
    groupName: row.groupName,
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    bodyAr: row.bodyAr,
    bodyEn: row.bodyEn,
    sortOrder: row.sortOrder,
    media: row.mediaId ? (mediaMap.get(row.mediaId) ?? null) : null,
  };
}

export const getPublicContentBlockByKey = withPublicCache(
  ["public-content-block-by-key"],
  [PUBLIC_CACHE_TAGS.contentBlocks],
  queryPublicContentBlockByKey,
);

async function queryPublicTimelineMilestones(): Promise<PublicTimelineMilestoneDTO[]> {
  if (!process.env.DATABASE_URL) return [];

  return db
    .select({
      id: timelineMilestones.id,
      year: timelineMilestones.year,
      titleAr: timelineMilestones.titleAr,
      titleEn: timelineMilestones.titleEn,
      descriptionAr: timelineMilestones.descriptionAr,
      descriptionEn: timelineMilestones.descriptionEn,
      sortOrder: timelineMilestones.sortOrder,
    })
    .from(timelineMilestones)
    .where(eq(timelineMilestones.publicationStatus, "published"))
    .orderBy(asc(timelineMilestones.sortOrder), asc(timelineMilestones.year));
}

export const getPublicTimelineMilestones = withPublicCache(
  ["public-timeline-milestones"],
  [PUBLIC_CACHE_TAGS.timeline],
  queryPublicTimelineMilestones,
);

async function queryPublicOrgNodes(): Promise<PublicOrgNodeDTO[]> {
  if (!process.env.DATABASE_URL) return [];

  const rows = await db
    .select({
      id: orgNodes.id,
      parentId: orgNodes.parentId,
      titleAr: orgNodes.titleAr,
      titleEn: orgNodes.titleEn,
      departmentAr: orgNodes.departmentAr,
      departmentEn: orgNodes.departmentEn,
      sortOrder: orgNodes.sortOrder,
    })
    .from(orgNodes)
    .where(eq(orgNodes.publicationStatus, "published"))
    .orderBy(asc(orgNodes.sortOrder));

  const publishedIds = new Set(rows.map((row) => row.id));
  return rows.map((row) => ({
    ...row,
    parentId:
      row.parentId && row.parentId !== row.id && publishedIds.has(row.parentId)
        ? row.parentId
        : null,
  }));
}

export const getPublicOrgNodes = withPublicCache(
  ["public-org-nodes"],
  [PUBLIC_CACHE_TAGS.orgNodes],
  queryPublicOrgNodes,
);

async function queryPublicServices(): Promise<PublicServiceDTO[]> {
  if (!process.env.DATABASE_URL) return [];

  const rows = await db
    .select({
      id: services.id,
      slug: services.slug,
      pillarCode: services.pillarCode,
      titleAr: services.titleAr,
      titleEn: services.titleEn,
      summaryAr: services.summaryAr,
      summaryEn: services.summaryEn,
      descriptionAr: services.descriptionAr,
      descriptionEn: services.descriptionEn,
      capabilitiesAr: services.capabilitiesAr,
      capabilitiesEn: services.capabilitiesEn,
      iconKey: services.iconKey,
      coverMediaId: services.coverMediaId,
      sortOrder: services.sortOrder,
      isFeatured: services.isFeatured,
    })
    .from(services)
    .where(eq(services.publicationStatus, "published"))
    .orderBy(asc(services.sortOrder), asc(services.titleEn));

  const mediaMap = await fetchPublicMediaMap(rows.map((r) => r.coverMediaId));

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    pillarCode: row.pillarCode,
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    summaryAr: row.summaryAr,
    summaryEn: row.summaryEn,
    descriptionAr: row.descriptionAr,
    descriptionEn: row.descriptionEn,
    capabilitiesAr: row.capabilitiesAr ?? [],
    capabilitiesEn: row.capabilitiesEn ?? [],
    iconKey: row.iconKey,
    sortOrder: row.sortOrder,
    isFeatured: row.isFeatured,
    coverMedia: row.coverMediaId ? (mediaMap.get(row.coverMediaId) ?? null) : null,
  }));
}

export const getPublicServices = withPublicCache(
  ["public-services"],
  [PUBLIC_CACHE_TAGS.services],
  queryPublicServices,
);

async function queryPublicServiceBySlug(slug: string): Promise<PublicServiceDTO | null> {
  if (!process.env.DATABASE_URL) return null;

  const row = await db
    .select({
      id: services.id,
      slug: services.slug,
      pillarCode: services.pillarCode,
      titleAr: services.titleAr,
      titleEn: services.titleEn,
      summaryAr: services.summaryAr,
      summaryEn: services.summaryEn,
      descriptionAr: services.descriptionAr,
      descriptionEn: services.descriptionEn,
      capabilitiesAr: services.capabilitiesAr,
      capabilitiesEn: services.capabilitiesEn,
      iconKey: services.iconKey,
      coverMediaId: services.coverMediaId,
      sortOrder: services.sortOrder,
      isFeatured: services.isFeatured,
    })
    .from(services)
    .where(and(eq(services.slug, slug), eq(services.publicationStatus, "published")))
    .limit(1)
    .then((rows) => rows[0]);

  if (!row) return null;

  const mediaMap = await fetchPublicMediaMap([row.coverMediaId]);

  return {
    id: row.id,
    slug: row.slug,
    pillarCode: row.pillarCode,
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    summaryAr: row.summaryAr,
    summaryEn: row.summaryEn,
    descriptionAr: row.descriptionAr,
    descriptionEn: row.descriptionEn,
    capabilitiesAr: row.capabilitiesAr ?? [],
    capabilitiesEn: row.capabilitiesEn ?? [],
    iconKey: row.iconKey,
    sortOrder: row.sortOrder,
    isFeatured: row.isFeatured,
    coverMedia: row.coverMediaId ? (mediaMap.get(row.coverMediaId) ?? null) : null,
  };
}

const getCachedPublicServiceBySlug = withPublicCache(
  ["public-service-by-slug"],
  [PUBLIC_CACHE_TAGS.services],
  queryPublicServiceBySlug,
);

export async function getPublicServiceBySlug(slug: string): Promise<PublicServiceDTO | null> {
  const known = await isPublishedSlug(slug, services, getPublicServices);
  return known ? getCachedPublicServiceBySlug(slug) : null;
}

async function queryPublicClientEntities(): Promise<PublicClientEntityDTO[]> {
  if (!process.env.DATABASE_URL) return [];

  const rows = await db
    .select({
      id: clientEntities.id,
      slug: clientEntities.slug,
      nameAr: clientEntities.nameAr,
      nameEn: clientEntities.nameEn,
      sector: clientEntities.sector,
      governorateAr: clientEntities.governorateAr,
      governorateEn: clientEntities.governorateEn,
      logoMediaId: clientEntities.logoMediaId,
      sortOrder: clientEntities.sortOrder,
    })
    .from(clientEntities)
    .where(eq(clientEntities.publicationStatus, "published"))
    .orderBy(asc(clientEntities.sortOrder), asc(clientEntities.nameEn));

  const mediaMap = await fetchPublicMediaMap(rows.map((r) => r.logoMediaId));

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    nameAr: row.nameAr,
    nameEn: row.nameEn,
    sector: row.sector as PublicClientEntityDTO["sector"],
    governorateAr: row.governorateAr,
    governorateEn: row.governorateEn,
    sortOrder: row.sortOrder,
    logoMedia: row.logoMediaId ? (mediaMap.get(row.logoMediaId) ?? null) : null,
  }));
}

export const getPublicClientEntities = withPublicCache(
  ["public-client-entities"],
  [PUBLIC_CACHE_TAGS.clients],
  queryPublicClientEntities,
);

async function fetchSiteShowProjectValues(): Promise<boolean> {
  const row = await db
    .select({ showProjectValues: siteSettings.showProjectValues })
    .from(siteSettings)
    .where(eq(siteSettings.id, 1))
    .limit(1)
    .then((rows) => rows[0]);

  return row?.showProjectValues ?? false;
}

async function queryAllPublishedProjects(): Promise<PublicProjectDTO[]> {
  if (!process.env.DATABASE_URL) return [];

  const [siteAllowsValues, rows, coverRows] = await Promise.all([
    fetchSiteShowProjectValues(),
    db
      .select({
        id: projects.id,
        slug: projects.slug,
        referenceCode: projects.referenceCode,
        titleAr: projects.titleAr,
        titleEn: projects.titleEn,
        summaryAr: projects.summaryAr,
        summaryEn: projects.summaryEn,
        descriptionAr: projects.descriptionAr,
        descriptionEn: projects.descriptionEn,
        serviceId: projects.serviceId,
        serviceSlug: services.slug,
        serviceTitleAr: services.titleAr,
        serviceTitleEn: services.titleEn,
        clientEntityId: projects.clientEntityId,
        clientSlug: clientEntities.slug,
        clientNameAr: clientEntities.nameAr,
        clientNameEn: clientEntities.nameEn,
        governorateAr: projects.governorateAr,
        governorateEn: projects.governorateEn,
        wilayatAr: projects.wilayatAr,
        wilayatEn: projects.wilayatEn,
        status: projects.status,
        progressPct: projects.progressPct,
        contractValueOmr: projects.contractValueOmr,
        showValuePublicly: projects.showValuePublicly,
        startDate: projects.startDate,
        completionDate: projects.completionDate,
        year: projects.year,
        isFeatured: projects.isFeatured,
        sortOrder: projects.sortOrder,
      })
      .from(projects)
      .leftJoin(
        services,
        and(eq(projects.serviceId, services.id), eq(services.publicationStatus, "published")),
      )
      .leftJoin(
        clientEntities,
        and(
          eq(projects.clientEntityId, clientEntities.id),
          eq(clientEntities.publicationStatus, "published"),
        ),
      )
      .where(eq(projects.publicationStatus, "published"))
      .orderBy(desc(projects.isFeatured), asc(projects.sortOrder), desc(projects.year)),
    db
      .select({
        projectId: projectMedia.projectId,
        mediaId: mediaAssets.id,
        publicUrl: mediaAssets.publicUrl,
        mimeType: mediaAssets.mimeType,
        width: mediaAssets.width,
        height: mediaAssets.height,
        altAr: mediaAssets.altAr,
        altEn: mediaAssets.altEn,
      })
      .from(projectMedia)
      .innerJoin(
        mediaAssets,
        and(
          eq(projectMedia.mediaId, mediaAssets.id),
          eq(mediaAssets.bucketVisibility, "public"),
          isNotNull(mediaAssets.publicUrl),
        ),
      )
      .where(eq(projectMedia.isCover, true)),
  ]);

  const coverMap = new Map<string, PublicMediaDTO>();
  for (const cover of coverRows) {
    if (!cover.publicUrl) continue;
    coverMap.set(cover.projectId, {
      id: cover.mediaId,
      publicUrl: cover.publicUrl,
      mimeType: cover.mimeType,
      width: cover.width,
      height: cover.height,
      altAr: cover.altAr,
      altEn: cover.altEn,
    });
  }

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    referenceCode: row.referenceCode,
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    summaryAr: row.summaryAr,
    summaryEn: row.summaryEn,
    descriptionAr: row.descriptionAr,
    descriptionEn: row.descriptionEn,
    serviceId: row.serviceId,
    serviceSlug: row.serviceSlug,
    serviceTitleAr: row.serviceTitleAr,
    serviceTitleEn: row.serviceTitleEn,
    clientEntityId: row.clientEntityId,
    clientSlug: row.clientSlug,
    clientNameAr: row.clientNameAr,
    clientNameEn: row.clientNameEn,
    governorateAr: row.governorateAr,
    governorateEn: row.governorateEn,
    wilayatAr: row.wilayatAr,
    wilayatEn: row.wilayatEn,
    status: row.status as PublicProjectStatus,
    progressPct: row.progressPct,
    contractValueOmr: resolvePublicContractValue(
      siteAllowsValues,
      row.showValuePublicly,
      row.contractValueOmr,
    ),
    startDate: row.startDate,
    completionDate: row.completionDate,
    year: row.year,
    isFeatured: row.isFeatured,
    sortOrder: row.sortOrder,
    coverMedia: coverMap.get(row.id) ?? null,
  }));
}

const getAllPublishedProjectsCached = withPublicCache(
  ["public-projects"],
  [
    PUBLIC_CACHE_TAGS.projects,
    PUBLIC_CACHE_TAGS.siteSettings,
    PUBLIC_CACHE_TAGS.services,
    PUBLIC_CACHE_TAGS.clients,
  ],
  queryAllPublishedProjects,
);

export async function getPublicProjects(
  filters: PublicProjectFilters = {},
): Promise<PublicProjectDTO[]> {
  const all = await getAllPublishedProjectsCached();
  const normalizedQuery = filters.search ? normalizeArabic(filters.search) : "";

  return all.filter((project) => {
    if (filters.featuredOnly && !project.isFeatured) return false;
    if (filters.serviceSlug && project.serviceSlug !== filters.serviceSlug) return false;
    if (filters.clientSlug && project.clientSlug !== filters.clientSlug) return false;
    if (filters.year && project.year !== filters.year) return false;
    if (filters.status && project.status !== filters.status) return false;
    if (filters.governorate) {
      const targetGov = normalizeArabic(filters.governorate);
      if (
        normalizeArabic(project.governorateEn) !== targetGov &&
        normalizeArabic(project.governorateAr) !== targetGov
      ) {
        return false;
      }
    }
    if (normalizedQuery) {
      const haystack = normalizeArabic(
        [
          project.titleAr,
          project.titleEn,
          project.summaryAr,
          project.summaryEn,
          project.referenceCode ?? "",
          project.clientNameAr ?? "",
          project.clientNameEn ?? "",
          project.governorateAr,
          project.governorateEn,
          project.wilayatAr ?? "",
          project.wilayatEn ?? "",
        ].join(" "),
      );
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

export async function getPublicFeaturedProjects(limit = 6): Promise<PublicProjectDTO[]> {
  const featured = await getPublicProjects({ featuredOnly: true });
  return featured.slice(0, limit);
}

async function queryPublicProjectBySlug(slug: string): Promise<PublicProjectDetailDTO | null> {
  if (!process.env.DATABASE_URL) return null;

  const [siteAllowsValues, row] = await Promise.all([
    fetchSiteShowProjectValues(),
    db
      .select({
        id: projects.id,
        slug: projects.slug,
        referenceCode: projects.referenceCode,
        titleAr: projects.titleAr,
        titleEn: projects.titleEn,
        summaryAr: projects.summaryAr,
        summaryEn: projects.summaryEn,
        descriptionAr: projects.descriptionAr,
        descriptionEn: projects.descriptionEn,
        serviceId: projects.serviceId,
        serviceSlug: services.slug,
        serviceTitleAr: services.titleAr,
        serviceTitleEn: services.titleEn,
        clientEntityId: projects.clientEntityId,
        clientSlug: clientEntities.slug,
        clientNameAr: clientEntities.nameAr,
        clientNameEn: clientEntities.nameEn,
        governorateAr: projects.governorateAr,
        governorateEn: projects.governorateEn,
        wilayatAr: projects.wilayatAr,
        wilayatEn: projects.wilayatEn,
        status: projects.status,
        progressPct: projects.progressPct,
        contractValueOmr: projects.contractValueOmr,
        showValuePublicly: projects.showValuePublicly,
        startDate: projects.startDate,
        completionDate: projects.completionDate,
        year: projects.year,
        isFeatured: projects.isFeatured,
        sortOrder: projects.sortOrder,
      })
      .from(projects)
      .leftJoin(
        services,
        and(eq(projects.serviceId, services.id), eq(services.publicationStatus, "published")),
      )
      .leftJoin(
        clientEntities,
        and(
          eq(projects.clientEntityId, clientEntities.id),
          eq(clientEntities.publicationStatus, "published"),
        ),
      )
      .where(and(eq(projects.slug, slug), eq(projects.publicationStatus, "published")))
      .limit(1)
      .then((rows) => rows[0]),
  ]);

  if (!row) return null;

  const galleryRows = await db
    .select({
      id: projectMedia.id,
      captionAr: projectMedia.captionAr,
      captionEn: projectMedia.captionEn,
      isCover: projectMedia.isCover,
      sortOrder: projectMedia.sortOrder,
      mediaId: mediaAssets.id,
      publicUrl: mediaAssets.publicUrl,
      mimeType: mediaAssets.mimeType,
      width: mediaAssets.width,
      height: mediaAssets.height,
      altAr: mediaAssets.altAr,
      altEn: mediaAssets.altEn,
    })
    .from(projectMedia)
    .innerJoin(
      mediaAssets,
      and(
        eq(projectMedia.mediaId, mediaAssets.id),
        eq(mediaAssets.bucketVisibility, "public"),
        isNotNull(mediaAssets.publicUrl),
      ),
    )
    .where(eq(projectMedia.projectId, row.id))
    .orderBy(desc(projectMedia.isCover), asc(projectMedia.sortOrder));

  const gallery: PublicProjectMediaItemDTO[] = galleryRows
    .filter((item): item is typeof item & { publicUrl: string } => Boolean(item.publicUrl))
    .map((item) => ({
      id: item.id,
      captionAr: item.captionAr,
      captionEn: item.captionEn,
      isCover: item.isCover,
      sortOrder: item.sortOrder,
      media: {
        id: item.mediaId,
        publicUrl: item.publicUrl,
        mimeType: item.mimeType,
        width: item.width,
        height: item.height,
        altAr: item.altAr,
        altEn: item.altEn,
      },
    }));

  const cover = gallery.find((item) => item.isCover)?.media ?? gallery[0]?.media ?? null;

  return {
    id: row.id,
    slug: row.slug,
    referenceCode: row.referenceCode,
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    summaryAr: row.summaryAr,
    summaryEn: row.summaryEn,
    descriptionAr: row.descriptionAr,
    descriptionEn: row.descriptionEn,
    serviceId: row.serviceId,
    serviceSlug: row.serviceSlug,
    serviceTitleAr: row.serviceTitleAr,
    serviceTitleEn: row.serviceTitleEn,
    clientEntityId: row.clientEntityId,
    clientSlug: row.clientSlug,
    clientNameAr: row.clientNameAr,
    clientNameEn: row.clientNameEn,
    governorateAr: row.governorateAr,
    governorateEn: row.governorateEn,
    wilayatAr: row.wilayatAr,
    wilayatEn: row.wilayatEn,
    status: row.status as PublicProjectStatus,
    progressPct: row.progressPct,
    contractValueOmr: resolvePublicContractValue(
      siteAllowsValues,
      row.showValuePublicly,
      row.contractValueOmr,
    ),
    startDate: row.startDate,
    completionDate: row.completionDate,
    year: row.year,
    isFeatured: row.isFeatured,
    sortOrder: row.sortOrder,
    coverMedia: cover,
    gallery,
  };
}

const getCachedPublicProjectBySlug = withPublicCache(
  ["public-project-by-slug"],
  [PUBLIC_CACHE_TAGS.projects, PUBLIC_CACHE_TAGS.siteSettings],
  queryPublicProjectBySlug,
);

export async function getPublicProjectBySlug(slug: string): Promise<PublicProjectDetailDTO | null> {
  const known = await isPublishedSlug(slug, projects, getAllPublishedProjectsCached);
  return known ? getCachedPublicProjectBySlug(slug) : null;
}

async function queryPublicAwards(): Promise<PublicAwardDTO[]> {
  if (!process.env.DATABASE_URL) return [];

  const rows = await db
    .select({
      id: awards.id,
      slug: awards.slug,
      category: awards.category,
      titleAr: awards.titleAr,
      titleEn: awards.titleEn,
      issuerAr: awards.issuerAr,
      issuerEn: awards.issuerEn,
      summaryAr: awards.summaryAr,
      summaryEn: awards.summaryEn,
      awardYear: awards.awardYear,
      mediaId: awards.mediaId,
      sortOrder: awards.sortOrder,
    })
    .from(awards)
    .where(eq(awards.publicationStatus, "published"))
    .orderBy(asc(awards.sortOrder), desc(awards.awardYear));

  const mediaMap = await fetchPublicMediaMap(rows.map((r) => r.mediaId));

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    category: row.category as PublicAwardDTO["category"],
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    issuerAr: row.issuerAr,
    issuerEn: row.issuerEn,
    summaryAr: row.summaryAr,
    summaryEn: row.summaryEn,
    awardYear: row.awardYear,
    sortOrder: row.sortOrder,
    media: row.mediaId ? (mediaMap.get(row.mediaId) ?? null) : null,
  }));
}

export const getPublicAwards = withPublicCache(
  ["public-awards"],
  [PUBLIC_CACHE_TAGS.awards],
  queryPublicAwards,
);

async function queryPublicGalleryItems(
  category?: PublicGalleryItemDTO["category"],
): Promise<PublicGalleryItemDTO[]> {
  if (!process.env.DATABASE_URL) return [];

  const visibilityCondition = and(
    eq(galleryItems.publicationStatus, "published"),
    or(isNull(galleryItems.projectId), eq(projects.publicationStatus, "published")),
  );
  const condition = category
    ? and(visibilityCondition, eq(galleryItems.category, category))
    : visibilityCondition;

  const rows = await db
    .select({
      id: galleryItems.id,
      projectId: galleryItems.projectId,
      category: galleryItems.category,
      titleAr: galleryItems.titleAr,
      titleEn: galleryItems.titleEn,
      captionAr: galleryItems.captionAr,
      captionEn: galleryItems.captionEn,
      sortOrder: galleryItems.sortOrder,
      mediaId: mediaAssets.id,
      publicUrl: mediaAssets.publicUrl,
      mimeType: mediaAssets.mimeType,
      width: mediaAssets.width,
      height: mediaAssets.height,
      altAr: mediaAssets.altAr,
      altEn: mediaAssets.altEn,
    })
    .from(galleryItems)
    .innerJoin(
      mediaAssets,
      and(
        eq(galleryItems.mediaId, mediaAssets.id),
        eq(mediaAssets.bucketVisibility, "public"),
        isNotNull(mediaAssets.publicUrl),
      ),
    )
    .leftJoin(projects, eq(galleryItems.projectId, projects.id))
    .where(condition)
    .orderBy(asc(galleryItems.sortOrder));

  return rows
    .filter((row): row is typeof row & { publicUrl: string } => Boolean(row.publicUrl))
    .map((row) => ({
      id: row.id,
      projectId: row.projectId,
      category: row.category as PublicGalleryItemDTO["category"],
      titleAr: row.titleAr,
      titleEn: row.titleEn,
      captionAr: row.captionAr,
      captionEn: row.captionEn,
      sortOrder: row.sortOrder,
      media: {
        id: row.mediaId,
        publicUrl: row.publicUrl,
        mimeType: row.mimeType,
        width: row.width,
        height: row.height,
        altAr: row.altAr,
        altEn: row.altEn,
      },
    }));
}

export const getPublicGalleryItems = withPublicCache(
  ["public-gallery"],
  [PUBLIC_CACHE_TAGS.gallery, PUBLIC_CACHE_TAGS.projects],
  queryPublicGalleryItems,
);

async function queryPublicEquipmentFleet(): Promise<PublicEquipmentFleetDTO[]> {
  if (!process.env.DATABASE_URL) return [];

  const rows = await db
    .select({
      id: equipmentFleet.id,
      nameAr: equipmentFleet.nameAr,
      nameEn: equipmentFleet.nameEn,
      categoryAr: equipmentFleet.categoryAr,
      categoryEn: equipmentFleet.categoryEn,
      capacitySpecAr: equipmentFleet.capacitySpecAr,
      capacitySpecEn: equipmentFleet.capacitySpecEn,
      modelYear: equipmentFleet.modelYear,
      ownership: equipmentFleet.ownership,
      quantity: equipmentFleet.quantity,
      sortOrder: equipmentFleet.sortOrder,
    })
    .from(equipmentFleet)
    .where(eq(equipmentFleet.publicationStatus, "published"))
    .orderBy(asc(equipmentFleet.sortOrder), asc(equipmentFleet.nameEn));

  return rows.map((row) => ({
    ...row,
    ownership: row.ownership as PublicEquipmentFleetDTO["ownership"],
  }));
}

export const getPublicEquipmentFleet = withPublicCache(
  ["public-fleet"],
  [PUBLIC_CACHE_TAGS.fleet],
  queryPublicEquipmentFleet,
);

export function isNewsPostLive(
  post: Pick<PublicNewsPostDTO, "publishedAt">,
  now: Date = new Date(),
): boolean {
  if (!post.publishedAt) return true;
  const ts = Date.parse(post.publishedAt);
  if (Number.isNaN(ts)) return false;
  return ts <= now.getTime();
}

async function queryAllPublishedNewsPosts(): Promise<PublicNewsPostDTO[]> {
  if (!process.env.DATABASE_URL) return [];

  const rows = await db
    .select({
      id: newsPosts.id,
      slug: newsPosts.slug,
      titleAr: newsPosts.titleAr,
      titleEn: newsPosts.titleEn,
      excerptAr: newsPosts.excerptAr,
      excerptEn: newsPosts.excerptEn,
      bodyAr: newsPosts.bodyAr,
      bodyEn: newsPosts.bodyEn,
      coverMediaId: newsPosts.coverMediaId,
      publishedAt: newsPosts.publishedAt,
    })
    .from(newsPosts)
    .where(eq(newsPosts.publicationStatus, "published"))
    .orderBy(desc(newsPosts.publishedAt), desc(newsPosts.createdAt));

  const mediaMap = await fetchPublicMediaMap(rows.map((r) => r.coverMediaId));

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    excerptAr: row.excerptAr,
    excerptEn: row.excerptEn,
    bodyAr: row.bodyAr,
    bodyEn: row.bodyEn,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    coverMedia: row.coverMediaId ? (mediaMap.get(row.coverMediaId) ?? null) : null,
  }));
}

const getCachedPublicNewsPosts = withPublicCache(
  ["public-news"],
  [PUBLIC_CACHE_TAGS.news],
  queryAllPublishedNewsPosts,
);

/**
 * Returns published news posts whose `publishedAt` is at or before `now`.
 * Time-gating runs AFTER the Next.js cache layer so future-scheduled posts
 * never leak early and become visible on time without waiting for cache expiry.
 */
export async function getPublicNewsPosts(
  limit?: number,
  now: Date = new Date(),
): Promise<PublicNewsPostDTO[]> {
  const allPublished = await getCachedPublicNewsPosts();
  const live = allPublished.filter((post) => isNewsPostLive(post, now));
  return typeof limit === "number" ? live.slice(0, limit) : live;
}

async function queryPublicNewsPostBySlug(slug: string): Promise<PublicNewsPostDTO | null> {
  if (!process.env.DATABASE_URL) return null;

  const row = await db
    .select({
      id: newsPosts.id,
      slug: newsPosts.slug,
      titleAr: newsPosts.titleAr,
      titleEn: newsPosts.titleEn,
      excerptAr: newsPosts.excerptAr,
      excerptEn: newsPosts.excerptEn,
      bodyAr: newsPosts.bodyAr,
      bodyEn: newsPosts.bodyEn,
      coverMediaId: newsPosts.coverMediaId,
      publishedAt: newsPosts.publishedAt,
    })
    .from(newsPosts)
    .where(and(eq(newsPosts.slug, slug), eq(newsPosts.publicationStatus, "published")))
    .limit(1)
    .then((rows) => rows[0]);

  if (!row) return null;

  const mediaMap = await fetchPublicMediaMap([row.coverMediaId]);

  return {
    id: row.id,
    slug: row.slug,
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    excerptAr: row.excerptAr,
    excerptEn: row.excerptEn,
    bodyAr: row.bodyAr,
    bodyEn: row.bodyEn,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    coverMedia: row.coverMediaId ? (mediaMap.get(row.coverMediaId) ?? null) : null,
  };
}

const getCachedPublicNewsPostBySlug = withPublicCache(
  ["public-news-by-slug"],
  [PUBLIC_CACHE_TAGS.news],
  queryPublicNewsPostBySlug,
);

export async function getPublicNewsPostBySlug(
  slug: string,
  now: Date = new Date(),
): Promise<PublicNewsPostDTO | null> {
  if (!(await isPublishedSlug(slug, newsPosts, getCachedPublicNewsPosts))) return null;
  const post = await getCachedPublicNewsPostBySlug(slug);
  if (!post || !isNewsPostLive(post, now)) return null;
  return post;
}

export async function getPublicPublishedSlugs(): Promise<{
  services: string[];
  projects: string[];
  news: string[];
}> {
  if (!process.env.DATABASE_URL) {
    return { services: [], projects: [], news: [] };
  }

  const now = new Date();
  const [serviceRows, projectRows, newsRows] = await Promise.all([
    db
      .select({ slug: services.slug })
      .from(services)
      .where(eq(services.publicationStatus, "published")),
    db
      .select({ slug: projects.slug })
      .from(projects)
      .where(eq(projects.publicationStatus, "published")),
    db
      .select({ slug: newsPosts.slug })
      .from(newsPosts)
      .where(
        and(
          eq(newsPosts.publicationStatus, "published"),
          or(isNull(newsPosts.publishedAt), lte(newsPosts.publishedAt, now)),
        ),
      ),
  ]);

  return {
    services: serviceRows.map((r) => r.slug),
    projects: projectRows.map((r) => r.slug),
    news: newsRows.map((r) => r.slug),
  };
}
