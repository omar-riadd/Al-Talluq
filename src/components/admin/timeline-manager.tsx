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
import type { AdminLocale } from "@/lib/admin/i18n";
import {
  createTimelineMilestoneAction,
  deleteTimelineMilestoneAction,
  updateTimelineMilestoneAction,
} from "@/lib/admin/supporting-cms-actions";
import type { UserRole } from "@/lib/auth-guard";
import type { PublicationStatus } from "@/lib/validation/admin-cms";

export interface TimelineMilestoneRow {
  id: string;
  year: number;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  sortOrder: number;
  publicationStatus: string;
  isPlaceholder: boolean;
}

export function TimelineManager({
  locale,
  role,
  items,
}: {
  locale: AdminLocale;
  role: UserRole;
  items: TimelineMilestoneRow[];
}) {
  const router = useRouter();
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [year, setYear] = useState(String(new Date().getUTCFullYear()));
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [descriptionAr, setDescriptionAr] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>("draft");
  const [isPlaceholder, setIsPlaceholder] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setYear(String(new Date().getUTCFullYear()));
    setTitleAr("");
    setTitleEn("");
    setDescriptionAr("");
    setDescriptionEn("");
    setSortOrder(0);
    setPublicationStatus("draft");
    setIsPlaceholder(false);
  };

  const loadForEdit = (row: TimelineMilestoneRow) => {
    setEditingId(row.id);
    setYear(String(row.year));
    setTitleAr(row.titleAr);
    setTitleEn(row.titleEn);
    setDescriptionAr(row.descriptionAr);
    setDescriptionEn(row.descriptionEn);
    setSortOrder(row.sortOrder);
    setPublicationStatus(row.publicationStatus as PublicationStatus);
    setIsPlaceholder(row.isPlaceholder);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const payload = {
      year: Number(year),
      titleAr,
      titleEn,
      descriptionAr,
      descriptionEn,
      sortOrder: Number(sortOrder) || 0,
      publicationStatus,
      isPlaceholder,
    };

    startTransition(async () => {
      const res = editingId
        ? await updateTimelineMilestoneAction(editingId, payload)
        : await createTimelineMilestoneAction(payload);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم حفظ المحطة الزمنية." : "Timeline milestone saved.");
      resetForm();
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await deleteTimelineMilestoneAction(id);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      if (editingId === id) resetForm();
      setSuccessMsg(isAr ? "تم حذف المحطة الزمنية." : "Timeline milestone deleted.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isAr ? "إدارة المسيرة الزمنية" : "Timeline Milestones Manager"}
        </h1>
        <p className="text-sm text-slate-500">
          {isAr
            ? "إدارة محطات تطور المؤسسة (2000–2025+) المعروضة في صفحة من نحن."
            : "Manage company history milestones (2000–2025+) displayed on the About page."}
        </p>
      </div>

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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {editingId
              ? isAr
                ? "تعديل محطة زمنية"
                : "Edit Milestone"
              : isAr
                ? "إضافة محطة زمنية"
                : "Create Milestone"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1">
                <Label>{isAr ? "السنة" : "Year"}</Label>
                <Input
                  type="number"
                  min={1950}
                  max={2100}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  dir="ltr"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "الترتيب" : "Sort Order"}</Label>
                <Input
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "حالة النشر" : "Publication Status"}</Label>
                <select
                  value={publicationStatus}
                  onChange={(e) => setPublicationStatus(e.target.value as PublicationStatus)}
                  className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="draft">{isAr ? "مسودة" : "Draft"}</option>
                  <option value="published">{isAr ? "منشور" : "Published"}</option>
                  <option value="private">{isAr ? "خاص" : "Private"}</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <Label>{isAr ? "العنوان (عربي)" : "Title (AR)"}</Label>
                <Input value={titleAr} onChange={(e) => setTitleAr(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "العنوان (إنجليزي)" : "Title (EN)"}</Label>
                <Input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} dir="ltr" />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <Label>{isAr ? "الوصف (عربي)" : "Description (AR)"}</Label>
                <textarea
                  value={descriptionAr}
                  onChange={(e) => setDescriptionAr(e.target.value)}
                  rows={3}
                  className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "الوصف (إنجليزي)" : "Description (EN)"}</Label>
                <textarea
                  value={descriptionEn}
                  onChange={(e) => setDescriptionEn(e.target.value)}
                  dir="ltr"
                  rows={3}
                  className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isPlaceholder}
                onChange={(e) => setIsPlaceholder(e.target.checked)}
              />
              <span>{isAr ? "محتوى مؤقت" : "Placeholder"}</span>
            </label>

            <div className="flex gap-2">
              <Button type="submit" disabled={isPending}>
                <Plus className="h-4 w-4" />
                {editingId ? (isAr ? "تحديث" : "Update") : isAr ? "إنشاء" : "Create"}
              </Button>
              {editingId ? (
                <Button type="button" variant="outline" onClick={resetForm}>
                  {isAr ? "إلغاء" : "Cancel"}
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {isAr ? `المحطات الزمنية (${items.length})` : `Milestones (${items.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? "السنة" : "Year"}</TableHead>
                <TableHead>{isAr ? "العنوان" : "Title"}</TableHead>
                <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                <TableHead className="text-end">{isAr ? "إجراءات" : "Actions"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-mono font-semibold">{row.year}</TableCell>
                  <TableCell>
                    <p className="font-medium text-slate-900">{isAr ? row.titleAr : row.titleEn}</p>
                    <p className="line-clamp-1 text-xs text-slate-500">
                      {isAr ? row.descriptionAr : row.descriptionEn}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={row.publicationStatus === "published" ? "success" : "secondary"}
                    >
                      {row.publicationStatus}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-end">
                    <div className="flex justify-end gap-1">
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
