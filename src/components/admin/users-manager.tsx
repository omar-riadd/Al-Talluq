"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { KeyRound, ShieldOff, UserPlus } from "lucide-react";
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
  createStaffUserAction,
  resetStaffPasswordAction,
  resetStaffTwoFactorAction,
  updateStaffUserAction,
} from "@/lib/admin/ops-actions";
import type { UserRole } from "@/lib/auth-guard";

export interface StaffUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  twoFactorEnabled: boolean;
  mustChangePassword: boolean;
  createdAt: string;
}

export function UsersManager({
  locale,
  currentUserId,
  items,
}: {
  locale: AdminLocale;
  currentUserId: string;
  items: StaffUserRow[];
}) {
  const router = useRouter();
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [role, setRole] = useState<UserRole>("editor");

  const [resetPwUserId, setResetPwUserId] = useState<string | null>(null);
  const [resetTempPassword, setResetTempPassword] = useState("");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await createStaffUserAction({ name, email, temporaryPassword, role });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setName("");
      setEmail("");
      setTemporaryPassword("");
      setRole("editor");
      setSuccessMsg(
        isAr
          ? "تم إنشاء حساب الموظف (سيُطلب منه تغيير كلمة المرور المؤقتة عند أول تسجيل دخول)."
          : "Staff user created (must change temporary password at first login).",
      );
      router.refresh();
    });
  };

  const handleToggleRoleOrStatus = (
    row: StaffUserRow,
    next: { role: UserRole; isActive: boolean },
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await updateStaffUserAction(row.id, next);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(isAr ? "تم تحديث بيانات الحساب." : "User account updated.");
      router.refresh();
    });
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPwUserId) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await resetStaffPasswordAction(resetPwUserId, {
        temporaryPassword: resetTempPassword,
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setResetPwUserId(null);
      setResetTempPassword("");
      setSuccessMsg(
        isAr
          ? "تمت إعادة تعيين كلمة المرور وإلغاء جميع جلسات المستخدم."
          : "Temporary password reset and user sessions revoked.",
      );
      router.refresh();
    });
  };

  const handleReset2FA = (userId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await resetStaffTwoFactorAction(userId);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(
        isAr
          ? "تمت إعادة تعيين المصادقة الثنائية وإلغاء جميع جلسات المستخدم."
          : "User 2FA reset and active sessions revoked.",
      );
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isAr ? "إدارة المستخدمين والصلاحيات" : "Staff Users & Roles"}
        </h1>
        <p className="text-sm text-slate-500">
          {isAr
            ? "إنشاء حسابات الموظفين وتعيين الأدوار وإعادة تعيين كلمات المرور والمصادقة الثنائية."
            : "Create staff accounts, manage roles/status, and reset passwords or 2FA (immediately revoking sessions)."}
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
            {isAr ? "إنشاء حساب موظف جديد" : "Create New Staff User"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label>{isAr ? "الاسم" : "Full Name"}</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "البريد الإلكتروني" : "Email"}</Label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                dir="ltr"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "كلمة مرور مؤقتة (12+ حرف)" : "Temporary Password (12+ chars)"}</Label>
              <Input
                type="password"
                value={temporaryPassword}
                onChange={(e) => setTemporaryPassword(e.target.value)}
                dir="ltr"
                minLength={12}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "الدور" : "Role"}</Label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="editor">{isAr ? "محرر (editor)" : "Editor"}</option>
                <option value="admin">{isAr ? "مدير (admin)" : "Admin"}</option>
              </select>
            </div>
            <div className="md:col-span-2 lg:col-span-4">
              <Button type="submit" disabled={isPending}>
                <UserPlus className="h-4 w-4" />
                {isAr ? "إنشاء الحساب" : "Create Staff User"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {resetPwUserId ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {isAr ? "إعادة تعيين كلمة المرور المؤقتة" : "Reset Temporary Password"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleResetPassword} className="flex flex-wrap items-end gap-3">
              <div className="min-w-[260px] flex-1 space-y-1">
                <Label>
                  {isAr
                    ? "كلمة المرور المؤقتة الجديدة (12+ حرف)"
                    : "New Temporary Password (12+ chars)"}
                </Label>
                <Input
                  type="password"
                  value={resetTempPassword}
                  onChange={(e) => setResetTempPassword(e.target.value)}
                  minLength={12}
                  dir="ltr"
                  required
                />
              </div>
              <Button type="submit" disabled={isPending}>
                {isAr ? "تأكيد وإلغاء الجلسات" : "Reset & Revoke Sessions"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setResetPwUserId(null);
                  setResetTempPassword("");
                }}
              >
                {isAr ? "إلغاء" : "Cancel"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {isAr ? `حسابات الموظفين (${items.length})` : `Staff Accounts (${items.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? "المستخدم" : "User"}</TableHead>
                <TableHead>{isAr ? "الدور" : "Role"}</TableHead>
                <TableHead>{isAr ? "الحالة والأمان" : "Status & Security"}</TableHead>
                <TableHead className="text-end">{isAr ? "إجراءات" : "Actions"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => {
                const isSelf = row.id === currentUserId;
                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <p className="font-medium text-slate-900">{row.name}</p>
                      <p className="text-xs text-slate-500" dir="ltr">
                        {row.email}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={row.role === "admin" ? "default" : "secondary"}>
                        {row.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={row.isActive ? "success" : "destructive"}>
                          {row.isActive ? (isAr ? "نشط" : "Active") : isAr ? "موقوف" : "Inactive"}
                        </Badge>
                        <Badge variant={row.twoFactorEnabled ? "success" : "warning"}>
                          {row.twoFactorEnabled ? "2FA On" : "2FA Off"}
                        </Badge>
                        {row.mustChangePassword ? (
                          <Badge variant="warning">
                            {isAr ? "تغيير كلمة المرور مطلوب" : "Temp Password"}
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-end">
                      <div className="flex flex-wrap justify-end gap-1">
                        {!isSelf ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isPending}
                              onClick={() =>
                                handleToggleRoleOrStatus(row, {
                                  role: row.role === "admin" ? "editor" : "admin",
                                  isActive: row.isActive,
                                })
                              }
                            >
                              {row.role === "admin"
                                ? isAr
                                  ? "تحويل لمحرر"
                                  : "Make Editor"
                                : isAr
                                  ? "ترقية لمدير"
                                  : "Make Admin"}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant={row.isActive ? "destructive" : "outline"}
                              disabled={isPending}
                              onClick={() =>
                                handleToggleRoleOrStatus(row, {
                                  role: row.role as UserRole,
                                  isActive: !row.isActive,
                                })
                              }
                            >
                              {row.isActive
                                ? isAr
                                  ? "إيقاف"
                                  : "Deactivate"
                                : isAr
                                  ? "تفعيل"
                                  : "Activate"}
                            </Button>
                          </>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => setResetPwUserId(row.id)}
                          title={isAr ? "إعادة تعيين كلمة المرور" : "Reset Password"}
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                        </Button>
                        {row.twoFactorEnabled ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => handleReset2FA(row.id)}
                            title={isAr ? "إعادة تعيين 2FA" : "Reset 2FA"}
                          >
                            <ShieldOff className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
