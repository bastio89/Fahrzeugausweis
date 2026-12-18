"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Send } from "lucide-react";
import { inviteMemberAction, type InviteState } from "@/app/[locale]/app/vehicles/[id]/household-actions";
import { buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/form";

export function HouseholdInviteForm({ vehicleId, locale }: { vehicleId: string; locale: string }) {
  const t = useTranslations("household");
  const [state, action, pending] = useActionState<InviteState, FormData>(inviteMemberAction, {});
  return (
    <form action={action} className="space-y-2" data-testid="household-invite">
      <input type="hidden" name="vehicleId" value={vehicleId} />
      <input type="hidden" name="locale" value={locale} />
      <label htmlFor="household-email" className="block text-sm font-medium text-ink-700">
        {t("inviteLabel")}
      </label>
      <div className="flex flex-wrap gap-2">
        <Input
          id="household-email"
          name="email"
          type="email"
          required
          autoComplete="off"
          placeholder={t("invitePlaceholder")}
          className="min-w-0 flex-1 basis-48"
          aria-describedby="household-invite-status"
          key={state.ok ? state.email : "form"}
        />
        <button type="submit" disabled={pending} className={buttonClasses("outline", "md")}>
          <Send className="h-4 w-4" aria-hidden="true" />
          {t("invite")}
        </button>
      </div>
      <p id="household-invite-status" aria-live="polite" className="text-xs" data-testid="household-invite-status">
        {state.ok && <span className="text-brand-800">{t("invited", { email: state.email ?? "" })}</span>}
        {state.error && <span className="text-red-700">{t(`errors.${state.error}`)}</span>}
      </p>
    </form>
  );
}
