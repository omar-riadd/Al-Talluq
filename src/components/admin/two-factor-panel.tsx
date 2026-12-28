"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import QRCode from "qrcode";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AdminDictionary } from "@/lib/admin/i18n";
import { authClient } from "@/lib/auth-client";

export interface TwoFactorPanelProps {
  mode: "verify" | "enroll" | "enabled";
  isAdminMandatory: boolean;
  dict: AdminDictionary;
}

function extractSecretFromTotpUri(totpURI: string): string | null {
  try {
    const parsed = new URL(totpURI);
    return parsed.searchParams.get("secret");
  } catch {
    return null;
  }
}

export function TwoFactorPanel({ mode, isAdminMandatory, dict }: TwoFactorPanelProps) {
  const router = useRouter();

  // Enrollment state (never logged to console)
  const [password, setPassword] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [manualSecret, setManualSecret] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);

  // Verification state (never logged to console)
  const [totpCode, setTotpCode] = useState("");
  const [backupCode, setBackupCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (mode === "enabled") {
    return (
      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="space-y-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <CardTitle>{dict.twoFactor.alreadyEnabledTitle}</CardTitle>
          <CardDescription>{dict.twoFactor.alreadyEnabledSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild className="w-full">
            <Link href="/admin">{dict.twoFactor.backToDashboard}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const handleStartEnrollment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setBusy(true);
    try {
      const result = await authClient.twoFactor.enable({ password });
      if (result.error) {
        setErrorMessage(
          result.error.status === 429 ? dict.twoFactor.rateLimited : dict.login.invalidCredentials,
        );
        return;
      }

      const data = result.data;
      if (!data || !("totpURI" in data) || !data.totpURI) {
        setErrorMessage(dict.login.genericError);
        return;
      }

      const totpURI = data.totpURI;
      const codes = data.backupCodes ?? [];

      const dataUrl = await QRCode.toDataURL(totpURI, { width: 220, margin: 2 });
      setQrDataUrl(dataUrl);
      setManualSecret(extractSecretFromTotpUri(totpURI));
      setBackupCodes(codes);
      setPassword("");
    } catch {
      setErrorMessage(dict.login.genericError);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setBusy(true);
    try {
      const result = await authClient.twoFactor.verifyTotp({
        code: totpCode.trim(),
      });
      if (result.error) {
        setErrorMessage(
          result.error.status === 429 ? dict.twoFactor.rateLimited : dict.twoFactor.invalidCode,
        );
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setErrorMessage(dict.twoFactor.invalidCode);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyBackupCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setBusy(true);
    try {
      const result = await authClient.twoFactor.verifyBackupCode({
        code: backupCode.trim(),
      });
      if (result.error) {
        setErrorMessage(
          result.error.status === 429 ? dict.twoFactor.rateLimited : dict.twoFactor.invalidCode,
        );
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setErrorMessage(dict.twoFactor.invalidCode);
    } finally {
      setBusy(false);
    }
  };

  if (mode === "verify") {
    return (
      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="space-y-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <CardTitle>{dict.twoFactor.verifyTitle}</CardTitle>
          <CardDescription>{dict.twoFactor.verifySubtitle}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {errorMessage ? (
            <Alert variant="destructive" data-testid="admin-2fa-error">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <Tabs defaultValue="totp">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="totp" data-testid="2fa-tab-totp">
                {dict.twoFactor.totpTab}
              </TabsTrigger>
              <TabsTrigger value="backup" data-testid="2fa-tab-backup">
                {dict.twoFactor.backupTab}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="totp">
              <form onSubmit={handleVerifyTotp} className="space-y-4 pt-2">
                <div className="space-y-2">
                  <Label htmlFor="totp-verify-code">{dict.twoFactor.totpCodeLabel}</Label>
                  <Input
                    id="totp-verify-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    dir="ltr"
                    maxLength={6}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    data-testid="2fa-totp-input"
                    required
                  />
                </div>
                <Button
                  type="submit"
                  disabled={busy}
                  data-testid="2fa-verify-submit"
                  className="w-full"
                >
                  {busy ? dict.twoFactor.verifying : dict.twoFactor.verifyButton}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="backup">
              <form onSubmit={handleVerifyBackupCode} className="space-y-4 pt-2">
                <div className="space-y-2">
                  <Label htmlFor="backup-verify-code">{dict.twoFactor.backupCodeLabel}</Label>
                  <Input
                    id="backup-verify-code"
                    type="text"
                    dir="ltr"
                    value={backupCode}
                    onChange={(e) => setBackupCode(e.target.value)}
                    data-testid="2fa-backup-input"
                    required
                  />
                </div>
                <Button
                  type="submit"
                  disabled={busy}
                  data-testid="2fa-backup-submit"
                  className="w-full"
                >
                  {busy ? dict.twoFactor.verifying : dict.twoFactor.verifyButton}
                </Button>
              </form>
            </TabsContent>
          </Tabs>

          <Button asChild variant="ghost" className="w-full">
            <Link href="/admin/login">{dict.twoFactor.backToLogin}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Enroll mode
  return (
    <Card className="w-full max-w-lg shadow-sm">
      <CardHeader className="space-y-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-600 text-white">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <CardTitle>{dict.twoFactor.enrollTitle}</CardTitle>
        <CardDescription>{dict.twoFactor.enrollSubtitle}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {isAdminMandatory ? (
          <Alert variant="warning" data-testid="admin-2fa-mandatory-notice">
            <AlertDescription>{dict.twoFactor.mandatoryAdminNotice}</AlertDescription>
          </Alert>
        ) : null}

        {errorMessage ? (
          <Alert variant="destructive" data-testid="admin-2fa-error">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        {!qrDataUrl ? (
          <form onSubmit={handleStartEnrollment} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="enroll-password">{dict.twoFactor.passwordPrompt}</Label>
              <Input
                id="enroll-password"
                type="password"
                dir="ltr"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                data-testid="2fa-enroll-password"
                required
              />
            </div>
            <Button
              type="submit"
              disabled={busy}
              data-testid="2fa-generate-qr-btn"
              className="w-full"
            >
              {busy ? dict.twoFactor.verifying : dict.twoFactor.generateQrButton}
            </Button>
          </form>
        ) : (
          <div className="space-y-5">
            <div className="space-y-3 text-center">
              <p className="text-sm text-slate-700">{dict.twoFactor.scanQrInstruction}</p>
              <div className="inline-block rounded-lg border border-slate-200 bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt="TOTP QR Code"
                  width={220}
                  height={220}
                  data-testid="2fa-qr-image"
                />
              </div>
              {manualSecret ? (
                <div className="rounded-md bg-slate-100 p-3 text-xs">
                  <p className="text-slate-600">{dict.twoFactor.manualSecretLabel}</p>
                  <code
                    dir="ltr"
                    data-testid="2fa-manual-secret"
                    className="mt-1 block break-all font-mono text-sm font-semibold text-slate-900"
                  >
                    {manualSecret}
                  </code>
                </div>
              ) : null}
            </div>

            {backupCodes.length > 0 ? (
              <Alert variant="warning" data-testid="2fa-backup-codes-box">
                <AlertTitle>{dict.twoFactor.backupCodesTitle}</AlertTitle>
                <AlertDescription className="space-y-2">
                  <p>{dict.twoFactor.backupCodesWarning}</p>
                  <ul
                    dir="ltr"
                    className="grid grid-cols-2 gap-1.5 rounded bg-white p-3 font-mono text-xs text-slate-900"
                  >
                    {backupCodes.map((code) => (
                      <li key={code}>{code}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            ) : null}

            <form onSubmit={handleVerifyTotp} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="enroll-totp-code">{dict.twoFactor.totpCodeLabel}</Label>
                <Input
                  id="enroll-totp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  dir="ltr"
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  data-testid="2fa-totp-input"
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={busy}
                data-testid="2fa-verify-submit"
                className="w-full"
              >
                {busy ? dict.twoFactor.verifying : dict.twoFactor.verifyButton}
              </Button>
            </form>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
