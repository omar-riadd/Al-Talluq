import { NextResponse } from "next/server";
import { checkHealthStatus } from "@/lib/health";

export const dynamic = "force-dynamic";

/**
 * Public readiness check verifying PostgreSQL connectivity (`SELECT 1`).
 * Never leaks secrets, DSNs, or stack traces.
 */
export async function GET() {
  const result = await checkHealthStatus();
  return NextResponse.json(result.body, {
    status: result.status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
