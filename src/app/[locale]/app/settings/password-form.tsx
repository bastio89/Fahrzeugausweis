"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { authErrorKey } from "@/components/auth/errors";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";

export function PasswordForm() {
  const t = useTranslations("settings");
  const a = useTranslations("auth");
  const c = useTranslations("common");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const { error } = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: true });
    setPending(false);
    if (error) {
      const key = authErrorKey(error);
      setMsg({ tone: "danger", text: key ? a(key) : c("error") });
      return;
    }
    setCurrent("");
    setNext("");
    setMsg({ tone: "success", text: t("passwordChanged") });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <h3 className="text-sm font-semibold text-ink-700">{t("changePassword")}</h3>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("currentPassword")} htmlFor="pw-current">
          <Input id="pw-current" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
        </Field>
        <Field label={t("newPassword")} htmlFor="pw-new" hint={a("passwordHint")}>
          <Input id="pw-new" type="password" autoComplete="new-password" minLength={10} required value={next} onChange={(e) => setNext(e.target.value)} />
        </Field>
      </div>
      <Button type="submit" variant="outline" disabled={pending}>
        {t("changePassword")}
      </Button>
    </form>
  );
}
