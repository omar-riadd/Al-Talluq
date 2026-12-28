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
  createFleetItemAction,
  deleteFleetItemAction,
  updateFleetItemAction,
} from "@/lib/admin/supporting-cms-actions";
import type { UserRole } from "@/lib/auth-guard";
import type { PublicationStatus } from "@/lib/validation/admin-cms";

export interface FleetRow {
  id: string;
  nameAr: string;
  nameEn: string;
  categoryAr: string | null;
  categoryEn: string | null;
  capacitySpecAr: string | null;
  capacitySpecEn: string | null;
  modelYear: number | null;
  ownership: string;
  quantity: number;
  sortOrder: number;
  publicationStatus: string;
  isPlaceholder: boolean;
}

export function FleetManager({
  locale,
  role,
  items,
}: {
  locale: AdminLocale;
  role: UserRole;
  items: FleetRow[];
}) {
  const router = useRouter();
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [categoryAr, setCategoryAr] = useState("");
  const [categoryEn, setCategoryEn] = useState("");
  const [capacitySpecAr, setCapacitySpecAr] = useState("");
  const [capacitySpecEn, setCapacitySpecEn] = useState("");
  const [modelYear, setModelYear] = useState("");
  const [ownership, setOwnership] = useState<"owned" | "rented">("owned");
  const [quantity, setQuantity] = useState(1);
  const [sortOrder, setSortOrder] = useState(0);
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>("draft");
  const [isPlaceholder, setIsPlaceholder] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setNameAr("");
    setNameEn("");
    setCategoryAr("");
    setCategoryEn("");
    setCapacitySpecAr("");
    setCapacitySpecEn("");
    setModelYear("");
    setOwnership("owned");
    setQuantity(1);
    setSortOrder(0);
    setPublicationStatus("draft");
    setIsPlaceholder(false);
  };

  const loadForEdit = (row: FleetRow) => {
    setEditingId(row.id);
    setNameAr(row.nameAr);
    setNameEn(row.nameEn);
    setCategoryAr(row.categoryAr ?? "");
    setCategoryEn(row.categoryEn ?? "");
    setCapacitySpecAr(row.capacitySpecAr ?? "");
    setCapacitySpecEn(row.capacitySpecEn ?? "");
    setModelYear(row.modelYear ? String(row.modelYear) : "");
    setOwnership(row.ownership === "rented" ? "rented" : "owned");
    setQuantity(row.quantity);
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
      nameAr,
      nameEn,
      categoryAr: categoryAr || null,
      categoryEn: categoryEn || null,
      capacitySpecAr: capacitySpecAr || null,
      capacitySpecEn: capacitySpecEn || null,
      modelYear: modelYear ? Number(modelYear) : null,
      ownership,
      quantity: Number(quantity) || 1,
      sortOrder: Number(sortOrder) || 0,
      publicationStatus,
      isPlaceholder,
    };

    startTransition(async () => {
      const res = editingId
        ? await updateFleetItemAction(editingId, payload)
        : await createFleetItemAction(payload);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم حفظ المعدة بنجاح." : "Equipment item saved.");
      resetForm();
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await deleteFleetItemAction(id);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      if (editingId === id) resetForm();
      setSuccessMsg(isAr ? "تم حذف المعدة." : "Equipment item deleted.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isAr ? "إدارة المعدات والأسطول" : "Equipment Fleet Manager"}
        </h1>
        <p className="text-sm text-slate-500">
          {isAr
            ? "إدارة قائمة الآليات والمعدات (يظهر القسم العام عند تفعيل خيار عرض الأسطول في الإعدادات)."
            : "Manage heavy equipment and fleet inventory (shown publicly when Fleet Section is enabled in Settings)."}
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
                ? "تعديل معدة"
                : "Edit Equipment"
              : isAr
                ? "إضافة معدة جديدة"
                : "Create Equipment"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <Label>{isAr ? "اسم المعدة (عربي)" : "Equipment Name (AR)"}</Label>
                <Input value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "اسم المعدة (إنجليزي)" : "Equipment Name (EN)"}</Label>
                <Input value={nameEn} onChange={(e) => setNameEn(e.target.value)} dir="ltr" />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "التصنيف (عربي)" : "Category (AR)"}</Label>
                <Input value={categoryAr} onChange={(e) => setCategoryAr(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "التصنيف (إنجليزي)" : "Category (EN)"}</Label>
                <Input
                  value={categoryEn}
                  onChange={(e) => setCategoryEn(e.target.value)}
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "السعة / المواصفة (عربي)" : "Capacity / Spec (AR)"}</Label>
                <Input value={capacitySpecAr} onChange={(e) => setCapacitySpecAr(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "السعة / المواصفة (إنجليزي)" : "Capacity / Spec (EN)"}</Label>
                <Input
                  value={capacitySpecEn}
                  onChange={(e) => setCapacitySpecEn(e.target.value)}
                  dir="ltr"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-5">
              <div className="space-y-1">
                <Label>{isAr ? "الكمية" : "Quantity"}</Label>
                <Input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "سنة الصنع" : "Model Year"}</Label>
                <Input
                  type="number"
                  min={1970}
                  max={2100}
                  value={modelYear}
                  onChange={(e) => setModelYear(e.target.value)}
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "الملكية" : "Ownership"}</Label>
                <select
                  value={ownership}
                  onChange={(e) => setOwnership(e.target.value as "owned" | "rented")}
                  className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="owned">{isAr ? "مملوكة" : "Owned"}</option>
                  <option value="rented">{isAr ? "مستأجرة" : "Rented"}</option>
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
            {isAr ? `قائمة المعدات (${items.length})` : `Equipment List (${items.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? "المعدة" : "Equipment"}</TableHead>
                <TableHead>{isAr ? "الكمية" : "Qty"}</TableHead>
                <TableHead>{isAr ? "الملكية" : "Ownership"}</TableHead>
                <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                <TableHead className="text-end">{isAr ? "إجراءات" : "Actions"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <p className="font-medium text-slate-900">{isAr ? row.nameAr : row.nameEn}</p>
                    <p className="text-xs text-slate-500">
                      {isAr ? row.capacitySpecAr : row.capacitySpecEn}
                    </p>
                  </TableCell>
                  <TableCell className="font-mono">{row.quantity}</TableCell>
                  <TableCell>{row.ownership}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <Badge
                        variant={row.publicationStatus === "published" ? "success" : "secondary"}
                      >
                        {row.publicationStatus}
                      </Badge>
                      {row.isPlaceholder ? <Badge variant="warning">placeholder</Badge> : null}
                    </div>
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
