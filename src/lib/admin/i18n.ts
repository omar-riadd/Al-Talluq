export type AdminLocale = "ar" | "en";

export const ADMIN_LOCALE_COOKIE = "admin_locale";

export function parseAdminLocale(value: string | undefined): AdminLocale {
  return value === "en" ? "en" : "ar";
}

export interface AdminDictionary {
  brandTitle: string;
  brandSubtitle: string;
  nav: {
    dashboard: string;
    projects: string;
    services: string;
    awards: string;
    clients: string;
    gallery: string;
    content: string;
    timeline: string;
    orgChart: string;
    fleet: string;
    news: string;
    media: string;
    inquiries: string;
    settings: string;
    users: string;
    auditLogs: string;
    security2fa: string;
    viewPublicSite: string;
    logout: string;
    toggleLanguage: string;
  };
  roles: {
    admin: string;
    editor: string;
  };
  login: {
    title: string;
    subtitle: string;
    emailLabel: string;
    passwordLabel: string;
    submit: string;
    submitting: string;
    invalidCredentials: string;
    rateLimited: string;
    inactiveAccount: string;
    genericError: string;
    noPublicSignUp: string;
  };
  twoFactor: {
    enrollTitle: string;
    enrollSubtitle: string;
    verifyTitle: string;
    verifySubtitle: string;
    mandatoryAdminNotice: string;
    alreadyEnabledTitle: string;
    alreadyEnabledSubtitle: string;
    passwordPrompt: string;
    generateQrButton: string;
    scanQrInstruction: string;
    manualSecretLabel: string;
    backupCodesTitle: string;
    backupCodesWarning: string;
    totpTab: string;
    backupTab: string;
    totpCodeLabel: string;
    backupCodeLabel: string;
    verifyButton: string;
    verifying: string;
    invalidCode: string;
    rateLimited: string;
    backToDashboard: string;
    backToLogin: string;
  };
  dashboard: {
    title: string;
    subtitle: string;
    published: string;
    draft: string;
    private: string;
    total: string;
    inquiriesTitle: string;
    newInquiries: string;
    quote: string;
    vendor: string;
    career: string;
    general: string;
    cmsOverviewTitle: string;
    entityColumn: string;
    incompleteTranslationsTitle: string;
    incompleteTranslationsEmpty: string;
    placeholdersTitle: string;
    placeholdersEmpty: string;
    placeholdersSettingsGroup: string;
    placeholdersRecordsGroup: string;
    missingFieldsColumn: string;
    statusColumn: string;
    actionColumn: string;
    editLink: string;
    securityOverviewTitle: string;
    activeStaff: string;
    adminsWith2fa: string;
    inactiveStaff: string;
    entities: {
      projects: string;
      services: string;
      awards: string;
      clients: string;
      gallery: string;
      content: string;
      timeline: string;
      orgNodes: string;
      fleet: string;
      news: string;
    };
  };
}

const AR: AdminDictionary = {
  brandTitle: "التألق الذهبية",
  brandSubtitle: "لوحة إدارة المحتوى والطلبات",
  nav: {
    dashboard: "لوحة التحكم",
    projects: "المشاريع",
    services: "الخدمات",
    awards: "التصنيفات والشهادات",
    clients: "الجهات والعملاء",
    gallery: "معرض الصور",
    content: "المحتوى والسياسات",
    timeline: "المحطات التاريخية",
    orgChart: "الهيكل التنظيمي",
    fleet: "المعدات والأسطول",
    news: "الأخبار",
    media: "مكتبة الوسائط",
    inquiries: "صندوق الطلبات",
    settings: "إعدادات الموقع والمظهر",
    users: "المستخدمون والصلاحيات",
    auditLogs: "سجل التدقيق",
    security2fa: "المصادقة الثنائية (2FA)",
    viewPublicSite: "عرض الموقع العام",
    logout: "تسجيل الخروج",
    toggleLanguage: "English",
  },
  roles: {
    admin: "مدير النظام",
    editor: "محرر محتوى",
  },
  login: {
    title: "تسجيل الدخول إلى لوحة الإدارة",
    subtitle: "مخصص لموظفي مؤسسة التألق الذهبية للتجارة والمقاولات فقط.",
    emailLabel: "البريد الإلكتروني",
    passwordLabel: "كلمة المرور",
    submit: "تسجيل الدخول",
    submitting: "جارٍ التحقق...",
    invalidCredentials: "بيانات الدخول غير صحيحة أو الحساب غير مفعّل.",
    rateLimited: "تم تجاوز الحد المسموح من المحاولات. يرجى الانتظار ثم المحاولة مجدداً.",
    inactiveAccount: "تم إيقاف هذا الحساب. يرجى التواصل مع مدير النظام.",
    genericError: "تعذر إتمام تسجيل الدخول. يرجى المحاولة لاحقاً.",
    noPublicSignUp: "التسجيل العام مغلق. يتم إنشاء الحسابات بواسطة مدير النظام فقط.",
  },
  twoFactor: {
    enrollTitle: "تفعيل المصادقة الثنائية (TOTP 2FA)",
    enrollSubtitle: "امسح رمز الاستجابة السريعة بتطبيق المصادقة وأدخل الرمز المكون من 6 أرقام.",
    verifyTitle: "التحقق بالمصادقة الثنائية",
    verifySubtitle: "أدخل رمز التطبيق (6 أرقام) أو أحد رموز الاسترداد لمتابعة الدخول.",
    mandatoryAdminNotice:
      "المصادقة الثنائية إلزامية لحسابات مدير النظام قبل الوصول إلى لوحة التحكم.",
    alreadyEnabledTitle: "المصادقة الثنائية مفعّلة",
    alreadyEnabledSubtitle: "حسابك محمي حالياً بالمصادقة الثنائية (TOTP).",
    passwordPrompt: "أدخل كلمة المرور الحالية لبدء إعداد المصادقة الثنائية",
    generateQrButton: "إنشاء رمز الإعداد (QR)",
    scanQrInstruction: "امسح الرمز التالي باستخدام Google Authenticator أو 1Password أو Authy:",
    manualSecretLabel: "أو أدخل المفتاح يدوياً:",
    backupCodesTitle: "رموز الاسترداد الاحتياطية (تُستخدم لمرة واحدة لكل رمز)",
    backupCodesWarning:
      "احفظ هذه الرموز في مكان آمن الآن. لن يتم عرضها مرة أخرى، وكل رمز صالح لاستخدام واحد فقط.",
    totpTab: "رمز التطبيق (6 أرقام)",
    backupTab: "رمز الاسترداد",
    totpCodeLabel: "رمز التحقق (6 أرقام)",
    backupCodeLabel: "رمز الاسترداد",
    verifyButton: "تأكيد ومتابعة",
    verifying: "جارٍ التحقق...",
    invalidCode: "الرمز غير صحيح أو منتهي الصلاحية.",
    rateLimited: "تم تجاوز عدد محاولات التحقق المسموح به. يرجى الانتظار.",
    backToDashboard: "العودة إلى لوحة التحكم",
    backToLogin: "العودة لتسجيل الدخول",
  },
  dashboard: {
    title: "لوحة التحكم",
    subtitle: "ملخص حي لحالة المحتوى والطلبات والبيانات الناقصة أو التجريبية.",
    published: "منشور",
    draft: "مسودة",
    private: "خاص",
    total: "الإجمالي",
    inquiriesTitle: "صندوق الطلبات",
    newInquiries: "طلبات جديدة",
    quote: "طلب عرض سعر",
    vendor: "تسجيل مورد",
    career: "توظيف",
    general: "استفسار عام",
    cmsOverviewTitle: "ملخص محتوى الموقع",
    entityColumn: "القسم",
    incompleteTranslationsTitle: "ترجمات غير مكتملة",
    incompleteTranslationsEmpty: "جميع السجلات تحتوي على الحقول العربية والإنجليزية المطلوبة.",
    placeholdersTitle: "العناصر التجريبية المتبقية (Placeholders Remaining)",
    placeholdersEmpty: "لا توجد أي حقول أو سجلات تجريبية متبقية.",
    placeholdersSettingsGroup: "حقول إعدادات الموقع المعلّمة كعناصر تجريبية",
    placeholdersRecordsGroup: "سجلات المحتوى المعلّمة كعناصر تجريبية",
    missingFieldsColumn: "الحقول الناقصة",
    statusColumn: "الحالة",
    actionColumn: "الإجراء",
    editLink: "تعديل",
    securityOverviewTitle: "حالة أمان الموظفين (مدير النظام)",
    activeStaff: "موظفون نشطون",
    adminsWith2fa: "مديرون مفعّلون 2FA",
    inactiveStaff: "حسابات موقوفة",
    entities: {
      projects: "المشاريع",
      services: "الخدمات",
      awards: "التصنيفات والشهادات",
      clients: "الجهات والعملاء",
      gallery: "معرض الصور",
      content: "المحتوى والسياسات",
      timeline: "المحطات التاريخية",
      orgNodes: "الهيكل التنظيمي",
      fleet: "المعدات والأسطول",
      news: "الأخبار",
    },
  },
};

const EN: AdminDictionary = {
  brandTitle: "Al-Ta'lluq Golden",
  brandSubtitle: "CMS & Inquiry Administration",
  nav: {
    dashboard: "Dashboard",
    projects: "Projects",
    services: "Services",
    awards: "Credentials & Awards",
    clients: "Clients",
    gallery: "Gallery",
    content: "Content & Legal",
    timeline: "Timeline",
    orgChart: "Org Chart",
    fleet: "Equipment Fleet",
    news: "News",
    media: "Media Library",
    inquiries: "Inquiry Inbox",
    settings: "Site Settings & Theme",
    users: "Users & Roles",
    auditLogs: "Audit Logs",
    security2fa: "Two-Factor (2FA)",
    viewPublicSite: "View Public Site",
    logout: "Sign Out",
    toggleLanguage: "العربية",
  },
  roles: {
    admin: "Administrator",
    editor: "Editor",
  },
  login: {
    title: "Admin Sign In",
    subtitle: "Restricted to authorized Al-Ta'lluq Golden Trad. & Cont. Est. staff.",
    emailLabel: "Email Address",
    passwordLabel: "Password",
    submit: "Sign In",
    submitting: "Signing in...",
    invalidCredentials: "Invalid credentials or inactive account.",
    rateLimited: "Too many login attempts. Please wait before trying again.",
    inactiveAccount: "This account has been deactivated. Contact an administrator.",
    genericError: "Unable to sign in right now. Please try again.",
    noPublicSignUp:
      "Public registration is disabled. Accounts are provisioned by an administrator.",
  },
  twoFactor: {
    enrollTitle: "Set Up Two-Factor Authentication (TOTP)",
    enrollSubtitle: "Scan the QR code with your authenticator app and enter the 6-digit code.",
    verifyTitle: "Two-Factor Verification",
    verifySubtitle: "Enter your 6-digit authenticator code or a single-use backup code.",
    mandatoryAdminNotice:
      "Two-factor authentication is mandatory for admin accounts before accessing the dashboard.",
    alreadyEnabledTitle: "Two-Factor Authentication Enabled",
    alreadyEnabledSubtitle:
      "Your account is currently protected with TOTP two-factor authentication.",
    passwordPrompt: "Confirm your current password to start 2FA enrollment",
    generateQrButton: "Generate Setup QR Code",
    scanQrInstruction: "Scan this QR code with Google Authenticator, 1Password, or Authy:",
    manualSecretLabel: "Or enter setup key manually:",
    backupCodesTitle: "Single-Use Recovery Backup Codes",
    backupCodesWarning:
      "Save these backup codes securely now. They will not be shown again, and each code can only be used once.",
    totpTab: "Authenticator Code",
    backupTab: "Backup Code",
    totpCodeLabel: "6-Digit Code",
    backupCodeLabel: "Recovery Backup Code",
    verifyButton: "Verify & Continue",
    verifying: "Verifying...",
    invalidCode: "Invalid or expired verification code.",
    rateLimited: "Too many verification attempts. Please wait before retrying.",
    backToDashboard: "Back to Dashboard",
    backToLogin: "Back to Sign In",
  },
  dashboard: {
    title: "Dashboard",
    subtitle: "Live overview of CMS publication states, inquiries, translations, and placeholders.",
    published: "Published",
    draft: "Draft",
    private: "Private",
    total: "Total",
    inquiriesTitle: "Inquiry Inbox",
    newInquiries: "New Inquiries",
    quote: "Quote",
    vendor: "Vendor",
    career: "Career",
    general: "General",
    cmsOverviewTitle: "CMS Content Overview",
    entityColumn: "Module",
    incompleteTranslationsTitle: "Incomplete Translations",
    incompleteTranslationsEmpty: "All records have required Arabic and English fields populated.",
    placeholdersTitle: "Placeholders Remaining",
    placeholdersEmpty: "Zero placeholder fields or records remain.",
    placeholdersSettingsGroup: "Site Settings Placeholder Fields",
    placeholdersRecordsGroup: "CMS Records Marked as Placeholder",
    missingFieldsColumn: "Missing Fields",
    statusColumn: "Status",
    actionColumn: "Action",
    editLink: "Edit",
    securityOverviewTitle: "Staff Security Overview (Admin Only)",
    activeStaff: "Active Staff",
    adminsWith2fa: "Admins with 2FA",
    inactiveStaff: "Deactivated Staff",
    entities: {
      projects: "Projects",
      services: "Services",
      awards: "Credentials & Awards",
      clients: "Client Entities",
      gallery: "Gallery",
      content: "Content & Legal",
      timeline: "Timeline Milestones",
      orgNodes: "Org Chart Nodes",
      fleet: "Equipment Fleet",
      news: "News Posts",
    },
  },
};

export function getAdminDictionary(locale: AdminLocale): AdminDictionary {
  return locale === "en" ? EN : AR;
}
