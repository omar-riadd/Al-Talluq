# Pre-Build Architecture & Content Review (Full 114-Page Audit)

> **Reviewed files:** `content.md`, `plan.md`, `tech-stack.md`, `design-1.html`–`design-4.html`, and **ALL 114/114 source page images** (`site-data/pages/page-001.jpg`–`page-114.jpg`).
> **Verification coverage:** 31 targeted pages verified in pass 1 + all remaining 83 pages verified in pass 2 across 6 parallel batch audits (with manual re-verification of High-severity findings on pp. 25, 52, 57, 62, 76). *(Transparency note: to resolve the ~2 px apostrophe inside the miniature footer logo on pp. 11–77, one verification pass inspected the 600-DPI vector render/bbox of that logo and confirmed every brochure logo reads `AL Ta'lluq Golden`.)*

---

## 1. Issues Found (By Severity)

### Critical

1. **Raw Personal Civil ID & Internal MOF Beneficiary ID Stored Verbatim (`content.md` pp. 79–80, 103)**
   - **Seen in:** `content.md` printed the authorized signatory's full 7-digit Omani Civil ID verbatim on p. 103 and the Ministry of Finance Beneficiary ID verbatim on pp. 79–80.
   - **Risk:** Increases accidental leak surface into seeds, prompts, or logs even though `content.md` is gitignored.
   - **Resolution:** Redacted both identifiers from `content.md` and added MOF Beneficiary ID + designer credit (`p. 78`) to `plan.md` §7 privacy exclusions.

2. **Private Career CVs Sharing Public URL Column (`plan.md` §4 `media_assets` & §7)**
   - **Seen in:** `plan.md` §4 defined `media_assets.url TEXT NOT NULL` for all assets regardless of `is_public`, risking public/guessable URLs for uploaded career CVs.
   - **Resolution:** Added strict bucket isolation (`bucket_visibility IN ('public','private')` + `CHECK` constraint enforcing `public_url IS NULL` for private assets), stored in a separate non-public EU R2 bucket and streamed only via an authenticated `/api/admin/attachments/[id]` Route Handler with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.

3. **Major Stack Contradictions Between `plan.md` and `tech-stack.md` (`plan.md` §3, §4, §6, §7, §8)**
   - **Seen in:** `plan.md` specified Auth.js v5 / custom Argon2id + hand-rolled `admin_users` table (no 2FA), Docker/VPS Option A, Nodemailer/MinIO, and omitted `pnpm`, Next.js 16 (`>=16.5.2`), React 19, `shadcn/ui`, React Hook Form, Better Auth + 2FA, Neon, Vercel Pro, ESLint/Prettier, and GitHub Actions.
   - **Resolution:** Reconciled `plan.md` completely with `tech-stack.md`, including Better Auth + TOTP 2FA + DB `rate_limit` tables, Neon pooled/direct URLs, Vercel Pro deployment, and the required client cost-confirmation gate.

---

### High

4. **Misread Official Reference Numbers & Ambiguous Handwriting (`content.md` pp. 52, 57, 62)**
   - **Seen in:**
     - **Page 52 (`page-052.jpg`):** `content.md` wrote `إشارتنا : م ظ /١٨/ أ ج / ص ص / ٢٢٠` and Hijri day `٠٦`. Actual scan cleanly reads **`إشارتنا : م ظ /١٨/ج/ ص ص / ٢٢`** (no `أ`; the trailing `٠` was misread from red printed letterhead dots) and Hijri day **`٦`**.
     - **Page 57 (`page-057.jpg`):** `content.md` wrote `إشارتنا : م ظ /١٨/ج/ ١٢٤٢ / ٢٣٩`. Actual scan cleanly reads **`٣٢٩`** (`329`), not `٢٣٩` (`239`) — digits 3 and 2 were swapped.
     - **Page 62 (`page-062.jpg`):** `content.md` wrote `١٣٤٢ / ٨٩`; handwritten 4-digit code is ambiguous (`١٢٤٣` / `١٢٤٢` / `١٣٤٢`) and aligns with Dhofar Municipality's `١٢٤٣` series seen on pp. 56 & 95–96.
   - **Resolution:** Corrected p. 52 to `م ظ /١٨/ج/ ص ص / ٢٢` (Hijri `٦`), p. 57 to `م ظ /١٨/ج/ ١٢٤٢ / ٣٢٩`, and updated p. 62 with explicit `[CHECK]` ambiguity note.

5. **Invented "Source Typos" in `content.md` (`page-011.jpg`–`page-077.jpg` Footer Logo & `page-111.jpg`)**
   - **Seen in:**
     - **Page 111 (`page-111.jpg`):** `content.md` transcribed `لديه` as `لدية` and flagged it as a source typo, and flagged underlined `الثاني` headings as missing dots. Full Batch 12 check (pp. 111–114) confirmed `page-111.jpg` reads **`لديه`** cleanly, while pp. 112–114 matched verbatim.
     - **Pages 11–77 brochure logos:** `content.md` misread the miniature footer logo as `AL Talluq Golden` (and wrote a false `[CHECK]` note on pp. 11 & 32 claiming the logo omitted the apostrophe) and also misread the large white logos on pp. 74, 76, 78. In reality, **all brochure vector logos consistently read `AL Ta'lluq Golden`** (with apostrophe, uppercase `AL`, no hyphen).
   - **Resolution:** Fixed p. 111 (`لديه`), replaced all misread `AL Talluq Golden` brochure logo lines across `content.md` with `AL Ta'lluq Golden`, corrected the `[CHECK]` notes on pp. 11 & 32, and updated `plan.md` §10 Q2.

6. **Additional Unflagged HSE Safety Violations in Field Photos (`content.md` pp. 21, 23, 24, 25; `plan.md` §7 & §10)**
   - **Seen in:** Beyond p. 19 (welding in raised loader bucket without hard hats or visible welding eye protection; bare gas-cylinder handling), full verification uncovered further HSE problems:
     - **Page 25 (`page-025.jpg`, High):** Bottom photo clearly shows a worker wearing **open rubber flip-flops/sandals** with no safety boots, hard hat, vest, or gloves on an active construction site (top worker also wears a baseball cap and only one left-hand glove).
     - **Page 23 (`page-023.jpg`, Medium):** Two unflagged people walking without PPE near an active tracked excavator/hydraulic breaker; interior tiling crew without PPE.
     - **Page 24 (`page-024.jpg`, Low–Medium):** Worker in traditional grey attire inside an active room with no PPE; left worker's red headwear ambiguous between hard hat and cap.
     - **Page 21 (`page-021.jpg`, Low):** Bottom paver photo shows bare hands in wet mortar and open rubber clogs (confirming DIY/stock origin); worker beside truck outrigger lacks visible hard hat/hi-vis vest.
   - **Resolution:** Added explicit HSE `[CHECK]` flags on pp. 19, 21, 23, 24, 25 in `content.md` and excluded all unsafe/stock PDF photos in `plan.md` §7 & §10 Q14.

7. **Admin Panel Treated as Optional Proposal & Missing Core CMS Entities (`plan.md` §4 & §6)**
   - **Seen in:** `plan.md` §6 framed `/admin` as an open justification, lacked an `admin` vs `editor` RBAC matrix, omitted `awards` and `gallery_items` required by `tech-stack.md`, and lacked `draft`/`published`/`private` separation.
   - **Resolution:** Locked `/admin` as a confirmed requirement in `plan.md` §2, §4, §6; added `awards` and `gallery_items`; upgraded to `publication_status ('draft'|'published'|'private')`; defined `admin` vs `editor` permissions and server-side RBAC + DTO projection.

8. **Vercel Serverless Architecture Gaps: 4.5 MB Upload Cap & Stateless Rate Limiting (`plan.md` §4 & §7)**
   - **Seen in:** `plan.md` §7 specified `<= 5 MB` server-proxied uploads (exceeding Vercel's 4.5 MB request body limit) and generic rate limiting (in-memory breaks on serverless).
   - **Resolution:** Capped server-proxied uploads at **4 MB**, added authenticated `admin`-only R2 presigned PUT URLs for larger assets (e.g., 5–20 MB Company Profile PDF), and implemented the two-layer rate-limiting architecture below.

9. **Milestones Blocked on Client Sign-Off Before Building (`plan.md` §8 & §10)**
   - **Seen in:** Old `M0` blocked all development until client assets/answers arrived.
   - **Resolution:** Reordered milestones into **M1–M7** so M1–M5 build immediately using editable `is_placeholder` / `draft` records tracked in `/admin`, moving client content intake to **M6** (zero code changes) and cost sign-off/launch to **M7**.

---

### Medium

10. **Database Schema Integrity & Completeness Gaps (`plan.md` §4)**
    - **Seen in:** Missing indexes (including partial unique cover-photo index), missing `ON DELETE SET NULL` on optional `media_id` FKs, missing `site_settings` fields (`kpi_overrides`, `numeral_style`, `working_hours`, `google_maps_url`, `social_links`, `logo_media_id`, `og_image_media_id`, `show_gallery_section`), missing `inquiries` fields (`locale`, `subject_or_category`, `extra_fields`, `consent_accepted_at`, `consent_version`), and inconsistent timestamps.
    - **Resolution:** Added all missing columns, FK behaviors, timestamps, Better Auth `rate_limit` table, and 11 indexes in `plan.md` §4.

11. **Unflagged Value Rounding/Truncation & 6 Table-Only Projects on Page 75 (`content.md` p. 75, `plan.md` §1 & §10)**
    - **Seen in:** Row 1 (`74,000` vs exact `74,063 OMR` on p. 51), Row 11 (`77,326` vs `77,326.150 OMR` on pp. 40–41), Row 14 (`34,832` vs `34,832.480 OMR` on pp. 42–44 & 70); plus 6 rows (Rows 3, 4, 6, 7, 8, 20 — including 350,000 OMR Western Roads Interlock) have no backing scan in pp. 38–114.
    - **Resolution:** Added `[CHECK]` flags to `content.md` p. 75 and `plan.md` §10, updated `plan.md` §1 to **38 cataloged contracts (32 scan-backed + 6 table-only `[CHECK]`) across 5 Omani governorates** (not "5+"), and set table-only rows to seed as `draft`.

12. **Other Verified Transcription & Visual Gaps Across Pages 4, 27, 31, 33, 37, 55, 56, 65, 79, 80 (`content.md`)**
    - **Page 56 vs Page 95:** Same scan; fixed p. 56 ref from `١٢٤٢` → **`١٢٤٣`** (matching p. 95).
    - **Page 65:** Fixed verbatim heading to `(٧٧/٢٠١٩)` with `[CHECK]` vs contract `2019/76` on p. 63.
    - **Pages 79 & 80:** Circular company stamp actually reads **`AL-TAALLUQ GOLDEN TRAD. & CONT.EST`** (`S.Of Oman`, hyphenated without apostrophe — matching p. 89), not `AL TA'LLUQ`.
    - **Pages 27 & 31:** Bottom park/gazebo photo on p. 27 is duplicated pixel-for-pixel as bottom photo (3) on p. 31; added cross-references and fixed p. 31 kashida header.
    - **Page 33:** Flagged both uncaptioned heavy-construction photos as commercial stock (top image retains a lime-green bottom-edge crop artifact).
    - **Page 37:** Updated collage audit (~7–8 layers incl. Diwan of Royal Court red sheet & bottom-right MOE letter; `P.O.Box: 300` obscured in English vignette + `E-mail: ...@moe.om`; cross-referenced `DGR/005/20` → p. 45; noted MOE Sohar P.O. Box 300 differs from p. 48 P.O. Box 200).
    - **Page 55:** Added wet-signature legal-contract caution matching p. 54.
    - **Page 4:** Added omitted clipped background display text (`Al-Ta›llu[q]` / `Cont. Est`).

13. **Arabic RTL / English LTR & Security Hardening Gaps (`plan.md` §5 & §7)**
    - **Seen in:** Missing `next-intl` exclusion of `/admin` & `/api`, missing `<bdi dir="ltr">` bidi isolation, missing explicit Gregorian/`Asia/Muscat` formatting, missing Arabic search normalization, missing CSV formula-injection escaping, missing SVG restriction + EXIF stripping, and missing Oman PDPL `/privacy` page & erasure workflow.
    - **Resolution:** Added all of these to `plan.md` §2, §5, §6, §7.

---

### Low

14. **Minor Verbatim & Parity Polish (`content.md` pp. 16, 41, 46, 50, 57, 80, 89, 98, 110)**
    - Fixed p. 16 contrast description, p. 41 verbatim Arabic footer `ص.ب: ٥` (`[CHECK]` vs English `P.O. Box: 50`), p. 46 blue-ink year correction (`٢٠١٩` over `٢٠٢٠`), p. 50 Arabic signatory title (`مدير دائرة المشاريع والصيانة`), p. 57 printed letterhead `Dhofar Muncipality [CHECK: typo]`, p. 80 delay-penalty parity (`10 OMR/day up to 10%`), p. 89 `CONT.EST` spacing, p. 98 Clause 11 penalty parity, and p. 110 Clause 21 5-day warning nuance.
    - Confirmed all duplicate-page claims (**p. 61 = p. 39**, **p. 68 = p. 66**, **p. 95 = p. 56**) and all other source typos (`2018/2/29` on p. 98, `٥٥%` on p. 101, `GOLDAN`/`AUCATION` on p. 58, `2021/03/03` on p. 48, `السجل العقاري` on p. 52, etc.) are **genuinely present on the scans**.

---

## 2. Tech Stack Brainstorming & Decisions Applied to `plan.md`

Both open architectural questions from the first review were brainstormed against verified Better Auth, Neon, Vercel, and Oman PDPL (Royal Decree 6/2022 + Executive Regulations Ministerial Decision 34/2024) constraints, and the winning options were applied directly to `plan.md` (**zero changes required to `tech-stack.md`**):

### Decision 1: Serverless Rate-Limiting Architecture
- **Options evaluated:**
  1. *In-memory Node.js Map:* ❌ Broken on Vercel Serverless (stateless isolates).
  2. *Upstash Redis (`@upstash/ratelimit`):* Fast (~10 ms), but introduces an extra vendor, credentials, and sub-processor for low-volume corporate traffic.
  3. *Edge Firewall only (Vercel/Cloudflare WAF):* Blocks floods cheaply, but cannot express app-level bilingual errors or auth-specific rules cleanly and is untestable in local Vitest/Playwright CI.
  4. **Two-Layer Defense Using Existing Stack Only (APPLIED):**
     - **Edge Layer:** **Vercel Firewall** (included in Vercel Pro) applies coarse IP rate rules on `/api/inquiries` and `/api/auth/*` before Serverless Functions or Neon wake up.
     - **Application / DB Layer:** **Better Auth's native `rateLimit` with `storage: "database"`** (Drizzle `rate_limit` table + stricter `customRules` for `/sign-in/email` and `/two-factor/*`) handles auth, while `POST /api/inquiries` verifies **Cloudflare Turnstile first** (before any DB write) and then enforces an atomic PostgreSQL sliding-window counter in `rate_limits` (Neon).
- **Why it wins:** Zero new vendors/secrets, 100% aligned with `tech-stack.md`, fully testable in local Vitest/Playwright CI, and protected against DB-flooding by edge + Turnstile layers.

### Decision 2: Hosting Region, Oman Latency & Oman PDPL Cross-Border Compliance
- **Verified facts:**
  - Neon PostgreSQL runs on AWS and supports **`aws-eu-central-1` (Frankfurt)** and `aws-ap-southeast-1` (Singapore), with **no Middle East/UAE region** (Azure regions deprecated).
  - Under **Oman PDPL (Royal Decree 6/2022 Art. 23)** and **Executive Regulations (Ministerial Decision 34/2024 Arts. 37–40)**, cross-border cloud storage of contact inquiries and career CVs is permitted (not localized-only) **provided** the controller secures **explicit, informed, provable consent** before transfer AND ensures **adequate protection (>= Omani standards)** in the destination jurisdiction (non-compliance carries heavy statutory penalties of OMR 100k–500k).
- **Options evaluated:**
  1. *Self-hosted Oman-local VPS:* Avoids cross-border transfer, but contradicts `tech-stack.md` and adds full DevOps overhead (OS/TLS patching, HA Postgres, PITR, preview environments).
  2. **Co-Located EU Frankfurt Stack + Explicit PDPL Compliance Layer (APPLIED):**
     - Pin **Vercel Pro Functions to `fra1` (Frankfurt)** directly beside **Neon (`aws-eu-central-1` Frankfurt)** (<5 ms function↔DB latency; global/MENA Edge CDN caches public pages near Oman) + **Cloudflare R2 with EU jurisdiction**.
     - Storing all personal data (inquiries, private CVs, staff accounts) in the EU places it under **EU GDPR** legal & technical safeguards (strong adequacy under PDPL Arts. 38–39).
     - Add a bilingual editable **`/privacy` (سياسة الخصوصية)** page disclosing purpose, EU sub-processors (Vercel, Neon EU, Cloudflare R2 EU, Resend), 12-month CV retention, and data-subject rights.
     - Require an explicit unchecked consent checkbox on public forms recording `consent_accepted_at` + `consent_version` in `inquiries`, and provide **1-click PDPL Erasure** in `/admin/inquiries` (deletes DB row + private R2 CV object with PII-free audit log).
- **Why it wins:** 100% faithful to `tech-stack.md`, best latency/reliability/DX, legally grounded PDPL compliance, and remains 100% portable to Oman-local hosting later if the client ever mandates domestic servers.

---

## 3. Summary of Changes Made

- **[`content.md`](file:///home/omar/Projects/Al-Ta'lluq/content.md):** Updated header to **114/114 pages verified**; redacted Civil ID (p. 103) and MOF Beneficiary ID (pp. 79–80); fixed brochure vector logo spelling (`AL Ta'lluq Golden`) across all footers/dividers and removed false "without apostrophe" `[CHECK]` claims; fixed p. 52 ref (`م ظ /١٨/ج/ ص ص / ٢٢`) & Hijri day (`٦`), p. 56 ref (`١٢٤٣`), p. 57 ref (`٣٢٩`) & letterhead typo, p. 62 ambiguous ref note, p. 65 verbatim tender (`٧٧/٢٠١٩`), pp. 79–80 circular stamp (`AL-TAALLUQ ... CONT.EST`), and p. 111 invented `"لدية"` typo (`لديه`); added HSE flags on pp. 19, 21, 23, 24, 25, duplicate photo flags (pp. 27/31), stock crop flag (p. 33), collage fixes (p. 37), wet-signature caution (p. 55), p. 75 rounding/table-only `[CHECK]` notes, and minor verbatim/penalty parity tweaks (pp. 4, 16, 41, 46, 50, 80, 89, 98, 110).
- **[`plan.md`](file:///home/omar/Projects/Al-Ta'lluq/plan.md):** Reconciled completely with `tech-stack.md`; confirmed `/admin` with RBAC matrix, `awards`, `gallery_items`, `publication_status`, and `is_placeholder`; added `/privacy` route, `consent_version`, Better Auth `rate_limit` + `rate_limits` tables, two-layer rate limiting (Vercel Firewall + Better Auth DB + Turnstile-first + Neon PG), EU Frankfurt co-location (`fra1` + `aws-eu-central-1` + R2 EU) for Oman PDPL compliance, 1-click PDPL erasure, Vercel 4 MB upload cap + admin presigned R2 PUT; reordered milestones to **M1–M7** (start now with editable placeholders); updated §10 Q2 & Q14 with 114-page findings.
- **[`tech-stack.md`](file:///home/omar/Projects/Al-Ta'lluq/tech-stack.md):** Unchanged (both brainstormed decisions fit cleanly inside the locked stack without replacing any library or vendor).

---

## 4. What Still Needs the Client (Non-Blocking Until M6 / M7)

All items below are tracked as editable placeholders or `draft` entries in M1–M5 and replaced via `/admin` before launch:

1. **Brand & Design:** Final choice of `design-1`–`design-4` (default `design-1` during build), standardized AR/EN legal display name (noting circular stamps print `AL-TAALLUQ` vs vector logo `AL Ta'lluq Golden`), vector logo file (SVG/AI/PNG), and whether the public header should link to `/admin`.
2. **Official Contacts & Location:** Confirmed official email (4 conflicting emails exist: `altalluqgoldentraed@gmail.com`, `ALTALLUGOMAN@GMAIL.COM`, plus two private `musallam123*` Gmails), WhatsApp Business number, working hours, whether Fax `23294645` is active, confirmation of P.O. Box `98` (vs `95` typo on p. 90), Salalah HQ Google Maps coordinates, branch confirmation (Salalah HQ only vs other offices), social media links, and decoded QR code content (pp. 1 & 78).
3. **Privacy & Visibility Sign-Off:** Confirm raw contract scans / Civil ID / MOF Beneficiary ID / pricing schedules stay off the public site; whether contract values remain hidden (`FALSE` default); whether optional Royal Tribute section (p. 3) is enabled; and confirm no domestic Oman-only hosting mandate overrides the EU Frankfurt PDPL-compliant setup.
4. **Content & Numeric Discrepancies (`[CHECK]`):**
   - Approval for bilingual editorial cleanup (`The outcome` → `Al-Hasilah`, `Business president` → `Site Foreman`, `مسرة العمل` → `مسيرة العمل`, missing Year `2000` in EN timeline, table typos on p. 75).
   - Sur Port Walkway total (`124,920` sum vs `142,920 OMR` stated on pp. 38 & 75).
   - Al-Ebdaa School Saham cost (`33,900` EN typo vs `54,300` original vs `52,500 OMR` revised on pp. 49, 69, 75).
   - Confirm official award-letter figures supersede p. 75 rounded/truncated values (Rows 1, 11, 14) and confirm Equipment Rental tender ref (`2019/76` p. 63 vs `77/2019` p. 65).
   - Confirm details, dates, and publish permission for the **6 table-only p. 75 projects** (Rows 3, 4, 6, 7, 8, 20) plus current `%` progress for ongoing 2025–2026 contracts (Seeb Commercial Area, Sadah Wali Residence).
   - Confirm 3 headline service pillars vs all 6 proven operational lines.
5. **Clean Visual Assets & Optional Modules:** High-resolution, captioned real project & gallery photos (replacing watermarked/stock/duplicated/HSE-unsafe PDF images on pp. 19, 20, 21, 23–25, 27, 30, 31, 33), real equipment fleet list, formal awards/certifications/Tender Board grades, optional sanitized Company Profile PDF, and launch news (if any).
6. **Domain & Commercial Cost Approval (Required Before M7):** Domain ownership (`.om` / `.com`) + DNS access for Vercel & Resend (SPF/DKIM/DMARC), and client sign-off on Vercel Pro, Neon EU, Cloudflare R2 EU, Resend, and domain costs.
