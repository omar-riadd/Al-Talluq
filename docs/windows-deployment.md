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
4. On **`altalluq-private-eu` → Settings → Object Lifecycle Rules → Add rule** *(keeps the off-PC PDPL erasure ledger bounded beyond the 30-day backup window)*:
   - Rule name: `expire-pdpl-erasure-tombstones-45d`
   - Prefix: `pdpl-erasures/`
   - Action: **Delete uploaded objects after `45` days** → Save and verify rule status is **Enabled**. *(Do NOT set a lifecycle rule on `private/` — CVs follow explicit 12-month post-archival retention.)*
5. On **`altalluq-public-eu` → Settings → Public Access → Custom Domains**:
   - Connect custom domain: `media.al-talluq.com` (Cloudflare automatically adds the DNS record).
   - Your `R2_PUBLIC_BASE_URL` is `https://media.al-talluq.com`.
6. Create an R2 API Token (**R2 → Manage R2 API Tokens → Create API token**):
   - Permissions: **Object Read & Write** scoped to `altalluq-public-eu` and `altalluq-private-eu` (create a separate **Object Read & Write** token scoped only to `altalluq-backups-eu` so the backup credential cannot touch live public/CV buckets; R2 has no write-only token, and the script reads the object size back to verify each upload).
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

## Phase 2 — Prepare & Harden the Client's Windows PC (via AnyDesk)

### 2.0 Securing AnyDesk (Before & After Remote Setup)
AnyDesk provides full desktop access to the host PC and **must be locked down before setup and disabled afterward**:

**Before starting remote setup (ask the client to configure in AnyDesk → Settings → Security):**
1. **Interactive access only during setup (recommended):** Have the client accept each session interactively rather than leaving permanent unattended access enabled. If temporary unattended access is needed across reboots during installation, set a **unique 20+ character random password** (never reuse any account password) and store it only in your password manager.
2. **Access Control List (ACL) whitelist:** Enable **Access Control List** and add **only your single AnyDesk ID** so no other AnyDesk ID can even request a connection.
3. **Disable unnecessary permissions:** Disable clipboard file auto-sync when not needed, and disable AnyDesk Discovery (`Settings → Security → Discovery: OFF`).
4. **Never paste secrets over chat or leave them in Notepad:** Transfer `.env.production.local` / `.env.backup.local` securely and verify ACLs immediately via `setup-host.ps1`.

**Immediately after deployment & reboot verification finish (mandatory sign-off step):**
1. Open AnyDesk → **Settings → Security → Unattended Access** → **DISABLE unattended access** and **clear any saved password**.
2. Clear the **Access Control List** (or leave only interactive prompt mode) and disable **Start AnyDesk with Windows** (`services.msc` → set `AnyDesk Service` to **Disabled** and stop it, or uninstall AnyDesk completely if ongoing remote support is not required).
3. Verify `Get-Service AnyDesk* -ErrorAction SilentlyContinue` shows **Stopped / Disabled** (or uninstalled). Future maintenance can be done on-demand with the client's explicit interactive click.

### 2.1 Prevent Sleep & Install Prerequisites
Open **PowerShell (Run as Administrator)** and install the required tools via `winget`:
```powershell
winget install --exact --id OpenJS.NodeJS.24          # Exactly Node.js 24 (the "LTS" package is now Node 26)
winget install --exact --id Git.Git
winget install --exact --id PostgreSQL.PostgreSQL.17  # Add C:\Program Files\PostgreSQL\17\bin to System PATH
winget install --exact --id Cloudflare.cloudflared
winget install --exact --id NSSM.NSSM                 # Runs Next.js cleanly as a Windows Service
winget install --exact --id FiloSottile.age           # Authenticated ChaCha20-Poly1305 backup encryption
winget install --exact --id Amazon.AWSCLI             # Uploads encrypted backups to Cloudflare R2 EU
```
Close and reopen PowerShell (so `PATH` updates take effect), then enable the exact pinned `pnpm` version:
```powershell
node -v          # Verify v24.x
corepack enable
corepack prepare pnpm@10.34.6 --activate
pnpm -v          # Verify 10.34.6
```
Also:
- Connect the PC via **Ethernet** (preferable over Wi-Fi) and a **UPS** if available.
- Set Windows Update **Active Hours** so updates do not interrupt business hours. Power policy (`powercfg`) is configured automatically by `scripts/windows/setup-host.ps1` in Phase 3.4.

### 2.2 Create the PostgreSQL Database & Enforce Localhost-Only Binding
Open `psql` (or pgAdmin) as `postgres` and create a dedicated non-superuser role + database:
```sql
CREATE USER altalluq_app WITH PASSWORD 'REPLACE_WITH_STRONG_DB_PASSWORD';
CREATE DATABASE altalluq_prod OWNER altalluq_app ENCODING 'UTF8';
```
Confirm PostgreSQL is **strictly localhost-only**:
1. In `C:\Program Files\PostgreSQL\17\data\postgresql.conf`, keep `listen_addresses = 'localhost'` (never `'*'` or `'0.0.0.0'`).
2. Confirm Windows Defender Firewall has **no inbound allow rules** for TCP port `5432` or TCP port `3000`.
3. `scripts/windows/setup-host.ps1` automatically audits both `postgresql.conf` and live TCP sockets (`Get-NetTCPConnection -LocalPort 5432`) and fails closed if any non-loopback listener exists.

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

Create `C:\srv\altalluq\.env.production.local` (never commit this file; `setup-host.ps1` locks its NTFS ACL to `SYSTEM`, `Administrators`, and `NT SERVICE\AlTalluqWeb` read-only):
```env
NODE_ENV="production"

# Local PostgreSQL on the Windows PC (localhost only)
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

# Cloudflare Tunnel client IP header (strictly enforced in src/lib/security/rate-limit.ts)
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

### 3.3 Migrate Database, Load Allow-Listed Curated Content & Bootstrap First Admin
First, run Drizzle migrations into the empty `altalluq_prod` database:
```powershell
$env:DATABASE_URL="postgresql://altalluq_app:REPLACE_WITH_STRONG_DB_PASSWORD@127.0.0.1:5432/altalluq_prod"
$env:DATABASE_URL_DIRECT=$env:DATABASE_URL
pnpm db:migrate
```

**Option 1 — Recommended (loads all Step 6.2 curated CMS text/relations cleanly):**
On your dev machine, generate an **explicitly allow-listed** CMS SQL export using [`scripts/export-curated-content.sh`](../scripts/export-curated-content.sh) (exports ONLY the 13 public CMS tables in FK topological order; NEVER exports `user`, `session`, `account`, `verification`, `two_factor`, `inquiries`, CVs, `rate_limit(s)`, `audit_logs`, or `/api/media/local/*` URLs; fails closed if any CMS table references `user` or if the target DB is non-empty):
```bash
./scripts/export-curated-content.sh ./altalluq-cms-export.sql "postgresql://omar@/altalluq_dev?host=/var/run/postgresql"
```
Transfer `altalluq-cms-export.sql` to the Windows PC and import it as `altalluq_app` (non-superuser):
```powershell
psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f C:\temp\altalluq-cms-export.sql
Remove-Item C:\temp\altalluq-cms-export.sql -Force
```

**Option 2 — Fresh baseline seed (test installs only):** the seed is behind the curated content (32 published projects instead of 38), so do not launch with it.
```powershell
pnpm db:seed
```

Create the initial production `admin` account (never store credentials in git):
```powershell
$env:BETTER_AUTH_SECRET="PASTE_32_BYTE_BASE64_SECRET"
$env:BETTER_AUTH_URL="https://al-talluq.com"
$env:SEED_ADMIN_EMAIL="admin@al-talluq.com"
$env:SEED_ADMIN_PASSWORD="REPLACE_WITH_STRONG_16_CHAR_PASSWORD"
$env:SEED_ADMIN_NAME="Al-Ta'lluq Administrator"
pnpm seed:admin
```

### 3.4 Build, Harden Host & Install Auto-Starting Windows Services
Build the production bundle:
```powershell
cd C:\srv\altalluq
pnpm build
```

Run [`scripts/windows/setup-host.ps1`](../scripts/windows/setup-host.ps1) in **PowerShell (Administrator)**. This script automatically:
- Disables sleep, hibernation, and AC disk spindown (`powercfg`)
- Audits PostgreSQL for **localhost-only binding** (`127.0.0.1`/`::1`) and `Automatic` startup
- Installs `AlTalluqWeb` via NSSM running `node.exe` directly under the **low-privilege Windows Virtual Service Account `NT SERVICE\AlTalluqWeb`** (NOT `LocalSystem`, NOT `Administrator`), with `DependOnService` on PostgreSQL, `SERVICE_AUTO_START`, and crash auto-restart
- Locks NTFS ACLs (`icacls`): removes the inherited "Authenticated Users: Modify" right that every folder under `C:\` starts with, then read/execute only on app code, modify only on `logs/`, `tmp/`, `.next/cache/`, `.next/server/app/` (Next.js rewrites published pages there), and restricts `.env.production.local` strictly to `SYSTEM`, `Administrators`, and `NT SERVICE\AlTalluqWeb` (read-only)
- Probes `http://127.0.0.1:3000/api/health` and confirms port `3000` binds strictly to `127.0.0.1`

```powershell
powershell -ExecutionPolicy Bypass -File C:\srv\altalluq\scripts\windows\setup-host.ps1
```

Next, install & start the **Cloudflare Tunnel** Windows Service (PowerShell Administrator):
```powershell
cloudflared service install <YOUR_CLOUDFLARE_TUNNEL_TOKEN>
```

**Mandatory Reboot Auto-Start Verification (All 3 Services):**
1. Reboot the Windows PC (`Restart-Computer`).
2. After Windows boots back up (without manually starting anything), open PowerShell (Administrator) and run the audit mode:
   ```powershell
   powershell -ExecutionPolicy Bypass -File C:\srv\altalluq\scripts\windows\setup-host.ps1 -VerifyOnly -RequireCloudflared -RequireBackupTools
   ```
3. Confirm ALL THREE services (`AlTalluqWeb`, `postgresql-x64-17`, and `cloudflared`) report `StartMode = Auto` and `State = Running`, `AlTalluqWeb` runs as `NT SERVICE\AlTalluqWeb`, and `https://al-talluq.com/api/health` returns HTTP `200` from an external device.

### 3.5 Upload Media to Real R2 EU & Enroll Admin 2FA
1. Open `https://al-talluq.com/admin/login`, sign in, and complete mandatory **TOTP 2FA** at `/admin/2fa` (store backup codes securely offline).
2. In `/admin/media`, upload:
   - The **12 curated v2 WebP photos** (re-attaching covers to all 6 services in `/admin/services` and publishing 12 items in `/admin/gallery` so zero `/api/media/local/` URLs remain).
   - Client-approved **logo** (`AL Ta'lluq Golden`, high-res transparent PNG) and **OG image** (`1200×630` PNG), then attach them in `/admin/settings` and clear `logo_media_id` and `og_image_media_id` from `placeholder_fields`.

### 3.6 Installing Later Updates
Run in **PowerShell (Administrator)**. The site is offline for a few minutes while it builds:
```powershell
cd C:\srv\altalluq
powershell -ExecutionPolicy Bypass -File .\scripts\windows\backup-db.ps1   # stop here if this fails
nssm stop AlTalluqWeb
git pull --ff-only
pnpm install --frozen-lockfile
pnpm db:migrate    # needs DATABASE_URL / DATABASE_URL_DIRECT set as in 3.3
pnpm build
powershell -ExecutionPolicy Bypass -File .\scripts\windows\setup-host.ps1   # restarts the service
```
Always finish with `setup-host.ps1`: `pnpm build` recreates `.next`, and the script gives the service back its write access there.

---

## Phase 4 — Cloudflare Edge Rate Limiting, Authenticated Backups & Retention Operations

### 4.1 Cloudflare WAF Rate Limiting Rules (Free Plan)
In Cloudflare Dashboard → `al-talluq.com` → **Security → WAF → Rate limiting rules**:
- Add a rule protecting `/api/inquiries` and `/api/auth/` (e.g., max `20` requests per `10` seconds per IP → Block/Managed Challenge) as Layer 1 edge defense in front of our PostgreSQL rate limiter.

### 4.2 Daily Authenticated-Encrypted `pg_dump` Backup (`age`) to Private R2 Bucket
1. **Generate the `age` keypair strictly OFF the client PC** (on your admin workstation or offline device):
   ```bash
   age-keygen -o altalluq-backup-identity.txt
   ```
   - Store the **private identity key (`AGE-SECRET-KEY-1...`) strictly OFF the client PC** (password manager + encrypted offline backup).
   - Copy **ONLY the public recipient key (`age1...`)** to the client PC.

2. **Create a Healthchecks.io dead-man's-switch check (Free tier — alerts on both failed AND missed backups):**
   - Create a free account at `https://healthchecks.io` and click **Add Check**.
   - Name: `altalluq-daily-backup`
   - Schedule: **Period = `1 day`**, **Grace Time = `2 hours`** (or Cron `0 3 * * *` in `Asia/Muscat` timezone with a `2 hour` grace period to match the `03:00` Windows Task Scheduler job).
   - Under **Integrations**, enable **Email** alerts to your ops/admin address.
   - Copy the unique ping URL (`https://hc-ping.com/<YOUR-CHECK-UUID>`). **Never commit this URL to git** — store it only in `C:\srv\altalluq\.env.backup.local` below.

3. **Create `C:\srv\altalluq\.env.backup.local`** (separate from `.env.production.local` so the web app account `NT SERVICE\AlTalluqWeb` cannot access backup credentials; re-run `setup-host.ps1` or `icacls` to lock it strictly to `SYSTEM` and `Administrators`):
   ```env
   BACKUP_DATABASE_URL="postgresql://altalluq_app:REPLACE_WITH_STRONG_DB_PASSWORD@127.0.0.1:5432/altalluq_prod"
   BACKUP_AGE_PUBLIC_KEY="age1REPLACE_WITH_PUBLIC_RECIPIENT_KEY_ONLY"
   BACKUP_R2_ACCOUNT_ID="YOUR_CLOUDFLARE_ACCOUNT_ID"
   BACKUP_R2_ACCESS_KEY_ID="YOUR_BACKUPS_ONLY_R2_ACCESS_KEY_ID"
   BACKUP_R2_SECRET_ACCESS_KEY="YOUR_BACKUPS_ONLY_R2_SECRET_ACCESS_KEY"
   BACKUP_R2_BUCKET="altalluq-backups-eu"
   BACKUP_R2_PREFIX="daily"
   # Optional Healthchecks.io dead-man's-switch ping URL (never commit to git)
   BACKUP_HEALTHCHECK_URL="https://hc-ping.com/REPLACE_WITH_YOUR_CHECK_UUID"
   ```
   > [`scripts/windows/backup-db.ps1`](../scripts/windows/backup-db.ps1) fails closed if `BACKUP_AGE_PUBLIC_KEY` ever contains `AGE-SECRET-KEY-`. When `BACKUP_HEALTHCHECK_URL` is configured, it sends a `POST` ping to `<url>` after R2 upload verification succeeds or `<url>/fail` if any backup step throws; if the ping itself fails (e.g., transient network issue), the script logs a warning and **never** fails the backup.

4. **Test one manual backup and register the daily Windows Task Scheduler job (`03:00` local time under `SYSTEM`):**
   ```powershell
   powershell -ExecutionPolicy Bypass -File C:\srv\altalluq\scripts\windows\backup-db.ps1

   $action  = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File C:\srv\altalluq\scripts\windows\backup-db.ps1"
   $trigger = New-ScheduledTaskTrigger -Daily -At 03:00
   $principal = New-ScheduledTaskPrincipal -UserId "NT AUTHORITY\SYSTEM" -LogonType ServiceAccount -RunLevel Highest
   $settings  = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1)
   Register-ScheduledTask -TaskName "AlTalluqDailyBackup" -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force
   ```
   Confirm:
   - The `altalluq-backups-eu` Object Lifecycle Rule `expire-daily-backups-30d` (Phase 1.2) is **Enabled** on prefix `daily/` so encrypted archives expire automatically after **30 days**.
   - The manual run turns your `altalluq-daily-backup` check **Up (green)** in Healthchecks.io (and you can optionally verify failure alerting by triggering a test failure against a dummy non-production env file before enabling the daily schedule).

5. **Non-Destructive Restore Drill & Tamper Detection Check (Step 7.3):**
   Run [`scripts/windows/restore-drill.ps1`](../scripts/windows/restore-drill.ps1), supplying your off-PC `age` identity key ONLY for the duration of the drill (either `-IdentityFile` from removable media, or omit `-IdentityFile` to paste interactively into a masked prompt that is zero-overwritten and deleted in `finally`):
   ```powershell
   powershell -ExecutionPolicy Bypass -File C:\srv\altalluq\scripts\windows\restore-drill.ps1 `
     -AdminDatabaseUrl "postgresql://postgres:POSTGRES_SUPERUSER_PASS@127.0.0.1:5432/postgres"
   ```
   The drill script:
   - Downloads the newest `daily/altalluq-*.dump.age` from R2 EU
   - Runs a **1-byte tamper self-test** asserting `age --decrypt` fails closed on modified ciphertext
   - Decrypts and runs `pg_restore --exit-on-error` into temporary DB `altalluq_restore_test` (refuses to touch `altalluq_prod`)
   - Optionally re-applies off-PC PDPL erasure tombstones (`-ErasureLedgerBucket altalluq-private-eu`)
   - Verifies table row counts and drops `altalluq_restore_test` + temp files in `finally`

6. **Real Production Disaster Recovery (`scripts/windows/restore-prod.ps1`):**
   If `altalluq_prod` is corrupted or rebuilt on a replacement Windows PC, run [`scripts/windows/restore-prod.ps1`](../scripts/windows/restore-prod.ps1) in **PowerShell (Administrator)** with your off-PC `age` decryption key:
   ```powershell
   powershell -ExecutionPolicy Bypass -File C:\srv\altalluq\scripts\windows\restore-prod.ps1 `
     -ConfirmProductionRestore `
     -AdminDatabaseUrl "postgresql://postgres:POSTGRES_SUPERUSER_PASS@127.0.0.1:5432/postgres" `
     -IdentityFile E:\keys\altalluq-backup-identity.txt
   ```
   *(Omit `-IdentityFile` to paste the off-PC `AGE-SECRET-KEY-1...` interactively into a masked prompt that is zero-overwritten in `finally`; pass `-BackupKey "daily/altalluq-....dump.age"` to pick a specific archive.)*

   Recovery sequence enforced automatically by `restore-prod.ps1`:
   1. Requires `-ConfirmProductionRestore` plus typing `RESTORE altalluq_prod`.
   2. **Stops `cloudflared` and `AlTalluqWeb` FIRST** so the site stays strictly offline while restoring.
   3. Downloads and decrypts the `.dump.age` archive with `age` (rejects tampered archives before touching PostgreSQL).
   4. Restores into isolated staging DB `altalluq_restore_stage` via `pg_restore --exit-on-error` and reassigns object ownership to `altalluq_app`.
   5. **Mandatorily syncs `altalluq-private-eu/pdpl-erasures/*.json` and re-applies all `cv_purge` and `inquiry_erasure` tombstones** against `altalluq_restore_stage` (aborts if R2 sync fails — never resurrects erased data).
   6. Atomically renames existing `altalluq_prod` → `altalluq_prod_pre_restore_<UTC>` (rollback safety copy) and `altalluq_restore_stage` → `altalluq_prod`.
   7. Starts `AlTalluqWeb` ONLY and verifies `http://127.0.0.1:3000/api/health` returns HTTP `200` with `"database":"connected"`.
   8. Starts `cloudflared` to bring `https://al-talluq.com` back online.
   9. **Post-restore cleanup:** Once you verify the live site works, drop `altalluq_prod_pre_restore_<UTC>` so any erased records do not linger in the pre-restore snapshot.

### 4.3 PDPL Retention Schedule & Automatic Off-PC Erasure Ledger (Matches `/privacy` v1.1)
- **30-day backup expiry:** Enforced automatically by the `altalluq-backups-eu` Object Lifecycle Rule (`daily/` prefix, Phase 1.2).
- **45-day erasure tombstone expiry:** Enforced automatically by the `altalluq-private-eu` Object Lifecycle Rule (`pdpl-erasures/` prefix, Phase 1.2) — outlives all 30-day backups by 15 days while keeping the ledger bounded.
- **Automatic Off-PC PDPL Erasure Ledger (implemented in [`src/lib/storage/r2.ts`](../src/lib/storage/r2.ts) & [`src/lib/admin/inquiries-service.ts`](../src/lib/admin/inquiries-service.ts)):**
  - Both 1-click PDPL Erasure (`eraseAdminInquiryPdpl`) and the 12-month bulk CV retention purge (`purgeExpiredArchivedCvs`) follow a strict fail-closed 3-step order:
    1. **Write PII-free JSON tombstone to R2 EU FIRST** (`altalluq-private-eu`, key `pdpl-erasures/inquiry-<inquiryId>.json` or `pdpl-erasures/cv-<attachmentMediaId>.json`, containing ONLY `{ "kind", "inquiryId", "attachmentMediaId", "erasedAt" }`) — if R2 write fails, abort before touching the CV or DB.
    2. **Delete private CV object from R2 EU SECOND** — if deletion fails, leave DB untouched for safe idempotent retry.
    3. **Commit PostgreSQL deletion & audit log redaction THIRD**.
  - On any production restore, `restore-prod.ps1` automatically replays all `cv_purge` and `inquiry_erasure` tombstones before starting `cloudflared`.
- **Old unarchived inquiries visibility (implemented in `/admin` & `/admin/inquiries`):** Inquiries left unarchived for >12 months (`status != 'archived' AND created_at <= NOW() - 12 months`) are highlighted with an amber alert banner on `/admin` Dashboard, a dedicated `Old Unarchived >12m` filter in `/admin/inquiries`, and an inline row badge so records cannot silently stay unarchived forever.
- **Quote, Vendor & General inquiry retention (proposed 24 months archived + hard cap from `created_at` — pending client approval):** Admin reviews archived inquiries older than the approved retention window and removes them via 1-click PDPL Erasure in `/admin/inquiries` (unless longer retention is required by Omani commercial/tax law).

---

## Phase 5 — Final Pre-Launch Verification (Step 7.2 / 7.3) & AnyDesk Teardown

1. Ensure `CI` is **unset** on the production host (both `setup-host.ps1` and `pnpm test:release-gate` fail closed if `CI` is set, because `CI=true` disables fail-closed rate limiting, R2 enforcement, and Turnstile checks).
2. Run the strictly read-only release gate against `https://al-talluq.com` (from the Windows PC or a machine with read-only DB access + production env vars loaded):
   ```powershell
   $env:PLAYWRIGHT_BASE_URL="https://al-talluq.com"
   pnpm test:release-gate
   ```
   Launch only when `pnpm test:release-gate` exits `0` (zero placeholders, zero local media URLs, `CI` unset, live R2/Turnstile/Resend keys, indexable `/ar` & `/en`, healthy `/api/health`).
3. Complete the **AnyDesk post-setup lockout** in **Phase 2.0** (disable unattended access, clear saved password/ACL, disable/stop `AnyDesk Service` or uninstall AnyDesk).
