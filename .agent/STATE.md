# Project State (updated: 2026-12-28 19:33 +02:00)

## Goal
Bilingual (Arabic RTL `/ar` default / English LTR `/en`) corporate website + confirmed `/admin` CMS & Inquiry Inbox for **Al-Ta'lluq Golden Trad. & Cont. Est.** (Salalah, Oman; C.R. `1066362`).
Stack locked in `tech-stack.md`: TypeScript (strict), Node.js 24 LTS, Next.js 16 (`>=16.5.2`, App Router), React 19, `pnpm`, Tailwind CSS v4 (CSS variable tokens), `shadcn/ui`, `next-intl`, React Hook Form + Zod, Server Actions + Route Handlers, PostgreSQL (Neon `aws-eu-central-1` Frankfurt) + Drizzle ORM/Kit, Better Auth (email+password, no public sign-up, mandatory TOTP 2FA for `admin`, DB `rateLimit`), Cloudflare R2 (EU public + private buckets) + `sharp`, Resend, Cloudflare Turnstile, ESLint + Prettier, Vitest + Playwright, GitHub Actions, Vercel Pro (`fra1` Frankfurt).

## Plan file
`plan.md` + `steps.md` (stack locked in `tech-stack.md`) | Current phase: **Milestone 1** — Step 1.5 complete, ready for **Step 1.6**

## Done
- Phase 1 — Extracted verbatim AR/EN content from all 114 PDF page images into gitignored `content.md` | verified (`12` batches)
- Phase 2 — Analyzed `design-1.html`–`design-4.html`, wrote `plan.md`, locked `tech-stack.md`, added `.gitignore`, initialized private GitHub repo | `d7d681d`, `86e4e2c`
- Pre-build Review & Step Breakdown — Verified 114/114 page images, reconciled `plan.md` with `tech-stack.md`, wrote `review.md` & 29-step `steps.md` | `60976cb`, `27f5219`
- **Step 1.1** — Local environment ready: Node `v24.11.1`, `pnpm 10.34.6`, local PostgreSQL `18.6` (`altalluq_dev`, `altalluq_test`) | `5e07fba`
- **Step 1.2** — Scaffolded Next.js `16.5.3` (App Router), React `19.3.1`, TypeScript `5.9.3` (`strict` + `noUncheckedIndexedAccess`), Tailwind CSS `4.3.5`, ESLint (`eslint-config-next`), Prettier, `.env.example`, `pnpm-lock.yaml` | `ae260c7`
- **Step 1.3** — Configured Vitest (`5.1.2`), Playwright (`1.66.1`, Chromium `1440×900` & `375×812`), and GitHub Actions CI (`postgres:17-alpine`) — confirmed green on GitHub | `0ba2ede`
- **Step 1.4** — Implemented full `plan.md` §4 Drizzle ORM (`0.45.4`) + `pg` (`8.23.1`) schema (`22` tables, `26` CHECK constraints, `11` custom indexes), generated `drizzle/0000_init.sql`, migrated both DBs, wired migrate into CI | `6ce82f4`
- **Step 1.5** — Configured Better Auth (`1.7.32`) with Drizzle adapter, `disableSignUp: true`, `twoFactor` plugin, DB `rateLimit`, mounted `/api/auth/[...all]`, added Better Auth 1.7 `account`/`two_factor` migration (`drizzle/0001_better_auth_columns.sql`), built `requireAuth` RBAC/2FA guard (`src/lib/auth-guard.ts`), added idempotent CLI bootstrap `pnpm seed:admin`, and verified with 8 Vitest integration tests (9/9 passing)

## In progress
- None (ready to start **Step 1.6 — Verified + Placeholder-Aware Idempotent Seed**).

## Next (in order)
1. **Step 1.6 (`steps.md`):** Read local `content.md` and implement idempotent `src/db/seed.ts` (`pnpm db:seed`) with verified facts from `content.md`, clearly marked `[PLACEHOLDER]` / `draft` records for unconfirmed items, zero raw PII, and Vitest verification tests.
2. **Milestone 2 (Steps 2.1–2.3):** `next-intl` `/ar` & `/en` routing, bidi helpers, Arabic search normalization, separated `design-1..4` theme layer, and responsive RTL/LTR header/footer shell.
3. Continue `steps.md` strictly one step at a time through **M1–M5**, then pause for client details file at **M6** and cost sign-off at **M7**.

## Decisions made (and why)
- **Build now with editable placeholders (M1–M5 before M6):** Client's final details file arrives later; every unconfirmed fact is seeded with `is_placeholder = true` / `draft`, tracked on the `/admin` Dashboard, and gated before launch by `pnpm test:release-gate`.
- **`pnpm@10.34.6` via Corepack:** `corepack@0.34.2` (bundled with Node `v24.11.1`) failed to load `pnpm@12.31.0` (`bin/pnpm.mjs` vs expected `bin/pnpm.cjs`), so `pnpm@10` (`10.34.6`) was activated via `corepack prepare pnpm@10 --activate`.
- **ESLint `^9.0.0` (`9.39.5`) & TypeScript `^5.9.3`:** Confirmed from `node_modules/.pnpm` that `eslint-plugin-import`, `eslint-plugin-jsx-a11y`, and `eslint-plugin-react` bundled by `eslint-config-next@16.5.3` do not support ESLint 10 yet, and `typescript-eslint@8.77.0` / `eslint-config-next` require `typescript >=4.8.4 <6.1.0`.
- **`"type": "module"` + `allowImportingTsExtensions`:** Native Node 24 TypeScript execution runs CLI scripts (`src/db/seed-admin.ts`) directly with `--env-file-if-exists=.env.local` and zero `tsx`/`dotenv` dependencies.
- **Better Auth 1.7 schema alignment (`0001_better_auth_columns.sql`):** Added the 6 nullable `account` token columns and 3 `two_factor` brute-force lockout columns (`verified`, `failed_verification_count`, `locked_until`) validated by Better Auth 1.7.32's Drizzle adapter.
- **Two-layer serverless rate limiting (zero extra vendors):** Vercel Firewall edge rules (included in Vercel Pro) + Better Auth native `rateLimit` (`storage: "database"`) for `/api/auth/*` + Turnstile-first + Neon PostgreSQL `rate_limits` table for `/api/inquiries`.
- **EU Frankfurt co-location for Oman PDPL (RD 6/2022 Art. 23 & MD 34/2024 Arts. 37–40):** Vercel Pro `fra1` + Neon `aws-eu-central-1` + Cloudflare R2 EU (<5 ms DB latency + GDPR-grade adequacy), paired with bilingual `/privacy`, explicit consent (`consent_accepted_at` + `consent_version`), and 1-click PDPL erasure in `/admin/inquiries`.
- **Upload & CV privacy hardening:** Isolated public vs private EU R2 buckets (`public_url IS NULL` CHECK on private assets); server-proxied uploads capped at `<= 4 MB` (below Vercel's 4.5 MB limit) with magic-byte checks + `sharp` EXIF stripping; `admin`-only presigned R2 PUT for large PDFs.
- **Confirmed `/admin` scope:** Services, projects, awards, clients, gallery, company details, media, inquiries, users/2FA, audit logs (`admin` vs `editor` server-side RBAC). Explicitly excludes ERP, accounting, HR, and payroll.
- **Data hygiene:** Never commit `client.pdf`, `site-data/`, `content.md`, or `.env*`; never publish raw contract scans, Civil ID (p. 103), personal Gmails (pp. 49, 103), MOF Beneficiary ID (pp. 79–80), pricing schedule (p. 65), delay note (p. 69), or watermarked/HSE-unsafe PDF images (pp. 19–25, 27, 30, 31, 33).

## Known issues / blockers / UNVERIFIED
- Untracked `AGENTS.md` (auto-generated by `next dev`) remains unstaged pending user preference to commit or gitignore.
- Client `[CHECK]` items remain open in `plan.md` §10 & `review.md` §4 (non-blocking until M6/M7).

## How to run / test
- Verified passing: `pnpm drizzle-kit migrate`, `pnpm seed:admin` (idempotent on `altalluq_test`), `pnpm test` (`9/9` including 8 Better Auth/RBAC/2FA integration tests), `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`.

## Key files
- `steps.md`: Sequential 29-step execution checklist (M1–M7) with per-step verify commands and check-off protocol.
- `plan.md`: Reconciled architecture, Drizzle PostgreSQL schema, RTL/LTR rules, `/admin` RBAC, security/PDPL, deployment, and §10 `[CHECK]` list.
- `src/lib/auth.ts`, `src/lib/auth-guard.ts`, `src/app/api/auth/[...all]/route.ts`, `src/db/seed-admin.ts`, `drizzle/0001_better_auth_columns.sql`, `tests/integration/auth-rbac.test.ts`: Step 1.5 auth, 2FA, and RBAC implementation.

## Git
- Remote: `origin` → `https://github.com/omar-riadd/Al-Ta-lluq.git`
- Branch: `main`
- Last commit: `6ce82f4` + upcoming Step 1.5 Better Auth + RBAC commit
- Working tree: clean after commit & push (except unstaged `AGENTS.md`)
