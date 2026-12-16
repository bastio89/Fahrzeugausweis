"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { MailCheck } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { AuthCard } from "@/components/auth/auth-card";
import { authErrorKey } from "@/components/auth/errors";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";

export function VerifyEmail({ email: initial, error: linkError }: { email: string; error: boolean }) {
  const t = useTranslations("auth");
  const c = useTranslations("common");
  const locale = useLocale();
  const [email, setEmail] = useState(initial);
  const [status, setStatus] = useState<"idle" | "sent" | "error">("idle");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function resend() {
    setPending(true);
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: `/${locale}/app` });
    setPending(false);
    if (error) {
      const key = authErrorKey(error);
      setStatus("error");
      setMsg(key ? t(key) : c("error"));
    } else {
      setStatus("sent");
    }
  }

  return (
    <AuthCard title={t("verifyTitle")}>
      <div className="space-y-4">
        <MailCheck className="h-10 w-10 text-brand-700" aria-hidden="true" />
        {linkError && <Alert tone="warning">{t("resetInvalid")}</Alert>}
        <p className="text-ink-700">{t("verifyText")}</p>
        {status === "sent" && <Alert tone="success">{t("verifyResent")}</Alert>}
        {status === "error" && msg && <Alert tone="danger">{msg}</Alert>}
        <Field label={t("email")} htmlFor="verify-email">
          <Input id="verify-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Button variant="outline" className="w-full" disabled={pending || !email} onClick={resend}>
          {t("verifyResend")}
        </Button>
      </div>
    </AuthCard>
  );
}
