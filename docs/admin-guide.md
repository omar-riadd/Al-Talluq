# دليل استخدام لوحة الإدارة والمحررين | Staff Admin & Editor Handover Guide

**مؤسسة التألق الذهبية للتجارة والمقاولات** — **Al-Ta'lluq Golden Trad. & Cont. Est.**  
الموقع الرسمي / Live Website: `https://al-talluq.com`  
لوحة الإدارة / Admin Portal: `https://al-talluq.com/admin/login`

- [القسم الأول: الدليل باللغة العربية](#القسم-الأول-الدليل-باللغة-العربية)
- [Part 2: English Staff Guide](#part-2-english-staff-guide)

---

# القسم الأول: الدليل باللغة العربية

## 1. تسجيل الدخول والأمان (إلزامي قبل الاستخدام)

1. افتح الرابط `https://al-talluq.com/admin/login` وأدخل بريدك الإلكتروني وكلمة المرور.
   - التسجيل العام مغلق؛ تُنشأ حسابات الموظفين بواسطة **مدير النظام (Admin)** فقط.
2. **تغيير كلمة المرور المؤقتة (أول دخول):** عند تسجيل الدخول لأول مرة بكلمة مرور مؤقتة أنشأها المدير، سيحوّلك النظام تلقائياً إلى `/admin/change-password` لاختيار كلمة مرورك الشخصية (12 حرفاً على الأقل).
3. **تفعيل المصادقة الثنائية (TOTP 2FA):**
   - المصادقة الثنائية **إلزامية لحسابات مدير النظام** (وموصى بها بشدة للمحررين).
   - افتح **المصادقة الثنائية (2FA)** (`/admin/2fa`) → أدخل كلمة مرورك الحالية → اضغط **إنشاء رمز الإعداد (QR)**.
   - امسح الرمز باستخدام تطبيق مصادقة (مثل **Google Authenticator** أو **Authy** أو **1Password**) ثم أدخل الرمز المكون من 6 أرقام واضغط **تأكيد ومتابعة**.
   - **مهم جداً:** احفظ **رموز الاسترداد الاحتياطية (Backup Codes)** في مكان آمن خارج الجهاز فوراً (لن تُعرض مرة أخرى، وكل رمز يُستخدم لمرة واحدة فقط في حال فقدان الهاتف).
4. **تبديل لغة لوحة الإدارة:** يمكنك التبديل بين العربية والإنجليزية في أي وقت من زر **English / العربية** أسفل القائمة الجانبية.
5. **تسجيل الخروج:** اضغط **تسجيل الخروج** عند الانتهاء، خاصة على الأجهزة المشتركة.

---

## 2. جدول الصلاحيات (مدير النظام مقابل محرر المحتوى)

| الإجراء / القسم | مدير النظام (Admin) | محرر المحتوى (Editor) |
| --- | :---: | :---: |
| عرض لوحة التحكم (`/admin`) | نعم | نعم |
| إنشاء وتعديل ونشر المحتوى (المشاريع، الخدمات، الشهادات، العملاء، المعرض، النصوص، المحطات، الهيكل التنظيمي، المعدات، الأخبار) | نعم | نعم |
| حذف أي سجل محتوى أو ملف وسائط نهائياً | نعم | لا (يمكن تحويل السجل إلى **مسودة** أو **خاص**) |
| رفع الصور (`JPEG` / `PNG` / `WebP`) وملفات `PDF` حتى 4 ميجابايت في مكتبة الوسائط (`/admin/media`) | نعم | نعم |
| رفع ملفات `PDF` كبيرة حتى 20 ميجابايت (مثل ملف تعريف المؤسسة) | نعم | لا |
| عرض إعدادات الموقع والمظهر (`/admin/settings`) | تعديل كامل | عرض فقط (`عرض فقط (محرر)`) |
| مبدّل التصميم الفوري (`Design 1 – 4`) ومفاتيح إظهار/إخفاء الأقسام | نعم | لا |
| عرض صندوق الطلبات (`/admin/inquiries`)، وتنزيل السيرة الذاتية، وتحديث الحالة والملاحظات | نعم | نعم |
| تصدير الطلبات إلى ملف `CSV` آمن | نعم | لا |
| حذف السير الذاتية المؤرشفة +12 شهراً ومحو البيانات وفق قانون حماية البيانات (`PDPL`) | نعم | لا |
| إدارة حسابات الموظفين (`/admin/users`) وسجل التدقيق (`/admin/audit-logs`) | نعم | لا |

---

## 3. إدارة محتوى الموقع (CMS)

### حالات النشر وقواعد الترجمة الإلزامية
يحتوي كل عنصر محتوى على 3 حالات:
- **منشور (`published`):** يظهر للزوار على الموقع العام.
- **مسودة (`draft`):** مخفي عن الزوار (للعمل الجاري أو بانتظار الاعتماد).
- **خاص (`private`):** محفوظ داخلياً ولا يظهر للزوار.

> **قاعدة حماية الترجمة (Strict Publish Guard):** يمنع النظام نشر أي عنصر (`published`) ما لم تُستكمل الحقول **العربية والإنجليزية معاً**. يمكنك الحفظ كـ **مسودة** مؤقتاً لحين تجهيز الترجمة، كما تعرض **لوحة التحكم** قسم **ترجمات غير مكتملة** وقسم **العناصر التجريبية المتبقية** لتنبيهك فورياً.

### أهم أقسام المحتوى
- **المشاريع (`/admin/projects`):** أضف اسم المشروع (عربي/إنجليزي)، الخدمة، الجهة/العميل، المحافظة والولاية، حالة التنفيذ ونسبة الإنجاز، السنة، والتواريخ. *(تبقى قيم العقود مخفية عن الجمهور ما لم يُفعّل المدير خيار إظهارها من الإعدادات).*
- **الخدمات (`/admin/services`):** إدارة ركائز الخدمات الست، الملخص، الوصف التفصيلي، قائمة القدرات، وصورة الغلاف.
- **التصنيفات والشهادات (`/admin/awards`):** السجل التجاري والتصنيفات والشهادات التقديرية.
- **الجهات والعملاء (`/admin/clients`):** الجهات الحكومية وشبه الحكومية والخاصة.
- **معرض الصور (`/admin/gallery`):** ربط الصور المرفوعة في مكتبة الوسائط وتصنيفها (`construction`, `landscaping`, `supplies`, `infrastructure`, `fleet`, `general`).
- **المحتوى والسياسات (`/admin/content`):** النبذة التعريفية، كلمة المدير العام، الرؤية والرسالة، القيم، سياسة الجودة والسلامة (HSE)، إرشادات الموقع، و**سياسة الخصوصية**.
- **المحطات التاريخية (`/admin/timeline`) والهيكل التنظيمي (`/admin/org-chart`):** عند إضافة عنصر جديد في الهيكل التنظيمي، اختر الإدارة الأم (الأب) الصحيحة؛ يمنع النظام الحلقات الدائرية أو ربط عنصر منشور بأب مسودة.
- **المعدات والأسطول (`/admin/fleet`) والأخبار (`/admin/news`):** متاحة في اللوحة، ويمكن إظهارها أو إخفاؤها على الموقع العام من **إعدادات الموقع والمظهر** (`إظهار قسم المعدات والأسطول` / `إظهار قسم الأخبار`). ملاحظة: الأخبار ذات تاريخ النشر المستقبلي لا تظهر للزوار إلا عند حلول موعدها.

---

## 4. مكتبة الوسائط (`/admin/media`)

- **الصيغ المدعومة:** الصور (`JPEG`، `PNG`، `WebP`) وملفات `PDF` فقط. *(يُرفض رفع ملفات `SVG` أو أي صيغ تنفيذية لأسباب أمنية).*
- **الحد الأقصى للحجم:** 4 ميجابايت للصور وملفات PDF المباشرة (وحتى 20 ميجابايت لملفات PDF عبر المدير فقط).
- **المعالجة التلقائية:** يقوم النظام تلقائياً بحذف بيانات الكاميرا والموقع الجغرافي (EXIF/GPS) وتحويل الصور إلى صيغة `WebP` محسّنة للسرعة دون فقدان الشفافية.
- **النص البديل (Alt Text):** اكتب وصفاً مختصراً بالعربية والإنجليزية لكل صورة لدعم إمكانية الوصول ومحركات البحث، ثم اختر الصورة من القائمة داخل صفحات المشاريع أو الخدمات أو المعرض أو الإعدادات.

---

## 5. إعدادات الموقع وتبديل التصميم (`/admin/settings` — مدير النظام فقط)

1. **مبدّل التصميم الفوري (Design 1 – 4):** اضغط على أي تصميم لتغييره فوراً على الموقع بالكامل دون إعادة تشغيل:
   - **التصميم 1:** الكلاسيكي المؤسسي (كحلي وذهبي) — الافتراضي.
   - **التصميم 2:** الطبقات الهندسية والإنشائية.
   - **التصميم 3:** التحريري المعماري الهادئ.
   - **التصميم 4:** الصناعي الجريء (ذهبي وكحلي).
2. **بيانات المؤسسة والتواصل:** الاسم القانوني، السجل التجاري، الرقم الضريبي، الهاتف، واتساب، البريد الرسمي، ساعات العمل، ورابط خرائط جوجل (`https` فقط).
3. **الواجهة الرئيسية والوسائط:** عناوين الصفحة الرئيسية، الشعار (`Logo`)، صورة المشاركة (`OG Image`)، وملف تعريف المؤسسة (`PDF` عام).
4. **مفاتيح العرض:** التحكم بإظهار/إخفاء قسم النهضة العُمانية، الأخبار، الأسطول، معرض الصور، قيم العقود، ورابط لوحة الإدارة في الشريط العلوي (يُنصح بإبقائه **مغلقاً**).

---

## 6. صندوق الطلبات وحماية البيانات الشخصية (`/admin/inquiries`)

عند إرسال زائر لنموذج (عرض سعر / تسجيل مورد / توظيف) من صفحة التواصل، يصل إشعار بريدي مختصر **خالٍ من البيانات الشخصية** إلى بريد المؤسسة يحتوي على رابط مباشر للطلب داخل لوحة الإدارة.

### سير العمل اليومي (مدير أو محرر)
1. افتح **صندوق الطلبات** (`/admin/inquiries`)، واستخدم التصفية حسب **النوع** أو **الحالة**.
2. انقر على الطلب لعرض التفاصيل، وإن وُجدت سيرة ذاتية مرفقة (توظيف)، اضغط **تنزيل السيرة الذاتية (PDF خاص)**.
3. حدّث الحالة عبر المراحل: **جديد (`new`)** ← **قيد المراجعة (`in_review`)** ← **تم الرد (`replied`)** ← **مؤرشف (`archived`)**، ثم أضف ملاحظاتك الداخلية واضغط **حفظ التحديث**.
   - **تنبيه هام:** يبدأ عدّاد مدة الاحتفاظ (12 شهراً للسير الذاتية) من لحظة تحويل الطلب إلى **مؤرشف**. عند بقاء أي طلب غير مؤرشف لأكثر من 12 شهراً، يعرض النظام **تنبيهاً أصفر** في لوحة التحكم وفي أعلى صندوق الطلبات مع زر تصفية **غير مؤرشف +12 شهراً** لمتابعته وأرشفته أو محوه.

### الإجراءات الدورية وإجراءات قانون حماية البيانات العُماني — PDPL (مدير النظام فقط)
- **تصدير CSV آمن:** اضغط **تصدير CSV آمن** لتنزيل جدول الطلبات المطابقة للتصفية الحالية (مع حماية تلقائية ضد حقن معادلات Excel).
- **حذف السير الذاتية المؤرشفة +12 شهراً (مرة شهرياً):** اضغط **حذف السير المؤرشفة +12 شهراً** ثم أكد الحذف. يقوم النظام تلقائياً بتسجيل إيصال محو خالٍ من البيانات الشخصية في التخزين السحابي (R2 EU) أولاً، ثم حذف ملفات الـ PDF من التخزين، ثم مسح ارتباطها من قاعدة البيانات.
- **محو بيانات صاحب الطلب نهائياً (`1-Click PDPL Data Erasure`):** عند استلام طلب محو من مقدم الطلب (أو انتهاء مدة الاحتفاظ)، اختر الطلب واضغط **محو بيانات صاحب الطلب (PDPL)** ← **تأكيد المحو**.
  - يسجّل النظام أولاً إيصال محو آلي خالٍ من البيانات الشخصية في R2 EU (لتكرار المحو تلقائياً في حال استعادة نسخة احتياطية خلال 30 يوماً)، ثم يحذف السيرة الذاتية الخاصة، ثم يحذف سجل الطلب والملاحظات نهائياً وينقّح سجلات التدقيق السابقة.

---

## 7. إدارة الموظفين وسجل التدقيق (`/admin/users` و `/admin/audit-logs` — مدير النظام فقط)

- **إنشاء موظف جديد:** أدخل الاسم، البريد، كلمة مرور مؤقتة (12 حرفاً على الأقل)، والدور (`محرر` أو `مدير`). سيجبره النظام على تغيير كلمة المرور عند أول دخول.
- **إيقاف موظف أو تغيير دوره:** اضغط **إيقاف** لإلغاء جميع جلساته فوراً (يمنع النظام إيقاف أو تخفيض آخر مدير نشط لضمان عدم فقدان الوصول).
- **نسيان كلمة المرور أو فقدان هاتف 2FA:** من صف الموظف اضغط أيقونة **إعادة تعيين كلمة المرور** أو **إعادة تعيين 2FA** (يلغي الجلسات النشطة فوراً ويتطلب من الموظف إعداد 2FA مجدداً عند الدخول).
- **سجل التدقيق (`/admin/audit-logs`):** يعرض جميع التعديلات الإدارية مع المستخدم والوقت والإجراء (دون تخزين بيانات شخصية لعملاء الموقع).

---

## 8. العناية بجهاز الاستضافة في المكتب (Windows PC)

الموقع يعمل مباشرة من جهاز الحاسوب المكتبي المخصص في المكتب عبر نفق Cloudflare الآمن:
1. **إبقاء الجهاز يعمل ومتصلاً بالإنترنت:** يجب إبقاء الحاسوب متصلاً بالكهرباء (يفضّل عبر جهاز **UPS** لحمايته من انقطاع التيار) وبكابل الشبكة (Ethernet) طوال الوقت. تم تعطيل وضع السكون (Sleep) تلقائياً.
2. **بعد انقطاع الكهرباء أو إعادة تشغيل Windows:** عند تشغيل الحاسوب مجدداً، تبدأ الخدمات الثلاث (**PostgreSQL**، **AlTalluqWeb**، و**cloudflared**) **تلقائياً** خلال دقيقة دون الحاجة لتسجيل الدخول أو تشغيل أي برنامج يدوياً.
3. **ما لا يجب فعله على هذا الجهاز:**
   - لا تغلق أو توقف خدمات Windows التالية: `AlTalluqWeb`، `postgresql-x64-17`، `cloudflared`.
   - لا تعدّل أو تحذف مجلد `C:\srv\altalluq` أو ملفات `.env.*` (المحمية بصلاحيات المسؤول فقط).
   - **لا تُفعّل الوصول غير المراقب (Unattended Access) في AnyDesk بشكل دائم.** عند الحاجة لدعم فني عن بُعد، افتح AnyDesk يدوياً ووافق على الجلسة، ثم أغلقه فور الانتهاء.
4. **فحص سريع في حال توقف الموقع:** افتح من هاتفك (على بيانات الجوال) الرابط `https://al-talluq.com/api/health`. إن لم يظهر `{"status":"ok",...}`:
   - تأكد أن الحاسوب يعمل ومتصل بالإنترنت (الراوتر متصل).
   - أعد تشغيل الحاسوب مرة واحدة وانتظر دقيقتين ثم أعد فحص الرابط.
   - إن استمرت المشكلة، تواصل مع الدعم الفني (النسخ الاحتياطية اليومية المشفّرة محفوظة تلقائياً في السحابة لمدة 30 يوماً).

---
---

# Part 2: English Staff Guide

## 1. Sign-In & Account Security

1. Visit `https://al-talluq.com/admin/login` and sign in with your staff email and password.
   - Public registration is disabled; only an **Administrator (`admin`)** can create staff accounts.
2. **First-Login Password Change:** When signing in with a temporary password issued by an admin, you are automatically redirected to `/admin/change-password` to set a personal password (minimum 12 characters).
3. **Two-Factor Authentication (TOTP 2FA):**
   - TOTP 2FA is **mandatory for all `admin` accounts** before accessing the dashboard and strongly recommended for `editor` accounts.
   - Open **Two-Factor (2FA)** (`/admin/2fa`) → confirm your current password → click **Generate Setup QR Code**.
   - Scan the QR code with an authenticator app (**Google Authenticator**, **Authy**, or **1Password**), enter the 6-digit code, and click **Verify & Continue**.
   - **Important:** Store your **Single-Use Recovery Backup Codes** offline in a safe place immediately. They are shown only once and are needed if you lose your phone.
4. **Switch Admin UI Language:** Use the **العربية / English** toggle at the bottom of the sidebar at any time.
5. **Sign Out:** Click **Sign Out** when finished, especially on shared office machines.

---

## 2. Role Permissions Matrix (`admin` vs `editor`)

| Action / Module | Administrator (`admin`) | Editor (`editor`) |
| --- | :---: | :---: |
| View Dashboard (`/admin`) | Yes | Yes |
| Create, edit & publish CMS items (Projects, Services, Credentials & Awards, Clients, Gallery, Content & Legal, Timeline, Org Chart, Equipment Fleet, News) | Yes | Yes |
| Permanently delete CMS records or media assets | Yes | No (can switch status to **Draft** or **Private**) |
| Upload raster images (`JPEG`, `PNG`, `WebP`) & PDFs up to 4 MB in Media Library (`/admin/media`) | Yes | Yes |
| Upload large presigned PDFs up to 20 MB (e.g., Company Profile PDF) | Yes | No |
| Site Settings & Theme (`/admin/settings`) | Full edit | Read-only (`Read-Only (Editor)`) |
| 1-Click Theme Switcher (`Design 1 – 4`) & section visibility toggles | Yes | No |
| View Inquiry Inbox (`/admin/inquiries`), download private CVs, update status & internal notes | Yes | Yes |
| Export Formula-Safe CSV from Inquiry Inbox | Yes | No |
| Run 12-Month Archived CV Purge & 1-Click PDPL Data Erasure | Yes | No |
| Manage Staff Users (`/admin/users`) & view Audit Logs (`/admin/audit-logs`) | Yes | No |

---

## 3. Managing Website Content (CMS)

### Publication States & Strict Bilingual Rule
Every CMS item uses one of three statuses:
- **`published`:** Visible on the live public website (`/ar` and `/en`).
- **`draft`:** Hidden from visitors (work-in-progress or awaiting management approval).
- **`private`:** Stored internally and excluded from public pages.

> **Strict Publish Translation Guard:** The CMS blocks setting any item to `published` until **both Arabic and English required fields** are filled in. Save incomplete records as `draft` first. The **Dashboard** (`/admin`) lists any **Incomplete Translations** and **Placeholders Remaining** with direct edit links.

### CMS Modules Overview
- **Projects (`/admin/projects`):** Title (AR/EN), summary/description, linked Service and Client Entity, Governorate & Wilayat, execution status, progress %, year, and dates. *(Contract values stay hidden publicly unless enabled in Site Settings.)*
- **Services (`/admin/services`):** Manage the 6 service pillars, summaries, descriptions, capabilities lists, and cover photos.
- **Credentials & Awards (`/admin/awards`):** Classifications, certifications, and appreciation awards.
- **Clients (`/admin/clients`):** Government, semi-government, and private client entities.
- **Gallery (`/admin/gallery`):** Attach images uploaded in Media Library and assign a category (`construction`, `landscaping`, `supplies`, `infrastructure`, `fleet`, `general`).
- **Content & Legal (`/admin/content`):** Introduction, About Us, General Manager's Message, Vision, Mission, Core Values, HSE Policy, Office Directions, and **Privacy Policy**.
- **Timeline (`/admin/timeline`) & Org Chart (`/admin/org-chart`):** Select the parent node when adding org chart entries. The system prevents circular hierarchies and prevents publishing a child under a draft parent.
- **Equipment Fleet (`/admin/fleet`) & News (`/admin/news`):** Toggle their public visibility anytime under **Site Settings & Theme**. Future-dated news posts stay hidden automatically until their publish date/time arrives.

---

## 4. Media Library (`/admin/media`)

- **Allowed formats:** Magic-byte-verified `JPEG`, `PNG`, `WebP`, and `PDF` only (`SVG` and executable formats are rejected for security).
- **Size limits:** Up to **4 MB** for images and direct PDFs; up to **20 MB** for admin-only presigned PDFs.
- **Automatic processing:** Uploaded images are automatically stripped of EXIF/GPS camera metadata and converted to optimized, transparency-preserving `WebP` (max width 2400 px).
- **Alt text:** Always provide concise Arabic and English alt text when uploading images, then select the asset in Projects, Services, Gallery, or Site Settings.

---

## 5. Site Settings & 1-Click Theme Switcher (`/admin/settings` — Admin Only)

1. **1-Click Theme Switcher (`Design 1 – 4`):** Switch the live visual identity instantly with one click:
   - **Design 1:** Classic Corporate Navy & Gold (default)
   - **Design 2:** Geological Engineering Strata
   - **Design 3:** Dhofar Architectural Editorial
   - **Design 4:** Industrial Poster Gold & Navy
2. **Company Identity & Contact:** Legal names, C.R., VAT, phone, WhatsApp, email, working hours (AR/EN), and Google Maps URL (`https://` only).
3. **Hero, Brand Media & Social Links:** Hero titles/subtitles, Logo, OG Share Image, Company Profile PDF, and optional social URLs (`https://` only).
4. **Feature Flags:** Toggle Royal Tribute, News, Fleet, Gallery, Project Values (OMR), and the optional public Admin nav link (recommended: keep **OFF**).

---

## 6. Inquiry Inbox & Oman PDPL Operations (`/admin/inquiries`)

When a visitor submits a Quote, Vendor, or Career form, a **PII-free** notification email (containing only the inquiry type, ID, and link to `/admin/inquiries`) is delivered to the company inbox.

### Daily Workflow (`admin` or `editor`)
1. Open **Inquiry Inbox** (`/admin/inquiries`) and filter by **Inquiry Type** or **Workflow Status**.
2. Click any row to read the message and, for Career submissions, click **Download Attached CV (Private PDF)**.
3. Progress the status (`new` → `in_review` → `replied` → `archived`), add internal notes, and click **Save Status & Notes**.
   - **Important:** The 12-month CV retention timer begins when an inquiry is marked **Archived**. Any inquiry left unarchived for >12 months triggers an amber retention alert on `/admin` and `/admin/inquiries` with a one-click **Old Unarchived >12m** filter so records do not stay open indefinitely.

### Monthly / On-Request PDPL Actions (`admin` only)
- **Export Formula-Safe CSV:** Downloads the currently filtered inquiries with spreadsheet formula-injection protection.
- **Purge 12m Archived CVs (run monthly):** Permanently deletes CV PDFs from inquiries archived ≥ 12 months ago. Automatically writes a PII-free off-PC tombstone (`pdpl-erasures/cv-<mediaId>.json`) to Cloudflare R2 EU **first**, then deletes the private PDF from R2, then clears the DB reference.
- **1-Click PDPL Data Erasure:** Used when a data subject requests deletion or when an archived Quote/Vendor/General inquiry exceeds the approved retention window. Click **1-Click PDPL Data Erasure** → **Confirm Erase**:
  1. Writes a PII-free off-PC tombstone (`pdpl-erasures/inquiry-<inquiryId>.json`) to Cloudflare R2 EU **first** (ensuring any backup restore within 30 days automatically re-applies the erasure before the site comes online).
  2. Deletes the attached private CV from R2 EU.
  3. Permanently deletes the inquiry record and internal notes from PostgreSQL and scrubs earlier audit log summaries.

---

## 7. Staff Users & Audit Logs (`/admin/users`, `/admin/audit-logs` — Admin Only)

- **Create Staff User:** Provide Full Name, Email, a 12+ character Temporary Password, and Role (`editor` or `admin`). The user is forced to change the temporary password on first login.
- **Deactivate / Change Role:** Deactivating an account immediately revokes all active sessions. The system protects against deactivating or demoting the last active `admin`.
- **Lost Password or Lost 2FA Phone:** Click **Reset Password** (key icon) or **Reset 2FA** (shield icon) on the user's row. Both actions immediately revoke active sessions and require fresh onboarding on next login.
- **Audit Logs (`/admin/audit-logs`):** Chronological record of admin/editor actions (strictly PII-free).

---

## 8. Caring for the Office Windows Host PC

The website runs on the dedicated office Windows PC behind a Cloudflare Tunnel:
1. **Keep powered on & connected:** Keep the PC plugged into power (ideally via a **UPS**) and connected via **Ethernet**. Sleep and hibernation are disabled automatically.
2. **After power outages or Windows restarts:** All three required Windows Services (**PostgreSQL**, **AlTalluqWeb**, and **cloudflared**) start **automatically** after reboot without logging in manually.
3. **Do NOT do the following on the host PC:**
   - Do not stop or disable `AlTalluqWeb`, `postgresql-x64-17`, or `cloudflared` in Windows Services.
   - Do not edit or delete `C:\srv\altalluq` or `.env.*` files.
   - **Never re-enable permanent AnyDesk Unattended Access.** For remote technical support, open AnyDesk manually, accept the session interactively, and quit AnyDesk once support finishes.
4. **Quick outage check:** Open `https://al-talluq.com/api/health` on mobile data. If it does not return `{"status":"ok",...}`:
   - Confirm the host PC is powered on and the office router has internet.
   - Reboot the host PC once, wait 2 minutes, and re-check `/api/health`.
   - If still offline, contact technical support (daily authenticated-encrypted backups are stored automatically off-PC in Cloudflare R2 EU for 30 days).
