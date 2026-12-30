import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  exportAdminInquiriesCsv,
  inquiryStatusSchema,
  inquiryTypeFilterSchema,
} from "@/lib/admin/inquiries-service";
import { AuthError } from "@/lib/auth-guard";

/**
 * Admin-only formula-safe CSV export of website inquiries.
 * - Unauthenticated -> 401
 * - Editor role -> 403
 * - Admin with 2FA -> 200 text/csv with formula injection neutralization + `export_csv` audit log
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const rawType = url.searchParams.get("type");
    const rawStatus = url.searchParams.get("status");

    const inquiryType = rawType ? inquiryTypeFilterSchema.parse(rawType) : undefined;
    const status = rawStatus ? inquiryStatusSchema.parse(rawStatus) : undefined;

    const { csv } = await exportAdminInquiriesCsv(
      { inquiryType, status },
      { headers: request.headers },
    );

    const dateStamp = new Date().toISOString().slice(0, 10);

    // Excel only reads Arabic correctly from a CSV that starts with a UTF-8 byte order mark
    return new NextResponse(`\uFEFF${csv}`, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="inquiries-${dateStamp}.csv"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid filter parameters.", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: "Failed to export inquiries.", code: "EXPORT_ERROR" },
      { status: 500 },
    );
  }
}
