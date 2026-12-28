"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Lock, Palette, Save } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PublicMediaOption } from "@/components/admin/services-manager";
import type { KpiOverrides, SocialLinks } from "@/db/schema/media";
import type { AdminLocale } from "@/lib/admin/i18n";
import { switchThemeAction, updateSiteSettingsAction } from "@/lib/admin/supporting-cms-actions";
import type { UserRole } from "@/lib/auth-guard";
import { THEME_IDS, THEME_META, type ThemeId } from "@/lib/themes";
import { SITE_SETTING_PLACEHOLDER_FIELD_KEYS } from "@/lib/validation/admin-cms";

export interface SiteSettingsRow {
  id: number;
  activeTheme: string;
  companyNameAr: string;
  companyNameEn: string;
  crNumber: string;
  vatNumber: string | null;
  foundedYear: number;
  addressAr: string;
  addressEn: string;
  poBox: string | null;
  postalCode: string | null;
  phone: string;
  whatsapp: string | null;
  fax: string | null;
  email: string;
  workingHoursAr: string | null;
  workingHoursEn: string | null;
  googleMapsUrl: string | null;
  mapLat: string | null;
  mapLng: string | null;
  socialLinks: SocialLinks;
  kpiOverrides: KpiOverrides;
  numeralStyle: string;
  heroTitleAr: string;
  heroTitleEn: string;
  heroSubtitleAr: string | null;
  heroSubtitleEn: string | null;
  logoMediaId: string | null;
  ogImageMediaId: string | null;
  profilePdfMediaId: string | null;
  showRoyalTribute: boolean;
  showNewsSection: boolean;
  showFleetSection: boolean;
  showGallerySection: boolean;
  showProjectValues: boolean;
  showAdminNavLink: boolean;
  placeholderFields: string[];
}

export function SettingsManager({
  locale,
  role,
  settings,
  mediaOptions,
  pdfOptions,
}: {
  locale: AdminLocale;
  role: UserRole;
  settings: SiteSettingsRow;
  mediaOptions: PublicMediaOption[];
  pdfOptions: PublicMediaOption[];
}) {
  const router = useRouter();
  const isAr = locale === "ar";
  const isAdmin = role === "admin";
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [activeTheme, setActiveTheme] = useState<ThemeId>(
    (THEME_IDS.includes(settings.activeTheme as ThemeId)
      ? settings.activeTheme
      : "design-1") as ThemeId,
  );
  const [companyNameAr, setCompanyNameAr] = useState(settings.companyNameAr);
  const [companyNameEn, setCompanyNameEn] = useState(settings.companyNameEn);
  const [crNumber, setCrNumber] = useState(settings.crNumber);
  const [vatNumber, setVatNumber] = useState(settings.vatNumber ?? "");
  const [foundedYear, setFoundedYear] = useState(String(settings.foundedYear));
  const [addressAr, setAddressAr] = useState(settings.addressAr);
  const [addressEn, setAddressEn] = useState(settings.addressEn);
  const [poBox, setPoBox] = useState(settings.poBox ?? "");
  const [postalCode, setPostalCode] = useState(settings.postalCode ?? "");
  const [phone, setPhone] = useState(settings.phone);
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp ?? "");
  const [fax, setFax] = useState(settings.fax ?? "");
  const [email, setEmail] = useState(settings.email);
  const [workingHoursAr, setWorkingHoursAr] = useState(settings.workingHoursAr ?? "");
  const [workingHoursEn, setWorkingHoursEn] = useState(settings.workingHoursEn ?? "");
  const [googleMapsUrl, setGoogleMapsUrl] = useState(settings.googleMapsUrl ?? "");
  const [mapLat, setMapLat] = useState(settings.mapLat ?? "");
  const [mapLng, setMapLng] = useState(settings.mapLng ?? "");

  const [instagram, setInstagram] = useState(settings.socialLinks?.instagram ?? "");
  const [linkedin, setLinkedin] = useState(settings.socialLinks?.linkedin ?? "");
  const [xUrl, setXUrl] = useState(settings.socialLinks?.x ?? "");

  const [kpiYears, setKpiYears] = useState(
    settings.kpiOverrides?.yearsInBusiness !== undefined
      ? String(settings.kpiOverrides.yearsInBusiness)
      : "",
  );
  const [kpiProjects, setKpiProjects] = useState(
    settings.kpiOverrides?.publishedProjects !== undefined
      ? String(settings.kpiOverrides.publishedProjects)
      : "",
  );
  const [kpiGovernorates, setKpiGovernorates] = useState(
    settings.kpiOverrides?.governoratesServed !== undefined
      ? String(settings.kpiOverrides.governoratesServed)
      : "",
  );
  const [kpiClients, setKpiClients] = useState(
    settings.kpiOverrides?.clientEntities !== undefined
      ? String(settings.kpiOverrides.clientEntities)
      : "",
  );
  const [kpiFleet, setKpiFleet] = useState(
    settings.kpiOverrides?.fleetUnits !== undefined ? String(settings.kpiOverrides.fleetUnits) : "",
  );

  const [numeralStyle, setNumeralStyle] = useState<"western" | "arabic_indic">(
    settings.numeralStyle === "arabic_indic" ? "arabic_indic" : "western",
  );
  const [heroTitleAr, setHeroTitleAr] = useState(settings.heroTitleAr);
  const [heroTitleEn, setHeroTitleEn] = useState(settings.heroTitleEn);
  const [heroSubtitleAr, setHeroSubtitleAr] = useState(settings.heroSubtitleAr ?? "");
  const [heroSubtitleEn, setHeroSubtitleEn] = useState(settings.heroSubtitleEn ?? "");
  const [logoMediaId, setLogoMediaId] = useState(settings.logoMediaId ?? "");
  const [ogImageMediaId, setOgImageMediaId] = useState(settings.ogImageMediaId ?? "");
  const [profilePdfMediaId, setProfilePdfMediaId] = useState(settings.profilePdfMediaId ?? "");

  const [showRoyalTribute, setShowRoyalTribute] = useState(settings.showRoyalTribute);
  const [showNewsSection, setShowNewsSection] = useState(settings.showNewsSection);
  const [showFleetSection, setShowFleetSection] = useState(settings.showFleetSection);
  const [showGallerySection, setShowGallerySection] = useState(settings.showGallerySection);
  const [showProjectValues, setShowProjectValues] = useState(settings.showProjectValues);
  const [showAdminNavLink, setShowAdminNavLink] = useState(settings.showAdminNavLink);

  const [placeholderFields, setPlaceholderFields] = useState<string[]>(
    settings.placeholderFields ?? [],
  );

  const togglePlaceholderField = (key: string) => {
    setPlaceholderFields((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  const handleQuickThemeSwitch = (themeId: ThemeId) => {
    if (!isAdmin) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await switchThemeAction(themeId);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setActiveTheme(themeId);
      setSuccessMsg(
        isAr
          ? `تم التبديل الفوري إلى التصميم (${themeId}).`
          : `Switched active theme to ${themeId}.`,
      );
      router.refresh();
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const payload = {
      activeTheme,
      companyNameAr,
      companyNameEn,
      crNumber,
      vatNumber: vatNumber || null,
      foundedYear: Number(foundedYear) || 2000,
      addressAr,
      addressEn,
      poBox: poBox || null,
      postalCode: postalCode || null,
      phone,
      whatsapp: whatsapp || null,
      fax: fax || null,
      email,
      workingHoursAr: workingHoursAr || null,
      workingHoursEn: workingHoursEn || null,
      googleMapsUrl: googleMapsUrl || null,
      mapLat: mapLat || null,
      mapLng: mapLng || null,
      socialLinks: {
        instagram: instagram || undefined,
        linkedin: linkedin || undefined,
        x: xUrl || undefined,
      },
      kpiOverrides: {
        yearsInBusiness: kpiYears === "" ? undefined : Number(kpiYears),
        publishedProjects: kpiProjects === "" ? undefined : Number(kpiProjects),
        governoratesServed: kpiGovernorates === "" ? undefined : Number(kpiGovernorates),
        clientEntities: kpiClients === "" ? undefined : Number(kpiClients),
        fleetUnits: kpiFleet === "" ? undefined : Number(kpiFleet),
      },
      numeralStyle,
      heroTitleAr,
      heroTitleEn,
      heroSubtitleAr: heroSubtitleAr || null,
      heroSubtitleEn: heroSubtitleEn || null,
      logoMediaId: logoMediaId || null,
      ogImageMediaId: ogImageMediaId || null,
      profilePdfMediaId: profilePdfMediaId || null,
      showRoyalTribute,
      showNewsSection,
      showFleetSection,
      showGallerySection,
      showProjectValues,
      showAdminNavLink,
      placeholderFields: placeholderFields.filter(
        (k): k is (typeof SITE_SETTING_PLACEHOLDER_FIELD_KEYS)[number] =>
          (SITE_SETTING_PLACEHOLDER_FIELD_KEYS as readonly string[]).includes(k),
      ),
    };

    startTransition(async () => {
      const res = await updateSiteSettingsAction(payload);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم حفظ إعدادات الموقع بنجاح." : "Site settings saved successfully.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isAr ? "إعدادات الموقع والتصميم" : "Site Settings & Theme"}
          </h1>
          <p className="text-sm text-slate-500">
            {isAr
              ? "إدارة بيانات المؤسسة، مفاتيح العرض، وتبديل التصميم العام بضغطة واحدة."
              : "Manage company profile, visibility flags, and 1-click public theme switching."}
          </p>
        </div>
        {!isAdmin ? (
          <Badge variant="secondary" className="gap-1.5" data-testid="settings-readonly-badge">
            <Lock className="h-3.5 w-3.5" />
            {isAr ? "عرض فقط (محرر)" : "Read-Only (Editor)"}
          </Badge>
        ) : null}
      </div>

      {errorMsg ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      ) : null}
      {successMsg ? (
        <Alert>
          <AlertDescription>{successMsg}</AlertDescription>
        </Alert>
      ) : null}

      {/* 1-Click Theme Switcher */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Palette className="h-4 w-4" />
            {isAr ? "مبدّل التصميم الفوري (Design 1 – 4)" : "1-Click Theme Switcher (Design 1 – 4)"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {THEME_IDS.map((themeId) => {
              const meta = THEME_META[themeId];
              const selected = activeTheme === themeId;
              return (
                <button
                  key={themeId}
                  type="button"
                  disabled={!isAdmin || isPending}
                  onClick={() => handleQuickThemeSwitch(themeId)}
                  data-testid={`theme-switch-${themeId}`}
                  className={`flex flex-col items-start rounded-lg border p-4 text-start transition-colors ${
                    selected
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-900 hover:border-slate-400"
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="font-mono text-xs uppercase">{themeId}</span>
                    {selected ? <Check className="h-4 w-4" /> : null}
                  </div>
                  <p className="mt-2 text-sm font-bold">{isAr ? meta.labelAr : meta.labelEn}</p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Company & Registration */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {isAr ? "بيانات المؤسسة والتواصل" : "Company Identity & Contact Details"}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <Label>{isAr ? "الاسم القانوني (عربي)" : "Legal Name (AR)"}</Label>
              <Input
                value={companyNameAr}
                onChange={(e) => setCompanyNameAr(e.target.value)}
                disabled={!isAdmin}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "الاسم القانوني (إنجليزي)" : "Legal Name (EN)"}</Label>
              <Input
                value={companyNameEn}
                onChange={(e) => setCompanyNameEn(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "السجل التجاري (C.R.)" : "C.R. Number"}</Label>
              <Input
                value={crNumber}
                onChange={(e) => setCrNumber(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "الرقم الضريبي (VAT)" : "VAT Number"}</Label>
              <Input
                value={vatNumber}
                onChange={(e) => setVatNumber(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "سنة التأسيس" : "Founded Year"}</Label>
              <Input
                type="number"
                value={foundedYear}
                onChange={(e) => setFoundedYear(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "نمط الأرقام" : "Numeral Style"}</Label>
              <select
                value={numeralStyle}
                onChange={(e) => setNumeralStyle(e.target.value as "western" | "arabic_indic")}
                disabled={!isAdmin}
                className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm disabled:opacity-60"
              >
                <option value="western">Western (0-9)</option>
                <option value="arabic_indic">Arabic-Indic (٠-٩)</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "العنوان (عربي)" : "Address (AR)"}</Label>
              <Input
                value={addressAr}
                onChange={(e) => setAddressAr(e.target.value)}
                disabled={!isAdmin}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "العنوان (إنجليزي)" : "Address (EN)"}</Label>
              <Input
                value={addressEn}
                onChange={(e) => setAddressEn(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "ص.ب" : "P.O. Box"}</Label>
              <Input
                value={poBox}
                onChange={(e) => setPoBox(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "الرمز البريدي" : "Postal Code"}</Label>
              <Input
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "الهاتف" : "Phone"}</Label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "واتساب" : "WhatsApp"}</Label>
              <Input
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "الفاكس" : "Fax"}</Label>
              <Input
                value={fax}
                onChange={(e) => setFax(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "البريد الإلكتروني الرسمي" : "Official Email"}</Label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "ساعات العمل (عربي)" : "Working Hours (AR)"}</Label>
              <Input
                value={workingHoursAr}
                onChange={(e) => setWorkingHoursAr(e.target.value)}
                disabled={!isAdmin}
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "ساعات العمل (إنجليزي)" : "Working Hours (EN)"}</Label>
              <Input
                value={workingHoursEn}
                onChange={(e) => setWorkingHoursEn(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
              />
            </div>
            <div className="space-y-1 md:col-span-2">
              <Label>{isAr ? "رابط خرائط جوجل (https فقط)" : "Google Maps URL (https only)"}</Label>
              <Input
                value={googleMapsUrl}
                onChange={(e) => setGoogleMapsUrl(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
                placeholder="https://maps.google.com/?q=17.02260,54.09309"
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "خط العرض (Lat)" : "Map Latitude"}</Label>
              <Input
                value={mapLat}
                onChange={(e) => setMapLat(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "خط الطول (Lng)" : "Map Longitude"}</Label>
              <Input
                value={mapLng}
                onChange={(e) => setMapLng(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
              />
            </div>
          </CardContent>
        </Card>

        {/* Hero Copy, Media & Social Links */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {isAr ? "الواجهة الرئيسية والوسائط والروابط" : "Hero Copy, Media & Social Links"}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <Label>{isAr ? "عنوان الواجهة (عربي)" : "Hero Title (AR)"}</Label>
              <Input
                value={heroTitleAr}
                onChange={(e) => setHeroTitleAr(e.target.value)}
                disabled={!isAdmin}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "عنوان الواجهة (إنجليزي)" : "Hero Title (EN)"}</Label>
              <Input
                value={heroTitleEn}
                onChange={(e) => setHeroTitleEn(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "النص الفرعي للواجهة (عربي)" : "Hero Subtitle (AR)"}</Label>
              <textarea
                value={heroSubtitleAr}
                onChange={(e) => setHeroSubtitleAr(e.target.value)}
                disabled={!isAdmin}
                rows={2}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm disabled:opacity-60"
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "النص الفرعي للواجهة (إنجليزي)" : "Hero Subtitle (EN)"}</Label>
              <textarea
                value={heroSubtitleEn}
                onChange={(e) => setHeroSubtitleEn(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
                rows={2}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm disabled:opacity-60"
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "الشعار (وسيط عام)" : "Logo (Public Media)"}</Label>
              <select
                value={logoMediaId}
                onChange={(e) => setLogoMediaId(e.target.value)}
                disabled={!isAdmin}
                className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm disabled:opacity-60"
              >
                <option value="">{isAr ? "— بدون —" : "— None —"}</option>
                {mediaOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "صورة المشاركة OG (وسيط عام)" : "OG Image (Public Media)"}</Label>
              <select
                value={ogImageMediaId}
                onChange={(e) => setOgImageMediaId(e.target.value)}
                disabled={!isAdmin}
                className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm disabled:opacity-60"
              >
                <option value="">{isAr ? "— بدون —" : "— None —"}</option>
                {mediaOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1 md:col-span-2">
              <Label>
                {isAr
                  ? "ملف التعريف PDF (وسيط عام فقط)"
                  : "Company Profile PDF (Public Media Only)"}
              </Label>
              <select
                value={profilePdfMediaId}
                onChange={(e) => setProfilePdfMediaId(e.target.value)}
                disabled={!isAdmin}
                className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm disabled:opacity-60"
              >
                <option value="">{isAr ? "— بدون —" : "— None —"}</option>
                {pdfOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Instagram (https)</Label>
              <Input
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
                placeholder="https://instagram.com/..."
              />
            </div>
            <div className="space-y-1">
              <Label>LinkedIn (https)</Label>
              <Input
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
                placeholder="https://linkedin.com/company/..."
              />
            </div>
            <div className="space-y-1">
              <Label>X / Twitter (https)</Label>
              <Input
                value={xUrl}
                onChange={(e) => setXUrl(e.target.value)}
                disabled={!isAdmin}
                dir="ltr"
                placeholder="https://x.com/..."
              />
            </div>
          </CardContent>
        </Card>

        {/* Feature Flags & KPI Overrides */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {isAr ? "مفاتيح العرض وتخصيص المؤشرات (KPIs)" : "Feature Flags & KPI Overrides"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  checked: showRoyalTribute,
                  onChange: setShowRoyalTribute,
                  labelAr: "إظهار قسم النهضة العُمانية",
                  labelEn: "Show Royal Tribute",
                },
                {
                  checked: showNewsSection,
                  onChange: setShowNewsSection,
                  labelAr: "إظهار قسم الأخبار",
                  labelEn: "Show News Section",
                },
                {
                  checked: showFleetSection,
                  onChange: setShowFleetSection,
                  labelAr: "إظهار قسم المعدات والأسطول",
                  labelEn: "Show Fleet Section",
                },
                {
                  checked: showGallerySection,
                  onChange: setShowGallerySection,
                  labelAr: "إظهار معرض الصور",
                  labelEn: "Show Gallery Section",
                },
                {
                  checked: showProjectValues,
                  onChange: setShowProjectValues,
                  labelAr: "إظهار قيم العقود (ر.ع)",
                  labelEn: "Show Project Values (OMR)",
                },
                {
                  checked: showAdminNavLink,
                  onChange: setShowAdminNavLink,
                  labelAr: "إظهار رابط الإدارة في الشريط العلوي",
                  labelEn: "Show Admin Link in Public Nav",
                },
              ].map((flag) => (
                <label
                  key={flag.labelEn}
                  className="flex items-center gap-2 text-sm text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={flag.checked}
                    onChange={(e) => flag.onChange(e.target.checked)}
                    disabled={!isAdmin}
                  />
                  <span>{isAr ? flag.labelAr : flag.labelEn}</span>
                </label>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="space-y-1">
                <Label>{isAr ? "سنوات الخبرة (اختياري)" : "Years Override"}</Label>
                <Input
                  type="number"
                  min={0}
                  value={kpiYears}
                  onChange={(e) => setKpiYears(e.target.value)}
                  disabled={!isAdmin}
                  dir="ltr"
                  placeholder="Auto"
                />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "عدد المشاريع (اختياري)" : "Projects Override"}</Label>
                <Input
                  type="number"
                  min={0}
                  value={kpiProjects}
                  onChange={(e) => setKpiProjects(e.target.value)}
                  disabled={!isAdmin}
                  dir="ltr"
                  placeholder="Auto"
                />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "المحافظات (اختياري)" : "Governorates Override"}</Label>
                <Input
                  type="number"
                  min={0}
                  value={kpiGovernorates}
                  onChange={(e) => setKpiGovernorates(e.target.value)}
                  disabled={!isAdmin}
                  dir="ltr"
                  placeholder="Auto"
                />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "العملاء (اختياري)" : "Clients Override"}</Label>
                <Input
                  type="number"
                  min={0}
                  value={kpiClients}
                  onChange={(e) => setKpiClients(e.target.value)}
                  disabled={!isAdmin}
                  dir="ltr"
                  placeholder="Auto"
                />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "وحدات الأسطول (اختياري)" : "Fleet Override"}</Label>
                <Input
                  type="number"
                  min={0}
                  value={kpiFleet}
                  onChange={(e) => setKpiFleet(e.target.value)}
                  disabled={!isAdmin}
                  dir="ltr"
                  placeholder="Auto"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Placeholder Fields Checklist */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {isAr
                ? "قائمة الحقول المؤقتة (Placeholders Checklist)"
                : "Placeholder Fields Checklist"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {SITE_SETTING_PLACEHOLDER_FIELD_KEYS.map((key) => (
                <label
                  key={key}
                  className="flex items-center gap-2 font-mono text-xs text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={placeholderFields.includes(key)}
                    onChange={() => togglePlaceholderField(key)}
                    disabled={!isAdmin}
                  />
                  <span>{key}</span>
                </label>
              ))}
            </div>
          </CardContent>
        </Card>

        {isAdmin ? (
          <div className="flex justify-end">
            <Button type="submit" disabled={isPending} data-testid="settings-save-btn">
              <Save className="h-4 w-4" />
              {isAr ? "حفظ جميع الإعدادات" : "Save All Settings"}
            </Button>
          </div>
        ) : null}
      </form>
    </div>
  );
}
