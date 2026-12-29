# Project State (updated: 2026-12-30 01:39 +02:00)

## Goal
Bilingual (`/ar` RTL default, `/en` LTR) corporate website + unprefixed `/admin` CMS & Inquiry Inbox for **Al-Ta'lluq Golden Trad. & Cont. Est.** (Salalah, Oman; C.R. `1066362`, VAT `OM1100181500`; domain `al-talluq.com`).
Stack (`tech-stack.md`): TypeScript (strict), Node.js 24 LTS, Next.js 16 (`16.5.3`, App Router, `src/proxy.ts`), React 19, `pnpm@10.34.6`, Tailwind CSS v4, `shadcn/ui`, `next-intl@4.17.5`, React Hook Form + Zod v4 (`jitless: true`), PostgreSQL 17+ (local on client Windows PC) + Drizzle ORM/Kit, Better Auth (TOTP 2FA + DB `rateLimit`), Cloudflare DNS + Cloudflare Tunnel (`cloudflared`), Cloudflare R2 EU (`altalluq-public-eu`, `altalluq-private-eu`, `altalluq-backups-eu`) + `sharp`, Resend, Turnstile, Vitest + Playwright, GitHub Actions.

## Plan file
`plan.md`, `steps.md`, `DECISIONS.md`, `docs/windows-deployment.md`, `docs/admin-guide.md` | Current phase: **Milestones 1–5 Complete; Offline Workstreams 1, 2 (+ Follow-Ups) & 3 Complete; awaiting user go-ahead for Workstream 4 (QA + Security Review)**

## Done
- Phases 1–2 & M1–M5 (Steps 1.1–5.3) — Schema/migrations (`0000`–`0003`), Better Auth + 2FA, 4 WCAG AA themes, public pages, Client-v2 Content Sync, `/admin` CMS/inquiries/users/audit, hardened `POST /api/inquiries`, CSP/SEO/sitemap, strictly read-only release gate, 100/100/100/100 Lighthouse | `d7d681d`..`a8bb6bf`
- Post-M5 fixes, v1 cleanup (`client.pdf`, `site-data/`, `content.md` deleted; `changes.md` kept) & Windows Option A docs (`al-talluq.com`, WhatsApp `+968 9224 4228`, Sat–Thu 9–5) | `3798716`, `0fc62d8`, `f2ec806`
- **Workstream 1** — Extracted lossless `AL Ta'lluq Golden` logo + generated `1200×630` OG card (staged in local `altalluq_dev` only, still in `placeholder_fields` pending client sign-off), wired `SiteHeader` logo, bumped `PDPL_CONSENT_VERSION` to `v1.1` with explicit cross-border AR/EN consent & `/privacy` processor/retention/backup disclosures | `4dbf495`
- **Pre-W2 Security Hardening** — `rate-limit.ts` restricted strictly to `cf-connecting-ip` (fail-closed HTTP `503` in prod if missing/invalid), removed all `VERCEL_ENV`/`x-vercel-forwarded-for` runtime trust (`site-url.ts` now enforces `https://` in all self-hosted prod), surfaced old unarchived inquiries (`>12m`) on `/admin` & `/admin/inquiries` | `cfeefe0` (GitHub Actions `52635180378` `success`)
- **Workstream 2** — `scripts/windows/setup-host.ps1` (`NT SERVICE\AlTalluqWeb` running `node.exe`, NTFS ACLs, localhost-only PG check, reboot auto-start audit), `backup-db.ps1` (`age` authenticated encryption, public `age1...` key only), `restore-drill.ps1` (off-PC key input, 1-byte tamper self-test), `scripts/export-curated-content.sh` (explicit 13-table CMS allow-list, live-tested into fresh empty DB as `NOSUPERUSER`), AnyDesk pre/post-setup lockout docs | `fbcfd2c` (GitHub Actions `52636424416` `success`)
- **W2 Follow-Ups & Workstream 3** — Implemented off-PC R2 PDPL erasure ledger (`putErasureTombstone` in `r2.ts`; tombstone-first → CV-delete → DB-commit in both `eraseAdminInquiryPdpl` & `purgeExpiredArchivedCvs`; 45-day R2 lifecycle rule on `pdpl-erasures/`), added `scripts/windows/restore-prod.ps1` (full production DR stopping services, replaying tombstones, atomic DB swap, local health check before `cloudflared`), added `CI_ENV_SET_IN_PRODUCTION` blocker in `release-gate.ts` & `setup-host.ps1`, created bilingual AR/EN `docs/admin-guide.md` (Step 7.3) | `19408eb` (local `typecheck`, `lint` 0 errors, `format:check`, Vitest `18/18` files / `110/110` tests, `pnpm build` 26/26 static pages, `pwsh` AST parse 4/4 `.ps1` ALL PASSED)

## In progress
- **Offline Pre-Deployment Workstreams 1–4 (Workstream 5 live deployment is EXPLICITLY DEFERRED — DO NOT START):**
  - Awaiting user approval on: (1) proceeding to **Workstream 4**, (2) deleting superseded v1 `draft` rows in `altalluq_dev` (`6` services with 0 linked projects, `14` org_nodes, `1` `mission_vision` content block — keep the 2 v2 draft projects Seeb & Sadah), and (3) adding backup failure alert (`Healthchecks.io` dead-man's-switch vs Resend `catch` email) to `backup-db.ps1`.
  - Pending client approval (kept flagged in `altalluq_dev`): logo & OG (`logo_media_id`, `og_image_media_id` in `placeholder_fields`) and proposed inquiry retention schedule (`privacy_policy.is_placeholder = true`).

## Next (in order)
1. Apply user's decisions on v1 draft cleanup (if approved) and backup failure alert in `scripts/windows/backup-db.ps1` (if approved).
2. **Workstream 4 (after approval):** Full local CI + `pnpm test:e2e`, visual QA of `altalluq_dev` (`/ar` & `/en`), **security review of `/admin` and `POST /api/inquiries` (REPORT FINDINGS BEFORE FIXING ANYTHING)**, and verify GitHub Actions is green on latest commit.
3. **Workstream 5 (DEFERRED — DO NOT START until user says so):** Purchase `al-talluq.com`, provision Cloudflare/Resend, configure Windows PC via AnyDesk per `docs/windows-deployment.md`, and complete M6.3 & M7.

## Decisions made (and why)
- **Option A Self-Hosted Windows PC (`DECISIONS.md`):** `al-talluq.com` (Namecheap) → Cloudflare Free DNS + `cloudflared` → local Next.js (`127.0.0.1:3000`, `NT SERVICE\AlTalluqWeb`) + local PostgreSQL 17+ (`127.0.0.1:5432` only) + R2 EU / Turnstile / Resend free tiers; zero monthly hosting fee.
- **Spelling & Contact (`DECISIONS.md`):** Logo spelling `AL Ta'lluq Golden`; Phone/WhatsApp `+968 9224 4228`; Email `altalluqgoldentraed@gmail.com`; Hours Sat–Thu 9:00 AM–5:00 PM; founded `2000`; social links `{}`.
- **Security & PDPL Invariants:** `cf-connecting-ip`-only fail-closed rate limit; HMAC-SHA-256 IP digest; `CI` env forbidden on prod (`release-gate.ts` + `setup-host.ps1`); `age` authenticated backups (public key only on PC; off-PC decryption key); tombstone-first off-PC R2 erasure ledger (`pdpl-erasures/`, 45-day lifecycle) replayed before site comes online in `restore-prod.ps1`; AnyDesk unattended access disabled after setup; explicit 13-table allow-list CMS export.

## Known issues / blockers / UNVERIFIED
- **UNVERIFIED on real Windows host:** All 4 `.ps1` scripts passed `pwsh` AST parse on Linux, not yet executed on Windows (will test in W5).
- **UNVERIFIED remote CI on `19408eb`:** Run `52638132175` was `in_progress` at handoff (`cfeefe0` & `fbcfd2c` confirmed `success`). Check first in next session.
- **Local PostgreSQL:** `postgresql.service` is disabled on boot (`sudo systemctl start postgresql` needed after Kali reboot).
- **Playwright E2E on `19408eb`:** Last full `pnpm test:e2e` passed on `cfeefe0` (`47 passed, 9 skipped, 0 failed`); re-run full E2E in Workstream 4.

## How to run / test
- Full CI: `CI=true DATABASE_URL="postgresql://omar@/altalluq_test?host=/var/run/postgresql" DATABASE_URL_DIRECT="postgresql://omar@/altalluq_test?host=/var/run/postgresql" BETTER_AUTH_SECRET="ci-only-secret-key-minimum-32-characters-long" BETTER_AUTH_URL="http://127.0.0.1:3000" SITE_URL="http://127.0.0.1:3000" IP_HASH_SALT="ci-only-ip-hash-salt-0123456789abcdef" TURNSTILE_SITE_KEY="1x00000000000000000000AA" TURNSTILE_SECRET_KEY="1x0000000000000000000000000000000AA" bash -c 'pnpm db:migrate && pnpm db:seed && pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm test:e2e'`
- Dev server (uses gitignored `.env.local` on `altalluq_dev`): `pnpm dev`
- Read-only release gate (M6/M7): `PLAYWRIGHT_BASE_URL="https://al-talluq.com" DATABASE_URL="<prod-url>" pnpm test:release-gate`

## Key files
- `docs/windows-deployment.md`, `docs/admin-guide.md`, `DECISIONS.md`, `steps.md`, `plan.md`, `tech-stack.md`: Deployment/DR runbook, bilingual staff guide, decisions, checklists.
- `scripts/windows/{setup-host,backup-db,restore-drill,restore-prod}.ps1`, `scripts/export-curated-content.sh`: Windows hardening, `age` backup/DR, allow-listed CMS export.
- `src/lib/security/rate-limit.ts`, `src/lib/storage/r2.ts`, `src/lib/admin/inquiries-service.ts`, `src/lib/release-gate.ts`: `cf-connecting-ip` rate limit, off-PC PDPL erasure ledger, release gate.
- `src/db/schema/*.ts`, `src/app/[locale]/**`, `src/app/admin/**`, `src/app/api/**`, `tests/**`: Schema, public/admin app, APIs, tests.

## Git
- Branch: `main` (`origin` → `https://github.com/omar-riadd/Al-Ta-lluq.git`)
- Last commit: `19408eb` (`feat(w2,w3): add off-PC PDPL erasure ledger, prod DR restore, CI release-gate guard, and bilingual admin guide`)
- Working tree: clean
