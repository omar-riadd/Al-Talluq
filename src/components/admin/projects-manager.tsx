"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  createProjectAction,
  deleteProjectAction,
  updateProjectAction,
} from "@/lib/admin/cms-actions";
import type { AdminLocale } from "@/lib/admin/i18n";
import type { UserRole } from "@/lib/auth-guard";
import type { PublicationStatus } from "@/lib/validation/admin-cms";
import type { PublicMediaOption } from "@/components/admin/services-manager";

export interface ProjectMediaRow {
  mediaId: string;
  captionAr: string;
  captionEn: string;
  isCover: boolean;
  sortOrder: number;
}

export interface ProjectRow {
  id: string;
  slug: string;
  referenceCode: string | null;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  descriptionAr: string;
  descriptionEn: string;
  serviceId: string | null;
  clientEntityId: string | null;
  governorateAr: string;
  governorateEn: string;
  wilayatAr: string | null;
  wilayatEn: string | null;
  status: string;
  progressPct: number | null;
  contractValueOmr: string | null;
  showValuePublicly: boolean;
  startDate: string | null;
  completionDate: string | null;
  year: number | null;
  isFeatured: boolean;
  publicationStatus: string;
  isPlaceholder: boolean;
  sortOrder: number;
  mediaItems: ProjectMediaRow[];
}

export function ProjectsManager({
  locale,
  role,
  items,
  services,
  clients,
  mediaOptions,
}: {
  locale: AdminLocale;
  role: UserRole;
  items: ProjectRow[];
  services: Array<{ id: string; label: string }>;
  clients: Array<{ id: string; label: string }>;
  mediaOptions: PublicMediaOption[];
}) {
  const router = useRouter();
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [slug, setSlug] = useState("");
  const [referenceCode, setReferenceCode] = useState("");
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [summaryAr, setSummaryAr] = useState("");
  const [summaryEn, setSummaryEn] = useState("");
  const [descriptionAr, setDescriptionAr] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [clientEntityId, setClientEntityId] = useState("");
  const [governorateAr, setGovernorateAr] = useState("");
  const [governorateEn, setGovernorateEn] = useState("");
  const [wilayatAr, setWilayatAr] = useState("");
  const [wilayatEn, setWilayatEn] = useState("");
  const [status, setStatus] = useState<"preparation" | "ongoing" | "paused" | "completed">(
    "completed",
  );
  const [progressPct, setProgressPct] = useState("");
  const [contractValueOmr, setContractValueOmr] = useState("");
  const [showValuePublicly, setShowValuePublicly] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [completionDate, setCompletionDate] = useState("");
  const [year, setYear] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>("draft");
  const [isPlaceholder, setIsPlaceholder] = useState(false);
  const [sortOrder, setSortOrder] = useState(0);
  const [mediaItems, setMediaItems] = useState<ProjectMediaRow[]>([]);

  const resetForm = () => {
    setEditingId(null);
    setSlug("");
    setReferenceCode("");
    setTitleAr("");
    setTitleEn("");
    setSummaryAr("");
    setSummaryEn("");
    setDescriptionAr("");
    setDescriptionEn("");
    setServiceId("");
    setClientEntityId("");
    setGovernorateAr("");
    setGovernorateEn("");
    setWilayatAr("");
    setWilayatEn("");
    setStatus("completed");
    setProgressPct("");
    setContractValueOmr("");
    setShowValuePublicly(false);
    setStartDate("");
    setCompletionDate("");
    setYear("");
    setIsFeatured(false);
    setPublicationStatus("draft");
    setIsPlaceholder(false);
    setSortOrder(0);
    setMediaItems([]);
  };

  const loadForEdit = (row: ProjectRow) => {
    setEditingId(row.id);
    setSlug(row.slug);
    setReferenceCode(row.referenceCode ?? "");
    setTitleAr(row.titleAr);
    setTitleEn(row.titleEn);
    setSummaryAr(row.summaryAr);
    setSummaryEn(row.summaryEn);
    setDescriptionAr(row.descriptionAr);
    setDescriptionEn(row.descriptionEn);
    setServiceId(row.serviceId ?? "");
    setClientEntityId(row.clientEntityId ?? "");
    setGovernorateAr(row.governorateAr);
    setGovernorateEn(row.governorateEn);
    setWilayatAr(row.wilayatAr ?? "");
    setWilayatEn(row.wilayatEn ?? "");
    setStatus(row.status as "preparation" | "ongoing" | "paused" | "completed");
    setProgressPct(row.progressPct === null ? "" : String(row.progressPct));
    setContractValueOmr(row.contractValueOmr ?? "");
    setShowValuePublicly(row.showValuePublicly);
    setStartDate(row.startDate ?? "");
    setCompletionDate(row.completionDate ?? "");
    setYear(row.year ? String(row.year) : "");
    setIsFeatured(row.isFeatured);
    setPublicationStatus(row.publicationStatus as PublicationStatus);
    setIsPlaceholder(row.isPlaceholder);
    setSortOrder(row.sortOrder);
    setMediaItems(row.mediaItems);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const addMediaRow = () => {
    if (mediaOptions.length === 0) return;
    setMediaItems((prev) => [
      ...prev,
      {
        mediaId: mediaOptions[0]!.id,
        captionAr: "",
        captionEn: "",
        isCover: prev.length === 0,
        sortOrder: prev.length,
      },
    ]);
  };

  const setCoverIndex = (idx: number) => {
    setMediaItems((prev) => prev.map((m, i) => ({ ...m, isCover: i === idx })));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const payload = {
      slug,
      referenceCode: referenceCode || null,
      titleAr,
      titleEn,
      summaryAr,
      summaryEn,
      descriptionAr: descriptionAr.trim() ? descriptionAr : summaryAr,
      descriptionEn: descriptionEn.trim() ? descriptionEn : summaryEn,
      serviceId: serviceId || null,
      clientEntityId: clientEntityId || null,
      governorateAr,
      governorateEn,
      wilayatAr: wilayatAr || null,
      wilayatEn: wilayatEn || null,
      status,
      progressPct: progressPct.trim() === "" ? null : Number(progressPct),
      contractValueOmr: contractValueOmr || null,
      showValuePublicly,
      startDate: startDate || null,
      completionDate: completionDate || null,
      year: year ? Number(year) : null,
      isFeatured,
      publicationStatus,
      isPlaceholder,
      sortOrder: Number(sortOrder) || 0,
      mediaItems: mediaItems.map((m, idx) => ({ ...m, sortOrder: idx })),
    };

    startTransition(async () => {
      const res = editingId
        ? await updateProjectAction(editingId, payload)
        : await createProjectAction(payload);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم حفظ المشروع بنجاح." : "Project saved.");
      resetForm();
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await deleteProjectAction(id);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      if (editingId === id) resetForm();
      setSuccessMsg(isAr ? "تم حذف المشروع." : "Project deleted.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-8" data-testid="admin-projects-manager">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">
          {isAr ? "إدارة المشاريع" : "Projects Manager"}
        </h1>
        {editingId ? (
          <Button type="button" variant="outline" size="sm" onClick={resetForm}>
            <Plus className="h-4 w-4" />
            <span>{isAr ? "مشروع جديد" : "New Project"}</span>
          </Button>
        ) : null}
      </div>

      {errorMsg ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      ) : null}
      {successMsg ? (
        <Alert variant="success">
          <AlertDescription>{successMsg}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>
            {editingId
              ? isAr
                ? "تعديل مشروع"
                : "Edit Project"
              : isAr
                ? "إضافة مشروع جديد"
                : "Create Project"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="proj-slug">Slug (ASCII kebab-case)</Label>
              <Input
                id="proj-slug"
                dir="ltr"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-ref">{isAr ? "رقم المرجع / المناقصة" : "Reference Code"}</Label>
              <Input
                id="proj-ref"
                dir="ltr"
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="proj-title-ar">{isAr ? "العنوان (عربي)" : "Title (Arabic)"}</Label>
              <Input
                id="proj-title-ar"
                dir="rtl"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-title-en">
                {isAr ? "العنوان (إنجليزي)" : "Title (English)"}
              </Label>
              <Input
                id="proj-title-en"
                dir="ltr"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="proj-summary-ar">{isAr ? "الملخص (عربي)" : "Summary (Arabic)"}</Label>
              <textarea
                id="proj-summary-ar"
                dir="rtl"
                rows={2}
                value={summaryAr}
                onChange={(e) => setSummaryAr(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-summary-en">
                {isAr ? "الملخص (إنجليزي)" : "Summary (English)"}
              </Label>
              <textarea
                id="proj-summary-en"
                dir="ltr"
                rows={2}
                value={summaryEn}
                onChange={(e) => setSummaryEn(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="proj-desc-ar">
                {isAr ? "التفاصيل (عربي — اختياري)" : "Description (Arabic, Optional)"}
              </Label>
              <textarea
                id="proj-desc-ar"
                dir="rtl"
                rows={2}
                value={descriptionAr}
                onChange={(e) => setDescriptionAr(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-desc-en">
                {isAr ? "التفاصيل (إنجليزي — اختياري)" : "Description (English, Optional)"}
              </Label>
              <textarea
                id="proj-desc-en"
                dir="ltr"
                rows={2}
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="proj-gov-ar">
                {isAr ? "المحافظة (عربي)" : "Governorate (Arabic)"}
              </Label>
              <Input
                id="proj-gov-ar"
                dir="rtl"
                value={governorateAr}
                onChange={(e) => setGovernorateAr(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-gov-en">
                {isAr ? "المحافظة (إنجليزي)" : "Governorate (English)"}
              </Label>
              <Input
                id="proj-gov-en"
                dir="ltr"
                value={governorateEn}
                onChange={(e) => setGovernorateEn(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="proj-wilayat-ar">
                {isAr
                  ? "الولاية / الموقع (عربي — اختياري)"
                  : "Wilayat / Location (Arabic, Optional)"}
              </Label>
              <Input
                id="proj-wilayat-ar"
                dir="rtl"
                value={wilayatAr}
                onChange={(e) => setWilayatAr(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-wilayat-en">
                {isAr
                  ? "الولاية / الموقع (إنجليزي — اختياري)"
                  : "Wilayat / Location (English, Optional)"}
              </Label>
              <Input
                id="proj-wilayat-en"
                dir="ltr"
                value={wilayatEn}
                onChange={(e) => setWilayatEn(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="proj-svc">{isAr ? "الخدمة" : "Service"}</Label>
              <select
                id="proj-svc"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">—</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-client">{isAr ? "الجهة / العميل" : "Client Entity"}</Label>
              <select
                id="proj-client"
                value={clientEntityId}
                onChange={(e) => setClientEntityId(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">—</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="proj-exec-status">{isAr ? "التنفيذ" : "Execution"}</Label>
                <select
                  id="proj-exec-status"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as "preparation" | "ongoing" | "paused" | "completed")
                  }
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-2 text-sm"
                >
                  <option value="preparation">preparation</option>
                  <option value="ongoing">ongoing</option>
                  <option value="paused">paused</option>
                  <option value="completed">completed</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="proj-pct">{isAr ? "الإنجاز % (اختياري)" : "% (Optional)"}</Label>
                <Input
                  id="proj-pct"
                  type="number"
                  min={0}
                  max={100}
                  placeholder="—"
                  value={progressPct}
                  onChange={(e) => setProgressPct(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="proj-year">{isAr ? "السنة" : "Year"}</Label>
                <Input
                  id="proj-year"
                  type="number"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="proj-start-date">
                  {isAr ? "تاريخ البدء (اختياري)" : "Start Date (Optional)"}
                </Label>
                <Input
                  id="proj-start-date"
                  type="date"
                  dir="ltr"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="proj-completion-date">
                  {isAr ? "تاريخ الانتهاء (اختياري)" : "Completion Date (Optional)"}
                </Label>
                <Input
                  id="proj-completion-date"
                  type="date"
                  dir="ltr"
                  value={completionDate}
                  onChange={(e) => setCompletionDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="proj-omr">
                  {isAr ? "قيمة العقد (ر.ع)" : "Contract Value (OMR)"}
                </Label>
                <Input
                  id="proj-omr"
                  dir="ltr"
                  placeholder="0.000"
                  value={contractValueOmr}
                  onChange={(e) => setContractValueOmr(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="proj-pub">{isAr ? "حالة النشر" : "Publication Status"}</Label>
                <select
                  id="proj-pub"
                  value={publicationStatus}
                  onChange={(e) => setPublicationStatus(e.target.value as PublicationStatus)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-2 text-sm"
                >
                  <option value="draft">draft</option>
                  <option value="published">published</option>
                  <option value="private">private</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 md:col-span-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                <span>{isAr ? "مشروع مميز" : "Featured"}</span>
              </label>
              {role === "admin" ? (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={showValuePublicly}
                    onChange={(e) => setShowValuePublicly(e.target.checked)}
                  />
                  <span>
                    {isAr ? "إظهار قيمة العقد للعامة (مدير فقط)" : "Show Value Publicly (Admin)"}
                  </span>
                </label>
              ) : null}
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isPlaceholder}
                  onChange={(e) => setIsPlaceholder(e.target.checked)}
                />
                <span>{isAr ? "تجريبي (Placeholder)" : "Is Placeholder"}</span>
              </label>
            </div>

            {/* Project Gallery Photos & Single Cover Selector */}
            <div className="space-y-3 rounded-md border border-slate-200 p-4 md:col-span-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">
                  {isAr ? "صور المشروع (الوسائط العامة)" : "Project Media Gallery (Public Assets)"}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addMediaRow}
                  disabled={mediaOptions.length === 0}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isAr ? "إضافة صورة" : "Attach Image"}</span>
                </Button>
              </div>
              {mediaItems.map((m, idx) => (
                <div
                  key={`${m.mediaId}-${idx}`}
                  className="grid gap-2 rounded bg-slate-50 p-3 md:grid-cols-4"
                >
                  <select
                    value={m.mediaId}
                    onChange={(e) =>
                      setMediaItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, mediaId: e.target.value } : row,
                        ),
                      )
                    }
                    className="h-9 rounded-md border border-slate-300 bg-white px-2 text-xs"
                  >
                    {mediaOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <Input
                    placeholder="Caption AR"
                    dir="rtl"
                    value={m.captionAr}
                    onChange={(e) =>
                      setMediaItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, captionAr: e.target.value } : row,
                        ),
                      )
                    }
                  />
                  <Input
                    placeholder="Caption EN"
                    dir="ltr"
                    value={m.captionEn}
                    onChange={(e) =>
                      setMediaItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, captionEn: e.target.value } : row,
                        ),
                      )
                    }
                  />
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-xs">
                      <input
                        type="radio"
                        name="project-cover"
                        checked={m.isCover}
                        onChange={() => setCoverIndex(idx)}
                      />
                      <span>{isAr ? "غلاف" : "Cover"}</span>
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setMediaItems((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="md:col-span-2">
              <Button type="submit" disabled={isPending}>
                {editingId
                  ? isAr
                    ? "تحديث المشروع"
                    : "Update Project"
                  : isAr
                    ? "حفظ المشروع"
                    : "Save Project"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            {isAr ? `المشاريع (${items.length})` : `Projects (${items.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Slug</TableHead>
                <TableHead>{isAr ? "العنوان" : "Title"}</TableHead>
                <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                <TableHead>{isAr ? "الإجراءات" : "Actions"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell dir="ltr" className="font-mono text-xs">
                    {row.slug}
                  </TableCell>
                  <TableCell>{isAr ? row.titleAr : row.titleEn}</TableCell>
                  <TableCell>
                    <Badge variant={row.publicationStatus === "published" ? "success" : "warning"}>
                      {row.publicationStatus}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => loadForEdit(row)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      {role === "admin" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={isPending}
                          onClick={() => handleDelete(row.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
