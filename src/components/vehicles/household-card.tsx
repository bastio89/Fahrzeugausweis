import { getTranslations } from "next-intl/server";
import { Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getLimits } from "@/lib/limits";
import { listMembers, listOpenInvites, type VehicleAccess } from "@/lib/vehicles/access";
import { formatDate } from "@/lib/utils";
import { leaveVehicleAction, removeMemberAction, revokeInviteAction } from "@/app/[locale]/app/vehicles/[id]/household-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { HouseholdInviteForm } from "./household-invite-form";

/** Household sharing on the vehicle overview: management for the owner, a note and "leave" for members. */
export async function HouseholdCard({ access, locale }: { access: VehicleAccess; locale: string }) {
  const t = await getTranslations("household");
  const v = access.vehicle;
  const hidden = (extra: Record<string, string> = {}) => (
    <>
      <input type="hidden" name="vehicleId" value={v.id} />
      <input type="hidden" name="locale" value={locale} />
      {Object.entries(extra).map(([k, val]) => (
        <input key={k} type="hidden" name={k} value={val} />
      ))}
    </>
  );

  const title = (
    <CardHeader>
      <CardTitle className="flex items-center gap-2 text-base">
        <Users className="h-[1.125rem] w-[1.125rem] text-brand-700" aria-hidden="true" />
        {t("title")}
      </CardTitle>
    </CardHeader>
  );

  if (access.role === "member") {
    return (
      <Card data-testid="household-card">
        {title}
        <CardContent className="space-y-3 text-sm text-ink-700">
          <p>{t("memberText", { name: access.ownerName })}</p>
          <form action={leaveVehicleAction}>
            {hidden()}
            <ConfirmButton message={t("leaveConfirm")} className="text-sm font-medium text-ink-600 underline" data-testid="household-leave">
              {t("leave")}
            </ConfirmButton>
          </form>
        </CardContent>
      </Card>
    );
  }

  const [{ limits }, members, invites] = await Promise.all([getLimits(v.userId), listMembers(v.id), listOpenInvites(v.id)]);
  const max = limits.householdMembers;
  const used = members.length + invites.length;

  return (
    <Card data-testid="household-card">
      {title}
      <CardContent className="space-y-4 text-sm text-ink-700">
        <p>{t("ownerText")}</p>
        {max === 0 ? (
          <p className="rounded-2xl bg-brand-50/70 px-3.5 py-2.5 text-ink-700" data-testid="household-upsell">
            {t("upsell")}{" "}
            <Link href="/app/settings#billing" className="font-medium text-brand-800 underline">
              {t("upsellCta")}
            </Link>
          </p>
        ) : (
          <>
            {(members.length > 0 || invites.length > 0) && (
              <ul className="divide-y divide-ink-100" data-testid="household-list">
                {members.map((m) => (
                  <li key={m.userId} className="flex items-center justify-between gap-3 py-2" data-testid="household-member">
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-ink-900">{m.name}</span>
                      <span className="block truncate text-xs text-ink-500">{m.email}</span>
                    </span>
                    <form action={removeMemberAction}>
                      {hidden({ userId: m.userId })}
                      <ConfirmButton message={t("removeConfirm", { name: m.name })} className="text-xs font-medium text-ink-600 underline">
                        {t("remove")}
                      </ConfirmButton>
                    </form>
                  </li>
                ))}
                {invites.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-3 py-2" data-testid="household-invitation">
                    <span className="min-w-0">
                      <span className="block truncate text-ink-900">{i.email}</span>
                      <span className="block text-xs text-ink-500">{t("pending", { date: formatDate(i.expiresAt, locale) })}</span>
                    </span>
                    <form action={revokeInviteAction}>
                      {hidden({ inviteId: i.id })}
                      <button type="submit" className="text-xs font-medium text-ink-600 underline">
                        {t("revoke")}
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            {used < max ? <HouseholdInviteForm vehicleId={v.id} locale={locale} /> : <p className="text-xs text-ink-500">{t("full")}</p>}
            <p className="text-xs text-ink-500">{t("slots", { used, max })}</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
