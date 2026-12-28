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
  createOrgNodeAction,
  deleteOrgNodeAction,
  updateOrgNodeAction,
} from "@/lib/admin/supporting-cms-actions";
import type { UserRole } from "@/lib/auth-guard";
import type { PublicationStatus } from "@/lib/validation/admin-cms";

export interface OrgNodeRow {
  id: string;
  parentId: string | null;
  titleAr: string;
  titleEn: string;
  departmentAr: string | null;
  departmentEn: string | null;
  sortOrder: number;
  publicationStatus: string;
  isPlaceholder: boolean;
}

export function OrgChartManager({
  locale,
  role,
  items,
}: {
  locale: AdminLocale;
  role: UserRole;
  items: OrgNodeRow[];
}) {
  const router = useRouter();
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [parentId, setParentId] = useState("");
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [departmentAr, setDepartmentAr] = useState("");
  const [departmentEn, setDepartmentEn] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>("draft");
  const [isPlaceholder, setIsPlaceholder] = useState(false);

  const labelById = new Map(items.map((item) => [item.id, isAr ? item.titleAr : item.titleEn]));

  const resetForm = () => {
    setEditingId(null);
    setParentId("");
    setTitleAr("");
    setTitleEn("");
    setDepartmentAr("");
    setDepartmentEn("");
    setSortOrder(0);
    setPublicationStatus("draft");
    setIsPlaceholder(false);
  };

  const loadForEdit = (row: OrgNodeRow) => {
    setEditingId(row.id);
    setParentId(row.parentId ?? "");
    setTitleAr(row.titleAr);
    setTitleEn(row.titleEn);
    setDepartmentAr(row.departmentAr ?? "");
    setDepartmentEn(row.departmentEn ?? "");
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
      parentId: parentId || null,
      titleAr,
      titleEn,
      departmentAr: departmentAr || null,
      departmentEn: departmentEn || null,
      sortOrder: Number(sortOrder) || 0,
      publicationStatus,
      isPlaceholder,
    };

    startTransition(async () => {
      const res = editingId
        ? await updateOrgNodeAction(editingId, payload)
        : await createOrgNodeAction(payload);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم حفظ عنصر الهيكل التنظيمي." : "Org chart node saved.");
      resetForm();
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await deleteOrgNodeAction(id);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      if (editingId === id) resetForm();
      setSuccessMsg(isAr ? "تم حذف عنصر الهيكل التنظيمي." : "Org chart node deleted.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isAr ? "إدارة الهيكل التنظيمي" : "Org Chart Manager"}
        </h1>
        <p className="text-sm text-slate-500">
          {isAr
            ? "إدارة المناصب والأقسام في الهيكل التنظيمي المعروض في صفحة من نحن."
            : "Manage roles and departments displayed in the About page organizational chart."}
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
                ? "تعديل منصب/قسم"
                : "Edit Org Node"
              : isAr
                ? "إضافة منصب/قسم"
                : "Create Org Node"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1">
                <Label>{isAr ? "يتبع لـ (العقدة الأم)" : "Reports To (Parent Node)"}</Label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">{isAr ? "— مستوى أعلى (جذر) —" : "— Top Level (Root) —"}</option>
                  {items
                    .filter((item) => item.id !== editingId)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {isAr ? item.titleAr : item.titleEn} ({item.publicationStatus})
                      </option>
                    ))}
                </select>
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
                <Label>{isAr ? "المسمى (عربي)" : "Title (AR)"}</Label>
                <Input value={titleAr} onChange={(e) => setTitleAr(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "المسمى (إنجليزي)" : "Title (EN)"}</Label>
                <Input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} dir="ltr" />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "القسم (عربي — اختياري)" : "Department (AR — Optional)"}</Label>
                <Input value={departmentAr} onChange={(e) => setDepartmentAr(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "القسم (إنجليزي — اختياري)" : "Department (EN — Optional)"}</Label>
                <Input
                  value={departmentEn}
                  onChange={(e) => setDepartmentEn(e.target.value)}
                  dir="ltr"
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
            {isAr ? `عقد الهيكل التنظيمي (${items.length})` : `Org Nodes (${items.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? "المسمى" : "Title"}</TableHead>
                <TableHead>{isAr ? "يتبع لـ" : "Parent"}</TableHead>
                <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                <TableHead className="text-end">{isAr ? "إجراءات" : "Actions"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <p className="font-medium text-slate-900">{isAr ? row.titleAr : row.titleEn}</p>
                    {(isAr ? row.departmentAr : row.departmentEn) ? (
                      <p className="text-xs text-slate-500">
                        {isAr ? row.departmentAr : row.departmentEn}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">
                    {row.parentId ? (labelById.get(row.parentId) ?? "—") : isAr ? "جذر" : "Root"}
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
