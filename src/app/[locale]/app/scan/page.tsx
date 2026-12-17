import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Lightbulb, PencilLine, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { getLimits, scansThisMonth } from "@/lib/limits";
import { aiMode } from "@/lib/scan";
import { getVehicle, vehicleName } from "@/lib/vehicles/service";
import { PageTitle } from "@/components/app/page-title";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScanCapture } from "@/components/scan/scan-capture";
import { ScanSteps } from "@/components/scan/scan-steps";
import { ScanViewfinder } from "@/components/scan/scan-viewfinder";

// The extraction call can take a while with large vision models.
export const maxDuration = 150;

export async function generateMetadata({ params }: PageProps<"/[locale]/app/scan">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "scan" });
  return { title: t("title") };
}

export default async function ScanPage({ params, searchParams }: PageProps<"/[locale]/app/scan">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const t = await getTranslations("scan");
  const v = await getTranslations("vehicle");
  const sp = await searchParams;
  const vehicle = typeof sp.vehicle === "string" ? await getVehicle(user.id, sp.vehicle) : null;
  const [{ limits }, used] = await Promise.all([getLimits(user.id), scansThisMonth(user.id)]);
  const limitReached = used >= limits.scansPerMonth;
  const maxEdge = Number(process.env.AI_MAX_IMAGE_EDGE ?? 2048);

  return (
    <div className="grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0">
        <PageTitle title={t("title")} subtitle={t("subtitle")} />
        <ScanSteps current={1} />
        <div className="mt-6 space-y-4">
          {aiMode() === "mock" && <Alert tone="info">{t("mockNoticeScan")}</Alert>}
          {vehicle && <Alert tone="info">{t("forVehicle", { name: vehicleName(vehicle, v("unnamed")) })}</Alert>}
          {limitReached ? (
            <Alert tone="warning">
              {t("limitReached", { count: limits.scansPerMonth })}{" "}
              <Link href="/app/settings#billing" className="font-medium underline">
                {v("limitReachedCta")}
              </Link>
            </Alert>
          ) : (
            <ScanCapture
              vehicleId={vehicle?.id}
              maxEdge={maxEdge}
              scanLimit={limits.scansPerMonth}
              uploadImageAlways={user.keepScanImages || user.storeHolderData}
              viewfinder={<ScanViewfinder locale={locale} />}
            />
          )}
          <p className="text-xs text-ink-500" data-testid="scan-usage">
            {t("remaining", { used, limit: limits.scansPerMonth })}
          </p>
          <Link href={vehicle ? `/app/vehicles/${vehicle.id}/edit` : "/app/vehicles/new"} className={buttonClasses("ghost", "sm")}>
            <PencilLine className="h-4 w-4" aria-hidden="true" />
            {t("manualEntry")}
          </Link>
        </div>
      </div>
      <aside className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lightbulb className="h-4 w-4 text-brand-700" aria-hidden="true" />
              {t("tipsTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-2 pl-5 text-sm text-ink-700">
              <li>{t("tip1")}</li>
              <li>{t("tip2")}</li>
              <li>{t("tip3")}</li>
              <li>{t("tip4")}</li>
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-brand-700" aria-hidden="true" />
              {t("privacyTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-ink-700">
            <p>
              {!user.storeHolderData && !user.keepScanImages
                ? t("privacyDefault")
                : t("privacyCustom", {
                    holder: user.storeHolderData ? t("holderOn") : t("holderOff"),
                    image: user.keepScanImages ? t("imageOn") : t("imageOff"),
                  })}
            </p>
            <Link href="/app/settings" className="font-medium text-brand-700 underline">
              {v("settingsLink")}
            </Link>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}
