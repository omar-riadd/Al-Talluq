# Project State (updated: 2026-12-29 01:36 +02:00)

## Goal
Bilingual (Arabic RTL `/ar` default / English LTR `/en`) corporate website + confirmed `/admin` CMS & Inquiry Inbox for **Al-Ta'lluq Golden Trad. & Cont. Est.** (Salalah, Oman; C.R. `1066362`, VAT `OM1100181500`).
Stack locked in `tech-stack.md`: TypeScript (strict), Node.js 24 LTS, Next.js 16 (`16.5.3`, App Router), React 19, `pnpm` (`10.34.6`), Tailwind CSS v4, `shadcn/ui`, `next-intl` (`4.17.5`), React Hook Form (`7.94.0`) + Zod (`4.6.7`), PostgreSQL (Neon EU) + Drizzle ORM/Kit, Better Auth (2FA + DB `rateLimit`), Cloudflare R2 (EU public/private) + `sharp`, Resend, Turnstile, ESLint + Prettier, Vitest + Playwright, GitHub Actions, Vercel Pro (`fra1`).

## Plan file
`plan.md` + `steps.md` (`changes.md` tracks v1→v2 delta; stack locked in `tech-stack.md`) | Current phase: **Milestone 4 Complete (Steps 4.1–4.5)**, ready for **Milestone 5 — Step 5.1**

## Done
- Phase 1–2 & Pre-build Review — v1 PDF verified, reconciled `plan.md`, `tech-stack.md`, `review.md`, 29-step `steps.md` | `d7d681d`, `86e4e2c`, `60976cb`, `27f5219`
- **Milestone 1 (Steps 1.1–1.6)** — Env/Postgres, Next.js 16 + Tailwind v4 + strict TS scaffold, Vitest + Playwright + CI, 22-table Drizzle schema & migrations (`0000`, `0001`), Better Auth + mandatory admin 2FA + RBAC guard, idempotent seed | `5e07fba`..`a31f216`
- **Milestone 2 (Steps 2.1–2.3)** — `next-intl@4.17.5` `/ar` RTL & `/en` LTR routing + Next.js 16 `src/proxy.ts`, `messages/{ar,en}.json`, `formatOMR`/`formatDate`/`normalizeArabic`/`<BidiLtr>`, separated `data-theme="design-1..4"` token layer + 7 Google fonts + clean placeholder SVGs, responsive `SiteHeader`/`SiteFooter` + accessible mobile drawer + Playwright E2E | `4950779`, `89e80f5`, `f957489`
- **Milestone 3 (Steps 3.1–3.6 + Client-v2 Sync)** — Public read-only DAL, all public pages, Client-v2 Content Sync (`05d1c23`), confirmed `2000` & `altalluqgoldentraed@gmail.com` locked in, Public Playwright E2E Suite & Regression Content Guard | `3c5d5b5`
- **Milestone 4 — Step 4.1** — `shadcn/ui` setup, unprefixed `/admin` auth + mandatory TOTP 2FA (encrypted single-use backup codes, login/TOTP/backup-code rate limits, immediate session revocation on deactivation), defense-in-depth `requireAuth` on every admin query/action, and `/admin` Dashboard | `1382bed`
- **Milestone 4 — Step 4.2** — Isolated public/private Cloudflare R2 EU adapter (production missing-env `StorageConfigError`, dev/test `.local-storage/` fallback), `sharp` pipeline (JPEG/PNG/WebP/PDF only, no SVG, `<= 4 MB`, `25 MP` pixel limit, EXIF strip → WebP), same-origin CSRF guard, private-by-default PDFs + explicit `admin` publish, server-chosen presign keys + HMAC ticket + validating/deleting confirm, private-only `/api/admin/attachments/[id]` (`admin` + `editor` per `plan.md` §6, `download_cv` audit log), reference-blocked safe delete (`409 MEDIA_IN_USE`), and `/admin/media` | `a433876`
- **Milestone 4 — Step 4.3** — Non-destructive bootstrap-only `runSeed()`, Zod Strict Publish Translation Guard, authenticated CRUD service/actions/UI for `/admin/{services,projects,awards,clients,gallery}` (+ `project_media` single-cover gallery), `admin`-only `showValuePublicly` & `DELETE`, public gallery hiding items linked to `draft`/`private` projects, `assertPublicMediaIds` + `findPublicMediaReferences` + `makeMediaPrivate` (`409 MEDIA_USED_BY_PUBLIC_RECORD`) covering all 11 media FK columns across 9 tables | `3c0d432`
- **Milestone 4 — Step 4.4** — `/admin/settings` (`admin` editable / `editor` read-only, `403` on mutations) + 1-click Theme Switcher (`design-1..4`, immediate layout revalidation + `theme_change` audit log), supporting CMS CRUD for `/admin/{content,timeline,org-chart,fleet,news}`, HTTPS-only URLs, strict `.strict()` JSONB schemas (`kpiOverrides`/`socialLinks`) & allowlisted `placeholderFields`, plain-text rendering, post-cache future `publishedAt` news time-gating (`force-dynamic` on `/[locale]/news*`), `org_nodes` cycle & draft-parent guards, non-destructive seed tests | `1e65b37`
- **Milestone 4 — Step 4.5** — Migration `0003` (`inquiries.archived_at`, `user.must_change_password`), `/admin/inquiries` + `GET /api/admin/inquiries/export` (formula-safe CSV, `admin`-only), 1-click Oman PDPL erasure (deletes R2 object first so failures abort safely for retry; removes personal data from notes & scrubs earlier inquiry/CV audit entries), 12-month archived CV retention purge counting from `archived_at` with explicit file-count confirmation & safe R2-failure retry, `/admin/users` (`admin`-only, `pg_advisory_xact_lock` last-active-admin guard under concurrent requests, admin password & 2FA resets revoking sessions + audit logged), mandatory first-login temporary password change (`/admin/change-password` + `PASSWORD_CHANGE_REQUIRED` guard), `/admin/audit-logs` (`admin`-only filterable read-only viewer), CSV unit tests, Step 4.5 integration tests (synthetic fake data only), and Playwright Admin E2E Suite (`tests/e2e/admin-workflow.spec.ts`) (verified: `typecheck` PASS, `lint` PASS, `format:check` PASS, Vitest `13/13` files `74/74` tests PASS, `next build` PASS, Playwright `31 passed, 3 skipped`)

## In progress
- None (ready to start **Milestone 5 — Step 5.1**).

## Next (in order)
1. **Step 5.1 (`steps.md`):** Public Inquiry API (`POST /api/inquiries`), Cloudflare Turnstile verification, atomic PostgreSQL sliding-window rate limiting (`rate_limits`), private R2 CV upload (`<= 4 MB` PDF), Resend notifications, and `/contact` form wiring.
2. **Step 5.2 (`steps.md`):** Security headers (`next.config.ts`), `GET /api/health`, SEO (`hreflang`, JSON-LD, `sitemap.ts`, `robots.ts`).
3. **Step 5.3 (`steps.md`):** Pre-Launch Placeholder Release Gate (`pnpm test:release-gate`), accessibility & Lighthouse >= 90 audit.

## Decisions made (and why)
- **Client-v2 approved & confirmed content & visibility decisions:** HQ `Muscat Business Centre – Mezzanine Floor`, `Al Markaz Al Tijari St, Salalah`, GPS `17.022600, 54.093090`, phone `+968 9224 4228`, VAT `OM1100181500`, CR `1066362`, confirmed founding year `2000` & official email `altalluqgoldentraed@gmail.com` (removed from `placeholder_fields`), hidden fax (`null`), exact 6 v2 services (4 capabilities each), GM message only (no staff profiles/CVs or `team_members`), 5 text-only classifications (no document scans), 30 published / 8 draft projects (Seeb & Sadah draft, values hidden), hidden fleet section & client count KPI (3 KPIs shown).
- **Milestone 4 security & data-integrity hardening:** Non-destructive bootstrap-only `runSeed()`; `requireAuth` on every admin query/action/route; immediate session revocation on deactivation, role downgrade, password reset, and 2FA reset; mandatory first-login temporary password change (`must_change_password`); `pg_advisory_xact_lock` last-active-admin guard under concurrent requests; encrypted single-use backup codes; DB rate limits; JPEG/PNG/WebP/PDF only (no SVG); private-by-default PDFs; presign HMAC tickets; production missing R2 env vars throws `StorageConfigError`; cross-origin POST rejected (`403`); Strict Publish Translation Guard; `admin`-only `showValuePublicly`, `site_settings` mutations, `DELETE`, CSV export, PDPL erasure/purge, users, and audit logs; HTTPS-only URLs; `.strict()` JSONB schemas; plain-text rendering; post-cache future news time-gating; `org_nodes` cycle & draft-parent sanitization; R2-first PDPL erasure & 12-month `archived_at` purge (never reports success if R2 delete fails, scrubs earlier inquiry/CV audit entries).
- **Core stack & guardrails:** `pnpm@10.34.6`, ESLint `9.39.5`, TypeScript `5.9.3`, native Node 24 TS scripts, Next.js 16 `src/proxy.ts` + 2-arg `revalidateTag`, Vitest `fileParallelism: false`, committed `AGENTS.md`, gitignored `client*.pdf` / `site-data*/` / `content*.md` / `.env*` / `.local-storage/`, EU Frankfurt co-location (`fra1` + Neon EU + R2 EU) for Oman PDPL.

## Known issues / blockers / UNVERIFIED
- Local `postgresql.service` is disabled on boot (`sudo systemctl start postgresql` needed after reboot).
- Live Cloudflare R2 credentials will be exercised during M6 staging deployment (local `.local-storage/` fallback verified in CI).
- Remaining client `[CHECK]` items in `plan.md` §10 (chosen `design-1..4`, domain/costs, WhatsApp/working hours/social links, official vector logo, real photos) stay non-blocking until M6/M7.

## How to run / test
- Full checks (local Unix socket): `DATABASE_URL="postgresql://omar@/altalluq_test?host=/var/run/postgresql" BETTER_AUTH_SECRET="test-secret-key-for-local-ci-verification-32chars" BETTER_AUTH_URL="http://127.0.0.1:3000" bash -c 'pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm test:e2e'`
- Seed fresh DB: `DATABASE_URL="postgresql://omar@/altalluq_dev?host=/var/run/postgresql" pnpm db:seed`

## Key files
- `steps.md`, `plan.md`, `tech-stack.md`, `changes.md`: Execution checklist, architecture, locked stack, and v1→v2 delta.
- `drizzle/0000..0003_*.sql`, `src/db/schema/`, `src/db/{seed,seed-data}.ts`: PostgreSQL schema, migrations, and bootstrap-only v2 seed.
- `src/lib/{auth,auth-guard,auth-client}.ts`, `src/lib/security/{origin,csv}.ts`, `src/lib/storage/{r2,media-processor}.ts`, `src/lib/validation/admin-cms.ts`, `src/lib/admin/*`: Auth, RBAC, CSV safety, R2/`sharp` media pipeline, and admin CMS/inquiries/users/audit services.
- `src/app/api/admin/{media,attachments,inquiries}/**`, `src/app/admin/**`, `src/components/{ui,admin}/*`: Admin API routes and `shadcn/ui` interface.
- `tests/{unit,integration,e2e}/`, `.github/workflows/ci.yml`: Vitest, Playwright, and CI pipeline.

## Git
- Branch: `main` (`origin` → `https://github.com/omar-riadd/Al-Ta-lluq.git`)
- Last commit: Step 4.5 commit on `main` (pushed to `origin main`)
- Working tree: clean after commit & push
