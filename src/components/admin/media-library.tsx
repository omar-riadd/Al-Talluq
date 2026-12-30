"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Copy, Download, FileText, Globe, Trash2, Upload } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  deleteMediaAssetAction,
  publishPrivatePdfAction,
  updateMediaAltAction,
} from "@/lib/admin/media-actions";
import type { AdminMediaAssetDTO } from "@/lib/admin/media-service";
import type { UserRole } from "@/lib/auth-guard";

export interface MediaLibraryProps {
  locale: AdminLocale;
  role: UserRole;
  assets: AdminMediaAssetDTO[];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function MediaLibrary({ locale, role, assets }: MediaLibraryProps) {
  const router = useRouter();
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();

  const [file, setFile] = useState<File | null>(null);
  const [altAr, setAltAr] = useState("");
  const [altEn, setAltEn] = useState("");
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAltAr, setEditAltAr] = useState("");
  const [editAltEn, setEditAltEn] = useState("");

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!file) {
      setErrorMsg(isAr ? "يرجى اختيار ملف أولاً." : "Please select a file first.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("altAr", altAr.trim());
      formData.append("altEn", altEn.trim());

      const res = await fetch("/api/admin/media/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? (isAr ? "فشل رفع الملف." : "Upload failed."));
        return;
      }

      setFile(null);
      setAltAr("");
      setAltEn("");
      setSuccessMsg(isAr ? "تم رفع الملف بنجاح." : "File uploaded successfully.");
      router.refresh();
    } catch {
      setErrorMsg(isAr ? "حدث خطأ أثناء الرفع." : "Unexpected upload error.");
    } finally {
      setUploading(false);
    }
  };

  const handleSaveAlt = (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await updateMediaAltAction({ id, altAr: editAltAr, altEn: editAltEn });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setEditingId(null);
      setSuccessMsg(isAr ? "تم تحديث النص البديل." : "Alt text updated.");
      router.refresh();
    });
  };

  const handlePublishPdf = (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await publishPrivatePdfAction(id);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم نشر ملف PDF في الحاوية العامة." : "PDF published to public bucket.");
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await deleteMediaAssetAction(id);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم حذف الملف بنجاح." : "Media asset deleted.");
      router.refresh();
    });
  };

  const copyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setSuccessMsg(isAr ? "تم النسخ إلى الحافظة." : "Copied to clipboard.");
    } catch {
      // Ignore clipboard failure in headless browsers
    }
  };

  return (
    <div className="space-y-8" data-testid="admin-media-library">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {isAr ? "مكتبة الوسائط" : "Media Library"}
        </h1>
        <p className="text-sm text-slate-600">
          {isAr
            ? "رفع صور JPEG و PNG و WebP (بحد أقصى 4 ميجابايت مع إزالة بيانات EXIF والتحويل إلى WebP) وملفات PDF (تُحفظ خاصة افتراضياً)."
            : "Upload JPEG, PNG, WebP images (<= 4 MB, EXIF stripped & converted to WebP) and PDFs (stored private by default)."}
        </p>
      </div>

      {errorMsg ? (
        <Alert variant="destructive" data-testid="media-error-alert">
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      {successMsg ? (
        <Alert variant="success" data-testid="media-success-alert">
          <AlertDescription>{successMsg}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{isAr ? "رفع ملف جديد" : "Upload New Asset"}</CardTitle>
          <CardDescription>
            {isAr
              ? "الأنواع المسموحة فقط: JPEG, PNG, WebP, PDF (لا يُسمح بملفات SVG). ملفات PDF تُرفع كملفات خاصة ولا يتم تنقيح محتواها تلقائياً."
              : "Allowed formats: JPEG, PNG, WebP, PDF only (no SVG). New PDFs are stored private by default and are not sanitized."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2 md:col-span-3">
              <Label htmlFor="media-file-input">
                {isAr ? "الملف (<= 4 MB)" : "File (<= 4 MB)"}
              </Label>
              <Input
                id="media-file-input"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                data-testid="media-file-input"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="media-alt-ar">
                {isAr ? "النص البديل (عربي)" : "Alt Text (Arabic)"}
              </Label>
              <Input
                id="media-alt-ar"
                value={altAr}
                onChange={(e) => setAltAr(e.target.value)}
                dir="rtl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="media-alt-en">
                {isAr ? "النص البديل (إنجليزي)" : "Alt Text (English)"}
              </Label>
              <Input
                id="media-alt-en"
                value={altEn}
                onChange={(e) => setAltEn(e.target.value)}
                dir="ltr"
              />
            </div>

            <div className="flex items-end">
              <Button
                type="submit"
                disabled={uploading}
                data-testid="media-upload-submit"
                className="w-full"
              >
                <Upload className="h-4 w-4" />
                <span>
                  {uploading
                    ? isAr
                      ? "جارٍ الرفع..."
                      : "Uploading..."
                    : isAr
                      ? "رفع الملف"
                      : "Upload"}
                </span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            {isAr ? `الملفات المرفوعة (${assets.length})` : `Stored Assets (${assets.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {assets.length === 0 ? (
            <p className="text-sm text-slate-500">
              {isAr ? "لا توجد ملفات في المكتبة بعد." : "No media assets uploaded yet."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{isAr ? "النوع / الحالة" : "Type / Visibility"}</TableHead>
                  <TableHead>{isAr ? "المواصفات" : "Metadata"}</TableHead>
                  <TableHead>{isAr ? "النص البديل" : "Bilingual Alt"}</TableHead>
                  <TableHead>{isAr ? "الإجراءات" : "Actions"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assets.map((asset) => {
                  const isEditing = editingId === asset.id;
                  return (
                    <TableRow key={asset.id}>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4 text-slate-500" />
                            <span className="font-mono text-xs" dir="ltr">
                              {asset.mimeType}
                            </span>
                          </div>
                          <div>
                            <Badge
                              variant={asset.bucketVisibility === "public" ? "success" : "warning"}
                            >
                              {asset.bucketVisibility}
                            </Badge>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600 tabular-nums">
                        <div>{formatBytes(asset.sizeBytes)}</div>
                        {asset.width && asset.height ? (
                          <div dir="ltr">
                            {asset.width} × {asset.height}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        {isEditing ? (
                          <div className="space-y-2">
                            <Input
                              value={editAltAr}
                              onChange={(e) => setEditAltAr(e.target.value)}
                              placeholder="Arabic alt"
                              dir="rtl"
                            />
                            <Input
                              value={editAltEn}
                              onChange={(e) => setEditAltEn(e.target.value)}
                              placeholder="English alt"
                              dir="ltr"
                            />
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                disabled={isPending}
                                onClick={() => handleSaveAlt(asset.id)}
                              >
                                {isAr ? "حفظ" : "Save"}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setEditingId(null)}
                              >
                                {isAr ? "إلغاء" : "Cancel"}
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1 text-xs">
                            <p dir="rtl">{asset.altAr || "—"}</p>
                            <p dir="ltr" className="text-slate-500">
                              {asset.altEn || "—"}
                            </p>
                            <Button
                              type="button"
                              size="sm"
                              variant="link"
                              className="h-auto p-0 text-xs"
                              onClick={() => {
                                setEditingId(asset.id);
                                setEditAltAr(asset.altAr);
                                setEditAltEn(asset.altEn);
                              }}
                            >
                              {isAr ? "تعديل النص البديل" : "Edit Alt"}
                            </Button>
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => copyText(asset.publicUrl ?? asset.id)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>{asset.publicUrl ? "URL" : "ID"}</span>
                          </Button>

                          {asset.bucketVisibility === "private" ? (
                            <Button asChild size="sm" variant="outline">
                              <a href={`/api/admin/attachments/${asset.id}`}>
                                <Download className="h-3.5 w-3.5" />
                                <span>{isAr ? "تنزيل" : "Download"}</span>
                              </a>
                            </Button>
                          ) : null}

                          {role === "admin" &&
                          asset.mimeType === "application/pdf" &&
                          asset.bucketVisibility === "private" &&
                          asset.sourceOrigin !== "attachment" ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={isPending}
                              onClick={() => handlePublishPdf(asset.id)}
                            >
                              <Globe className="h-3.5 w-3.5" />
                              <span>{isAr ? "نشر للعامة" : "Make Public"}</span>
                            </Button>
                          ) : null}

                          {role === "admin" ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={isPending}
                              onClick={() => handleDelete(asset.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>{isAr ? "حذف" : "Delete"}</span>
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
