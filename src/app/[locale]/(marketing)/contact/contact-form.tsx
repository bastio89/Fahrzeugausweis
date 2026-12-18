"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { submitContact, type ContactState } from "./actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";

export function ContactForm({ defaults }: { defaults?: { name: string; email: string } }) {
  const t = useTranslations("contact");
  const c = useTranslations("common");
  const a = useTranslations("auth");
  const [state, action, pending] = useActionState<ContactState, FormData>(submitContact, { status: "idle" });

  if (state.status === "success") return <Alert tone="success">{t("success")}</Alert>;

  return (
    <form action={action} className="space-y-4 rounded-3xl border border-ink-200/70 bg-white shadow-soft p-6">
      {state.status === "error" && (
        <Alert tone="danger">{state.message === "rateLimit" ? a("errorRateLimit") : c("error")}</Alert>
      )}
      <Field label={t("name")} htmlFor="c-name">
        <Input id="c-name" name="name" required maxLength={120} autoComplete="name" defaultValue={defaults?.name} />
      </Field>
      <Field label={t("email")} htmlFor="c-email">
        <Input id="c-email" name="email" type="email" required maxLength={200} autoComplete="email" defaultValue={defaults?.email} />
      </Field>
      <Field label={t("message")} htmlFor="c-message">
        <Textarea id="c-message" name="message" required minLength={5} maxLength={5000} rows={6} />
      </Field>
      <div className="hidden" aria-hidden="true">
        <label htmlFor="c-website">Website</label>
        <input id="c-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <p className="text-xs text-ink-500">{t("privacyNote")}</p>
      <Button type="submit" disabled={pending}>
        {pending ? c("saving") : t("send")}
      </Button>
    </form>
  );
}
