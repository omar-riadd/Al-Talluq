# Project State (updated: 2026-12-30, review on `review/claude`)

## Goal
Bilingual (`/ar` RTL default, `/en` LTR) corporate website + unprefixed `/admin` CMS & Inquiry Inbox for **Al-Ta'lluq Golden Trad. & Cont. Est.** (Salalah, Oman; C.R. `1066362`, VAT `OM1100181500`; domain `al-talluq.com`).
Stack (`tech-stack.md`): TypeScript (strict), Node.js 24 LTS, Next.js 16 (`16.5.3`, App Router, `src/proxy.ts`), React 19, `pnpm@10.34.6`, Tailwind CSS v4, `shadcn/ui`, `next-intl@4.17.5`, React Hook Form + Zod v4 (`jitless: true`), PostgreSQL 17+ (local on client Windows PC) + Drizzle ORM/Kit, Better Auth (TOTP 2FA + DB `rateLimit`), Cloudflare DNS + Cloudflare Tunnel (`cloudflared`), Cloudflare R2 EU (`altalluq-public-eu`, `altalluq-private-eu`, `altalluq-backups-eu`) + `sharp`, Resend, Turnstile, Vitest + Playwright, GitHub Actions.

## Plan file
`plan.md`, `steps.md`, `DECISIONS.md`, `docs/windows-deployment.md`, `docs/admin-guide.md` | Current phase: **Milestones 1–5, Offline Workstreams W1–W4, & Client Projects List Reconciliation (Phase 1) Complete; awaiting client answers on open conflicts & user go-ahead for Workstream 5**

## Done
- Phases 1–2 & M1–M5 (Steps 1.1–5.3) — Schema/migrations (`0000`–`0003`), Better Auth + 2FA, 4 WCAG AA themes, public pages, Client-v2 Content Sync, `/admin` CMS/inquiries/users/audit, hardened `POST /api/inquiries`, CSP/SEO/sitemap, strictly read-only release gate, 100/100/100/100 Lighthouse | `d7d681d`..`a8bb6bf`
- Post-M5 fixes, v1 cleanup & Windows Option A docs (`al-talluq.com`, WhatsApp `+968 9224 4228`, Sat–Thu 9–5) | `3798716`, `0fc62d8`, `f2ec806`
- **Workstream 1** — Lossless `AL Ta'lluq Golden` logo + `1200×630` OG card staged in `altalluq_dev` (still in `placeholder_fields`), `SiteHeader` logo wired, `PDPL_CONSENT_VERSION` bumped to `v1.1` with AR/EN cross-border consent & `/privacy` disclosures | `4dbf495`
- **Pre-W2 Security Hardening** — `rate-limit.ts` restricted strictly to `cf-connecting-ip` (fail-closed `503`), removed Vercel runtime assumptions, surfaced old unarchived inquiries (`>12m`) in `/admin` | `cfeefe0`
- **Workstream 2** — `scripts/windows/setup-host.ps1`, `backup-db.ps1` (`age` encrypted), `restore-drill.ps1`, `scripts/export-curated-content.sh` (13-table CMS allow-list), AnyDesk lockout docs | `fbcfd2c`
- **W2 Follow-Ups & Workstream 3** — Off-PC R2 PDPL erasure ledger (`pdpl-erasures/`, 45-day lifecycle), `scripts/windows/restore-prod.ps1`, `CI_ENV_SET_IN_PRODUCTION` blocker, bilingual `docs/admin-guide.md` | `19408eb`
- **Pre-W4 Tasks 1–3** — Deleted superseded v1 drafts in `altalluq_dev` (`6` services, `14` org_nodes, `1` `mission_vision` block) after `pg_dump`, attached Al-Saada Park cover to `landscaping` (`6/6` services have covers); added non-fatal Healthchecks.io ping to `backup-db.ps1` + runbook; recorded proposed unarchived retention caps (`18m` CVs / `36m` other inquiries) in `DECISIONS.md` as pending client approval | `d1b923f`
- **Workstream 4 (QA + Security Fixes)** — Better Auth `advanced.ipAddress.ipAddressHeaders: ["cf-connecting-ip"]` + spoofed `X-Forwarded-For` test; bounded multipart body reader (413) + R2 cleanup on DB failure in `POST /api/admin/media/upload`; `changeOwnPassword` revokes other active sessions; service cover images rendered on Home, `/services`, `/services/[slug]`; fixed all `9` ESLint warnings & duplicate `AdminShell` test IDs | `74c7a26`
- **Client Projects PDF (`مشروعات الشركة.pdf`) Ignore + Audit** — Added `مشروعات الشركة.pdf` to `.gitignore` (never committed/published) and audited all 60 rows against `altalluq_dev` and `client-v2.pdf` | `8d2e17b`
- **Ongoing Seeb/Sadah + Nullable Progress + 17 Draft Projects** — Migration `0004_nullable_project_progress_pct.sql` applied to `altalluq_dev` & `altalluq_test` (after `pg_dump` backup of `altalluq_dev`); UI/admin handle `progressPct: null` cleanly; published Seeb (`PRE/24/157`) & Sadah (`2024/5`) as `ongoing` with `progress_pct = NULL` and `completion_date = NULL` (no progress bar/completion date); imported 17 approved new completed projects from PDF as `draft` (excluded `#39, #44, #47, #48, #49, #58`; zero invented dates/locations/values; `"Ditch line"` and `"كارفور"` kept verbatim). `altalluq_dev` now has `55` projects (`36` published completed, `2` published ongoing, `17` draft completed). Verified locally: `typecheck` pass, `lint` 0/0, `format:check` pass, Vitest `18/18` (`112/112`), `next build` pass, Playwright E2E `47 passed / 9 skipped / 0 failed` | `afa42d9`

- **Independent review (`review/claude`, not merged)** — Full report with findings, proposals and untested items: `docs/review-2026-12-30.md`. Fixed 5 high, 7 medium and 11 low issues, including: login limit bypass by parallel requests (migration `0005`), CVs could be published, `setup-host.ps1` and `restore-drill.ps1` could not run on Windows PowerShell 5.1, and the app folder was writable by any Windows user. No content rows were changed. Migration `0005` is **not** applied to `altalluq_dev` yet (`pnpm db:migrate`).

## In progress
- **Awaiting owner decision:** merge `review/claude`, and the content corrections in `docs/review-2026-12-30.md` ("Needs approval"), first of all the ten made-up project reference numbers and the expired Chamber of Commerce certificate.
- **Awaiting client answers & user go-ahead (DO NOT START W5 until explicitly instructed):**
  - Client sign-off still pending on placeholders in `altalluq_dev`: logo & OG (`logo_media_id`, `og_image_media_id`), `/privacy` `v1.1` (`is_placeholder = true`), inquiry retention caps (`DECISIONS.md`), and home hero photos.
  - Client reconciliation pending on `مشروعات الشركة.pdf` vs `client-v2.pdf`: suspected duplicates (`#3`/`#44`, `#16`/`#39`), `#30` residential cleaning vs v2 p. 63 public restrooms (Zone 2), `#47–#49` housing-aid reference numbers, `#58` (`منطقة الوادي ن`), missing `dhofar-heavy-equipment-rental-2020` / v2 p. 35 items, and legacy vs current Omani ministry names.

## Next (in order)
1. Review and merge `review/claude`, then handle the content corrections and any client replies on the open project conflicts / 17 draft projects (locations, dates, client links, publish decisions).
2. **Workstream 5 (DEFERRED — DO NOT START until user says so):** Purchase `al-talluq.com`, provision Cloudflare/Resend, configure Windows PC via AnyDesk per `docs/windows-deployment.md`, and complete M6.3 & M7.

## Decisions made (and why)
- **Option A Self-Hosted Windows PC (`DECISIONS.md`):** `al-talluq.com` → Cloudflare Free DNS + `cloudflared` → local Next.js (`127.0.0.1:3000`, `NT SERVICE\AlTalluqWeb`) + local PostgreSQL 17+ (`127.0.0.1:5432` only) + R2 EU / Turnstile / Resend free tiers.
- **Nullable `progress_pct` (`0004`):** Ongoing projects without verified progress percentages store `NULL` and hide the progress bar rather than showing unsourced percentages.
- **Security & PDPL Invariants:** `cf-connecting-ip`-only rate limiting (fail-closed + Better Auth), HMAC-SHA-256 IP digest, `CI` env forbidden on prod, bounded media upload + R2 rollback, password change revokes other sessions, `age` encrypted backups + optional non-fatal Healthchecks.io ping, tombstone-first off-PC R2 erasure ledger (`pdpl-erasures/`), explicit 13-table CMS export, contract values hidden publicly (`show_value_publicly = false`).

## Known issues / blockers / UNVERIFIED
- **Windows scripts, partly verified:** `backup-db`, `restore-drill` and `restore-prod` ran in full on Windows 11 / PowerShell 5.1 with local stand-ins for `age`, `aws` and the Windows services. Still **UNVERIFIED**: real `age` / AWS CLI / R2, and `setup-host.ps1` from start to finish (service creation, service account, reboot).
- **UNVERIFIED remote CI:** User checks GitHub Actions in browser using commit hash `afa42d9` (`gh` not installed locally).
- **Seed is behind the curated content:** `pnpm db:seed` publishes 32 projects, `altalluq_dev` has 38. Launch with the content export.
- **Local PostgreSQL:** `postgresql.service` is disabled on boot (`sudo systemctl start postgresql` needed after Kali reboot).

## How to run / test
- Full CI: `CI=true DATABASE_URL="postgresql://omar@/altalluq_test?host=/var/run/postgresql" DATABASE_URL_DIRECT="postgresql://omar@/altalluq_test?host=/var/run/postgresql" BETTER_AUTH_SECRET="ci-only-secret-key-minimum-32-characters-long" BETTER_AUTH_URL="http://127.0.0.1:3000" SITE_URL="http://127.0.0.1:3000" IP_HASH_SALT="ci-only-ip-hash-salt-0123456789abcdef" TURNSTILE_SITE_KEY="1x00000000000000000000AA" TURNSTILE_SECRET_KEY="1x0000000000000000000000000000000AA" bash -c 'pnpm db:migrate && pnpm db:seed && pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm test:e2e'`
- Dev server (uses gitignored `.env.local` on `altalluq_dev`): `pnpm dev`
- Read-only release gate (M6/M7): `PLAYWRIGHT_BASE_URL="https://al-talluq.com" DATABASE_URL="<prod-url>" pnpm test:release-gate`

## Key files
- `docs/review-2026-12-30.md`, `tests/windows/host-scripts.test.ps1`: Review report; checks for the Windows scripts.
- `docs/windows-deployment.md`, `docs/admin-guide.md`, `DECISIONS.md`, `steps.md`, `plan.md`, `tech-stack.md`: Deployment/DR runbook, bilingual staff guide, decisions, checklists.
- `scripts/windows/{setup-host,backup-db,restore-drill,restore-prod}.ps1`, `scripts/export-curated-content.sh`: Windows hardening, `age` backup/DR, allow-listed CMS export.
- `drizzle/0004_nullable_project_progress_pct.sql`, `src/db/schema/cms.ts`, `src/db/seed-data.ts`: Nullable progress schema/migration & curated projects/drafts.
- `src/lib/security/rate-limit.ts`, `src/lib/storage/r2.ts`, `src/lib/admin/inquiries-service.ts`, `src/lib/release-gate.ts`: Security, PDPL erasure ledger, release gate.

## Git
- Branch: `main` (`origin` → `https://github.com/omar-riadd/Al-Ta-lluq.git`)
- Last code commit (`origin/main`): `afa42d9` (`feat(projects): allow nullable progress, publish ongoing Seeb & Sadah, import 17 draft projects`)
- Review branch: `review/claude` (based on `5c47808`)
