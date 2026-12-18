import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Fuel, Lock, ReceiptText, Sparkles, Wrench } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { getLimits, scansThisMonth } from "@/lib/limits";
import { aiMode } from "@/lib/scan";
import { latestOdometer } from "@/lib/vehicles/service";
import { getAccessibleVehicle } from "@/lib/vehicles/access";
import { listFuel } from "@/lib/costs/service";
import { defaultFuelUnit } from "@/lib/fuel/consumption";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ReceiptScanner } from "@/components/receipts/receipt-scanner";

// The AI fallback can take a while with large vision models.
export const maxDuration = 150;

export async function generateMetadata({ params }: PageProps<"/[locale]/app/vehicles/[id]/receipt">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "receipts" });
  return { title: t("title") };
}

export default async function ReceiptPage({ params, searchParams }: PageProps<"/[locale]/app/vehicles/[id]/receipt">) {
  const { locale, id } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  // Owner or household member: the owner's plan and scan quota apply, the entry belongs to the owner
  const v = await getAccessibleVehicle(user.id, id);
  if (!v) notFound();
  const t = await getTranslations("receipts");
  const from = sp.from === "fuel" ? "fuel" : "costs";
  const [{ limits }, used] = await Promise.all([getLimits(v.userId), scansThisMonth(v.userId)]);

  const heading = (
    <div className="flex items-start gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700">
        <ReceiptText className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h2 className="text-lg font-semibold tracking-[-0.012em] text-ink-950">{t("title")}</h2>
        <p className="mt-1 max-w-prose text-sm leading-relaxed text-ink-600">{t("intro")}</p>
      </div>
    </div>
  );

  if (!limits.receiptScan) {
    return (
      <Card className="max-w-4xl overflow-hidden" data-testid="receipt-upgrade">
        <div className="space-y-5 p-6 sm:p-8">
          {heading}
          <ul className="grid gap-3 text-sm text-ink-700 sm:grid-cols-2">
            <li className="flex items-start gap-2">
              <Fuel className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
              {t("upgradeFuel")}
            </li>
            <li className="flex items-start gap-2">
              <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
              {t("upgradeCost")}
            </li>
          </ul>
          <p className="flex items-start gap-2 text-sm text-ink-600">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
            {t("upgradeText")}
          </p>
          <Link href="/app/settings?upgrade=plus#billing" className={buttonClasses("primary", "md")}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {t("upgradeCta")}
          </Link>
        </div>
      </Card>
    );
  }

  const [fuel, lastKm] = await Promise.all([listFuel(v.userId, v.id), latestOdometer(v.id)]);
  // The unit the user usually tanks, as on the fuel tab
  const counts = new Map<string, number>();
  for (const f of fuel) counts.set(f.unit, (counts.get(f.unit) ?? 0) + 1);
  const usual = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const defaultUnit = (usual as ReturnType<typeof defaultFuelUnit> | undefined) ?? defaultFuelUnit(v.fuelType);
  const limitReached = used >= limits.scansPerMonth;

  return (
    <div className="max-w-5xl space-y-5">
      {heading}
      {aiMode() === "mock" && <Alert tone="info">{t("mockNotice")}</Alert>}
      {limitReached ? (
        <Alert tone="warning" data-testid="receipt-limit">
          {t("errors.limit", { count: limits.scansPerMonth })}{" "}
          <Link href="/app/settings#billing" className="font-medium underline">
            {t("limitCta")}
          </Link>
        </Alert>
      ) : (
        <ReceiptScanner
          vehicleId={v.id}
          from={from}
          // Same size as the registration scan: enough for receipt text, and well below the request limit on Vercel
          maxEdge={Number(process.env.AI_MAX_IMAGE_EDGE ?? 2048)}
          scanLimit={limits.scansPerMonth}
          scansUsed={used}
          defaultUnit={defaultUnit}
          lastKm={lastKm}
        />
      )}
      {limitReached && (
        <p className="text-xs text-ink-500" data-testid="receipt-usage">
          {t("usage", { used, limit: limits.scansPerMonth })}
        </p>
      )}
    </div>
  );
}
