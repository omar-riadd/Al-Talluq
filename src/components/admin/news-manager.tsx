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
import type { PublicMediaOption } from "@/components/admin/services-manager";
import type { AdminLocale } from "@/lib/admin/i18n";
import {
  createNewsPostAction,
  deleteNewsPostAction,
  updateNewsPostAction,
} from "@/lib/admin/supporting-cms-actions";
import type { UserRole } from "@/lib/auth-guard";
import type { PublicationStatus } from "@/lib/validation/admin-cms";

export interface NewsPostRow {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  excerptAr: string;
  excerptEn: string;
  bodyAr: string;
  bodyEn: string;
  coverMediaId: string | null;
  publishedAt: string | null;
  publicationStatus: string;
  isPlaceholder: boolean;
}

function toLocalDatetimeInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 16);
}

export function NewsManager({
  locale,
  role,
  items,
  mediaOptions,
}: {
  locale: AdminLocale;
  role: UserRole;
  items: NewsPostRow[];
  mediaOptions: PublicMediaOption[];
}) {
  const router = useRouter();
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [slug, setSlug] = useState("");
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [excerptAr, setExcerptAr] = useState("");
  const [excerptEn, setExcerptEn] = useState("");
  const [bodyAr, setBodyAr] = useState("");
  const [bodyEn, setBodyEn] = useState("");
  const [coverMediaId, setCoverMediaId] = useState("");
  const [publishedAtInput, setPublishedAtInput] = useState("");
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>("draft");
  const [isPlaceholder, setIsPlaceholder] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setSlug("");
    setTitleAr("");
    setTitleEn("");
    setExcerptAr("");
    setExcerptEn("");
    setBodyAr("");
    setBodyEn("");
    setCoverMediaId("");
    setPublishedAtInput("");
    setPublicationStatus("draft");
    setIsPlaceholder(false);
  };

  const loadForEdit = (row: NewsPostRow) => {
    setEditingId(row.id);
    setSlug(row.slug);
    setTitleAr(row.titleAr);
    setTitleEn(row.titleEn);
    setExcerptAr(row.excerptAr);
    setExcerptEn(row.excerptEn);
    setBodyAr(row.bodyAr);
    setBodyEn(row.bodyEn);
    setCoverMediaId(row.coverMediaId ?? "");
    setPublishedAtInput(toLocalDatetimeInputValue(row.publishedAt));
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
      titleAr,
      titleEn,
      excerptAr,
      excerptEn,
      bodyAr,
      bodyEn,
      coverMediaId: coverMediaId || null,
      publishedAt: publishedAtInput ? new Date(`${publishedAtInput}:00.000Z`).toISOString() : null,
      publicationStatus,
      isPlaceholder,
    };

    startTransition(async () => {
      const res = editingId
        ? await updateNewsPostAction(editingId, payload)
        : await createNewsPostAction(payload);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم حفظ الخبر بنجاح." : "News post saved.");
      resetForm();
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await deleteNewsPostAction(id);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      if (editingId === id) resetForm();
      setSuccessMsg(isAr ? "تم حذف الخبر." : "News post deleted.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isAr ? "إدارة الأخبار والمستجدات" : "News & Updates Manager"}
        </h1>
        <p className="text-sm text-slate-500">
          {isAr
            ? "إنشاء وجدولة الأخبار (نص عادي آمن؛ الأخبار ذات تاريخ النشر المستقبلي تبقى مخفية حتى موعدها)."
            : "Create and schedule bilingual announcements (plain text only; future publishedAt posts remain hidden until scheduled time)."}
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
                ? "تعديل خبر"
                : "Edit News Post"
              : isAr
                ? "إضافة خبر جديد"
                : "Create News Post"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1">
                <Label>{isAr ? "المعرف (ASCII Slug)" : "Slug (ASCII)"}</Label>
                <Input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="new-contract-award-2026"
                  dir="ltr"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "تاريخ النشر (UTC اختياري)" : "Published At (UTC Optional)"}</Label>
                <Input
                  type="datetime-local"
                  value={publishedAtInput}
                  onChange={(e) => setPublishedAtInput(e.target.value)}
                  dir="ltr"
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
              <div className="space-y-1">
                <Label>{isAr ? "مقتطف (عربي)" : "Excerpt (AR)"}</Label>
                <Input value={excerptAr} onChange={(e) => setExcerptAr(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "مقتطف (إنجليزي)" : "Excerpt (EN)"}</Label>
                <Input value={excerptEn} onChange={(e) => setExcerptEn(e.target.value)} dir="ltr" />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <Label>{isAr ? "المحتوى (عربي — نص عادي)" : "Body (AR — Plain Text)"}</Label>
                <textarea
                  value={bodyAr}
                  onChange={(e) => setBodyAr(e.target.value)}
                  rows={5}
                  className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "المحتوى (إنجليزي — نص عادي)" : "Body (EN — Plain Text)"}</Label>
                <textarea
                  value={bodyEn}
                  onChange={(e) => setBodyEn(e.target.value)}
                  dir="ltr"
                  rows={5}
                  className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <Label>{isAr ? "صورة الغلاف (وسيط عام)" : "Cover Image (Public Media)"}</Label>
                <select
                  value={coverMediaId}
                  onChange={(e) => setCoverMediaId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">{isAr ? "— بدون —" : "— None —"}</option>
                  {mediaOptions.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={isPlaceholder}
                    onChange={(e) => setIsPlaceholder(e.target.checked)}
                  />
                  <span>{isAr ? "محتوى مؤقت" : "Placeholder"}</span>
                </label>
              </div>
            </div>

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
            {isAr ? `الأخبار (${items.length})` : `News Posts (${items.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? "المعرف" : "Slug"}</TableHead>
                <TableHead>{isAr ? "العنوان" : "Title"}</TableHead>
                <TableHead>{isAr ? "تاريخ النشر" : "Published At"}</TableHead>
                <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                <TableHead className="text-end">{isAr ? "إجراءات" : "Actions"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-mono text-xs">{row.slug}</TableCell>
                  <TableCell>
                    <p className="font-medium text-slate-900">{isAr ? row.titleAr : row.titleEn}</p>
                    <p className="line-clamp-1 text-xs text-slate-500">
                      {isAr ? row.excerptAr : row.excerptEn}
                    </p>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {row.publishedAt ? row.publishedAt.slice(0, 16).replace("T", " ") : "—"}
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
