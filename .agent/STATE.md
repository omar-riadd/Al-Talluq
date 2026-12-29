# Project State (updated: 2026-12-29 02:47 +02:00)

## Goal
Bilingual (Arabic RTL `/ar` default / English LTR `/en`) corporate website + confirmed `/admin` CMS & Inquiry Inbox for **Al-Ta'lluq Golden Trad. & Cont. Est.** (Salalah, Oman; C.R. `1066362`, VAT `OM1100181500`).
Stack locked in `tech-stack.md`: TypeScript (strict), Node.js 24 LTS, Next.js 16 (`16.5.3`, App Router), React 19, `pnpm` (`10.34.6`), Tailwind CSS v4, `shadcn/ui`, `next-intl` (`4.17.5`), React Hook Form (`7.94.0`) + Zod (`4.6.7`), PostgreSQL (Neon EU) + Drizzle ORM/Kit, Better Auth (2FA + DB `rateLimit`), Cloudflare R2 (EU public/private) + `sharp`, Resend (`6.51.2`), Turnstile, ESLint + Prettier, Vitest + Playwright, GitHub Actions, Vercel Pro (`fra1`).

## Plan file
`plan.md` + `steps.md` (`changes.md` tracks v1→v2 delta; stack locked in `tech-stack.md`) | Current phase: **Milestone 5 — Step 5.2 Complete**, ready for **Step 5.3**

## Done
- Phase 1–2 & Pre-build Review — v1 PDF verified, reconciled `plan.md`, `tech-stack.md`, `review.md`, 29-step `steps.md` | `d7d681d`, `86e4e2c`, `60976cb`, `27f5219`
- **Milestone 1 (Steps 1.1–1.6)** — Env/Postgres, Next.js 16 + Tailwind v4 + strict TS scaffold, Vitest + Playwright + CI, 22-table Drizzle schema & migrations (`0000`, `0001`), Better Auth + mandatory admin 2FA + RBAC guard, idempotent seed | `5e07fba`..`a31f216`
- **Milestone 2 (Steps 2.1–2.3)** — `next-intl@4.17.5` `/ar` RTL & `/en` LTR routing + Next.js 16 `src/proxy.ts`, `messages/{ar,en}.json`, `formatOMR`/`formatDate`/`normalizeArabic`/`<BidiLtr>`, separated `data-theme="design-1..4"` token layer + 7 Google fonts + clean placeholder SVGs, responsive `SiteHeader`/`SiteFooter` + accessible mobile drawer + Playwright E2E | `4950779`, `89e80f5`, `f957489`
- **Milestone 3 (Steps 3.1–3.6 + Client-v2 Sync)** — Public read-only DAL, all public pages, Client-v2 Content Sync (`05d1c23`), confirmed `2000` & `altalluqgoldentraed@gmail.com` locked in, Public Playwright E2E Suite & Regression Content Guard | `3c5d5b5`
- **Milestone 4 (Steps 4.1–4.5 & Audit Hardening)** — `shadcn/ui` `/admin` with Better Auth + mandatory TOTP 2FA, isolated public/private R2 EU + `sharp` pipeline, full bilingual CMS CRUD, 1-click theme switcher, `/admin/inquiries` (CSV export, R2-first Oman PDPL erasure, 12-month `archived_at` CV purge), `/admin/users` (`pg_advisory_xact_lock` last-active-admin guard, first-login password change), `/admin/audit-logs`, and Admin E2E suite | `1382bed`..`8c1ff7f`
- **Milestone 5 — Step 5.1** — `resend@6.51.2`, hardened `POST /api/inquiries` (Turnstile-first zero-bypass with official test keys in dev/CI and production refusal, platform-only `x-vercel-forwarded-for` IP extraction + atomic PG `rate_limits`, incremental streaming body cap + strict field bounds, private EU R2 `<= 4 MB` `%PDF-` CV upload, PII-free Resend staff alerts with timeout/error isolation), live `/contact` form + Turnstile widget, aligned AR/EN `/privacy` & consent copy | `4185654`
- **Milestone 5 — Step 5.2** — Hardened security headers in `next.config.ts` via `src/lib/security/headers.ts` (strict CSP allowing Turnstile/2FA QR/R2 without `unsafe-eval` in prod, HSTS `max-age=63072000` without `includeSubDomains`/`preload`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag: noindex, nofollow` on `/admin/*`, `/api/*`, and staging/preview deployments), `GET /api/health` (`SELECT 1`, `no-store`, zero secret/stack leaks), env-only canonical `SITE_URL` (`src/lib/seo/site-url.ts`, fail-closed in prod, never `Host` header), staging/preview `noindex` across metadata/`robots.txt`/`X-Robots-Tag`, dynamic `site_settings`-driven bilingual metadata (`hreflang` `ar-OM`/`en-OM`/`x-default`, canonical, OG/Twitter) and JSON-LD (`Organization`/`ConstructionBusiness`, `Service`, `BreadcrumbList`, React 19 text child with zero `dangerouslySetInnerHTML`) across all public routes, dynamic `src/app/sitemap.ts` (published-only, respects future-news gating & staging noindex) and `src/app/robots.ts`, plus unit/integration/E2E suites proving zero CSP violations across public routes, Turnstile, admin login, 2FA QR, and media upload (verified: `typecheck` PASS, `lint` PASS, `format:check` PASS, Vitest `17/17` files `101/101` tests PASS, `next build` PASS, Playwright `43 passed, 5 skipped` PASS)

## In progress
- None (ready to start **Milestone 5 — Step 5.3**).

## Next (in order)
1. **Step 5.3 (`steps.md`):** Pre-Launch Placeholder Release Gate (`pnpm test:release-gate`), accessibility & Lighthouse >= 90 audit.
2. **Milestone 6 (`steps.md`):** Client Content Intake, Design Sign-Off & Bilingual UAT `[WAIT FOR CLIENT DETAILS FILE]`.
3. **Milestone 7 (`steps.md`):** Cost Sign-Off, Production Launch & Handover `[WAIT FOR CLIENT COST APPROVAL]`.

## Decisions made (and why)
- **Client-v2 approved content & visibility:** HQ `Muscat Business Centre – Mezzanine Floor`, `Al Markaz Al Tijari St, Salalah`, GPS `17.022600, 54.093090`, phone `+968 9224 4228`, VAT `OM1100181500`, CR `1066362`, confirmed founding year `2000` & email `altalluqgoldentraed@gmail.com` (not placeholders), hidden fax, exact 6 v2 services (4 capabilities each), GM message only (no `team_members`), 5 text-only classifications, 30 published / 8 draft projects (Seeb & Sadah draft, values hidden), hidden fleet section & client count KPI (3 KPIs shown).
- **Milestone 4 & Milestone 5 (5.1–5.2) security & SEO invariants:** Bootstrap-only `runSeed()`; `requireAuth` directly on every admin query/action/route; immediate session revocation on deactivation/downgrade/password-reset/2FA-reset; mandatory first-login temporary password change; `pg_advisory_xact_lock` last-active-admin guard; HTTPS-only URLs; `.strict()` JSONB schemas; plain-text rendering (zero `dangerouslySetInnerHTML` anywhere, including JSON-LD); post-cache future-news time-gating; `org_nodes` cycle & draft-parent guards; R2-first PDPL erasure & 12-month `archived_at` private-CV purge; Strict Publish Translation Guard; `admin`-only `DELETE`/settings/CSV/PDPL/users/audit; Turnstile zero-bypass (refused in prod with official test keys); platform-only IP header (`x-vercel-forwarded-for`); streaming request byte cap + strict field bounds; PII-free Resend alerts with timeout isolation; HSTS `max-age=63072000` only (no `includeSubDomains`/`preload`); env-only `SITE_URL` (fail-closed in prod, never `Host`); automatic `noindex` on staging/preview deployments; JSON-LD & metadata strictly driven by `site_settings`.
- **Core stack & guardrails:** `pnpm@10.34.6`, ESLint `9.39.5`, TypeScript `5.9.3`, Next.js 16 `src/proxy.ts` + 2-arg `revalidateTag`, Vitest `fileParallelism: false`, Playwright `workers: 1` (single shared test DB), committed `AGENTS.md`, gitignored `client*.pdf` / `site-data*/` / `content*.md` / `.env*` / `.local-storage/`, EU Frankfurt co-location (`fra1` + Neon EU + R2 EU) for Oman PDPL.

## Known issues / blockers / UNVERIFIED
- Local `postgresql.service` is disabled on boot (`sudo systemctl start postgresql` needed after reboot).
- Live Cloudflare R2, production Turnstile keys, and live Resend credentials will be exercised during M6 staging deployment (local `.env.local` created gitignored; official Cloudflare Turnstile test keys, `.local-storage/`, and Resend mocks verified in CI).
- Remaining client `[CHECK]` items in `plan.md` §10 (chosen `design-1..4`, domain/costs, WhatsApp/working hours/social links, official vector logo, real photos) stay non-blocking until M6/M7.

## How to run / test
- Full checks (local Unix socket): `DATABASE_URL="postgresql://omar@/altalluq_test?host=/var/run/postgresql" BETTER_AUTH_SECRET="test-secret-key-for-local-ci-verification-32chars" BETTER_AUTH_URL="http://127.0.0.1:3000" bash -c 'pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm test:e2e'`
- Seed fresh DB: `DATABASE_URL="postgresql://omar@/altalluq_dev?host=/var/run/postgresql" pnpm db:seed`

## Key files
- `steps.md`, `plan.md`, `tech-stack.md`, `changes.md`: Execution checklist, architecture, locked stack, and v1→v2 delta.
- `drizzle/0000..0003_*.sql`, `src/db/schema/`, `src/db/{seed,seed-data}.ts`: PostgreSQL schema, migrations, and bootstrap-only v2 seed.
- `src/lib/{auth,auth-guard,auth-client,health}.ts`, `src/lib/security/{origin,csv,body-limit,turnstile,rate-limit,headers}.ts`, `src/lib/seo/{site-url,metadata,json-ld,robots,sitemap}.ts`, `src/lib/email/resend.ts`, `src/lib/inquiries/submit.ts`, `src/lib/storage/{r2,media-processor}.ts`, `src/lib/validation/{admin-cms,inquiry}.ts`, `src/lib/admin/*`: Auth, security, health, SEO, email, inquiry pipeline, R2/`sharp` media pipeline, and admin services/actions.
- `next.config.ts`, `src/app/{sitemap,robots}.ts`, `src/app/api/{health,inquiries}/route.ts`, `src/app/api/admin/{media,attachments,inquiries}/**`, `src/app/admin/**`, `src/components/{contact,seo,ui,admin}/*`: Security headers, SEO endpoints, public APIs, `/contact`, and admin UI.
- `tests/{unit,integration,e2e}/`, `.github/workflows/ci.yml`: Vitest, Playwright, and CI pipeline.

## Git
- Branch: `main` (`origin` → `https://github.com/omar-riadd/Al-Ta-lluq.git`)
- Last commit: Step 5.2 (`feat(step-5.2): add security headers, /api/health, dynamic site_settings SEO/JSON-LD, sitemap/robots, and CSP E2E verification`)
- Working tree: clean after commit & push

