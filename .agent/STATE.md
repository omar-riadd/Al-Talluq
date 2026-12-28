# Project State (updated: 2026-12-28 18:14 +02:00)

## Goal
Bilingual (Arabic RTL `/ar` default / English LTR `/en`) corporate website + confirmed `/admin` CMS & Inquiry Inbox for **Al-Ta'lluq Golden Trad. & Cont. Est.** (Salalah, Oman; C.R. `1066362`).
Stack locked in `tech-stack.md`: TypeScript (strict), Node.js 24 LTS, Next.js 16 (`>=16.5.2`, App Router), React 19, `pnpm`, Tailwind CSS v4 (CSS variable tokens), `shadcn/ui`, `next-intl`, React Hook Form + Zod, Server Actions + Route Handlers, PostgreSQL (Neon `aws-eu-central-1` Frankfurt) + Drizzle ORM/Kit, Better Auth (email+password, no public sign-up, mandatory TOTP 2FA for `admin`, DB `rateLimit`), Cloudflare R2 (EU public + private buckets) + `sharp`, Resend, Cloudflare Turnstile, ESLint + Prettier, Vitest + Playwright, GitHub Actions, Vercel Pro (`fra1` Frankfurt).

## Plan file
`plan.md` + `steps.md` (stack locked in `tech-stack.md`) | Current phase: Pre-build review complete — ready to start **Step 1.1** (`steps.md`)

## Done
- Phase 1 — Extracted verbatim AR/EN content from all 114 PDF page images into gitignored `content.md` | verified (`12` batches)
- Phase 2 — Analyzed `design-1.html`–`design-4.html`, wrote `plan.md`, locked `tech-stack.md`, added `.gitignore`, initialized private GitHub repo | `d7d681d`, `86e4e2c`
- Pre-build Review & Step Breakdown — Independently verified **all 114/114 page images** against `content.md` (redacted Civil ID & MOF Beneficiary ID, fixed misread refs/logos/stamps, flagged HSE/duplicate/stock photos); reconciled `plan.md` 100% with `tech-stack.md`; confirmed `/admin` + RBAC + `awards`/`gallery_items`; applied serverless two-layer rate limiting & Oman PDPL EU co-location (`/privacy`, `consent_version`, 1-click erasure); reordered milestones to M1–M7 (start now with editable placeholders); wrote `review.md` and 29-step `steps.md` | `60976cb`

## In progress
- None (clean handoff between Pre-build Review and **Milestone 1 / Step 1.1** in `steps.md`).

## Next (in order)
1. **Step 1.1 (`steps.md`):** Check Node 24 LTS, PostgreSQL, and ask user before installing `pnpm`; create local dev/test PostgreSQL databases.
2. **Steps 1.2–1.6:** Scaffold Next.js 16 + Tailwind v4 + strict TS + ESLint/Prettier + Vitest/Playwright + GitHub Actions CI + full Drizzle schema (`plan.md` §4) + Better Auth with mandatory admin 2FA + idempotent verified/placeholder seed.
3. Follow `steps.md` strictly one step at a time through **M1–M5** (zero client blockers; all unconfirmed items use editable `[PLACEHOLDER]` / `draft` records), then pause for client details file at **M6** and cost sign-off at **M7**.

## Decisions made (and why)
- **Build now with editable placeholders (M1–M5 before M6):** Client's final details file arrives later; every unconfirmed fact is seeded with `is_placeholder = true` / `draft`, tracked on the `/admin` Dashboard, and gated before launch by `pnpm test:release-gate`.
- **Two-layer serverless rate limiting (zero extra vendors):** Vercel Firewall edge rules (included in Vercel Pro) + Better Auth native `rateLimit` (`storage: "database"`) for `/api/auth/*` + Turnstile-first + Neon PostgreSQL `rate_limits` table for `/api/inquiries`.
- **EU Frankfurt co-location for Oman PDPL (RD 6/2022 Art. 23 & MD 34/2024 Arts. 37–40):** Vercel Pro `fra1` + Neon `aws-eu-central-1` + Cloudflare R2 EU (<5 ms DB latency + GDPR-grade adequacy), paired with bilingual `/privacy`, explicit consent (`consent_accepted_at` + `consent_version`), and 1-click PDPL erasure in `/admin/inquiries`.
- **Upload & CV privacy hardening:** Isolated public vs private EU R2 buckets (`public_url IS NULL` CHECK on private assets); server-proxied uploads capped at `<= 4 MB` (below Vercel's 4.5 MB limit) with magic-byte checks + `sharp` EXIF stripping; `admin`-only presigned R2 PUT for large PDFs.
- **Confirmed `/admin` scope:** Services, projects, awards, clients, gallery, company details, media, inquiries, users/2FA, audit logs (`admin` vs `editor` server-side RBAC). Explicitly excludes ERP, accounting, HR, and payroll.
- **Data hygiene:** Never commit `client.pdf`, `site-data/`, `content.md`, or `.env*`; never publish raw contract scans, Civil ID (p. 103), personal Gmails (pp. 49, 103), MOF Beneficiary ID (pp. 79–80), pricing schedule (p. 65), delay note (p. 69), or watermarked/HSE-unsafe PDF images (pp. 19–25, 27, 30, 31, 33).

## Known issues / blockers / UNVERIFIED
- App build/test suite: **UNVERIFIED** (no application code written yet per user instruction; starts in Step 1.2).
- `pnpm` is not installed locally yet — ask user before installing in Step 1.1.
- Client `[CHECK]` items remain open in `plan.md` §10 & `review.md` §4 (non-blocking until M6/M7).

## How to run / test
- Pre-build doc checks verified: `git status --ignored -s` (raw client files ignored), PII regex check across `content.md`/`plan.md`/`tech-stack.md`/`review.md`/`steps.md` (`0` matches), `29` unchecked steps across `7` milestones in `steps.md`.
- App commands (`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:e2e`, `pnpm build`) will be initialized in Steps 1.2–1.3.

## Key files
- `steps.md`: Sequential 29-step execution checklist (M1–M7) with per-step verify commands and check-off protocol.
- `plan.md`: Reconciled architecture, Drizzle PostgreSQL schema, RTL/LTR rules, `/admin` RBAC, security/PDPL, deployment, and §10 `[CHECK]` list.
- `tech-stack.md`: Locked stack, `/admin` boundaries, and repo/cost rules.
- `review.md`: Full 114-page audit findings by severity, brainstormed architecture decisions, and client checklist.
- `content.md`: Local-only 114/114 image-verified AR/EN extraction (gitignored; PII redacted).
- `design-1.html`–`design-4.html`: Visual theme references (strip mock `GE` ERP & base64 blobs).

## Git
- Remote: `origin` → `https://github.com/omar-riadd/Al-Ta-lluq.git`
- Branch: `main`
- Last commit: `60976cb` (`docs: complete 114-page review, reconcile plan with tech stack, and add steps.md`) + upcoming `docs: update project state`
- Working tree: clean after commit & push
