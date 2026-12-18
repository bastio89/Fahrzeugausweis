import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Pencil, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Vehicle } from "@/lib/vehicles/service";
import { hasInsuranceData, insuranceNoticeDate } from "@/lib/vehicles/insurance";
import { formatChf, formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";

/** Insurance summary on the vehicle overview. `children` is the slot for a partner offer; `editable` is false for household members. */
export async function InsuranceCard({ v, locale, children, editable = true }: { v: Vehicle; locale: string; children?: ReactNode; editable?: boolean }) {
  const t = await getTranslations("vehicle");
  const ct = await getTranslations("insuranceCoverages");
  const editHref = `/app/vehicles/${v.id}/edit#insurance`;
  const notice = insuranceNoticeDate(v);

  if (!hasInsuranceData(v)) {
    return (
      <Card data-testid="insurance-card">
        <CardContent className="space-y-3">
          <p className="flex items-center gap-2 font-semibold text-ink-900">
            <ShieldCheck className="h-5 w-5 text-violet-600" aria-hidden="true" />
            {t("insuranceTitle")}
          </p>
          <p className="text-sm text-ink-600">{t("insuranceEmpty")}</p>
          {editable && (
            <Link href={editHref} className={buttonClasses("outline", "sm")} data-testid="insurance-add">
              {t("insuranceAdd")}
            </Link>
          )}
          {children}
        </CardContent>
      </Card>
    );
  }

  const rows: [string, string][] = [
    [t("insuranceCompany"), v.insuranceCompany ?? "–"],
    [t("insuranceCoverage"), v.insuranceCoverage ? ct(v.insuranceCoverage as never) : "–"],
    [t("insurancePremium"), v.insurancePremiumChf ? t("insurancePremiumValue", { amount: formatChf(v.insurancePremiumChf, locale) }) : "–"],
    [t("insuranceRenewalDate"), formatDate(v.insuranceRenewalDate, locale)],
    [t("insuranceNoticeMonths"), v.insuranceNoticeMonths ? String(v.insuranceNoticeMonths) : "–"],
  ];

  return (
    <Card data-testid="insurance-card">
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-violet-600" aria-hidden="true" />
          {t("insuranceTitle")}
        </CardTitle>
        {editable && (
          <Link href={editHref} className={buttonClasses("ghost", "sm")} aria-label={t("insuranceEdit")}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="space-y-3 text-sm">
          {rows.map(([k, val]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-ink-500">{k}</dt>
              <dd className="text-right font-medium">{val}</dd>
            </div>
          ))}
        </dl>
        {notice ? (
          <p className="rounded-2xl bg-violet-50 px-3.5 py-2.5 text-sm text-violet-950" data-testid="insurance-notice">
            {t("insuranceNoticeInfo", { date: formatDate(notice, locale) })}
          </p>
        ) : (
          <p className="text-xs text-ink-500">{t("insuranceNoticeMissing")}</p>
        )}
        {children}
      </CardContent>
    </Card>
  );
}
