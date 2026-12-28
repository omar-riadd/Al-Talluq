import { z } from "zod";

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

const optionalDateSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), {
    message: "Date must be formatted as YYYY-MM-DD.",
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
    progressPct: z.coerce.number().int().min(0).max(100).default(100),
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
