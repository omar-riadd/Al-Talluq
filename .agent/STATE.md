# Project State (updated: 2026-12-28 21:17 +02:00)

## Goal
Bilingual (Arabic RTL `/ar` default / English LTR `/en`) corporate website + confirmed `/admin` CMS & Inquiry Inbox for **Al-Ta'lluq Golden Trad. & Cont. Est.** (Salalah, Oman; C.R. `1066362`).
Stack locked in `tech-stack.md`: TypeScript (strict), Node.js 24 LTS, Next.js 16 (`16.5.3`, App Router), React 19, `pnpm` (`10.34.6`), Tailwind CSS v4, `shadcn/ui`, `next-intl` (`4.17.5`), React Hook Form (`7.94.0`) + Zod (`4.6.7`), PostgreSQL (Neon EU) + Drizzle ORM/Kit, Better Auth (2FA + DB `rateLimit`), Cloudflare R2 (EU public/private) + `sharp`, Resend, Turnstile, ESLint + Prettier, Vitest + Playwright, GitHub Actions, Vercel Pro (`fra1`).

## Plan file
`plan.md` + `steps.md` (stack locked in `tech-stack.md`) | Current phase: **Milestone 3 — Step 3.5 Complete**, ready for **Step 3.6**

## Done
- Phase 1–2 & Pre-build Review — 114/114 PDF pages verified into gitignored `content.md`, reconciled `plan.md`, `tech-stack.md`, `review.md`, 29-step `steps.md` | `d7d681d`, `86e4e2c`, `60976cb`, `27f5219`
- **Milestone 1 (Steps 1.1–1.6)** — Env/Postgres, Next.js 16 + Tailwind v4 + strict TS scaffold, Vitest + Playwright + CI, full 22-table Drizzle schema & migrations, Better Auth + mandatory admin 2FA + RBAC guard, idempotent verified + placeholder-aware seed | `5e07fba`..`a31f216`
- **Milestone 2 (Steps 2.1–2.3)** — `next-intl@4.17.5` `/ar` RTL & `/en` LTR routing + Next.js 16 `src/proxy.ts`, `messages/{ar,en}.json`, `formatOMR`/`formatDate`/`normalizeArabic`/`<BidiLtr>`, separated `data-theme="design-1..4"` token layer + 7 `next/font/google` fonts + clean placeholder SVGs, responsive `SiteHeader`/`SiteFooter` + accessible mobile drawer + Playwright E2E | `4950779`, `89e80f5`, `f957489`
- **Step 3.1** — Implemented public read-only DAL (`src/lib/queries/public.ts`) + 5 PostgreSQL leak-prevention integration tests | `a26832c`
- **Step 3.2** — Implemented dynamic bilingual Home Page + interactive `FeaturedProjectsSection` modal/filter | `cb07c23`
- **Step 3.3** — Implemented bilingual About (Timeline, Org Chart, HSE, Royal Tribute), Services/Fleet, Service Detail, and localized 404 | `e758917`
- **Step 3.4** — Implemented Projects Portfolio (URL-synced filters, Arabic search, Grid/Table toggle) and Project Detail (`404` on draft/private slugs) | `be1a631`
- **Step 3.5** — Installed `react-hook-form@7.94.0`, `zod@4.6.7`, `@hookform/resolvers@7.0.37`; built Credentials & Awards (`/[locale]/credentials`), Gallery (`/[locale]/gallery` + lightbox `GalleryGrid`), News (`/[locale]/news`, `/[locale]/news/[slug]`), Privacy Policy (`/[locale]/privacy` Oman PDPL), and Contact 3-tab form shell (`/[locale]/contact`, `InquiryForm` + `src/lib/validation/inquiry.ts` with `<= 4 MB` PDF CV input & unchecked Oman PDPL consent checkbox); verified HTTP `200`/`404` across all routes

## In progress
- None (Step 3.5 complete; next unchecked: **Step 3.6** — final step of Milestone 3).

## Next (in order)
1. **Step 3.6 (`steps.md`):** Public Playwright E2E Suite & Regression Content Guard (covering `/ar` & `/en` at `375×812` and `1440×900`, language switching on dynamic slugs, project filtering, Arabic search normalization, `<dialog>` keyboard Escape/focus return, bidi formatting of `+968 92244228`, `/privacy`, `design-1..4`, and zero legacy/mistranslated strings in rendered HTML).
2. **Milestone 4 — Step 4.1 (`steps.md`):** `shadcn/ui` setup, `/admin` auth + mandatory TOTP 2FA & Dashboard with Placeholders Remaining tracker.
3. **Steps 4.2–4.5 (`steps.md`):** Cloudflare R2 + `sharp` pipeline, full `/admin` CRUD, Inquiry Inbox + PDPL erasure, Users, Audit Logs & Admin E2E.

## Decisions made (and why)
- **Editable placeholders (M1–M5 before M6):** Unconfirmed client facts use `is_placeholder = true` / `draft` and are swapped via `/admin` in M6; pre-launch gate `pnpm test:release-gate` enforces zero placeholders before M7.
- **`pnpm@10.34.6` via Corepack:** `corepack@0.34.2` failed on `pnpm@12`'s ESM `bin/pnpm.mjs`, so `pnpm@10` is pinned in `package.json`.
- **ESLint `^9.0.0` (`9.39.5`) & TypeScript `^5.9.3`:** `eslint-config-next@16.5.3` bundles `eslint-plugin-import`/`jsx-a11y`/`react` (no ESLint 10 support yet) and requires `typescript >=4.8.4 <6.1.0`.
- **Native Node 24 TS CLI scripts:** `"type": "module"` + `allowImportingTsExtensions` runs `seed-admin.ts` and `seed.ts` via `node --env-file-if-exists=.env.local` with zero `tsx`/`dotenv` deps.
- **Better Auth 1.7 alignment (`0001_better_auth_columns.sql`):** Added 6 nullable `account` token cols + 3 `two_factor` lockout cols required by Better Auth 1.7.32.
- **Next.js 16 conventions:** Used `src/proxy.ts` (`localeDetection: false`), multiple root layouts (`src/app/[locale]/layout.tsx` owns `<html>`), `data-scroll-behavior="smooth"`, and 2-argument `revalidateTag(tag, { expire: 0 })` in `src/lib/queries/public.ts`.
- **Vitest `fileParallelism: false`:** Prevents shared PostgreSQL `altalluq_test` count races between `seed.test.ts` and `public-dal.test.ts`.
- **Committed `AGENTS.md`:** Auto-generated by Next.js 16 `next dev`; committed per Next.js guidance to keep the git tree clean.
- **Data hygiene & PDPL:** Never commit `client.pdf`, `site-data/`, `content.md`, or `.env*`; EU Frankfurt co-location (`fra1` + Neon EU + R2 EU) + `/privacy` + explicit consent + 1-click erasure.

## Known issues / blockers / UNVERIFIED
- Local `postgresql.service` is disabled on boot (`sudo systemctl start postgresql` needed after reboot unless enabled).
- Client `[CHECK]` items in `plan.md` §10 remain non-blocking until M6/M7.

## How to run / test
- Full checks (local Unix socket): `DATABASE_URL="postgresql://omar@/altalluq_test?host=/var/run/postgresql" BETTER_AUTH_SECRET="<32+ chars>" BETTER_AUTH_URL="http://127.0.0.1:3000" bash -c 'pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm test:e2e'`

## Key files
- `steps.md`: 29-step checklist (Milestones 1–2 + Steps 3.1–3.5 complete; next unchecked: **Step 3.6**).
- `plan.md` & `tech-stack.md`: Locked architecture, schema, RTL/LTR, `/admin` RBAC, security/PDPL.
- `src/lib/queries/{public,shell}.ts`, `src/lib/validation/inquiry.ts`: Public read-only DAL and inquiry Zod schema.
- `src/app/[locale]/`: All public routes (`Home`, `About`, `Services/[slug]`, `Projects/[slug]`, `Credentials`, `Gallery`, `News/[slug]`, `Privacy`, `Contact`, localized `not-found`).
- `src/components/{home,about,projects,gallery,contact,layout}/`: Public UI modules.
- `tests/unit/`, `tests/integration/`, `tests/e2e/`, `.github/workflows/ci.yml`: Automated test & CI harness.

## Git
- Branch: `main` (`origin` → `https://github.com/omar-riadd/Al-Ta-lluq.git`)
- Last commit: Step 3.5 commit (on top of `be1a631`)
- Working tree: clean after commit & push
