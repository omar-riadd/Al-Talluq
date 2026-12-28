import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  jsonb,
  numeric,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export interface SocialLinks {
  instagram?: string;
  linkedin?: string;
  x?: string;
}

export interface KpiOverrides {
  yearsInBusiness?: number;
  publishedProjects?: number;
  governoratesServed?: number;
  clientEntities?: number;
  fleetUnits?: number;
}

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    storageKey: text("storage_key").notNull().unique(),
    bucketVisibility: text("bucket_visibility").notNull().default("public"),
    publicUrl: text("public_url"),
    mimeType: text("mime_type").notNull(),
    width: integer("width"),
    height: integer("height"),
    sizeBytes: integer("size_bytes").notNull(),
    altAr: text("alt_ar").notNull().default(""),
    altEn: text("alt_en").notNull().default(""),
    sourceOrigin: text("source_origin").notNull().default("company"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "media_assets_bucket_visibility_check",
      sql`${table.bucketVisibility} IN ('public', 'private')`,
    ),
    check(
      "media_assets_source_origin_check",
      sql`${table.sourceOrigin} IN ('company', 'placeholder', 'document', 'attachment')`,
    ),
    check(
      "media_assets_visibility_url_check",
      sql`(${table.bucketVisibility} = 'private' AND ${table.publicUrl} IS NULL) OR (${table.bucketVisibility} = 'public' AND ${table.publicUrl} IS NOT NULL)`,
    ),
  ],
);

export const siteSettings = pgTable(
  "site_settings",
  {
    id: smallint("id").primaryKey().default(1),
    activeTheme: text("active_theme").notNull().default("design-1"),
    companyNameAr: text("company_name_ar").notNull(),
    companyNameEn: text("company_name_en").notNull(),
    crNumber: text("cr_number").notNull(),
    vatNumber: text("vat_number"),
    foundedYear: smallint("founded_year").notNull().default(2000),
    addressAr: text("address_ar").notNull(),
    addressEn: text("address_en").notNull(),
    poBox: text("po_box"),
    postalCode: text("postal_code"),
    phone: text("phone").notNull(),
    whatsapp: text("whatsapp"),
    fax: text("fax"),
    email: text("email").notNull(),
    workingHoursAr: text("working_hours_ar"),
    workingHoursEn: text("working_hours_en"),
    googleMapsUrl: text("google_maps_url"),
    mapLat: numeric("map_lat", { precision: 9, scale: 6 }),
    mapLng: numeric("map_lng", { precision: 9, scale: 6 }),
    socialLinks: jsonb("social_links")
      .$type<SocialLinks>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    kpiOverrides: jsonb("kpi_overrides")
      .$type<KpiOverrides>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    numeralStyle: text("numeral_style").notNull().default("western"),
    heroTitleAr: text("hero_title_ar").notNull(),
    heroTitleEn: text("hero_title_en").notNull(),
    heroSubtitleAr: text("hero_subtitle_ar"),
    heroSubtitleEn: text("hero_subtitle_en"),
    logoMediaId: uuid("logo_media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    ogImageMediaId: uuid("og_image_media_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    profilePdfMediaId: uuid("profile_pdf_media_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    showRoyalTribute: boolean("show_royal_tribute").notNull().default(false),
    showNewsSection: boolean("show_news_section").notNull().default(false),
    showFleetSection: boolean("show_fleet_section").notNull().default(true),
    showGallerySection: boolean("show_gallery_section").notNull().default(true),
    showProjectValues: boolean("show_project_values").notNull().default(false),
    showAdminNavLink: boolean("show_admin_nav_link").notNull().default(false),
    placeholderFields: jsonb("placeholder_fields")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("site_settings_singleton_check", sql`${table.id} = 1`),
    check(
      "site_settings_active_theme_check",
      sql`${table.activeTheme} IN ('design-1', 'design-2', 'design-3', 'design-4')`,
    ),
    check(
      "site_settings_numeral_style_check",
      sql`${table.numeralStyle} IN ('western', 'arabic_indic')`,
    ),
  ],
);
