# Project State (updated: 2026-12-28 23:41 +02:00)

## Goal
Bilingual (Arabic RTL `/ar` default / English LTR `/en`) corporate website + confirmed `/admin` CMS & Inquiry Inbox for **Al-Ta'lluq Golden Trad. & Cont. Est.** (Salalah, Oman; C.R. `1066362`, VAT `OM1100181500`).
Stack locked in `tech-stack.md`: TypeScript (strict), Node.js 24 LTS, Next.js 16 (`16.5.3`, App Router), React 19, `pnpm` (`10.34.6`), Tailwind CSS v4, `shadcn/ui`, `next-intl` (`4.17.5`), React Hook Form (`7.94.0`) + Zod (`4.6.7`), PostgreSQL (Neon EU) + Drizzle ORM/Kit, Better Auth (2FA + DB `rateLimit`), Cloudflare R2 (EU public/private) + `sharp`, Resend, Turnstile, ESLint + Prettier, Vitest + Playwright, GitHub Actions, Vercel Pro (`fra1`).

## Plan file
`plan.md` + `steps.md` (`changes.md` tracks v1→v2 delta; stack locked in `tech-stack.md`) | Current phase: **Milestone 3 — Step 3.5 + Client-v2 Sync Complete**, ready for **Step 3.6**

## Done
- Phase 1–2 & Pre-build Review — v1 PDF verified, reconciled `plan.md`, `tech-stack.md`, `review.md`, 29-step `steps.md` | `d7d681d`, `86e4e2c`, `60976cb`, `27f5219`
- **Milestone 1 (Steps 1.1–1.6)** — Env/Postgres, Next.js 16 + Tailwind v4 + strict TS scaffold, Vitest + Playwright + CI, 22-table Drizzle schema & migrations (`0000`, `0001`), Better Auth + mandatory admin 2FA + RBAC guard, idempotent seed | `5e07fba`..`a31f216`
- **Milestone 2 (Steps 2.1–2.3)** — `next-intl@4.17.5` `/ar` RTL & `/en` LTR routing + Next.js 16 `src/proxy.ts`, `messages/{ar,en}.json`, `formatOMR`/`formatDate`/`normalizeArabic`/`<BidiLtr>`, separated `data-theme="design-1..4"` token layer + 7 Google fonts + clean placeholder SVGs, responsive `SiteHeader`/`SiteFooter` + accessible mobile drawer + Playwright E2E | `4950779`, `89e80f5`, `f957489`
- **Steps 3.1–3.5** — Public read-only DAL + leak-prevention tests (`a26832c`), Home page (`cb07c23`), About/Services/localized 404 (`e758917`), Projects Portfolio + Detail (`be1a631`), Credentials, Gallery, News, Oman PDPL Privacy Policy & Contact 3-tab React Hook Form + Zod shell (`ea6b1d4`)
- **Client-v2 Content Sync (`client-v2.pdf`, 101 pages)** — Wrote gitignored `content-v2.md` → `content.md` and committed `changes.md`; applied migration `0002_v2_vat_and_service_capabilities.sql` to `altalluq_dev` & `altalluq_test`; updated seed (including idempotent unpublishing of removed/replaced rows), DAL, public pages, footer, i18n, `.gitignore`, `steps.md`, `plan.md`, and integration + E2E tests | `05d1c23` (verified: `typecheck` PASS, `lint` PASS, `format:check` PASS, Vitest `42/42` PASS, `next build` PASS, Playwright `11 passed, 1 skipped`)

## In progress
- None (ready to start **Step 3.6** — final step of Milestone 3).

## Next (in order)
1. **Step 3.6 (`steps.md`):** Public Playwright E2E Suite & Regression Content Guard (`/ar` & `/en` at `375×812` & `1440×900`, dynamic-slug language switching, project filtering & Arabic search normalization, `<dialog>` Escape/focus return, bidi `+968 9224 4228` & VAT `OM1100181500`, `/privacy`, `design-1..4`, v2 visibility guards including `404` on draft Seeb/Sadah, and zero legacy/mistranslated strings in rendered HTML).
2. **Milestone 4 — Step 4.1 (`steps.md`):** `shadcn/ui` setup, `/admin` auth + mandatory TOTP 2FA & Dashboard with Placeholders Remaining tracker.
3. **Steps 4.2–4.5 (`steps.md`):** Cloudflare R2 + `sharp` pipeline, full `/admin` CRUD, Inquiry Inbox + PDPL erasure, Users, Audit Logs & Admin E2E.

## Decisions made (and why)
- **Client-v2 approved content & visibility decisions (2026-12-28):**
  1. Use v2 wording, HQ address (`Muscat Business Centre – Mezzanine Floor`, `Al Markaz Al Tijari St, Salalah`, GPS `17.022600, 54.093090`, 4-step directions), phone `+968 9224 4228`, 15-node org chart, and updated ministry names.
  2. Keep founding year `2000` (`[CHECK]`, not `2009` CR date) and printed email `altalluqgoldentraed@gmail.com` (`[CHECK]`); hide fax (`null`).
  3. Exactly 6 v2 services (each with 4 bilingual capabilities via `capabilities_ar/en`); no 7th service.
  4. Publish only the General Manager's message (`gm_message` content block); no staff profiles/CVs and no `team_members` table.
  5. Never publish official document scans; show CR `1066362`, VAT `OM1100181500`, and 5 classifications as text only (`mediaId: null`).
  6. Keep verified non-contradicted v1 project values & dates with dual `sourcePages` provenance; contract values stay hidden (`show_project_values = false`, `show_value_publicly = false`).
  7. Keep Seeb & Sadah projects `draft` (`is_featured = false`; 30 published / 8 draft total); hide equipment/fleet section (`show_fleet_section = false`) and client count KPI (3 KPIs shown); `runSeed()` unpublishes replaced/removed rows in existing DBs.
- **Core stack & guardrails:** `pnpm@10.34.6`, ESLint `9.39.5`, TypeScript `5.9.3`, native Node 24 TS scripts, Better Auth `0001` cols, Next.js 16 `src/proxy.ts` + 2-arg `revalidateTag`, Vitest `fileParallelism: false`, committed `AGENTS.md`, gitignored `client*.pdf` / `site-data*/` / `content*.md` / `.env*`, EU Frankfurt co-location (`fra1` + Neon EU + R2 EU) for Oman PDPL.

## Known issues / blockers / UNVERIFIED
- Local `postgresql.service` is disabled on boot (`sudo systemctl start postgresql` needed after reboot).
- Remaining client `[CHECK]` items in `plan.md` §10 (`2000` vs `2009`, `altalluqgoldentraed@gmail.com`, chosen `design-1..4`, domain/costs, real photos/logo) stay non-blocking until M6/M7.

## How to run / test
- Full checks (local Unix socket): `DATABASE_URL="postgresql://omar@/altalluq_test?host=/var/run/postgresql" bash -c 'pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm test:e2e'`
- Re-seed dev/test DBs: `DATABASE_URL="postgresql://omar@/altalluq_dev?host=/var/run/postgresql" pnpm db:seed`

## Key files
- `steps.md`, `plan.md`, `tech-stack.md`, `changes.md`: Execution checklist, architecture, locked stack, and v1→v2 delta.
- `drizzle/0000..0002_*.sql`, `src/db/schema/`, `src/db/{seed,seed-data}.ts`: PostgreSQL schema, migrations, and idempotent v2 seed.
- `src/lib/queries/{public,shell}.ts`, `src/lib/validation/inquiry.ts`: Strict public read-only DAL and inquiry Zod schema.
- `src/app/[locale]/`, `src/components/`, `messages/{ar,en}.json`: Bilingual public routes, theme-aware UI, and translations.
- `tests/{unit,integration,e2e}/`, `.github/workflows/ci.yml`: Vitest, Playwright, and CI pipeline.

## Git
- Branch: `main` (`origin` → `https://github.com/omar-riadd/Al-Ta-lluq.git`)
- Last commit: `05d1c23` (`feat: sync schema, seed, public pages, docs, and tests with client-v2.pdf`) + next commit `docs: update project state`
- Working tree: clean after commit & push
