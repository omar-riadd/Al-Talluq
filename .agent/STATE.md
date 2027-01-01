# Project State (updated: 2027-01-01 19:17 +02:00)

## Goal
Bilingual (`/ar` RTL default, `/en` LTR) corporate website + bilingual `/admin` panel for **Al-Ta'lluq Golden Trading & Contracting Est.** (Salalah, Oman; C.R. `1066362`, VAT `OM1100181500`; live at `https://altalluq-golden.com`).
Stack: Plain **Node.js 24+** (`v26.15.1` on Windows host, `v24.11.1` on Kali dev), zero npm packages, built-in `node:sqlite` (`WAL`, `STRICT` tables, append-only `audit` triggers), custom HTTPS-ready HTTP server (`127.0.0.1:8080`), Cloudflare Free DNS + Named Cloudflare Tunnel (`cloudflared`), NSSM Windows Service (`NT SERVICE\AlTalluqWeb`).

## Plan file
`README.md` (previous Next.js/PostgreSQL plan & docs preserved on local backup branch `legacy-nextjs` at `5c47808`) | Current phase: **Production Live on `https://altalluq-golden.com` (Client Windows Laptop + Cloudflare Tunnel); Post-Launch Onboarding & SEO**

## Done
- **Repo rename & `lumidren` zero-dependency Node rewrite adopted** — Local folder at `/home/omar/Projects/Al-Ta'lluq`; remote updated to `https://github.com/omar-riadd/Al-Talluq.git`; old Next.js stack saved on local branch `legacy-nextjs` (`5c47808`); `main` synced to `lumidren`'s rewrite (bilingual site + `/admin` panel, EXIF-stripping photo uploads, clients CRUD, encrypted SMTP alerts, daily encrypted backups + self-check, 105 tests + 47 sabotage checks) | `e62157d`
- **Corrected company email** — Fixed `company.email` from `altalluqgoldentraed@gmail.com` to `altalluqgoldentrad@gmail.com` across `content/company.mjs` and rebuilt `docs/` | `9682e6d`
- **Added IT Specialist footer credit** — Added `company.itSpecialist` (`أخصائي تقنية المعلومات: عمر رياض` / `IT Specialist: Omar Riad`, `omar.riadd@gmail.com`) in footer only (`src/layout.mjs`, `src/site.css`, allow-listed in `tests/site.test.mjs`) | `ccf0be4`
- **Production domain & indexing config** — Updated `site.config.mjs` to `origin: "https://altalluq-golden.com"`, `allowIndexing: true`, rebuilt `docs/` (`110` pages) | `f5686ff`
- **Live Windows Laptop Deployment & Cutover (Verified)** — Purchased `altalluq-golden.com` on Namecheap (Domain Privacy ON, ICANN verified), delegated to Cloudflare Free DNS (`corey.ns.cloudflare.com`, `tara.ns.cloudflare.com`, `Full` SSL, `Always Use HTTPS`, `Min TLS 1.2`, `Rocket Loader OFF`, `Email Obfuscation OFF`, `www` → apex `301` redirect rule), created Named Tunnel `altalluq-laptop` (routes for `altalluq-golden.com` and `www.altalluq-golden.com` → `http://127.0.0.1:8080`, token rotated). Installed Node `26.15.1`, Git, NSSM, `cloudflared` on client hosting laptop (`C:\srv\altalluq`, data in `C:\srv\altalluq-data`, daily encrypted backups in `C:\srv\altalluq-backups`, `AlTalluqWeb` running as low-privilege `NT SERVICE\AlTalluqWeb` with locked `icacls`, lid-close sleep disabled). **Reboot auto-start verified**: `https://altalluq-golden.com` came back online automatically within 2 min after `Restart-Computer`.
- **Client Documents Generated (local only, uncommitted)** — Print-ready A4 certificates & blank letterheads in `/home/omar/Projects/Al-Ta'lluq/`: `Al-Talluq-Certificate-of-Experience-{EN,AR}.pdf`, `Al-Talluq-Official-Letterhead{,-AR}.{pdf,docx}` (with `altalluq-golden.com | www.altalluq-golden.com` in header), and `Al-Ajuwa-Certificate-of-Experience-{EN,AR}.{pdf,docx}`.
- **Removed AI illustration badges & notes** — Removed `صورة توضيحية / Illustration` badge, AI-generated note paragraphs, unused text/CSS, updated tests & sabotage suite, rebuilt `docs/` (`110` pages); `npm test` **105/105 passed** (23 suites, `6.3s`). Needs `git pull` + `Restart-Service AlTalluqWeb` on client laptop to go live | `8b9e8ad`

## In progress
- **Admin account onboarding on `https://altalluq-golden.com/admin`:** Bootstrap `admin@al-talluq.com` reached TOTP 2FA enrollment screen; still need to finish 2FA, add `omar.riadd@gmail.com` and `altalluqgoldentrad@gmail.com` as Administrators via `/admin/users`, and block `admin@al-talluq.com`.

## Next (in order)
1. Finish `/admin/users` onboarding (`omar.riadd@gmail.com` + `altalluqgoldentrad@gmail.com` with 2FA; block `admin@al-talluq.com`) and verify `/admin` Overview shows healthy daily backup.
2. Submit `altalluq-golden.com` + `sitemap.xml` to **Google Search Console** (via Cloudflare TXT record) and add `https://altalluq-golden.com` to the company's **Google Business Profile (Google Maps)**.
3. Optional: Enable Gmail SMTP inquiry alerts (`SMTP_*` via Google App Password on `altalluqgoldentrad@gmail.com`), advise client to copy `C:\srv\altalluq-backups` periodically to a physical USB drive, and clean up leftover untracked files (`.next/`, `node_modules/`, `.docx` docs) in `/home/omar/Projects/Al-Talluq`.
4. New upcoming client project: **Al-Ajuwa Al-Muriha Trad. & Cont. Co. SPC** (C.R. `1052874`) — company profile, website, and ERP (start in a separate repo/session).

## Decisions made (and why)
- **100% local laptop hosting & storage:** Client explicitly requested all hosting and storage (DB, photos, backups) stay on his laptop with zero cloud storage. Node 24 + `node:sqlite` + local encrypted backups satisfies this with `$0/mo` recurring cloud cost (Cloudflare Tunnel is network proxy only).
- **Domain `altalluq-golden.com`:** Client registered `altalluq-golden.com` on Namecheap (`$12.28/yr`).
- **Windows Service hardening (`sc.exe`):** NSSM 2.24 rejected `ObjectName "NT SERVICE\AlTalluqWeb" ""` in PowerShell, so `sc.exe config AlTalluqWeb obj= "NT SERVICE\AlTalluqWeb"` + `sc.exe sidtype AlTalluqWeb unrestricted` was used and verified.

## Known issues / blockers / UNVERIFIED
- **Untracked local files in `/home/omar/Projects/Al-Talluq`:** `.env.local`, `.local-storage/`, `.next/`, `node_modules/`, `content-v2.md`, `site-data-v2/`, `erp.html`, `presentation.mp4`, and generated `.docx` files are untracked because `.gitignore` only ignores `dist/`, `node_modules/`, `data/`, `*.pdf`, `*.zip`, `*.db`, `*.key`. **Never run `git add -A`.**
- **`tests/sabotage.mjs` on dirty local tree:** Copies `root` into `/tmp` and can hit `ENOSPC` if leftover `node_modules/` exists on disk; run on a clean `git archive` export or after removing leftover `node_modules/`.
- **SMTP email alerts:** Currently `off` on client hosting laptop (not yet configured with Gmail App Password).

## How to run / test
- Local tests: `npm test` (105 tests, ~7s)
- Local preview: `ADMIN_EMAIL=omar.riadd@gmail.com npm start` (or `python3 -m http.server 8080 --directory dist`)
- Update live hosting laptop (Admin PowerShell): `cd C:\srv\altalluq; git pull --ff-only origin main; Restart-Service AlTalluqWeb; Invoke-WebRequest -UseBasicParsing http://localhost:8080/health`

## Key files
- `README.md`, `site.config.mjs`: Architecture/ops docs and live origin/indexing config.
- `content/company.mjs`, `content/projects.mjs`: Verified company facts, email, IT credit, and 41 projects.
- `server/{main,app,db,security,views,arabic,photos,mail,jobs,backup}.mjs`: Zero-dependency server, SQLite schema/migrations, 2FA/security, bilingual panel, photo EXIF stripping, SMTP, and encrypted backups.
- `src/{pages,layout,cover,html,text,site.css,site.js,admin.css,admin.js}` & `build.mjs`: Static/dynamic page templates and build script.

## Git
- Branch: `main` (`origin` → `https://github.com/omar-riadd/Al-Talluq.git`; backup branch `legacy-nextjs` at `5c47808`)
- Last code commit: `8b9e8ad` (`feat: remove AI illustration badges and notes from all project images`)
- Working tree: clean tracked files (untracked local docs/legacy artifacts present; do not `git add -A`)
