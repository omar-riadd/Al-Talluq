# Windows Self-Hosting Deployment Runbook (`al-talluq.com`)

Step-by-step guide for configuring the client's **Windows PC** (remotely via AnyDesk) to serve **Al-Ta'lluq Golden Trad. & Cont. Est.** at `https://al-talluq.com` using **Option A** (zero monthly cloud hosting fees):

- **Domain:** `al-talluq.com` (Namecheap) → **Cloudflare Free DNS**
- **HTTPS & Edge Routing:** **Cloudflare Tunnel (`cloudflared`)** running as a Windows Service (no router port-forwarding, works behind Oman ISP CGNAT/dynamic IP)
- **App & Database:** Next.js 16 (`pnpm start` on `127.0.0.1:3000`) + local **PostgreSQL 17+** on the Windows PC
- **Media, Anti-Spam & Email (Free Tiers):** **Cloudflare R2 (EU jurisdiction)**, **Cloudflare Turnstile**, and **Resend**

---

## Phase 1 — Domain & Cloud Accounts (Do on Your Own Machine First)

### 1.1 Delegate `al-talluq.com` from Namecheap to Cloudflare (Free)
1. Purchase `al-talluq.com` on Namecheap (**keep Domain Privacy ON**, keep PremiumDNS and Stellar Web Hosting OFF).
2. Create a free account at `https://dash.cloudflare.com` and click **Add a domain** → enter `al-talluq.com` → choose the **Free** plan.
3. Cloudflare shows 2 nameservers (e.g., `alice.ns.cloudflare.com`, `bob.ns.cloudflare.com`).
4. In Namecheap → **Domain List** → **Manage** `al-talluq.com` → **Nameservers** → select **Custom DNS** → paste the 2 Cloudflare nameservers → save.
5. Wait until Cloudflare marks `al-talluq.com` **Active** (typically 5–30 minutes).
6. **Important Cloudflare CSP & SSL settings:**
   - **SSL/TLS → Overview:** Set mode to **Full (strict)** (or **Full** while Tunnel handles origin TLS).
   - **SSL/TLS → Edge Certificates:** Enable **Always Use HTTPS**.
   - **Speed → Optimization → Content Optimization:** Keep **Rocket Loader = OFF** (prevents Cloudflare from injecting scripts blocked by our strict Content-Security-Policy).
   - **Scrape Shield:** Keep **Email Address Obfuscation = OFF** (prevents Cloudflare from injecting `/cdn-cgi/scripts/...` blocked by our CSP).

### 1.2 Create Cloudflare R2 Buckets (**EU Jurisdiction** — Required!)
> **Critical:** [`src/lib/storage/r2.ts`](../src/lib/storage/r2.ts) targets `https://<R2_ACCOUNT_ID>.eu.r2.cloudflarestorage.com`. You **must** choose **European Union (EU)** jurisdiction when creating the buckets.

1. In Cloudflare Dashboard → **R2 Object Storage** (requires adding a card/PayPal on file to enable; free up to 10 GB/mo storage & $0 egress).
2. Create **3 separate buckets**, each with **Location / Jurisdiction = European Union (EU)**:
   - `altalluq-public-eu` — public website photos, logo, OG image, optional profile PDF
   - `altalluq-private-eu` — private Career PDF CVs (keep **public access disabled**)
   - `altalluq-backups-eu` — private daily encrypted `pg_dump` backups (keep **public access disabled**)
3. On **`altalluq-backups-eu` → Settings → Object Lifecycle Rules → Add rule** *(required for `/privacy` 30-day backup expiry claim)*:
   - Rule name: `expire-daily-backups-30d`
   - Prefix: `daily/`
   - Action: **Delete uploaded objects after `30` days** → Save and verify rule status is **Enabled**.
4. On **`altalluq-public-eu` → Settings → Public Access → Custom Domains**:
   - Connect custom domain: `media.al-talluq.com` (Cloudflare automatically adds the DNS record).
   - Your `R2_PUBLIC_BASE_URL` is `https://media.al-talluq.com`.
5. Create an R2 API Token (**R2 → Manage R2 API Tokens → Create API token**):
   - Permissions: **Object Read & Write** scoped to `altalluq-public-eu` and `altalluq-private-eu` (create a separate write-only token for `altalluq-backups-eu` so the backup credential cannot touch live public/CV buckets).
   - Copy: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.

### 1.3 Create Cloudflare Turnstile Keys (Anti-Spam)
1. Cloudflare Dashboard → **Turnstile → Add widget**.
2. Hostnames: `al-talluq.com` and `www.al-talluq.com`.
3. Widget mode: **Managed**.
4. Copy `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`.

### 1.4 Verify `al-talluq.com` in Resend (Transactional Inquiry Alerts)
1. Create a free account at `https://resend.com` → **Domains → Add Domain** → `al-talluq.com` (choose EU/Ireland region).
2. Add the DNS records Resend shows (`DKIM`, `SPF`, `DMARC`) in Cloudflare DNS for `al-talluq.com` (keep them **DNS only / grey cloud**).
3. Click **Verify DNS Records** in Resend until status is **Verified**.
4. Create an API key (`Sending access` restricted to `al-talluq.com`) and save `RESEND_API_KEY`.
5. Set:
   - `RESEND_FROM_EMAIL="Al-Ta'lluq Website <no-reply@al-talluq.com>"`
   - `INQUIRY_NOTIFY_EMAIL="altalluqgoldentraed@gmail.com"`

### 1.5 Create the Cloudflare Tunnel
1. Cloudflare Dashboard → **Zero Trust → Networks → Tunnels → Create a tunnel** → choose **Cloudflared**.
2. Name it `altalluq-windows-pc` and save the **Windows install token** (`cloudflared service install <TOKEN>`).
3. Under **Public Hostnames**, add:
   - Subdomain: *(blank)*, Domain: `al-talluq.com` → Service: `HTTP` → `127.0.0.1:3000`
   - Subdomain: `www`, Domain: `al-talluq.com` → Service: `HTTP` → `127.0.0.1:3000`
4. Optional: Add a Cloudflare **Redirect Rule** redirecting `https://www.al-talluq.com/*` → `https://al-talluq.com/$1` (HTTP 301) so canonical URLs stay clean.

---

## Phase 2 — Prepare the Client's Windows PC (via AnyDesk)

### 2.1 Prevent Sleep & Unexpected Offline Time
Open **PowerShell (Run as Administrator)**:
```powershell
# Disable sleep, hibernation, and disk spindown while plugged in
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
powercfg /change disk-timeout-ac 0
powercfg /h off
```
Also:
- Connect the PC via **Ethernet** (preferable over Wi-Fi) and a **UPS** if available.
- Set Windows Update **Active Hours** and configure automatic restart behavior so updates don't leave the app stopped (Windows Services below auto-start after reboot).

### 2.2 Install Prerequisites
Install via `winget` in **PowerShell (Administrator)** (or official installers):
```powershell
winget install -e --id OpenJS.NodeJS.LTS      # Ensure Node.js 24 LTS
winget install -e --id Git.Git
winget install -e --id PostgreSQL.PostgreSQL.17
winget install -e --id Cloudflare.cloudflared
winget install -e --id NSSM.NSSM              # Runs Next.js cleanly as a Windows Service
```
Close and reopen PowerShell, then enable the exact pinned `pnpm` version:
```powershell
node -v          # Verify v24.x
corepack enable
corepack prepare pnpm@10.34.6 --activate
pnpm -v          # Verify 10.34.6
```

### 2.3 Create the PostgreSQL Database & Least-Privilege User
Open `psql` (or pgAdmin) as `postgres` and create a dedicated role + database:
```sql
CREATE USER altalluq_app WITH PASSWORD 'REPLACE_WITH_STRONG_DB_PASSWORD';
CREATE DATABASE altalluq_prod OWNER altalluq_app ENCODING 'UTF8';
```
Keep PostgreSQL listening on `127.0.0.1:5432` only (never expose port `5432` to the LAN/internet).

---

## Phase 3 — Deploy the Application on Windows

### 3.1 Clone & Install Dependencies
```powershell
mkdir C:\srv
cd C:\srv
git clone <PRIVATE_GITHUB_REPO_URL> altalluq
cd C:\srv\altalluq
pnpm install --frozen-lockfile
```

### 3.2 Create `.env.production.local` (**Before** `pnpm build`!)
> **Important:** [`next.config.ts`](../next.config.ts) reads `R2_PUBLIC_BASE_URL`, `R2_ACCOUNT_ID`, `SITE_URL`, and `ALLOW_INDEXING` at **build time** to generate CSP headers and `images.remotePatterns`. Always create `.env.production.local` **before** running `pnpm build`, and re-run `pnpm build` if you change any of those variables.

Generate two random secrets in PowerShell:
```powershell
node -e "console.log('BETTER_AUTH_SECRET=' + require('crypto').randomBytes(32).toString('base64'))"
node -e "console.log('IP_HASH_SALT=' + require('crypto').randomBytes(32).toString('hex'))"
```

Create `C:\srv\altalluq\.env.production.local` (never commit this file):
```env
NODE_ENV="production"

# Local PostgreSQL on the Windows PC
DATABASE_URL="postgresql://altalluq_app:REPLACE_WITH_STRONG_DB_PASSWORD@127.0.0.1:5432/altalluq_prod"
DATABASE_URL_DIRECT="postgresql://altalluq_app:REPLACE_WITH_STRONG_DB_PASSWORD@127.0.0.1:5432/altalluq_prod"

# Canonical site origin & indexing
SITE_URL="https://al-talluq.com"
BETTER_AUTH_URL="https://al-talluq.com"
# Set ALLOW_INDEXING="false" during UAT (Step 6.3); remove or set "true" for production launch (Step 7.2)
ALLOW_INDEXING="true"

# Generated secrets
BETTER_AUTH_SECRET="PASTE_32_BYTE_BASE64_SECRET"
IP_HASH_SALT="PASTE_32_BYTE_HEX_SALT"

# Cloudflare Tunnel client IP header (already allow-listed in src/lib/security/rate-limit.ts)
TRUSTED_CLIENT_IP_HEADER="cf-connecting-ip"

# Cloudflare R2 (EU jurisdiction)
R2_ACCOUNT_ID="YOUR_CLOUDFLARE_ACCOUNT_ID"
R2_ACCESS_KEY_ID="YOUR_R2_ACCESS_KEY_ID"
R2_SECRET_ACCESS_KEY="YOUR_R2_SECRET_ACCESS_KEY"
R2_PUBLIC_BUCKET="altalluq-public-eu"
R2_PUBLIC_BASE_URL="https://media.al-talluq.com"
R2_PRIVATE_BUCKET="altalluq-private-eu"

# Resend (verified on al-talluq.com)
RESEND_API_KEY="re_YOUR_LIVE_RESEND_API_KEY"
RESEND_FROM_EMAIL="Al-Ta'lluq Website <no-reply@al-talluq.com>"
INQUIRY_NOTIFY_EMAIL="altalluqgoldentraed@gmail.com"

# Cloudflare Turnstile (production keys for al-talluq.com)
TURNSTILE_SITE_KEY="YOUR_LIVE_TURNSTILE_SITE_KEY"
TURNSTILE_SECRET_KEY="YOUR_LIVE_TURNSTILE_SECRET_KEY"
```

### 3.3 Migrate Database, Load Curated Data & Bootstrap First Admin
Option 1 — **Recommended (keeps all Step 6.2 curated content):** Dump `altalluq_dev` from your dev machine (excluding `media_assets` / `gallery_items` local URLs, or re-uploading media in Step 3.5 below) and restore into `altalluq_prod`.

Option 2 — Fresh schema + seed:
```powershell
# Load env vars from .env.production.local into current PowerShell session, or pass explicitly
pnpm db:migrate
pnpm db:seed
```

Create the initial production `admin` account (never store credentials in git):
```powershell
$env:DATABASE_URL="postgresql://altalluq_app:REPLACE_WITH_STRONG_DB_PASSWORD@127.0.0.1:5432/altalluq_prod"
$env:BETTER_AUTH_SECRET="PASTE_32_BYTE_BASE64_SECRET"
$env:BETTER_AUTH_URL="https://al-talluq.com"
$env:SEED_ADMIN_EMAIL="admin@al-talluq.com"
$env:SEED_ADMIN_PASSWORD="REPLACE_WITH_STRONG_16_CHAR_PASSWORD"
$env:SEED_ADMIN_NAME="Al-Ta'lluq Administrator"
pnpm seed:admin
```

### 3.4 Build & Install Auto-Starting Windows Services
Build the production bundle:
```powershell
cd C:\srv\altalluq
pnpm build
```

Install **Next.js** as an auto-starting Windows Service using **NSSM** (PowerShell Administrator):
```powershell
$pnpmPath = (Get-Command pnpm.cmd).Source
nssm install AlTalluqWeb $pnpmPath "start -H 127.0.0.1 -p 3000"
nssm set AlTalluqWeb AppDirectory C:\srv\altalluq
nssm set AlTalluqWeb AppStdout C:\srv\altalluq\logs\stdout.log
nssm set AlTalluqWeb AppStderr C:\srv\altalluq\logs\stderr.log
nssm set AlTalluqWeb AppRotateFiles 1
nssm set AlTalluqWeb AppRotateBytes 10485760
nssm set AlTalluqWeb Start SERVICE_AUTO_START
mkdir C:\srv\altalluq\logs -Force
nssm start AlTalluqWeb
```

Verify locally on the Windows PC before opening the tunnel:
```powershell
Invoke-WebRequest http://127.0.0.1:3000/api/health
```
Expected: HTTP `200` with `{"status":"ok","database":"connected",...}`.

Install & start the **Cloudflare Tunnel** Windows Service (PowerShell Administrator):
```powershell
cloudflared service install <YOUR_CLOUDFLARE_TUNNEL_TOKEN>
```
Verify `https://al-talluq.com/api/health` returns HTTP `200` from an external device.

### 3.5 Upload Media to Real R2 EU & Enroll Admin 2FA
1. Open `https://al-talluq.com/admin/login`, sign in, and complete mandatory **TOTP 2FA** at `/admin/2fa` (store backup codes securely offline).
2. In `/admin/media`, upload:
   - The **12 curated v2 WebP photos** (re-attaching covers to all 6 services in `/admin/services` and publishing 12 items in `/admin/gallery` so zero `/api/media/local/` URLs remain).
   - Client-approved **logo** (`AL Ta'lluq Golden`, high-res transparent PNG) and **OG image** (`1200×630` PNG), then attach them in `/admin/settings` and clear `logo_media_id` and `og_image_media_id` from `placeholder_fields`.

---

## Phase 4 — Cloudflare Edge Rate Limiting, Authenticated Backups & Retention Operations

### 4.1 Cloudflare WAF Rate Limiting Rules (Free Plan)
In Cloudflare Dashboard → `al-talluq.com` → **Security → WAF → Rate limiting rules**:
- Add a rule protecting `/api/inquiries` and `/api/auth/` (e.g., max `20` requests per `10` seconds per IP → Block/Managed Challenge) as Layer 1 edge defense in front of our PostgreSQL rate limiter.

### 4.2 Daily Authenticated-Encrypted `pg_dump` Backup (`age`) to Private R2 Bucket
Generate an `age` keypair **off the client PC** (`age-keygen -o altalluq-backup-identity.txt`). Store the **private identity key (`AGE-SECRET-KEY-...`) strictly off the client PC** (password manager / encrypted offline media); place **only the public recipient key (`age1...`)** on the client Windows PC.

Schedule a daily Windows Task Scheduler job (e.g. `03:00` Asia/Muscat) running `scripts/windows/backup-db.ps1` (Workstream 2):
1. Runs `pg_dump --format=custom --compress=9` against `altalluq_prod`.
2. Encrypts the dump using **`age`** (ChaCha20-Poly1305 authenticated encryption with tamper detection) to the public recipient key (`age1...`), then deletes the plaintext dump in a `finally` block.
3. Uploads the `.dump.age` archive to `s3://altalluq-backups-eu/daily/` targeting `https://<R2_ACCOUNT_ID>.eu.r2.cloudflarestorage.com`. Confirm the R2 Object Lifecycle Rule `expire-daily-backups-30d` (Phase 1.2) is **Enabled** so backups expire automatically after **30 days**.
4. **Restore drill (Step 7.3):** Run `scripts/windows/restore-drill.ps1`, supplying the off-PC `age` decryption key as input, to decrypt and `pg_restore` into temporary local database `altalluq_restore_test`, verify row counts, then drop `altalluq_restore_test`.

### 4.3 PDPL Retention Schedule & Post-Restore Erasure Re-Application (Matches `/privacy` v1.1)
- **30-day backup expiry:** Enforced automatically by the `altalluq-backups-eu` Object Lifecycle Rule (Phase 1.2).
- **12-month archived Career CV purge (implemented in `/admin/inquiries`):** Admin runs the built-in 12-month archived CV purge button on a monthly cadence (deletes private R2 CV objects first, then clears DB metadata).
- **Quote, Vendor & General inquiry retention (proposed 24 months — pending client approval):** Admin reviews archived inquiries older than the approved retention window on a quarterly/monthly cadence and removes them via 1-click PDPL Erasure in `/admin/inquiries` (unless longer retention is required by Omani commercial/tax law).
- **Re-applying erasures after any restore:** Whenever an admin executes 1-click PDPL Erasure, record the PII-free erased inquiry UUID + UTC timestamp in a separate append-only log stored **outside** the database dump (e.g., an encrypted admin ledger). If a backup from the last 30 days is ever restored, re-run PDPL Erasure for every inquiry UUID erased after the backup timestamp **before** restarting `cloudflared`.

---

## Phase 5 — Final Pre-Launch Verification (Step 7.2 / 7.3)

Run the strictly read-only release gate against `https://al-talluq.com` (from the Windows PC or a machine with read-only DB access + production env vars loaded):
```powershell
$env:PLAYWRIGHT_BASE_URL="https://al-talluq.com"
pnpm test:release-gate
```
Launch only when `pnpm test:release-gate` exits `0` (zero placeholders, zero local media URLs, live R2/Turnstile/Resend keys, indexable `/ar` & `/en`, healthy `/api/health`).
