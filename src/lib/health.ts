import { sql } from "drizzle-orm";
import { db } from "@/db";

const DEFAULT_HEALTH_TIMEOUT_MS = 3_000;

export interface HealthCheckResult {
  ok: boolean;
  status: 200 | 503;
  body:
    | { status: "ok"; database: "connected"; timestamp: string }
    | { status: "error"; database: "unavailable"; timestamp: string };
}

/**
 * Verifies PostgreSQL connectivity via `SELECT 1` with a strict timeout.
 * Never returns database error messages, connection strings, or stack traces.
 */
export async function checkHealthStatus(options?: {
  pingDb?: () => Promise<unknown>;
  timeoutMs?: number;
}): Promise<HealthCheckResult> {
  const timestamp = new Date().toISOString();
  const timeoutMs = options?.timeoutMs ?? DEFAULT_HEALTH_TIMEOUT_MS;
  const ping = options?.pingDb ?? (() => db.execute(sql`SELECT 1`));

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error("Health check timed out")), timeoutMs);
    });

    await Promise.race([ping(), timeoutPromise]);

    return {
      ok: true,
      status: 200,
      body: {
        status: "ok",
        database: "connected",
        timestamp,
      },
    };
  } catch {
    return {
      ok: false,
      status: 503,
      body: {
        status: "error",
        database: "unavailable",
        timestamp,
      },
    };
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
}
