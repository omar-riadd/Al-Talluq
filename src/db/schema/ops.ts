import { desc, sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth.ts";
import { services } from "./cms.ts";
import { mediaAssets } from "./media.ts";

export const inquiries = pgTable(
  "inquiries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    inquiryType: text("inquiry_type").notNull(),
    locale: text("locale").notNull().default("ar"),
    fullName: text("full_name").notNull(),
    companyName: text("company_name"),
    phone: text("phone"),
    email: text("email"),
    serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
    subjectOrCategory: text("subject_or_category"),
    extraFields: jsonb("extra_fields")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    message: text("message").notNull(),
    attachmentMediaId: uuid("attachment_media_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    consentAcceptedAt: timestamp("consent_accepted_at", { withTimezone: true }).notNull(),
    consentVersion: text("consent_version").notNull(),
    status: text("status").notNull().default("new"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    internalNotes: text("internal_notes").notNull().default(""),
    ipHash: text("ip_hash"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "inquiries_inquiry_type_check",
      sql`${table.inquiryType} IN ('quote', 'vendor', 'career', 'general')`,
    ),
    check("inquiries_locale_check", sql`${table.locale} IN ('ar', 'en')`),
    check(
      "inquiries_status_check",
      sql`${table.status} IN ('new', 'in_review', 'replied', 'archived')`,
    ),
    index("idx_inquiries_inbox").on(table.status, table.inquiryType, desc(table.createdAt)),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    summary: text("summary"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_audit_entity").on(table.entityType, table.entityId, desc(table.createdAt)),
    index("idx_audit_user").on(table.userId, desc(table.createdAt)),
  ],
);

export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    requestCount: integer("request_count").notNull().default(1),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("idx_rate_limits_expires").on(table.expiresAt)],
);
