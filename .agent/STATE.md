# Project State (updated: 2026-12-29 04:46 +02:00)

## Goal
Bilingual (Arabic RTL `/ar` default / English LTR `/en`) corporate website + confirmed unprefixed `/admin` CMS & Inquiry Inbox for **Al-Ta'lluq Golden Trad. & Cont. Est.** (Salalah, Oman; C.R. `1066362`, VAT `OM1100181500`).
Stack locked in `tech-stack.md`: TypeScript (strict), Node.js 24 LTS, Next.js 16 (`16.5.3`, App Router), React 19, `pnpm` (`10.34.6`), Tailwind CSS v4, `shadcn/ui`, `next-intl` (`4.17.5`), React Hook Form (`7.94.0`) + Zod (`4.6.7`), PostgreSQL (Neon EU) + Drizzle ORM/Kit, Better Auth (2FA + DB `rateLimit`), Cloudflare R2 (EU public/private) + `sharp`, Resend (`6.51.2`), Turnstile, ESLint + Prettier, Vitest + Playwright, GitHub Actions, Vercel Pro (`fra1`).

## Plan file
`plan.md` + `steps.md` (`changes.md` tracks v1→v2 delta; stack locked in `tech-stack.md`) | Current phase: **Milestones 1–5 Complete (Steps 1.1–5.3)**, awaiting **Milestone 6 (`[WAIT FOR CLIENT DETAILS FILE]`)**

## Done
- Phase 1–2 & Pre-build Review — v1 PDF verified, reconciled `plan.md`, `tech-stack.md`, `review.md`, 29-step `steps.md` | `d7d681d`, `86e4e2c`, `60976cb`, `27f5219`
- **Milestone 1 (Steps 1.1–1.6)** — Env/Postgres, Next.js 16 + Tailwind v4 + strict TS scaffold, Vitest + Playwright + CI, 22-table Drizzle schema & migrations (`0000`–`0003`), Better Auth + mandatory admin 2FA + RBAC guard, bootstrap-only idempotent seed | `5e07fba`..`a31f216`
- **Milestone 2 (Steps 2.1–2.3)** — `next-intl@4.17.5` `/ar` RTL & `/en` LTR routing + Next.js 16 `src/proxy.ts`, `messages/{ar,en}.json`, `formatOMR`/`formatDate`/`normalizeArabic`/`<BidiLtr>`, separated `data-theme="design-1..4"` token layer + 7 Google fonts + clean placeholder SVGs, responsive `SiteHeader`/`SiteFooter` + accessible mobile drawer + Playwright E2E | `4950779`, `89e80f5`, `f957489`
- **Milestone 3 (Steps 3.1–3.6 + Client-v2 Sync)** — Public read-only DAL, all public pages, Client-v2 Content Sync (`05d1c23`), confirmed `2000` & `altalluqgoldentraed@gmail.com` locked in, Public Playwright E2E Suite & Regression Content Guard | `3c5d5b5`
- **Milestone 4 (Steps 4.1–4.5 & Audit Hardening)** — `shadcn/ui` `/admin` with Better Auth + mandatory TOTP 2FA, isolated public/private R2 EU + `sharp` pipeline, full bilingual CMS CRUD, 1-click theme switcher, `/admin/inquiries` (CSV export, R2-first Oman PDPL erasure, 12-month `archived_at` CV purge), `/admin/users` (`pg_advisory_xact_lock` last-active-admin guard, first-login password change), `/admin/audit-logs`, and Admin E2E suite | `1382bed`..`8c1ff7f`
- **Milestone 5 — Step 5.1** — `resend@6.51.2`, hardened `POST /api/inquiries` (Turnstile-first zero-bypass, platform-only `x-vercel-forwarded-for` IP + atomic PG `rate_limits`, incremental streaming body cap + strict field bounds, private EU R2 `<= 4 MB` `%PDF-` CV upload, PII-free Resend alerts with timeout isolation), live `/contact` form + Turnstile widget, aligned AR/EN `/privacy` & consent copy | `4185654`
- **Milestone 5 — Step 5.2** — Hardened security headers in `next.config.ts` via `src/lib/security/headers.ts` (strict CSP, HSTS `max-age=63072000` only, `X-Robots-Tag: noindex, nofollow` on `/admin/*`, `/api/*`, staging/preview), `GET /api/health`, env-only canonical `SITE_URL`, staging/preview `noindex`, dynamic `site_settings`-driven bilingual metadata (`hreflang`) & JSON-LD (zero `dangerouslySetInnerHTML`), dynamic `sitemap.ts`/`robots.ts`, zero-CSP-violation E2E, CI R2 fallback & Zod `jitless: true` hardening | `332fe2a`, `b7b1f1e`, `ba7d9a7`
- **Milestone 5 — Step 5.3** — Strictly read-only Pre-Launch Release Gate (`src/lib/release-gate.ts`, `playwright.release-gate.config.ts`, `tests/release-gate/placeholder-release-gate.spec.ts`, `pnpm test:release-gate`, `tests/integration/release-gate.test.ts`), minimal-delta WCAG 2.1 AA contrast & dual-surface `:focus-visible` fixes across `design-1..4`, `src/app/icon.svg`, descriptive service card links, contrast/hover/form-error/keyboard E2E (`tests/e2e/accessibility-contrast.spec.ts`), and 3-run production Lighthouse audit (**100/100/100/100** on `/ar` & `/en`, mobile & desktop) | `a8bb6bf`
- **Full M1–M5 Verification on `a8bb6bf`** — Verified 2026-12-29: `git status` clean, `db:migrate` PASS, `db:seed` idempotent PASS, `typecheck` PASS, `lint` PASS (`0` errors), `format:check` PASS, Vitest **18/18 files / 107/107 tests PASS**, `next build` PASS, Playwright (`CI=true` prod `next start`) **47 passed, 9 skipped (0 failed)**, `pnpm test:release-gate` verified fail-closed on pre-M6 env/placeholders (`GET /api/health`, `/robots.txt`, `/sitemap.xml` PASS).

## In progress
- None (Milestones 1–5 complete; awaiting client design choice & content intake file for Milestone 6).

## Next (in order)
1. **Step 6.1 (`steps.md`):** Record client sign-off on `plan.md` §10 Q1–Q16 (chosen `design-1..4`, official logo/spelling, WhatsApp/hours/social links, contract-value visibility, real project/gallery photos, EU Frankfurt PDPL confirmation).
2. **Step 6.2 (`steps.md`):** Replace all placeholders strictly via `/admin` (zero code changes) until `/admin` Dashboard shows `0` placeholders & `0` incomplete translations and `pnpm test:release-gate` passes 100% green.
3. **Step 6.3 (`steps.md`):** Deploy Vercel EU (`fra1`) staging + Neon EU + EU R2 + Resend staging for bilingual client UAT.
4. **Milestone 7 (`steps.md` — Steps 7.1–7.3):** Cost sign-off, production provisioning/DNS/Firewall/cutover, backup restore drill, and handover.

## Decisions made (and why)
- **Client-v2 approved content & visibility:** HQ `Muscat Business Centre – Mezzanine Floor`, `Al Markaz Al Tijari St, Salalah`, GPS `17.022600, 54.093090`, phone `+968 9224 4228`, VAT `OM1100181500`, CR `1066362`, confirmed founding year `2000` & email `altalluqgoldentraed@gmail.com` (not placeholders), hidden fax, exact 6 v2 services (4 capabilities each), GM message only (no `team_members`), 5 text-only classifications, 30 published / 8 draft projects (Seeb & Sadah draft, values hidden), hidden fleet section & client count KPI (3 KPIs shown).
- **Security, SEO, contrast & release invariants (M4–M5):** Bootstrap-only `runSeed()`; `requireAuth` on every admin query/action/route; immediate session revocation + mandatory first-login password change; `pg_advisory_xact_lock` last-active-admin guard; HTTPS-only URLs; `.strict()` JSONB schemas; plain-text rendering (zero `dangerouslySetInnerHTML`); post-cache future-news gating; `org_nodes` cycle & draft-parent guards; R2-first PDPL erasure & 12-month `archived_at` private-CV purge; Strict Publish Translation Guard; `admin`-only destructive/settings/CSV/PDPL/users/audit; Turnstile zero-bypass (refused in prod with test keys); platform-only IP header (`x-vercel-forwarded-for`); streaming byte cap + field bounds; PII-free Resend alerts with timeout isolation; HSTS `max-age=63072000` only; env-only `SITE_URL`; automatic staging `noindex`; strictly read-only `pnpm test:release-gate` (`default_transaction_read_only=on`, zero secret printing, fail-closed on DB unreachable & published test records); WCAG 2.1 AA contrast tokens (`--theme-accent-text`, `--theme-brand-accent`, `--theme-on-brand-accent`).
- **Core stack & guardrails:** `pnpm@10.34.6`, ESLint `9.39.5`, TypeScript `5.9.3`, Next.js 16 `src/proxy.ts` + 2-arg `revalidateTag`, Vitest `fileParallelism: false`, Playwright `workers: 1`, committed `AGENTS.md`, gitignored `client*.pdf` / `site-data*/` / `content*.md` / `.env*` / `.local-storage/`, EU Frankfurt co-location (`fra1` + Neon EU + R2 EU).

## Known issues / blockers / UNVERIFIED
- Local `postgresql.service` is disabled on boot (`sudo systemctl start postgresql` needed after reboot).
- **UNVERIFIED remotely:** GitHub Actions status for `a8bb6bf` (private repo, `gh` CLI not installed; exact `CI=true` suite passed 100% locally).
- **UNVERIFIED live external services:** Production Cloudflare R2 EU, live Resend domain, live Turnstile keys, Neon EU, and Vercel `fra1` will be exercised in M6/M7 staging & production provisioning.
- `pnpm test:release-gate` intentionally fails on local M5 env/seed until M6 placeholders & prod env vars are populated.

## How to run / test
- Full M1–M5 CI verification: `CI=true DATABASE_URL="postgresql://omar@/altalluq_test?host=/var/run/postgresql" DATABASE_URL_DIRECT="postgresql://omar@/altalluq_test?host=/var/run/postgresql" BETTER_AUTH_SECRET="ci-only-secret-key-minimum-32-characters-long" BETTER_AUTH_URL="http://127.0.0.1:3000" SITE_URL="http://127.0.0.1:3000" IP_HASH_SALT="ci-only-ip-hash-salt-0123456789abcdef" TURNSTILE_SITE_KEY="1x00000000000000000000AA" TURNSTILE_SECRET_KEY="1x0000000000000000000000000000000AA" bash -c 'pnpm db:migrate && pnpm db:seed && pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm test:e2e'`
- Pre-launch release gate (M6/M7, read-only): `PLAYWRIGHT_BASE_URL="https://<domain>" DATABASE_URL="<prod-db-url>" pnpm test:release-gate`
- Local dev server (uses gitignored `.env.local` on `altalluq_dev`): `pnpm dev`

## Key files
- `steps.md`, `plan.md`, `tech-stack.md`, `changes.md`: Execution checklist, architecture, locked stack, and v1→v2 delta.
- `drizzle/0000..0003_*.sql`, `src/db/schema/`, `src/db/{seed,seed-data}.ts`: PostgreSQL schema, migrations, and bootstrap-only v2 seed.
- `src/lib/{auth,auth-guard,auth-client,health,release-gate}.ts`, `src/lib/security/*`, `src/lib/seo/*`, `src/lib/email/resend.ts`, `src/lib/inquiries/submit.ts`, `src/lib/storage/*`, `src/lib/validation/*`, `src/lib/admin/*`: Auth, security, release gate, SEO, Resend, inquiry pipeline, R2/`sharp` media, and admin services/actions.
- `next.config.ts`, `src/styles/themes.css`, `src/app/{globals.css,icon.svg,sitemap.ts,robots.ts}`, `src/app/[locale]/**`, `src/app/admin/**`, `src/app/api/**`, `src/components/**`: Themes, security headers, SEO, public pages, admin portal, and APIs.
- `playwright.config.ts`, `playwright.release-gate.config.ts`, `tests/{unit,integration,e2e,release-gate}/`, `.github/workflows/ci.yml`: Vitest, Playwright E2E, read-only release gate, and CI pipeline.

## Git
- Branch: `main` (`origin` → `https://github.com/omar-riadd/Al-Ta-lluq.git`)
- Last code commit: `a8bb6bf` (`feat(m5): add read-only release gate, WCAG AA contrast fixes across all 4 themes, and verified 100/100 Lighthouse`)
- Working tree: clean after `docs: update project state` commit & push
