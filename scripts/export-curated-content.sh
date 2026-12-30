#!/usr/bin/env bash
# =============================================================================
# Explicit Allow-Listed CMS Content Export (Al-Ta'lluq Golden)
# =============================================================================
# Exports ONLY curated public CMS tables in FK parent-before-child topological
# order so the resulting SQL file restores cleanly into a brand-new migrated
# PostgreSQL database as a least-privilege non-superuser role (e.g., altalluq_app).
#
# NEVER exports: user, session, account, verification, two_factor, rate_limit,
# inquiries, audit_logs, rate_limits, private media_assets (CV PDFs), or local
# dev-only /api/media/local/* URLs.
#
# Usage:
#   ./scripts/export-curated-content.sh <OUTPUT_SQL_PATH> [SOURCE_DATABASE_URL]
#
# Examples:
#   ./scripts/export-curated-content.sh ./altalluq-cms-export.sql "postgresql://omar@/altalluq_dev?host=/var/run/postgresql"
#   DATABASE_URL="postgresql://..." ./scripts/export-curated-content.sh ./altalluq-cms-export.sql
# =============================================================================

set -euo pipefail

if [ "$#" -lt 1 ] || [ "$#" -gt 2 ]; then
  echo "Usage: $0 <output.sql> [source_database_url]" >&2
  exit 2
fi

OUTPUT_FILE="$1"
SOURCE_DB_URL="${2:-${DATABASE_URL:-}}"

if [ -z "$SOURCE_DB_URL" ]; then
  echo "Error: Provide source_database_url as arg 2 or set DATABASE_URL." >&2
  exit 2
fi

if ! command -v psql >/dev/null 2>&1; then
  echo "Error: psql is required on PATH." >&2
  exit 1
fi

# Explicit allow-list ONLY (ordered parent-before-child for non-superuser restore)
ALLOWED_CMS_TABLES=(
  "media_assets"
  "site_settings"
  "content_blocks"
  "timeline_milestones"
  "org_nodes"
  "services"
  "client_entities"
  "projects"
  "project_media"
  "awards"
  "gallery_items"
  "equipment_fleet"
  "news_posts"
)

ALLOWED_SQL_LIST=""
for tbl in "${ALLOWED_CMS_TABLES[@]}"; do
  if [ -n "$ALLOWED_SQL_LIST" ]; then
    ALLOWED_SQL_LIST="${ALLOWED_SQL_LIST}, "
  fi
  ALLOWED_SQL_LIST="${ALLOWED_SQL_LIST}'${tbl}'"
done

psql_query() {
  psql "$SOURCE_DB_URL" --no-psqlrc -v ON_ERROR_STOP=1 -Atq -c "$1" | tr -d '\r'
}

echo "==> Running pre-export allow-list and foreign-key safety checks..."

# 1. Verify all 13 allow-listed tables exist in public schema
MISSING_TABLES=$(psql_query "
  SELECT t.name
  FROM unnest(ARRAY[${ALLOWED_SQL_LIST}]) AS t(name)
  LEFT JOIN information_schema.tables ist
    ON ist.table_schema = 'public' AND ist.table_name = t.name
  WHERE ist.table_name IS NULL;
")
if [ -n "$MISSING_TABLES" ]; then
  echo "Error: Source database is missing expected CMS tables:" >&2
  echo "$MISSING_TABLES" >&2
  exit 1
fi

# 2. Fail closed if ANY allow-listed CMS table has a foreign key pointing outside the allow-list
#    (e.g., if a future migration adds a FK to "user", "inquiries", "audit_logs", etc.)
EXTERNAL_FKS=$(psql_query "
  SELECT tc.table_name || '.' || kcu.column_name || ' -> ' || ccu.table_name || '.' || ccu.column_name
  FROM information_schema.table_constraints AS tc
  JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
   AND tc.table_schema = kcu.table_schema
  JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
   AND ccu.table_schema = tc.table_schema
  WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_schema = 'public'
    AND tc.table_name IN (${ALLOWED_SQL_LIST})
    AND ccu.table_name NOT IN (${ALLOWED_SQL_LIST})
  ORDER BY 1;
")
if [ -n "$EXTERNAL_FKS" ]; then
  echo "SECURITY/INTEGRITY ABORT: Allow-listed CMS table(s) reference non-CMS table(s):" >&2
  echo "$EXTERNAL_FKS" >&2
  echo "Handle those foreign keys explicitly (e.g., NULL out user references) before exporting." >&2
  exit 1
fi
echo "  [OK] Zero foreign keys from allow-listed CMS tables to auth/ops/user tables."

# Write to a secure temp file first, verify, then move atomically to OUTPUT_FILE
TMP_SQL="$(mktemp "${TMPDIR:-/tmp}/altalluq-cms-export.XXXXXX.sql")"
cleanup() {
  rm -f "$TMP_SQL"
}
trap cleanup EXIT
chmod 600 "$TMP_SQL"

EXPORT_UTC="$(date -u '+%Y-%m-%dT%H:%M:%SZ')"

cat > "$TMP_SQL" <<EOF
-- =============================================================================
-- Al-Ta'lluq Golden — Allow-Listed CMS Content Export
-- Generated (UTC): ${EXPORT_UTC}
-- Tables included: media_assets (public non-local only), site_settings,
--   content_blocks, timeline_milestones, org_nodes, services, client_entities,
--   projects, project_media, awards, gallery_items, equipment_fleet, news_posts
-- Tables excluded: user, session, account, verification, two_factor, rate_limit,
--   inquiries, audit_logs, rate_limits, private media_assets, local-only URLs
--
-- Restore into a freshly migrated empty database (pnpm db:migrate) as altalluq_app:
--   psql "\$DATABASE_URL" -v ON_ERROR_STOP=1 -f $(basename "$OUTPUT_FILE")
-- =============================================================================

SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SET check_function_bodies = false;
SET search_path = public;

BEGIN;

-- Fail closed if any allow-listed CMS table already contains rows
DO \$\$
DECLARE
  t text;
  row_count bigint;
BEGIN
  FOREACH t IN ARRAY ARRAY[${ALLOWED_SQL_LIST}]
  LOOP
    EXECUTE format('SELECT count(*) FROM public.%I', t) INTO row_count;
    IF row_count > 0 THEN
      RAISE EXCEPTION 'Refusing to import into non-empty database: public.% already has % row(s). Run against a freshly migrated empty DB.', t, row_count;
    END IF;
  END LOOP;
END
\$\$;

EOF

# Common CTE defining the exact set of exportable public, non-local media IDs
EXPORTABLE_MEDIA_CTE="
  exported_media AS (
    SELECT id
    FROM public.media_assets
    WHERE bucket_visibility = 'public'
      AND public_url IS NOT NULL
      AND public_url NOT LIKE '/api/media/local/%'
  )
"

emit_copy_table() {
  local table_name="$1"
  local columns="$2"
  local select_sql="$3"

  {
    echo "-- Table: public.${table_name}"
    echo "COPY public.${table_name} (${columns}) FROM stdin;"
    psql "$SOURCE_DB_URL" --no-psqlrc -v ON_ERROR_STOP=1 -q \
      -c "COPY (${select_sql}) TO STDOUT" |
      tr -d '\r' # psql on Windows ends lines with CRLF; a real CR inside data is written as "\r"
    echo '\.'
    echo ""
  } >> "$TMP_SQL"
}

echo "==> Exporting 13 allow-listed CMS tables in topological FK order..."

# 1. media_assets (public + non-local ONLY — never private CVs, never /api/media/local/*)
emit_copy_table \
  "media_assets" \
  "id, storage_key, bucket_visibility, public_url, mime_type, width, height, size_bytes, alt_ar, alt_en, source_origin, created_at" \
  "SELECT id, storage_key, bucket_visibility, public_url, mime_type, width, height, size_bytes, alt_ar, alt_en, source_origin, created_at
   FROM public.media_assets
   WHERE bucket_visibility = 'public'
     AND public_url IS NOT NULL
     AND public_url NOT LIKE '/api/media/local/%'
   ORDER BY created_at ASC, id ASC"

# 2. site_settings (null out local/excluded media FKs and keep logo/og placeholder flags consistent)
emit_copy_table \
  "site_settings" \
  "id, active_theme, company_name_ar, company_name_en, cr_number, vat_number, founded_year, address_ar, address_en, po_box, postal_code, phone, whatsapp, fax, email, working_hours_ar, working_hours_en, google_maps_url, map_lat, map_lng, social_links, kpi_overrides, numeral_style, hero_title_ar, hero_title_en, hero_subtitle_ar, hero_subtitle_en, logo_media_id, og_image_media_id, profile_pdf_media_id, show_royal_tribute, show_news_section, show_fleet_section, show_gallery_section, show_project_values, show_admin_nav_link, placeholder_fields, updated_at" \
  "WITH ${EXPORTABLE_MEDIA_CTE}
   SELECT
     s.id, s.active_theme, s.company_name_ar, s.company_name_en, s.cr_number, s.vat_number,
     s.founded_year, s.address_ar, s.address_en, s.po_box, s.postal_code, s.phone, s.whatsapp,
     s.fax, s.email, s.working_hours_ar, s.working_hours_en, s.google_maps_url, s.map_lat,
     s.map_lng, s.social_links, s.kpi_overrides, s.numeral_style, s.hero_title_ar, s.hero_title_en,
     s.hero_subtitle_ar, s.hero_subtitle_en,
     CASE WHEN s.logo_media_id IN (SELECT id FROM exported_media) THEN s.logo_media_id ELSE NULL END AS logo_media_id,
     CASE WHEN s.og_image_media_id IN (SELECT id FROM exported_media) THEN s.og_image_media_id ELSE NULL END AS og_image_media_id,
     CASE WHEN s.profile_pdf_media_id IN (SELECT id FROM exported_media) THEN s.profile_pdf_media_id ELSE NULL END AS profile_pdf_media_id,
     s.show_royal_tribute, s.show_news_section, s.show_fleet_section, s.show_gallery_section,
     s.show_project_values, s.show_admin_nav_link,
     (
       SELECT COALESCE(jsonb_agg(DISTINCT elem), '[]'::jsonb)
       FROM (
         SELECT jsonb_array_elements_text(s.placeholder_fields) AS elem
         UNION
         SELECT 'logo_media_id' WHERE s.logo_media_id IS NULL OR s.logo_media_id NOT IN (SELECT id FROM exported_media)
         UNION
         SELECT 'og_image_media_id' WHERE s.og_image_media_id IS NULL OR s.og_image_media_id NOT IN (SELECT id FROM exported_media)
       ) pf
     ) AS placeholder_fields,
     s.updated_at
   FROM public.site_settings s
   ORDER BY s.id ASC"

# 3. content_blocks
emit_copy_table \
  "content_blocks" \
  "id, section_key, group_name, title_ar, title_en, body_ar, body_en, media_id, sort_order, publication_status, is_placeholder, created_at, updated_at" \
  "WITH ${EXPORTABLE_MEDIA_CTE}
   SELECT
     id, section_key, group_name, title_ar, title_en, body_ar, body_en,
     CASE WHEN media_id IN (SELECT id FROM exported_media) THEN media_id ELSE NULL END AS media_id,
     sort_order, publication_status, is_placeholder, created_at, updated_at
   FROM public.content_blocks
   ORDER BY sort_order ASC, section_key ASC"

# 4. timeline_milestones
emit_copy_table \
  "timeline_milestones" \
  "id, year, title_ar, title_en, description_ar, description_en, sort_order, publication_status, is_placeholder, created_at, updated_at" \
  "SELECT id, year, title_ar, title_en, description_ar, description_en, sort_order, publication_status, is_placeholder, created_at, updated_at
   FROM public.timeline_milestones
   ORDER BY sort_order ASC, year ASC, id ASC"

# 5. org_nodes (recursive topological order: parents strictly before children for non-superuser FK restore)
emit_copy_table \
  "org_nodes" \
  "id, parent_id, title_ar, title_en, department_ar, department_en, sort_order, publication_status, is_placeholder, created_at, updated_at" \
  "WITH RECURSIVE tree AS (
     SELECT n.*, 0 AS depth, ARRAY[n.id] AS visited
     FROM public.org_nodes n
     WHERE n.parent_id IS NULL
     UNION ALL
     SELECT c.*, t.depth + 1 AS depth, t.visited || c.id
     FROM public.org_nodes c
     JOIN tree t ON c.parent_id = t.id
     WHERE NOT (c.id = ANY(t.visited))
   )
   SELECT id, parent_id, title_ar, title_en, department_ar, department_en, sort_order, publication_status, is_placeholder, created_at, updated_at
   FROM tree
   ORDER BY depth ASC, sort_order ASC, id ASC"

# 6. services
emit_copy_table \
  "services" \
  "id, slug, pillar_code, title_ar, title_en, summary_ar, summary_en, description_ar, description_en, capabilities_ar, capabilities_en, icon_key, cover_media_id, sort_order, is_featured, publication_status, is_placeholder, created_at, updated_at" \
  "WITH ${EXPORTABLE_MEDIA_CTE}
   SELECT
     id, slug, pillar_code, title_ar, title_en, summary_ar, summary_en, description_ar, description_en,
     capabilities_ar, capabilities_en, icon_key,
     CASE WHEN cover_media_id IN (SELECT id FROM exported_media) THEN cover_media_id ELSE NULL END AS cover_media_id,
     sort_order, is_featured, publication_status, is_placeholder, created_at, updated_at
   FROM public.services
   ORDER BY sort_order ASC, slug ASC"

# 7. client_entities
emit_copy_table \
  "client_entities" \
  "id, slug, name_ar, name_en, sector, governorate_ar, governorate_en, logo_media_id, sort_order, publication_status, is_placeholder, created_at, updated_at" \
  "WITH ${EXPORTABLE_MEDIA_CTE}
   SELECT
     id, slug, name_ar, name_en, sector, governorate_ar, governorate_en,
     CASE WHEN logo_media_id IN (SELECT id FROM exported_media) THEN logo_media_id ELSE NULL END AS logo_media_id,
     sort_order, publication_status, is_placeholder, created_at, updated_at
   FROM public.client_entities
   ORDER BY sort_order ASC, slug ASC"

# 8. projects
emit_copy_table \
  "projects" \
  "id, slug, reference_code, title_ar, title_en, summary_ar, summary_en, description_ar, description_en, service_id, client_entity_id, governorate_ar, governorate_en, wilayat_ar, wilayat_en, status, progress_pct, contract_value_omr, show_value_publicly, start_date, completion_date, year, source_pages, is_featured, publication_status, is_placeholder, sort_order, created_at, updated_at" \
  "SELECT
     id, slug, reference_code, title_ar, title_en, summary_ar, summary_en, description_ar, description_en,
     service_id, client_entity_id, governorate_ar, governorate_en, wilayat_ar, wilayat_en, status,
     progress_pct, contract_value_omr, show_value_publicly, start_date, completion_date, year,
     source_pages, is_featured, publication_status, is_placeholder, sort_order, created_at, updated_at
   FROM public.projects
   ORDER BY sort_order ASC, slug ASC"

# 9. project_media (ONLY rows referencing exported public non-local media)
emit_copy_table \
  "project_media" \
  "id, project_id, media_id, caption_ar, caption_en, is_cover, sort_order" \
  "WITH ${EXPORTABLE_MEDIA_CTE}
   SELECT id, project_id, media_id, caption_ar, caption_en, is_cover, sort_order
   FROM public.project_media
   WHERE media_id IN (SELECT id FROM exported_media)
   ORDER BY project_id ASC, sort_order ASC, id ASC"

# 10. awards
emit_copy_table \
  "awards" \
  "id, slug, category, title_ar, title_en, issuer_ar, issuer_en, summary_ar, summary_en, award_year, client_entity_id, media_id, sort_order, publication_status, is_placeholder, created_at, updated_at" \
  "WITH ${EXPORTABLE_MEDIA_CTE}
   SELECT
     id, slug, category, title_ar, title_en, issuer_ar, issuer_en, summary_ar, summary_en,
     award_year, client_entity_id,
     CASE WHEN media_id IN (SELECT id FROM exported_media) THEN media_id ELSE NULL END AS media_id,
     sort_order, publication_status, is_placeholder, created_at, updated_at
   FROM public.awards
   ORDER BY sort_order ASC, slug ASC"

# 11. gallery_items (ONLY rows referencing exported public non-local media)
emit_copy_table \
  "gallery_items" \
  "id, media_id, project_id, category, title_ar, title_en, caption_ar, caption_en, sort_order, publication_status, is_placeholder, created_at, updated_at" \
  "WITH ${EXPORTABLE_MEDIA_CTE}
   SELECT
     id, media_id, project_id, category, title_ar, title_en, caption_ar, caption_en,
     sort_order, publication_status, is_placeholder, created_at, updated_at
   FROM public.gallery_items
   WHERE media_id IN (SELECT id FROM exported_media)
   ORDER BY sort_order ASC, id ASC"

# 12. equipment_fleet
emit_copy_table \
  "equipment_fleet" \
  "id, name_ar, name_en, category_ar, category_en, capacity_spec_ar, capacity_spec_en, model_year, ownership, quantity, sort_order, publication_status, is_placeholder, created_at, updated_at" \
  "SELECT
     id, name_ar, name_en, category_ar, category_en, capacity_spec_ar, capacity_spec_en,
     model_year, ownership, quantity, sort_order, publication_status, is_placeholder, created_at, updated_at
   FROM public.equipment_fleet
   ORDER BY sort_order ASC, id ASC"

# 13. news_posts
emit_copy_table \
  "news_posts" \
  "id, slug, title_ar, title_en, excerpt_ar, excerpt_en, body_ar, body_en, cover_media_id, published_at, publication_status, is_placeholder, created_at, updated_at" \
  "WITH ${EXPORTABLE_MEDIA_CTE}
   SELECT
     id, slug, title_ar, title_en, excerpt_ar, excerpt_en, body_ar, body_en,
     CASE WHEN cover_media_id IN (SELECT id FROM exported_media) THEN cover_media_id ELSE NULL END AS cover_media_id,
     published_at, publication_status, is_placeholder, created_at, updated_at
   FROM public.news_posts
   ORDER BY created_at ASC, slug ASC"

cat >> "$TMP_SQL" <<'EOF'
COMMIT;
EOF

echo "==> Running post-export static safety checks..."

# Ensure zero forbidden tables appear in any COPY statement
if grep -E '^COPY public\.("?user"?|session|account|verification|two_factor|rate_limit|inquiries|audit_logs|rate_limits)\b' "$TMP_SQL" >/dev/null; then
  echo "SECURITY ABORT: Forbidden auth/ops/PII table detected in generated export!" >&2
  exit 1
fi

# Ensure zero local-dev /api/media/local/ URLs leaked into the export
if grep -F '/api/media/local/' "$TMP_SQL" >/dev/null; then
  echo "INTEGRITY ABORT: Local-dev '/api/media/local/' URL detected in generated export!" >&2
  exit 1
fi

# Ensure every exported media_assets row has bucket_visibility = 'public'
if awk '
  /^COPY public\.media_assets / { in_media=1; next }
  /^\\\.$/ { in_media=0; next }
  in_media && /\tprivate\t/ { exit 1 }
' "$TMP_SQL"; then
  :
else
  echo "SECURITY ABORT: Private media_assets row detected in generated export!" >&2
  exit 1
fi

# Ensure org_nodes export did not silently drop any cyclic/orphaned rows
SRC_ORG_COUNT="$(psql_query "SELECT count(*) FROM public.org_nodes;")"
EXP_ORG_COUNT="$(awk '
  /^COPY public\.org_nodes / { in_org=1; next }
  /^\\\.$/ { in_org=0; next }
  in_org { c++ }
  END { print c + 0 }
' "$TMP_SQL")"
if [ "$SRC_ORG_COUNT" != "$EXP_ORG_COUNT" ]; then
  echo "INTEGRITY ABORT: org_nodes count mismatch (source=${SRC_ORG_COUNT}, exported=${EXP_ORG_COUNT}). Check for parent_id cycles." >&2
  exit 1
fi

mkdir -p "$(dirname "$OUTPUT_FILE")"
mv "$TMP_SQL" "$OUTPUT_FILE"
trap - EXIT

echo "  [OK] Verified zero auth/user/session/inquiry/CV/audit/rate-limit/local-media data."
echo ""
echo "==> Export summary written to: ${OUTPUT_FILE}"
for tbl in "${ALLOWED_CMS_TABLES[@]}"; do
  CNT="$(awk -v target="COPY public.${tbl} " '
    index($0, target) == 1 { in_tbl=1; next }
    /^\\\.$/ { in_tbl=0; next }
    in_tbl { c++ }
    END { print c + 0 }
  ' "$OUTPUT_FILE")"
  printf "  %-22s %6s rows\n" "$tbl" "$CNT"
done

OMITTED_LOCAL_MEDIA="$(psql_query "SELECT count(*) FROM public.media_assets WHERE bucket_visibility = 'public' AND public_url LIKE '/api/media/local/%';")"
OMITTED_PRIVATE_MEDIA="$(psql_query "SELECT count(*) FROM public.media_assets WHERE bucket_visibility = 'private';")"
OMITTED_GALLERY="$(psql_query "SELECT count(*) FROM public.gallery_items g JOIN public.media_assets m ON m.id = g.media_id WHERE m.bucket_visibility <> 'public' OR m.public_url LIKE '/api/media/local/%';")"

echo ""
echo "Intentionally omitted (not exported):"
echo "  - Private media_assets (CVs):        ${OMITTED_PRIVATE_MEDIA}"
echo "  - Local-dev media (/api/media/local): ${OMITTED_LOCAL_MEDIA} (upload curated photos + approved logo/OG to R2 via /admin/media in Step 3.5)"
echo "  - Local-only gallery_items:          ${OMITTED_GALLERY}"
echo "  - Auth/PII/ops tables:               user, session, account, verification, two_factor, rate_limit, inquiries, audit_logs, rate_limits"
