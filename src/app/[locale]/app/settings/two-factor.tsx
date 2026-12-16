"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import QRCode from "qrcode";
import { ShieldCheck, ShieldOff } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { authErrorKey } from "@/components/auth/errors";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";

type Step = "idle" | "password" | "verify" | "done";

export function TwoFactorSection({ enabled: initial }: { enabled: boolean }) {
  const t = useTranslations("settings");
  const a = useTranslations("auth");
  const c = useTranslations("common");
  const [enabled, setEnabled] = useState(initial);
  const [step, setStep] = useState<Step>("idle");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const fail = (err: { code?: string; status?: number } | null) => {
    const key = authErrorKey(err);
    setError(key ? a(key) : c("error"));
  };

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    if (enabled) {
      const { error } = await authClient.twoFactor.disable({ password });
      setPending(false);
      if (error) return fail(error);
      setEnabled(false);
      setStep("idle");
      setPassword("");
      return;
    }
    const { data, error } = await authClient.twoFactor.enable({ password });
    setPending(false);
    if (error || !data || !("totpURI" in data)) return fail(error);
    setBackupCodes(data.backupCodes);
    setSecret(new URL(data.totpURI).searchParams.get("secret"));
    setQr(await QRCode.toDataURL(data.totpURI, { margin: 1, width: 200 }));
    setStep("verify");
    setPassword("");
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { error } = await authClient.twoFactor.verifyTotp({ code: code.replace(/\s/g, "") });
    setPending(false);
    if (error) return fail(error);
    setEnabled(true);
    setStep("done");
  }

  return (
    <div className="space-y-4 border-t border-ink-100 pt-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-ink-700">{t("twoFactor")}</h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-600">
            {enabled ? <ShieldCheck className="h-4 w-4 text-emerald-600" /> : <ShieldOff className="h-4 w-4 text-ink-400" />}
            {enabled ? t("twoFactorEnabled") : t("twoFactorDisabled")}
          </p>
        </div>
        {step === "idle" && (
          <Button variant="outline" onClick={() => setStep("password")}>
            {enabled ? t("twoFactorDisable") : t("twoFactorEnable")}
          </Button>
        )}
      </div>
      {error && <Alert tone="danger">{error}</Alert>}

      {step === "password" && (
        <form onSubmit={submitPassword} className="flex flex-wrap items-end gap-3">
          <Field label={t("twoFactorPasswordPrompt")} htmlFor="tf-pass" className="min-w-64 flex-1">
            <Input id="tf-pass" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Button type="submit" disabled={pending}>
            {enabled ? t("twoFactorDisable") : t("twoFactorEnable")}
          </Button>
          <Button variant="ghost" onClick={() => setStep("idle")}>
            {c("cancel")}
          </Button>
        </form>
      )}

      {step === "verify" && (
        <div className="space-y-4 rounded-xl bg-ink-50 p-4">
          <p className="text-sm text-ink-700">{t("twoFactorScan")}</p>
          <div className="flex flex-wrap items-start gap-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {qr && <img src={qr} alt="QR" width={200} height={200} className="rounded-lg bg-white p-2" />}
            <div className="space-y-2 text-sm">
              <p className="font-medium">{t("twoFactorSecret")}</p>
              <code className="block break-all rounded bg-white px-2 py-1 font-mono text-xs" data-testid="totp-secret">
                {secret}
              </code>
            </div>
          </div>
          <div>
            <p className="text-sm font-medium">{t("twoFactorBackupCodes")}</p>
            <ul className="mt-2 grid grid-cols-2 gap-1 font-mono text-xs sm:grid-cols-5">
              {backupCodes.map((b) => (
                <li key={b} className="rounded bg-white px-2 py-1">
                  {b}
                </li>
              ))}
            </ul>
          </div>
          <form onSubmit={submitCode} className="flex flex-wrap items-end gap-3">
            <Field label={a("twoFactorCode")} htmlFor="tf-verify">
              <Input id="tf-verify" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} />
            </Field>
            <Button type="submit" disabled={pending}>
              {t("twoFactorVerify")}
            </Button>
          </form>
        </div>
      )}
      {step === "done" && <Alert tone="success">{t("twoFactorEnabled")}</Alert>}
    </div>
  );
}
