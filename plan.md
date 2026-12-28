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
- **Headquarters:** Al-Hasilah (`الحصيلة`), Salalah, Dhofar Governorate, Sultanate of Oman — P.O. Box `98`, Postal Code `215` *(pp. 39, 45, 47, 77–78, 92–93, 103)*
- **Primary Phone:** `+968 92244228` *(pp. 45, 47, 72, 77–78, 103)* | **Fax:** `23294645` *(p. 103 — confirm if still active)*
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
  Over **30 deduplicated government awards, work orders, completion certificates, and contracts** spanning **5+ Omani governorates** (Dhofar, Muscat, Al-Wusta, North Al Batinah, South Al Sharqiyah) for **10+ public entities**, including Dhofar Municipality, Muscat Municipality (532,937 OMR Seeb / Al-Khoudh 6th beautification, Dec 2024 — p. 72), Office of the Governor of Dhofar (332,756.100 OMR Sadah Wali Residence, Mar 2025 — p. 73), Ministry of Agricultural, Fisheries Wealth & Water Resources, Ministry of Education, Diwan of Royal Court / Sohar Municipality, Environment Authority, Ministry of Health, Ministry of Interior (Al-Wusta Municipality), Ministry of Housing, Ministry of Tourism, Ministry of Social Development, and Public Authority for Craft Industries.

### Target Visitors
1. **Omani Government Tender & Pre-Qualification Officers** (ministries, municipalities, governorate offices, Diwan) — verify legitimacy (C.R., track record, multi-governorate delivery, completion history, HSE compliance) and download an up-to-date profile.
2. **Private Developers & Main Contractors** — evaluate capabilities for turnkey construction, civil works, landscaping, manpower, equipment rental, or materials supply, and submit RFQs.
3. **Suppliers, Subcontractors & Equipment Vendors** — register as approved vendors via the online vendor form.
4. **Prospective Employees** (engineers, foremen, technicians, admins) — review the company structure and submit applications.
5. **Existing Institutional Clients** — quick access to verified contact details, office location, and project updates.

---

## 2. Sitemap & Features

### Public Website Sitemap (Bilingual `/ar/...` and `/en/...`)
Every page pulls structured content from PostgreSQL so adding/editing projects, services, milestones, fleet items, or news never requires code changes.

| Route | Purpose | Key Modules / Data Sources |
|---|---|---|
| `/` | **Home** | Hero (theme-adaptive), Dynamic KPI Strip (computed from DB, never hardcoded), Company Intro, Core Services Grid, Featured Projects (status filter + modal & link to detail page), Government Entities / Clients Strip, Latest News (auto-hidden if 0 published posts), Contact & 3-Tab Inquiry Form |
| `/about` | **About Us** | Introduction & Overview (pp. 7, 9), Mission & Vision (p. 11), Interactive 2000–2025 Timeline (p. 13), Organizational Structure Chart (p. 15), HSE & Quality Commitment, Optional Oman Royal Tribute toggle (p. 3) |
| `/services` & `/services/[slug]` | **Services & Fleet** | Full breakdown of the 3 headline pillars (or expanded 6 divisions once client approves), related completed projects per service, and Equipment/Fleet Capabilities section |
| `/projects` & `/projects/[slug]` | **Projects & Track Record** | Filterable portfolio by Service/Category, Governorate, Client Entity, Year, and Status (`ongoing` / `completed` / `paused`); toggleable Card Grid & Engineering Register Table (upgraded from p. 75); individual project detail pages with gallery & verified metadata |
| `/credentials` | **Clients & Credentials** | Directory of Omani ministries/municipalities served, verified completion milestones, C.R. & compliance badges, and optional downloadable sanitized Company Profile PDF *(no raw unredacted contracts)* |
| `/news` & `/news/[slug]` | **News & Updates** | Real company announcements and new project awards *(section automatically hidden from nav & home until real posts exist — zero fake "مثال" posts)* |
| `/contact` | **Contact & Inquiries** | Verified Salalah (Al-Hasilah) address, interactive map, click-to-call / WhatsApp / verified email, and 3-tab form: **Request a Quote**, **Vendor Registration**, **Careers (with PDF CV upload)** |
| `/admin/*` | **Admin CMS & Inbox** | Authenticated internal panel for managing all site data, media, inquiries, and active design theme |

### Core Architectural Features
- **Strict Design-Layer Separation:** A shared headless Data & Domain Layer feeds a thin **Theme Presentation Layer** (`themes/design-1` … `themes/design-4` + CSS token sheet `data-theme="design-N"`). All routes, forms, filters, dialogs, and API calls stay identical regardless of which design the client picks—and future design tweaks affect only theme files.
- **Zero-Code Content Growth:** Adding new projects, photos, services, fleet machines, timeline milestones, org nodes, clients, or news posts happens exclusively through `/admin` (or DB seed/import scripts for bulk onboarding).
- **Dynamic KPIs:** Homepage counters (years since `2000`, total published projects, governorates served, client entities, fleet units) are calculated from real database records, with optional admin overrides—eliminating the hardcoded fake numbers (`28` fleet, `6` services) found in `design-1..4.html`.
- **Privacy-First Credential Handling:** Contract values (`show_value_publicly`), raw document scans, and optional sections (`show_news`, `show_royal_tribute`) are governed by explicit database flags so confidential terms, personal Civil IDs (p. 103), personal emails (pp. 49, 103), and handwritten signatures are never exposed publicly.

---

## 3. Recommended Tech Stack

| Layer | Recommendation | Why It Fits This Project |
|---|---|---|
| **Full-Stack Framework** | **Next.js (App Router) + TypeScript** | Single unified codebase for SSR/ISR public pages, bilingual SEO, API routes/Server Actions, and `/admin`. Runs directly on the local Node v24 environment with strong type safety. |
| **Database** | **PostgreSQL (v18 locally)** | Relational integrity for projects ↔ clients ↔ services ↔ media, native UTF-8 Arabic search/sorting, reliable backups, already installed on the machine. |
| **ORM & Migrations** | **Drizzle ORM + `drizzle-kit`** | Thin, SQL-transparent, zero heavy runtime binary, clean versioned migrations, strict TypeScript types shared across backend and frontend. |
| **Styling & Theme Layer** | **Tailwind CSS v4 + CSS Custom Properties (`data-theme`)** | First-class CSS logical properties (`ms-*`, `pe-*`, `text-start`) for effortless RTL/LTR, plus semantic CSS variables (`--ink`, `--paper`, `--accent`, `--radius`, `--font-display`) matching the exact token pattern already proven in `design-1..4.html`. |
| **Internationalization** | **`next-intl`** | Clean `/ar` & `/en` routing, `dir="rtl"`/`dir="ltr"` switching, `hreflang` SEO generation, localized formatting for OMR currency and dates. |
| **Validation** | **Zod** | Single schema source for public forms, admin mutations, and environment variables. |
| **Authentication** | **Auth.js v5 (or custom Argon2id + signed HttpOnly cookie sessions)** | Simple, self-contained credentials auth for a small internal team (Admin/Editor roles), no external auth vendor lock-in. |
| **Media & Storage** | **S3-compatible Object Storage (Cloudflare R2 / MinIO) + `sharp` + `next/image`** | Converts high-res PDF extracts and camera photos into responsive WebP/AVIF (replaces the ~1.5–2 MB inline base64 images in `design-1..4.html`). |
| **Email & Anti-Spam** | **Resend / SMTP (Nodemailer) + Cloudflare Turnstile** | Instant email notifications to the company on new RFQs/vendor/career submissions, protected against bots without intrusive CAPTCHAs. |
| **Testing** | **Vitest + Playwright** | Fast unit/API/schema tests (Vitest) + real browser E2E testing across both Arabic RTL and English LTR layouts (Playwright). |

---

## 4. Database Schema (PostgreSQL)

All translatable content uses explicit `_ar` and `_en` columns for predictable querying, indexing, and editorial completeness tracking (with zero joins required just to render a title).

```sql
-- 1. Global configuration, contact info, feature flags & active design skin
site_settings (
  id                  SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  active_theme        TEXT NOT NULL DEFAULT 'design-1'
                      CHECK (active_theme IN ('design-1','design-2','design-3','design-4')),
  company_name_ar     TEXT NOT NULL,
  company_name_en     TEXT NOT NULL,
  cr_number           TEXT NOT NULL,
  founded_year        SMALLINT NOT NULL DEFAULT 2000,
  address_ar          TEXT NOT NULL,
  address_en          TEXT NOT NULL,
  po_box              TEXT,
  postal_code         TEXT,
  phone               TEXT NOT NULL,
  whatsapp            TEXT,
  fax                 TEXT,
  email               TEXT NOT NULL,
  map_lat             NUMERIC(9,6),
  map_lng             NUMERIC(9,6),
  hero_title_ar       TEXT NOT NULL,
  hero_title_en       TEXT NOT NULL,
  hero_subtitle_ar    TEXT,
  hero_subtitle_en    TEXT,
  profile_pdf_media_id UUID REFERENCES media_assets(id),
  show_royal_tribute  BOOLEAN NOT NULL DEFAULT FALSE,
  show_news_section   BOOLEAN NOT NULL DEFAULT FALSE,
  show_fleet_section  BOOLEAN NOT NULL DEFAULT TRUE,
  show_project_values BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Reusable media library (tracks source hygiene: real company vs stock vs internal doc)
media_assets (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_key   TEXT NOT NULL UNIQUE,
  url           TEXT NOT NULL,
  mime_type     TEXT NOT NULL,
  width         INT,
  height        INT,
  size_bytes    INT NOT NULL,
  alt_ar        TEXT NOT NULL DEFAULT '',
  alt_en        TEXT NOT NULL DEFAULT '',
  source_origin TEXT NOT NULL DEFAULT 'company'
                CHECK (source_origin IN ('company','stock','document','attachment')),
  is_public     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Flexible CMS content blocks (intro, about, mission, vision, values, HSE policy)
content_blocks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key TEXT NOT NULL UNIQUE, -- e.g. 'intro', 'about', 'mission_vision', 'hse_policy', 'value_1'
  group_name  TEXT NOT NULL,        -- 'about' | 'values' | 'home' | 'legal'
  title_ar    TEXT NOT NULL,
  title_en    TEXT NOT NULL,
  body_ar     TEXT NOT NULL,
  body_en     TEXT NOT NULL,
  media_id    UUID REFERENCES media_assets(id),
  sort_order  INT NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Company history timeline (p. 13: 2000, 2013, 2020, 2023, 2025 + future years)
timeline_milestones (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  year           SMALLINT NOT NULL,
  title_ar       TEXT NOT NULL,
  title_en       TEXT NOT NULL,
  description_ar TEXT NOT NULL,
  description_en TEXT NOT NULL,
  sort_order     INT NOT NULL DEFAULT 0,
  is_published   BOOLEAN NOT NULL DEFAULT TRUE
);

-- 5. Organizational structure tree (p. 15)
org_nodes (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id     UUID REFERENCES org_nodes(id) ON DELETE SET NULL,
  title_ar      TEXT NOT NULL,
  title_en      TEXT NOT NULL,
  department_ar TEXT,
  department_en TEXT,
  sort_order    INT NOT NULL DEFAULT 0,
  is_published  BOOLEAN NOT NULL DEFAULT TRUE
);

-- 6. Services / Business Divisions (3 core pillars + expandable sub-services)
services (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           TEXT NOT NULL UNIQUE,
  pillar_code    TEXT NOT NULL, -- 'construction' | 'landscaping' | 'supplies' | 'infrastructure' | 'fm_cleaning' | 'equipment'
  title_ar       TEXT NOT NULL,
  title_en       TEXT NOT NULL,
  summary_ar     TEXT NOT NULL,
  summary_en     TEXT NOT NULL,
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  icon_key       TEXT,
  cover_media_id UUID REFERENCES media_assets(id),
  sort_order     INT NOT NULL DEFAULT 0,
  is_featured    BOOLEAN NOT NULL DEFAULT TRUE,
  is_published   BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Client organizations (ministries, municipalities, private clients)
client_entities (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           TEXT NOT NULL UNIQUE,
  name_ar        TEXT NOT NULL,
  name_en        TEXT NOT NULL,
  sector         TEXT NOT NULL DEFAULT 'government'
                 CHECK (sector IN ('government','semi_government','private')),
  governorate_ar TEXT,
  governorate_en TEXT,
  logo_media_id  UUID REFERENCES media_assets(id),
  sort_order     INT NOT NULL DEFAULT 0,
  is_published   BOOLEAN NOT NULL DEFAULT TRUE
);

-- 8. Projects & Government Track Record (seeded from verified p. 38–114 data)
projects (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                TEXT NOT NULL UNIQUE,
  reference_code      TEXT, -- e.g. 'PRE/24/157', 'DGB/071/24', '2024/5'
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
  contract_value_omr  NUMERIC(12,3), -- OMR uses 3 decimal places (baisas)!
  show_value_publicly BOOLEAN NOT NULL DEFAULT FALSE,
  start_date          DATE,
  completion_date     DATE,
  year                SMALLINT,
  source_pages        TEXT, -- internal traceability e.g. 'pp. 42-44, 70-71, 75'
  is_featured         BOOLEAN NOT NULL DEFAULT FALSE,
  is_published        BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order          INT NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Project media gallery
project_media (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  media_id    UUID NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
  caption_ar  TEXT DEFAULT '',
  caption_en  TEXT DEFAULT '',
  is_cover    BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order  INT NOT NULL DEFAULT 0
);

-- 10. Equipment & Fleet Registry (supports Design 4 table & Services/Fleet page)
equipment_fleet (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar          TEXT NOT NULL,
  name_en          TEXT NOT NULL,
  category_ar      TEXT,
  category_en      TEXT,
  capacity_spec_ar TEXT, -- e.g. '5000 جالون' / '1200 كغم'
  capacity_spec_en TEXT,
  model_year       SMALLINT,
  ownership        TEXT NOT NULL DEFAULT 'owned' CHECK (ownership IN ('owned','rented')),
  quantity         INT NOT NULL DEFAULT 1,
  is_published     BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order       INT NOT NULL DEFAULT 0
);

-- 11. News & Announcements
news_posts (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           TEXT NOT NULL UNIQUE,
  title_ar       TEXT NOT NULL,
  title_en       TEXT NOT NULL,
  excerpt_ar     TEXT NOT NULL DEFAULT '',
  excerpt_en     TEXT NOT NULL DEFAULT '',
  body_ar        TEXT NOT NULL,
  body_en        TEXT NOT NULL,
  cover_media_id UUID REFERENCES media_assets(id),
  published_at   TIMESTAMPTZ,
  is_published   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Website Inquiries (Quote / Vendor / Career / General)
inquiries (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_type        TEXT NOT NULL CHECK (inquiry_type IN ('quote','vendor','career','general')),
  full_name           TEXT NOT NULL,
  company_name        TEXT,
  phone               TEXT,
  email               TEXT,
  service_id          UUID REFERENCES services(id) ON DELETE SET NULL,
  message             TEXT NOT NULL,
  attachment_media_id UUID REFERENCES media_assets(id) ON DELETE SET NULL,
  status              TEXT NOT NULL DEFAULT 'new'
                      CHECK (status IN ('new','in_review','replied','archived')),
  internal_notes      TEXT DEFAULT '',
  ip_hash             TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Admin authentication & audit trail
admin_users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  full_name     TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('admin','editor')),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

audit_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  action      TEXT NOT NULL, -- 'create' | 'update' | 'delete' | 'login' | 'theme_change'
  entity_type TEXT NOT NULL,
  entity_id   TEXT,
  summary     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

*Note on Omani Rial precision:* `NUMERIC(12,3)` is deliberately chosen because OMR uses **3 decimal places** (1 OMR = 1,000 baisas, e.g. `332,756.100`, `77,326.150`, `34,832.480`).

---

## 5. Arabic (RTL) & English Support

- **Default Language & Routing:** Arabic (`ar`, `dir="rtl"`) as the primary locale at `/ar` (matching Omani government & local visitors) with full English (`en`, `dir="ltr"`) parity at `/en`. Language switcher preserves the exact current route (e.g., `/ar/projects/seeb-beautification` ↔ `/en/projects/seeb-beautification`).
- **Logical CSS Only:** All layouts use CSS Logical Properties (`margin-inline-start`, `padding-inline-end`, `inset-inline`, `text-align: start`, `border-inline-start`) so RTL and LTR are structurally mirrored without separate override stylesheets.
- **Image Mirroring Fix:** Unlike `design-1.html` and `design-3.html`—which apply `transform: scaleX(-1)` to hero photographs in RTL—real company photographs will **never** be horizontally flipped (preventing backwards Arabic signage, truck branding, and Omani license plates). Only directional UI icons (arrows, chevrons) mirror in RTL.
- **Typography & Line Height:** Self-hosted Google Fonts via `next/font/google` matched to the chosen design (e.g., `Alexandria` or `IBM Plex Sans Arabic` + `Noto Kufi Arabic` / `Readex Pro`), with generous Arabic line-height (`1.75–1.9`), zero PDF kashida elongation hacks, and clean `tabular-nums` alignment in project tables.
- **Number, Date & Currency Formatting:** Consistent Western digits (`0–9`) across tables/forms (standard in modern GCC engineering portals; optional Arabic-Indic display setting), OMR formatted with 3 decimals when baisas are non-zero (`332,756.100 ر.ع.` / `OMR 332,756.100`).
- **Bilingual Editorial Cleanup Pass:** Before launch, replace all documented PDF typos and machine-translation errors (once client approves):
  - `والمقولات` → `والمقاولات` (p. 1); `نمازج` → `نماذج` (p. 5); `والمقاوالت` / `صاللة` → `والمقاولات` / `صلالة` (p. 77); `يلدية ظفار` → `بلدية ظفار` (p. 75).
  - `The Golden Shine Company` → `Al-Ta'lluq Golden Trad. & Cont. Est.` (p. 7).
  - `The outcome` → `Al-Hasilah` (pp. 77–78).
  - `Business president` (`رئيس العمال`) → `Site Foreman` / `Head of Workers` (p. 15).
  - `The joy of work continues` (`مسرة العمل` typo for `مسيرة العمل`) → `and the journey of growth continues` (p. 13).
  - Add missing Year `2000` founding milestone to English timeline (p. 13) and translate all 20+ government project titles into clean English (p. 75).
- **Incomplete Translation Guard:** Admin UI highlights missing English or Arabic fields before publishing so neither language ever renders blank cards.

---

## 6. Admin Panel Justification & Scope

### Is an Admin Panel Justified? **Yes — Strongly.**
1. **Explicit client requirement:** More company data (new projects, photos, equipment, news, updated contact info) will arrive after launch and must be added **without code changes**.
2. **Ongoing tender activity:** The company continuously wins new government projects (as seen in late 2024 and 2025 awards on pp. 72–73, 87–89) and needs to keep its track record current for pre-qualification bids.
3. **Inquiry management:** All 4 design prototypes feature a 3-tab lead form (Request a Quote, Vendor Registration, Careers) and a Staff Login button—submissions need a secure database-backed inbox rather than lost emails or client-side `localStorage`.

### Recommended Scope (Focused CMS + Inbox — Not a Full ERP)
Build a clean, role-protected `/admin` inside the same Next.js app (avoiding unnecessary separate infrastructure):
- **Dashboard:** Counts of published projects, pending inquiries by tab, and incomplete translations.
- **Projects Manager:** Create/edit/archive projects in AR & EN, set status/progress/governorate/client/service, toggle `show_value_publicly`, upload & reorder gallery photos.
- **Services, Fleet, Timeline & Org Chart:** Full bilingual CRUD + drag/sort ordering.
- **About & Site Settings:** Edit company copy, contact info, feature flags (`show_news_section`, `show_royal_tribute`, `show_project_values`), and **1-click Theme Switcher** (`design-1` through `design-4`).
- **Media Library:** Upload images/PDFs with automatic WebP optimization, AR/EN alt text, and `is_public` flag.
- **Inquiries Inbox:** Filter Quote / Vendor / Career submissions, view/download attached CVs, update workflow status (`new` → `in_review` → `replied` → `archived`), add internal notes, and export CSV.
- **Users & Audit Log:** `admin` (full control + user management) and `editor` (content + inquiries) roles.

> **Important scope boundary:** The 4 HTML prototypes embed a fake 27 KB `localStorage` ERP (`GE`) and link to a non-existent `erp.html`. We should **strip that mock ERP completely** and confirm with the client whether "Staff Login" should open `/admin` (CMS + Inquiry Inbox), link to an external ERP they already use, or be omitted from the public header.

---

## 7. Security, SEO, Testing & Deployment

### Security
- **Data Hygiene & Privacy (Critical):**
  - Never expose raw scanned government contracts publicly (p. 103 contains the authorized signatory's Omani Civil ID; pp. 49 & 103 contain personal Gmail addresses; p. 65 contains confidential tender pricing; p. 69 logs a 70-day delay note; multiple pages contain handwritten signatures & stamps).
  - Completely remove all mock ERP seed records and base64 demo assets from `design-1..4.html`.
- **Authentication & Access Control:** Argon2id password hashing, HttpOnly + `Secure` + `SameSite=Lax` session cookies, RBAC enforcement on every Server Action / API handler (never client-only checks), rate-limited login endpoint, and audit logging of mutations.
- **Input & File Upload Hardening:** Strict Zod validation on all payloads; parameterized Drizzle queries (SQLi-safe); file uploads validated by magic bytes + size limits (images <= 5 MB, CVs PDF-only <= 5 MB), renamed to random UUID keys, stored on R2/S3 outside webroot, and served with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.
- **Bot & Abuse Prevention:** Cloudflare Turnstile + IP-hashed rate limiting (e.g., 5 submissions / 15 min) on `/api/inquiries`.
- **HTTP Security Headers:** Strict Content Security Policy (CSP), `Strict-Transport-Security`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.

### SEO (Oman & GCC Bilingual Search)
- Unique bilingual `<title>` and `<meta description>` per page, plus OpenGraph/Twitter preview cards.
- Proper `hreflang` tags (`ar-OM`, `en-OM`, `x-default`) and canonical URLs across all `/ar` and `/en` routes.
- Auto-generated `sitemap.xml` (from published DB slugs) and `robots.txt` (`Disallow: /admin`, `Disallow: /api`).
- JSON-LD Structured Data: `Organization` + `LocalBusiness` (`ConstructionBusiness`, Salalah, Dhofar, Oman, `+968 92244228`, C.R. `1066362`), `Service`, and `BreadcrumbList`.
- Performance & Core Web Vitals: WebP/AVIF responsive images via `next/image` (eliminating multi-megabyte base64 blobs), font preloading, ISR caching with on-demand revalidation when `/admin` saves changes. Target Lighthouse scores >= 90 across all 4 categories on mobile and desktop.

### Testing
- **Unit & Integration (Vitest):** Zod validators, OMR/date formatters, theme-token resolver, dynamic KPI aggregation, auth/RBAC middleware, and inquiry API endpoints (including spam/invalid file rejection).
- **End-to-End (Playwright):**
  - Public flows in both `/ar` (RTL) and `/en` (LTR) at `375×812` mobile and `1440×900` desktop: navigation, mobile menu (fixing the missing mobile login/nav bug in `design-1..4.html`), project filters, project modal/detail view, 3-tab inquiry submission, and theme switching across all 4 presets.
  - Admin flows: login → create/edit/publish a project → verify live appearance on public site → review submitted inquiry → logout.
  - **Regression Content Guard:** Automated E2E check asserting that zero demo/mistranslated strings (`مثال`, `يُضاف لاحقاً`, `The outcome`, `Business president`, `Golden Excellence`, `NATIONAL BANCORP`) ever appear in rendered public HTML.
- **Accessibility:** Keyboard-only navigation, visible focus rings, `<dialog>` Escape/focus return, WCAG AA color contrast verification (especially on Design 2's muted stone bands and Design 4's gold/navy pairs).

### Deployment
- **Hosting Option A (Recommended — Low Ops, Fast in Oman):** Dockerized Next.js on a GCC/nearby VPS (or AWS Bahrain `me-south-1` / Hetzner) behind **Cloudflare** (CDN, WAF, TLS, Turnstile) + managed PostgreSQL (or local container with automated offsite backups) + **Cloudflare R2** for media & CVs.
- **Hosting Option B (Managed PaaS):** Vercel (Next.js) + Neon/Supabase (PostgreSQL) + Cloudflare R2.
- **Operations:** `.env`-driven secrets (never committed), automated daily encrypted `pg_dump` backups to object storage with 30-day retention, Drizzle migration step in CI/CD, GitHub Actions running `lint + typecheck + vitest + playwright`, `/api/health` readiness endpoint, and uptime monitoring.

---

## 8. Milestones & Clear "Done" Conditions

| Milestone | Scope & Deliverables | Clear "Done" Condition |
|---|---|---|
| **M0: Client Sign-Off & Asset Collection** | Client chooses design (`design-1`–`4`), answers Section 10 questions, approves cleaned AR/EN copy, and supplies vector logo + real project photos. | Signed-off design choice, confirmed contact email/phone/address, approved list of publishable projects, and verified clean media folder committed/uploaded. |
| **M1: Project Foundation, DB Schema & Seed** | Initialize Next.js (TS) + Tailwind v4 + `next-intl` + PostgreSQL + Drizzle migrations; seed verified company data from `content.md` (zero fake data). | `drizzle-kit migrate` runs cleanly on fresh PostgreSQL; seed script populates verified services, clients, timeline, org nodes, and approved projects; unit tests for schema & seed pass. |
| **M2: Separated Theme Layer & Bilingual Shell** | Build tokenized theme architecture (`design-1`–`4` tokens + chosen design's layout components), RTL/LTR switching, responsive header/footer, and accessibility baseline. | Switching `active_theme` changes styling without touching data/logic; `/ar` (`dir="rtl"`) and `/en` (`dir="ltr"`) pass Playwright layout & contrast checks on mobile (`375px`) and desktop (`1440px`) with zero horizontal overflow. |
| **M3: Public Pages & Dynamic Content** | Implement Home, About (Timeline + Org Chart), Services & Fleet, Projects (filterable cards + table + modal/detail pages), Credentials, News (auto-hidden if empty), and Contact. | All pages render live PostgreSQL data with ISR; filtering, detail modals, and AR↔EN route switching pass Playwright E2E; zero hardcoded demo strings exist in rendered HTML. |
| **M4: Admin Panel & Media Pipeline** | Implement `/admin` auth (Argon2id + RBAC), CRUD for all entities, R2/S3 WebP media upload pipeline, Inquiries Inbox, Site Settings + Theme Switcher, and audit logs. | Admin can log in, create a bilingual project with an uploaded photo, publish it, and see it live on `/ar` and `/en` within seconds without code changes or redeployment; unauthorized requests to `/admin` APIs return `401`/`403`. |
| **M5: Inquiries, Security Hardening & SEO** | Wire 3-tab inquiry form (Quote/Vendor/Career + CV upload) to DB + email alerts + Turnstile + rate limiting; add CSP/security headers, `hreflang`, JSON-LD, `sitemap.xml`, `robots.txt`. | Valid form submission stores record in DB, appears in `/admin/inquiries`, and sends notification email; invalid/oversized files and spam bursts are rejected (`400`/`429`); Lighthouse SEO & Best Practices >= 90 on both locales. |
| **M6: Full QA, UAT & Production Launch** | Full Vitest + Playwright suite in CI, staging review with client, domain/DNS/SSL cutover, automated DB backup verification, and handoff documentation. | All CI tests pass green; client approves staging in AR & EN; production live on HTTPS with verified daily DB backup restore test and admin credentials handed over securely. |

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

### Recommendation for the Client
- **Primary recommendation:** **`design-1.html`** (Classic Corporate Navy & Gold) — highest credibility with Omani ministries and municipalities, effortlessly accommodates both **Trading** and **Contracting** across all governorates, and aligns cleanly with the company's gold logo.
- **Suggested enhancements to borrow from the other designs (whichever design is chosen):**
  - From **Design 4:** Add the structured **Equipment / Fleet Table** and subtle **Project Progress Bars** for ongoing contracts (like Seeb Commercial Area & Sadah Wali Residence).
  - From **Design 2:** Offer `IBM Plex Sans Arabic` + `Noto Kufi Arabic` as a crisp Arabic engineering typography option if the client wants a sharper technical feel than `Alexandria`.
  - From **Design 3:** Maintain generous editorial whitespace on About/Credentials sections.

---

## 10. Questions & Missing Data for the Client

### A. Blocking Decisions (Needed Before Building)
1. **Chosen Design:** Which of `design-1` through `design-4` do you choose (and would you like Design 4's Equipment Fleet Table included if choosing Design 1/2/3)?
2. **Official Company Name & Spelling:** Please confirm the exact bilingual display name to standardize everywhere:
   - Arabic: `مؤسسة التألق الذهبية للتجارة والمقاولات` *(note: cover p. 1 has typo `والمقولات`; HTML designs say `التألق الذهبي للمقاولات`)*
   - English: `Al-Ta'lluq Golden Trad. & Cont. Est.` *(vs `AL Talluq Golden` in logo, `The Golden Shine Company` on p. 7, `Golden Excellence Contracting` in HTML designs)*
3. **Official Contact Email:** Four different emails appear across the documents — which one should go on the website, and would you like a professional domain email (e.g., `info@altalluqgolden.om`)?
   - `altalluqgoldentraed@gmail.com` *(pp. 77–78 — note possible typo `traed`)*
   - `ALTALLUGOMAN@GMAIL.COM` *(p. 72 — spelled with `G`)*
   - `musallam123@gmail.com` / `musallam123mn@gmail.com` *(pp. 49, 103 — appear personal; assumed private)*
4. **Staff Login / ERP Clarification:** The 4 design prototypes include a `Staff Login` button pointing to a missing `erp.html`. Should that button: (a) open our new website **Admin CMS & Inquiry Inbox** (`/admin`), (b) link to an existing external ERP URL, or (c) be hidden from the public header?
5. **Domain & Hosting:** Do you already own a domain name (`.om` or `.com`) and hosting/VPS, or should we provision them?

### B. Privacy, Legal & Visibility Sign-Off
6. **Public Contract Values:** Should exact contract amounts (in OMR) from government awards be displayed publicly on the website, shown as approximate ranges, or kept hidden (showing only project title, client, governorate, year, and status)?
7. **Raw Contract Scans (Privacy Alert):** Pages 38–114 contain official scans with personal Civil IDs (p. 103), personal emails (pp. 49, 103), handwritten signatures, bank guarantee details, pricing schedules (p. 65), and a 70-day delay note (p. 69). **Our plan is NOT to publish any raw scanned legal contracts publicly**—only structured project summaries and verified client names. Please confirm.
8. **Royal Tribute Page (p. 3):** Should the website include a dedicated Omani Royal Tribute section (Late Sultan Qaboos & HM Sultan Haitham), or keep that exclusive to the printed PDF profile?

### C. Content, Corrections & Data Discrepancies Found in `client.pdf`
9. **Editorial Cleanup Permission:** May we correct obvious Arabic typos and machine-translation errors from the PDF while preserving exact meaning? Specifically:
   - `The outcome` → `Al-Hasilah` *(pp. 77–78)*
   - `Business president` (`رئيس العمال`) → `Site Foreman` / `Head of Workers` *(p. 15)*
   - `مسرة العمل` / `The joy of work continues` → `مسيرة العمل` / `and the journey continues`, plus add the missing `2000` founding bullet in English *(p. 13)*
   - `public construction` / `public supplies` → `General Construction` / `General Supplies`; `اللانداسكيب` → `اللاندسكيب` / `تنسيق المواقع` *(pp. 17–35)*
   - Table typos on p. 75 (`يلدية ظفار` → `بلدية ظفار`, `٠٠٣` → confirm `300` housing units in Sahal Hamran, `رقم ٠١` → confirm `Zone 10` per pp. 53 & 60).
10. **Project Value Discrepancies to Verify:**
    - **Sur Fishing Port Walkway (p. 38):** Line items `4,000 + 120,920 = 124,920 OMR`, while the letter total and p. 75 table state `142,920 OMR`. Which figure is correct?
    - **Al-Ebdaa School Maintenance, Saham (pp. 49, 69, 75):** English work order states `33,900 OMR`, Arabic work order & p. 75 state `54,300 OMR`, and handover certificate (p. 69) states `52,500 OMR` after variation. Confirm which figure (if public) to record.
11. **Including Newer / Unlisted Projects:** The 20-row table on p. 75 omits the two largest recent contracts (`Seeb / Al-Khoudh 6th Beautification — 532,937 OMR`, p. 72; `Sadah Wali Residence — 332,756.100 OMR`, p. 73) as well as contracts from pp. 79–114 (Environment Authority Green Belt in Taqah & Mirbat, Dhofar Municipality Parthenium 2023/2025, New Salalah Cleaning, Equipment Rental, Craft Industries, Al-Wafa Center, Al-Wusta Municipality, etc.). Confirm we should include all of them in the website portfolio—and share current `%` completion for ongoing 2025–2026 projects!
12. **Expanded Services Scope:** Should the website list only the 3 pillars on p. 17, or expand to showcase all 6 proven capabilities (adding **Water/Sewage/Civil Infrastructure**, **Municipal Cleaning & Facilities Management**, and **Heavy Equipment & Recovery Rental**)?

### D. Missing Assets & Contact Details
13. **Official Vector Logo & Brand Guidelines:** Please provide the logo in SVG/AI/transparent PNG (with the exact preferred spelling: `Al-Ta'lluq Golden`).
14. **Real Project Photography (Critical Gap):** Many images in `client.pdf` are low-res/stock/watermarked (e.g., p. 20 Victorian 3D house, p. 27 US suburban yard, p. 30 `GAV` watermark, p. 31 sky watermark) or show **HSE safety violations** (p. 19 workers welding inside a raised loader bucket without hard hats; worker handling gas cylinder without PPE). Please provide clean, high-resolution, captioned real photos of completed & ongoing projects (or confirm which extracted photos from `site-data/assets/` are approved).
15. **Additional Contact & Location Details:**
    - Exact Google Maps link/coordinates for the Al-Hasilah, Salalah office.
    - Official WhatsApp Business number, office working hours, and whether Fax `23294645` (p. 103) is still active.
    - Do any branches exist outside Salalah (the HTML prototypes list fake Muscat/Duqm branches), or is Salalah the sole headquarters serving all Oman governorates?
    - What URLs/content are encoded in the QR codes on pages 1 and 78?
    - Any official social media accounts (Instagram, LinkedIn, X) to link in the footer?
16. **Equipment Fleet List & News:** If showcasing a Fleet section, please provide the real list of owned/rented machinery (name, capacity, count/year) and any real news items/announcements for launch (otherwise the News section will stay cleanly hidden until you publish your first post via `/admin`).
