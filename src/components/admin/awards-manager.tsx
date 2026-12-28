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
import { createAwardAction, deleteAwardAction, updateAwardAction } from "@/lib/admin/cms-actions";
import type { AdminLocale } from "@/lib/admin/i18n";
import type { UserRole } from "@/lib/auth-guard";
import type { PublicationStatus } from "@/lib/validation/admin-cms";
import type { PublicMediaOption } from "@/components/admin/services-manager";

export interface AwardRow {
  id: string;
  slug: string;
  category: string;
  titleAr: string;
  titleEn: string;
  issuerAr: string;
  issuerEn: string;
  summaryAr: string;
  summaryEn: string;
  awardYear: number | null;
  clientEntityId: string | null;
  mediaId: string | null;
  sortOrder: number;
  publicationStatus: string;
  isPlaceholder: boolean;
}

export function AwardsManager({
  locale,
  role,
  items,
  mediaOptions,
}: {
  locale: AdminLocale;
  role: UserRole;
  items: AwardRow[];
  mediaOptions: PublicMediaOption[];
}) {
  const router = useRouter();
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [slug, setSlug] = useState("");
  const [category, setCategory] = useState<
    "award" | "certification" | "classification" | "appreciation"
  >("classification");
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [issuerAr, setIssuerAr] = useState("");
  const [issuerEn, setIssuerEn] = useState("");
  const [summaryAr, setSummaryAr] = useState("");
  const [summaryEn, setSummaryEn] = useState("");
  const [awardYear, setAwardYear] = useState("");
  const [mediaId, setMediaId] = useState("");
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>("draft");
  const [sortOrder, setSortOrder] = useState(0);
  const [isPlaceholder, setIsPlaceholder] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setSlug("");
    setCategory("classification");
    setTitleAr("");
    setTitleEn("");
    setIssuerAr("");
    setIssuerEn("");
    setSummaryAr("");
    setSummaryEn("");
    setAwardYear("");
    setMediaId("");
    setPublicationStatus("draft");
    setSortOrder(0);
    setIsPlaceholder(false);
  };

  const loadForEdit = (row: AwardRow) => {
    setEditingId(row.id);
    setSlug(row.slug);
    setCategory(row.category as "award" | "certification" | "classification" | "appreciation");
    setTitleAr(row.titleAr);
    setTitleEn(row.titleEn);
    setIssuerAr(row.issuerAr);
    setIssuerEn(row.issuerEn);
    setSummaryAr(row.summaryAr);
    setSummaryEn(row.summaryEn);
    setAwardYear(row.awardYear ? String(row.awardYear) : "");
    setMediaId(row.mediaId ?? "");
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
      slug,
      category,
      titleAr,
      titleEn,
      issuerAr,
      issuerEn,
      summaryAr,
      summaryEn,
      awardYear: awardYear ? Number(awardYear) : null,
      clientEntityId: null,
      mediaId: mediaId || null,
      sortOrder: Number(sortOrder) || 0,
      publicationStatus,
      isPlaceholder,
    };
    startTransition(async () => {
      const res = editingId
        ? await updateAwardAction(editingId, payload)
        : await createAwardAction(payload);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم حفظ السجل بنجاح." : "Credential/award saved.");
      resetForm();
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await deleteAwardAction(id);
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
    <div className="space-y-8" data-testid="admin-awards-manager">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">
          {isAr ? "التصنيفات والشهادات" : "Awards & Credentials Manager"}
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
              <Label htmlFor="aw-slug">Slug</Label>
              <Input
                id="aw-slug"
                dir="ltr"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="aw-cat">{isAr ? "الفئة" : "Category"}</Label>
              <select
                id="aw-cat"
                value={category}
                onChange={(e) =>
                  setCategory(
                    e.target.value as "award" | "certification" | "classification" | "appreciation",
                  )
                }
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="classification">classification</option>
                <option value="certification">certification</option>
                <option value="award">award</option>
                <option value="appreciation">appreciation</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="aw-tar">{isAr ? "العنوان (عربي)" : "Title (AR)"}</Label>
              <Input
                id="aw-tar"
                dir="rtl"
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="aw-ten">{isAr ? "العنوان (إنجليزي)" : "Title (EN)"}</Label>
              <Input
                id="aw-ten"
                dir="ltr"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="aw-iar">{isAr ? "الجهة المانحة (عربي)" : "Issuer (AR)"}</Label>
              <Input
                id="aw-iar"
                dir="rtl"
                value={issuerAr}
                onChange={(e) => setIssuerAr(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="aw-ien">{isAr ? "الجهة المانحة (إنجليزي)" : "Issuer (EN)"}</Label>
              <Input
                id="aw-ien"
                dir="ltr"
                value={issuerEn}
                onChange={(e) => setIssuerEn(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="aw-media">
                {isAr ? "صورة عامة اختيارية" : "Optional Public Image"}
              </Label>
              <select
                id="aw-media"
                value={mediaId}
                onChange={(e) => setMediaId(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">
                  {isAr ? "— نص فقط (موصى به) —" : "— Text only (recommended) —"}
                </option>
                {mediaOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="aw-year">{isAr ? "السنة" : "Year"}</Label>
                <Input
                  id="aw-year"
                  type="number"
                  value={awardYear}
                  onChange={(e) => setAwardYear(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="aw-pub">{isAr ? "حالة النشر" : "Status"}</Label>
                <select
                  id="aw-pub"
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
