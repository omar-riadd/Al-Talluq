# Project State (updated: 2026-12-28 15:56 +02:00)

## Goal
Bilingual (Arabic RTL / English LTR) corporate website + Admin CMS (`/admin`) for **Al-Ta'lluq Golden Trad. & Cont. Est.** (Salalah, Oman; C.R. `1066362`).
Stack locked in `tech-stack.md`: TypeScript (strict), Node.js 24 LTS, Next.js 16 (App Router, `>=16.5.2`), React 19, `pnpm`, Tailwind CSS v4 (CSS variable tokens), `shadcn/ui`, `next-intl`, React Hook Form + Zod, PostgreSQL (Neon) + Drizzle ORM, Better Auth (2FA for admins), Cloudflare R2 + `sharp`, Resend, Turnstile, Vitest + Playwright, Vercel Pro.

## Plan file
`plan.md` (with stack finalized in `tech-stack.md`) | Current phase: Phase 2 complete — awaiting client approval & M0 answers before Milestone 1

## Done
- Phase 1 — Read all 114 PDF page images (`site-data/pages/page-001.jpg`–`page-114.jpg`) in 12 batches and extracted verbatim AR/EN content with `[CHECK]` flags to `content.md` (gitignored) | verified (`12` batches, 1439 lines)
- Phase 2 — Analyzed `design-1.html`–`design-4.html`, wrote `plan.md` (10 sections), added `.gitignore` excluding raw client data, and initialized Git repo with `tech-stack.md` | `d7d681d`

## In progress
- M0 (Client Sign-Off & Asset Collection): waiting for approval of `plan.md`, chosen design (`design-1`–`4`), and answers to Section 10 client questions before writing application code.

## Next (in order)
1. Get client approval on `plan.md`, chosen design, and Section 10 questions (official email, public contract values, real photos, vector logo, domain).
2. Reconcile `plan.md` Section 3/4/6 with `tech-stack.md` (Better Auth + 2FA, `shadcn/ui`, React Hook Form, Neon, Vercel Pro, `pnpm`).
3. Install `pnpm` locally and execute **Milestone 1** (Next.js 16 + Drizzle + PostgreSQL schema & verified seed), committing and pushing to `origin main` after each task.

## Decisions made (and why)
- Source of truth is `site-data/pages/*.jpg`, not OCR text: OCR had major Arabic/numeric errors (e.g., year `٢٠٠٠` mangled).
- Separate tokenized design layer (`data-theme="design-1..4"`): client has not picked a design yet; swapping theme must not touch data/logic.
- Focused `/admin` CMS + Inquiry Inbox only (no ERP/HR/accounting/payroll per `tech-stack.md`): strips the 27 KB fake `localStorage` ERP bundled in `design-1..4.html`.
- `NUMERIC(12,3)` for OMR values: Omani Rial uses 3 decimals (baisas).
- Do NOT publish raw contract scans publicly: scans contain personal Civil IDs (p. 103), personal emails (pp. 49, 103), signatures, confidential pricing (p. 65), and a 70-day delay note (p. 69).
- Git workflow: private GitHub repo (`https://github.com/omar-riadd/Al-Ta-lluq`), push after each task; never commit `client.pdf`, `site-data/`, `content.md`, or `.env*` (enforced in `.gitignore`).

## Known issues / blockers / UNVERIFIED
- Build/test status: **UNVERIFIED** (no application code written yet per rules).
- `pnpm` is not installed locally (Node v24.11.1, npm 11.6.2, psql 18.6, docker 28.5.2, git 2.53.0 are installed).
- Unresolved client data conflicts in `content.md` / `plan.md` §10: 4 emails, Sur Port total (`124,920` vs `142,920 OMR`), Saham school cost (`33,900` vs `54,300`/`52,500 OMR`), undecoded QR codes (pp. 1, 78), stock/watermarked/unsafe-HSE photos (pp. 19, 20, 27, 30, 31).
- Minor drift between `plan.md` (suggested Auth.js) and newer `tech-stack.md` (mandates Better Auth + 2FA, `shadcn/ui`, `pnpm`, Neon, Vercel Pro): `tech-stack.md` takes precedence.

## How to run / test
- No app code yet. Verification run: `git status --ignored -s`, `grep -c "^## Batch " content.md` (`12`), `grep "^## " plan.md` (10 sections).

## Key files
- `.gitignore`: Blocks `client.pdf`, `site-data/`, `content.md`, `.env*`, and build artifacts.
- `plan.md`: Full Phase 2 architecture, DB schema, milestones, 4-design comparison, and 16 client questions.
- `tech-stack.md`: Finalized tech stack, `/admin` boundaries, and repo/security rules.
- `content.md`: Local-only image-verified AR/EN extraction of all 114 PDF pages (gitignored).
- `design-1.html`–`design-4.html`: Interactive design prototypes (strip mock `GE` ERP & base64 media in prod).

## Git
- Remote: `origin` → `https://github.com/omar-riadd/Al-Ta-lluq.git`
- Branch: `main`
- Last commit: `d7d681d` (plus upcoming `docs: update project state`)
- Working tree: clean after commit & push
