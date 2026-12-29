# Client & Pre-Launch Decisions (`plan.md` §10 Q1–Q16)

> **Status:** Updated Client Decisions Recorded (2026-12-30) — awaiting only Q13 official logo/OG assets and live Windows PC + Cloudflare/Resend cutover.
> **Reversibility:** Every content, visibility, theme, and placeholder setting below lives in PostgreSQL and is 100% editable through `/admin` with **zero code changes** once final assets arrive.
> **Hard Guardrails:** Zero unconfirmed placeholder warnings removed without explicit confirmation; `pnpm test:release-gate` remains fail-closed until Q13 assets and live Cloudflare/Resend/domain provisioning are complete.

---

## Summary Table (`plan.md` §10 Q1–Q16)

| # | Topic | Current Decision / Interim Baseline | Status | Editable via `/admin`? |
|---|---|---|---|---|
| **Q1** | Chosen live design (`design-1..4`) | Default to `design-1` (Classic Corporate Navy & Gold). | Confirmed (interim default) | Yes (`/admin/settings`) |
| **Q2** | Official company name & logo spelling | Display names: `مؤسسة التألق الذهبية للتجارة والمقاولات` / `Al-Ta'lluq Golden Trading & Contracting Est.`, founding year `2000`. Preferred vector logo spelling: **`AL Talluq Golden`**. | Confirmed | Yes (`/admin/settings`) |
| **Q3** | Official contact email | Keep `altalluqgoldentraed@gmail.com` as-is (confirmed from `client-v2.pdf`). | Confirmed | Yes (`/admin/settings`) |
| **Q4** | Public header link to `/admin` | Keep `/admin` link hidden from public navigation (`show_admin_nav_link = false`). | Confirmed | Yes (`/admin/settings`) |
| **Q5** | Domain & hosting architecture | Domain **`al-talluq.com`** registered via **Namecheap** (`$12.28` Year 1). Self-hosted on client's **Windows PC** in Oman (configured remotely via AnyDesk) running Next.js 16 + local PostgreSQL 17+, exposed over HTTPS via **Cloudflare DNS + Cloudflare Tunnel (`cloudflared`)** (`TRUSTED_CLIENT_IP_HEADER="cf-connecting-ip"`), paired with **Option A** free tiers: **Cloudflare R2 (EU jurisdiction)** (public `media.al-talluq.com` + private + backup buckets), **Cloudflare Turnstile**, and **Resend** (`no-reply@al-talluq.com` → `altalluqgoldentraed@gmail.com`). See [`docs/windows-deployment.md`](docs/windows-deployment.md). | **Confirmed** | N/A (Infra / M6.3 & M7) |
| **Q6** | Public contract values | Keep hidden publicly (`show_project_values = false`, `show_value_publicly = false`). | Confirmed | Yes (`/admin/settings`, `/admin/projects`) |
| **Q7** | Raw scans & sensitive IDs policy | **Never** publish raw contract/certificate scans, Civil IDs, passports, personal emails, MOF Beneficiary IDs, bank accounts, or WPS printouts. Keep 5 text-only classifications on `/credentials` and GM message only (no staff CVs). | Confirmed (Locked Policy) | Yes (`/admin/awards`, `/admin/content`) |
| **Q8** | Oman Royal Tribute section | Enable on `/about` (`show_royal_tribute = true`). | Confirmed | Yes (`/admin/settings`) |
| **Q9** | Remaining editorial cleanup | Approved to fix remaining `client-v2.pdf` typos (`أعمال النظام العام` → `النظافة العامة`, `"Executive Manager` quote typo, swapped p. 36 captions if ever used). | Confirmed | Yes (`/admin/content`, `/admin/org-chart`) |
| **Q10** | Contract figure & tender ref discrepancies | Kept for internal DB accuracy only (contract values remain hidden publicly; verified award-letter/handover figures preserved internally). | Confirmed | Yes (`/admin/projects`) |
| **Q11** | Draft projects & ongoing progress | Publish the **6 v2 p. 33 completed projects** at `100%` (`status = 'completed'`, `publication_status = 'published'`, `is_placeholder = false`, remove `[PLACEHOLDER]` marker) **without inventing dates or locations**. Keep **Seeb (`PRE/24/157`)** and **Sadah (`2024/5`)** as `draft`. | Confirmed (Seeb/Sadah revisitable) | Yes (`/admin/projects`) |
| **Q12** | Services scope | Keep exact **6 v2 services** (4 capabilities each; no 7th Cleaning/FM line). | Confirmed | Yes (`/admin/services`) |
| **Q13** | Official vector logo, OG image & profile PDF | Leave `logo_media_id`, `og_image_media_id`, and `profile_pdf_media_id` unset for now. **Keep `logo_media_id` and `og_image_media_id` placeholder warnings active** until supplied/confirmed. | **Awaiting Client Assets** | Yes (`/admin/media`, `/admin/settings`) |
| **Q14** | Real project & gallery photography | Client approved sourcing photos from `client-v2.pdf`. **12 visually audited, clean, HSE-safe, zero-watermark photos** (excluding watermarked, no-PPE/loader-bucket, and third-party Readymix photos; swapped p. 36 caption fixed) uploaded via `/admin/media` (`sharp` WebP, EXIF stripped), attached as covers on all 6 services, published as 12 `/gallery` items, and `/gallery` re-enabled (`show_gallery_section = true`). | Confirmed (curated v2 photos live; replaceable anytime via `/admin`) | Yes (`/admin/media`, `/admin/gallery`, `/admin/services`, `/admin/settings`) |
| **Q15** | Contact, hours, social links & `/privacy` | Confirmed `client-v2.pdf` contact details usable as-is: Salalah HQ (`Muscat Business Centre – Mezzanine Floor`, `17.022600, 54.093090`, P.O. Box `98`, P.C. `215`), Phone & **WhatsApp `+968 9224 4228`**, Email `altalluqgoldentraed@gmail.com`. **Working Hours:** `السبت – الخميس: 9:00 صباحاً – 5:00 مساءً` / `Saturday – Thursday: 9:00 AM – 5:00 PM`. Social links intentionally empty (`{}`). Removed `whatsapp`, `working_hours_ar`, `working_hours_en`, and `social_links` from `site_settings.placeholder_fields`. Updated `/privacy` (`content_blocks['privacy_policy']`) to reflect Oman company-hosted PostgreSQL + Cloudflare (Tunnel, R2 EU, Turnstile) + Resend and cleared `is_placeholder = false`. | **Confirmed** | Yes (`/admin/settings`, `/admin/content`) |
| **Q16** | Equipment fleet, launch news & Section B | Keep **Fleet** (`show_fleet_section = false`) and **News** (`show_news_section = false`) hidden; remove the 4 placeholder draft `equipment_fleet` rows. Keep Section B as-is (fax hidden, 3 KPIs / client count hidden). | Confirmed | Yes (`/admin/settings`, `/admin/fleet`, `/admin/news`) |

---

## Remaining Gates Before Launch (`pnpm test:release-gate` Green)

These items remain open until final assets and Windows PC / Cloudflare / Resend cutover are completed:
1. **Q13:** Official vector logo (`AL Talluq Golden`), OG image, and optional sanitized Company Profile PDF (`logo_media_id`, `og_image_media_id` remain the only 2 entries in `site_settings.placeholder_fields`).
2. **Q11 (Optional):** Client decision on publishing Seeb & Sadah once progress `%` is confirmed.
3. **Production Deployment & Media Migration (M6.3 / M7):** Configure the client's Windows PC (via AnyDesk), point `al-talluq.com` (Namecheap) to Cloudflare DNS, set up Cloudflare Tunnel + R2 EU + Turnstile + Resend (see [`docs/windows-deployment.md`](docs/windows-deployment.md)), re-upload the 12 curated v2 photos into the real R2 EU public bucket via `/admin/media`, and verify `pnpm test:release-gate` passes 100% green against `https://al-talluq.com`.
