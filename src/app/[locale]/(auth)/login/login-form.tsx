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

export function LoginForm({ next }: { next: string }) {
  const t = useTranslations("auth");
  const c = useTranslations("common");
  const locale = useLocale();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setInfo(null);
    const { data, error } = await authClient.signIn.email({ email, password, callbackURL: next });
    setPending(false);
    if (error) {
      const key = authErrorKey(error);
      setError(key ? t(key) : c("error"));
      return;
    }
    if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) return; // handled by plugin
    window.location.href = next;
  }

  async function onMagicLink() {
    if (!email) {
      document.getElementById("login-email")?.focus();
      return;
    }
    setPending(true);
    setError(null);
    const { error } = await authClient.signIn.magicLink({ email, callbackURL: next });
    setPending(false);
    if (error) {
      const key = authErrorKey(error);
      setError(key ? t(key) : c("error"));
      return;
    }
    setInfo(t("magicLinkSent"));
  }

  return (
    <AuthCard
      title={t("loginTitle")}
      subtitle={t("loginSubtitle")}
      footer={
        <>
          {t("noAccount")}{" "}
          <Link href="/register" className="font-medium text-brand-700 hover:underline">
            {t("submitRegister")}
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" lang={locale}>
        {error && <Alert tone="danger">{error}</Alert>}
        {info && <Alert tone="success">{info}</Alert>}
        <Field label={t("email")} htmlFor="login-email">
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label={t("password")} htmlFor="login-password">
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm text-brand-700 hover:underline">
            {t("forgotPassword")}
          </Link>
        </div>
        <Button type="submit" className="w-full" disabled={pending}>
          {t("submitLogin")}
        </Button>
        <div className="flex items-center gap-3 text-xs text-ink-400">
          <span className="h-px flex-1 bg-ink-200" />
          {t("or")}
          <span className="h-px flex-1 bg-ink-200" />
        </div>
        <Button type="button" variant="outline" className="w-full" disabled={pending} onClick={onMagicLink}>
          {t("magicLink")}
        </Button>
      </form>
    </AuthCard>
  );
}
