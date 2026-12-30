import { z } from "zod";

// Disable Zod v4 JIT Function("") probe so strict production CSP without 'unsafe-eval' never fires a violation.
z.config({ jitless: true });

export const MAX_CV_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB cap for server-proxied uploads
export const PDPL_CONSENT_VERSION = "v1.1";

export const INQUIRY_FIELD_LIMITS = {
  fullNameMin: 2,
  fullNameMax: 120,
  companyNameMax: 160,
  phoneMax: 40,
  emailMax: 160,
  serviceIdMax: 36,
  subjectOrCategoryMax: 180,
  messageMin: 10,
  messageMax: 4000,
  turnstileTokenMax: 2048,
} as const;

/** Converts Arabic-Indic (٠-٩) and Persian (۰-۹) digits, as typed on Arabic keyboards, to 0-9. */
export function normalizeDigits(value: string): string {
  return value.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) & 0xf));
}

const PHONE_REGEX = /^[+\d][\d\s\-()]{5,39}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const optionalPhoneSchema = z
  .string()
  .trim()
  .max(INQUIRY_FIELD_LIMITS.phoneMax, "invalidPhone")
  .transform(normalizeDigits)
  .refine((v) => v === "" || PHONE_REGEX.test(v), "invalidPhone")
  .optional()
  .transform((v) => (v ? v : undefined));

const optionalEmailSchema = z
  .string()
  .trim()
  .max(INQUIRY_FIELD_LIMITS.emailMax, "invalidEmail")
  .refine((v) => v === "" || EMAIL_REGEX.test(v), "invalidEmail")
  .optional()
  .transform((v) => (v ? v : undefined));

const optionalUuidSchema = z
  .string()
  .trim()
  .max(INQUIRY_FIELD_LIMITS.serviceIdMax, "required")
  .refine((v) => v === "" || z.string().uuid().safeParse(v).success, "invalidService")
  .optional()
  .transform((v) => (v ? v : undefined));

export const inquiryFormSchema = z
  .object({
    inquiryType: z.enum(["quote", "vendor", "career"]),
    fullName: z
      .string()
      .trim()
      .min(INQUIRY_FIELD_LIMITS.fullNameMin, "required")
      .max(INQUIRY_FIELD_LIMITS.fullNameMax, "fieldTooLong"),
    companyName: z
      .string()
      .trim()
      .max(INQUIRY_FIELD_LIMITS.companyNameMax, "fieldTooLong")
      .optional(),
    phone: z
      .string()
      .trim()
      .max(INQUIRY_FIELD_LIMITS.phoneMax, "invalidPhone")
      .transform(normalizeDigits)
      .refine((v) => v === "" || PHONE_REGEX.test(v), "invalidPhone")
      .optional(),
    email: z
      .string()
      .trim()
      .max(INQUIRY_FIELD_LIMITS.emailMax, "invalidEmail")
      .refine((v) => v === "" || EMAIL_REGEX.test(v), "invalidEmail")
      .optional(),
    serviceId: z.string().trim().max(INQUIRY_FIELD_LIMITS.serviceIdMax).optional(),
    subjectOrCategory: z
      .string()
      .trim()
      .max(INQUIRY_FIELD_LIMITS.subjectOrCategoryMax, "fieldTooLong")
      .optional(),
    message: z
      .string()
      .trim()
      .min(INQUIRY_FIELD_LIMITS.messageMin, "required")
      .max(INQUIRY_FIELD_LIMITS.messageMax, "fieldTooLong"),
    consentAccepted: z.boolean().refine((val) => val === true, {
      message: "consentRequired",
    }),
  })
  .refine((data) => Boolean(data.phone?.trim() || data.email?.trim()), {
    path: ["phone"],
    message: "contactMethodRequired",
  });

export type InquiryFormValues = z.infer<typeof inquiryFormSchema>;

export const inquiryApiPayloadSchema = z
  .object({
    inquiryType: z.enum(["quote", "vendor", "career", "general"]),
    locale: z.enum(["ar", "en"]).default("ar"),
    fullName: z
      .string()
      .trim()
      .min(INQUIRY_FIELD_LIMITS.fullNameMin, "required")
      .max(INQUIRY_FIELD_LIMITS.fullNameMax, "fieldTooLong"),
    companyName: z
      .string()
      .trim()
      .max(INQUIRY_FIELD_LIMITS.companyNameMax, "fieldTooLong")
      .optional()
      .transform((v) => (v ? v : undefined)),
    phone: optionalPhoneSchema,
    email: optionalEmailSchema,
    serviceId: optionalUuidSchema,
    subjectOrCategory: z
      .string()
      .trim()
      .max(INQUIRY_FIELD_LIMITS.subjectOrCategoryMax, "fieldTooLong")
      .optional()
      .transform((v) => (v ? v : undefined)),
    message: z
      .string()
      .trim()
      .min(INQUIRY_FIELD_LIMITS.messageMin, "required")
      .max(INQUIRY_FIELD_LIMITS.messageMax, "fieldTooLong"),
    consentAccepted: z.literal(true, {
      message: "consentRequired",
    }),
  })
  .strict()
  .refine((data) => Boolean(data.phone || data.email), {
    path: ["phone"],
    message: "contactMethodRequired",
  });

export type InquiryApiPayload = z.infer<typeof inquiryApiPayloadSchema>;
