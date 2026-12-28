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
  createContentBlockAction,
  deleteContentBlockAction,
  updateContentBlockAction,
} from "@/lib/admin/supporting-cms-actions";
import type { UserRole } from "@/lib/auth-guard";
import type { PublicationStatus } from "@/lib/validation/admin-cms";

export interface ContentBlockRow {
  id: string;
  sectionKey: string;
  groupName: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  mediaId: string | null;
  sortOrder: number;
  publicationStatus: string;
  isPlaceholder: boolean;
}

type GroupName = "about" | "values" | "home" | "legal" | "contact";

export function ContentManager({
  locale,
  role,
  items,
  mediaOptions,
}: {
  locale: AdminLocale;
  role: UserRole;
  items: ContentBlockRow[];
  mediaOptions: PublicMediaOption[];
}) {
  const router = useRouter();
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [sectionKey, setSectionKey] = useState("");
  const [groupName, setGroupName] = useState<GroupName>("about");
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [bodyAr, setBodyAr] = useState("");
  const [bodyEn, setBodyEn] = useState("");
  const [mediaId, setMediaId] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>("draft");
  const [isPlaceholder, setIsPlaceholder] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setSectionKey("");
    setGroupName("about");
    setTitleAr("");
    setTitleEn("");
    setBodyAr("");
    setBodyEn("");
    setMediaId("");
    setSortOrder(0);
    setPublicationStatus("draft");
    setIsPlaceholder(false);
  };

  const loadForEdit = (row: ContentBlockRow) => {
    setEditingId(row.id);
    setSectionKey(row.sectionKey);
    setGroupName((row.groupName as GroupName) || "about");
    setTitleAr(row.titleAr);
    setTitleEn(row.titleEn);
    setBodyAr(row.bodyAr);
    setBodyEn(row.bodyEn);
    setMediaId(row.mediaId ?? "");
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
      sectionKey,
      groupName,
      titleAr,
      titleEn,
      bodyAr,
      bodyEn,
      mediaId: mediaId || null,
      sortOrder: Number(sortOrder) || 0,
      publicationStatus,
      isPlaceholder,
    };

    startTransition(async () => {
      const res = editingId
        ? await updateContentBlockAction(editingId, payload)
        : await createContentBlockAction(payload);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم حفظ كتلة المحتوى بنجاح." : "Content block saved.");
      resetForm();
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await deleteContentBlockAction(id);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      if (editingId === id) resetForm();
      setSuccessMsg(isAr ? "تم حذف كتلة المحتوى." : "Content block deleted.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isAr ? "إدارة كتل المحتوى" : "Content Blocks Manager"}
        </h1>
        <p className="text-sm text-slate-500">
          {isAr
            ? "تحرير نصوص من نحن، كلمة المدير العام، الرؤية والرسالة، القيم، السلامة، وسياسة الخصوصية (نص عادي آمن)."
            : "Edit About, GM Message, Vision & Mission, Core Values, HSE, and /privacy copy (plain text only)."}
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
                ? "تعديل كتلة المحتوى"
                : "Edit Content Block"
              : isAr
                ? "إضافة كتلة محتوى جديدة"
                : "Create Content Block"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1">
                <Label>{isAr ? "المفتاح (ASCII)" : "Section Key (ASCII)"}</Label>
                <Input
                  value={sectionKey}
                  onChange={(e) => setSectionKey(e.target.value)}
                  placeholder="privacy_policy"
                  dir="ltr"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "المجموعة" : "Group"}</Label>
                <select
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value as GroupName)}
                  className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="about">about</option>
                  <option value="values">values</option>
                  <option value="home">home</option>
                  <option value="legal">legal</option>
                  <option value="contact">contact</option>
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
                <Label>{isAr ? "النص (عربي — نص عادي)" : "Body (AR — Plain Text)"}</Label>
                <textarea
                  value={bodyAr}
                  onChange={(e) => setBodyAr(e.target.value)}
                  rows={5}
                  className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label>{isAr ? "النص (إنجليزي — نص عادي)" : "Body (EN — Plain Text)"}</Label>
                <textarea
                  value={bodyEn}
                  onChange={(e) => setBodyEn(e.target.value)}
                  dir="ltr"
                  rows={5}
                  className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1">
                <Label>{isAr ? "وسيط عام (اختياري)" : "Public Media (Optional)"}</Label>
                <select
                  value={mediaId}
                  onChange={(e) => setMediaId(e.target.value)}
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
            {isAr ? `كتل المحتوى (${items.length})` : `Content Blocks (${items.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? "المفتاح" : "Key"}</TableHead>
                <TableHead>{isAr ? "المجموعة" : "Group"}</TableHead>
                <TableHead>{isAr ? "العنوان" : "Title"}</TableHead>
                <TableHead>{isAr ? "الحالة" : "Status"}</TableHead>
                <TableHead className="text-end">{isAr ? "إجراءات" : "Actions"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-mono text-xs">{row.sectionKey}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{row.groupName}</Badge>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-slate-900">{isAr ? row.titleAr : row.titleEn}</p>
                    <p className="line-clamp-1 text-xs text-slate-500">
                      {isAr ? row.bodyAr : row.bodyEn}
                    </p>
                  </TableCell>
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
