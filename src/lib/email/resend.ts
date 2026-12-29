import { Resend } from "resend";

const DEFAULT_RESEND_TIMEOUT_MS = 5_000;

export type InquiryNotificationType = "quote" | "vendor" | "career" | "general";

export interface InquiryAlertEmailPayload {
  from: string;
  to: string[];
  subject: string;
  text: string;
  html: string;
}

export interface ResendEmailSender {
  send(
    payload: InquiryAlertEmailPayload,
    options?: { signal?: AbortSignal },
  ): Promise<{ data?: { id?: string } | null; error?: { message?: string } | null }>;
}

export type InquiryNotificationResult =
  | { status: "sent"; messageId: string | null }
  | { status: "skipped"; reason: string }
  | { status: "failed"; reason: string };

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function resolveAdminInquiriesUrl(env: NodeJS.ProcessEnv = process.env): string {
  const configuredBase = env.BETTER_AUTH_URL?.trim();
  if (configuredBase) {
    try {
      const origin = new URL(configuredBase).origin;
      return `${origin}/admin/inquiries`;
    } catch {
      // Fall through to safe default
    }
  }
  return "http://localhost:3000/admin/inquiries";
}

/**
 * Builds a strictly PII-free internal staff alert email containing ONLY:
 * - inquiryType
 * - inquiryId
 * - admin inbox link
 *
 * Visitor name, company, phone, email, message, and CV files are NEVER included.
 */
export function buildInquiryAlertEmail(params: {
  inquiryId: string;
  inquiryType: InquiryNotificationType;
  from: string;
  to: string;
  env?: NodeJS.ProcessEnv;
}): InquiryAlertEmailPayload {
  const adminUrl = resolveAdminInquiriesUrl(params.env);
  const subject = `[Al-Ta'lluq] New ${params.inquiryType} inquiry (${params.inquiryId})`;

  const text = [
    "A new inquiry has been received in the Al-Ta'lluq admin inbox.",
    "",
    `Inquiry Type: ${params.inquiryType}`,
    `Inquiry ID: ${params.inquiryId}`,
    `Admin Inbox: ${adminUrl}`,
    "",
    "Sign in to the admin portal to review this inquiry.",
  ].join("\n");

  const safeType = escapeHtml(params.inquiryType);
  const safeId = escapeHtml(params.inquiryId);
  const safeAdminUrl = escapeHtml(adminUrl);

  const html = [
    "<p>A new inquiry has been received in the Al-Ta'lluq admin inbox.</p>",
    "<ul>",
    `  <li><strong>Inquiry Type:</strong> ${safeType}</li>`,
    `  <li><strong>Inquiry ID:</strong> <code>${safeId}</code></li>`,
    `  <li><strong>Admin Inbox:</strong> <a href="${safeAdminUrl}">${safeAdminUrl}</a></li>`,
    "</ul>",
    "<p>Sign in to the admin portal to review this inquiry.</p>",
  ].join("\n");

  return {
    from: params.from,
    to: [params.to],
    subject,
    text,
    html,
  };
}

/**
 * Sends a PII-free staff notification alert via Resend with a strict timeout.
 * Never throws: any Resend error or timeout is caught and logged safely (without PII)
 * so an already-saved inquiry is never reported as failed to the visitor.
 */
export async function sendInquiryAlertEmail(params: {
  inquiryId: string;
  inquiryType: InquiryNotificationType;
  env?: NodeJS.ProcessEnv;
  sender?: ResendEmailSender;
  timeoutMs?: number;
}): Promise<InquiryNotificationResult> {
  const env = params.env ?? process.env;
  const apiKey = env.RESEND_API_KEY?.trim() ?? "";
  const from = env.RESEND_FROM_EMAIL?.trim() ?? "";
  const to = env.INQUIRY_NOTIFY_EMAIL?.trim() ?? "";

  if (!params.sender && (!apiKey || !from || !to)) {
    return { status: "skipped", reason: "resend_not_configured" };
  }

  const payload = buildInquiryAlertEmail({
    inquiryId: params.inquiryId,
    inquiryType: params.inquiryType,
    from: from || "no-reply@example.com",
    to: to || "inquiries@example.com",
    env,
  });

  const sender: ResendEmailSender =
    params.sender ??
    (() => {
      const client = new Resend(apiKey);
      return {
        send: (emailPayload, requestOptions) => client.emails.send(emailPayload, requestOptions),
      };
    })();

  const timeoutMs = params.timeoutMs ?? DEFAULT_RESEND_TIMEOUT_MS;
  const controller = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        reject(new Error("Resend notification request timed out."));
      }, timeoutMs);
    });

    const result = await Promise.race([
      sender.send(payload, { signal: controller.signal }),
      timeoutPromise,
    ]);

    if (result?.error) {
      console.error("[inquiry-notify] Resend returned an error", {
        inquiryId: params.inquiryId,
        inquiryType: params.inquiryType,
        reason: result.error.message ?? "unknown_resend_error",
      });
      return { status: "failed", reason: result.error.message ?? "unknown_resend_error" };
    }

    return {
      status: "sent",
      messageId: result?.data?.id ?? null,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : "resend_send_failed";
    console.error("[inquiry-notify] Resend notification failed", {
      inquiryId: params.inquiryId,
      inquiryType: params.inquiryType,
      reason,
    });
    return { status: "failed", reason };
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
}
