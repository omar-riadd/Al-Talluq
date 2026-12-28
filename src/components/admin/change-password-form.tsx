"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { KeyRound } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AdminLocale } from "@/lib/admin/i18n";
import { changeOwnPasswordAction } from "@/lib/admin/ops-actions";

export function ChangePasswordForm({ locale }: { locale: AdminLocale }) {
  const router = useRouter();
  const isAr = locale === "ar";
  const [isPending, startTransition] = useTransition();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (newPassword !== confirmPassword) {
      setErrorMsg(
        isAr
          ? "تأكيد كلمة المرور الجديدة غير متطابق."
          : "New password confirmation does not match.",
      );
      return;
    }

    startTransition(async () => {
      const res = await changeOwnPasswordAction({ currentPassword, newPassword });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      router.replace(res.data.requires2fa ? "/admin/2fa" : "/admin");
      router.refresh();
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <KeyRound className="h-5 w-5" />
            {isAr ? "تغيير كلمة المرور المؤقتة" : "Change Temporary Password"}
          </CardTitle>
          <p className="text-sm text-slate-500">
            {isAr
              ? "يجب تغيير كلمة المرور المؤقتة قبل استخدام لوحة الإدارة."
              : "You must set a new personal password before accessing the admin panel."}
          </p>
        </CardHeader>
        <CardContent>
          {errorMsg ? (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{errorMsg}</AlertDescription>
            </Alert>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <Label>{isAr ? "كلمة المرور المؤقتة الحالية" : "Current Temporary Password"}</Label>
              <Input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                dir="ltr"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "كلمة المرور الجديدة (12+ حرف)" : "New Password (12+ chars)"}</Label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={12}
                dir="ltr"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>{isAr ? "تأكيد كلمة المرور الجديدة" : "Confirm New Password"}</Label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={12}
                dir="ltr"
                required
              />
            </div>
            <Button
              type="submit"
              disabled={isPending}
              className="w-full"
              data-testid="change-password-submit"
            >
              {isAr ? "حفظ كلمة المرور والمتابعة" : "Update Password & Continue"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
