import { Client } from "pg";
import { isCloudflareTestSecretKey, isCloudflareTestSiteKey } from "./security/turnstile";
import { isSearchIndexingAllowed } from "./seo/site-url";

export type ReleaseGateCategory = "env" | "database" | "html";

export interface ReleaseGateViolation {
  category: ReleaseGateCategory;
  code: string;
  message: string;
}

const REQUIRED_R2_ENV_KEYS = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_PUBLIC_BUCKET",
  "R2_PUBLIC_BASE_URL",
  "R2_PRIVATE_BUCKET",
] as const;

const PLACEHOLDER_OR_TEST_VALUE_PATTERNS: RegExp[] = [
  /^test($|[-_])/i,
  /^dummy($|[-_])/i,
  /^fake($|[-_])/i,
  /^mock($|[-_])/i,
  /^local($|[-_])/i,
  /^sample($|[-_])/i,
  /^example($|[-_])/i,
  /^your[-_]/i,
  /^replace[-_]?me/i,
  /^changeme/i,
  /^placeholder/i,
  /^todo$/i,
  /^tbd$/i,
  /^xxx+$/i,
  /ci-only/i,
  /dev-only/i,
  /test-secret/i,
  /\[placeholder\]/i,
];

const TEST_OR_LOCAL_HOST_PATTERNS: RegExp[] = [
  /^localhost$/i,
  /^127\.\d+\.\d+\.\d+$/,
  /^0\.0\.0\.0$/,
  /^\[?::1\]?$/,
  /\.local$/i,
  /\.localhost$/i,
  /\.internal$/i,
  /\.example$/i,
  /\.invalid$/i,
  /\.test$/i,
  /^example\.(com|org|net)$/i,
  /\.example\.(com|org|net)$/i,
];

const TEST_OR_SANDBOX_EMAIL_DOMAINS: RegExp[] = [
  /@resend\.dev$/i,
  /@example\.(com|org|net|invalid)$/i,
  /@test\.(com|local|invalid)$/i,
  /@localhost$/i,
  /\.example$/i,
  /\.invalid$/i,
  /\.local$/i,
];

const TEST_RECORD_SLUG_PATTERNS: RegExp[] = [
  /^e2e[-_]/i,
  /^test[-_]/i,
  /^draft-inquiry-test-/i,
  /^future-sitemap-news-/i,
  /^smoke[-_]/i,
  /^dummy[-_]/i,
  /^fake[-_]/i,
  /^sample[-_]/i,
  /^qa-test[-_]/i,
  /^playwright[-_]/i,
  /[-_](e2e|test|dummy|fake|smoke)$/i,
];

export const FORBIDDEN_RELEASE_TEXT_PATTERNS: Array<{
  code: string;
  pattern: RegExp;
  label: string;
}> = [
  { code: "PLACEHOLDER_MARKER", pattern: /\[placeholder\]/i, label: "[PLACEHOLDER] marker" },
  {
    code: "TEST_RECORD_MARKER",
    pattern:
      /\b(e2e published|e2e test|playwright test|synthetic inquiry|fake inquiry|lorem ipsum)\b/i,
    label: "synthetic/test copy",
  },
  {
    code: "EXAMPLE_INVALID_DOMAIN",
    pattern: /\bexample\.invalid\b/i,
    label: "example.invalid test domain",
  },
  {
    code: "LEGACY_PROFILE_TYPO",
    pattern: /\b(the outcome|business president|golden excellence|national bancorp)\b/i,
    label: "forbidden legacy profile string",
  },
  {
    code: "ARABIC_PLACEHOLDER_MARKER",
    pattern: /(يُضاف لاحقاً|نص تجريبي|مثال تجريبي)/,
    label: "Arabic placeholder copy",
  },
];

function looksLikePlaceholderOrTestValue(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return PLACEHOLDER_OR_TEST_VALUE_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function isLocalOrTestHostname(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase();
  return TEST_OR_LOCAL_HOST_PATTERNS.some((pattern) => pattern.test(normalized));
}

function extractEmailAddress(raw: string): string {
  const angleMatch = raw.match(/<([^>]+)>/);
  return (angleMatch?.[1] ?? raw).trim();
}

function isValidProductionEmail(raw: string): { valid: boolean; reason?: string } {
  const address = extractEmailAddress(raw);
  if (!address || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    return { valid: false, reason: "must be a valid email address" };
  }
  if (looksLikePlaceholderOrTestValue(address.split("@")[0] ?? "")) {
    return { valid: false, reason: "uses a test/placeholder local part" };
  }
  if (TEST_OR_SANDBOX_EMAIL_DOMAINS.some((pattern) => pattern.test(address))) {
    return { valid: false, reason: "uses a sandbox, example, or test email domain" };
  }
  return { valid: true };
}

/**
 * Validates production runtime configuration for Site URL, R2, Resend, Turnstile,
 * indexing, and core security secrets.
 *
 * SECURITY INVARIANT: Never includes raw environment variable values, secrets,
 * tokens, or credentials in returned violation messages.
 */
export function evaluateReleaseGateEnv(
  env: NodeJS.ProcessEnv = process.env,
): ReleaseGateViolation[] {
  const violations: ReleaseGateViolation[] = [];

  // 0. Production runtime safety: CI must NEVER be set on the live host
  if ((env.CI?.trim() ?? "").length > 0) {
    violations.push({
      category: "env",
      code: "CI_ENV_SET_IN_PRODUCTION",
      message:
        "CI environment variable is set; unset CI on the production host because CI=true disables fail-closed rate limiting, R2 enforcement, Turnstile verification, and HTTPS SITE_URL validation.",
    });
  }

  // 1. Canonical Site URL & Search Indexing
  const siteUrlRaw = env.SITE_URL?.trim() ?? "";
  if (!siteUrlRaw) {
    violations.push({
      category: "env",
      code: "SITE_URL_MISSING",
      message: "SITE_URL is missing.",
    });
  } else {
    let parsed: URL | null = null;
    try {
      parsed = new URL(siteUrlRaw);
    } catch {
      violations.push({
        category: "env",
        code: "SITE_URL_INVALID",
        message: "SITE_URL is not a valid URL.",
      });
    }
    if (parsed) {
      if (parsed.protocol !== "https:") {
        violations.push({
          category: "env",
          code: "SITE_URL_NOT_HTTPS",
          message: "SITE_URL must use https:// for production release.",
        });
      }
      if (isLocalOrTestHostname(parsed.hostname)) {
        violations.push({
          category: "env",
          code: "SITE_URL_TEST_HOST",
          message: "SITE_URL points to a localhost, loopback, or test/example domain.",
        });
      }
    }
  }

  if (!isSearchIndexingAllowed(env)) {
    violations.push({
      category: "env",
      code: "INDEXING_DISABLED",
      message:
        "Search indexing is disabled (ALLOW_INDEXING=false or staging/preview/development environment).",
    });
  }

  // 2. Cloudflare R2 Storage (strictly production buckets, never local fallback or test values)
  for (const key of REQUIRED_R2_ENV_KEYS) {
    const val = env[key]?.trim() ?? "";
    if (!val) {
      violations.push({
        category: "env",
        code: `${key}_MISSING`,
        message: `${key} is missing (production cannot fall back to local storage).`,
      });
    } else if (looksLikePlaceholderOrTestValue(val)) {
      violations.push({
        category: "env",
        code: `${key}_TEST_VALUE`,
        message: `${key} appears to use a test or placeholder value.`,
      });
    }
  }

  const r2PublicBaseUrl = env.R2_PUBLIC_BASE_URL?.trim() ?? "";
  if (r2PublicBaseUrl) {
    let parsedR2Url: URL | null = null;
    try {
      parsedR2Url = new URL(r2PublicBaseUrl);
    } catch {
      violations.push({
        category: "env",
        code: "R2_PUBLIC_BASE_URL_INVALID",
        message: "R2_PUBLIC_BASE_URL is not a valid URL.",
      });
    }
    if (parsedR2Url) {
      if (parsedR2Url.protocol !== "https:") {
        violations.push({
          category: "env",
          code: "R2_PUBLIC_BASE_URL_NOT_HTTPS",
          message: "R2_PUBLIC_BASE_URL must use https://.",
        });
      }
      if (isLocalOrTestHostname(parsedR2Url.hostname)) {
        violations.push({
          category: "env",
          code: "R2_PUBLIC_BASE_URL_TEST_HOST",
          message: "R2_PUBLIC_BASE_URL points to a local or test/example host.",
        });
      }
    }
  }

  const r2PublicBucket = env.R2_PUBLIC_BUCKET?.trim() ?? "";
  const r2PrivateBucket = env.R2_PRIVATE_BUCKET?.trim() ?? "";
  if (r2PublicBucket && r2PrivateBucket && r2PublicBucket === r2PrivateBucket) {
    violations.push({
      category: "env",
      code: "R2_BUCKETS_IDENTICAL",
      message: "R2_PUBLIC_BUCKET and R2_PRIVATE_BUCKET must be separate buckets.",
    });
  }

  // 3. Resend Transactional Email
  const resendApiKey = env.RESEND_API_KEY?.trim() ?? "";
  if (!resendApiKey) {
    violations.push({
      category: "env",
      code: "RESEND_API_KEY_MISSING",
      message: "RESEND_API_KEY is missing.",
    });
  } else if (
    !resendApiKey.startsWith("re_") ||
    resendApiKey.length < 16 ||
    /^re_(test|dummy|fake|mock|sample|placeholder|your_|123)/i.test(resendApiKey) ||
    looksLikePlaceholderOrTestValue(resendApiKey)
  ) {
    violations.push({
      category: "env",
      code: "RESEND_API_KEY_TEST_OR_INVALID",
      message: "RESEND_API_KEY is invalid or uses a test/placeholder value.",
    });
  }

  const resendFrom = env.RESEND_FROM_EMAIL?.trim() ?? "";
  if (!resendFrom) {
    violations.push({
      category: "env",
      code: "RESEND_FROM_EMAIL_MISSING",
      message: "RESEND_FROM_EMAIL is missing.",
    });
  } else {
    const check = isValidProductionEmail(resendFrom);
    if (!check.valid) {
      violations.push({
        category: "env",
        code: "RESEND_FROM_EMAIL_INVALID",
        message: `RESEND_FROM_EMAIL ${check.reason}.`,
      });
    }
  }

  const notifyEmail = env.INQUIRY_NOTIFY_EMAIL?.trim() ?? "";
  if (!notifyEmail) {
    violations.push({
      category: "env",
      code: "INQUIRY_NOTIFY_EMAIL_MISSING",
      message: "INQUIRY_NOTIFY_EMAIL is missing.",
    });
  } else {
    const check = isValidProductionEmail(notifyEmail);
    if (!check.valid) {
      violations.push({
        category: "env",
        code: "INQUIRY_NOTIFY_EMAIL_INVALID",
        message: `INQUIRY_NOTIFY_EMAIL ${check.reason}.`,
      });
    }
  }

  // 4. Cloudflare Turnstile (reject missing or Cloudflare official test keys)
  const turnstileSiteKey = env.TURNSTILE_SITE_KEY?.trim() ?? "";
  if (!turnstileSiteKey) {
    violations.push({
      category: "env",
      code: "TURNSTILE_SITE_KEY_MISSING",
      message: "TURNSTILE_SITE_KEY is missing.",
    });
  } else if (
    isCloudflareTestSiteKey(turnstileSiteKey) ||
    looksLikePlaceholderOrTestValue(turnstileSiteKey)
  ) {
    violations.push({
      category: "env",
      code: "TURNSTILE_SITE_KEY_TEST_MODE",
      message: "TURNSTILE_SITE_KEY is configured with a Cloudflare test or placeholder key.",
    });
  }

  const turnstileSecretKey = env.TURNSTILE_SECRET_KEY?.trim() ?? "";
  if (!turnstileSecretKey) {
    violations.push({
      category: "env",
      code: "TURNSTILE_SECRET_KEY_MISSING",
      message: "TURNSTILE_SECRET_KEY is missing.",
    });
  } else if (
    isCloudflareTestSecretKey(turnstileSecretKey) ||
    looksLikePlaceholderOrTestValue(turnstileSecretKey)
  ) {
    violations.push({
      category: "env",
      code: "TURNSTILE_SECRET_KEY_TEST_MODE",
      message: "TURNSTILE_SECRET_KEY is configured with a Cloudflare test or placeholder key.",
    });
  }

  // 5. Core Security Secrets (Better Auth & Rate-Limit IP Hash Salt)
  const authSecret = env.BETTER_AUTH_SECRET?.trim() ?? "";
  if (!authSecret) {
    violations.push({
      category: "env",
      code: "BETTER_AUTH_SECRET_MISSING",
      message: "BETTER_AUTH_SECRET is missing.",
    });
  } else if (authSecret.length < 32 || looksLikePlaceholderOrTestValue(authSecret)) {
    violations.push({
      category: "env",
      code: "BETTER_AUTH_SECRET_WEAK_OR_TEST",
      message: "BETTER_AUTH_SECRET must be >= 32 chars and cannot be a test/dev/CI value.",
    });
  }

  const ipHashSalt = env.IP_HASH_SALT?.trim() ?? "";
  if (!ipHashSalt) {
    violations.push({
      category: "env",
      code: "IP_HASH_SALT_MISSING",
      message: "IP_HASH_SALT is missing.",
    });
  } else if (ipHashSalt.length < 16 || looksLikePlaceholderOrTestValue(ipHashSalt)) {
    violations.push({
      category: "env",
      code: "IP_HASH_SALT_WEAK_OR_TEST",
      message: "IP_HASH_SALT must be >= 16 chars and cannot be a test/dev/CI value.",
    });
  }

  return violations;
}

export function isTestRecordSlug(slug: string): boolean {
  const trimmed = slug.trim();
  if (!trimmed) return false;
  return TEST_RECORD_SLUG_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function findForbiddenTextHits(values: Array<string | null | undefined>): string[] {
  const hits = new Set<string>();
  for (const val of values) {
    if (!val) continue;
    for (const rule of FORBIDDEN_RELEASE_TEXT_PATTERNS) {
      if (rule.pattern.test(val)) {
        hits.add(rule.label);
      }
    }
  }
  return Array.from(hits);
}

interface TableAuditSpec {
  table: string;
  identifierColumn: string;
  hasSlug: boolean;
  textColumns: string[];
}

const PUBLISHED_CMS_TABLES: TableAuditSpec[] = [
  {
    table: "content_blocks",
    identifierColumn: "section_key",
    hasSlug: true,
    textColumns: ["title_ar", "title_en", "body_ar", "body_en"],
  },
  {
    table: "timeline_milestones",
    identifierColumn: "id",
    hasSlug: false,
    textColumns: ["title_ar", "title_en", "description_ar", "description_en"],
  },
  {
    table: "org_nodes",
    identifierColumn: "id",
    hasSlug: false,
    textColumns: ["title_ar", "title_en", "department_ar", "department_en"],
  },
  {
    table: "services",
    identifierColumn: "slug",
    hasSlug: true,
    textColumns: [
      "title_ar",
      "title_en",
      "summary_ar",
      "summary_en",
      "description_ar",
      "description_en",
    ],
  },
  {
    table: "client_entities",
    identifierColumn: "slug",
    hasSlug: true,
    textColumns: ["name_ar", "name_en"],
  },
  {
    table: "projects",
    identifierColumn: "slug",
    hasSlug: true,
    textColumns: [
      "reference_code",
      "title_ar",
      "title_en",
      "summary_ar",
      "summary_en",
      "description_ar",
      "description_en",
    ],
  },
  {
    table: "awards",
    identifierColumn: "slug",
    hasSlug: true,
    textColumns: ["title_ar", "title_en", "issuer_ar", "issuer_en", "summary_ar", "summary_en"],
  },
  {
    table: "gallery_items",
    identifierColumn: "id",
    hasSlug: false,
    textColumns: ["title_ar", "title_en", "caption_ar", "caption_en"],
  },
  {
    table: "equipment_fleet",
    identifierColumn: "id",
    hasSlug: false,
    textColumns: [
      "name_ar",
      "name_en",
      "category_ar",
      "category_en",
      "capacity_spec_ar",
      "capacity_spec_en",
    ],
  },
  {
    table: "news_posts",
    identifierColumn: "slug",
    hasSlug: true,
    textColumns: ["title_ar", "title_en", "excerpt_ar", "excerpt_en", "body_ar", "body_en"],
  },
];

function sanitizeDbErrorCode(err: unknown): string {
  if (err && typeof err === "object" && "code" in err && typeof err.code === "string") {
    return err.code;
  }
  if (err instanceof Error) {
    if (/timeout/i.test(err.message)) return "CONNECTION_TIMEOUT";
    if (/econnrefused/i.test(err.message)) return "ECONNREFUSED";
    if (/enotfound/i.test(err.message)) return "ENOTFOUND";
  }
  return "DB_CONNECTION_ERROR";
}

/**
 * Strictly READ-ONLY PostgreSQL release gate audit.
 *
 * - Enforces `default_transaction_read_only=on` on the database session so it can
 *   NEVER mutate staging or production data.
 * - Clearly fails (never skips) if DATABASE_URL is missing or PostgreSQL is unreachable.
 * - Never prints connection strings, passwords, or raw secrets.
 */
export async function evaluateReleaseGateDatabase(
  databaseUrl: string | undefined = process.env.DATABASE_URL,
  options?: { connectionTimeoutMillis?: number },
): Promise<ReleaseGateViolation[]> {
  const url = databaseUrl?.trim() ?? "";
  if (!url) {
    return [
      {
        category: "database",
        code: "DATABASE_URL_MISSING",
        message: "DATABASE_URL is missing; release gate cannot verify database readiness.",
      },
    ];
  }

  const client = new Client({
    connectionString: url,
    connectionTimeoutMillis: options?.connectionTimeoutMillis ?? 5_000,
    options: "-c default_transaction_read_only=on",
  });

  const violations: ReleaseGateViolation[] = [];

  try {
    await client.connect();

    // 1. Check site_settings singleton
    const settingsResult = await client.query<{
      placeholder_fields: unknown;
      company_name_ar: string;
      company_name_en: string;
      email: string;
      phone: string;
      address_ar: string;
      address_en: string;
      hero_title_ar: string;
      hero_title_en: string;
    }>(
      `SELECT placeholder_fields, company_name_ar, company_name_en, email, phone,
              address_ar, address_en, hero_title_ar, hero_title_en
         FROM site_settings
        WHERE id = 1`,
    );

    if (settingsResult.rows.length === 0) {
      violations.push({
        category: "database",
        code: "SITE_SETTINGS_MISSING",
        message: "site_settings singleton row (id = 1) is missing.",
      });
    } else {
      const row = settingsResult.rows[0]!;
      const placeholderFields = Array.isArray(row.placeholder_fields)
        ? row.placeholder_fields.filter((f): f is string => typeof f === "string" && f.length > 0)
        : [];
      if (placeholderFields.length > 0) {
        violations.push({
          category: "database",
          code: "SITE_SETTINGS_PLACEHOLDERS",
          message: `site_settings.placeholder_fields is non-empty (${placeholderFields.join(", ")}).`,
        });
      }

      const settingsTextHits = findForbiddenTextHits([
        row.company_name_ar,
        row.company_name_en,
        row.email,
        row.phone,
        row.address_ar,
        row.address_en,
        row.hero_title_ar,
        row.hero_title_en,
      ]);
      if (settingsTextHits.length > 0) {
        violations.push({
          category: "database",
          code: "SITE_SETTINGS_FORBIDDEN_TEXT",
          message: `site_settings contains forbidden release text (${settingsTextHits.join(", ")}).`,
        });
      }
    }

    // 2. Check all 10 CMS tables for published placeholders and published test records
    for (const spec of PUBLISHED_CMS_TABLES) {
      const columns = [spec.identifierColumn, "is_placeholder", ...spec.textColumns].join(", ");
      const res = await client.query<Record<string, unknown>>(
        `SELECT ${columns} FROM ${spec.table} WHERE publication_status = 'published'`,
      );

      for (const row of res.rows) {
        const identifier = String(row[spec.identifierColumn] ?? "unknown");

        if (row.is_placeholder === true) {
          violations.push({
            category: "database",
            code: "PUBLISHED_PLACEHOLDER_ROW",
            message: `${spec.table} has published row "${identifier}" with is_placeholder = true.`,
          });
        }

        if (spec.hasSlug && isTestRecordSlug(identifier)) {
          violations.push({
            category: "database",
            code: "PUBLISHED_TEST_RECORD_SLUG",
            message: `${spec.table} has published test record "${identifier}".`,
          });
        }

        const textValues = spec.textColumns.map((col) =>
          typeof row[col] === "string" ? row[col] : null,
        );
        const textHits = findForbiddenTextHits(textValues);
        if (textHits.length > 0) {
          violations.push({
            category: "database",
            code: "PUBLISHED_TEST_OR_PLACEHOLDER_TEXT",
            message: `${spec.table} published row "${identifier}" contains ${textHits.join(", ")}.`,
          });
        }
      }
    }

    // 3. Files sent by applicants must never be in the public bucket, referenced or not
    const publicAttachments = await client.query<{ id: string }>(
      `SELECT id FROM media_assets WHERE source_origin = 'attachment' AND bucket_visibility = 'public'`,
    );
    for (const media of publicAttachments.rows) {
      violations.push({
        category: "database",
        code: "PUBLIC_APPLICANT_FILE",
        message: `media_assets row "${media.id}" is an applicant file in the public bucket.`,
      });
    }

    // 4. Check published/active media assets for placeholder origins or local-storage URLs
    const mediaRes = await client.query<{
      id: string;
      source_origin: string;
      public_url: string | null;
    }>(
      `SELECT DISTINCT m.id, m.source_origin, m.public_url
         FROM media_assets m
        WHERE m.id IN (
          SELECT logo_media_id FROM site_settings WHERE id = 1 AND logo_media_id IS NOT NULL
          UNION SELECT og_image_media_id FROM site_settings WHERE id = 1 AND og_image_media_id IS NOT NULL
          UNION SELECT profile_pdf_media_id FROM site_settings WHERE id = 1 AND profile_pdf_media_id IS NOT NULL
          UNION SELECT media_id FROM content_blocks WHERE publication_status = 'published' AND media_id IS NOT NULL
          UNION SELECT cover_media_id FROM services WHERE publication_status = 'published' AND cover_media_id IS NOT NULL
          UNION SELECT logo_media_id FROM client_entities WHERE publication_status = 'published' AND logo_media_id IS NOT NULL
          UNION SELECT pm.media_id FROM project_media pm INNER JOIN projects p ON p.id = pm.project_id WHERE p.publication_status = 'published'
          UNION SELECT media_id FROM awards WHERE publication_status = 'published' AND media_id IS NOT NULL
          UNION SELECT media_id FROM gallery_items WHERE publication_status = 'published' AND media_id IS NOT NULL
          UNION SELECT cover_media_id FROM news_posts WHERE publication_status = 'published' AND cover_media_id IS NOT NULL
        )`,
    );

    for (const media of mediaRes.rows) {
      if (media.source_origin === "placeholder") {
        violations.push({
          category: "database",
          code: "PUBLISHED_PLACEHOLDER_MEDIA",
          message: `Published content references placeholder media_assets row "${media.id}".`,
        });
      }
      if (
        media.public_url &&
        (media.public_url.startsWith("/api/media/local/") ||
          /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(media.public_url))
      ) {
        violations.push({
          category: "database",
          code: "PUBLISHED_LOCAL_MEDIA_URL",
          message: `Published media_assets row "${media.id}" uses a local development storage URL.`,
        });
      }
    }
  } catch (err) {
    const code = sanitizeDbErrorCode(err);
    violations.push({
      category: "database",
      code: "DATABASE_UNREACHABLE",
      message: `Database is unreachable or read-only release audit query failed (${code}).`,
    });
  } finally {
    await client.end().catch(() => {});
  }

  return violations;
}

/**
 * Audits rendered public HTML and visible text for forbidden placeholder/test markers,
 * local-dev asset URLs, or accidental `noindex` directives.
 */
export function evaluateRenderedHtmlForRelease(params: {
  routePath: string;
  html: string;
  bodyText: string;
  robotsHeader?: string | null;
}): ReleaseGateViolation[] {
  const violations: ReleaseGateViolation[] = [];
  const { routePath, html, bodyText, robotsHeader } = params;

  const combinedHits = findForbiddenTextHits([html, bodyText]);
  for (const hit of combinedHits) {
    violations.push({
      category: "html",
      code: "RENDERED_FORBIDDEN_MARKER",
      message: `Route "${routePath}" rendered ${hit}.`,
    });
  }

  if (html.includes("/api/media/local/")) {
    violations.push({
      category: "html",
      code: "RENDERED_LOCAL_MEDIA_URL",
      message: `Route "${routePath}" references local development media storage (/api/media/local/).`,
    });
  }

  if (
    (robotsHeader && /noindex/i.test(robotsHeader)) ||
    /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html)
  ) {
    violations.push({
      category: "html",
      code: "RENDERED_NOINDEX",
      message: `Route "${routePath}" is marked noindex (release target must be indexable).`,
    });
  }

  return violations;
}
