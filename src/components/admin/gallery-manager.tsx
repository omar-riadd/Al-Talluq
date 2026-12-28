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
  createGalleryItemAction,
  deleteGalleryItemAction,
  updateGalleryItemAction,
} from "@/lib/admin/cms-actions";
import type { AdminLocale } from "@/lib/admin/i18n";
import type { UserRole } from "@/lib/auth-guard";
import type { PublicationStatus } from "@/lib/validation/admin-cms";
import type { PublicMediaOption } from "@/components/admin/services-manager";

export interface GalleryRow {
  id: string;
  mediaId: string;
  projectId: string | null;
  category: string;
  titleAr: string;
  titleEn: string;
  captionAr: string;
  captionEn: string;
  sortOrder: number;
  publicationStatus: string;
  isPlaceholder: boolean;
}

export function GalleryManager({
  locale,
  role,
  items,
  mediaOptions,
  projects,
}: {
  locale: AdminLocale;
  role: UserRole;
  items: GalleryRow[];
  mediaOptions: PublicMediaOption[];
  projects: Array<{ id: string; label: string }>;
}) {
  const router = useRouter();
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [mediaId, setMediaId] = useState(mediaOptions[0]?.id ?? "");
  const [projectId, setProjectId] = useState("");
  const [category, setCategory] = useState<
    "construction" | "landscaping" | "supplies" | "infrastructure" | "fleet" | "general"
  >("general");
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [captionAr, setCaptionAr] = useState("");
  const [captionEn, setCaptionEn] = useState("");
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>("draft");
  const [sortOrder, setSortOrder] = useState(0);
  const [isPlaceholder, setIsPlaceholder] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setMediaId(mediaOptions[0]?.id ?? "");
    setProjectId("");
    setCategory("general");
    setTitleAr("");
    setTitleEn("");
    setCaptionAr("");
    setCaptionEn("");
    setPublicationStatus("draft");
    setSortOrder(0);
    setIsPlaceholder(false);
  };

  const loadForEdit = (row: GalleryRow) => {
    setEditingId(row.id);
    setMediaId(row.mediaId);
    setProjectId(row.projectId ?? "");
    setCategory(
      row.category as
        "construction" | "landscaping" | "supplies" | "infrastructure" | "fleet" | "general",
    );
    setTitleAr(row.titleAr);
    setTitleEn(row.titleEn);
    setCaptionAr(row.captionAr);
    setCaptionEn(row.captionEn);
    setPublicationStatus(row.publicationStatus as PublicationStatus);
    setSortOrder(row.sortOrder);
    setIsPlaceholder(row.isPlaceholder);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const payload = {
      mediaId,
      projectId: projectId || null,
      category,
      titleAr,
      titleEn,
      captionAr,
      captionEn,
      sortOrder: Number(sortOrder) || 0,
      publicationStatus,
      isPlaceholder,
    };
    startTransition(async () => {
      const res = editingId
        ? await updateGalleryItemAction(editingId, payload)
        : await createGalleryItemAction(payload);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم حفظ عنصر المعرض." : "Gallery item saved.");
      resetForm();
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await deleteGalleryItemAction(id);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      if (editingId === id) resetForm();
      setSuccessMsg(isAr ? "تم الحذف." : "Deleted.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-8" data-testid="admin-gallery-manager">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">
          {isAr ? "إدارة معرض الصور" : "Gallery Manager"}
        </h1>
        {editingId ? (
          <Button type="button" variant="outline" size="sm" onClick={resetForm}>
            <Plus className="h-4 w-4" />
            <span>{isAr ? "جديد" : "New"}</span>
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
          <CardTitle>{editingId ? (isAr ? "تعديل" : "Edit") : isAr ? "إضافة" : "Create"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="gal-media">{isAr ? "الصورة (عامة فقط)" : "Public Media Asset"}</Label>
              <select
                id="gal-media"
                value={mediaId}
                onChange={(e) => setMediaId(e.target.value)}
                required
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                {mediaOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gal-proj">
                {isAr ? "مشروع مرتبط (اختياري)" : "Linked Project (Optional)"}
              </Label>
              <select
                id="gal-proj"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">—</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gal-tar">{isAr ? "العنوان (عربي)" : "Title (AR)"}</Label>
              <Input
                id="gal-tar"
                dir="rtl"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gal-ten">{isAr ? "العنوان (إنجليزي)" : "Title (EN)"}</Label>
              <Input
                id="gal-ten"
                dir="ltr"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gal-cat">{isAr ? "الفئة" : "Category"}</Label>
              <select
                id="gal-cat"
                value={category}
                onChange={(e) =>
                  setCategory(
                    e.target.value as
                      | "construction"
                      | "landscaping"
                      | "supplies"
                      | "infrastructure"
                      | "fleet"
                      | "general",
                  )
                }
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="general">general</option>
                <option value="construction">construction</option>
                <option value="landscaping">landscaping</option>
                <option value="supplies">supplies</option>
                <option value="infrastructure">infrastructure</option>
                <option value="fleet">fleet</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gal-pub">{isAr ? "حالة النشر" : "Status"}</Label>
              <select
                id="gal-pub"
                value={publicationStatus}
                onChange={(e) => setPublicationStatus(e.target.value as PublicationStatus)}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="draft">draft</option>
                <option value="published">published</option>
                <option value="private">private</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={isPending}>
                {isAr ? "حفظ" : "Save"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? "العنوان" : "Title"}</TableHead>
                <TableHead>{isAr ? "الفئة" : "Category"}</TableHead>
                <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                <TableHead>{isAr ? "الإجراءات" : "Actions"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{isAr ? row.titleAr : row.titleEn}</TableCell>
                  <TableCell>{row.category}</TableCell>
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
