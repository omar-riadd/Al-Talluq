/** PostgreSQL SQLSTATE for a duplicate value in a unique column. */
export const PG_UNIQUE_VIOLATION = "23505";

/**
 * Returns the PostgreSQL error code of a failed query, or `null`.
 * Drizzle wraps driver errors in `DrizzleQueryError`, so the code sits on `cause`.
 */
export function getPgErrorCode(err: unknown): string | null {
  let current: unknown = err;
  for (let depth = 0; depth < 5 && current && typeof current === "object"; depth += 1) {
    const { code, cause } = current as { code?: unknown; cause?: unknown };
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
    current = cause;
  }
  return null;
}
