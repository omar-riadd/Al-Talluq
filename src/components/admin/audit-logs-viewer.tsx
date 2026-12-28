"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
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

export interface AuditLogRow {
  id: string;
  userId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string | null;
  createdAt: string;
}

export function AuditLogsViewer({ locale, items }: { locale: AdminLocale; items: AuditLogRow[] }) {
  const isAr = locale === "ar";
  const [actionFilter, setActionFilter] = useState("all");
  const [entityFilter, setEntityFilter] = useState("all");
  const [search, setSearch] = useState("");

  const actions = Array.from(new Set(items.map((i) => i.action))).sort();
  const entities = Array.from(new Set(items.map((i) => i.entityType))).sort();

  const filtered = items.filter((row) => {
    if (actionFilter !== "all" && row.action !== actionFilter) return false;
    if (entityFilter !== "all" && row.entityType !== entityFilter) return false;
    if (search.trim().length > 0) {
      const q = search.trim().toLowerCase();
      const hay =
        `${row.actorName ?? ""} ${row.actorEmail ?? ""} ${row.action} ${row.entityType} ${row.summary ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isAr ? "سجل التدقيق والعمليات" : "Immutable Audit Logs"}
        </h1>
        <p className="text-sm text-slate-500">
          {isAr
            ? "سجل للقراءة فقط لجميع عمليات الإنشاء والتعديل والحذف والتصدير ومحو البيانات."
            : "Read-only audit trail of all admin mutations, theme switches, exports, resets, and PDPL erasures."}
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-4 pt-6 md:grid-cols-3">
          <div className="space-y-1">
            <Label>{isAr ? "نوع العملية" : "Action"}</Label>
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="all">{isAr ? "الكل" : "All Actions"}</option>
              {actions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label>{isAr ? "الكيان" : "Entity Type"}</Label>
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="all">{isAr ? "الكل" : "All Entities"}</option>
              {entities.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label>{isAr ? "بحث" : "Search"}</Label>
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? "المستخدم أو الملخص..." : "Actor or summary..."}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {isAr ? `السجلات (${filtered.length})` : `Log Entries (${filtered.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? "الوقت (UTC)" : "Timestamp (UTC)"}</TableHead>
                <TableHead>{isAr ? "المستخدم" : "Actor"}</TableHead>
                <TableHead>{isAr ? "العملية" : "Action"}</TableHead>
                <TableHead>{isAr ? "الكيان" : "Entity"}</TableHead>
                <TableHead>{isAr ? "الملخص" : "Summary"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="whitespace-nowrap font-mono text-xs">
                    {row.createdAt.slice(0, 19).replace("T", " ")}
                  </TableCell>
                  <TableCell>
                    <p className="text-xs font-medium text-slate-900">
                      {row.actorName ?? (isAr ? "النظام" : "System")}
                    </p>
                    {row.actorEmail ? (
                      <p className="text-xs text-slate-500" dir="ltr">
                        {row.actorEmail}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{row.action}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{row.entityType}</TableCell>
                  <TableCell className="text-xs text-slate-700">{row.summary ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
