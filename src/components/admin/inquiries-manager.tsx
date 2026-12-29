"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Download, FileDown, ShieldAlert, Trash2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AdminLocale } from "@/lib/admin/i18n";
import type { InquiryStatus, InquiryTypeFilter } from "@/lib/admin/inquiries-service";
import {
  eraseInquiryPdplAction,
  purgeExpiredArchivedCvsAction,
  updateInquiryAction,
} from "@/lib/admin/ops-actions";
import type { UserRole } from "@/lib/auth-guard";

export interface InquiryRow {
  id: string;
  inquiryType: string;
  locale: string;
  fullName: string;
  companyName: string | null;
  phone: string | null;
  email: string | null;
  serviceTitleAr: string | null;
  serviceTitleEn: string | null;
  subjectOrCategory: string | null;
  message: string;
  attachmentMediaId: string | null;
  attachmentMimeType: string | null;
  attachmentSizeBytes: number | null;
  consentAcceptedAt: string;
  consentVersion: string;
  status: string;
  archivedAt: string | null;
  internalNotes: string;
  createdAt: string;
}

export function InquiriesManager({
  locale,
  role,
  items,
  expiredCvCount,
  oldUnarchivedCutoffIso,
  initialOldUnarchivedOnly = false,
}: {
  locale: AdminLocale;
  role: UserRole;
  items: InquiryRow[];
  expiredCvCount: number;
  oldUnarchivedCutoffIso: string;
  initialOldUnarchivedOnly?: boolean;
}) {
  const router = useRouter();
  const isAr = locale === "ar";
  const isAdmin = role === "admin";
  const [isPending, startTransition] = useTransition();

  const [typeFilter, setTypeFilter] = useState<"all" | InquiryTypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | InquiryStatus>("all");
  const [oldUnarchivedOnly, setOldUnarchivedOnly] = useState(initialOldUnarchivedOnly);
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.id ?? null);
  const [statusInput, setStatusInput] = useState<InquiryStatus>(
    (items[0]?.status as InquiryStatus) ?? "new",
  );
  const [notesInput, setNotesInput] = useState(items[0]?.internalNotes ?? "");
  const [confirmPurgeOpen, setConfirmPurgeOpen] = useState(false);
  const [confirmEraseId, setConfirmEraseId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isOldUnarchived = (row: InquiryRow) =>
    row.status !== "archived" && row.createdAt <= oldUnarchivedCutoffIso;

  const oldUnarchivedItems = items.filter(isOldUnarchived);
  const oldUnarchivedWithCvCount = oldUnarchivedItems.filter((r) =>
    Boolean(r.attachmentMediaId),
  ).length;

  const filtered = items.filter((row) => {
    if (typeFilter !== "all" && row.inquiryType !== typeFilter) return false;
    if (statusFilter !== "all" && row.status !== statusFilter) return false;
    if (oldUnarchivedOnly && !isOldUnarchived(row)) return false;
    return true;
  });

  const selected = items.find((r) => r.id === selectedId) ?? null;

  const selectInquiry = (row: InquiryRow) => {
    setSelectedId(row.id);
    setStatusInput(row.status as InquiryStatus);
    setNotesInput(row.internalNotes);
    setConfirmEraseId(null);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await updateInquiryAction(selected.id, {
        status: statusInput,
        internalNotes: notesInput,
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم تحديث حالة الطلب والملاحظات." : "Inquiry updated.");
      router.refresh();
    });
  };

  const handleErasePdpl = (id: string) => {
    if (!isAdmin) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await eraseInquiryPdplAction(id);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setConfirmEraseId(null);
      if (selectedId === id) setSelectedId(null);
      setSuccessMsg(
        isAr
          ? "تم محو بيانات الطلب والسيرة الذاتية نهائياً وفق قانون حماية البيانات (PDPL)."
          : "Inquiry, private CV, and personal audit traces permanently erased (Oman PDPL).",
      );
      router.refresh();
    });
  };

  const handlePurgeExpiredCvs = () => {
    if (!isAdmin) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await purgeExpiredArchivedCvsAction();
      setConfirmPurgeOpen(false);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(
        isAr
          ? `تم حذف ${res.data.purgedCount} ملف سيرة ذاتية مؤرشف منذ أكثر من 12 شهراً.`
          : `Purged ${res.data.purgedCount} archived CV file(s) older than 12 months.`,
      );
      router.refresh();
    });
  };

  const exportParams = new URLSearchParams();
  if (typeFilter !== "all") exportParams.set("type", typeFilter);
  if (statusFilter !== "all") exportParams.set("status", statusFilter);
  const exportHref = `/api/admin/inquiries/export${exportParams.size > 0 ? `?${exportParams.toString()}` : ""}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isAr ? "صندوق الطلبات والاستفسارات" : "Inquiry Inbox"}
          </h1>
          <p className="text-sm text-slate-500">
            {isAr
              ? "إدارة طلبات عروض الأسعار وتسجيل الموردين والتوظيف ومحو البيانات وفق قانون حماية البيانات العُماني."
              : "Manage Quote, Vendor, Career, and General submissions with Oman PDPL erasure & 12-month CV retention purge."}
          </p>
        </div>

        {isAdmin ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm" data-testid="inquiries-csv-export-btn">
              <a href={exportHref}>
                <FileDown className="h-4 w-4" />
                {isAr ? "تصدير CSV آمن" : "Export Formula-Safe CSV"}
              </a>
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isPending || expiredCvCount === 0}
              onClick={() => setConfirmPurgeOpen(true)}
              data-testid="inquiries-purge-cvs-btn"
            >
              <ShieldAlert className="h-4 w-4" />
              {isAr
                ? `حذف السير المؤرشفة +12 شهراً (${expiredCvCount})`
                : `Purge 12m Archived CVs (${expiredCvCount})`}
            </Button>
          </div>
        ) : null}
      </div>

      {confirmPurgeOpen && isAdmin ? (
        <Alert variant="destructive" data-testid="purge-confirm-banner">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {isAr
                ? `تأكيد: سيتم حذف ${expiredCvCount} ملف سيرة ذاتية مؤرشف منذ أكثر من 12 شهراً نهائياً من التخزين وقاعدة البيانات.`
                : `Confirm: This will permanently delete ${expiredCvCount} archived CV file(s) archived more than 12 months ago from storage and database.`}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={isPending}
                onClick={handlePurgeExpiredCvs}
                data-testid="confirm-purge-cvs-btn"
              >
                {isAr ? "تأكيد الحذف النهائي" : "Confirm Permanent Purge"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setConfirmPurgeOpen(false)}
              >
                {isAr ? "إلغاء" : "Cancel"}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : null}

      {errorMsg ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      ) : null}
      {successMsg ? (
        <Alert>
          <AlertDescription>{successMsg}</AlertDescription>
        </Alert>
      ) : null}

      {oldUnarchivedItems.length > 0 ? (
        <Alert
          data-testid="inquiries-old-unarchived-banner"
          className="border-amber-300 bg-amber-50 text-amber-950"
        >
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {isAr
                ? `تنبيه الاحتفاظ: يوجد ${oldUnarchivedItems.length} طلب غير مؤرشف مضى عليه أكثر من 12 شهراً${oldUnarchivedWithCvCount > 0 ? ` (منها ${oldUnarchivedWithCvCount} بسيرة ذاتية مرفقة)` : ""}. الأرشفة مطلوبة لبدء عدّاد مدة الاحتفاظ.`
                : `Retention alert: ${oldUnarchivedItems.length} unarchived inquiry(s) are older than 12 months${oldUnarchivedWithCvCount > 0 ? ` (${oldUnarchivedWithCvCount} with attached CV)` : ""}. Archive or erase them so records do not stay open indefinitely.`}
            </span>
            <Button
              type="button"
              size="sm"
              variant={oldUnarchivedOnly ? "default" : "outline"}
              onClick={() => setOldUnarchivedOnly((prev) => !prev)}
            >
              {oldUnarchivedOnly
                ? isAr
                  ? "عرض جميع الطلبات"
                  : "Show All Inquiries"
                : isAr
                  ? "تصفية القديمة غير المؤرشفة"
                  : "Filter Old Unarchived"}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-4 pt-6">
          <div className="space-y-1">
            <Label>{isAr ? "النوع" : "Inquiry Type"}</Label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "all" | InquiryTypeFilter)}
              className="flex h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="all">{isAr ? "الكل" : "All Types"}</option>
              <option value="quote">{isAr ? "عرض سعر" : "Quote"}</option>
              <option value="vendor">{isAr ? "مورد" : "Vendor"}</option>
              <option value="career">{isAr ? "توظيف" : "Career"}</option>
              <option value="general">{isAr ? "عام" : "General"}</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label>{isAr ? "الحالة" : "Workflow Status"}</Label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "all" | InquiryStatus)}
              className="flex h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="all">{isAr ? "الكل" : "All Statuses"}</option>
              <option value="new">{isAr ? "جديد" : "New"}</option>
              <option value="in_review">{isAr ? "قيد المراجعة" : "In Review"}</option>
              <option value="replied">{isAr ? "تم الرد" : "Replied"}</option>
              <option value="archived">{isAr ? "مؤرشف" : "Archived"}</option>
            </select>
          </div>
          <div className="space-y-1">
            <Button
              type="button"
              size="sm"
              variant={oldUnarchivedOnly ? "default" : "outline"}
              onClick={() => setOldUnarchivedOnly((prev) => !prev)}
              data-testid="filter-old-unarchived-btn"
            >
              {isAr
                ? `غير مؤرشف +12 شهراً (${oldUnarchivedItems.length})`
                : `Old Unarchived >12m (${oldUnarchivedItems.length})`}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* List */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              {isAr ? `الطلبات (${filtered.length})` : `Submissions (${filtered.length})`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {filtered.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                {isAr ? "لا توجد طلبات مطابقة." : "No matching inquiries."}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{isAr ? "مقدّم الطلب" : "Sender"}</TableHead>
                    <TableHead>{isAr ? "النوع" : "Type"}</TableHead>
                    <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                    <TableHead>{isAr ? "التاريخ" : "Date"}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((row) => (
                    <TableRow
                      key={row.id}
                      onClick={() => selectInquiry(row)}
                      className={`cursor-pointer ${selectedId === row.id ? "bg-slate-100" : ""}`}
                      data-testid={`inquiry-row-${row.id}`}
                    >
                      <TableCell>
                        <p className="font-medium text-slate-900">{row.fullName}</p>
                        <p className="text-xs text-slate-500" dir="ltr">
                          {row.email || row.phone || "—"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{row.inquiryType}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={
                              row.status === "new"
                                ? "warning"
                                : row.status === "replied"
                                  ? "success"
                                  : "secondary"
                            }
                          >
                            {row.status}
                          </Badge>
                          {isOldUnarchived(row) ? (
                            <Badge
                              variant="destructive"
                              data-testid={`old-unarchived-badge-${row.id}`}
                            >
                              {isAr ? "+12 شهراً" : ">12m unarchived"}
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {row.createdAt.slice(0, 10)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Detail & Actions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{isAr ? "تفاصيل الطلب" : "Inquiry Details"}</CardTitle>
          </CardHeader>
          <CardContent>
            {!selected ? (
              <p className="text-sm text-slate-500">
                {isAr ? "اختر طلباً لعرض التفاصيل." : "Select an inquiry to review details."}
              </p>
            ) : (
              <div className="space-y-4 text-sm">
                <div className="space-y-1">
                  <p className="font-semibold text-slate-900">{selected.fullName}</p>
                  {selected.companyName ? (
                    <p className="text-slate-600">{selected.companyName}</p>
                  ) : null}
                  {selected.email ? (
                    <p className="text-xs text-slate-500" dir="ltr">
                      {selected.email}
                    </p>
                  ) : null}
                  {selected.phone ? (
                    <p className="text-xs text-slate-500" dir="ltr">
                      {selected.phone}
                    </p>
                  ) : null}
                  <p className="text-xs text-slate-400">
                    PDPL Consent: {selected.consentVersion} (
                    {selected.consentAcceptedAt.slice(0, 10)})
                  </p>
                </div>

                {selected.subjectOrCategory ? (
                  <p className="font-medium text-slate-800">{selected.subjectOrCategory}</p>
                ) : null}

                <div className="whitespace-pre-line rounded-md border border-slate-200 bg-slate-50 p-3 text-slate-700">
                  {selected.message}
                </div>

                {selected.attachmentMediaId ? (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="w-full"
                    data-testid="inquiry-download-cv-btn"
                  >
                    <a href={`/api/admin/attachments/${selected.attachmentMediaId}`}>
                      <Download className="h-4 w-4" />
                      {isAr
                        ? "تنزيل السيرة الذاتية (PDF خاص)"
                        : "Download Attached CV (Private PDF)"}
                    </a>
                  </Button>
                ) : null}

                <form onSubmit={handleUpdate} className="space-y-3 border-t border-slate-200 pt-3">
                  <div className="space-y-1">
                    <Label>{isAr ? "الحالة" : "Status"}</Label>
                    <select
                      value={statusInput}
                      onChange={(e) => setStatusInput(e.target.value as InquiryStatus)}
                      className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="new">{isAr ? "جديد" : "New"}</option>
                      <option value="in_review">{isAr ? "قيد المراجعة" : "In Review"}</option>
                      <option value="replied">{isAr ? "تم الرد" : "Replied"}</option>
                      <option value="archived">{isAr ? "مؤرشف" : "Archived"}</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label>{isAr ? "ملاحظات داخلية" : "Internal Notes"}</Label>
                    <textarea
                      value={notesInput}
                      onChange={(e) => setNotesInput(e.target.value)}
                      rows={3}
                      className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={isPending} className="w-full">
                    {isAr ? "حفظ التحديث" : "Save Status & Notes"}
                  </Button>
                </form>

                {isAdmin ? (
                  <div className="border-t border-slate-200 pt-3">
                    {confirmEraseId === selected.id ? (
                      <div className="space-y-2 rounded-md border border-red-200 bg-red-50 p-3">
                        <p className="text-xs text-red-800">
                          {isAr
                            ? "تأكيد المحو النهائي (PDPL): سيتم حذف الطلب والملاحظات والسيرة الذاتية وتنقيح سجلات التدقيق."
                            : "Confirm PDPL Erasure: permanently deletes inquiry, notes, private CV, and scrubs audit traces."}
                        </p>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={isPending}
                            onClick={() => handleErasePdpl(selected.id)}
                            data-testid="confirm-pdpl-erase-btn"
                          >
                            {isAr ? "تأكيد المحو" : "Confirm Erase"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setConfirmEraseId(null)}
                          >
                            {isAr ? "إلغاء" : "Cancel"}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        className="w-full"
                        disabled={isPending}
                        onClick={() => setConfirmEraseId(selected.id)}
                        data-testid="pdpl-erase-btn"
                      >
                        <Trash2 className="h-4 w-4" />
                        {isAr ? "محو بيانات صاحب الطلب (PDPL)" : "1-Click PDPL Data Erasure"}
                      </Button>
                    )}
                  </div>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
