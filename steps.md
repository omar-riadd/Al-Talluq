# Execution Steps — Al-Ta'lluq Golden Trad. & Cont. Est.

> **For any fresh AI session starting here:** Follow this file from top to bottom. Do **not** skip ahead, invent features outside `plan.md` / `tech-stack.md`, or guess unconfirmed client facts.

## How to Work Through These Steps

1. **Read context first (once per session):** Read `tech-stack.md`, `plan.md`, and this `steps.md`. Read `content.md` *(local-only, gitignored)* only when seeding verified company facts in Step 1.6.
2. **Pick the first unchecked step (`- [ ]`)** and execute **only that step**.
3. **Ask before:** installing global tools (`pnpm`), adding dependencies not listed in `tech-stack.md`, deleting files, or running destructive commands.
4. **Never leak/commit private data:** Never commit `client*.pdf`, `site-data*/`, `content*.md`, or `.env*`. Never put raw Civil IDs, Passport numbers, personal Gmails, MOF Beneficiary IDs, Bank Account numbers, official document/contract scans, or watermarked/HSE-unsafe PDF images into code, seeds, or R2.
5. **After finishing EVERY step:**
   - Run every command listed under **Verify** for that step and confirm it passes.
   - Change `- [ ]` to `- [x]` in this file and append `(done: YYYY-MM-DD, commit: <short-sha>)`.
   - Update `.agent/STATE.md` with the current stopping point.
   - Run `git status --ignored -s` to confirm no ignored/secret files are staged, then make **one focused commit** and push to `origin main`.
   - Report back concisely: **what changed / how to test / what you're unsure about**.

---

## Milestone 1 — Foundation, Drizzle Schema, Better Auth & Editable Seed *(Start Now)*

- [x] **Step 1.1 — Local Environment & `pnpm` Setup** (done: 2026-12-28, commit: `5e07fba`)
  - **Goal:** Ensure Node.js 24 LTS, `pnpm`, and local PostgreSQL are ready for development.
  - **Actions:**
    - Check `node -v`, `pnpm -v`, and PostgreSQL service status (`pg_isready`).
    - If `pnpm` is missing, **ask the user before installing** (e.g., `corepack enable && corepack prepare pnpm@latest --activate` or `npm i -g pnpm`).
    - Create a local dev database (e.g., `altalluq_dev`) and test database (`altalluq_test`) in PostgreSQL.
  - **Verify:** `node -v` (v24.x), `pnpm -v`, and `psql "$DATABASE_URL" -c "SELECT 1;"` succeed.

- [x] **Step 1.2 — Next.js 16 + Tailwind v4 + Strict TypeScript Scaffold** (done: 2026-12-28, commit: `ae260c7`)
  - **Goal:** Create the single TypeScript application locked in `tech-stack.md`.
  - **Actions:**
    - Initialize Next.js 16 (`>=16.5.2`, App Router), React 19, TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), Tailwind CSS v4, ESLint, and Prettier using `pnpm`.
    - Commit `pnpm-lock.yaml` and `.env.example` (listing `DATABASE_URL`, `DATABASE_URL_DIRECT`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `R2_*` public & private bucket vars, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `INQUIRY_NOTIFY_EMAIL`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `IP_HASH_SALT`).
    - Verify `.gitignore` still blocks `client.pdf`, `site-data/`, `content.md`, `.env*`, `.next/`, `node_modules/`, and `playwright-report/`.
    - Add scripts to `package.json`: `dev`, `build`, `start`, `lint`, `format:check`, `typecheck`, `test`, `test:e2e`.
  - **Verify:** `pnpm typecheck && pnpm lint && pnpm build` pass with exit code 0; `git status --ignored -s` confirms `client.pdf`, `site-data/`, and `content.md` stay ignored.

- [x] **Step 1.3 — Testing Harness (Vitest + Playwright) & GitHub Actions CI** (done: 2026-12-28, commit: `0ba2ede`)
  - **Goal:** Have automated unit, E2E, and CI checks working before writing features.
  - **Actions:**
    - Configure **Vitest** (with `@vitejs/plugin-react` or Node env for server/logic tests) + one smoke unit test.
    - Configure **Playwright** (Chromium, mobile `375×812` & desktop `1440×900` viewports) + one smoke test loading the app.
    - Add `.github/workflows/ci.yml` running `pnpm typecheck`, `pnpm lint`, `pnpm test`, Playwright E2E (with a PostgreSQL service container), and `pnpm build` on push and PR.
  - **Verify:** `pnpm test` and `pnpm test:e2e` pass locally; YAML syntax in `.github/workflows/ci.yml` is valid.

- [x] **Step 1.4 — PostgreSQL + Drizzle ORM Schema & Initial Migration** (done: 2026-12-28, commit: `6ce82f4`)
  - **Goal:** Implement the exact relational schema in `plan.md` §4 with Drizzle ORM + Drizzle Kit.
  - **Actions:**
    - Configure `src/db/index.ts` (pooled connection for runtime, direct `DATABASE_URL_DIRECT` for `drizzle-kit migrate`) and `drizzle.config.ts`.
    - Define all tables in `src/db/schema/`:
      - Better Auth + 2FA + DB rate limit: `user`, `session`, `account`, `verification`, `two_factor`, `rate_limit`.
      - Media & Settings: `media_assets` (with `CHECK` enforcing `public_url IS NULL` when `bucket_visibility = 'private'`), `site_settings` (single-row `id = 1`, `active_theme`, `placeholder_fields`, `kpi_overrides`, `numeral_style`, feature flags).
      - CMS Entities (each with `_ar`/`_en` fields, `publication_status IN ('draft','published','private')`, `is_placeholder`, timestamps): `content_blocks`, `timeline_milestones`, `org_nodes`, `services`, `client_entities`, `projects` (`NUMERIC(12,3)` for OMR), `project_media` (with partial unique index `UNIQUE (project_id) WHERE is_cover = TRUE`), `awards`, `gallery_items`, `equipment_fleet`, `news_posts`.
      - Ops: `inquiries` (with `locale`, `subject_or_category`, `extra_fields`, `consent_accepted_at`, `consent_version`), `audit_logs`, `rate_limits`.
    - Create all 11 indexes from `plan.md` §4F and generate the initial Drizzle SQL migration.
  - **Verify:** `pnpm drizzle-kit migrate` runs cleanly on a fresh database; `psql` confirms all tables, CHECK constraints, and indexes exist.

- [x] **Step 1.5 — Better Auth + Mandatory Admin 2FA + Server-Side RBAC** (done: 2026-12-28, commit: `8ae4a7a`)
  - **Goal:** Lock down authentication and authorization per `tech-stack.md` and `plan.md` §6–§7.
  - **Actions:**
    - Configure Better Auth (`src/lib/auth.ts`) with Drizzle adapter, `emailAndPassword` (`disableSignUp: true`), `twoFactor` plugin, `rateLimit` (`storage: "database"` with stricter `customRules` on `/sign-in/email` and `/two-factor/*`), and `role` (`'admin' | 'editor'`) + `isActive` user fields.
    - Mount Route Handler at `src/app/api/auth/[...all]/route.ts`.
    - Implement shared server guard `requireAuth({ roles, require2FA })` in `src/lib/auth-guard.ts` that verifies session + active user + role + TOTP 2FA status directly against PostgreSQL (never trust middleware alone).
    - Add CLI bootstrap script (`src/db/seed-admin.ts` / `pnpm seed:admin`) reading initial admin email/password from env vars (never hardcoded) so the first `admin` account can be created safely.
  - **Verify:** Vitest tests prove: public sign-up is rejected; `requireAuth` rejects unauthenticated (`401`), inactive users, wrong role (`403`), and `admin` without 2FA (`403`) on privileged actions.

- [x] **Step 1.6 — Verified + Placeholder-Aware Idempotent Seed** (done: 2026-12-28, commit: `e683c0a`)
  - **Goal:** Populate PostgreSQL with verified facts from `content.md` and clearly marked editable `[PLACEHOLDER]` records so M2–M5 work immediately without client blockers.
  - **Actions:**
    - Write idempotent `src/db/seed.ts` (`pnpm db:seed`):
      - `site_settings`: verified company legal name (`مؤسسة التألق الذهبية للتجارة والمقاولات` / `Al-Ta'lluq Golden Trad. & Cont. Est.`), C.R. `1066362`, founded `2000`, Al-Hasilah / Salalah / P.O. Box `98` / P.C. `215`, phone `+968 92244228`, `active_theme = 'design-1'`, `show_project_values = false`, `show_news_section = false`, `show_royal_tribute = false`, `show_admin_nav_link = false`; clearly marked `[PLACEHOLDER]` values for unconfirmed email, WhatsApp, working hours, map coordinates, and social links tracked in `placeholder_fields`.
      - `content_blocks`: Intro, About, Mission & Vision, Values, HSE Commitment, and bilingual `/privacy` policy (`v1.0` Oman PDPL template marked `is_placeholder = true` for final legal/contact review).
      - `timeline_milestones` (2000, 2013, 2020, 2023, 2025) and `org_nodes` (p. 15 structure with cleaned `Site Foreman` label).
      - `services` (6 proven operational lines with clean ASCII slugs), `client_entities` (verified Omani ministries/municipalities), and `projects` (32 scan-backed contracts published with `show_value_publicly = false` and exact award-letter OMR stored privately; 6 table-only p. 75 rows seeded as `publication_status = 'draft'` + `is_placeholder = true`).
      - Placeholder draft/editable entries for `awards`, `gallery_items`, and `equipment_fleet` (p. 65 equipment types without confidential rates).
    - **Zero raw PII check:** Confirm zero Civil ID, personal Gmail, MOF Beneficiary ID, or designer phone strings exist anywhere in seed files.
  - **Verify:** Running `pnpm db:seed` twice in a row succeeds idempotently; Vitest seed tests verify record counts, zero PII strings, `draft` state on table-only projects, and `show_value_publicly = false`.

---

## Milestone 2 — Separated Theme Layer (`design-1..4`) & Bilingual RTL/LTR Shell

- [x] **Step 2.1 — `next-intl` Bilingual Routing, Bidi Helpers & Arabic Search Normalization** (done: 2026-12-28, commit: `4950779`)
  - **Goal:** Establish rock-solid `/ar` (default RTL) and `/en` (LTR) routing and formatting utilities.
  - **Actions:**
    - Configure `next-intl` with `locales: ['ar', 'en']`, `defaultLocale: 'ar'`, `localePrefix: 'always'`, redirecting `/` → `/ar`, and **explicitly excluding `/admin`, `/api`, `/_next`, and static files** from locale routing.
    - Create `messages/ar.json` and `messages/en.json` for all static UI chrome (navigation, filters, form labels, errors, empty states, PDPL consent notice).
    - Create `src/lib/format.ts`: `formatOMR()` (3 decimals when baisas non-zero, respects `numeral_style`), `formatDate()` (explicit `calendar: 'gregory'` + `timeZone: 'Asia/Muscat'`), `normalizeArabic()` (`أ/إ/آ→ا`, `ة→ه`, `ى→ي`, strip diacritics), and `<BidiLtr>` wrapper (`<bdi dir="ltr">`) for phones, emails, C.R., and tender codes.
  - **Verify:** Vitest tests cover `formatOMR`, Gregorian/`Asia/Muscat` formatting, `normalizeArabic`, and route exclusion rules.

- [x] **Step 2.2 — Separated Tokenized Theme Layer (`design-1`–`design-4`)** (done: 2026-12-28, commit: `89e80f5`)
  - **Goal:** Implement all 4 design skins cleanly via CSS custom properties + thin presentation wrappers without coupling business/data logic.
  - **Actions:**
    - Inspect CSS tokens and fonts from `design-1.html`–`design-4.html` (stripping all base64 blobs and the mock `GE` ERP script).
    - Load fonts via `next/font/google`: `Alexandria` (`design-1`), `IBM Plex Sans Arabic` + `Noto Kufi Arabic` (`design-2`), `Markazi Text` + `Readex Pro` (`design-3`), `Almarai` + `Lalezar` (`design-4`).
    - Define `data-theme="design-1"` through `data-theme="design-4"` token sheets in Tailwind v4 CSS using **logical CSS properties only** (`ms-*`, `pe-*`, `text-start`, `border-s-*`).
    - Ensure real photographs are **never** flipped with `scaleX(-1)` in RTL (only directional icons and non-photo decorative vector art like Design 4's SVG excavator may mirror).
    - Build clean, theme-aware SVG placeholder frames (`[PLACEHOLDER]` badge in non-production preview) for missing company photos/logo.
  - **Verify:** `pnpm typecheck && pnpm build` succeed; toggling `active_theme` between `design-1..4` changes CSS tokens and fonts cleanly without touching queries or route logic.

- [x] **Step 2.3 — Bilingual Responsive Header, Mobile Drawer & Footer Shell** (done: 2026-12-28, commit: `f957489`)
  - **Goal:** Build the shared public layout shell with accessible RTL/LTR navigation.
  - **Actions:**
    - Build `src/app/[locale]/layout.tsx` setting `<html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} data-theme={settings.activeTheme}>`.
    - Build Header with logo (or clean text/SVG mark), nav links (auto-hiding News when 0 published posts / `show_news_section = false`, auto-hiding Gallery when `show_gallery_section = false`), accessible mobile drawer menu (fixing the prototype mobile menu bug), 1-to-1 Language Switcher preserving current route/slug, and optional `/admin` link controlled by `show_admin_nav_link`.
    - Build Footer with verified Salalah HQ address, `<BidiLtr>` phone/C.R., quick links, and `/privacy` link.
  - **Verify:** Playwright tests verify `/` redirects to `/ar`, `/ar` (`dir="rtl"`) and `/en` (`dir="ltr"`) switch cleanly, mobile drawer opens/closes with keyboard & Escape, and zero horizontal overflow occurs at `375×812` and `1440×900` across all 4 themes.

---

## Milestone 3 — Public Pages & Dynamic Content *(Preview-Ready)*

- [x] **Step 3.1 — Public Read-Only Data Access Layer & Strict DTO Projections** (done: 2026-12-28, commit: `a26832c`)
  - **Goal:** Guarantee public pages can NEVER leak `draft`/`private` rows, hidden contract values, or internal fields.
  - **Actions:**
    - Create `src/lib/queries/public.ts` with explicit Drizzle column selections (no `SELECT *`).
    - Enforce `publication_status = 'published'` on every public query.
    - Strip `contract_value_omr` on the server whenever `site_settings.show_project_values === false` OR `project.show_value_publicly === false`.
    - Never select or return `source_pages`, `internal_notes`, `ip_hash`, or `bucket_visibility = 'private'` media.
    - Implement dynamic KPI computation (years since `2000`, published projects, governorates, clients, fleet units) merged with optional `site_settings.kpi_overrides`, tagged for Next.js on-demand revalidation (`revalidateTag`).
  - **Verify:** Vitest tests against test Postgres prove `draft`/`private` items are never returned, hidden OMR values are `null`/omitted in DTOs, and internal fields are absent.

- [x] **Step 3.2 — Home Page (`/[locale]`)** (done: 2026-12-28, commit: `cb07c23`)
  - **Goal:** Render the dynamic, theme-adaptive landing page.
  - **Actions:**
    - Implement theme-adaptive Hero, Dynamic KPI Strip, Company Intro, Core Services Grid, Featured Projects (interactive status filter + accessible `<dialog>` quick-view modal with Escape/focus return + link to detail page), Government Entities/Clients Strip, Latest News (auto-hidden when empty), and Contact CTA band.
  - **Verify:** Home renders live PostgreSQL records in both `/ar` and `/en` across all 4 themes; `pnpm typecheck && pnpm build` pass.

- [x] **Step 3.3 — About (`/[locale]/about`) & Services / Fleet (`/[locale]/services`, `/[locale]/services/[slug]`)** (done: 2026-12-28, commit: `e758917`)
  - **Goal:** Showcase verified company history, org structure, operational divisions, and equipment capabilities.
  - **Actions:**
    - `/about`: Intro & Overview, Mission & Vision, interactive 2000–2025 Timeline, Organizational Structure tree, HSE & Quality Commitment, and optional Royal Tribute section (`show_royal_tribute`).
    - `/services` & `/services/[slug]`: Service cards/details from DB, linked published projects per service, and Equipment/Fleet Table (controlled by `show_fleet_section`, borrowing Design 4's structured table cleanly in all themes).
  - **Verify:** All routes render in AR & EN; invalid service slugs return proper localized `404`.

- [x] **Step 3.4 — Projects Portfolio & Track Record (`/[locale]/projects`, `/[locale]/projects/[slug]`)** (done: 2026-12-28, commit: `be1a631`)
  - **Goal:** Provide a tender-officer-ready filterable portfolio and engineering register.
  - **Actions:**
    - Implement multi-facet filtering by Service, Governorate, Client Entity, Year, Execution Status (`preparation`/`ongoing`/`paused`/`completed`), and Arabic-normalized keyword search (URL query-param synced so links are shareable).
    - Implement toggle between Card Grid (with progress bars on ongoing contracts) and Engineering Register Table (`tabular-nums`, `<BidiLtr>` codes/values).
    - Implement `/projects/[slug]` detail page with verified metadata, client/service badges, and public photo gallery.
  - **Verify:** Filtering, Arabic search normalization (`الابداع`/`الإبداع`), view toggle, and detail pages work in both locales; unpublished slugs return `404`.

- [x] **Step 3.5 — Credentials & Awards, Gallery, News, Privacy Policy & Contact Shell** (done: 2026-12-28, commit: `ea6b1d4`)
  - **Goal:** Complete all remaining public routes.
  - **Actions:**
    - `/credentials`: Directory of government/client entities (`client_entities`), Awards/Certifications/Classifications (`awards`), C.R. `1066362` verification badge, and optional sanitized Company Profile PDF download button (only shown when `profile_pdf_media_id` is set and public).
    - `/gallery`: Categorized public photography (`gallery_items`) with category filter and lightbox dialog.
    - `/news` & `/news/[slug]`: Bilingual announcements (graceful empty state if visited directly while `show_news_section = false`).
    - `/privacy`: Bilingual Oman PDPL privacy policy rendered from editable `content_blocks`, detailing EU cloud sub-processors, retention, and erasure contact.
    - `/contact`: Verified Salalah (Al-Hasilah) address, map embed/link, `<BidiLtr>` phone/WhatsApp/email/hours, and React Hook Form + Zod 3-tab form UI (Quote / Vendor / Career with `<= 4 MB` PDF CV input and unchecked Oman PDPL cross-border consent checkbox linking to `/privacy`).
  - **Verify:** All routes render cleanly in `/ar` and `/en` with zero hydration warnings; `pnpm typecheck && pnpm lint && pnpm build` pass.

- [x] **Client v2 Content Sync (`client-v2.pdf`, 101 pages)** (done: 2026-12-28; delta in `changes.md`)
  - **Applied all 8 approved client-v2 decisions:** Migration `0002_v2_vat_and_service_capabilities.sql` (`site_settings.vat_number`, `services.capabilities_ar/en`, no `team_members` table); updated HQ (`Muscat Business Centre – Mezzanine Floor`, `Al Markaz Al Tijari St, Salalah`, GPS `17.022600, 54.093090`), phone `+968 9224 4228`, VAT `OM1100181500`, CR `1066362`, confirmed founding year `2000`, confirmed official email `altalluqgoldentraed@gmail.com`, hidden fax; exact 6 v2 services with 4 capabilities each; GM message only (no staff profiles/CVs); 5 text-only classifications (no document scans); 30 published / 8 draft projects (Seeb & Sadah draft, values hidden, verified v1 dates/values retained with provenance); hidden equipment section & client count KPI; idempotent `runSeed()` explicitly unpublishes replaced/removed legacy records with PostgreSQL integration + E2E test coverage.

- [x] **Step 3.6 — Public Playwright E2E Suite & Regression Content Guard** (done: 2026-12-28)
  - **Goal:** Lock in bilingual layout, accessibility, and content-hygiene regressions before building `/admin`.
  - **Actions:**
    - Add Playwright tests covering `/ar` & `/en` at `375×812` and `1440×900`: navigation, language switching on dynamic slugs, project filtering & `<dialog>` keyboard Escape/focus return, bidi formatting of `+968 9224 4228` & VAT `OM1100181500`, `/privacy` route, switching across `design-1..4`, and v2 visibility guards (3 KPIs / hidden client count, visible GM message, hidden fleet section, hidden fax, Seeb & Sadah return `404`).
    - Add **Regression Content Guard** asserting zero legacy/mistranslated strings (`مثال`, `يُضاف لاحقاً`, `The outcome`, `Business president`, `Golden Excellence`, `NATIONAL BANCORP`) appear in rendered public HTML.
  - **Verify:** `pnpm test && pnpm test:e2e` pass 100% green.

---

## Milestone 4 — Admin Panel (`/admin`), RBAC + 2FA & R2/`sharp` Pipeline

- [x] **Step 4.1 — `shadcn/ui` Setup, `/admin` Auth + Mandatory 2FA & Dashboard** (done: 2026-12-29)
  - **Goal:** Build the confirmed `/admin` shell with Better Auth + TOTP 2FA and placeholder visibility.
  - **Actions:**
    - Initialize `shadcn/ui` for `/admin` components (tables, forms, dialogs, badges, tabs, toasts).
    - Build `/admin/login` (email + password) and `/admin/2fa` (TOTP QR enrollment + backup codes + verification; block `admin` role from privileged actions until `twoFactorEnabled = true`).
    - Build `/admin` layout with internal AR/EN UI toggle, role-aware sidebar (`admin` vs `editor`), and logout.
    - Build `/admin` Dashboard: live counts (published/draft/private items, new inquiries by tab), **Incomplete Translations** list, and **Placeholders Remaining** tracker (`is_placeholder = true` across all tables + `site_settings.placeholder_fields`) with direct edit links.
  - **Verify:** Unauthenticated `/admin` redirects to `/admin/login`; `admin` must complete TOTP 2FA; Dashboard lists all seeded placeholders accurately.

- [x] **Step 4.2 — Cloudflare R2 (EU Public + Private) + `sharp` Media Pipeline** (done: 2026-12-29)
  - **Goal:** Build secure, Vercel-compatible image & document upload/download handling.
  - **Actions:**
    - Implement `src/lib/storage/r2.ts` supporting two isolated R2 buckets (public EU bucket + private EU bucket; plus local filesystem/mock adapter for automated Vitest/Playwright CI runs when R2 env vars are absent).
    - Build admin upload handler (`<= 4 MB` cap respecting Vercel's 4.5 MB body limit): inspect real file magic bytes (`JPEG`/`PNG`/`WebP`/`PDF`), re-encode raster images through `sharp` (strip EXIF metadata, output WebP/AVIF, extract width/height), reject untrusted SVGs (allow sanitized SVG only for `admin` role), generate random UUID keys, and insert into `media_assets`.
    - Add `admin`-only presigned R2 PUT endpoint for large assets (e.g., 5–20 MB sanitized Company Profile PDF) with strict `Content-Type` & `Content-Length` bounds.
    - Build `/api/admin/attachments/[id]` Route Handler verifying `requireAuth({ roles: ['admin', 'editor'] })`, streaming private R2 objects with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`, and writing a `download_cv` entry to `audit_logs`.
    - Build `/admin/media` library UI (upload, bilingual alt text, copy/attach, safe delete).
  - **Verify:** Vitest tests verify magic-byte validation, `> 4 MB` rejection, EXIF stripping, SVG restriction to `admin`, `public_url IS NULL` for private assets, and `401` on unauthenticated `/api/admin/attachments/[id]`.

- [x] **Step 4.3 — `/admin` CRUD: Services, Projects, Awards, Clients & Gallery** (done: 2026-12-29)
  - **Goal:** Make all core portfolio & credential entities fully editable in AR & EN via Server Actions.
  - **Actions:**
    - Implement Zod-validated Server Actions (`requireAuth` on every action + `audit_logs` + `revalidateTag`/`revalidatePath`) and `shadcn/ui` + React Hook Form screens for:
      - `/admin/services` (CRUD, pillar code, sort order, cover image, `draft`/`published`/`private`, `is_placeholder`)
      - `/admin/projects` (CRUD, client/service/governorate/wilayat, execution status + `%` progress, OMR value + `show_value_publicly`, multi-image gallery upload/reorder + single cover selector, `draft`/`published`/`private`, `is_placeholder`)
      - `/admin/awards` (CRUD for awards/certifications/classifications)
      - `/admin/clients` (CRUD + logo upload)
      - `/admin/gallery` (CRUD + category + optional project link)
    - Enforce **Strict Publish Translation Guard** on the server: reject `publication_status = 'published'` unless required `_ar` AND `_en` fields are non-empty.
    - Restrict permanent `DELETE` to `admin` role only (`editor` receives `403`).
  - **Verify:** Vitest & manual checks confirm publishing a project updates `/ar/projects` and `/en/projects` immediately via revalidation, incomplete bilingual items cannot be published, and `editor` cannot delete.

- [x] **Step 4.4 — `/admin` CRUD: Company Details, Site Settings, Theme Switcher & Supporting CMS** (done: 2026-12-29)
  - **Goal:** Make 100% of site copy, settings, and design selection editable without code.
  - **Actions:**
    - Build `/admin/settings` (**`admin` only**; read-only for `editor`): edit all `site_settings` fields (legal names, contacts, working hours, map URL/coords, social links, hero copy, logo/OG/profile PDF, KPI overrides, numeral style, feature flags, `placeholder_fields` checklist, and **1-click Theme Switcher** `design-1..4`).
    - Build `/admin/content` (Content Blocks including About/Mission/HSE/`/privacy`), `/admin/timeline`, `/admin/org-chart`, `/admin/fleet`, and `/admin/news` with bilingual CRUD, sort ordering, `publication_status`, `is_placeholder`, audit logging, and cache revalidation.
  - **Verify:** Switching `active_theme` in `/admin/settings` immediately updates public `/ar` and `/en`; `editor` attempting a settings mutation receives `403`.

- [x] **Step 4.5 — `/admin/inquiries`, `/admin/users`, `/admin/audit-logs` & Admin E2E Suite** (done: 2026-12-29)
  - **Goal:** Complete Inquiry Inbox (with Oman PDPL erasure), staff/role management, audit log viewer, and end-to-end RBAC verification.
  - **Actions:**
    - Build `/admin/inquiries`: filter by tab (`quote`/`vendor`/`career`/`general`) & workflow status (`new`/`in_review`/`replied`/`archived`), edit status & internal notes, securely download CVs via `/api/admin/attachments/[id]`, **formula-safe CSV export** (prefixing `=`, `+`, `-`, `@`, `\t`, `\r` with `'`, `admin` only), **1-click PDPL Data Subject Erasure** (`admin` only: deletes inquiry row + private R2 CV object + writes PII-free `pdpl_erasure` audit entry), and 12-month archived CV purge action (`admin` only).
    - Build `/admin/users` (`admin` only: create staff account, assign `admin`/`editor`, activate/deactivate, view 2FA enrollment status) and `/admin/audit-logs` (`admin` only, filterable read-only log).
    - Write Playwright Admin E2E suite testing: login + 2FA → create/publish project with photo → verify live on `/ar` & `/en` → verify `draft`/`private` returns `404` publicly → review/download/erase inquiry → verify `editor` gets `403` on settings/users/delete/export and unauthenticated gets `401`.
  - **Verify:** `pnpm test && pnpm test:e2e` pass 100% green, including CSV formula-injection unit tests.

---

## Milestone 5 — Inquiries, Security Hardening, SEO & Automated Guards

- [x] **Step 5.1 — Public Inquiry API (`POST /api/inquiries`), Turnstile, PG Rate Limiting & Resend** (done: 2026-12-29)
  - **Goal:** Wire the 3-tab public contact form with production-grade spam, upload, PDPL, and notification handling.
  - **Actions:**
    - Implement `POST /api/inquiries` Route Handler:
      1. Verify **Cloudflare Turnstile** token server-side *first* (reject bots before touching Neon).
      2. Enforce atomic PostgreSQL sliding-window rate limit (`rate_limits` table keyed by salted SHA-256 IP hash, e.g. 5 submissions / 15 min) with opportunistic expired-row cleanup; return `429` when exceeded.
      3. Validate payload with Zod (require explicit Oman PDPL consent checkbox → store `consent_accepted_at` + `consent_version`, plus tab-specific fields).
      4. For Career CV upload (`<= 4 MB`), verify `%PDF-` magic bytes, store in **private EU R2 bucket** (`bucket_visibility = 'private'`, `public_url = NULL`), link `attachment_media_id`.
      5. Persist to `inquiries` and send transactional notification email via **Resend** (to `INQUIRY_NOTIFY_EMAIL`, never leaking raw CV bytes publicly).
    - Wire `/contact` (and Home contact CTA) React Hook Form UI to `POST /api/inquiries` with localized validation/error/success feedback.
  - **Verify:** Vitest + Playwright tests prove valid submission saves to DB, appears in `/admin/inquiries`, and triggers Resend (mocked in CI); invalid Turnstile, missing PDPL consent, non-PDF or `> 4 MB` files (`400`), and burst requests (`429`) are rejected.

- [x] **Step 5.2 — Security Headers, `/api/health`, SEO (`hreflang`, JSON-LD, Sitemap, Robots)** (done: 2026-12-29)
  - **Goal:** Harden HTTP headers and optimize bilingual Oman/GCC search visibility.
  - **Actions:**
    - Configure security headers in `next.config.ts`: strict CSP, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.
    - Implement `GET /api/health` verifying PostgreSQL connectivity (`SELECT 1`) without exposing secrets or stack traces.
    - Add unique bilingual `<title>`, `<meta description>`, OpenGraph/Twitter metadata, canonical URLs, and `hreflang` (`ar-OM`, `en-OM`, `x-default`) across all public routes.
    - Add JSON-LD structured data (`Organization` + `ConstructionBusiness` for Salalah/Dhofar/C.R. `1066362`, `Service`, `BreadcrumbList`).
    - Implement dynamic `src/app/sitemap.ts` (strictly `publication_status = 'published'` slugs) and `src/app/robots.ts` (`Disallow: /admin`, `/api`).
  - **Verify:** `curl -I` / Playwright tests verify security headers, `/api/health` returns `200`, `sitemap.xml` excludes `draft`/`private` slugs and `/admin`, and `robots.txt` disallows `/admin` & `/api`.

- [x] **Step 5.3 — Pre-Launch Placeholder Release Gate, Accessibility & Lighthouse Audit** (done: 2026-12-29)
  - **Goal:** Add automated release guardrails and confirm performance/accessibility targets.
  - **Actions:**
    - Add a dedicated Playwright release check (`pnpm test:release-gate`) that fails if ANY published DB row has `is_placeholder = true`, `site_settings.placeholder_fields` is non-empty, or `[PLACEHOLDER]` appears anywhere in rendered `/ar` or `/en` HTML.
    - Run keyboard-only navigation, focus-ring, `<dialog>`, and WCAG AA contrast checks across all 4 themes (especially Design 2 stone bands and Design 4 gold/navy pairs).
    - Run Lighthouse audit against a production build (`pnpm build && pnpm start`) on `/ar` and `/en` (mobile & desktop) and resolve any score below `90`.
  - **Verify:** `pnpm typecheck && pnpm lint && pnpm test && pnpm test:e2e && pnpm build` all pass; Lighthouse Performance, Accessibility, Best Practices, and SEO >= 90 on both locales.

---

## Milestone 6 — Client Content Intake, Design Sign-Off & Bilingual UAT `[WAIT FOR CLIENT DETAILS FILE]`

- [ ] **Step 6.1 — Client Sign-Off on Section 10 `[CHECK]` Items**
  - **Goal:** Collect the client's final details file and decisions for `plan.md` §10 Q1–Q16.
  - **Actions:**
    - Confirm chosen design (`design-1`–`4`), official company spelling & vector logo, official contact email/WhatsApp/working hours/Fax/maps/social/QR codes, contract-value visibility, Royal Tribute toggle, editorial cleanup approval, Sur Port / Al-Ebdaa / p. 75 rounding & tender `2019/76` vs `77/2019` figures, the 6 table-only p. 75 projects, ongoing 2025–2026 `%` progress, 3 vs 6 services, real project/gallery photos, fleet list, awards, and confirmation that EU Frankfurt PDPL-compliant hosting is acceptable.
  - **Verify:** All 16 items in `plan.md` §10 have documented client answers recorded in `.agent/STATE.md` (or a `DECISIONS.md` note).

- [ ] **Step 6.2 — Replace All Placeholders via `/admin` (Zero Code Changes)**
  - **Goal:** Swap every placeholder and draft item strictly through `/admin` to prove zero-code CMS operation.
  - **Actions:**
    - Upload verified logo, real captioned project/gallery photos, and optional sanitized Company Profile PDF through `/admin/media`.
    - Update `site_settings` (contact details, active design theme, feature flags, clear `placeholder_fields`), `/privacy` contact/sub-processor text, services, projects, awards, fleet, and news via `/admin`.
    - Clear `is_placeholder = false` on all finalized published records and delete/keep `draft` any unapproved items.
  - **Verify:** `/admin` Dashboard reports `0` placeholders remaining and `0` incomplete published translations; `pnpm test:release-gate` passes 100% green.

- [ ] **Step 6.3 — Staging / Pre-Launch Preview & Full Bilingual UAT**
  - **Goal:** Obtain client approval on a live HTTPS preview served from the client's Windows PC (via Cloudflare Tunnel, `ALLOW_INDEXING=false` during UAT) with real Cloudflare R2 EU, Turnstile, and Resend configured.
  - **Actions:**
    - Provision Cloudflare DNS for `al-talluq.com` (Namecheap nameservers → Cloudflare Free), Cloudflare R2 EU buckets (public `media.al-talluq.com`, private, backup), Turnstile keys, and Resend domain verification.
    - Configure the client's Windows PC via AnyDesk per [`docs/windows-deployment.md`](docs/windows-deployment.md) with `ALLOW_INDEXING=false` during UAT and re-upload the 12 curated v2 photos into real R2 EU via `/admin/media`.
    - Walk client through every route in Arabic (RTL) and English (LTR) on mobile and desktop, plus `/admin` workflows.
  - **Verify:** Client signs off on preview in both Arabic and English; zero open P0/P1 defects.

---

## Milestone 7 — Cost Sign-Off, Production Launch & Handover

- [ ] **Step 7.1 — Commercial Domain & Free-Tier Limits Confirmation**
  - **Goal:** Satisfy `tech-stack.md` rule: confirm recurring costs and free-tier terms before production launch.
  - **Actions:**
    - Confirm `al-talluq.com` Namecheap registration (`$12.28` Year 1, `~$16.18/yr` renewal, Domain Privacy `$0`), plus `$0` free tiers for Cloudflare DNS/Tunnel/Turnstile/R2 (10 GB/mo free, card on file for R2 activation) and Resend (3,000 emails/mo free), and client Windows PC uptime/UPS requirements.
  - **Verify:** Client confirms domain/hosting terms before production cutover.

- [ ] **Step 7.2 — Production Windows PC Cutover, Cloudflare Tunnel, DNS & WAF**
  - **Goal:** Launch securely on `https://al-talluq.com` backed by the client's Windows PC.
  - **Actions:**
    - Follow [`docs/windows-deployment.md`](docs/windows-deployment.md): remove `ALLOW_INDEXING=false`, set `SITE_URL="https://al-talluq.com"`, `BETTER_AUTH_URL="https://al-talluq.com"`, `TRUSTED_CLIENT_IP_HEADER="cf-connecting-ip"`, live R2 EU, live Turnstile, and verified Resend (`no-reply@al-talluq.com` → `altalluqgoldentraed@gmail.com`).
    - Configure Cloudflare WAF/Rate Limiting rules on `/api/inquiries` and `/api/auth/*`, and disable Cloudflare Rocket Loader / Email Obfuscation (for strict CSP compatibility).
    - Run `pnpm build`, install Next.js (`pnpm start`) and `cloudflared` as auto-starting Windows Services, disable Windows sleep/hibernate, and bootstrap production `admin` account + mandatory TOTP 2FA.
  - **Verify:** `https://al-talluq.com` loads over HTTPS on `/ar` and `/en`; `GET https://al-talluq.com/api/health` returns `200`; `pnpm test:release-gate` passes 100% green against `https://al-talluq.com`.

- [ ] **Step 7.3 — Backup Restore Drill, Production Smoke Test & Handover**
  - **Goal:** Prove operational readiness and hand over admin access securely.
  - **Actions:**
    - Configure automated daily encrypted `pg_dump` backup via Windows Task Scheduler to the private EU R2 backup bucket (30-day retention) and execute **one full test restore** into a temporary local PostgreSQL database to verify backup integrity.
    - Run live smoke tests on `https://al-talluq.com`: AR/EN navigation, inquiry submission + Resend delivery + authenticated CV download + 1-click PDPL erasure of the test inquiry.
    - Deliver concise bilingual Admin & Editor guide (logging in with 2FA, adding projects/photos, managing inquiries & PDPL erasure, switching themes, and keeping the host PC powered/online).
  - **Verify:** Backup restore test passes; test inquiry cleanly erased from DB & R2; admin credentials & 2FA recovery instructions handed over securely (never stored in git).

---

## Quick Reference (Guardrails & Standard Commands)

| Check | Command |
|---|---|
| Type check | `pnpm typecheck` |
| Lint | `pnpm lint` |
| Unit & integration tests | `pnpm test` |
| Playwright E2E (AR + EN) | `pnpm test:e2e` |
| Production build | `pnpm build` |
| DB migrate (direct URL) | `pnpm drizzle-kit migrate` |
| Seed verified + placeholders | `pnpm db:seed` |
| Verify ignored secrets/raw PDF | `git status --ignored -s` |
| Pre-launch placeholder gate (M6+) | `pnpm test:release-gate` |
