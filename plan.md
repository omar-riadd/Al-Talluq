# Al-Ta'lluq Golden Trad. & Cont. Est. — Website Architecture & Execution Plan

> Based on full page-by-page verification of all 114 pages in [content.md](file:///home/omar/Projects/Al-Ta'lluq/content.md) (`site-data/pages/page-001.jpg`–`page-114.jpg`) and technical analysis of [`design-1.html`](file:///home/omar/Projects/Al-Ta'lluq/design-1.html) through [`design-4.html`](file:///home/omar/Projects/Al-Ta'lluq/design-4.html).
> No company information has been invented; every unverified or conflicting detail is flagged for client sign-off.

---

## 1. Company Summary & Target Visitors

### Verified Company Profile (from `content.md`)
- **Legal Name (Arabic):** مؤسسة التألق الذهبية للتجارة والمقاولات *(pp. 1, 7, 38–114)*
- **Legal Name (English):** Al-Ta'lluq Golden Trad. & Cont. Est. *(pp. 1, 45, 71, 83, 99)*
- **Commercial Registration (C.R. / س.ت):** `1066362` *(verified across official stamps and work orders on pp. 39, 49, 50, 55, 64, 71, 72, 79–80, 83, 86, 89, 92–93, 99, 102–103, 114)*
- **Year Established:** `2000` *(p. 9, p. 13 Arabic)*
- **Headquarters:** Al-Hasilah (`الحصيلة`), Salalah, Dhofar Governorate, Sultanate of Oman — P.O. Box `98` *(note: p. 90 typo `95` `[CHECK]`)*, Postal Code `215` *(pp. 39, 45, 47, 77–78, 92–93, 103)*
- **Primary Phone:** `+968 92244228` *(pp. 45, 47, 72, 77–78, 103)* | **Fax:** `23294645` *(p. 103 — `[CHECK]` confirm if still active)*
- **Authorized Signatory / Partner:** Musallam bin Ali Mohammed Kashoob (`مسلم بن علي محمد كشوب`, `المفوض بالتوقيع` / `شريك مفوض`) *(pp. 54–55, 63–64, 81–89, 92–93, 97–103, 114)*
- **Development Milestones *(p. 13)*:**
  - **2000:** Founded — general construction and contracting services.
  - **2013:** Expanded into general supplies and building materials trading.
  - **2020:** Expanded into public utility contracting.
  - **2023:** Expanded into sewage plants and network extensions.
  - **2025:** Expanded into construction and maintenance of water and sewage networks.
- **Proven Business Capabilities (profile overview + official contracts):**
  While the brochure index (p. 17) lists 3 headline pillars (**General Construction**, **Landscaping**, **General Supplies**), the 75+ pages of official government awards and contracts (pp. 38–114) prove **6 active operational lines**:
  1. **General Construction & Building Rehabilitation** (government residences, schools, health centers, fish markets, housing units, building maintenance)
  2. **Civil Infrastructure, Roads & Water/Stormwater/Sewage Works** (interlock paving, walkways, stormwater drainage connections, water & sewage networks)
  3. **Landscaping, Urban Beautification & Environmental Works** (public parks, commercial area beautification, soft/hard landscaping maintenance, Green Belt enclosures, invasive Mesquite & Parthenium eradication)
  4. **General Trading & Supplies** (building materials, modular portable rooms/capsules, water pumps, agricultural inputs)
  5. **Municipal Cleaning, Facilities Management & Field Manpower Supply** (multi-year residential, beach, and government-building cleaning and field-team contracts)
  6. **Heavy Equipment & Vehicle Recovery Rental** (5,000-gal vacuum tankers, loaders, light/heavy recovery trucks across Dhofar wilayats — pp. 63–65)
- **Verified Government Track Record:**
  **38 deduplicated government projects/contracts** cataloged (**32 backed by official scanned award letters/work orders/contracts** + **6 table-only rows on p. 75 `[CHECK]`**) spanning **5 Omani governorates** (Dhofar, Muscat, Al-Wusta, North Al Batinah, South Al Sharqiyah) for **10+ public entities**, including Dhofar Municipality, Muscat Municipality (532,937 OMR Seeb / Al-Khoudh 6th beautification, Dec 2024 — p. 72), Office of the Governor of Dhofar (332,756.100 OMR Sadah Wali Residence, Mar 2025 — p. 73), Ministry of Agricultural, Fisheries Wealth & Water Resources, Ministry of Education, Diwan of Royal Court / Sohar Municipality, Environment Authority, Ministry of Health, Ministry of Interior (Al-Wusta Municipality), Ministry of Housing, Ministry of Tourism, Ministry of Social Development, and Public Authority for Craft Industries.

### Target Visitors
1. **Omani Government Tender & Pre-Qualification Officers** (ministries, municipalities, governorate offices, Diwan) — verify legitimacy (C.R., track record, multi-governorate delivery, completion history, HSE compliance) and download an up-to-date profile.
2. **Private Developers & Main Contractors** — evaluate capabilities for turnkey construction, civil works, landscaping, manpower, equipment rental, or materials supply, and submit RFQs.
3. **Suppliers, Subcontractors & Equipment Vendors** — register as approved vendors via the online vendor form.
4. **Prospective Employees** (engineers, foremen, technicians, admins) — review the company structure and submit applications.
5. **Existing Institutional Clients** — quick access to verified contact details, office location, and project updates.

---

## 2. Sitemap & Features

### Public Website Sitemap (Bilingual `/ar/...` and `/en/...`; `/` redirects to `/ar`)
Every page pulls structured content from PostgreSQL so both pre-launch placeholder replacement (M6) and post-launch updates never require code changes.

| Route | Purpose | Key Modules / Data Sources |
|---|---|---|
| `/` | **Home** | Hero (theme-adaptive), Dynamic KPI Strip (computed from DB with optional admin overrides), Company Intro, Core Services Grid, Featured Projects (status filter + modal & link to detail page), Government Entities / Clients Strip, Latest News (auto-hidden if 0 published posts), Contact & 3-Tab Inquiry Form |
| `/about` | **About Us** | Introduction & Overview (pp. 7, 9), Mission & Vision (p. 11), Interactive 2000–2025 Timeline (p. 13), Organizational Structure Chart (p. 15), HSE & Quality Commitment, Optional Oman Royal Tribute toggle (p. 3) |
| `/services` & `/services/[slug]` | **Services & Fleet** | Full breakdown of the 3 headline pillars (or expanded 6 divisions once client confirms), related published projects per service, and Equipment/Fleet Capabilities section |
| `/projects` & `/projects/[slug]` | **Projects & Track Record** | Filterable portfolio by Service/Category, Governorate, Client Entity, Year, and Status (`preparation` / `ongoing` / `paused` / `completed`); toggleable Card Grid & Engineering Register Table (upgraded from p. 75); individual project detail pages with gallery & verified metadata |
| `/credentials` | **Clients, Awards & Credentials** | Directory of Omani ministries/municipalities served (`client_entities`), official **Awards, Certifications & Classifications** (`awards`), C.R. & compliance badges, and optional downloadable sanitized Company Profile PDF *(no raw unredacted contracts)* |
| `/gallery` | **Photo Gallery** | Categorized public project & field photography (`gallery_items`), auto-hiding or showing clearly marked placeholder frames until client supplies verified photos (`show_gallery_section`) |
| `/news` & `/news/[slug]` | **News & Updates** | Real company announcements and new project awards *(section automatically hidden from nav & home until real posts are published — zero fake "مثال" posts)* |
| `/contact` | **Contact & Inquiries** | Verified Salalah (Al-Hasilah) address, interactive map, click-to-call / WhatsApp / official email, working hours, and 3-tab form: **Request a Quote**, **Vendor Registration**, **Careers (with <= 4 MB PDF CV upload + explicit Oman PDPL cross-border consent checkbox)** |
| `/privacy` | **Privacy Policy (Oman PDPL)** | Bilingual editable policy (`content_blocks`) disclosing Oman PDPL (Royal Decree 6/2022 & MD 34/2024) data use, EU cloud sub-processors (Vercel, Neon EU, Cloudflare R2 EU, Resend), 12-month CV retention, and data-subject erasure contact |
| `/admin/*` | **Admin Panel (Confirmed)** | Unprefixed, Better Auth + 2FA protected CMS & Inquiry Inbox (`admin` / `editor` roles) managing services, projects, awards, clients, gallery, company details, media, inquiries, and active theme (`tech-stack.md`) |

### Core Architectural Features
- **Strict Design-Layer Separation:** A shared headless Data & Domain Layer feeds a thin **Theme Presentation Layer** (`themes/design-1` … `themes/design-4` + CSS token sheet `data-theme="design-N"`, defaulting to `design-1` until client selects in M6). All routes, forms, filters, dialogs, and API calls stay identical regardless of chosen design.
- **Placeholder-First Editability (Zero-Code Growth):** Unconfirmed details (official email, real photos, vector logo, fleet list, working hours, social links, table-only p. 75 projects) are seeded as clearly flagged editable records (`is_placeholder = TRUE` / `publication_status = 'draft'`), tracked in `/admin`, and replaced through `/admin` with zero code changes.
- **Dynamic KPIs:** Homepage counters (years since `2000`, total published projects, governorates served, client entities, fleet units) are calculated from real database records, with optional `site_settings.kpi_overrides`—eliminating the hardcoded fake numbers (`28` fleet, `6` services) found in `design-1..4.html`.
- **Privacy-First Credential Handling:** `publication_status` (`draft | published | private`), `show_value_publicly`, and isolated public/private R2 buckets ensure `draft`/`private` records, confidential contract terms, personal Civil IDs (p. 103), personal emails (pp. 49, 103), MOF Beneficiary IDs (pp. 79–80), applicant CVs, and handwritten signatures are never exposed publicly.

---

## 3. Tech Stack (Locked in `tech-stack.md`)

> Single TypeScript application serving the public bilingual site (`/ar`, `/en`), the confirmed `/admin` panel, and server logic.

| Layer | Locked Choice (`tech-stack.md`) | Role & Rationale |
|---|---|---|
| **Language & Runtime** | **TypeScript (strict mode)** + SQL + CSS on **Node.js 24 LTS** | Shared end-to-end types across DB, Server Actions, Route Handlers, and UI. |
| **Framework & UI** | **Next.js 16 (App Router, `>=16.5.2`)** + **React 19** | SSR/caching for bilingual SEO, Server Actions for `/admin` mutations, Route Handlers for HTTP endpoints. |
| **Package Manager** | **`pnpm`** (commit `pnpm-lock.yaml`) | Fast, strict dependency resolution and reproducible builds. |
| **Styling & Admin UI** | **Tailwind CSS v4** (CSS custom properties) + **`shadcn/ui`** (admin) | Logical CSS properties (`ms-*`, `pe-*`, `text-start`) for RTL/LTR, tokenized `data-theme="design-1..4"` public themes, accessible `/admin` components. |
| **Internationalization** | **`next-intl`** | `/ar` (default RTL) and `/en` (LTR) routes, `hreflang` SEO, localized OMR/date formatting; `/admin` & `/api` excluded from locale prefixing. |
| **Forms & Validation** | **React Hook Form + Zod** (validated on the server for every input) | Single schema source for client forms, Admin Server Actions, Route Handlers, and env validation. |
| **Database & ORM** | **PostgreSQL (Neon, `aws-eu-central-1` Frankfurt)** + **Drizzle ORM + Drizzle Kit** | Relational integrity, pooled runtime + direct migration connections, EU GDPR-grade adequacy for Oman PDPL, clean SQL migrations. |
| **Authentication** | **Better Auth** (email + password, no public sign-up, **2FA for admins**, DB `rateLimit`) | Self-contained session/RBAC/TOTP-2FA authentication stored in PostgreSQL; `admin` and `editor` roles checked on the server for every action. |
| **Media & Storage** | **Cloudflare R2 (EU jurisdiction; public + private buckets)** + **`sharp`** + `next/image` | WebP/AVIF conversion & EXIF stripping (replaces multi-MB inline base64 blobs); private EU bucket protects career CVs. |
| **Email & Anti-Spam** | **Resend** + **Cloudflare Turnstile** + Two-layer rate limiting (Vercel Firewall + Neon PostgreSQL) | Reliable transactional notifications on new inquiries with edge + DB serverless-safe abuse protection and zero extra vendors. |
| **Quality & Testing** | **ESLint + Prettier**, **Vitest** (logic), **Playwright** (both locales) | Automated typecheck, lint, unit/integration, and bilingual E2E verification. |
| **CI, Hosting & Repo** | **GitHub Actions**, **Vercel (Pro plan, `fra1` Frankfurt)**, **Private GitHub repo** | Co-located with Neon EU (<5 ms DB latency) with global/MENA Edge CDN & Vercel Firewall; hosting/service costs confirmed with client before M7 deployment. |

---

## 4. Database Schema (PostgreSQL / Drizzle ORM)

All translatable content uses explicit `_ar` and `_en` columns for predictable querying, indexing, and editorial completeness tracking. Every CMS entity supports **`publication_status` (`'draft' | 'published' | 'private'`)** (guaranteeing private and draft items never reach the public site per `tech-stack.md`) and **`is_placeholder`** (tracking editable placeholders seeded prior to the client's M6 details file).

> **Client-v2 Schema Sync (Migration `0002_v2_vat_and_service_capabilities.sql`, 2026-12-28):** Added nullable `site_settings.vat_number` (`OM1100181500`) and `services.capabilities_ar` / `services.capabilities_en` (`JSONB NOT NULL DEFAULT '[]'`). Per approved v2 decision #5, no `team_members` table is added (only the General Manager's message is published via `content_blocks`). See `changes.md` for full v1→v2 delta.

```sql
-- =====================================================================
-- A. Better Auth Core + Two-Factor + DB Rate-Limit Tables (Drizzle)
--    IDs use TEXT to match Better Auth defaults consistently.
-- =====================================================================
"user" (
  id                 TEXT PRIMARY KEY,
  name               TEXT NOT NULL,
  email              TEXT NOT NULL UNIQUE,
  email_verified     BOOLEAN NOT NULL DEFAULT FALSE,
  image              TEXT,
  role               TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('admin','editor')),
  two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

"session" (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  token       TEXT NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  ip_address  TEXT,
  user_agent  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

"account" (
  id                       TEXT PRIMARY KEY,
  user_id                  TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  account_id               TEXT NOT NULL,
  provider_id              TEXT NOT NULL, -- 'credential'
  password                 TEXT,          -- Better Auth salted hash
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

"verification" (
  id          TEXT PRIMARY KEY,
  identifier  TEXT NOT NULL,
  value       TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

two_factor (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL UNIQUE REFERENCES "user"(id) ON DELETE CASCADE,
  secret       TEXT NOT NULL, -- encrypted TOTP secret
  backup_codes TEXT NOT NULL  -- encrypted/hashed backup codes
);

-- Better Auth native rate limiter (storage: "database"; generated via Better Auth CLI)
rate_limit (
  id           TEXT PRIMARY KEY,
  key          TEXT NOT NULL,
  count        INT NOT NULL,
  last_request BIGINT NOT NULL
);

-- =====================================================================
-- B. Media Library (Strict Public vs Private R2 Bucket Separation)
-- =====================================================================
media_assets (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_key       TEXT NOT NULL UNIQUE,
  bucket_visibility TEXT NOT NULL DEFAULT 'public'
                    CHECK (bucket_visibility IN ('public','private')),
  public_url        TEXT, -- MUST be NULL when bucket_visibility = 'private'
  mime_type         TEXT NOT NULL,
  width             INT,
  height            INT,
  size_bytes        INT NOT NULL,
  alt_ar            TEXT NOT NULL DEFAULT '',
  alt_en            TEXT NOT NULL DEFAULT '',
  source_origin     TEXT NOT NULL DEFAULT 'company'
                    CHECK (source_origin IN ('company','placeholder','document','attachment')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (bucket_visibility = 'private' AND public_url IS NULL) OR
    (bucket_visibility = 'public'  AND public_url IS NOT NULL)
  )
);

-- =====================================================================
-- C. Global Company Details, Feature Flags & Active Design Theme
-- =====================================================================
site_settings (
  id                   SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  active_theme         TEXT NOT NULL DEFAULT 'design-1'
                       CHECK (active_theme IN ('design-1','design-2','design-3','design-4')),
  company_name_ar      TEXT NOT NULL,
  company_name_en      TEXT NOT NULL,
  cr_number            TEXT NOT NULL,
  founded_year         SMALLINT NOT NULL DEFAULT 2000,
  address_ar           TEXT NOT NULL,
  address_en           TEXT NOT NULL,
  po_box               TEXT,
  postal_code          TEXT,
  phone                TEXT NOT NULL,
  whatsapp             TEXT,
  fax                  TEXT,
  email                TEXT NOT NULL,
  working_hours_ar     TEXT,
  working_hours_en     TEXT,
  google_maps_url      TEXT,
  map_lat              NUMERIC(9,6),
  map_lng              NUMERIC(9,6),
  social_links         JSONB NOT NULL DEFAULT '{}'::jsonb, -- { instagram, linkedin, x }
  kpi_overrides        JSONB NOT NULL DEFAULT '{}'::jsonb, -- optional manual overrides
  numeral_style        TEXT NOT NULL DEFAULT 'western'
                       CHECK (numeral_style IN ('western','arabic_indic')),
  hero_title_ar        TEXT NOT NULL,
  hero_title_en        TEXT NOT NULL,
  hero_subtitle_ar     TEXT,
  hero_subtitle_en     TEXT,
  logo_media_id        UUID REFERENCES media_assets(id) ON DELETE SET NULL,
  og_image_media_id    UUID REFERENCES media_assets(id) ON DELETE SET NULL,
  profile_pdf_media_id UUID REFERENCES media_assets(id) ON DELETE SET NULL,
  show_royal_tribute   BOOLEAN NOT NULL DEFAULT FALSE,
  show_news_section    BOOLEAN NOT NULL DEFAULT FALSE,
  show_fleet_section   BOOLEAN NOT NULL DEFAULT TRUE,
  show_gallery_section BOOLEAN NOT NULL DEFAULT TRUE,
  show_project_values  BOOLEAN NOT NULL DEFAULT FALSE,
  show_admin_nav_link  BOOLEAN NOT NULL DEFAULT FALSE,
  placeholder_fields   JSONB NOT NULL DEFAULT '[]'::jsonb, -- tracks unconfirmed fields until M6
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- D. Editable CMS Entities (Draft / Published / Private + Placeholder)
-- =====================================================================
content_blocks (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key        TEXT NOT NULL UNIQUE, -- 'intro','about','mission_vision','hse_policy','value_1'...
  group_name         TEXT NOT NULL,        -- 'about' | 'values' | 'home' | 'legal'
  title_ar           TEXT NOT NULL,
  title_en           TEXT NOT NULL,
  body_ar            TEXT NOT NULL,
  body_en            TEXT NOT NULL,
  media_id           UUID REFERENCES media_assets(id) ON DELETE SET NULL,
  sort_order         INT NOT NULL DEFAULT 0,
  publication_status TEXT NOT NULL DEFAULT 'published'
                     CHECK (publication_status IN ('draft','published','private')),
  is_placeholder     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

timeline_milestones (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  year               SMALLINT NOT NULL,
  title_ar           TEXT NOT NULL,
  title_en           TEXT NOT NULL,
  description_ar     TEXT NOT NULL,
  description_en     TEXT NOT NULL,
  sort_order         INT NOT NULL DEFAULT 0,
  publication_status TEXT NOT NULL DEFAULT 'published'
                     CHECK (publication_status IN ('draft','published','private')),
  is_placeholder     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

org_nodes (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id          UUID REFERENCES org_nodes(id) ON DELETE SET NULL,
  title_ar           TEXT NOT NULL,
  title_en           TEXT NOT NULL,
  department_ar      TEXT,
  department_en      TEXT,
  sort_order         INT NOT NULL DEFAULT 0,
  publication_status TEXT NOT NULL DEFAULT 'published'
                     CHECK (publication_status IN ('draft','published','private')),
  is_placeholder     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

services (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug               TEXT NOT NULL UNIQUE, -- ASCII kebab-case
  pillar_code        TEXT NOT NULL,        -- 'construction'|'landscaping'|'supplies'|'infrastructure'|'fm_cleaning'|'equipment'
  title_ar           TEXT NOT NULL,
  title_en           TEXT NOT NULL,
  summary_ar         TEXT NOT NULL,
  summary_en         TEXT NOT NULL,
  description_ar     TEXT NOT NULL DEFAULT '',
  description_en     TEXT NOT NULL DEFAULT '',
  icon_key           TEXT,
  cover_media_id     UUID REFERENCES media_assets(id) ON DELETE SET NULL,
  sort_order         INT NOT NULL DEFAULT 0,
  is_featured        BOOLEAN NOT NULL DEFAULT TRUE,
  publication_status TEXT NOT NULL DEFAULT 'published'
                     CHECK (publication_status IN ('draft','published','private')),
  is_placeholder     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

client_entities (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug               TEXT NOT NULL UNIQUE,
  name_ar            TEXT NOT NULL,
  name_en            TEXT NOT NULL,
  sector             TEXT NOT NULL DEFAULT 'government'
                     CHECK (sector IN ('government','semi_government','private')),
  governorate_ar     TEXT,
  governorate_en     TEXT,
  logo_media_id      UUID REFERENCES media_assets(id) ON DELETE SET NULL,
  sort_order         INT NOT NULL DEFAULT 0,
  publication_status TEXT NOT NULL DEFAULT 'published'
                     CHECK (publication_status IN ('draft','published','private')),
  is_placeholder     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

projects (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                TEXT NOT NULL UNIQUE, -- ASCII kebab-case
  reference_code      TEXT,                 -- e.g. 'PRE/24/157', 'DGB/071/24', '2024/5'
  title_ar            TEXT NOT NULL,
  title_en            TEXT NOT NULL,
  summary_ar          TEXT NOT NULL DEFAULT '',
  summary_en          TEXT NOT NULL DEFAULT '',
  description_ar      TEXT NOT NULL DEFAULT '',
  description_en      TEXT NOT NULL DEFAULT '',
  service_id          UUID REFERENCES services(id) ON DELETE SET NULL,
  client_entity_id    UUID REFERENCES client_entities(id) ON DELETE SET NULL,
  governorate_ar      TEXT NOT NULL,
  governorate_en      TEXT NOT NULL,
  wilayat_ar          TEXT,
  wilayat_en          TEXT,
  status              TEXT NOT NULL DEFAULT 'completed'
                      CHECK (status IN ('preparation','ongoing','paused','completed')),
  progress_pct        SMALLINT NOT NULL DEFAULT 100 CHECK (progress_pct BETWEEN 0 AND 100),
  contract_value_omr  NUMERIC(12,3),        -- OMR uses 3 decimal places (baisas)
  show_value_publicly BOOLEAN NOT NULL DEFAULT FALSE,
  start_date          DATE,
  completion_date     DATE,
  year                SMALLINT,
  source_pages        TEXT,                 -- internal traceability ONLY (never exposed in public DTO)
  is_featured         BOOLEAN NOT NULL DEFAULT FALSE,
  publication_status  TEXT NOT NULL DEFAULT 'draft'
                      CHECK (publication_status IN ('draft','published','private')),
  is_placeholder      BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order          INT NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

project_media (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  media_id    UUID NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
  caption_ar  TEXT NOT NULL DEFAULT '',
  caption_en  TEXT NOT NULL DEFAULT '',
  is_cover    BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order  INT NOT NULL DEFAULT 0
);

-- Awards, certifications, classifications & official accolades (required by tech-stack.md)
awards (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug               TEXT NOT NULL UNIQUE,
  category           TEXT NOT NULL DEFAULT 'award'
                     CHECK (category IN ('award','certification','classification','appreciation')),
  title_ar           TEXT NOT NULL,
  title_en           TEXT NOT NULL,
  issuer_ar          TEXT NOT NULL,
  issuer_en          TEXT NOT NULL,
  summary_ar         TEXT NOT NULL DEFAULT '',
  summary_en         TEXT NOT NULL DEFAULT '',
  award_year         SMALLINT,
  client_entity_id   UUID REFERENCES client_entities(id) ON DELETE SET NULL,
  media_id           UUID REFERENCES media_assets(id) ON DELETE SET NULL,
  sort_order         INT NOT NULL DEFAULT 0,
  publication_status TEXT NOT NULL DEFAULT 'draft'
                     CHECK (publication_status IN ('draft','published','private')),
  is_placeholder     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Curated public photography gallery (required by tech-stack.md)
gallery_items (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  media_id           UUID NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
  project_id         UUID REFERENCES projects(id) ON DELETE SET NULL,
  category           TEXT NOT NULL DEFAULT 'general'
                     CHECK (category IN ('construction','landscaping','supplies','infrastructure','fleet','general')),
  title_ar           TEXT NOT NULL,
  title_en           TEXT NOT NULL,
  caption_ar         TEXT NOT NULL DEFAULT '',
  caption_en         TEXT NOT NULL DEFAULT '',
  sort_order         INT NOT NULL DEFAULT 0,
  publication_status TEXT NOT NULL DEFAULT 'draft'
                     CHECK (publication_status IN ('draft','published','private')),
  is_placeholder     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

equipment_fleet (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar            TEXT NOT NULL,
  name_en            TEXT NOT NULL,
  category_ar        TEXT,
  category_en        TEXT,
  capacity_spec_ar   TEXT, -- e.g. '5000 جالون' / '1200 كغم'
  capacity_spec_en   TEXT,
  model_year         SMALLINT,
  ownership          TEXT NOT NULL DEFAULT 'owned' CHECK (ownership IN ('owned','rented')),
  quantity           INT NOT NULL DEFAULT 1,
  sort_order         INT NOT NULL DEFAULT 0,
  publication_status TEXT NOT NULL DEFAULT 'draft'
                     CHECK (publication_status IN ('draft','published','private')),
  is_placeholder     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

news_posts (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug               TEXT NOT NULL UNIQUE,
  title_ar           TEXT NOT NULL,
  title_en           TEXT NOT NULL,
  excerpt_ar         TEXT NOT NULL DEFAULT '',
  excerpt_en         TEXT NOT NULL DEFAULT '',
  body_ar            TEXT NOT NULL,
  body_en            TEXT NOT NULL,
  cover_media_id     UUID REFERENCES media_assets(id) ON DELETE SET NULL,
  published_at       TIMESTAMPTZ,
  publication_status TEXT NOT NULL DEFAULT 'draft'
                     CHECK (publication_status IN ('draft','published','private')),
  is_placeholder     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- E. Website Inquiries, Audit Trail & Serverless Rate Limiting
-- =====================================================================
inquiries (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_type        TEXT NOT NULL CHECK (inquiry_type IN ('quote','vendor','career','general')),
  locale              TEXT NOT NULL DEFAULT 'ar' CHECK (locale IN ('ar','en')),
  full_name           TEXT NOT NULL,
  company_name        TEXT,
  phone               TEXT,
  email               TEXT,
  service_id          UUID REFERENCES services(id) ON DELETE SET NULL,
  subject_or_category TEXT, -- Vendor specialty / Career target role / Quote scope summary
  extra_fields        JSONB NOT NULL DEFAULT '{}'::jsonb,
  message             TEXT NOT NULL,
  attachment_media_id UUID REFERENCES media_assets(id) ON DELETE SET NULL,
  consent_accepted_at TIMESTAMPTZ NOT NULL, -- Oman PDPL explicit cross-border consent timestamp
  consent_version     TEXT NOT NULL,        -- e.g. 'v1.0' matching /privacy disclosure version
  status              TEXT NOT NULL DEFAULT 'new'
                      CHECK (status IN ('new','in_review','replied','archived')),
  internal_notes      TEXT NOT NULL DEFAULT '',
  ip_hash             TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

audit_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  action      TEXT NOT NULL, -- 'create'|'update'|'delete'|'publish'|'login'|'theme_change'|'export_csv'|'download_cv'|'pdpl_erasure'
  entity_type TEXT NOT NULL,
  entity_id   TEXT,
  summary     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Serverless-safe sliding-window rate limits for /api/inquiries (Vercel Functions + Neon)
-- (Auth routes use Better Auth's native `rate_limit` table with storage: "database".)
rate_limits (
  key           TEXT PRIMARY KEY, -- e.g. 'inquiry:<ip_hash>'
  window_start  TIMESTAMPTZ NOT NULL,
  request_count INT NOT NULL DEFAULT 1,
  expires_at    TIMESTAMPTZ NOT NULL
);

-- =====================================================================
-- F. Key Indexes & Constraints
-- =====================================================================
CREATE INDEX idx_projects_pub_featured ON projects(publication_status, is_featured, sort_order);
CREATE INDEX idx_projects_filters      ON projects(service_id, client_entity_id, year, status);
CREATE INDEX idx_project_media_order   ON project_media(project_id, sort_order);
CREATE UNIQUE INDEX uq_project_cover   ON project_media(project_id) WHERE is_cover = TRUE;
CREATE INDEX idx_awards_pub_order      ON awards(publication_status, sort_order);
CREATE INDEX idx_gallery_pub_cat       ON gallery_items(publication_status, category, sort_order);
CREATE INDEX idx_news_pub_date         ON news_posts(publication_status, published_at DESC);
CREATE INDEX idx_inquiries_inbox       ON inquiries(status, inquiry_type, created_at DESC);
CREATE INDEX idx_audit_entity          ON audit_logs(entity_type, entity_id, created_at DESC);
CREATE INDEX idx_audit_user            ON audit_logs(user_id, created_at DESC);
CREATE INDEX idx_rate_limits_expires   ON rate_limits(expires_at);
```

*Note on Omani Rial precision:* `NUMERIC(12,3)` is deliberately chosen because OMR uses **3 decimal places** (1 OMR = 1,000 baisas, e.g. `332,756.100`, `77,326.150`, `34,832.480`).

---

## 5. Arabic (RTL) & English Support

- **Default Language, Routing & Exclusions (`next-intl`):** Arabic (`ar`, `dir="rtl"`) is the primary locale at `/ar` (matching Omani government & local visitors) with full English (`en`, `dir="ltr"`) parity at `/en`. Visiting `/` redirects to `/ar` by default (`localePrefix: 'always'`). The `next-intl` request middleware/proxy **explicitly excludes `/admin`, `/api`, and static assets** so `/admin` stays at a single clean URL with its own internal language toggle.
- **Shared ASCII Slugs:** All dynamic routes (`services`, `projects`, `news`) use URL-safe ASCII kebab-case slugs (e.g., `/ar/projects/seeb-commercial-beautification` ↔ `/en/projects/seeb-commercial-beautification`) so switching languages preserves the exact page 1-to-1 without percent-encoded Arabic URLs.
- **Logical CSS Only:** All layouts use CSS Logical Properties (`margin-inline-start`, `padding-inline-end`, `inset-inline`, `text-align: start`, `border-inline-start`) so RTL and LTR are structurally mirrored without separate override stylesheets.
- **Bidi Isolation (`<bdi dir="ltr">`):** All embedded LTR tokens rendered inside Arabic RTL prose — phone numbers (`+968 92244228`), emails, C.R. `1066362`, tender codes (`PRE/24/157`, `DGB/071/24`), URLs, and OMR values — MUST be wrapped in `<bdi dir="ltr">` (or `dir="ltr" unicode-bidi: isolate`) so `+`, slashes, and hyphens never reverse visually.
- **Image Mirroring Fix:** Unlike `design-1.html` and `design-3.html`—which apply `transform: scaleX(-1)` to hero photographs in RTL—real company photographs will **never** be horizontally flipped (preventing backwards Arabic signage, truck branding, and Omani license plates). Only directional UI icons (arrows, chevrons) and decorative non-photographic vector illustrations mirror between RTL/LTR.
- **Typography & Line Height:** Self-hosted Google Fonts via `next/font/google` matched to the chosen design (e.g., `Alexandria` or `IBM Plex Sans Arabic` + `Noto Kufi Arabic` / `Readex Pro`), with generous Arabic line-height (`1.75–1.9`), zero PDF kashida elongation hacks, and clean `tabular-nums` alignment in project tables.
- **Number, Date, Calendar & Currency Formatting:** Consistent Western digits (`0–9`) by default (configurable via `site_settings.numeral_style`), Gregorian calendar explicitly forced (`calendar: 'gregory'`) in `Asia/Muscat` (`UTC+4`) so `ar-OM` formatting never unexpectedly falls back to Hijri dates, and OMR formatted with 3 decimals when baisas are non-zero (`332,756.100 ر.ع.` / `OMR 332,756.100`).
- **Arabic Search Normalization:** Public project/service filtering normalizes common Arabic character variants (`أ`/`إ`/`آ` → `ا`, `ة` → `ه`, `ى` → `ي`, stripping diacritics) so queries like `الابداع` / `الإبداع` or `ممشي` / `ممشى` always match.
- **Bilingual Editorial Cleanup Pass (`[CHECK]` client approval in M6):** Replace documented PDF typos and machine-translation errors:
  - `والمقولات` → `والمقاولات` (p. 1); `نمازج` → `نماذج` (p. 5); `والمقاوالت` / `صاللة` → `والمقاولات` / `صلالة` (p. 77); `يلدية ظفار` → `بلدية ظفار` (p. 75).
  - `The Golden Shine Company` → `Al-Ta'lluq Golden Trad. & Cont. Est.` (p. 7).
  - `The outcome` → `Al-Hasilah` (pp. 77–78).
  - `Business president` (`رئيس العمال`) → `Site Foreman` / `Head of Workers` (p. 15).
  - `مسرة العمل` / `The joy of work continues` → `مسيرة العمل` / `and the journey of growth continues` (p. 13).
  - Add missing Year `2000` founding milestone to English timeline (p. 13) and translate all government project titles into clean English (p. 75).
- **Strict Publish Translation Guard:** Server-side Zod validation blocks transitioning any record from `draft` → `published` unless all required Arabic AND English fields (`title_ar`, `title_en`, etc.) are populated, so neither locale ever renders blank cards.

---

## 6. Admin Panel Requirements & Scope (`/admin`)

### Confirmed Requirement (Locked in `tech-stack.md`)
The `/admin` panel is a **confirmed core deliverable** inside the same Next.js 16 application (served at `/admin`, unprefixed by `next-intl` locale routing, with a built-in bilingual UI and `shadcn/ui` components). Every piece of public site content is stored in PostgreSQL and editable through `/admin` so neither launch updates (swapping client placeholders in M6) nor ongoing post-launch growth require code changes.

### Confirmed Functional Scope (`/admin`)
- **Dashboard & Placeholder Checklist:** Live counts of published/draft/private items, pending inquiries by tab, incomplete bilingual translations, and a dedicated **Placeholders Remaining** list (`is_placeholder = TRUE`) showing every unconfirmed field/record still awaiting client data.
- **Services Manager:** Bilingual CRUD, pillar grouping, icons/covers, sort ordering, and `draft` / `published` / `private` state.
- **Projects Manager:** Bilingual CRUD, client/service/governorate/wilayat metadata, execution status (`preparation` / `ongoing` / `paused` / `completed`) + `%` progress, per-project `show_value_publicly` toggle, `draft` / `published` / `private` visibility, and gallery photo ordering/cover selection.
- **Awards & Credentials Manager:** Bilingual CRUD for official awards, ISO/HSE certifications, Tender Board classifications, and client appreciation certificates (`awards` table).
- **Clients Manager:** Bilingual CRUD for government ministries, municipalities, and private clients (`client_entities` table) with logo upload and ordering.
- **Gallery Manager:** Bilingual CRUD for curated public photography (`gallery_items` table), categorized by discipline and linked optionally to projects, backed by R2 + `sharp`.
- **Company Details & Site Settings (`admin` only):** Edit legal names, contact info (phone, WhatsApp, email, fax, address, working hours, map coordinates, social links), hero copy, downloadable sanitized Company Profile PDF, KPI overrides, feature flags (`show_news_section`, `show_royal_tribute`, `show_fleet_section`, `show_gallery_section`, `show_project_values`), numeral style, and **1-click Theme Switcher** (`design-1`–`design-4`).
- **Supporting CMS Modules:** Bilingual CRUD for Content Blocks (About/Mission/Vision/Values/HSE), Timeline Milestones (2000–2025+), Org Chart Nodes, Equipment Fleet, and News Posts.
- **Contact Inquiry Inbox:** Filter Quote / Vendor / Career / General submissions, update workflow status (`new` → `in_review` → `replied` → `archived`), add internal notes, securely download attached CVs via authenticated private R2 route, run **1-click PDPL Data Subject Erasure** (deletes inquiry + private R2 CV object with audit record) or 12-month retention purge, and export formula-safe CSV.
- **Users, 2FA & Audit Log (`admin` only):** Create/deactivate staff accounts (no public sign-up), assign roles (`admin` / `editor`), enforce TOTP 2FA for `admin` accounts, and inspect immutable mutation audit logs.

### Role-Based Access Control (`admin` vs `editor`)
| Capability | `admin` | `editor` |
|---|---|---|
| CMS CRUD (Services, Projects, Awards, Clients, Gallery, News, Fleet, Timeline, Org, Content Blocks) | Full | Create / Edit / Draft & Publish |
| Permanent Delete of CMS Entities or Inquiries | Allowed | Denied |
| Inquiry Inbox (View, Status, Notes, Secure CV Download) | Full + Export / PDPL Erasure & Purge | View / Update Status / Notes / CV Download |
| Company Details, Feature Flags & Theme Switcher (`site_settings`) | Full | Read-Only |
| User & Role Management, Audit Logs | Full | Denied |
| Mandatory TOTP 2FA Enforcement | **Required** | Supported / Recommended |

> **Strict Scope Boundary (`tech-stack.md`):** **Not included: ERP, accounting, HR, or payroll.** The 27 KB mock `localStorage` ERP (`GE`) and dead `erp.html` links in `design-1..4.html` are stripped completely. Whether the public header shows a subtle link to `/admin` or omits it is a `[CHECK]` toggle in Section 10.

---

## 7. Security, Privacy, SEO, Testing & Deployment

### Security & Privacy
- **Data Hygiene & Privacy (Critical):**
  - Never expose raw scanned government contracts or internal identifiers publicly: p. 103 contains the signatory's Omani Civil ID; pp. 49 & 103 contain personal Gmail addresses; pp. 79–80 contain the MOF Beneficiary ID; p. 65 contains confidential tender pricing; p. 69 logs a 70-day delay note; p. 78 includes a third-party graphic designer phone credit (`DES: moryh`); multiple pages contain handwritten signatures & stamps.
  - Strip all mock ERP seed records and inline base64 demo media from `design-1..4.html`. Never import watermarked/stock/HSE-unsafe PDF images (pp. 19, 20, 23–25, 27, 30, 31, 33) into R2.
  - **Oman PDPL Compliance (Royal Decree 6/2022 Art. 23 & Executive Regulations MD 34/2024 Arts. 37–40):**
    - Cross-border cloud storage of inquiries/CVs is permitted under Oman PDPL when backed by **explicit, informed, provable consent** and **adequate protection (>= Omani standards)**.
    - **EU GDPR-Grade Adequacy:** Co-locate all personal data in the EU (**Vercel Pro `fra1` Frankfurt** + **Neon `aws-eu-central-1` Frankfurt** + **Cloudflare R2 EU jurisdiction**), giving GDPR-level legal & technical safeguards without deviating from `tech-stack.md`.
    - **Provable Consent & Transparency:** Serve a bilingual editable **`/privacy` (سياسة الخصوصية)** page disclosing purpose, EU cloud sub-processors (Vercel, Neon EU, Cloudflare R2 EU, Resend), 12-month CV retention, and deletion/access rights. Public forms require an explicit unchecked consent checkbox recording both `consent_accepted_at` and `consent_version` on `inquiries`.
    - **Data Subject Rights:** Provide **1-click PDPL Erasure** in `/admin/inquiries` (permanently deletes the inquiry record + linked private R2 CV object and writes a PII-free `audit_logs` entry) plus scheduled/manual 12-month purge of archived CVs.
- **Authentication, 2FA & Server-Side RBAC (Better Auth):**
  - Powered by **Better Auth** (email + password, **no public sign-up**, **TOTP 2FA required for `admin` role**, HttpOnly + `Secure` + `SameSite=Lax` session cookies). First admin is bootstrapped via CLI/seed script; subsequent staff accounts are created only by an authenticated `admin`.
  - **Defense-in-Depth Authorization:** Never rely on middleware/layout guards alone. Every Admin Server Action and every `/api/admin/*` Route Handler MUST call a shared server-side helper (`requireAuth({ roles, require2FA })`) that verifies the Better Auth session and role against PostgreSQL before reading or mutating data.
  - **Public DTO Projection (Zero Data Leaks):** Public queries MUST use explicit column allow-lists — never `SELECT *`. Always filter `publication_status = 'published'` on public routes, APIs, search, and `sitemap.xml` (`draft` and `private` rows never reach the public site). Strip `contract_value_omr` on the server whenever `site_settings.show_project_values = FALSE` OR `projects.show_value_publicly = FALSE`, and never serialize `source_pages`, `internal_notes`, or `ip_hash` to public components.
- **File Uploads, Private R2 Storage & Vercel Payload Limit:**
  - Use **two isolated R2 buckets** (both with EU jurisdiction): a **public R2 bucket** (CDN-cached) for `bucket_visibility = 'public'` site images/sanitized profile PDFs, and a **private R2 bucket** (zero public access, `public_url IS NULL`) for `bucket_visibility = 'private'` inquiry CVs and internal attachments.
  - **Vercel 4.5 MB Request Body Limit:** Cap server-proxied uploads (public CVs and admin images processed via `sharp`) at **4 MB** so they never hit Vercel's 4.5 MB function payload limit. Validate real file type via magic bytes (`%PDF-`, JPEG/PNG/WebP headers), re-encode all raster images with `sharp` (stripping EXIF GPS/camera metadata and outputting responsive WebP/AVIF), reject untrusted SVG uploads from public users (SVG logo upload restricted to `admin` + sanitized), and store under random UUID keys. For larger admin-only assets (e.g., a 5–20 MB sanitized Company Profile PDF), issue an authenticated `admin`-only short-lived **R2 presigned PUT URL** with strict `Content-Type` and `Content-Length` bounds.
  - Serve private CV downloads **exclusively** through an authenticated `/api/admin/attachments/[id]` Route Handler checking session + role, returning `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.
- **Two-Layer Rate Limiting, Anti-Spam & Export Hardening (Zero Extra Vendors):**
  - **Layer 1 — Edge (Vercel Firewall, included in Vercel Pro):** Coarse volumetric IP rate limits on `/api/inquiries` and `/api/auth/*` block bot floods at the edge before Serverless Functions or Neon wake up.
  - **Layer 2 — Application + Database (Neon PostgreSQL):**
    - **Auth (`/api/auth/*`):** Use **Better Auth's built-in `rateLimit` with `storage: "database"`** (Drizzle `rate_limit` table + stricter `customRules` on `/sign-in/email` and `/two-factor/*`).
    - **Public Inquiries (`POST /api/inquiries`):** Verify **Cloudflare Turnstile** token *first* (rejecting bots before touching PostgreSQL), then enforce an atomic PostgreSQL sliding-window counter in `rate_limits` keyed by salted SHA-256 IP hash (e.g., 5 submissions / 15 min) with opportunistic expired-row cleanup. Fully testable locally in Vitest/Playwright CI without adding Upstash Redis.
  - **CSV Export Safety:** Escape values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` when exporting inquiries to CSV to prevent spreadsheet formula injection.
  - **HTTP Security Headers:** Strict Content Security Policy (CSP), `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.

### SEO (Oman & GCC Bilingual Search)
- Unique bilingual `<title>` and `<meta description>` per page, plus OpenGraph/Twitter preview cards.
- Proper `hreflang` tags (`ar-OM`, `en-OM`, `x-default`) and canonical URLs across all `/ar` and `/en` routes.
- Auto-generated `sitemap.xml` (from `publication_status = 'published'` DB slugs only) and `robots.txt` (`Disallow: /admin`, `Disallow: /api`).
- JSON-LD Structured Data: `Organization` + `LocalBusiness` (`ConstructionBusiness`, Salalah, Dhofar, Oman, `+968 92244228`, C.R. `1066362`), `Service`, and `BreadcrumbList`.
- Performance & Core Web Vitals: WebP/AVIF responsive images via `next/image` (eliminating multi-megabyte base64 blobs), self-hosted fonts via `next/font/google`, and Next.js caching with on-demand `revalidateTag` / `revalidatePath` triggered whenever `/admin` publishes or updates content. Target Lighthouse scores >= 90 across all 4 categories on mobile and desktop.

### Testing
- **Unit & Integration (Vitest):** Zod validators, OMR/date/Gregorian formatters, Arabic search normalization, theme-token resolver, dynamic KPI aggregation, Better Auth + RBAC + 2FA guards, DTO leak checks (`draft`/`private`/hidden values never returned), CSV formula-injection sanitizer, PDPL erasure cleanup, and inquiry API endpoints (including spam, Turnstile, PG rate-limit, magic-byte, and >4 MB rejection).
- **End-to-End (Playwright):**
  - Public flows in both `/ar` (RTL) and `/en` (LTR) at `375×812` mobile and `1440×900` desktop: `/` → `/ar` redirect, navigation, mobile menu (fixing the missing mobile nav/login bug in `design-1..4.html`), project filters, project modal/detail view, `/privacy` page, 3-tab inquiry submission with PDPL consent, bidi formatting of phones/codes, and theme switching across all 4 presets.
  - Admin flows: Better Auth login + 2FA → create/edit/publish a project with uploaded photo → verify live appearance on `/ar` and `/en` → verify `draft`/`private` items return `404` publicly → review/download/update/erase submitted inquiry → verify `editor` is blocked (`403`) from `admin`-only endpoints and unauthenticated requests get `401` → logout.
  - **Regression Content & Placeholder Release Guard:** Automated E2E check asserting that zero demo/mistranslated strings (`مثال`, `يُضاف لاحقاً`, `The outcome`, `Business president`, `Golden Excellence`, `NATIONAL BANCORP`) appear in rendered public HTML — plus a **Pre-Launch Placeholder Gate** (enforced in M6/M7) verifying zero `[PLACEHOLDER]` markers or `is_placeholder = TRUE` published records exist before production cutover.
- **Accessibility:** Keyboard-only navigation, visible focus rings, `<dialog>` Escape/focus return, WCAG AA color contrast verification (especially on Design 2's muted stone bands and Design 4's gold/navy pairs).

### Deployment & Operations (Locked in `tech-stack.md`)
- **Hosting & Infrastructure (Co-Located EU Frankfurt for Low DB Latency + Oman PDPL Adequacy):**
  - **App Hosting:** **Vercel (Pro plan)** — pin Serverless Functions to **`fra1` (Frankfurt)** to sit directly beside Neon (<5 ms function↔DB latency), while Vercel's global Edge CDN caches public AR/EN HTML & assets near Oman/GCC; configure **Vercel Firewall** edge rate rules on `/api/inquiries` and `/api/auth/*`.
  - **Database:** **PostgreSQL hosted on Neon (`aws-eu-central-1` Frankfurt)** — use Neon's **pooled** connection string for Vercel Serverless runtime and the **direct (non-pooled)** connection string for `drizzle-kit migrate`. Rely on Neon Point-in-Time Recovery (PITR) plus an automated daily encrypted `pg_dump` job archived to a private EU R2 backup bucket (30-day retention).
  - **Storage & Email:** **Cloudflare R2 (EU jurisdiction)** (separate public + private buckets) + **Resend** (with verified custom domain SPF, DKIM, DMARC records before M7; sandbox/staging address during M1–M6).
  - **Portability:** Because Next.js, Drizzle, PostgreSQL, and S3-compatible R2 carry zero proprietary lock-in, the entire stack can migrate cleanly to Oman-local infrastructure later if the client ever mandates domestic hosting.
- **CI/CD & Repository:** **Private GitHub repository** with **GitHub Actions** running `pnpm typecheck`, `pnpm lint`, `pnpm test` (Vitest), Playwright E2E against a fresh Postgres service container, and `pnpm build` on every push/PR. Commit `pnpm-lock.yaml` and `.env.example` only (never `.env*`, `client.pdf`, `site-data/`, or `content.md`).
- **Health & Cost Confirmation Gate:** Expose `/api/health` readiness check (verifying DB connectivity without leaking secrets) and obtain explicit client cost sign-off on Vercel Pro, Neon, R2, Resend, and domain fees before production deployment (`tech-stack.md` rule).

---

## 8. Milestones & Clear "Done" Conditions (Reordered — Start Now)

> **Build-Now Placeholder Strategy:** Development starts immediately in **M1** with zero client blockers. Every unconfirmed detail from Section 10 is seeded with `is_placeholder = TRUE` (or `publication_status = 'draft'`) and clear `[PLACEHOLDER]` indicators, and **100% of content is editable via `/admin`**. When the client's details file arrives (at any point before **M6**), we swap all placeholders through `/admin` with zero code changes.

| Milestone | Scope & Deliverables | Clear "Done" Condition |
|---|---|---|
| **M1: Foundation, Drizzle Schema, Better Auth & Editable Seed** *(Start Now)* | Install/configure `pnpm`, Next.js 16 (`>=16.5.2`), React 19, TypeScript (strict), Tailwind v4, `shadcn/ui`, `next-intl`, ESLint/Prettier, Vitest/Playwright, and GitHub Actions CI. Implement full Drizzle schema (Better Auth + 2FA + DB `rate_limit`, CMS tables, `awards`, `gallery_items`, `rate_limits`) and idempotent seed using verified facts from `content.md` + clearly marked `[PLACEHOLDER]` editable records (`draft` for unverified table-only projects; zero raw PII). | `drizzle-kit migrate` and idempotent seed run cleanly on fresh PostgreSQL; Better Auth + 2FA + DB rate-limit tables migrate cleanly; Vitest schema/seed/DTO tests and CI `lint + typecheck + build` pass green; zero raw Civil ID / personal email / MOF beneficiary ID in repo or DB. |
| **M2: Separated Theme Layer (`design-1..4`) & Bilingual Shell** | Build tokenized design layer (`data-theme="design-1..4"`, defaulting to `design-1`), `next-intl` `/ar` (default RTL) & `/en` (LTR) routing excluding `/admin` & `/api`, logical CSS only, `<bdi dir="ltr">` bidi isolation, responsive header/footer (fixing prototype mobile menu bug), and clean placeholder media frames (no base64, no unsafe/watermarked PDF images). | Switching `site_settings.active_theme` changes all 4 visual themes without touching data/logic; `/ar` and `/en` pass Playwright layout, bidi, contrast, and zero-horizontal-overflow checks at `375px` and `1440px`. |
| **M3: Public Pages & Dynamic Content (Preview-Ready)** | Implement Home (dynamic DB KPIs), About (Timeline + Org Chart + optional Royal Tribute toggle), Services & Fleet, Projects (filterable cards + register table + modal & detail pages), Credentials & Awards, Gallery, News (auto-hidden when empty), bilingual `/privacy` (Oman PDPL), and Contact page shell. Deploy staging preview to Vercel (`fra1` + Neon `aws-eu-central-1`) so client can preview all 4 themes live. | All public routes render live PostgreSQL data with explicit public DTOs (zero `draft`/`private` or hidden-value leaks); filters, detail pages, `/privacy`, and `/ar` ↔ `/en` route switching pass Playwright E2E; zero legacy demo strings (`مثال`, `The outcome`, `Business president`, `NATIONAL BANCORP`) appear in rendered HTML. |
| **M4: Admin Panel (`/admin`), RBAC + 2FA & R2/`sharp` Pipeline** | Build confirmed `/admin` CMS using `shadcn/ui` + React Hook Form + Zod + Server Actions: Better Auth login + mandatory TOTP 2FA for `admin` + DB rate limiting, full bilingual CRUD for **services, projects, awards, clients, gallery, company details**, content blocks (including `/privacy`), timeline, org chart, fleet, news, site settings + 1-click theme switcher, Dashboard **Placeholders Remaining** tracker, R2 EU public/private upload pipeline (`sharp` WebP/AVIF <= 4 MB + admin presigned PUT for large PDFs), Inquiry Inbox (with 1-click PDPL erasure), Users, and Audit Logs. | `admin` logs in with 2FA, edits any company detail or creates/publishes a bilingual project with an R2-optimized photo, and sees it live on `/ar` & `/en` immediately via on-demand revalidation; `draft`/`private` items never appear publicly; `editor` receives `403` on `admin`-only actions; unauthenticated requests to `/admin` and private attachments receive `401`. |
| **M5: Inquiries, Security Hardening, SEO & Automated Guards** | Wire 3-tab Inquiry Form (Quote / Vendor / Career + <= 4 MB PDF CV upload + explicit Oman PDPL cross-border consent logging `consent_accepted_at` & `consent_version`) to DB + private R2 EU bucket + Resend email alerts + Turnstile-first + PostgreSQL `rate_limits` + Vercel Firewall edge rules; add CSV formula-injection escaping, CSP/security headers, `hreflang`, JSON-LD, `sitemap.xml`, `robots.txt`, and `/api/health`. | Valid submission persists in DB with consent version, appears in `/admin/inquiries`, allows authenticated CV download (`Content-Disposition: attachment`) and 1-click PDPL erasure, and triggers Resend notification; spam bursts (`429`), failed Turnstile, missing consent, >4 MB or non-PDF uploads (`400`) are rejected; Lighthouse Performance/Accessibility/Best Practices/SEO >= 90 on both `/ar` and `/en`. |
| **M6: Client Content Intake, Design Sign-Off & Bilingual UAT** | Receive client's details file, logo, real photos, chosen design (`design-1..4`), and Section 10 `[CHECK]` answers. Replace every `[PLACEHOLDER]` record and upload verified media strictly via `/admin` (zero code changes); review and publish approved projects/awards/services/fleet; run full AR & EN UAT on Vercel staging. | `/admin` Dashboard reports `0` published placeholders (`is_placeholder = FALSE` on all published rows); Pre-Launch Placeholder E2E Gate passes green; client signs off on staging in both Arabic (RTL) and English (LTR). |
| **M7: Cost Sign-Off, Production Launch & Handover** | Confirm recurring commercial costs (Vercel Pro, Neon EU, R2 EU, Resend, domain) with client; configure production domain DNS, SSL, Vercel Firewall rules, and Resend SPF/DKIM/DMARC; run production Drizzle migrations; verify encrypted `pg_dump` backup & restore drill; hand over `admin` credentials + 2FA setup guide and editor handbook. | Client approves hosting/service costs; production HTTPS live on custom domain with green CI, healthy `/api/health`, verified backup restore test, and documented admin handover. |

---

## 9. Comparison of the 4 Design Options

All 4 prototypes (`design-1.html`–`design-4.html`) already share the same underlying JS/CSS skeleton (`SITE()`, CSS variables, bilingual toggle, filter bar, `<dialog>` project modal, 3-tab contact form), which confirms that separating the design layer is straightforward once we remove the hardcoded hero/section copy and fake `localStorage` ERP script (`GE`).

| Criterion | Design 1 — Classic Corporate Navy & Gold | Design 2 — Geological Road Cross-Section | Design 3 — Dhofar Khareef Editorial | Design 4 — Industrial Poster Gold & Navy |
|---|---|---|---|---|
| **Visual Identity** | Institutional GCC corporate; white canvas, navy blocks (`#142d49`), muted gold accents (`#c6a45b`). | Conceptual road pavement strata (`50mm`–`∞` earth bands `#25282c`→`#8d5f3a`) + procedural `<canvas>` rock column. | Calm luxury architectural editorial; mist sage (`#dfe6e3`), deep forest green (`#12362c`), Khareef mountain imagery. | High-energy heavy-equipment poster; safety gold (`#f2b51f`), deep navy (`#132539`), thick borders, animated SVG excavator. |
| **Typography** | `Alexandria` (clean modern geometric AR+EN). | `IBM Plex Sans Arabic` + `Noto Kufi Arabic` (crisp engineering feel). | `Markazi Text` (classical serif) + `Readex Pro` (light sans). | `Lalezar` (single-weight poster display) + `Almarai`. |
| **Sections Included** | Hero, About, 6-tile Photo Services, Featured+Grid Projects, Navy KPIs, How We Work, News, Contact. *(No Fleet)* | Hero + Interactive Strata Nav, Projects (with `%`), Text Services, Fleet KPIs, About+Values+News, Contact. *(No Fleet table)* | Hero, About+Values, Split Hover-Preview Projects, Landscape Break, Text Services, KPIs, News, Dark Contact. *(No Fleet)* | Animated Hero, Verb-Grouped SVG Services, Progress-Bar Projects, **Live Fleet Table**, About, News, Contact. |
| **Brand Fit for Al-Ta'lluq Golden** | **Best overall.** Directly honors "Golden" identity, projects government-tender credibility, and fits **Trading + Contracting + Landscaping + FM** equally well. | **Narrow fit.** Metaphor is strictly asphalt road paving; awkward for trading, schools, fish markets, landscaping, and cleaning contracts. | **Regional/aesthetic mismatch.** Zero gold brand cue; locks the company visually to Dhofar/Khareef despite active major projects in Muscat (Seeb), Sohar, Sur, and Duqm. | **Polarizing.** Strongly expresses "Golden" + heavy contracting & fleet, but loud yellow canvas + `Lalezar` comic/poster display font can feel informal for conservative Omani ministries. |
| **Photography Dependency** | **High** (needs crisp real photos for hero + service tiles + projects). | **Low** (procedural rock canvas replaces hero/service photos). | **Very High** (relies on misty atmospheric hero + full-bleed landscape break). | **Low–Medium** (custom SVGs handle hero & services; photos only for project cards). |
| **Prototype Bugs to Fix in Production** | RTL `scaleX(-1)` flips hero photo; mobile hides `.erp` button; ignores fleet data. | Mobile hides project thumbnails; `58px` core column crowds narrow screens; earth bands feel heavy; news buried in About. | Header legibility relies on light misted photo top; `Markazi Text` runs small in English; RTL flips hero photo; heaviest base64 payload (~1.98 MB). | Giant hero text risks overlapping SVG excavator on mid viewports; `Lalezar` has only 400 weight; hardcoded EN equipment map breaks on new entries. |

### Recommendation & Default Theme Until Sign-Off
- **Primary recommendation & build default:** **`design-1.html`** (Classic Corporate Navy & Gold) — highest credibility with Omani ministries and municipalities, effortlessly accommodates both **Trading** and **Contracting** across all governorates, and aligns cleanly with the company's gold logo. We default `site_settings.active_theme = 'design-1'` during M1–M5 while wiring all 4 themes so the client can preview and switch live in M6 without code changes. *(Note: `design-4.html`'s `scaleX(-1)` in LTR flips only its decorative vector SVG excavator, not a photograph.)*
- **Suggested enhancements to borrow from the other designs (whichever design is chosen):**
  - From **Design 4:** Add the structured **Equipment / Fleet Table** and subtle **Project Progress Bars** for ongoing contracts (like Seeb Commercial Area & Sadah Wali Residence).
  - From **Design 2:** Offer `IBM Plex Sans Arabic` + `Noto Kufi Arabic` as a crisp Arabic engineering typography option if the client wants a sharper technical feel than `Alexandria`.
  - From **Design 3:** Maintain generous editorial whitespace on About/Credentials sections.

---

## 10. Questions & Missing Data for the Client (`[CHECK]` Checklist)

> All items below are **non-blocking for M1–M5 development**: we seed clearly marked editable `[PLACEHOLDER]` records (or `draft` entries) and replace them through `/admin` in **M6** once the client's details file arrives. Production launch (**M7**) is gated on resolving these items.
>
> **Client-v2 Approved Decisions Applied (2026-12-28 — see `changes.md`):**
> - **Adopted from `client-v2.pdf`:** Muscat Business Centre – Mezzanine Floor (`Al Markaz Al Tijari St, Salalah`, GPS `17.022600, 54.093090`, Maps link, 4-step directions), phone `+968 9224 4228`, VAT `OM1100181500` (with CR `1066362`), exact 6 v2 services (no 7th), General Manager's message only (no staff profiles/CVs or `team_members` table), 5 text-only classifications on `/credentials` (never publish scans), updated ministry names, and v2 wording/org chart (15 nodes).
> - **Hidden / Draft / Preserved:** Fax hidden (`null`); equipment/fleet section hidden (`show_fleet_section = false`); client count KPI hidden (3 KPIs shown); contract values hidden (`show_project_values = false`, `show_value_publicly = false`); Seeb & Sadah projects kept `draft` (`is_featured = false`); verified non-contradicted v1 values & dates preserved with provenance; legacy replaced rows unpublished in DB.
> - **Still `[CHECK]` for M6/M7:** Founding year `2000` (kept as stated year vs `2009` C.R. registration date), printed email `altalluqgoldentraed@gmail.com` (`traed` spelling / domain email), chosen `design-1..4`, domain/hosting cost approval, WhatsApp/working hours/social links, official vector logo, and real non-stock/HSE-safe project photography.

### A. Brand, Design & Launch Decisions (Editable Placeholders Until M6)
1. **`[CHECK]` Chosen Design:** Which of `design-1` through `design-4` should be the live default (and should Design 4's Equipment Fleet Table be enabled if choosing Design 1/2/3)? *(Default during build: `design-1`.)*
2. **`[CHECK]` Official Company Name & Spelling:** Confirm the exact standardized bilingual display name:
   - Arabic: `مؤسسة التألق الذهبية للتجارة والمقاولات` *(note: cover p. 1 has typo `والمقولات`; HTML designs say `التألق الذهبي للمقاولات`)*
   - English: `Al-Ta'lluq Golden Trad. & Cont. Est.` *(vs `AL Ta'lluq Golden` in all brochure vector logos, `AL-TAALLUQ` on circular stamps pp. 79, 80, 89, `The Golden Shine Company` on p. 7, `Golden Excellence Contracting` in HTML designs)*
3. **`[CHECK]` Official Contact Email:** Four different emails appear across the documents — confirm which goes on the website (and whether to provision a domain email such as `info@altalluqgolden.om` for both display and Resend SPF/DKIM sending):
   - `altalluqgoldentraed@gmail.com` *(pp. 77–78 — possible typo `traed`)*
   - `ALTALLUGOMAN@GMAIL.COM` *(p. 72 — spelled with `G`)*
   - `musallam123@gmail.com` / `musallam123mn@gmail.com` *(pp. 49, 103 — appear personal; kept private and never published)*
4. **`[CHECK]` Public Header Link to `/admin`:** The `/admin` CMS & Inquiry Inbox is a confirmed requirement (`tech-stack.md`), and the fake ERP in `design-1..4.html` is removed. Confirm whether the public header should include a subtle "Staff Login" button linking to `/admin`, link to a separate existing ERP URL, or omit the button from public navigation (staff access `/admin` directly by URL).
5. **`[CHECK]` Domain, Hosting & Service Costs (Required Before M7):** Confirm whether the client already owns a `.om` / `.com` domain, and obtain explicit client sign-off on ongoing commercial hosting/service costs (**Vercel Pro**, **Neon PostgreSQL EU**, **Cloudflare R2 EU**, **Resend**, and domain renewal) per `tech-stack.md` before production deployment. *(Note: EU Frankfurt co-location satisfies Oman PDPL adequacy with explicit consent; confirm only if client prefers Oman-local hosting instead.)*

### B. Privacy, Legal & Visibility Sign-Off
6. **`[CHECK]` Public Contract Values:** Should exact contract amounts (in OMR) from government awards be displayed publicly, shown as approximate ranges, or kept hidden (`show_project_values = FALSE` by default, showing only title, client, governorate, year, and status)?
7. **`[CHECK]` Raw Contract Scans & Sensitive Identifiers (Privacy Alert):** Pages 38–114 contain official scans with the signatory's Omani Civil ID (p. 103), personal Gmail addresses (pp. 49, 103), MOF Beneficiary ID (pp. 79–80), handwritten signatures, bank guarantee details, confidential pricing schedules (p. 65), and a 70-day delay note (p. 69). **Policy: NEVER publish raw contract scans or internal IDs publicly** — only structured project summaries and verified client names. Confirm with client.
8. **`[CHECK]` Royal Tribute Page (p. 3):** Should the website enable the optional Omani Royal Tribute section (`show_royal_tribute`), or keep it exclusive to the printed PDF profile? *(Default: `FALSE`.)*

### C. Content, Corrections & Data Discrepancies Found in `client.pdf`
9. **`[CHECK]` Editorial Cleanup Permission:** Confirm permission to fix obvious PDF typos and machine-translation errors while preserving meaning:
   - `The outcome` → `Al-Hasilah` *(pp. 77–78)*
   - `Business president` (`رئيس العمال`) → `Site Foreman` / `Head of Workers` *(p. 15)*
   - `مسرة العمل` / `The joy of work continues` → `مسيرة العمل` / `and the journey continues`, plus add the missing `2000` founding bullet in English *(p. 13)*
   - `public construction` / `public supplies` → `General Construction` / `General Supplies`; `اللانداسكيب` → `اللاندسكيب` / `تنسيق المواقع` *(pp. 17–35)*
   - Table typos on p. 75 (`يلدية ظفار` → `بلدية ظفار`, `٠٠٣` → confirm `300` housing units in Sahal Hamran, `رقم ٠١` → confirmed `Zone 10` per pp. 53 & 60).
10. **`[CHECK]` Project Value & Tender Reference Discrepancies to Verify:**
    - **Sur Fishing Port Walkway (p. 38 vs p. 75):** Line items `4,000 + 120,920 = 124,920 OMR`, while letter total and p. 75 state `142,920 OMR`. Which figure is correct?
    - **Al-Ebdaa School Maintenance, Saham (pp. 49, 69, 75):** English work order states `33,900 OMR`, Arabic work order & p. 75 state `54,300 OMR`, and handover certificate (p. 69) states `52,500 OMR` after variation. Confirm which figure (if values are shown publicly) to record.
    - **p. 75 Rounding/Truncation vs Official Award Letters:** Row 1 lists `74,000` vs `74,063 OMR` (p. 51); Row 11 lists `77,326` vs `77,326.150 OMR` (pp. 40–41); Row 14 lists `34,832` vs `34,832.480 OMR` (pp. 42–44, 70). Confirm official award-letter figures take precedence.
    - **Equipment Rental Tender Number (p. 63 vs p. 65):** Contract (p. 63) states Tender `2019/76`, while the price schedule header (p. 65) prints `77/2019`. Confirm reference number.
11. **`[CHECK]` Project Portfolio Scope, Table-Only Rows & Ongoing Progress:**
    - **Newer/unlisted contracts:** Confirm including the two largest recent contracts (`Seeb / Al-Khoudh 6th Beautification — 532,937 OMR`, p. 72; `Sadah Wali Residence — 332,756.100 OMR`, p. 73) and contracts from pp. 47, 54–55, 57, 63–65, 79–114 — and provide current `%` completion for ongoing 2025–2026 projects.
    - **6 table-only projects on p. 75 (no backing scan in PDF):** Rows 3 (`Western Roads Interlock — 350,000 OMR`), 4 (`Housing Units — 40,000 OMR`), 6 (`Sahal Hamran 300? Units — 60,000 OMR`), 7 (`Ghado School 4 Classrooms — 72,000 OMR`), 8 (`Mirbat Fish Market — 81,000 OMR`), and 20 (`Awqad Health Center — 41,550 OMR`). Seeded as `draft` until client confirms dates, governorate/wilayat, and approval to publish.
12. **`[CHECK]` Expanded Services Scope:** Confirm whether to list only the 3 headline pillars from p. 17 or all 6 proven capabilities (adding **Water/Sewage/Civil Infrastructure**, **Municipal Cleaning & Facilities Management**, and **Heavy Equipment & Recovery Rental**). *(All services are DB-editable via `/admin`.)*

### D. Missing Assets & Contact Details
13. **`[CHECK]` Official Vector Logo & Brand Guidelines:** Supply the official logo in SVG/AI/transparent PNG (with confirmed spelling) + sanitized downloadable Company Profile PDF (if desired).
14. **`[CHECK]` Real Project & Gallery Photography (Critical Gap):** Many images in `client.pdf` are low-res/stock/watermarked/duplicated (p. 20 Victorian 3D house, p. 27 US suburban yard + park photo duplicated on p. 31, p. 30 `GAV` watermark, p. 31 sky watermark, p. 33 commercial stock photos with green crop border) or show **HSE safety violations** (p. 19 workers welding inside a raised loader bucket without hard hats or eye protection & gas-cylinder handling without PPE; p. 23 pedestrians without PPE near active excavator/breaker; p. 24 worker without PPE; p. 25 worker in open flip-flops/sandals on active site). Supply clean, high-resolution, captioned real project photos; placeholder frames are used until uploaded via `/admin`.
15. **`[CHECK]` Additional Contact, Awards & Location Details:**
    - Exact Google Maps link/coordinates for the Al-Hasilah, Salalah HQ (confirm P.O. Box `98` vs typo `95` on p. 90).
    - Official WhatsApp Business number, office working hours, and whether Fax `23294645` (p. 103) is still active.
    - Confirm whether Salalah is the sole office serving all Oman governorates (prototypes contained fake Muscat/Duqm branches).
    - Content/URL encoded in the QR codes on pages 1 and 78.
    - Official social media accounts (Instagram, LinkedIn, X), if any.
    - Any formal awards, ISO/HSE certifications, or Tender Board classification grades to feature in the **Awards & Credentials** section.
16. **`[CHECK]` Equipment Fleet List & Launch News:** Provide real owned/rented fleet list (name, capacity, count/year) and any launch news items (otherwise the News section stays hidden via `show_news_section = FALSE` until first post is published in `/admin`).
