"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { TurnstileWidget } from "@/components/contact/turnstile-widget";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { PublicServiceDTO } from "@/lib/queries/public";
import {
  INQUIRY_FIELD_LIMITS,
  inquiryFormSchema,
  MAX_CV_SIZE_BYTES,
  type InquiryFormValues,
} from "@/lib/validation/inquiry";

export interface InquiryFormProps {
  locale: AppLocale;
  services: PublicServiceDTO[];
  turnstileSiteKey: string;
}

interface InquiryApiErrorBody {
  error?: string;
  code?: string;
  fieldErrors?: Record<string, string>;
}

const TABS: Array<InquiryFormValues["inquiryType"]> = ["quote", "vendor", "career"];

export function InquiryForm({ locale, services, turnstileSiteKey }: InquiryFormProps) {
  const tInquiry = useTranslations("inquiry");
  const tErrors = useTranslations("errors");
  const tContact = useTranslations("contact");

  const [activeTab, setActiveTab] = useState<InquiryFormValues["inquiryType"]>("quote");
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [cvInputKey, setCvInputKey] = useState<number>(0);
  const [cvError, setCvError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string>("");
  const [turnstileResetNonce, setTurnstileResetNonce] = useState<number>(0);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InquiryFormValues>({
    resolver: zodResolver(inquiryFormSchema),
    defaultValues: {
      inquiryType: "quote",
      fullName: "",
      companyName: "",
      phone: "",
      email: "",
      serviceId: "",
      subjectOrCategory: "",
      message: "",
      consentAccepted: false,
    },
  });

  const handleTurnstileToken = useCallback((token: string) => {
    setTurnstileToken(token);
    if (token) {
      setSubmitError(null);
    }
  }, []);

  const handleTurnstileError = useCallback(() => {
    setSubmitError(tErrors("turnstileFailed"));
  }, [tErrors]);

  const handleTabChange = (tab: InquiryFormValues["inquiryType"]) => {
    setActiveTab(tab);
    setValue("inquiryType", tab, { shouldValidate: false });
    setSubmittedNotice(null);
    setSubmitError(null);
    setCvError(null);
    if (tab !== "career") {
      setCvFile(null);
      setCvInputKey((prev) => prev + 1);
    }
  };

  /** Arrow keys move between tabs; "next" is to the left in Arabic. */
  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const forward = locale === "ar" ? "ArrowLeft" : "ArrowRight";
    const backward = locale === "ar" ? "ArrowRight" : "ArrowLeft";
    if (event.key !== forward && event.key !== backward) return;
    event.preventDefault();
    const step = event.key === forward ? 1 : TABS.length - 1;
    const next = TABS[(TABS.indexOf(activeTab) + step) % TABS.length]!;
    handleTabChange(next);
    document.getElementById(`inquiry-tab-${next}`)?.focus();
  };

  const handleCvChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setCvError(null);
    setSubmitError(null);
    if (!file) {
      setCvFile(null);
      return;
    }

    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setCvFile(null);
      setCvError(tErrors("invalidFileType"));
      return;
    }

    if (file.size > MAX_CV_SIZE_BYTES) {
      setCvFile(null);
      setCvError(tErrors("fileTooLarge"));
      return;
    }

    setCvFile(file);
  };

  const resolveErrorText = (code?: string) => {
    if (!code) return null;
    if (code === "contactMethodRequired") return tContact("contactMethodRequired");
    if (
      code === "required" ||
      code === "invalidEmail" ||
      code === "invalidPhone" ||
      code === "consentRequired" ||
      code === "fieldTooLong"
    ) {
      return tErrors(code);
    }
    return tErrors("genericError");
  };

  const mapServerErrorMessage = (status: number, body: InquiryApiErrorBody | null): string => {
    const code = body?.code;
    if (status === 429 || code === "RATE_LIMITED") {
      return tErrors("rateLimited");
    }
    if (code === "TURNSTILE_FAILED" || code === "TURNSTILE_MISCONFIGURED") {
      return tErrors("turnstileFailed");
    }
    if (code === "CONSENT_REQUIRED") {
      return tErrors("consentRequired");
    }
    if (status === 413 || code === "FILE_TOO_LARGE" || code === "PAYLOAD_TOO_LARGE") {
      return tErrors("fileTooLarge");
    }
    if (code === "INVALID_PDF_MAGIC" || code === "EMPTY_FILE" || code === "UNEXPECTED_ATTACHMENT") {
      return tErrors("invalidFileType");
    }
    if (code === "VALIDATION_ERROR" && body?.fieldErrors) {
      const firstCode = Object.values(body.fieldErrors)[0];
      return resolveErrorText(firstCode) ?? tErrors("genericError");
    }
    return tErrors("genericError");
  };

  const onSubmit = async (values: InquiryFormValues) => {
    setSubmittedNotice(null);
    setSubmitError(null);

    if (values.inquiryType === "career" && cvError) {
      return;
    }

    if (!turnstileToken.trim()) {
      setSubmitError(tErrors("turnstileFailed"));
      return;
    }

    const formData = new FormData();
    formData.set("inquiryType", values.inquiryType);
    formData.set("locale", locale);
    formData.set("fullName", values.fullName.trim());
    if (values.companyName?.trim()) {
      formData.set("companyName", values.companyName.trim());
    }
    if (values.phone?.trim()) {
      formData.set("phone", values.phone.trim());
    }
    if (values.email?.trim()) {
      formData.set("email", values.email.trim());
    }
    if (values.inquiryType === "quote" && values.serviceId?.trim()) {
      formData.set("serviceId", values.serviceId.trim());
    }
    if (values.subjectOrCategory?.trim()) {
      formData.set("subjectOrCategory", values.subjectOrCategory.trim());
    }
    formData.set("message", values.message.trim());
    formData.set("consentAccepted", values.consentAccepted ? "true" : "false");
    formData.set("turnstileToken", turnstileToken.trim());

    if (values.inquiryType === "career" && cvFile) {
      formData.set("cv", cvFile, cvFile.name);
    }

    try {
      const response = await fetch("/api/inquiries", {
        method: "POST",
        body: formData,
      });

      const body = (await response.json().catch(() => null)) as InquiryApiErrorBody | null;

      if (!response.ok) {
        setSubmitError(mapServerErrorMessage(response.status, body));
        setTurnstileResetNonce((prev) => prev + 1);
        return;
      }

      setSubmittedNotice(tInquiry("successMessage"));
      reset({
        inquiryType: values.inquiryType,
        fullName: "",
        companyName: "",
        phone: "",
        email: "",
        serviceId: "",
        subjectOrCategory: "",
        message: "",
        consentAccepted: false,
      });
      setCvFile(null);
      setCvError(null);
      setCvInputKey((prev) => prev + 1);
      setTurnstileResetNonce((prev) => prev + 1);
    } catch {
      setSubmitError(tErrors("genericError"));
      setTurnstileResetNonce((prev) => prev + 1);
    }
  };

  return (
    <div
      className="border border-line bg-surface p-6 md:p-8"
      style={{ borderRadius: "var(--theme-radius)" }}
      data-testid="contact-inquiry-form"
    >
      <h2 className="font-display text-2xl font-bold text-ink">{tContact("formTitle")}</h2>

      {/* 3-Tab Selector: Quote / Vendor / Career */}
      <div
        role="tablist"
        aria-label={tContact("formTitle")}
        className="mt-6 flex flex-wrap gap-2 border-b border-line pb-4"
      >
        {TABS.map((tab) => {
          const selected = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              id={`inquiry-tab-${tab}`}
              aria-selected={selected}
              aria-controls="inquiry-panel"
              tabIndex={selected ? 0 : -1}
              onKeyDown={handleTabKeyDown}
              data-testid={`inquiry-tab-${tab}`}
              onClick={() => handleTabChange(tab)}
              className={`min-h-11 border px-4 py-2 text-sm font-semibold transition-colors ${
                selected
                  ? "border-accent bg-accent text-on-accent"
                  : "border-line bg-paper text-ink hover:border-accent"
              }`}
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              {tInquiry(`tabs.${tab}`)}
            </button>
          );
        })}
      </div>

      {submittedNotice ? (
        <div
          role="status"
          data-testid="inquiry-success-banner"
          className="mt-6 border-s-4 border-accent bg-surface-alt p-4 text-sm text-ink"
        >
          <p className="font-bold">{tInquiry("successTitle")}</p>
          <p className="mt-1 text-ink-muted">{submittedNotice}</p>
        </div>
      ) : null}

      {submitError ? (
        <div
          role="alert"
          data-testid="inquiry-error-banner"
          className="mt-6 border-s-4 border-red-700 bg-red-50 p-4 text-sm font-medium text-red-900"
        >
          {submitError}
        </div>
      ) : null}

      <form
        id="inquiry-panel"
        aria-labelledby={`inquiry-tab-${activeTab}`}
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="mt-6 grid gap-5 sm:grid-cols-2"
      >
        <div className="space-y-1.5">
          <label htmlFor="inquiry-fullName" className="block text-sm font-semibold text-ink">
            {tInquiry("labels.fullName")} *
          </label>
          <input
            id="inquiry-fullName"
            type="text"
            autoComplete="name"
            maxLength={INQUIRY_FIELD_LIMITS.fullNameMax}
            {...register("fullName")}
            aria-invalid={errors.fullName ? true : undefined}
            aria-describedby={errors.fullName ? "inquiry-fullName-error" : undefined}
            className="min-h-11 w-full border border-line bg-field px-3.5 py-2 text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          />
          {errors.fullName ? (
            <p id="inquiry-fullName-error" className="text-xs font-medium text-red-700">
              {resolveErrorText(errors.fullName.message)}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="inquiry-companyName" className="block text-sm font-semibold text-ink">
            {tInquiry("labels.companyName")}
          </label>
          <input
            id="inquiry-companyName"
            type="text"
            autoComplete="organization"
            maxLength={INQUIRY_FIELD_LIMITS.companyNameMax}
            {...register("companyName")}
            aria-invalid={errors.companyName ? true : undefined}
            aria-describedby={errors.companyName ? "inquiry-companyName-error" : undefined}
            className="min-h-11 w-full border border-line bg-field px-3.5 py-2 text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          />
          {errors.companyName ? (
            <p id="inquiry-companyName-error" className="text-xs font-medium text-red-700">
              {resolveErrorText(errors.companyName.message)}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="inquiry-phone" className="block text-sm font-semibold text-ink">
            {tInquiry("labels.phone")}
          </label>
          <input
            id="inquiry-phone"
            type="tel"
            dir="ltr"
            autoComplete="tel"
            placeholder="+968 9XXXXXXX"
            maxLength={INQUIRY_FIELD_LIMITS.phoneMax}
            {...register("phone")}
            aria-invalid={errors.phone ? true : undefined}
            aria-describedby={errors.phone ? "inquiry-phone-error" : undefined}
            className="min-h-11 w-full border border-line bg-field px-3.5 py-2 text-start text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          />
          {errors.phone ? (
            <p id="inquiry-phone-error" className="text-xs font-medium text-red-700">
              {resolveErrorText(errors.phone.message)}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="inquiry-email" className="block text-sm font-semibold text-ink">
            {tInquiry("labels.email")}
          </label>
          <input
            id="inquiry-email"
            type="email"
            dir="ltr"
            autoComplete="email"
            placeholder="name@example.com"
            maxLength={INQUIRY_FIELD_LIMITS.emailMax}
            {...register("email")}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "inquiry-email-error" : undefined}
            className="min-h-11 w-full border border-line bg-field px-3.5 py-2 text-start text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          />
          {errors.email ? (
            <p id="inquiry-email-error" className="text-xs font-medium text-red-700">
              {resolveErrorText(errors.email.message)}
            </p>
          ) : null}
        </div>

        {activeTab === "quote" && services.length > 0 ? (
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="inquiry-service" className="block text-sm font-semibold text-ink">
              {tInquiry("labels.service")}
            </label>
            <select
              id="inquiry-service"
              {...register("serviceId")}
              className="min-h-11 w-full border border-line bg-field px-3.5 py-2 text-sm text-ink"
              style={{ borderRadius: "var(--theme-radius)" }}
            >
              <option value="">—</option>
              {services.map((service) => (
                <option key={service.id} value={service.id}>
                  {locale === "ar" ? service.titleAr : service.titleEn}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="inquiry-subject" className="block text-sm font-semibold text-ink">
            {tInquiry("labels.subject")}
          </label>
          <input
            id="inquiry-subject"
            type="text"
            maxLength={INQUIRY_FIELD_LIMITS.subjectOrCategoryMax}
            {...register("subjectOrCategory")}
            aria-invalid={errors.subjectOrCategory ? true : undefined}
            aria-describedby={errors.subjectOrCategory ? "inquiry-subject-error" : undefined}
            className="min-h-11 w-full border border-line bg-field px-3.5 py-2 text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          />
          {errors.subjectOrCategory ? (
            <p id="inquiry-subject-error" className="text-xs font-medium text-red-700">
              {resolveErrorText(errors.subjectOrCategory.message)}
            </p>
          ) : null}
        </div>

        {activeTab === "career" ? (
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="inquiry-cv" className="block text-sm font-semibold text-ink">
              {tInquiry("labels.cvUpload")}
            </label>
            <input
              key={cvInputKey}
              id="inquiry-cv"
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleCvChange}
              aria-invalid={cvError ? true : undefined}
              aria-describedby={cvError ? "inquiry-cv-hint inquiry-cv-error" : "inquiry-cv-hint"}
              data-testid="career-cv-input"
              className="block w-full border border-line bg-field px-3 py-2 text-sm text-ink file:me-3 file:border-0 file:bg-brand file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-on-brand"
              style={{ borderRadius: "var(--theme-radius)" }}
            />
            <p id="inquiry-cv-hint" className="text-xs text-ink-muted">
              {cvFile
                ? `${cvFile.name} (${Math.ceil(cvFile.size / 1024)} KB)`
                : tInquiry("labels.cvHint")}
            </p>
            {cvError ? (
              <p
                id="inquiry-cv-error"
                data-testid="career-cv-error"
                className="text-xs font-medium text-red-700"
              >
                {cvError}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="inquiry-message" className="block text-sm font-semibold text-ink">
            {tInquiry("labels.message")} *
          </label>
          <textarea
            id="inquiry-message"
            rows={5}
            maxLength={INQUIRY_FIELD_LIMITS.messageMax}
            {...register("message")}
            aria-invalid={errors.message ? true : undefined}
            aria-describedby={errors.message ? "inquiry-message-error" : undefined}
            className="w-full border border-line bg-field px-3.5 py-2.5 text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          />
          {errors.message ? (
            <p id="inquiry-message-error" className="text-xs font-medium text-red-700">
              {resolveErrorText(errors.message.message)}
            </p>
          ) : null}
        </div>

        {/* Explicit Oman PDPL Cross-Border Consent Checkbox (unchecked by default) */}
        <div className="space-y-1.5 sm:col-span-2">
          <label className="flex items-start gap-3 text-xs leading-relaxed text-ink-muted">
            <input
              type="checkbox"
              {...register("consentAccepted")}
              aria-invalid={errors.consentAccepted ? true : undefined}
              aria-describedby={errors.consentAccepted ? "inquiry-consent-error" : undefined}
              data-testid="pdpl-consent-checkbox"
              className="mt-1 h-4 w-4 shrink-0 accent-brand"
            />
            <span>
              {tInquiry("pdplConsent")}{" "}
              <Link
                href="/privacy"
                className="font-semibold text-ink underline underline-offset-4 hover:text-accent-text"
              >
                {tInquiry("pdplPrivacyLink")}
              </Link>
              .
            </span>
          </label>
          {errors.consentAccepted ? (
            <p
              id="inquiry-consent-error"
              data-testid="pdpl-consent-error"
              className="text-xs font-medium text-red-700"
            >
              {resolveErrorText(errors.consentAccepted.message)}
            </p>
          ) : null}
        </div>

        {/* Cloudflare Turnstile Anti-Spam Verification */}
        <div className="space-y-1.5 sm:col-span-2">
          <TurnstileWidget
            siteKey={turnstileSiteKey}
            locale={locale}
            resetNonce={turnstileResetNonce}
            onToken={handleTurnstileToken}
            onError={handleTurnstileError}
          />
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={isSubmitting}
            data-testid="inquiry-submit-btn"
            className="inline-flex min-h-12 items-center bg-accent px-6 py-3 text-sm font-bold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-60"
            style={{ borderRadius: "var(--theme-radius)" }}
          >
            {isSubmitting ? tInquiry("labels.submitting") : tInquiry("labels.submit")}
          </button>
        </div>
      </form>
    </div>
  );
}
