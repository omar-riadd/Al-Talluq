import Link from "next/link";
import { cookies } from "next/headers";
import { AlertTriangle, CheckCircle2, Inbox, Layers, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ADMIN_LOCALE_COOKIE, getAdminDictionary, parseAdminLocale } from "@/lib/admin/i18n";
import { requireAdminPageAuth } from "@/lib/admin/page-auth";
import {
  getAdminDashboardData,
  getAdminSecurityOverview,
  type CmsEntityKey,
} from "@/lib/queries/admin-dashboard";

export const dynamic = "force-dynamic";

const ENTITY_KEYS: CmsEntityKey[] = [
  "projects",
  "services",
  "awards",
  "clients",
  "gallery",
  "content",
  "timeline",
  "orgNodes",
  "fleet",
  "news",
];

const ENTITY_LIST_HREFS: Record<CmsEntityKey, string> = {
  projects: "/admin/projects",
  services: "/admin/services",
  awards: "/admin/awards",
  clients: "/admin/clients",
  gallery: "/admin/gallery",
  content: "/admin/content",
  timeline: "/admin/timeline",
  orgNodes: "/admin/org-chart",
  fleet: "/admin/fleet",
  news: "/admin/news",
};

export default async function AdminDashboardPage() {
  const user = await requireAdminPageAuth({ roles: ["admin", "editor"], require2FA: true });

  const [dashboard, securityOverview, cookieStore] = await Promise.all([
    getAdminDashboardData(),
    user.role === "admin" ? getAdminSecurityOverview() : Promise.resolve(null),
    cookies(),
  ]);
  const locale = parseAdminLocale(cookieStore.get(ADMIN_LOCALE_COOKIE)?.value);
  const dict = getAdminDictionary(locale);

  return (
    <div className="space-y-8" data-testid="admin-dashboard">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{dict.dashboard.title}</h1>
        <p className="text-sm text-slate-600">{dict.dashboard.subtitle}</p>
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              {dict.dashboard.published}
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold tabular-nums" data-testid="kpi-published-total">
              {dashboard.totals.published}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {dict.dashboard.draft}: {dashboard.totals.draft} · {dict.dashboard.private}:{" "}
              {dashboard.totals.private}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              {dict.dashboard.newInquiries}
            </CardTitle>
            <Inbox className="h-4 w-4 text-slate-700" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold tabular-nums" data-testid="kpi-new-inquiries">
              {dashboard.inquiryCounts.newTotal}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {dict.dashboard.total}: {dashboard.inquiryCounts.total}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              {dict.dashboard.incompleteTranslationsTitle}
            </CardTitle>
            <Layers className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <p
              className="text-3xl font-bold tabular-nums"
              data-testid="kpi-incomplete-translations"
            >
              {dashboard.incompleteTranslations.length}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              {dict.dashboard.placeholdersTitle}
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold tabular-nums" data-testid="kpi-placeholders-remaining">
              {dashboard.totalPlaceholdersRemaining}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Settings: {dashboard.placeholderSettingsFields.length} · Records:{" "}
              {dashboard.placeholderRecords.length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Inquiries by Tab */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle>{dict.dashboard.inquiriesTitle}</CardTitle>
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/inquiries">{dict.dashboard.editLink}</Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(["quote", "vendor", "career", "general"] as const).map((tab) => (
              <div key={tab} className="rounded-md border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-600">{dict.dashboard[tab]}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">
                  {dashboard.inquiryCounts.newByType[tab]}
                </p>
                <p className="text-xs text-slate-500">
                  {dict.dashboard.total}: {dashboard.inquiryCounts.byType[tab]}
                </p>
              </div>
            ))}
          </div>

          {dashboard.inquiryCounts.oldUnarchivedCount > 0 ? (
            <div
              data-testid="old-unarchived-inquiries-alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <p>
                  {locale === "ar"
                    ? `يوجد ${dashboard.inquiryCounts.oldUnarchivedCount} طلب غير مؤرشف مضى عليه أكثر من 12 شهراً${dashboard.inquiryCounts.oldUnarchivedWithCvCount > 0 ? ` (منها ${dashboard.inquiryCounts.oldUnarchivedWithCvCount} بسيرة ذاتية مرفقة)` : ""}. يُرجى مراجعتها وأرشفتها أو محوها وفق سياسة الاحتفاظ.`
                    : `${dashboard.inquiryCounts.oldUnarchivedCount} unarchived inquiry(s) are older than 12 months${dashboard.inquiryCounts.oldUnarchivedWithCvCount > 0 ? ` (${dashboard.inquiryCounts.oldUnarchivedWithCvCount} with attached CV)` : ""}. Review and archive or erase them to keep retention clocks moving.`}
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/inquiries?filter=old-unarchived">
                  {locale === "ar" ? "مراجعة الطلبات القديمة" : "Review Old Unarchived"}
                </Link>
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Admin-Only Staff Security Overview */}
      {securityOverview ? (
        <Card data-testid="admin-security-overview">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{dict.dashboard.securityOverviewTitle}</CardTitle>
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-slate-200 p-4">
                <p className="text-xs text-slate-600">{dict.dashboard.activeStaff}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">
                  {securityOverview.activeStaff}
                </p>
              </div>
              <div className="rounded-md border border-slate-200 p-4">
                <p className="text-xs text-slate-600">{dict.dashboard.adminsWith2fa}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">
                  {securityOverview.adminsWith2FA} / {securityOverview.totalAdmins}
                </p>
              </div>
              <div className="rounded-md border border-slate-200 p-4">
                <p className="text-xs text-slate-600">{dict.dashboard.inactiveStaff}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">
                  {securityOverview.inactiveStaff}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* CMS Content Counts Table */}
      <Card>
        <CardHeader>
          <CardTitle>{dict.dashboard.cmsOverviewTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{dict.dashboard.entityColumn}</TableHead>
                <TableHead>{dict.dashboard.published}</TableHead>
                <TableHead>{dict.dashboard.draft}</TableHead>
                <TableHead>{dict.dashboard.private}</TableHead>
                <TableHead>{dict.dashboard.total}</TableHead>
                <TableHead>{dict.dashboard.actionColumn}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ENTITY_KEYS.map((key) => {
                const counts = dashboard.cmsCounts[key];
                return (
                  <TableRow key={key}>
                    <TableCell className="font-medium">{dict.dashboard.entities[key]}</TableCell>
                    <TableCell className="tabular-nums">
                      <Badge variant="success">{counts.published}</Badge>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      <Badge variant="warning">{counts.draft}</Badge>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      <Badge variant="secondary">{counts.private}</Badge>
                    </TableCell>
                    <TableCell className="tabular-nums font-semibold">{counts.total}</TableCell>
                    <TableCell>
                      <Button asChild variant="outline" size="sm">
                        <Link href={ENTITY_LIST_HREFS[key]}>{dict.dashboard.editLink}</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Placeholders Remaining Tracker */}
      <Card data-testid="placeholders-remaining-card">
        <CardHeader>
          <CardTitle>{dict.dashboard.placeholdersTitle}</CardTitle>
          <CardDescription>
            {dict.dashboard.total}: {dashboard.totalPlaceholdersRemaining}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {dashboard.totalPlaceholdersRemaining === 0 ? (
            <p className="text-sm text-emerald-700">{dict.dashboard.placeholdersEmpty}</p>
          ) : (
            <>
              {dashboard.placeholderSettingsFields.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <h4 className="text-sm font-semibold text-slate-900">
                      {dict.dashboard.placeholdersSettingsGroup} (
                      {dashboard.placeholderSettingsFields.length})
                    </h4>
                    {user.role === "admin" ? (
                      <Button asChild variant="outline" size="sm">
                        <Link href="/admin/settings">{dict.dashboard.editLink}</Link>
                      </Button>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2" data-testid="placeholder-settings-fields">
                    {dashboard.placeholderSettingsFields.map((field) => (
                      <Badge key={field} variant="warning" dir="ltr">
                        {field}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}

              {dashboard.placeholderRecords.length > 0 ? (
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-slate-900">
                    {dict.dashboard.placeholdersRecordsGroup} ({dashboard.placeholderRecords.length}
                    )
                  </h4>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{dict.dashboard.entityColumn}</TableHead>
                        <TableHead>Record</TableHead>
                        <TableHead>{dict.dashboard.statusColumn}</TableHead>
                        <TableHead>{dict.dashboard.actionColumn}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {dashboard.placeholderRecords.map((item) => (
                        <TableRow key={`${item.entity}-${item.id}`}>
                          <TableCell className="font-medium">
                            {dict.dashboard.entities[item.entity]}
                          </TableCell>
                          <TableCell>{item.label}</TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                item.publicationStatus === "published" ? "success" : "warning"
                              }
                            >
                              {item.publicationStatus}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button asChild variant="outline" size="sm">
                              <Link href={item.editHref}>{dict.dashboard.editLink}</Link>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      {/* Incomplete Translations */}
      <Card data-testid="incomplete-translations-card">
        <CardHeader>
          <CardTitle>{dict.dashboard.incompleteTranslationsTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          {dashboard.incompleteTranslations.length === 0 ? (
            <p className="text-sm text-emerald-700">{dict.dashboard.incompleteTranslationsEmpty}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{dict.dashboard.entityColumn}</TableHead>
                  <TableHead>Record</TableHead>
                  <TableHead>{dict.dashboard.missingFieldsColumn}</TableHead>
                  <TableHead>{dict.dashboard.actionColumn}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dashboard.incompleteTranslations.map((item) => (
                  <TableRow key={`${item.entity}-${item.id}`}>
                    <TableCell className="font-medium">
                      {dict.dashboard.entities[item.entity]}
                    </TableCell>
                    <TableCell>{item.label}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {item.missingFields.map((f) => (
                          <Badge key={f} variant="destructive" dir="ltr">
                            {f}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button asChild variant="outline" size="sm">
                        <Link href={item.editHref}>{dict.dashboard.editLink}</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
