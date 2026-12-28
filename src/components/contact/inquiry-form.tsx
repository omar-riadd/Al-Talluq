"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { PublicServiceDTO } from "@/lib/queries/public";
import {
  inquiryFormSchema,
  MAX_CV_SIZE_BYTES,
  type InquiryFormValues,
} from "@/lib/validation/inquiry";

export interface InquiryFormProps {
  locale: AppLocale;
  services: PublicServiceDTO[];
}

const TABS: Array<InquiryFormValues["inquiryType"]> = ["quote", "vendor", "career"];

export function InquiryForm({ locale, services }: InquiryFormProps) {
  const tInquiry = useTranslations("inquiry");
  const tErrors = useTranslations("errors");
  const tContact = useTranslations("contact");

  const [activeTab, setActiveTab] = useState<InquiryFormValues["inquiryType"]>("quote");
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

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

  const handleTabChange = (tab: InquiryFormValues["inquiryType"]) => {
    setActiveTab(tab);
    setValue("inquiryType", tab, { shouldValidate: false });
    setSubmittedNotice(null);
    setCvError(null);
  };

  const handleCvChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setCvError(null);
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
      code === "consentRequired"
    ) {
      return tErrors(code);
    }
    return tErrors("genericError");
  };

  const onSubmit = async (values: InquiryFormValues) => {
    if (values.inquiryType === "career" && cvError) {
      return;
    }

    // Step 5.1 wires live POST /api/inquiries (Turnstile + PG rate limit + private R2 + Resend).
    setSubmittedNotice(tContact("previewSubmitted"));
    reset({
      ...values,
      fullName: "",
      companyName: "",
      phone: "",
      email: "",
      subjectOrCategory: "",
      message: "",
      consentAccepted: false,
    });
    setCvFile(null);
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
              aria-selected={selected}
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
          className="mt-6 border-s-4 border-accent bg-surface-alt p-4 text-sm text-ink"
        >
          <p className="font-bold">{tInquiry("successTitle")}</p>
          <p className="mt-1 text-ink-muted">{submittedNotice}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="inquiry-fullName" className="block text-sm font-semibold text-ink">
            {tInquiry("labels.fullName")} *
          </label>
          <input
            id="inquiry-fullName"
            type="text"
            autoComplete="name"
            {...register("fullName")}
            className="min-h-11 w-full border border-line bg-field px-3.5 py-2 text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          />
          {errors.fullName ? (
            <p className="text-xs font-medium text-red-700">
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
            {...register("companyName")}
            className="min-h-11 w-full border border-line bg-field px-3.5 py-2 text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          />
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
            {...register("phone")}
            className="min-h-11 w-full border border-line bg-field px-3.5 py-2 text-start text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          />
          {errors.phone ? (
            <p className="text-xs font-medium text-red-700">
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
            {...register("email")}
            className="min-h-11 w-full border border-line bg-field px-3.5 py-2 text-start text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          />
          {errors.email ? (
            <p className="text-xs font-medium text-red-700">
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
            {...register("subjectOrCategory")}
            className="min-h-11 w-full border border-line bg-field px-3.5 py-2 text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          />
        </div>

        {activeTab === "career" ? (
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="inquiry-cv" className="block text-sm font-semibold text-ink">
              {tInquiry("labels.cvUpload")}
            </label>
            <input
              id="inquiry-cv"
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleCvChange}
              data-testid="career-cv-input"
              className="block w-full border border-line bg-field px-3 py-2 text-sm text-ink file:me-3 file:border-0 file:bg-brand file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-on-brand"
              style={{ borderRadius: "var(--theme-radius)" }}
            />
            <p className="text-xs text-ink-muted">
              {cvFile
                ? `${cvFile.name} (${Math.ceil(cvFile.size / 1024)} KB)`
                : tInquiry("labels.cvHint")}
            </p>
            {cvError ? <p className="text-xs font-medium text-red-700">{cvError}</p> : null}
          </div>
        ) : null}

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="inquiry-message" className="block text-sm font-semibold text-ink">
            {tInquiry("labels.message")} *
          </label>
          <textarea
            id="inquiry-message"
            rows={5}
            {...register("message")}
            className="w-full border border-line bg-field px-3.5 py-2.5 text-sm text-ink"
            style={{ borderRadius: "var(--theme-radius)" }}
          />
          {errors.message ? (
            <p className="text-xs font-medium text-red-700">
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
              data-testid="pdpl-consent-checkbox"
              className="mt-1 h-4 w-4 shrink-0 accent-brand"
            />
            <span>
              {tInquiry("pdplConsent")}{" "}
              <Link
                href="/privacy"
                className="font-semibold text-ink underline underline-offset-4 hover:text-accent"
              >
                {tInquiry("pdplPrivacyLink")}
              </Link>
              .
            </span>
          </label>
          {errors.consentAccepted ? (
            <p className="text-xs font-medium text-red-700">
              {resolveErrorText(errors.consentAccepted.message)}
            </p>
          ) : null}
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
