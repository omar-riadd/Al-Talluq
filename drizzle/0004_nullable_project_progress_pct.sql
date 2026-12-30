ALTER TABLE "projects" DROP CONSTRAINT "projects_progress_pct_check";--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "progress_pct" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "progress_pct" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_progress_pct_check" CHECK ("projects"."progress_pct" IS NULL OR "projects"."progress_pct" BETWEEN 0 AND 100);