"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { AuthCard } from "@/components/auth/auth-card";
import { authErrorKey } from "@/components/auth/errors";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";

export function ResetForm({ token }: { token: string | null }) {
  const t = useTranslations("auth");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [state, setState] = useState<"idle" | "done" | "invalid">(token ? "idle" : "invalid");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError(t("passwordMismatch"));
    setPending(true);
    const { error } = await authClient.resetPassword({ newPassword: password, token: token! });
    setPending(false);
    if (error) {
      const key = authErrorKey(error);
      if (key === "errorWeakPassword" || key === "errorRateLimit") setError(t(key));
      else setState("invalid");
      return;
    }
    setState("done");
  }

  return (
    <AuthCard title={t("resetTitle")}>
      {state === "done" && (
        <div className="space-y-4">
          <Alert tone="success">{t("resetDone")}</Alert>
          <Link href="/login" className={buttonClasses("primary", "md", "w-full")}>
            {t("submitLogin")}
          </Link>
        </div>
      )}
      {state === "invalid" && (
        <div className="space-y-4">
          <Alert tone="warning">{t("resetInvalid")}</Alert>
          <Link href="/forgot-password" className={buttonClasses("outline", "md", "w-full")}>
            {t("forgotSubmit")}
          </Link>
        </div>
      )}
      {state === "idle" && (
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <Field label={t("password")} htmlFor="reset-password" hint={t("passwordHint")}>
            <Input id="reset-password" type="password" autoComplete="new-password" minLength={10} required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label={t("passwordConfirm")} htmlFor="reset-confirm">
            <Input id="reset-confirm" type="password" autoComplete="new-password" minLength={10} required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
          <Button type="submit" className="w-full" disabled={pending}>
            {t("resetSubmit")}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
