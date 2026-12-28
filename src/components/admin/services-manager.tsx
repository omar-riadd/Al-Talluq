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
  createServiceAction,
  deleteServiceAction,
  updateServiceAction,
} from "@/lib/admin/cms-actions";
import type { AdminLocale } from "@/lib/admin/i18n";
import type { UserRole } from "@/lib/auth-guard";
import type { PublicationStatus } from "@/lib/validation/admin-cms";

export interface ServiceRow {
  id: string;
  slug: string;
  pillarCode: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  descriptionAr: string;
  descriptionEn: string;
  capabilitiesAr: string[];
  capabilitiesEn: string[];
  iconKey: string | null;
  coverMediaId: string | null;
  sortOrder: number;
  isFeatured: boolean;
  publicationStatus: string;
  isPlaceholder: boolean;
}

export interface PublicMediaOption {
  id: string;
  label: string;
}

export function ServicesManager({
  locale,
  role,
  items,
  mediaOptions,
}: {
  locale: AdminLocale;
  role: UserRole;
  items: ServiceRow[];
  mediaOptions: PublicMediaOption[];
}) {
  const router = useRouter();
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [slug, setSlug] = useState("");
  const [pillarCode, setPillarCode] = useState("construction");
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [summaryAr, setSummaryAr] = useState("");
  const [summaryEn, setSummaryEn] = useState("");
  const [descriptionAr, setDescriptionAr] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [capabilitiesArText, setCapabilitiesArText] = useState("");
  const [capabilitiesEnText, setCapabilitiesEnText] = useState("");
  const [coverMediaId, setCoverMediaId] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [isFeatured, setIsFeatured] = useState(true);
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>("draft");
  const [isPlaceholder, setIsPlaceholder] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setSlug("");
    setPillarCode("construction");
    setTitleAr("");
    setTitleEn("");
    setSummaryAr("");
    setSummaryEn("");
    setDescriptionAr("");
    setDescriptionEn("");
    setCapabilitiesArText("");
    setCapabilitiesEnText("");
    setCoverMediaId("");
    setSortOrder(0);
    setIsFeatured(true);
    setPublicationStatus("draft");
    setIsPlaceholder(false);
  };

  const loadForEdit = (row: ServiceRow) => {
    setEditingId(row.id);
    setSlug(row.slug);
    setPillarCode(row.pillarCode);
    setTitleAr(row.titleAr);
    setTitleEn(row.titleEn);
    setSummaryAr(row.summaryAr);
    setSummaryEn(row.summaryEn);
    setDescriptionAr(row.descriptionAr);
    setDescriptionEn(row.descriptionEn);
    setCapabilitiesArText(row.capabilitiesAr.join("\n"));
    setCapabilitiesEnText(row.capabilitiesEn.join("\n"));
    setCoverMediaId(row.coverMediaId ?? "");
    setSortOrder(row.sortOrder);
    setIsFeatured(row.isFeatured);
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
      slug,
      pillarCode,
      titleAr,
      titleEn,
      summaryAr,
      summaryEn,
      descriptionAr,
      descriptionEn,
      capabilitiesAr: capabilitiesArText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      capabilitiesEn: capabilitiesEnText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      iconKey: null,
      coverMediaId: coverMediaId || null,
      sortOrder: Number(sortOrder) || 0,
      isFeatured,
      publicationStatus,
      isPlaceholder,
    };

    startTransition(async () => {
      const res = editingId
        ? await updateServiceAction(editingId, payload)
        : await createServiceAction(payload);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم حفظ الخدمة بنجاح." : "Service saved.");
      resetForm();
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await deleteServiceAction(id);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      if (editingId === id) resetForm();
      setSuccessMsg(isAr ? "تم حذف الخدمة." : "Service deleted.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-8" data-testid="admin-services-manager">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">
          {isAr ? "إدارة الخدمات" : "Services Manager"}
        </h1>
        {editingId ? (
          <Button type="button" variant="outline" size="sm" onClick={resetForm}>
            <Plus className="h-4 w-4" />
            <span>{isAr ? "إضافة خدمة جديدة" : "New Service"}</span>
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
                ? "تعديل خدمة"
                : "Edit Service"
              : isAr
                ? "إضافة خدمة جديدة"
                : "Create Service"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="svc-slug">Slug (ASCII kebab-case)</Label>
              <Input
                id="svc-slug"
                dir="ltr"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="svc-pillar">Pillar Code</Label>
              <Input
                id="svc-pillar"
                dir="ltr"
                value={pillarCode}
                onChange={(e) => setPillarCode(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="svc-title-ar">{isAr ? "العنوان (عربي)" : "Title (Arabic)"}</Label>
              <Input
                id="svc-title-ar"
                dir="rtl"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="svc-title-en">{isAr ? "العنوان (إنجليزي)" : "Title (English)"}</Label>
              <Input
                id="svc-title-en"
                dir="ltr"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="svc-summary-ar">{isAr ? "الملخص (عربي)" : "Summary (Arabic)"}</Label>
              <Input
                id="svc-summary-ar"
                dir="rtl"
                value={summaryAr}
                onChange={(e) => setSummaryAr(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="svc-summary-en">
                {isAr ? "الملخص (إنجليزي)" : "Summary (English)"}
              </Label>
              <Input
                id="svc-summary-en"
                dir="ltr"
                value={summaryEn}
                onChange={(e) => setSummaryEn(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="svc-cap-ar">
                {isAr ? "القدرات (عربي — سطر لكل بند)" : "Capabilities AR (one per line)"}
              </Label>
              <textarea
                id="svc-cap-ar"
                dir="rtl"
                rows={4}
                value={capabilitiesArText}
                onChange={(e) => setCapabilitiesArText(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="svc-cap-en">
                {isAr ? "القدرات (إنجليزي — سطر لكل بند)" : "Capabilities EN (one per line)"}
              </Label>
              <textarea
                id="svc-cap-en"
                dir="ltr"
                rows={4}
                value={capabilitiesEnText}
                onChange={(e) => setCapabilitiesEnText(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="svc-cover">
                {isAr ? "صورة الغلاف (عامة فقط)" : "Cover Image (Public)"}
              </Label>
              <select
                id="svc-cover"
                value={coverMediaId}
                onChange={(e) => setCoverMediaId(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">{isAr ? "— بدون —" : "— None —"}</option>
                {mediaOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="svc-status">{isAr ? "حالة النشر" : "Publication Status"}</Label>
                <select
                  id="svc-status"
                  value={publicationStatus}
                  onChange={(e) => setPublicationStatus(e.target.value as PublicationStatus)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="draft">draft</option>
                  <option value="published">published</option>
                  <option value="private">private</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="svc-sort">{isAr ? "الترتيب" : "Sort Order"}</Label>
                <Input
                  id="svc-sort"
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 md:col-span-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                <span>{isAr ? "مميزة" : "Featured"}</span>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isPlaceholder}
                  onChange={(e) => setIsPlaceholder(e.target.checked)}
                />
                <span>{isAr ? "عنصر تجريبي (Placeholder)" : "Is Placeholder"}</span>
              </label>
            </div>

            <div className="md:col-span-2">
              <Button type="submit" disabled={isPending}>
                {editingId
                  ? isAr
                    ? "تحديث الخدمة"
                    : "Update Service"
                  : isAr
                    ? "حفظ الخدمة"
                    : "Save Service"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{isAr ? `الخدمات (${items.length})` : `Services (${items.length})`}</CardTitle>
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
