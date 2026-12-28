# Project State (updated: 2026-12-28 18:29 +02:00)

## Goal
Bilingual (Arabic RTL `/ar` default / English LTR `/en`) corporate website + confirmed `/admin` CMS & Inquiry Inbox for **Al-Ta'lluq Golden Trad. & Cont. Est.** (Salalah, Oman; C.R. `1066362`).
Stack locked in `tech-stack.md`: TypeScript (strict), Node.js 24 LTS, Next.js 16 (`>=16.5.2`, App Router), React 19, `pnpm`, Tailwind CSS v4 (CSS variable tokens), `shadcn/ui`, `next-intl`, React Hook Form + Zod, Server Actions + Route Handlers, PostgreSQL (Neon `aws-eu-central-1` Frankfurt) + Drizzle ORM/Kit, Better Auth (email+password, no public sign-up, mandatory TOTP 2FA for `admin`, DB `rateLimit`), Cloudflare R2 (EU public + private buckets) + `sharp`, Resend, Cloudflare Turnstile, ESLint + Prettier, Vitest + Playwright, GitHub Actions, Vercel Pro (`fra1` Frankfurt).

## Plan file
`plan.md` + `steps.md` (stack locked in `tech-stack.md`) | Current phase: **Milestone 1** — Step 1.3 complete, ready for **Step 1.4**

## Done
- Phase 1 — Extracted verbatim AR/EN content from all 114 PDF page images into gitignored `content.md` | verified (`12` batches)
- Phase 2 — Analyzed `design-1.html`–`design-4.html`, wrote `plan.md`, locked `tech-stack.md`, added `.gitignore`, initialized private GitHub repo | `d7d681d`, `86e4e2c`
- Pre-build Review & Step Breakdown — Verified 114/114 page images, reconciled `plan.md` with `tech-stack.md`, wrote `review.md` & 29-step `steps.md` | `60976cb`, `27f5219`
- **Step 1.1** — Local environment ready: Node `v24.11.1`, `pnpm 10.34.6`, local PostgreSQL `18.6` (`altalluq_dev`, `altalluq_test`) | `5e07fba`
- **Step 1.2** — Scaffolded Next.js `16.5.3` (App Router), React `19.3.1`, TypeScript `5.9.3` (`strict` + `noUncheckedIndexedAccess`), Tailwind CSS `4.3.5`, ESLint (`eslint-config-next`), Prettier, `.env.example`, `pnpm-lock.yaml` | `ae260c7`
- **Step 1.3** — Configured Vitest (`5.1.2`) + smoke unit test, Playwright (`1.66.1`, Chromium `1440×900` & `375×812`) + smoke E2E test, and `.github/workflows/ci.yml` (with PostgreSQL 17 service container); all checks green

## In progress
- None (ready to start **Step 1.4 — PostgreSQL + Drizzle ORM Schema & Initial Migration**).

## Next (in order)
1. **Step 1.4 (`steps.md`):** Configure Drizzle ORM + Drizzle Kit (`src/db/index.ts`, `drizzle.config.ts`), implement all tables, CHECK constraints, and 11 indexes from `plan.md` §4 in `src/db/schema/`, generate initial SQL migration, and verify against local PostgreSQL.
2. **Steps 1.5–1.6:** Better Auth + mandatory admin 2FA + server-side RBAC guard (`requireAuth`), then idempotent verified + placeholder-aware seed from `content.md`.
3. Continue `steps.md` strictly one step at a time through **M1–M5**, then pause for client details file at **M6** and cost sign-off at **M7**.

## Decisions made (and why)
- **Build now with editable placeholders (M1–M5 before M6):** Client's final details file arrives later; every unconfirmed fact is seeded with `is_placeholder = true` / `draft`, tracked on the `/admin` Dashboard, and gated before launch by `pnpm test:release-gate`.
- **`pnpm@10.34.6` via Corepack:** `corepack@0.34.2` (bundled with Node `v24.11.1`) failed to load `pnpm@12.31.0` (`bin/pnpm.mjs` vs expected `bin/pnpm.cjs`), so `pnpm@10` (`10.34.6`) was activated via `corepack prepare pnpm@10 --activate`.
- **ESLint `^9.0.0` (`9.39.5`) & TypeScript `^5.9.3`:** Confirmed from `node_modules/.pnpm` that `eslint-plugin-import`, `eslint-plugin-jsx-a11y`, and `eslint-plugin-react` bundled by `eslint-config-next@16.5.3` do not support ESLint 10 yet, and `typescript-eslint@8.77.0` / `eslint-config-next` require `typescript >=4.8.4 <6.1.0`.
- **`"type": "module"` in `package.json`:** Native ESM config loading eliminates Vitest 5's CJS/ESM config warning.
- **Two-layer serverless rate limiting (zero extra vendors):** Vercel Firewall edge rules (included in Vercel Pro) + Better Auth native `rateLimit` (`storage: "database"`) for `/api/auth/*` + Turnstile-first + Neon PostgreSQL `rate_limits` table for `/api/inquiries`.
- **EU Frankfurt co-location for Oman PDPL (RD 6/2022 Art. 23 & MD 34/2024 Arts. 37–40):** Vercel Pro `fra1` + Neon `aws-eu-central-1` + Cloudflare R2 EU (<5 ms DB latency + GDPR-grade adequacy), paired with bilingual `/privacy`, explicit consent (`consent_accepted_at` + `consent_version`), and 1-click PDPL erasure in `/admin/inquiries`.
- **Upload & CV privacy hardening:** Isolated public vs private EU R2 buckets (`public_url IS NULL` CHECK on private assets); server-proxied uploads capped at `<= 4 MB` (below Vercel's 4.5 MB limit) with magic-byte checks + `sharp` EXIF stripping; `admin`-only presigned R2 PUT for large PDFs.
- **Confirmed `/admin` scope:** Services, projects, awards, clients, gallery, company details, media, inquiries, users/2FA, audit logs (`admin` vs `editor` server-side RBAC). Explicitly excludes ERP, accounting, HR, and payroll.
- **Data hygiene:** Never commit `client.pdf`, `site-data/`, `content.md`, or `.env*`; never publish raw contract scans, Civil ID (p. 103), personal Gmails (pp. 49, 103), MOF Beneficiary ID (pp. 79–80), pricing schedule (p. 65), delay note (p. 69), or watermarked/HSE-unsafe PDF images (pp. 19–25, 27, 30, 31, 33).

## Known issues / blockers / UNVERIFIED
- GitHub Actions CI workflow (`.github/workflows/ci.yml`) YAML validated locally; live GitHub Actions run will execute on push to `origin/main`.
- Client `[CHECK]` items remain open in `plan.md` §10 & `review.md` §4 (non-blocking until M6/M7).

## How to run / test
- Verified passing: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test` (Vitest 1/1), `pnpm build`, `pnpm test:e2e` (Playwright 2/2: desktop `1440×900` + mobile `375×812`).
- DB verified: `pg_isready`, `psql -d altalluq_dev -c "SELECT 1;"`, `psql -d altalluq_test -c "SELECT 1;"`.

## Key files
- `steps.md`: Sequential 29-step execution checklist (M1–M7) with per-step verify commands and check-off protocol.
- `plan.md`: Reconciled architecture, Drizzle PostgreSQL schema, RTL/LTR rules, `/admin` RBAC, security/PDPL, deployment, and §10 `[CHECK]` list.
- `tech-stack.md`: Locked stack, `/admin` boundaries, and repo/cost rules.
- `vitest.config.ts`, `playwright.config.ts`, `tests/unit/smoke.test.ts`, `tests/e2e/smoke.spec.ts`, `.github/workflows/ci.yml`: Step 1.3 testing & CI harness.

## Git
- Remote: `origin` → `https://github.com/omar-riadd/Al-Ta-lluq.git`
- Branch: `main`
- Last commit: `ae260c7` + upcoming Step 1.3 testing & CI commit
- Working tree: clean after commit & push
