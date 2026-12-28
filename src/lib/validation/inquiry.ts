import { z } from "zod";

export const MAX_CV_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB cap (respects Vercel 4.5 MB body limit)
export const PDPL_CONSENT_VERSION = "v1.0";

export const inquiryFormSchema = z
  .object({
    inquiryType: z.enum(["quote", "vendor", "career"]),
    fullName: z.string().trim().min(2, "required").max(120, "required"),
    companyName: z.string().trim().max(160).optional(),
    phone: z.string().trim().max(40).optional(),
    email: z
      .string()
      .trim()
      .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "invalidEmail")
      .optional(),
    serviceId: z.string().trim().optional(),
    subjectOrCategory: z.string().trim().max(180).optional(),
    message: z.string().trim().min(10, "required").max(4000, "required"),
    consentAccepted: z.boolean().refine((val) => val === true, {
      message: "consentRequired",
    }),
  })
  .refine((data) => Boolean(data.phone?.trim() || data.email?.trim()), {
    path: ["phone"],
    message: "contactMethodRequired",
  });

export type InquiryFormValues = z.infer<typeof inquiryFormSchema>;
