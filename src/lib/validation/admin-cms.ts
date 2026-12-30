import { z } from "zod";

// Disable Zod v4 JIT Function("") probe so strict production CSP without 'unsafe-eval' never fires a violation.
z.config({ jitless: true });

export const publicationStatusSchema = z.enum(["draft", "published", "private"]);
export type PublicationStatus = z.infer<typeof publicationStatusSchema>;

export const slugSchema = z
  .string()
  .trim()
  .min(2, "Slug must be at least 2 characters.")
  .max(120, "Slug must be at most 120 characters.")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be ASCII kebab-case (a-z, 0-9, hyphens).");

const optionalUuidSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || z.string().uuid().safeParse(v).success, {
    message: "Must be a valid UUID.",
  });

function isRealIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  // `2026-02-31` parses as 3 March, so compare back
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

const optionalDateSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || isRealIsoDate(v), {
    message: "Date must be a real date formatted as YYYY-MM-DD.",
  });

const optionalOmrSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || /^\d{1,9}(?:\.\d{1,3})?$/.test(v), {
    message: "OMR value must be a valid non-negative number with up to 3 decimal places.",
  });

function requirePublishedField(ctx: z.RefinementCtx, value: string, path: string[], label: string) {
  if (value.trim().length === 0) {
    ctx.addIssue({
      code: "custom",
      path,
      message: `${label} is required before publishing.`,
    });
  }
}

// =====================================================================
// 1. Services
// =====================================================================
export const serviceInputSchema = z
  .object({
    slug: slugSchema,
    pillarCode: z.string().trim().min(1).max(60),
    titleAr: z.string().trim().max(200).default(""),
    titleEn: z.string().trim().max(200).default(""),
    summaryAr: z.string().trim().max(600).default(""),
    summaryEn: z.string().trim().max(600).default(""),
    descriptionAr: z.string().trim().max(5000).default(""),
    descriptionEn: z.string().trim().max(5000).default(""),
    capabilitiesAr: z.array(z.string().trim().min(1)).max(20).default([]),
    capabilitiesEn: z.array(z.string().trim().min(1)).max(20).default([]),
    iconKey: z
      .string()
      .trim()
      .max(60)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    coverMediaId: optionalUuidSchema,
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
    isFeatured: z.boolean().default(true),
    publicationStatus: publicationStatusSchema.default("draft"),
    isPlaceholder: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.publicationStatus === "published") {
      requirePublishedField(ctx, data.titleAr, ["titleAr"], "Arabic title");
      requirePublishedField(ctx, data.titleEn, ["titleEn"], "English title");
      requirePublishedField(ctx, data.summaryAr, ["summaryAr"], "Arabic summary");
      requirePublishedField(ctx, data.summaryEn, ["summaryEn"], "English summary");
    }
  });

export type ServiceInput = z.infer<typeof serviceInputSchema>;

// =====================================================================
// 2. Projects (+ Project Media Gallery)
// =====================================================================
export const projectMediaItemSchema = z.object({
  mediaId: z.string().uuid(),
  captionAr: z.string().trim().max(300).default(""),
  captionEn: z.string().trim().max(300).default(""),
  isCover: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export const projectInputSchema = z
  .object({
    slug: slugSchema,
    referenceCode: z
      .string()
      .trim()
      .max(100)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    titleAr: z.string().trim().max(300).default(""),
    titleEn: z.string().trim().max(300).default(""),
    summaryAr: z.string().trim().max(1000).default(""),
    summaryEn: z.string().trim().max(1000).default(""),
    descriptionAr: z.string().trim().max(8000).default(""),
    descriptionEn: z.string().trim().max(8000).default(""),
    serviceId: optionalUuidSchema,
    clientEntityId: optionalUuidSchema,
    governorateAr: z.string().trim().max(120).default(""),
    governorateEn: z.string().trim().max(120).default(""),
    wilayatAr: z
      .string()
      .trim()
      .max(120)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    wilayatEn: z
      .string()
      .trim()
      .max(120)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    status: z.enum(["preparation", "ongoing", "paused", "completed"]).default("completed"),
    progressPct: z
      .union([
        z.literal("").transform(() => null),
        z.null(),
        z.coerce.number().int().min(0).max(100),
      ])
      .optional()
      .transform((v) => (v === undefined ? null : v)),
    contractValueOmr: optionalOmrSchema,
    showValuePublicly: z.boolean().default(false),
    startDate: optionalDateSchema,
    completionDate: optionalDateSchema,
    year: z.coerce
      .number()
      .int()
      .min(1990)
      .max(2100)
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    isFeatured: z.boolean().default(false),
    publicationStatus: publicationStatusSchema.default("draft"),
    isPlaceholder: z.boolean().default(false),
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
    mediaItems: z.array(projectMediaItemSchema).max(30).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.publicationStatus === "published") {
      requirePublishedField(ctx, data.titleAr, ["titleAr"], "Arabic title");
      requirePublishedField(ctx, data.titleEn, ["titleEn"], "English title");
      requirePublishedField(ctx, data.governorateAr, ["governorateAr"], "Arabic governorate");
      requirePublishedField(ctx, data.governorateEn, ["governorateEn"], "English governorate");
    }
    if (data.mediaItems) {
      const coverCount = data.mediaItems.filter((m) => m.isCover).length;
      if (coverCount > 1) {
        ctx.addIssue({
          code: "custom",
          path: ["mediaItems"],
          message: "At most one project image may be marked as cover.",
        });
      }
    }
  });

export type ProjectInput = z.infer<typeof projectInputSchema>;

// =====================================================================
// 3. Awards & Credentials
// =====================================================================
export const awardInputSchema = z
  .object({
    slug: slugSchema,
    category: z.enum(["award", "certification", "classification", "appreciation"]).default("award"),
    titleAr: z.string().trim().max(250).default(""),
    titleEn: z.string().trim().max(250).default(""),
    issuerAr: z.string().trim().max(250).default(""),
    issuerEn: z.string().trim().max(250).default(""),
    summaryAr: z.string().trim().max(2000).default(""),
    summaryEn: z.string().trim().max(2000).default(""),
    awardYear: z.coerce
      .number()
      .int()
      .min(1990)
      .max(2100)
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    clientEntityId: optionalUuidSchema,
    mediaId: optionalUuidSchema,
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
    publicationStatus: publicationStatusSchema.default("draft"),
    isPlaceholder: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.publicationStatus === "published") {
      requirePublishedField(ctx, data.titleAr, ["titleAr"], "Arabic title");
      requirePublishedField(ctx, data.titleEn, ["titleEn"], "English title");
      requirePublishedField(ctx, data.issuerAr, ["issuerAr"], "Arabic issuer");
      requirePublishedField(ctx, data.issuerEn, ["issuerEn"], "English issuer");
    }
  });

export type AwardInput = z.infer<typeof awardInputSchema>;

// =====================================================================
// 4. Client Entities
// =====================================================================
export const clientEntityInputSchema = z
  .object({
    slug: slugSchema,
    nameAr: z.string().trim().max(250).default(""),
    nameEn: z.string().trim().max(250).default(""),
    sector: z.enum(["government", "semi_government", "private"]).default("government"),
    governorateAr: z
      .string()
      .trim()
      .max(120)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    governorateEn: z
      .string()
      .trim()
      .max(120)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    logoMediaId: optionalUuidSchema,
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
    publicationStatus: publicationStatusSchema.default("draft"),
    isPlaceholder: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.publicationStatus === "published") {
      requirePublishedField(ctx, data.nameAr, ["nameAr"], "Arabic name");
      requirePublishedField(ctx, data.nameEn, ["nameEn"], "English name");
    }
  });

export type ClientEntityInput = z.infer<typeof clientEntityInputSchema>;

// =====================================================================
// 5. Gallery Items
// =====================================================================
export const galleryItemInputSchema = z
  .object({
    mediaId: z.string().uuid("A public media asset is required."),
    projectId: optionalUuidSchema,
    category: z
      .enum(["construction", "landscaping", "supplies", "infrastructure", "fleet", "general"])
      .default("general"),
    titleAr: z.string().trim().max(250).default(""),
    titleEn: z.string().trim().max(250).default(""),
    captionAr: z.string().trim().max(600).default(""),
    captionEn: z.string().trim().max(600).default(""),
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
    publicationStatus: publicationStatusSchema.default("draft"),
    isPlaceholder: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.publicationStatus === "published") {
      requirePublishedField(ctx, data.titleAr, ["titleAr"], "Arabic title");
      requirePublishedField(ctx, data.titleEn, ["titleEn"], "English title");
    }
  });

export type GalleryItemInput = z.infer<typeof galleryItemInputSchema>;

// =====================================================================
// 6. Site Settings & Theme Switcher (Strict URLs & Strict JSONB Schemas)
// =====================================================================
export function isSafeHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export const optionalHttpsUrlSchema = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || isSafeHttpsUrl(v), {
    message: "URL must use https:// (http, javascript, and data URLs are not allowed).",
  });

const optionalHttpsSocialUrlSchema = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine((v) => v === undefined || isSafeHttpsUrl(v), {
    message: "Social link must use https:// (http, javascript, and data URLs are not allowed).",
  });

export const socialLinksSchema = z
  .object({
    instagram: optionalHttpsSocialUrlSchema,
    linkedin: optionalHttpsSocialUrlSchema,
    x: optionalHttpsSocialUrlSchema,
  })
  .strict()
  .transform((val) => {
    const cleaned: { instagram?: string; linkedin?: string; x?: string } = {};
    if (val.instagram) cleaned.instagram = val.instagram;
    if (val.linkedin) cleaned.linkedin = val.linkedin;
    if (val.x) cleaned.x = val.x;
    return cleaned;
  });

const optionalKpiOverrideNumber = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined || val === "") return undefined;
    const num = typeof val === "number" ? val : Number(val);
    return num;
  })
  .refine(
    (val) => val === undefined || (Number.isInteger(val) && val >= 0 && val <= 100000),
    "KPI override must be an integer between 0 and 100000.",
  );

export const kpiOverridesSchema = z
  .object({
    yearsInBusiness: optionalKpiOverrideNumber.optional(),
    publishedProjects: optionalKpiOverrideNumber.optional(),
    governoratesServed: optionalKpiOverrideNumber.optional(),
    clientEntities: optionalKpiOverrideNumber.optional(),
    fleetUnits: optionalKpiOverrideNumber.optional(),
  })
  .strict()
  .transform((val) => {
    const cleaned: {
      yearsInBusiness?: number;
      publishedProjects?: number;
      governoratesServed?: number;
      clientEntities?: number;
      fleetUnits?: number;
    } = {};
    if (val.yearsInBusiness !== undefined) cleaned.yearsInBusiness = val.yearsInBusiness;
    if (val.publishedProjects !== undefined) cleaned.publishedProjects = val.publishedProjects;
    if (val.governoratesServed !== undefined) cleaned.governoratesServed = val.governoratesServed;
    if (val.clientEntities !== undefined) cleaned.clientEntities = val.clientEntities;
    if (val.fleetUnits !== undefined) cleaned.fleetUnits = val.fleetUnits;
    return cleaned;
  });

export const SITE_SETTING_PLACEHOLDER_FIELD_KEYS = [
  "company_name_ar",
  "company_name_en",
  "cr_number",
  "vat_number",
  "founded_year",
  "address_ar",
  "address_en",
  "po_box",
  "postal_code",
  "phone",
  "whatsapp",
  "fax",
  "email",
  "working_hours_ar",
  "working_hours_en",
  "google_maps_url",
  "map_lat",
  "map_lng",
  "social_links",
  "hero_title_ar",
  "hero_title_en",
  "hero_subtitle_ar",
  "hero_subtitle_en",
  "logo_media_id",
  "og_image_media_id",
  "profile_pdf_media_id",
] as const;

export const placeholderFieldKeySchema = z.enum(SITE_SETTING_PLACEHOLDER_FIELD_KEYS);

export const placeholderFieldsSchema = z
  .array(placeholderFieldKeySchema)
  .max(30)
  .transform((items) => Array.from(new Set(items)));

export const activeThemeSchema = z.enum(["design-1", "design-2", "design-3", "design-4"]);

export const themeSwitchSchema = z
  .object({
    activeTheme: activeThemeSchema,
  })
  .strict();

const optionalCoordinateSchema = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine(
      (v) => {
        if (v === null) return true;
        if (!/^-?\d{1,3}(?:\.\d{1,6})?$/.test(v)) return false;
        const n = Number(v);
        return Number.isFinite(n) && n >= min && n <= max;
      },
      { message: `${label} must be a valid coordinate between ${min} and ${max}.` },
    );

const optionalTrimmedText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

export const siteSettingsInputSchema = z.object({
  activeTheme: activeThemeSchema,
  companyNameAr: z.string().trim().min(2, "Arabic company name is required.").max(250),
  companyNameEn: z.string().trim().min(2, "English company name is required.").max(250),
  crNumber: z.string().trim().min(2, "C.R. number is required.").max(60),
  vatNumber: optionalTrimmedText(60),
  foundedYear: z.coerce.number().int().min(1950).max(2100),
  addressAr: z.string().trim().min(2, "Arabic address is required.").max(500),
  addressEn: z.string().trim().min(2, "English address is required.").max(500),
  poBox: optionalTrimmedText(40),
  postalCode: optionalTrimmedText(40),
  phone: z.string().trim().min(4, "Phone number is required.").max(60),
  whatsapp: optionalTrimmedText(60),
  fax: optionalTrimmedText(60),
  email: z.string().trim().email("Must be a valid email address.").max(200),
  workingHoursAr: optionalTrimmedText(200),
  workingHoursEn: optionalTrimmedText(200),
  googleMapsUrl: optionalHttpsUrlSchema,
  mapLat: optionalCoordinateSchema(-90, 90, "Latitude"),
  mapLng: optionalCoordinateSchema(-180, 180, "Longitude"),
  socialLinks: socialLinksSchema.default({}),
  kpiOverrides: kpiOverridesSchema.default({}),
  numeralStyle: z.enum(["western", "arabic_indic"]).default("western"),
  heroTitleAr: z.string().trim().min(2, "Arabic hero title is required.").max(300),
  heroTitleEn: z.string().trim().min(2, "English hero title is required.").max(300),
  heroSubtitleAr: optionalTrimmedText(600),
  heroSubtitleEn: optionalTrimmedText(600),
  logoMediaId: optionalUuidSchema,
  ogImageMediaId: optionalUuidSchema,
  profilePdfMediaId: optionalUuidSchema,
  showRoyalTribute: z.boolean().default(false),
  showNewsSection: z.boolean().default(false),
  showFleetSection: z.boolean().default(false),
  showGallerySection: z.boolean().default(true),
  showProjectValues: z.boolean().default(false),
  showAdminNavLink: z.boolean().default(false),
  placeholderFields: placeholderFieldsSchema.default([]),
});

export type SiteSettingsInput = z.input<typeof siteSettingsInputSchema>;
export type SiteSettingsParsed = z.infer<typeof siteSettingsInputSchema>;

// =====================================================================
// 7. Content Blocks
// =====================================================================
export const sectionKeySchema = z
  .string()
  .trim()
  .min(2, "Section key must be at least 2 characters.")
  .max(100, "Section key must be at most 100 characters.")
  .regex(
    /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/,
    "Section key must be ASCII lowercase letters, numbers, underscores, or hyphens.",
  );

export const contentBlockInputSchema = z
  .object({
    sectionKey: sectionKeySchema,
    groupName: z.enum(["about", "values", "home", "legal", "contact"]).default("about"),
    titleAr: z.string().trim().max(300).default(""),
    titleEn: z.string().trim().max(300).default(""),
    bodyAr: z.string().trim().max(15000).default(""),
    bodyEn: z.string().trim().max(15000).default(""),
    mediaId: optionalUuidSchema,
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
    publicationStatus: publicationStatusSchema.default("draft"),
    isPlaceholder: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.publicationStatus === "published") {
      requirePublishedField(ctx, data.titleAr, ["titleAr"], "Arabic title");
      requirePublishedField(ctx, data.titleEn, ["titleEn"], "English title");
      requirePublishedField(ctx, data.bodyAr, ["bodyAr"], "Arabic body");
      requirePublishedField(ctx, data.bodyEn, ["bodyEn"], "English body");
    }
  });

export type ContentBlockInput = z.infer<typeof contentBlockInputSchema>;

// =====================================================================
// 8. Timeline Milestones
// =====================================================================
export const timelineMilestoneInputSchema = z
  .object({
    year: z.coerce.number().int().min(1950).max(2100),
    titleAr: z.string().trim().max(250).default(""),
    titleEn: z.string().trim().max(250).default(""),
    descriptionAr: z.string().trim().max(3000).default(""),
    descriptionEn: z.string().trim().max(3000).default(""),
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
    publicationStatus: publicationStatusSchema.default("draft"),
    isPlaceholder: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.publicationStatus === "published") {
      requirePublishedField(ctx, data.titleAr, ["titleAr"], "Arabic title");
      requirePublishedField(ctx, data.titleEn, ["titleEn"], "English title");
      requirePublishedField(ctx, data.descriptionAr, ["descriptionAr"], "Arabic description");
      requirePublishedField(ctx, data.descriptionEn, ["descriptionEn"], "English description");
    }
  });

export type TimelineMilestoneInput = z.infer<typeof timelineMilestoneInputSchema>;

// =====================================================================
// 9. Organizational Chart Nodes
// =====================================================================
export const orgNodeInputSchema = z
  .object({
    parentId: optionalUuidSchema,
    titleAr: z.string().trim().max(200).default(""),
    titleEn: z.string().trim().max(200).default(""),
    departmentAr: optionalTrimmedText(200),
    departmentEn: optionalTrimmedText(200),
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
    publicationStatus: publicationStatusSchema.default("draft"),
    isPlaceholder: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.publicationStatus === "published") {
      requirePublishedField(ctx, data.titleAr, ["titleAr"], "Arabic title");
      requirePublishedField(ctx, data.titleEn, ["titleEn"], "English title");
    }
  });

export type OrgNodeInput = z.infer<typeof orgNodeInputSchema>;

// =====================================================================
// 10. Equipment Fleet
// =====================================================================
export const equipmentFleetInputSchema = z
  .object({
    nameAr: z.string().trim().max(250).default(""),
    nameEn: z.string().trim().max(250).default(""),
    categoryAr: optionalTrimmedText(160),
    categoryEn: optionalTrimmedText(160),
    capacitySpecAr: optionalTrimmedText(200),
    capacitySpecEn: optionalTrimmedText(200),
    modelYear: z.coerce
      .number()
      .int()
      .min(1970)
      .max(2100)
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    ownership: z.enum(["owned", "rented"]).default("owned"),
    quantity: z.coerce.number().int().min(1).max(9999).default(1),
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
    publicationStatus: publicationStatusSchema.default("draft"),
    isPlaceholder: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.publicationStatus === "published") {
      requirePublishedField(ctx, data.nameAr, ["nameAr"], "Arabic equipment name");
      requirePublishedField(ctx, data.nameEn, ["nameEn"], "English equipment name");
    }
  });

export type EquipmentFleetInput = z.infer<typeof equipmentFleetInputSchema>;

// =====================================================================
// 11. News Posts
// =====================================================================
const optionalIsoDatetimeSchema = z
  .union([z.date(), z.string(), z.null(), z.undefined()])
  .transform((v) => {
    if (v === null || v === undefined) return null;
    if (v instanceof Date) return Number.isNaN(v.getTime()) ? "INVALID" : v;
    const trimmed = v.trim();
    if (!trimmed) return null;
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? "INVALID" : parsed;
  })
  .refine((v) => v !== "INVALID", {
    message: "Published date must be a valid date/time.",
  })
  .transform((v) => (v === "INVALID" ? null : v));

export const newsPostInputSchema = z
  .object({
    slug: slugSchema,
    titleAr: z.string().trim().max(300).default(""),
    titleEn: z.string().trim().max(300).default(""),
    excerptAr: z.string().trim().max(600).default(""),
    excerptEn: z.string().trim().max(600).default(""),
    bodyAr: z.string().trim().max(20000).default(""),
    bodyEn: z.string().trim().max(20000).default(""),
    coverMediaId: optionalUuidSchema,
    publishedAt: optionalIsoDatetimeSchema.optional(),
    publicationStatus: publicationStatusSchema.default("draft"),
    isPlaceholder: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.publicationStatus === "published") {
      requirePublishedField(ctx, data.titleAr, ["titleAr"], "Arabic title");
      requirePublishedField(ctx, data.titleEn, ["titleEn"], "English title");
      requirePublishedField(ctx, data.bodyAr, ["bodyAr"], "Arabic body");
      requirePublishedField(ctx, data.bodyEn, ["bodyEn"], "English body");
    }
  });

export type NewsPostInput = z.input<typeof newsPostInputSchema>;
export type NewsPostParsed = z.infer<typeof newsPostInputSchema>;
