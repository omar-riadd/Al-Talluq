# Project State (updated: 2026-12-29 00:40 +02:00)

## Goal
Bilingual (Arabic RTL `/ar` default / English LTR `/en`) corporate website + confirmed `/admin` CMS & Inquiry Inbox for **Al-Ta'lluq Golden Trad. & Cont. Est.** (Salalah, Oman; C.R. `1066362`, VAT `OM1100181500`).
Stack locked in `tech-stack.md`: TypeScript (strict), Node.js 24 LTS, Next.js 16 (`16.5.3`, App Router), React 19, `pnpm` (`10.34.6`), Tailwind CSS v4, `shadcn/ui`, `next-intl` (`4.17.5`), React Hook Form (`7.94.0`) + Zod (`4.6.7`), PostgreSQL (Neon EU) + Drizzle ORM/Kit, Better Auth (2FA + DB `rateLimit`), Cloudflare R2 (EU public/private) + `sharp`, Resend, Turnstile, ESLint + Prettier, Vitest + Playwright, GitHub Actions, Vercel Pro (`fra1`).

## Plan file
`plan.md` + `steps.md` (`changes.md` tracks v1→v2 delta; stack locked in `tech-stack.md`) | Current phase: **Milestone 4 — Step 4.3 Complete**, ready for **Step 4.4**

## Done
- Phase 1–2 & Pre-build Review — v1 PDF verified, reconciled `plan.md`, `tech-stack.md`, `review.md`, 29-step `steps.md` | `d7d681d`, `86e4e2c`, `60976cb`, `27f5219`
- **Milestone 1 (Steps 1.1–1.6)** — Env/Postgres, Next.js 16 + Tailwind v4 + strict TS scaffold, Vitest + Playwright + CI, 22-table Drizzle schema & migrations (`0000`, `0001`), Better Auth + mandatory admin 2FA + RBAC guard, idempotent seed | `5e07fba`..`a31f216`
- **Milestone 2 (Steps 2.1–2.3)** — `next-intl@4.17.5` `/ar` RTL & `/en` LTR routing + Next.js 16 `src/proxy.ts`, `messages/{ar,en}.json`, `formatOMR`/`formatDate`/`normalizeArabic`/`<BidiLtr>`, separated `data-theme="design-1..4"` token layer + 7 Google fonts + clean placeholder SVGs, responsive `SiteHeader`/`SiteFooter` + accessible mobile drawer + Playwright E2E | `4950779`, `89e80f5`, `f957489`
- **Milestone 3 (Steps 3.1–3.6 + Client-v2 Sync)** — Public read-only DAL, all public pages, Client-v2 Content Sync (`05d1c23`), confirmed `2000` & `altalluqgoldentraed@gmail.com` locked in, Public Playwright E2E Suite & Regression Content Guard (`3c5d5b5`)
- **Milestone 4 — Steps 4.1–4.2** (`1382bed`, `a433876`) — `shadcn/ui` setup, unprefixed `/admin` auth + mandatory TOTP 2FA + Dashboard, isolated R2 EU public/private adapter + `sharp` pipeline + presigned PDFs + private attachments + `/admin/media`
- **Milestone 4 — Step 4.3** — Non-destructive bootstrap-only `runSeed()` (never overwrites, unpublishes, or restores `/admin` edits/deletions); Zod schemas with Strict Publish Translation Guard (`src/lib/validation/admin-cms.ts`); authenticated CRUD service & Server Actions (`src/lib/admin/{cms-service,cms-actions}.ts`) for Services, Projects (+ `project_media` single-cover gallery), Awards, Clients & Gallery; `admin`-only `showValuePublicly` enforcement; public gallery query hiding items linked to `draft`/`private` projects (`src/lib/queries/public.ts`); `assertPublicMediaIds` + `findPublicMediaReferences` + `makeMediaPrivate` (`409 MEDIA_USED_BY_PUBLIC_RECORD`) covering all 11 media FK columns across 9 tables; 5 `/admin` CRUD screens (`/admin/{services,projects,awards,clients,gallery}`); integration tests (`tests/integration/{admin-cms-crud,seed}.test.ts`) (verified: `typecheck` PASS, `lint` PASS, `format:check` PASS, Vitest `57/57` PASS, `next build` PASS, Playwright `28 passed, 2 skipped`)

## In progress
- None (ready to start **Step 4.4**).

## Next (in order)
1. **Step 4.4 (`steps.md`):** `/admin/settings` (**`admin`-only**; read-only for `editor`) + 1-click Theme Switcher (`design-1..4`) + supporting CMS CRUD (`/admin/content`, `/admin/timeline`, `/admin/org-chart`, `/admin/fleet`, `/admin/news`) with bilingual CRUD, sort ordering, `publication_status`, `is_placeholder`, audit logging, and cache revalidation.
2. **Step 4.5 (`steps.md`):** `/admin/inquiries` (formula-safe CSV export, 1-click PDPL erasure, 12-month CV purge), `/admin/users`, `/admin/audit-logs` & Admin E2E Suite.
3. **Milestone 5 (Steps 5.1–5.3):** Public Inquiry API (`POST /api/inquiries`, Turnstile, PG rate limiting, Resend), Security headers/SEO/`/api/health`, Release gate & Lighthouse audit.

## Decisions made (and why)
- **Client-v2 approved & confirmed content & visibility decisions (2026-12-28):**
  1. Use v2 wording, HQ address (`Muscat Business Centre – Mezzanine Floor`, `Al Markaz Al Tijari St, Salalah`, GPS `17.022600, 54.093090`, 4-step directions), phone `+968 9224 4228`, 15-node org chart, and updated ministry names.
  2. **Confirmed by client:** Founding year `2000` and official contact email `altalluqgoldentraed@gmail.com` (removed from `placeholder_fields`); hide fax (`null`).
  3. Exactly 6 v2 services (each with 4 bilingual capabilities via `capabilities_ar/en`); no 7th service.
  4. Publish only the General Manager's message (`gm_message` content block); no staff profiles/CVs and no `team_members` table.
  5. Never publish official document scans; show CR `1066362`, VAT `OM1100181500`, and 5 classifications as text only (`mediaId: null`).
  6. Keep verified non-contradicted v1 project values & dates with dual `sourcePages` provenance; contract values stay hidden (`show_project_values = false`, `show_value_publicly = false`).
  7. Keep Seeb & Sadah projects `draft` (`is_featured = false`; 30 published / 8 draft total); hide equipment/fleet section (`show_fleet_section = false`) and client count KPI (3 KPIs shown).
- **Step 4.1–4.3 security & data-integrity hardening:** Non-destructive bootstrap-only `runSeed()` (exits as no-op when `site_settings` exists); `requireAuth` on every admin query/action/route; immediate session revocation on deactivation; encrypted single-use backup codes; DB rate limits on login/TOTP/backup-code; JPEG/PNG/WebP/PDF only (no SVG); private-by-default PDFs; presign HMAC tickets + delete invalid objects on confirm; production missing R2 env vars throws `StorageConfigError`; cross-origin POST rejected (`403`); `sharp` 25 MP pixel limit; Strict Publish Translation Guard; `admin`-only `showValuePublicly` & `DELETE`; gallery items linked to `draft`/`private` projects hidden publicly; all 11 media FK columns covered by delete (`409 MEDIA_IN_USE`), private-attachment rejection, and `makeMediaPrivate` (`409 MEDIA_USED_BY_PUBLIC_RECORD`).
- **Core stack & guardrails:** `pnpm@10.34.6`, ESLint `9.39.5`, TypeScript `5.9.3`, native Node 24 TS scripts, Better Auth `0001` cols, Next.js 16 `src/proxy.ts` + 2-arg `revalidateTag`, Vitest `fileParallelism: false`, committed `AGENTS.md`, gitignored `client*.pdf` / `site-data*/` / `content*.md` / `.env*` / `.local-storage/`, EU Frankfurt co-location (`fra1` + Neon EU + R2 EU) for Oman PDPL.

## Known issues / blockers / UNVERIFIED
- Local `postgresql.service` is disabled on boot (`sudo systemctl start postgresql` needed after reboot).
- Remaining client `[CHECK]` items in `plan.md` §10 (chosen `design-1..4`, domain/costs, WhatsApp/working hours/social links, official vector logo, real photos) stay non-blocking until M6/M7.

## How to run / test
- Full checks (local Unix socket): `DATABASE_URL="postgresql://omar@/altalluq_test?host=/var/run/postgresql" BETTER_AUTH_SECRET="test-secret-key-for-local-ci-verification-32chars" BETTER_AUTH_URL="http://127.0.0.1:3000" bash -c 'pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm test:e2e'`
- Seed fresh DB: `DATABASE_URL="postgresql://omar@/altalluq_dev?host=/var/run/postgresql" pnpm db:seed`

## Key files
- `steps.md`, `plan.md`, `tech-stack.md`, `changes.md`: Execution checklist, architecture, locked stack, and v1→v2 delta.
- `drizzle/0000..0002_*.sql`, `src/db/schema/`, `src/db/{seed,seed-data}.ts`: PostgreSQL schema, migrations, and bootstrap-only v2 seed.
- `src/lib/{auth,auth-guard,auth-client}.ts`, `src/lib/security/origin.ts`, `src/lib/storage/{r2,media-processor}.ts`, `src/lib/validation/admin-cms.ts`, `src/lib/admin/*`: Auth, RBAC, R2/`sharp` media pipeline, and admin CMS actions/services.
- `src/app/api/admin/{media,attachments}/**`, `src/app/admin/**`, `src/components/{ui,admin}/*`: Admin API routes and `shadcn/ui` CRUD interface.
- `tests/{unit,integration,e2e}/`, `.github/workflows/ci.yml`: Vitest, Playwright, and CI pipeline.

## Git
- Branch: `main` (`origin` → `https://github.com/omar-riadd/Al-Ta-lluq.git`)
- Last commit: Step 4.3 commit (pushed to `origin/main`)
- Working tree: clean after commit & push
