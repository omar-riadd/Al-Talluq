# Al-Ta'lluq Golden Trad. & Cont. Est. — Web Platform

Bilingual (Arabic RTL default / English LTR) corporate website, content management system, and inquiry inbox built for Al-Ta'lluq Golden Trading & Contracting Est. (Salalah, Oman).

## Problem and Features

Al-Ta'lluq's company profile, project track record, government classifications, and contact workflows previously lived in static PDF brochures. This application replaces those static documents with a searchable, bilingual website backed by PostgreSQL and a private staff CMS so non-technical staff can update content and handle client inquiries without code changes.

Main features:

- **Bilingual public site (`/ar`, `/en`):** Arabic RTL default at `/ar`, English LTR at `/en`, automatic root redirect (`/` -> `/ar`), logical CSS properties, and `hreflang` (`ar-OM`, `en-OM`, `x-default`) metadata.
- **Filterable project portfolio:** Public catalog of published contracts with Arabic text normalization, service/governorate/client/year/status filters, URL query-param sync, card and table views, and an accessible `<dialog>` quick view. Contract values stay hidden unless explicitly enabled per project and globally by an admin.
- **Four switchable themes (`design-1`–`design-4`):** Tokenized CSS variable themes (`src/styles/themes.css`) switchable at runtime from `/admin/settings` with WCAG 2.1 AA contrast compliance across all four palettes.
- **Public inquiry and career CV intake (`POST /api/inquiries`):** Three-tab contact form (Quote, Vendor Registration, Careers) with Cloudflare Turnstile verification, atomic PostgreSQL sliding-window rate limiting (5 requests / 15 minutes per salted IP hash; one IPv6 /64 counts as one visitor), incremental streaming request size caps, explicit Oman PDPL consent capture, private PDF-only CV uploads (`<= 4 MB`, `%PDF-` magic-byte verified), and PII-free Resend staff email alerts.
- **Private admin portal (`/admin`):** Unprefixed internal app with Arabic/English UI toggle, Better Auth email/password sessions (no public sign-up), mandatory TOTP 2FA with encrypted backup codes for admins, forced first-login temporary password changes, `admin` vs `editor` RBAC enforced server-side on every query/action/route, and immediate session revocation on deactivation or privilege downgrade.
- **CMS, media pipeline, and PDPL tools:** Full bilingual CRUD for services, projects, awards, clients, gallery, content blocks, timeline, org chart, fleet, news (with post-cache future-date gating), and site settings; Strict Publish Translation Guard; `sharp` image conversion (WebP/AVIF, no SVG uploads) and isolated public/private Cloudflare R2 buckets; CSV inquiry export with formula neutralization; R2-first Oman PDPL inquiry erasure; 12-month archived CV purge; audit logs; and a last-active-admin transaction lock.
- **Security headers, SEO, and pre-launch release gate:** Strict CSP (no `unsafe-eval` in production), HSTS (`max-age=63072000`), automatic `noindex` on staging/preview deployments, dynamic `site_settings`-driven JSON-LD, `/api/health`, `/sitemap.xml`, `/robots.txt`, and a read-only release gate (`pnpm test:release-gate`).

## Preview

- Live URL: `TODO` (add staging/production URL once deployed)
- Screenshots: `TODO` (add committed, client-approved screenshots to `docs/` after Milestone 6 asset sign-off)

## Tech Stack

- **Runtime & language:** Node.js 24 LTS (`>=24.0.0`), TypeScript 5.9 (strict mode), `pnpm` 10.34.6
- **Framework & UI:** Next.js 16 (`16.5.x`, App Router), React 19, Tailwind CSS v4, `shadcn/ui` (Radix UI + Lucide icons)
- **i18n & forms:** `next-intl` 4, React Hook Form 7, Zod 4 (`jitless: true` on client schemas)
- **Database & auth:** PostgreSQL 17+ (local on the client's Windows PC in production), Drizzle ORM + Drizzle Kit, Better Auth (with `twoFactor` plugin and DB rate limits)
- **Storage, media & email:** Cloudflare R2 (EU, `@aws-sdk/client-s3`), `sharp`, Resend, Cloudflare Turnstile
- **Testing & quality:** Vitest 5, Playwright (`@playwright/test`), ESLint 9, Prettier 3, GitHub Actions

See [tech-stack.md](tech-stack.md) for the locked stack decisions.

## Prerequisites

- **Node.js:** `>= 24.0.0` (verified on `v24.11.1`; CI uses Node 24)
- **pnpm:** `10.34.6` (`packageManager` in `package.json`; enable via `corepack enable`)
- **PostgreSQL:** `17+` (CI runs `postgres:17-alpine`; locally verified on PostgreSQL `18.6`)
- **Chromium (for E2E tests):** installed via Playwright (`pnpm exec playwright install --with-deps chromium`)

## Installation and Quick Start

```bash
# 1. Clone the repository (TODO: replace with actual private repo URL)
git clone <REPO_URL>
cd Al-Ta-lluq

# 2. Install locked dependencies
pnpm install --frozen-lockfile

# 3. Create local environment file and fill in your local PostgreSQL DSN + secrets
cp .env.example .env.local

# 4. Create the local database (adjust for your local PostgreSQL setup)
createdb altalluq_dev

# 5. Apply Drizzle SQL migrations and seed initial records (bootstrap-only; safe to re-run)
pnpm db:migrate
pnpm db:seed

# 6. Bootstrap the first admin account (minimum 12-character password)
SEED_ADMIN_EMAIL="admin@example.com" \
SEED_ADMIN_PASSWORD="ChangeMeToAStrongPass123!" \
SEED_ADMIN_NAME="System Administrator" \
pnpm seed:admin

# 7. Start the development server
pnpm dev
```

Open `http://localhost:3000` (redirects to `/ar`), `http://localhost:3000/en`, and `http://localhost:3000/admin/login`. On first admin login, complete the mandatory TOTP 2FA QR enrollment at `/admin/2fa`.

## Configuration

Copy `.env.example` to `.env.local` for local development. Never commit `.env` or `.env.local`.

### Runtime and Service Variables

| Variable | Purpose | Required | Example |
|---|---|---|---|
| `DATABASE_URL` | Pooled PostgreSQL connection string for app runtime | Yes | `postgresql://user:pass@127.0.0.1:5432/altalluq_dev` |
| `DATABASE_URL_DIRECT` | Direct (non-pooled) PostgreSQL URL for `drizzle-kit migrate` and seed scripts | Prod (falls back to `DATABASE_URL` locally) | `postgresql://user:pass@127.0.0.1:5432/altalluq_dev` |
| `SITE_URL` | Canonical public site origin for SEO metadata, sitemap, robots, and JSON-LD (never read from `Host`; must be `https://` in production) | Prod (defaults to `http://127.0.0.1:3000` in dev) | `https://example.om` |
| `ALLOW_INDEXING` | Set to `"false"` to force `noindex` across metadata, `robots.txt`, and `X-Robots-Tag` (automatic when `APP_ENV` is `staging`, `preview` or `development`) | Optional | `false` |
| `BETTER_AUTH_SECRET` | Secret key (`>= 32` chars) for Better Auth sessions, encrypted 2FA codes, and signed presign tickets (`openssl rand -base64 32`) | Yes | `replace-with-32-byte-random-secret` |
| `BETTER_AUTH_URL` | Base origin for Better Auth callbacks, CSRF origin checks, and admin links in Resend alerts | Yes | `http://localhost:3000` |
| `R2_ACCOUNT_ID` | Cloudflare account ID for EU R2 (`<id>.eu.r2.cloudflarestorage.com`) | Prod (dev falls back to `.local-storage/` if any `R2_*` var is unset) | `replace-with-cloudflare-account-id` |
| `R2_ACCESS_KEY_ID` | Cloudflare R2 S3-compatible access key ID | Prod | `replace-with-r2-access-key-id` |
| `R2_SECRET_ACCESS_KEY` | Cloudflare R2 S3-compatible secret key | Prod | `replace-with-r2-secret-access-key` |
| `R2_PUBLIC_BUCKET` | Public R2 bucket name for published images/documents | Prod | `altalluq-public-eu` |
| `R2_PUBLIC_BASE_URL` | HTTPS base URL serving the public R2 bucket (also added to CSP `img-src` and Next.js `images.remotePatterns`) | Prod | `https://media.example.om` |
| `R2_PRIVATE_BUCKET` | Isolated private R2 bucket name for CVs and private PDFs (must differ from `R2_PUBLIC_BUCKET`) | Prod | `altalluq-private-eu` |
| `RESEND_API_KEY` | Resend API key for PII-free internal inquiry alerts (`re_...`) | Prod (alerts skipped in dev if unset) | `re_replace_with_api_key` |
| `RESEND_FROM_EMAIL` | Verified sender address for Resend staff notifications | Prod | `no-reply@example.om` |
| `INQUIRY_NOTIFY_EMAIL` | Internal recipient email notified when a new inquiry arrives | Prod | `inquiries@example.om` |
| `TURNSTILE_SITE_KEY` | Cloudflare Turnstile public site key (dev/CI default uses Cloudflare's always-pass test key from `.env.example`; refused in prod) | Prod | `replace-with-turnstile-site-key` |
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile server secret key (dev/CI default uses Cloudflare's always-pass test secret; refused in prod) | Prod | `replace-with-turnstile-secret-key` |
| `IP_HASH_SALT` | Secret salt (`>= 16` chars, `openssl rand -hex 32`) for HMAC-SHA256 rate-limit IP hashing | Prod (dev has fallback) | `replace-with-random-hex-salt` |
| `TRUSTED_CLIENT_IP_HEADER` | Client IP header set by Cloudflare. Only `cf-connecting-ip` is accepted; any other value is refused | Optional (defaults to `cf-connecting-ip`) | `cf-connecting-ip` |

### Script and Test Variables

| Variable | Purpose | Required | Example |
|---|---|---|---|
| `SEED_ADMIN_EMAIL` | Email for `pnpm seed:admin` | When running `pnpm seed:admin` | `admin@example.om` |
| `SEED_ADMIN_PASSWORD` | Initial password (`>= 12` chars) for `pnpm seed:admin` | When running `pnpm seed:admin` | `replace-with-strong-password` |
| `SEED_ADMIN_NAME` | Display name for `pnpm seed:admin` | Optional | `System Administrator` |
| `SEED_ADMIN_RESET_PASSWORD` | Set to `"true"` to reset an existing admin's password in `pnpm seed:admin` | Optional | `false` |
| `PLAYWRIGHT_BASE_URL` | Target URL for Playwright E2E or `pnpm test:release-gate` (skips starting a local Next.js server when set) | Optional | `https://staging.example.om` |
| `PLAYWRIGHT_PORT` | Local port used by Playwright's managed Next.js server | Optional (defaults to `3000`) | `3000` |

## Usage

### 1. Public Routes and Health Check

```bash
# Check database readiness (returns HTTP 200 {"status":"ok","database":"connected",...})
curl -s http://localhost:3000/api/health

# Submit a JSON inquiry locally (requires same-origin header, consentAccepted: true, and a valid Turnstile token)
curl -i -X POST http://localhost:3000/api/inquiries \
  -H "Content-Type: application/json" \
  -H "Origin: http://localhost:3000" \
  -d '{
    "inquiryType": "quote",
    "locale": "en",
    "fullName": "Example Visitor",
    "email": "visitor@example.com",
    "message": "Requesting a quotation for road maintenance works.",
    "consentAccepted": true,
    "turnstileToken": "<turnstile-widget-response-token>"
  }'
```

Key public routes: `/ar`, `/en`, `/[locale]/about`, `/[locale]/services`, `/[locale]/services/[slug]`, `/[locale]/projects`, `/[locale]/projects/[slug]`, `/[locale]/credentials`, `/[locale]/gallery`, `/[locale]/news`, `/[locale]/contact`, `/[locale]/privacy`, `/robots.txt`, `/sitemap.xml`.

### 2. Admin CMS Workflow

1. Sign in at `http://localhost:3000/admin/login` using the account created with `pnpm seed:admin`.
2. Complete mandatory TOTP 2FA setup at `/admin/2fa` (save backup codes).
3. Use `/admin/settings` to switch between `design-1`, `design-2`, `design-3`, and `design-4`, update company details, or toggle section visibility.
4. Use `/admin/projects`, `/admin/services`, `/admin/media`, and `/admin/inquiries` to manage bilingual content, upload media, download private CVs via authenticated `/api/admin/attachments/[id]`, export inquiries as CSV (`admin` only), or execute PDPL erasure (`admin` only).

## Project Structure

```text
.
├── drizzle/            # Versioned SQL migrations (0000..0005) and snapshots
├── messages/           # next-intl UI message bundles (ar.json, en.json)
├── public/             # Static public assets (placeholder SVGs only)
├── src/
│   ├── app/
│   │   ├── [locale]/   # Bilingual public App Router pages (/ar, /en)
│   │   ├── admin/      # Unprefixed admin portal (/admin/*)
│   │   └── api/        # Route Handlers (/api/health, /api/inquiries, /api/auth/*, /api/admin/*)
│   ├── components/     # Public UI, contact form, JSON-LD, shadcn/ui, and admin managers
│   ├── db/             # Drizzle client, 22-table schema (auth, cms, media, ops), seed scripts
│   ├── i18n/           # next-intl routing and navigation helpers
│   ├── lib/            # Public DAL, admin services/actions, auth guards, R2, Resend, SEO, security, release gate
│   ├── styles/         # Tokenized design-1..4 CSS layer (themes.css)
│   └── proxy.ts        # Next.js 16 request proxy (locale routing, excludes /admin and /api)
└── tests/
    ├── unit/           # Vitest unit tests (formatters, i18n, themes, CSV, SEO/headers, inquiry security)
    ├── integration/    # Vitest + PostgreSQL integration tests (DAL, auth/RBAC, CMS, media, inquiries, release gate)
    ├── e2e/            # Playwright desktop & mobile E2E suites (RTL/LTR, admin 2FA/RBAC, CSP, WCAG AA contrast)
    ├── release-gate/   # Strictly read-only pre-launch Playwright release check
    └── windows/        # Checks for the PowerShell host scripts (Windows PowerShell 5.1)
```

How the parts fit together: `src/proxy.ts` routes public requests to `/ar` or `/en` while leaving `/admin` and `/api` unprefixed. Public pages read cached published-only DTOs from `src/lib/queries/public.ts`; admin pages and Server Actions enforce `requireAuth()` and RBAC directly inside `src/lib/admin/*`, write to PostgreSQL via Drizzle (`src/db/`), and invalidate public cache tags on mutation.

## Running Tests

Use a dedicated test database (for example `altalluq_test`) because integration and E2E tests write and clean up test records.

```bash
# Static checks
pnpm typecheck
pnpm lint
pnpm format:check

# Database migrations for test DB
DATABASE_URL_DIRECT="postgresql://user:pass@127.0.0.1:5432/altalluq_test" pnpm db:migrate

# Unit & integration tests (Vitest)
DATABASE_URL="postgresql://user:pass@127.0.0.1:5432/altalluq_test" \
BETTER_AUTH_SECRET="test-secret-key-for-local-ci-verification-32chars" \
BETTER_AUTH_URL="http://127.0.0.1:3000" \
pnpm test

# Production build + Playwright E2E suite (desktop & mobile Chromium)
CI=true \
DATABASE_URL="postgresql://user:pass@127.0.0.1:5432/altalluq_test" \
DATABASE_URL_DIRECT="postgresql://user:pass@127.0.0.1:5432/altalluq_test" \
BETTER_AUTH_SECRET="ci-only-secret-key-minimum-32-characters-long" \
BETTER_AUTH_URL="http://127.0.0.1:3000" \
SITE_URL="http://127.0.0.1:3000" \
IP_HASH_SALT="ci-only-ip-hash-salt-0123456789abcdef" \
TURNSTILE_SITE_KEY="1x00000000000000000000AA" \
TURNSTILE_SECRET_KEY="1x0000000000000000000000000000000AA" \
bash -c 'pnpm build && pnpm test:e2e'
```

Windows host scripts (no administrator rights, database, or network needed):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tests\windows\host-scripts.test.ps1
```

### Pre-Launch Release Gate (Read-Only)

Run before production launch to confirm zero placeholders, zero published test records, and live (non-test) production env vars. It opens PostgreSQL with `default_transaction_read_only=on` and sends only `GET` requests:

```bash
PLAYWRIGHT_BASE_URL="https://<your-domain>" \
DATABASE_URL="<production-database-url>" \
pnpm test:release-gate
```

## Deployment

Confirmed target architecture (see [DECISIONS.md](DECISIONS.md) and the step-by-step AnyDesk runbook in [docs/windows-deployment.md](docs/windows-deployment.md)):

- **Domain & DNS:** `al-talluq.com` registered on Namecheap, delegated to **Cloudflare Free DNS**
- **App & database hosting:** Self-hosted on the client's **Windows PC** in Salalah, Oman (Node.js 24 LTS + local PostgreSQL 17+), exposed over HTTPS via **Cloudflare Tunnel (`cloudflared`)** with `TRUSTED_CLIENT_IP_HEADER="cf-connecting-ip"`
- **Object storage:** **Cloudflare R2** (EU jurisdiction, free tier — separate public `media.al-talluq.com`, private CV, and daily DB backup buckets)
- **Email & anti-spam:** **Resend** (free tier, verified on `al-talluq.com` SPF/DKIM/DMARC) and **Cloudflare Turnstile** (production keys for `al-talluq.com`)

Deployment checklist (full commands in [docs/windows-deployment.md](docs/windows-deployment.md)):

1. Delegate `al-talluq.com` nameservers at Namecheap to Cloudflare, create the 3 EU R2 buckets, Turnstile widget, and Resend DNS records.
2. Configure `.env.production.local` on the Windows PC **before** running `pnpm build` (required so `next.config.ts` embeds `R2_PUBLIC_BASE_URL` and CSP origins).
3. Run migrations (`pnpm db:migrate`), load the curated database dump or run `pnpm db:seed`, re-upload the 12 curated v2 photos into real R2 EU via `/admin/media`, and create the production admin account (`pnpm seed:admin`).
4. Run Next.js (`pnpm start`) and `cloudflared` as auto-starting Windows Services, disable sleep/hibernate, and schedule daily encrypted `pg_dump` backups to the private R2 backup bucket.
5. Verify `GET https://al-talluq.com/api/health` returns `200` and run `pnpm test:release-gate` until all checks pass.

## Known Limitations

- **Remaining pre-launch assets:** `logo_media_id` and `og_image_media_id` remain in `site_settings.placeholder_fields` pending final client vector logo/OG assets (`pnpm test:release-gate` intentionally fails until supplied and live R2/Turnstile/Resend env vars are active).
- **Self-hosted PC availability:** Because the app and PostgreSQL run on an office Windows PC, uptime depends on power, internet, disabled sleep/hibernate, and auto-start services (mitigated with UPS if available and daily off-PC R2 backups).
- **Local storage fallback is dev/CI-only:** If any `R2_*` variable is missing, local development and CI write uploads to `.local-storage/`. Real production runtimes fail closed with `StorageConfigError`.
- **Single-worker E2E execution:** `playwright.config.ts` sets `workers: 1` and `vitest.config.ts` sets `fileParallelism: false` because tests share one PostgreSQL database.
- **Scope boundary:** ERP, accounting, HR, and payroll are intentionally out of scope.
- **External services not yet provisioned live:** Production Cloudflare R2, Cloudflare Tunnel, Resend, and Turnstile are scheduled for Milestones 6.3–7 and have not yet been tested against live production credentials.

## Contributing and License

### Contributing

This is a private repository. Before opening a pull request against `main`:

1. Run `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm test:e2e`.
2. Keep `.env*`, `.local-storage/`, `client*.pdf`, `site-data*/`, and `content*.md` untracked (enforced in `.gitignore`).
3. Do not bypass server-side `requireAuth()` checks, CSP headers, or read-only release gate rules.

See [plan.md](plan.md), [steps.md](steps.md), and [AGENTS.md](AGENTS.md) for project conventions and milestone workflow.

### License

`TODO` — No license file or `package.json` license field is defined yet. Confirm whether this repository should remain `UNLICENSED` (proprietary / all rights reserved) and add a `LICENSE` file if needed.
