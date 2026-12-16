"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { AuthCard } from "@/components/auth/auth-card";
import { authErrorKey } from "@/components/auth/errors";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";

export function TwoFactorForm({ next }: { next: string }) {
  const t = useTranslations("auth");
  const c = useTranslations("common");
  const [code, setCode] = useState("");
  const [backup, setBackup] = useState(false);
  const [trustDevice, setTrustDevice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const res = backup
      ? await authClient.twoFactor.verifyBackupCode({ code: code.trim(), trustDevice })
      : await authClient.twoFactor.verifyTotp({ code: code.replace(/\s/g, ""), trustDevice });
    setPending(false);
    if (res.error) {
      const key = authErrorKey(res.error);
      setError(key ? t(key) : c("error"));
      return;
    }
    window.location.href = next;
  }

  return (
    <AuthCard title={t("twoFactorTitle")} subtitle={backup ? undefined : t("twoFactorText")}>
      <form onSubmit={onSubmit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label={t("twoFactorCode")} htmlFor="tf-code">
          <Input
            id="tf-code"
            inputMode={backup ? "text" : "numeric"}
            autoComplete="one-time-code"
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </Field>
        <label className="flex items-center gap-3 text-sm text-ink-700">
          <Checkbox checked={trustDevice} onChange={(e) => setTrustDevice(e.target.checked)} />
          {t("trustDevice")}
        </label>
        <Button type="submit" className="w-full" disabled={pending}>
          {t("twoFactorSubmit")}
        </Button>
        <button type="button" className="text-sm text-brand-700 hover:underline" onClick={() => setBackup((b) => !b)}>
          {backup ? t("twoFactorCode") : t("twoFactorBackup")}
        </button>
      </form>
    </AuthCard>
  );
}
