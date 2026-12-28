CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limit" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"token" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "two_factor" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"secret" text NOT NULL,
	"backup_codes" text NOT NULL,
	CONSTRAINT "two_factor_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" text DEFAULT 'editor' NOT NULL,
	"two_factor_enabled" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email"),
	CONSTRAINT "user_role_check" CHECK ("user"."role" IN ('admin', 'editor'))
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "awards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"category" text DEFAULT 'award' NOT NULL,
	"title_ar" text NOT NULL,
	"title_en" text NOT NULL,
	"issuer_ar" text NOT NULL,
	"issuer_en" text NOT NULL,
	"summary_ar" text DEFAULT '' NOT NULL,
	"summary_en" text DEFAULT '' NOT NULL,
	"award_year" smallint,
	"client_entity_id" uuid,
	"media_id" uuid,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"publication_status" text DEFAULT 'draft' NOT NULL,
	"is_placeholder" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "awards_slug_unique" UNIQUE("slug"),
	CONSTRAINT "awards_category_check" CHECK ("awards"."category" IN ('award', 'certification', 'classification', 'appreciation')),
	CONSTRAINT "awards_publication_status_check" CHECK ("awards"."publication_status" IN ('draft', 'published', 'private'))
);
--> statement-breakpoint
CREATE TABLE "client_entities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name_ar" text NOT NULL,
	"name_en" text NOT NULL,
	"sector" text DEFAULT 'government' NOT NULL,
	"governorate_ar" text,
	"governorate_en" text,
	"logo_media_id" uuid,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"publication_status" text DEFAULT 'published' NOT NULL,
	"is_placeholder" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "client_entities_slug_unique" UNIQUE("slug"),
	CONSTRAINT "client_entities_sector_check" CHECK ("client_entities"."sector" IN ('government', 'semi_government', 'private')),
	CONSTRAINT "client_entities_publication_status_check" CHECK ("client_entities"."publication_status" IN ('draft', 'published', 'private'))
);
--> statement-breakpoint
CREATE TABLE "content_blocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"section_key" text NOT NULL,
	"group_name" text NOT NULL,
	"title_ar" text NOT NULL,
	"title_en" text NOT NULL,
	"body_ar" text NOT NULL,
	"body_en" text NOT NULL,
	"media_id" uuid,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"publication_status" text DEFAULT 'published' NOT NULL,
	"is_placeholder" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "content_blocks_section_key_unique" UNIQUE("section_key"),
	CONSTRAINT "content_blocks_publication_status_check" CHECK ("content_blocks"."publication_status" IN ('draft', 'published', 'private'))
);
--> statement-breakpoint
CREATE TABLE "equipment_fleet" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name_ar" text NOT NULL,
	"name_en" text NOT NULL,
	"category_ar" text,
	"category_en" text,
	"capacity_spec_ar" text,
	"capacity_spec_en" text,
	"model_year" smallint,
	"ownership" text DEFAULT 'owned' NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"publication_status" text DEFAULT 'draft' NOT NULL,
	"is_placeholder" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "equipment_fleet_ownership_check" CHECK ("equipment_fleet"."ownership" IN ('owned', 'rented')),
	CONSTRAINT "equipment_fleet_publication_status_check" CHECK ("equipment_fleet"."publication_status" IN ('draft', 'published', 'private'))
);
--> statement-breakpoint
CREATE TABLE "gallery_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"media_id" uuid NOT NULL,
	"project_id" uuid,
	"category" text DEFAULT 'general' NOT NULL,
	"title_ar" text NOT NULL,
	"title_en" text NOT NULL,
	"caption_ar" text DEFAULT '' NOT NULL,
	"caption_en" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"publication_status" text DEFAULT 'draft' NOT NULL,
	"is_placeholder" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gallery_items_category_check" CHECK ("gallery_items"."category" IN ('construction', 'landscaping', 'supplies', 'infrastructure', 'fleet', 'general')),
	CONSTRAINT "gallery_items_publication_status_check" CHECK ("gallery_items"."publication_status" IN ('draft', 'published', 'private'))
);
--> statement-breakpoint
CREATE TABLE "news_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title_ar" text NOT NULL,
	"title_en" text NOT NULL,
	"excerpt_ar" text DEFAULT '' NOT NULL,
	"excerpt_en" text DEFAULT '' NOT NULL,
	"body_ar" text NOT NULL,
	"body_en" text NOT NULL,
	"cover_media_id" uuid,
	"published_at" timestamp with time zone,
	"publication_status" text DEFAULT 'draft' NOT NULL,
	"is_placeholder" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "news_posts_slug_unique" UNIQUE("slug"),
	CONSTRAINT "news_posts_publication_status_check" CHECK ("news_posts"."publication_status" IN ('draft', 'published', 'private'))
);
--> statement-breakpoint
CREATE TABLE "org_nodes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"parent_id" uuid,
	"title_ar" text NOT NULL,
	"title_en" text NOT NULL,
	"department_ar" text,
	"department_en" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"publication_status" text DEFAULT 'published' NOT NULL,
	"is_placeholder" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "org_nodes_publication_status_check" CHECK ("org_nodes"."publication_status" IN ('draft', 'published', 'private'))
);
--> statement-breakpoint
CREATE TABLE "project_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"media_id" uuid NOT NULL,
	"caption_ar" text DEFAULT '' NOT NULL,
	"caption_en" text DEFAULT '' NOT NULL,
	"is_cover" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"reference_code" text,
	"title_ar" text NOT NULL,
	"title_en" text NOT NULL,
	"summary_ar" text DEFAULT '' NOT NULL,
	"summary_en" text DEFAULT '' NOT NULL,
	"description_ar" text DEFAULT '' NOT NULL,
	"description_en" text DEFAULT '' NOT NULL,
	"service_id" uuid,
	"client_entity_id" uuid,
	"governorate_ar" text NOT NULL,
	"governorate_en" text NOT NULL,
	"wilayat_ar" text,
	"wilayat_en" text,
	"status" text DEFAULT 'completed' NOT NULL,
	"progress_pct" smallint DEFAULT 100 NOT NULL,
	"contract_value_omr" numeric(12, 3),
	"show_value_publicly" boolean DEFAULT false NOT NULL,
	"start_date" date,
	"completion_date" date,
	"year" smallint,
	"source_pages" text,
	"is_featured" boolean DEFAULT false NOT NULL,
	"publication_status" text DEFAULT 'draft' NOT NULL,
	"is_placeholder" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "projects_slug_unique" UNIQUE("slug"),
	CONSTRAINT "projects_status_check" CHECK ("projects"."status" IN ('preparation', 'ongoing', 'paused', 'completed')),
	CONSTRAINT "projects_progress_pct_check" CHECK ("projects"."progress_pct" BETWEEN 0 AND 100),
	CONSTRAINT "projects_publication_status_check" CHECK ("projects"."publication_status" IN ('draft', 'published', 'private'))
);
--> statement-breakpoint
CREATE TABLE "services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"pillar_code" text NOT NULL,
	"title_ar" text NOT NULL,
	"title_en" text NOT NULL,
	"summary_ar" text NOT NULL,
	"summary_en" text NOT NULL,
	"description_ar" text DEFAULT '' NOT NULL,
	"description_en" text DEFAULT '' NOT NULL,
	"icon_key" text,
	"cover_media_id" uuid,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_featured" boolean DEFAULT true NOT NULL,
	"publication_status" text DEFAULT 'published' NOT NULL,
	"is_placeholder" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "services_slug_unique" UNIQUE("slug"),
	CONSTRAINT "services_publication_status_check" CHECK ("services"."publication_status" IN ('draft', 'published', 'private'))
);
--> statement-breakpoint
CREATE TABLE "timeline_milestones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"year" smallint NOT NULL,
	"title_ar" text NOT NULL,
	"title_en" text NOT NULL,
	"description_ar" text NOT NULL,
	"description_en" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"publication_status" text DEFAULT 'published' NOT NULL,
	"is_placeholder" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "timeline_milestones_publication_status_check" CHECK ("timeline_milestones"."publication_status" IN ('draft', 'published', 'private'))
);
--> statement-breakpoint
CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"storage_key" text NOT NULL,
	"bucket_visibility" text DEFAULT 'public' NOT NULL,
	"public_url" text,
	"mime_type" text NOT NULL,
	"width" integer,
	"height" integer,
	"size_bytes" integer NOT NULL,
	"alt_ar" text DEFAULT '' NOT NULL,
	"alt_en" text DEFAULT '' NOT NULL,
	"source_origin" text DEFAULT 'company' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_assets_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "media_assets_bucket_visibility_check" CHECK ("media_assets"."bucket_visibility" IN ('public', 'private')),
	CONSTRAINT "media_assets_source_origin_check" CHECK ("media_assets"."source_origin" IN ('company', 'placeholder', 'document', 'attachment')),
	CONSTRAINT "media_assets_visibility_url_check" CHECK (("media_assets"."bucket_visibility" = 'private' AND "media_assets"."public_url" IS NULL) OR ("media_assets"."bucket_visibility" = 'public' AND "media_assets"."public_url" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "site_settings" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"active_theme" text DEFAULT 'design-1' NOT NULL,
	"company_name_ar" text NOT NULL,
	"company_name_en" text NOT NULL,
	"cr_number" text NOT NULL,
	"founded_year" smallint DEFAULT 2000 NOT NULL,
	"address_ar" text NOT NULL,
	"address_en" text NOT NULL,
	"po_box" text,
	"postal_code" text,
	"phone" text NOT NULL,
	"whatsapp" text,
	"fax" text,
	"email" text NOT NULL,
	"working_hours_ar" text,
	"working_hours_en" text,
	"google_maps_url" text,
	"map_lat" numeric(9, 6),
	"map_lng" numeric(9, 6),
	"social_links" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"kpi_overrides" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"numeral_style" text DEFAULT 'western' NOT NULL,
	"hero_title_ar" text NOT NULL,
	"hero_title_en" text NOT NULL,
	"hero_subtitle_ar" text,
	"hero_subtitle_en" text,
	"logo_media_id" uuid,
	"og_image_media_id" uuid,
	"profile_pdf_media_id" uuid,
	"show_royal_tribute" boolean DEFAULT false NOT NULL,
	"show_news_section" boolean DEFAULT false NOT NULL,
	"show_fleet_section" boolean DEFAULT true NOT NULL,
	"show_gallery_section" boolean DEFAULT true NOT NULL,
	"show_project_values" boolean DEFAULT false NOT NULL,
	"show_admin_nav_link" boolean DEFAULT false NOT NULL,
	"placeholder_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_settings_singleton_check" CHECK ("site_settings"."id" = 1),
	CONSTRAINT "site_settings_active_theme_check" CHECK ("site_settings"."active_theme" IN ('design-1', 'design-2', 'design-3', 'design-4')),
	CONSTRAINT "site_settings_numeral_style_check" CHECK ("site_settings"."numeral_style" IN ('western', 'arabic_indic'))
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text,
	"summary" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"inquiry_type" text NOT NULL,
	"locale" text DEFAULT 'ar' NOT NULL,
	"full_name" text NOT NULL,
	"company_name" text,
	"phone" text,
	"email" text,
	"service_id" uuid,
	"subject_or_category" text,
	"extra_fields" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"message" text NOT NULL,
	"attachment_media_id" uuid,
	"consent_accepted_at" timestamp with time zone NOT NULL,
	"consent_version" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"internal_notes" text DEFAULT '' NOT NULL,
	"ip_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inquiries_inquiry_type_check" CHECK ("inquiries"."inquiry_type" IN ('quote', 'vendor', 'career', 'general')),
	CONSTRAINT "inquiries_locale_check" CHECK ("inquiries"."locale" IN ('ar', 'en')),
	CONSTRAINT "inquiries_status_check" CHECK ("inquiries"."status" IN ('new', 'in_review', 'replied', 'archived'))
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"request_count" integer DEFAULT 1 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "two_factor" ADD CONSTRAINT "two_factor_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "awards" ADD CONSTRAINT "awards_client_entity_id_client_entities_id_fk" FOREIGN KEY ("client_entity_id") REFERENCES "public"."client_entities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "awards" ADD CONSTRAINT "awards_media_id_media_assets_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_entities" ADD CONSTRAINT "client_entities_logo_media_id_media_assets_id_fk" FOREIGN KEY ("logo_media_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_blocks" ADD CONSTRAINT "content_blocks_media_id_media_assets_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gallery_items" ADD CONSTRAINT "gallery_items_media_id_media_assets_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media_assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gallery_items" ADD CONSTRAINT "gallery_items_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "news_posts" ADD CONSTRAINT "news_posts_cover_media_id_media_assets_id_fk" FOREIGN KEY ("cover_media_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_nodes" ADD CONSTRAINT "org_nodes_parent_id_org_nodes_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."org_nodes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_media" ADD CONSTRAINT "project_media_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_media" ADD CONSTRAINT "project_media_media_id_media_assets_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media_assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_client_entity_id_client_entities_id_fk" FOREIGN KEY ("client_entity_id") REFERENCES "public"."client_entities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_cover_media_id_media_assets_id_fk" FOREIGN KEY ("cover_media_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_logo_media_id_media_assets_id_fk" FOREIGN KEY ("logo_media_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_og_image_media_id_media_assets_id_fk" FOREIGN KEY ("og_image_media_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_profile_pdf_media_id_media_assets_id_fk" FOREIGN KEY ("profile_pdf_media_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_attachment_media_id_media_assets_id_fk" FOREIGN KEY ("attachment_media_id") REFERENCES "public"."media_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_awards_pub_order" ON "awards" USING btree ("publication_status","sort_order");--> statement-breakpoint
CREATE INDEX "idx_gallery_pub_cat" ON "gallery_items" USING btree ("publication_status","category","sort_order");--> statement-breakpoint
CREATE INDEX "idx_news_pub_date" ON "news_posts" USING btree ("publication_status","published_at" desc);--> statement-breakpoint
CREATE INDEX "idx_project_media_order" ON "project_media" USING btree ("project_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_project_cover" ON "project_media" USING btree ("project_id") WHERE "project_media"."is_cover" = TRUE;--> statement-breakpoint
CREATE INDEX "idx_projects_pub_featured" ON "projects" USING btree ("publication_status","is_featured","sort_order");--> statement-breakpoint
CREATE INDEX "idx_projects_filters" ON "projects" USING btree ("service_id","client_entity_id","year","status");--> statement-breakpoint
CREATE INDEX "idx_audit_entity" ON "audit_logs" USING btree ("entity_type","entity_id","created_at" desc);--> statement-breakpoint
CREATE INDEX "idx_audit_user" ON "audit_logs" USING btree ("user_id","created_at" desc);--> statement-breakpoint
CREATE INDEX "idx_inquiries_inbox" ON "inquiries" USING btree ("status","inquiry_type","created_at" desc);--> statement-breakpoint
CREATE INDEX "idx_rate_limits_expires" ON "rate_limits" USING btree ("expires_at");