# Project State (updated: 2026-12-29 02:25 +02:00)

## Goal
Bilingual (Arabic RTL `/ar` default / English LTR `/en`) corporate website + confirmed `/admin` CMS & Inquiry Inbox for **Al-Ta'lluq Golden Trad. & Cont. Est.** (Salalah, Oman; C.R. `1066362`, VAT `OM1100181500`).
Stack locked in `tech-stack.md`: TypeScript (strict), Node.js 24 LTS, Next.js 16 (`16.5.3`, App Router), React 19, `pnpm` (`10.34.6`), Tailwind CSS v4, `shadcn/ui`, `next-intl` (`4.17.5`), React Hook Form (`7.94.0`) + Zod (`4.6.7`), PostgreSQL (Neon EU) + Drizzle ORM/Kit, Better Auth (2FA + DB `rateLimit`), Cloudflare R2 (EU public/private) + `sharp`, Resend (`6.51.2`), Turnstile, ESLint + Prettier, Vitest + Playwright, GitHub Actions, Vercel Pro (`fra1`).

## Plan file
`plan.md` + `steps.md` (`changes.md` tracks v1→v2 delta; stack locked in `tech-stack.md`) | Current phase: **Milestone 5 — Step 5.1 Complete**, ready for **Step 5.2**

## Done
- Phase 1–2 & Pre-build Review — v1 PDF verified, reconciled `plan.md`, `tech-stack.md`, `review.md`, 29-step `steps.md` | `d7d681d`, `86e4e2c`, `60976cb`, `27f5219`
- **Milestone 1 (Steps 1.1–1.6)** — Env/Postgres, Next.js 16 + Tailwind v4 + strict TS scaffold, Vitest + Playwright + CI, 22-table Drizzle schema & migrations (`0000`, `0001`), Better Auth + mandatory admin 2FA + RBAC guard, idempotent seed | `5e07fba`..`a31f216`
- **Milestone 2 (Steps 2.1–2.3)** — `next-intl@4.17.5` `/ar` RTL & `/en` LTR routing + Next.js 16 `src/proxy.ts`, `messages/{ar,en}.json`, `formatOMR`/`formatDate`/`normalizeArabic`/`<BidiLtr>`, separated `data-theme="design-1..4"` token layer + 7 Google fonts + clean placeholder SVGs, responsive `SiteHeader`/`SiteFooter` + accessible mobile drawer + Playwright E2E | `4950779`, `89e80f5`, `f957489`
- **Milestone 3 (Steps 3.1–3.6 + Client-v2 Sync)** — Public read-only DAL, all public pages, Client-v2 Content Sync (`05d1c23`), confirmed `2000` & `altalluqgoldentraed@gmail.com` locked in, Public Playwright E2E Suite & Regression Content Guard | `3c5d5b5`
- **Milestone 4 (Steps 4.1–4.5 & Audit Hardening)** — `shadcn/ui` `/admin` with Better Auth + mandatory TOTP 2FA, isolated public/private R2 EU + `sharp` pipeline, full bilingual CMS CRUD, 1-click theme switcher, `/admin/inquiries` (CSV export, R2-first Oman PDPL erasure, 12-month `archived_at` CV purge), `/admin/users` (`pg_advisory_xact_lock` last-active-admin guard, first-login password change), `/admin/audit-logs`, and Admin E2E suite | `1382bed`..`8c1ff7f`
- **Milestone 5 — Step 5.1** — Installed `resend@6.51.2`; `POST /api/inquiries` with `assertSameOrigin`, incremental streaming request-body byte cap (`src/lib/security/body-limit.ts`, ignoring spoofed `Content-Length`), strict text field length limits (`src/lib/validation/inquiry.ts`), Turnstile-first server verification using official Cloudflare test keys in dev/CI with hard production refusal (`src/lib/security/turnstile.ts`, zero custom bypass), platform-only client IP extraction (`x-vercel-forwarded-for` default, never spoofable `X-Forwarded-For`/`X-Real-IP`) + atomic PostgreSQL sliding-window `rate_limits` (`src/lib/security/rate-limit.ts`), private EU R2 `<= 4 MB` `%PDF-` CV upload (`public_url = NULL`, DB rollback R2 cleanup), PII-free Resend staff alerts (inquiry type, ID, admin link only; timeout/error isolated so saved inquiries never fail for visitors), live `/contact` form + official Turnstile widget wiring, aligned AR/EN `/privacy` & consent disclosures, plus unit (`inquiry-security.test.ts`), integration (`public-inquiries-api.test.ts`), and Playwright E2E (`public-inquiries.spec.ts`) suites (verified: `typecheck` PASS, `lint` PASS, `format:check` PASS, Vitest `15/15` files `92/92` tests PASS, `next build` PASS, Playwright `38 passed, 4 skipped` PASS)

## In progress
- None (ready to start **Milestone 5 — Step 5.2**).

## Next (in order)
1. **Step 5.2 (`steps.md`):** Security headers (`next.config.ts`), `GET /api/health`, SEO (`hreflang`, JSON-LD, `sitemap.ts`, `robots.ts`).
2. **Step 5.3 (`steps.md`):** Pre-Launch Placeholder Release Gate (`pnpm test:release-gate`), accessibility & Lighthouse >= 90 audit.
3. **Milestone 6 (`steps.md`):** Client Content Intake, Design Sign-Off & Bilingual UAT `[WAIT FOR CLIENT DETAILS FILE]`.

## Decisions made (and why)
- **Client-v2 approved content & visibility:** HQ `Muscat Business Centre – Mezzanine Floor`, `Al Markaz Al Tijari St, Salalah`, GPS `17.022600, 54.093090`, phone `+968 9224 4228`, VAT `OM1100181500`, CR `1066362`, confirmed founding year `2000` & email `altalluqgoldentraed@gmail.com` (not placeholders), hidden fax, exact 6 v2 services (4 capabilities each), GM message only (no `team_members`), 5 text-only classifications, 30 published / 8 draft projects (Seeb & Sadah draft, values hidden), hidden fleet section & client count KPI (3 KPIs shown).
- **Milestone 4 & Step 5.1 security & privacy invariants:** Bootstrap-only `runSeed()`; `requireAuth` directly on every admin query/action/route; immediate session revocation on deactivation/downgrade/password-reset/2FA-reset; mandatory first-login temporary password change; `pg_advisory_xact_lock` last-active-admin guard; HTTPS-only URLs; `.strict()` JSONB schemas; plain-text rendering; post-cache future-news time-gating; `org_nodes` cycle & draft-parent guards; R2-first PDPL erasure & 12-month `archived_at` private-CV purge; Strict Publish Translation Guard; `admin`-only `DELETE`/settings/CSV/PDPL/users/audit; **Turnstile zero-bypass** (official Cloudflare test keys in dev/CI only, refused in production + `result_with_testing_key` refused in prod); **platform-only IP header** (`x-vercel-forwarded-for`, never spoofable `X-Forwarded-For`/`X-Real-IP`); **streaming request byte cap** + strict field length bounds; **PII-free Resend staff alerts** (type + ID + admin link only) with timeout/error isolation; aligned `/privacy` & consent disclosures.
- **Core stack & guardrails:** `pnpm@10.34.6`, ESLint `9.39.5`, TypeScript `5.9.3`, Next.js 16 `src/proxy.ts` + 2-arg `revalidateTag`, Vitest `fileParallelism: false`, Playwright `workers: 1` (single shared test DB), committed `AGENTS.md`, gitignored `client*.pdf` / `site-data*/` / `content*.md` / `.env*` / `.local-storage/`, EU Frankfurt co-location (`fra1` + Neon EU + R2 EU) for Oman PDPL.

## Known issues / blockers / UNVERIFIED
- Local `postgresql.service` is disabled on boot (`sudo systemctl start postgresql` needed after reboot).
- Live Cloudflare R2, production Turnstile keys, and live Resend credentials will be exercised during M6 staging deployment (official Cloudflare Turnstile test keys, `.local-storage/`, and Resend mocks verified in CI).
- Remaining client `[CHECK]` items in `plan.md` §10 (chosen `design-1..4`, domain/costs, WhatsApp/working hours/social links, official vector logo, real photos) stay non-blocking until M6/M7.

## How to run / test
- Full checks (local Unix socket): `DATABASE_URL="postgresql://omar@/altalluq_test?host=/var/run/postgresql" BETTER_AUTH_SECRET="test-secret-key-for-local-ci-verification-32chars" BETTER_AUTH_URL="http://127.0.0.1:3000" bash -c 'pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm test:e2e'`
- Seed fresh DB: `DATABASE_URL="postgresql://omar@/altalluq_dev?host=/var/run/postgresql" pnpm db:seed`

## Key files
- `steps.md`, `plan.md`, `tech-stack.md`, `changes.md`: Execution checklist, architecture, locked stack, and v1→v2 delta.
- `drizzle/0000..0003_*.sql`, `src/db/schema/`, `src/db/{seed,seed-data}.ts`: PostgreSQL schema, migrations, and bootstrap-only v2 seed.
- `src/lib/{auth,auth-guard,auth-client}.ts`, `src/lib/security/{origin,csv,body-limit,turnstile,rate-limit}.ts`, `src/lib/email/resend.ts`, `src/lib/inquiries/submit.ts`, `src/lib/storage/{r2,media-processor}.ts`, `src/lib/validation/{admin-cms,inquiry}.ts`, `src/lib/admin/*`: Auth, security, email, inquiry pipeline, R2/`sharp` media pipeline, and admin services/actions.
- `src/app/api/inquiries/route.ts`, `src/app/api/admin/{media,attachments,inquiries}/**`, `src/app/admin/**`, `src/components/{contact,ui,admin}/*`: Public inquiry API, `/contact` + Turnstile form, and admin UI.
- `tests/{unit,integration,e2e}/`, `.github/workflows/ci.yml`: Vitest, Playwright, and CI pipeline.

## Git
- Branch: `main` (`origin` → `https://github.com/omar-riadd/Al-Ta-lluq.git`)
- Last commit: Step 5.1 (`feat(step-5.1): add hardened POST /api/inquiries, Turnstile, PG rate limiting, private CV upload, PII-free Resend alerts, and /contact wiring`)
- Working tree: clean after commit & push

