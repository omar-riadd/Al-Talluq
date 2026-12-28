# Project State (updated: 2026-12-28 20:38 +02:00)

## Goal
Bilingual (Arabic RTL `/ar` default / English LTR `/en`) corporate website + confirmed `/admin` CMS & Inquiry Inbox for **Al-Ta'lluq Golden Trad. & Cont. Est.** (Salalah, Oman; C.R. `1066362`).
Stack locked in `tech-stack.md`: TypeScript (strict), Node.js 24 LTS, Next.js 16 (`16.5.3`, App Router), React 19, `pnpm` (`10.34.6`), Tailwind CSS v4, `shadcn/ui`, `next-intl` (`4.17.5`), React Hook Form + Zod, PostgreSQL (Neon EU) + Drizzle ORM/Kit, Better Auth (2FA + DB `rateLimit`), Cloudflare R2 (EU public/private) + `sharp`, Resend, Turnstile, ESLint + Prettier, Vitest + Playwright, GitHub Actions, Vercel Pro (`fra1`).

## Plan file
`plan.md` + `steps.md` (stack locked in `tech-stack.md`) | Current phase: **Milestone 2 Complete** — ready for **Milestone 3 / Step 3.1**

## Done
- Phase 1–2 & Pre-build Review — 114/114 PDF pages verified into gitignored `content.md`, reconciled `plan.md`, `tech-stack.md`, `review.md`, 29-step `steps.md` | `d7d681d`, `86e4e2c`, `60976cb`, `27f5219`
- **Step 1.1** — Local env verified: Node `v24.11.1`, `pnpm 10.34.6`, local PostgreSQL `18.6` (`altalluq_dev`, `altalluq_test`) | `5e07fba`
- **Step 1.2** — Scaffolded Next.js `16.5.3`, React `19.3.1`, TypeScript `5.9.3` (strict + `noUncheckedIndexedAccess`), Tailwind CSS `4.3.5`, ESLint `9.39.5`, Prettier, `.env.example`, `pnpm-lock.yaml` | `ae260c7`
- **Step 1.3** — Configured Vitest `5.1.2`, Playwright `1.66.1` (Chromium `1440×900` & `375×812`), and GitHub Actions CI (`postgres:17-alpine`, confirmed green on GitHub) | `0ba2ede`
- **Step 1.4** — Implemented full `plan.md` §4 Drizzle schema (`22` tables, `26` CHECK constraints, `11` custom indexes), generated `drizzle/0000_init.sql`, migrated both DBs, added migrate to CI | `6ce82f4`
- **Step 1.5** — Configured Better Auth `1.7.32` (`disableSignUp: true`, `twoFactor`, DB `rateLimit`), `/api/auth/[...all]`, `drizzle/0001_better_auth_columns.sql`, `requireAuth` RBAC/2FA guard, `pnpm seed:admin`, and 8 Vitest integration tests | `8ae4a7a`
- **Step 1.6** — Added idempotent verified + placeholder-aware seed (`src/db/seed-data.ts`, `src/db/seed.ts`, `pnpm db:seed`: 32 published + 6 draft p.75 projects, all `show_value_publicly = false`, zero PII) + 3 Vitest seed/hygiene tests | `e683c0a`
- **Full M1 Verification Sweep** — Passed 8/8 checks | `a31f216`
- **Step 2.1** — Configured `next-intl@4.17.5` (`src/i18n/{routing,navigation,request}.ts`, Next.js 16 `src/proxy.ts`), `messages/{ar,en}.json`, `src/lib/format.ts`, `src/components/bidi-ltr.tsx`, `src/app/[locale]/{layout,page}.tsx`, and 19 Vitest unit tests | `4950779`
- **Step 2.2** — Implemented separated tokenized theme layer (`src/lib/themes/{index,fonts}.ts`, `src/styles/themes.css`, Tailwind v4 `@theme` bindings, logical CSS only, zero RTL photo flipping, all 7 `next/font/google` fonts), `<PlaceholderFrame>`, clean `public/placeholders/*.svg`, and 5 Vitest unit tests | `89e80f5`
- **Step 2.3** — Built bilingual responsive `SiteHeader` (accessible mobile drawer with keyboard/Escape focus return, 1-to-1 Language Switcher, auto-hiding News/Gallery/Admin links), `SiteFooter` (verified Salalah HQ, `<BidiLtr>` phone/C.R., `/privacy` link), `getPublicShellSettings()` (`src/lib/queries/shell.ts`), wired `src/app/[locale]/layout.tsx`, and added Playwright E2E suite (`tests/e2e/shell.spec.ts`: 9 passed across `375×812` & `1440×900` and all 4 themes)

## In progress
- None (Milestone 2 complete; next unchecked: **Step 3.1**).

## Next (in order)
1. **Step 3.1 (`steps.md`):** Public read-only DAL & strict DTO projections (`src/lib/queries/public.ts`, explicit column allow-lists, `publication_status = 'published'`, stripping hidden OMR values and internal fields, dynamic DB KPIs + `kpi_overrides`, `revalidateTag`, and Vitest integration tests).
2. **Step 3.2 (`steps.md`):** Home Page (`/[locale]`) — Hero, Dynamic KPI Strip, Intro, Services Grid, Featured Projects (filter + accessible `<dialog>` modal), Clients Strip, Latest News (auto-hidden), Contact CTA.
3. **Steps 3.3–3.6 (`steps.md`):** About, Services/Fleet, Projects Portfolio & Detail, Credentials/Gallery/News/Privacy/Contact Shell, and Public E2E + Regression Content Guard.

## Decisions made (and why)
- **Editable placeholders (M1–M5 before M6):** Unconfirmed client facts use `is_placeholder = true` / `draft` and are swapped via `/admin` in M6; pre-launch gate `pnpm test:release-gate` enforces zero placeholders before M7.
- **`pnpm@10.34.6` via Corepack:** `corepack@0.34.2` failed on `pnpm@12`'s ESM `bin/pnpm.mjs`, so `pnpm@10` is pinned in `package.json`.
- **ESLint `^9.0.0` (`9.39.5`) & TypeScript `^5.9.3`:** `eslint-config-next@16.5.3` bundles `eslint-plugin-import`/`jsx-a11y`/`react` (no ESLint 10 support yet) and requires `typescript >=4.8.4 <6.1.0`.
- **Native Node 24 TS CLI scripts:** `"type": "module"` + `allowImportingTsExtensions` runs `seed-admin.ts` and `seed.ts` via `node --env-file-if-exists=.env.local` with zero `tsx`/`dotenv` deps.
- **Better Auth 1.7 alignment (`0001_better_auth_columns.sql`):** Added 6 nullable `account` token cols + 3 `two_factor` lockout cols required by Better Auth 1.7.32.
- **Next.js 16 `src/proxy.ts` + multiple root layouts:** Used Next.js 16's `proxy.ts` convention (`localeDetection: false` so `/` always redirects to `/ar`) and removed top-level `src/app/{layout,page}.tsx` so `src/app/[locale]/layout.tsx` owns `<html lang dir data-theme data-scroll-behavior="smooth">` while `/admin` can own its own unprefixed root layout in M4.
- **Committed `AGENTS.md`:** Auto-generated by Next.js 16 `next dev`; committed per Next.js guidance to keep the git tree clean.
- **Data hygiene & PDPL:** Never commit `client.pdf`, `site-data/`, `content.md`, or `.env*`; EU Frankfurt co-location (`fra1` + Neon EU + R2 EU) + `/privacy` + explicit consent + 1-click erasure.

## Known issues / blockers / UNVERIFIED
- Local `postgresql.service` is disabled on boot (`sudo systemctl start postgresql` needed after reboot unless enabled).
- Client `[CHECK]` items in `plan.md` §10 remain non-blocking until M6/M7.

## How to run / test
- Migrate & seed: `DATABASE_URL_DIRECT="postgresql://omar:<pass>@127.0.0.1:5432/altalluq_dev" pnpm drizzle-kit migrate && DATABASE_URL="postgresql://omar:<pass>@127.0.0.1:5432/altalluq_dev" pnpm db:seed`
- Unit, build & E2E checks: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm vitest run tests/unit && BETTER_AUTH_SECRET="<32+ chars>" pnpm build && BETTER_AUTH_SECRET="<32+ chars>" pnpm test:e2e`
- Full DB integration tests: `DATABASE_URL="postgresql://omar:<pass>@127.0.0.1:5432/altalluq_test" BETTER_AUTH_SECRET="<32+ chars>" BETTER_AUTH_URL="http://localhost:3000" pnpm test`

## Key files
- `steps.md`: 29-step checklist (Milestones 1 & 2 complete; next unchecked: **Step 3.1**).
- `plan.md` & `tech-stack.md`: Locked architecture, schema, RTL/LTR, `/admin` RBAC, security/PDPL.
- `src/i18n/{routing,navigation,request}.ts`, `src/proxy.ts`, `messages/{ar,en}.json`: Bilingual `/ar` (RTL) & `/en` (LTR) routing and static UI catalogs.
- `src/lib/format.ts`, `src/components/bidi-ltr.tsx`: `formatOMR`, Gregorian `Asia/Muscat` `formatDate`, `normalizeArabic`, and `<BidiLtr>`.
- `src/lib/themes/{index,fonts}.ts`, `src/styles/themes.css`, `src/components/placeholder-frame.tsx`, `public/placeholders/*.svg`: Separated `design-1..4` theme tokens, fonts, and clean SVG placeholders.
- `src/components/layout/{site-header,site-footer}.tsx`, `src/lib/queries/shell.ts`, `src/app/[locale]/layout.tsx`: Responsive bilingual shell.
- `src/db/schema/`, `src/db/seed.ts`, `src/db/seed-admin.ts`, `drizzle/`: Full schema, migrations, and idempotent seeders.
- `src/lib/auth.ts`, `src/lib/auth-guard.ts`, `src/app/api/auth/[...all]/route.ts`: Better Auth + mandatory admin 2FA + RBAC guard.
- `tests/unit/{format,i18n-routing,themes,smoke}.test.ts`, `tests/integration/{auth-rbac,seed}.test.ts`, `tests/e2e/{smoke,shell}.spec.ts`, `.github/workflows/ci.yml`: Automated test & CI harness.

## Git
- Branch: `main` (`origin` → `https://github.com/omar-riadd/Al-Ta-lluq.git`)
- Last commit: Step 2.3 commit (on top of `89e80f5`)
- Working tree: clean after commit & push
