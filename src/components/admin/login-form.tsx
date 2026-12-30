"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Lock } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AdminDictionary } from "@/lib/admin/i18n";
import { authClient } from "@/lib/auth-client";

// Disable Zod v4 JIT Function("") probe so strict production CSP without 'unsafe-eval' never fires a violation.
z.config({ jitless: true });

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

type LoginValues = z.infer<typeof loginSchema>;

export function AdminLoginForm({ dict }: { dict: AdminDictionary }) {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginValues) => {
    setErrorMessage(null);
    try {
      const result = await authClient.signIn.email({
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });

      if (result.error) {
        const status = result.error.status;
        if (status === 429) {
          setErrorMessage(dict.login.rateLimited);
        } else if (status === 401 || status === 400) {
          setErrorMessage(dict.login.invalidCredentials);
        } else {
          setErrorMessage(dict.login.genericError);
        }
        return;
      }

      const data = result.data as { twoFactorRedirect?: boolean } | null;
      if (data?.twoFactorRedirect) {
        router.replace("/admin/2fa?mode=verify");
        router.refresh();
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setErrorMessage(dict.login.genericError);
    }
  };

  return (
    <Card className="w-full max-w-md shadow-sm">
      <CardHeader className="space-y-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
          <Lock className="h-5 w-5" />
        </div>
        <CardTitle>{dict.login.title}</CardTitle>
        <CardDescription>{dict.login.subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {errorMessage ? (
            <Alert variant="destructive" data-testid="admin-login-error">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="admin-email">{dict.login.emailLabel}</Label>
            <Input
              id="admin-email"
              type="email"
              dir="ltr"
              autoComplete="email"
              required
              data-testid="admin-login-email"
              {...register("email")}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="admin-password">{dict.login.passwordLabel}</Label>
            <Input
              id="admin-password"
              type="password"
              dir="ltr"
              autoComplete="current-password"
              required
              data-testid="admin-login-password"
              {...register("password")}
            />
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            data-testid="admin-login-submit"
            className="w-full"
          >
            {isSubmitting ? dict.login.submitting : dict.login.submit}
          </Button>

          <p className="pt-2 text-center text-xs text-slate-500">{dict.login.noPublicSignUp}</p>
        </form>
      </CardContent>
    </Card>
  );
}
