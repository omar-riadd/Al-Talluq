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
  createClientAction,
  deleteClientAction,
  updateClientAction,
} from "@/lib/admin/cms-actions";
import type { AdminLocale } from "@/lib/admin/i18n";
import type { UserRole } from "@/lib/auth-guard";
import type { PublicationStatus } from "@/lib/validation/admin-cms";
import type { PublicMediaOption } from "@/components/admin/services-manager";

export interface ClientRow {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  sector: string;
  governorateAr: string | null;
  governorateEn: string | null;
  logoMediaId: string | null;
  sortOrder: number;
  publicationStatus: string;
  isPlaceholder: boolean;
}

export function ClientsManager({
  locale,
  role,
  items,
  mediaOptions,
}: {
  locale: AdminLocale;
  role: UserRole;
  items: ClientRow[];
  mediaOptions: PublicMediaOption[];
}) {
  const router = useRouter();
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [slug, setSlug] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [sector, setSector] = useState<"government" | "semi_government" | "private">("government");
  const [governorateAr, setGovernorateAr] = useState("");
  const [governorateEn, setGovernorateEn] = useState("");
  const [logoMediaId, setLogoMediaId] = useState("");
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>("draft");
  const [sortOrder, setSortOrder] = useState(0);
  const [isPlaceholder, setIsPlaceholder] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setSlug("");
    setNameAr("");
    setNameEn("");
    setSector("government");
    setGovernorateAr("");
    setGovernorateEn("");
    setLogoMediaId("");
    setPublicationStatus("draft");
    setSortOrder(0);
    setIsPlaceholder(false);
  };

  const loadForEdit = (row: ClientRow) => {
    setEditingId(row.id);
    setSlug(row.slug);
    setNameAr(row.nameAr);
    setNameEn(row.nameEn);
    setSector(row.sector as "government" | "semi_government" | "private");
    setGovernorateAr(row.governorateAr ?? "");
    setGovernorateEn(row.governorateEn ?? "");
    setLogoMediaId(row.logoMediaId ?? "");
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
      nameAr,
      nameEn,
      sector,
      governorateAr: governorateAr || null,
      governorateEn: governorateEn || null,
      logoMediaId: logoMediaId || null,
      sortOrder: Number(sortOrder) || 0,
      publicationStatus,
      isPlaceholder,
    };
    startTransition(async () => {
      const res = editingId
        ? await updateClientAction(editingId, payload)
        : await createClientAction(payload);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم حفظ الجهة بنجاح." : "Client saved.");
      resetForm();
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await deleteClientAction(id);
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
    <div className="space-y-8" data-testid="admin-clients-manager">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">
          {isAr ? "إدارة الجهات والعملاء" : "Clients Manager"}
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
              <Label htmlFor="cl-slug">Slug</Label>
              <Input
                id="cl-slug"
                dir="ltr"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cl-sector">{isAr ? "القطاع" : "Sector"}</Label>
              <select
                id="cl-sector"
                value={sector}
                onChange={(e) =>
                  setSector(e.target.value as "government" | "semi_government" | "private")
                }
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="government">government</option>
                <option value="semi_government">semi_government</option>
                <option value="private">private</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cl-nar">{isAr ? "الاسم (عربي)" : "Name (AR)"}</Label>
              <Input
                id="cl-nar"
                dir="rtl"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cl-nen">{isAr ? "الاسم (إنجليزي)" : "Name (EN)"}</Label>
              <Input
                id="cl-nen"
                dir="ltr"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cl-logo">{isAr ? "الشعار (عام)" : "Logo (Public Media)"}</Label>
              <select
                id="cl-logo"
                value={logoMediaId}
                onChange={(e) => setLogoMediaId(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">—</option>
                {mediaOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cl-pub">{isAr ? "حالة النشر" : "Status"}</Label>
              <select
                id="cl-pub"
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
                <TableHead>Slug</TableHead>
                <TableHead>{isAr ? "الاسم" : "Name"}</TableHead>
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
                  <TableCell>{isAr ? row.nameAr : row.nameEn}</TableCell>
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
