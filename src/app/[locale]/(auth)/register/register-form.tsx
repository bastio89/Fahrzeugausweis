"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { AuthCard } from "@/components/auth/auth-card";
import { authErrorKey } from "@/components/auth/errors";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";

export function RegisterForm({ callbackURL, offersConsent }: { callbackURL: string; offersConsent: boolean }) {
  const t = useTranslations("auth");
  const c = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "", terms: false, offersEmail: false });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.password !== form.confirm) return setError(t("passwordMismatch"));
    if (!form.terms) return setError(t("acceptTermsRequired"));
    setPending(true);
    const { error } = await authClient.signUp.email({
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
      locale,
      offersEmail: offersConsent && form.offersEmail,
      callbackURL,
    });
    setPending(false);
    if (error) {
      const key = authErrorKey(error);
      setError(key ? t(key) : c("error"));
      return;
    }
    router.push(`/verify-email?email=${encodeURIComponent(form.email.trim())}`);
  }

  const link = (href: string) => {
    const RichLink = (chunks: React.ReactNode) => (
      <Link href={href} target="_blank" className="text-brand-700 underline">
        {chunks}
      </Link>
    );
    return RichLink;
  };

  return (
    <AuthCard
      title={t("registerTitle")}
      subtitle={t("registerSubtitle")}
      footer={
        <>
          {t("haveAccount")}{" "}
          <Link href="/login" className="font-medium text-brand-700 hover:underline">
            {t("submitLogin")}
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label={t("name")} htmlFor="reg-name">
          <Input id="reg-name" autoComplete="name" required maxLength={100} value={form.name} onChange={set("name")} />
        </Field>
        <Field label={t("email")} htmlFor="reg-email">
          <Input id="reg-email" type="email" autoComplete="email" required value={form.email} onChange={set("email")} />
        </Field>
        <Field label={t("password")} htmlFor="reg-password" hint={t("passwordHint")}>
          <Input
            id="reg-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            maxLength={128}
            value={form.password}
            onChange={set("password")}
          />
        </Field>
        <Field label={t("passwordConfirm")} htmlFor="reg-confirm">
          <Input
            id="reg-confirm"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            value={form.confirm}
            onChange={set("confirm")}
          />
        </Field>
        <label className="flex items-start gap-3 text-sm text-ink-700">
          <Checkbox className="mt-0.5" checked={form.terms} onChange={set("terms")} name="terms" />
          <span>{t.rich("acceptTerms", { terms: link("/terms"), privacy: link("/privacy") })}</span>
        </label>
        {offersConsent && (
          // Separate, optional and unticked: registering works without it (UWG Art. 3 lit. o, revDSG).
          <label className="flex items-start gap-3 text-sm text-ink-700">
            <Checkbox className="mt-0.5" checked={form.offersEmail} onChange={set("offersEmail")} name="offersEmail" />
            <span>
              {t.rich("offersEmailConsent", { more: link("/how-we-earn") })}
            </span>
          </label>
        )}
        <Button type="submit" className="w-full" disabled={pending}>
          {t("submitRegister")}
        </Button>
      </form>
    </AuthCard>
  );
}
