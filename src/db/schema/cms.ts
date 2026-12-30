import { desc, sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { mediaAssets } from "./media.ts";

export const contentBlocks = pgTable(
  "content_blocks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sectionKey: text("section_key").notNull().unique(),
    groupName: text("group_name").notNull(),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    bodyAr: text("body_ar").notNull(),
    bodyEn: text("body_en").notNull(),
    mediaId: uuid("media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    sortOrder: integer("sort_order").notNull().default(0),
    publicationStatus: text("publication_status").notNull().default("published"),
    isPlaceholder: boolean("is_placeholder").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "content_blocks_publication_status_check",
      sql`${table.publicationStatus} IN ('draft', 'published', 'private')`,
    ),
  ],
);

export const timelineMilestones = pgTable(
  "timeline_milestones",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    year: smallint("year").notNull(),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    descriptionAr: text("description_ar").notNull(),
    descriptionEn: text("description_en").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    publicationStatus: text("publication_status").notNull().default("published"),
    isPlaceholder: boolean("is_placeholder").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "timeline_milestones_publication_status_check",
      sql`${table.publicationStatus} IN ('draft', 'published', 'private')`,
    ),
  ],
);

export const orgNodes = pgTable(
  "org_nodes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    parentId: uuid("parent_id").references((): AnyPgColumn => orgNodes.id, {
      onDelete: "set null",
    }),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    departmentAr: text("department_ar"),
    departmentEn: text("department_en"),
    sortOrder: integer("sort_order").notNull().default(0),
    publicationStatus: text("publication_status").notNull().default("published"),
    isPlaceholder: boolean("is_placeholder").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "org_nodes_publication_status_check",
      sql`${table.publicationStatus} IN ('draft', 'published', 'private')`,
    ),
  ],
);

export const services = pgTable(
  "services",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    pillarCode: text("pillar_code").notNull(),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    summaryAr: text("summary_ar").notNull(),
    summaryEn: text("summary_en").notNull(),
    descriptionAr: text("description_ar").notNull().default(""),
    descriptionEn: text("description_en").notNull().default(""),
    capabilitiesAr: jsonb("capabilities_ar")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    capabilitiesEn: jsonb("capabilities_en")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    iconKey: text("icon_key"),
    coverMediaId: uuid("cover_media_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    sortOrder: integer("sort_order").notNull().default(0),
    isFeatured: boolean("is_featured").notNull().default(true),
    publicationStatus: text("publication_status").notNull().default("published"),
    isPlaceholder: boolean("is_placeholder").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "services_publication_status_check",
      sql`${table.publicationStatus} IN ('draft', 'published', 'private')`,
    ),
  ],
);

export const clientEntities = pgTable(
  "client_entities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    nameAr: text("name_ar").notNull(),
    nameEn: text("name_en").notNull(),
    sector: text("sector").notNull().default("government"),
    governorateAr: text("governorate_ar"),
    governorateEn: text("governorate_en"),
    logoMediaId: uuid("logo_media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    sortOrder: integer("sort_order").notNull().default(0),
    publicationStatus: text("publication_status").notNull().default("published"),
    isPlaceholder: boolean("is_placeholder").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "client_entities_sector_check",
      sql`${table.sector} IN ('government', 'semi_government', 'private')`,
    ),
    check(
      "client_entities_publication_status_check",
      sql`${table.publicationStatus} IN ('draft', 'published', 'private')`,
    ),
  ],
);

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    referenceCode: text("reference_code"),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    summaryAr: text("summary_ar").notNull().default(""),
    summaryEn: text("summary_en").notNull().default(""),
    descriptionAr: text("description_ar").notNull().default(""),
    descriptionEn: text("description_en").notNull().default(""),
    serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
    clientEntityId: uuid("client_entity_id").references(() => clientEntities.id, {
      onDelete: "set null",
    }),
    governorateAr: text("governorate_ar").notNull(),
    governorateEn: text("governorate_en").notNull(),
    wilayatAr: text("wilayat_ar"),
    wilayatEn: text("wilayat_en"),
    status: text("status").notNull().default("completed"),
    progressPct: smallint("progress_pct"),
    contractValueOmr: numeric("contract_value_omr", { precision: 12, scale: 3 }),
    showValuePublicly: boolean("show_value_publicly").notNull().default(false),
    startDate: date("start_date"),
    completionDate: date("completion_date"),
    year: smallint("year"),
    sourcePages: text("source_pages"),
    isFeatured: boolean("is_featured").notNull().default(false),
    publicationStatus: text("publication_status").notNull().default("draft"),
    isPlaceholder: boolean("is_placeholder").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "projects_status_check",
      sql`${table.status} IN ('preparation', 'ongoing', 'paused', 'completed')`,
    ),
    check(
      "projects_progress_pct_check",
      sql`${table.progressPct} IS NULL OR ${table.progressPct} BETWEEN 0 AND 100`,
    ),
    check(
      "projects_publication_status_check",
      sql`${table.publicationStatus} IN ('draft', 'published', 'private')`,
    ),
    index("idx_projects_pub_featured").on(
      table.publicationStatus,
      table.isFeatured,
      table.sortOrder,
    ),
    index("idx_projects_filters").on(
      table.serviceId,
      table.clientEntityId,
      table.year,
      table.status,
    ),
  ],
);

export const projectMedia = pgTable(
  "project_media",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => mediaAssets.id, { onDelete: "cascade" }),
    captionAr: text("caption_ar").notNull().default(""),
    captionEn: text("caption_en").notNull().default(""),
    isCover: boolean("is_cover").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    index("idx_project_media_order").on(table.projectId, table.sortOrder),
    uniqueIndex("uq_project_cover")
      .on(table.projectId)
      .where(sql`${table.isCover} = TRUE`),
  ],
);

export const awards = pgTable(
  "awards",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    category: text("category").notNull().default("award"),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    issuerAr: text("issuer_ar").notNull(),
    issuerEn: text("issuer_en").notNull(),
    summaryAr: text("summary_ar").notNull().default(""),
    summaryEn: text("summary_en").notNull().default(""),
    awardYear: smallint("award_year"),
    clientEntityId: uuid("client_entity_id").references(() => clientEntities.id, {
      onDelete: "set null",
    }),
    mediaId: uuid("media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    sortOrder: integer("sort_order").notNull().default(0),
    publicationStatus: text("publication_status").notNull().default("draft"),
    isPlaceholder: boolean("is_placeholder").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "awards_category_check",
      sql`${table.category} IN ('award', 'certification', 'classification', 'appreciation')`,
    ),
    check(
      "awards_publication_status_check",
      sql`${table.publicationStatus} IN ('draft', 'published', 'private')`,
    ),
    index("idx_awards_pub_order").on(table.publicationStatus, table.sortOrder),
  ],
);

export const galleryItems = pgTable(
  "gallery_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => mediaAssets.id, { onDelete: "cascade" }),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
    category: text("category").notNull().default("general"),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    captionAr: text("caption_ar").notNull().default(""),
    captionEn: text("caption_en").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    publicationStatus: text("publication_status").notNull().default("draft"),
    isPlaceholder: boolean("is_placeholder").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "gallery_items_category_check",
      sql`${table.category} IN ('construction', 'landscaping', 'supplies', 'infrastructure', 'fleet', 'general')`,
    ),
    check(
      "gallery_items_publication_status_check",
      sql`${table.publicationStatus} IN ('draft', 'published', 'private')`,
    ),
    index("idx_gallery_pub_cat").on(table.publicationStatus, table.category, table.sortOrder),
  ],
);

export const equipmentFleet = pgTable(
  "equipment_fleet",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    nameAr: text("name_ar").notNull(),
    nameEn: text("name_en").notNull(),
    categoryAr: text("category_ar"),
    categoryEn: text("category_en"),
    capacitySpecAr: text("capacity_spec_ar"),
    capacitySpecEn: text("capacity_spec_en"),
    modelYear: smallint("model_year"),
    ownership: text("ownership").notNull().default("owned"),
    quantity: integer("quantity").notNull().default(1),
    sortOrder: integer("sort_order").notNull().default(0),
    publicationStatus: text("publication_status").notNull().default("draft"),
    isPlaceholder: boolean("is_placeholder").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("equipment_fleet_ownership_check", sql`${table.ownership} IN ('owned', 'rented')`),
    check(
      "equipment_fleet_publication_status_check",
      sql`${table.publicationStatus} IN ('draft', 'published', 'private')`,
    ),
  ],
);

export const newsPosts = pgTable(
  "news_posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    excerptAr: text("excerpt_ar").notNull().default(""),
    excerptEn: text("excerpt_en").notNull().default(""),
    bodyAr: text("body_ar").notNull(),
    bodyEn: text("body_en").notNull(),
    coverMediaId: uuid("cover_media_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    publicationStatus: text("publication_status").notNull().default("draft"),
    isPlaceholder: boolean("is_placeholder").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "news_posts_publication_status_check",
      sql`${table.publicationStatus} IN ('draft', 'published', 'private')`,
    ),
    index("idx_news_pub_date").on(table.publicationStatus, desc(table.publishedAt)),
  ],
);
