"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { AuthCard } from "@/components/auth/auth-card";
import { authErrorKey } from "@/components/auth/errors";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";

export function ForgotForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sent" | "rate">("idle");
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: `/${locale}/reset-password` });
    setPending(false);
    // Always show the same message (no account enumeration), except for rate limiting.
    setState(authErrorKey(error) === "errorRateLimit" ? "rate" : "sent");
  }

  return (
    <AuthCard
      title={t("forgotTitle")}
      subtitle={t("forgotSubtitle")}
      footer={
        <Link href="/login" className="text-brand-700 hover:underline">
          {t("submitLogin")}
        </Link>
      }
    >
      {state === "sent" ? (
        <Alert tone="success">{t("forgotSent")}</Alert>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {state === "rate" && <Alert tone="danger">{t("errorRateLimit")}</Alert>}
          <Field label={t("email")} htmlFor="forgot-email">
            <Input id="forgot-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Button type="submit" className="w-full" disabled={pending}>
            {t("forgotSubmit")}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
