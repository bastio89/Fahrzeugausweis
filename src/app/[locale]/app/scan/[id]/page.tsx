import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { Link, redirect } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { getScanJob, type ScanJobResult } from "@/lib/scan";
import type { Issue } from "@/lib/registration/validation";
import { listVehicles, vehicleName } from "@/lib/vehicles/service";
import { guessVehicleType } from "@/lib/vehicles/guess";
import { PageTitle } from "@/components/app/page-title";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { ScanSteps } from "@/components/scan/scan-steps";
import { LocalScanImage } from "@/components/scan/local-scan-image";
import { ScanReviewForm } from "@/components/scan/scan-review-form";
import { vehicleFieldDefs } from "@/components/vehicles/field-defs";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/scan/[id]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "scan" });
  return { title: t("reviewTitle") };
}

export default async function ScanReviewPage({ params, searchParams }: PageProps<"/[locale]/app/scan/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const t = await getTranslations("scan");
  const v = await getTranslations("vehicle");
  const job = await getScanJob(user.id, id);
  if (!job) notFound();
  if (job.status === "confirmed" && job.vehicleId) redirect({ href: `/app/vehicles/${job.vehicleId}`, locale });
  if (job.status !== "done") {
    return (
      <div className="max-w-3xl space-y-4">
        <PageTitle title={t("reviewTitle")} />
        <Alert tone="warning">{t("expired")}</Alert>
        <Link href="/app/scan" className={buttonClasses("primary", "md")}>
          {t("title")}
        </Link>
      </div>
    );
  }

  const result = (job.result ?? {}) as ScanJobResult;
  const values = result.values ?? {};
  const vehicles = (await listVehicles(user.id)).map((x) => ({
    id: x.id,
    name: vehicleName(x, v("unnamed")),
    stammnummer: x.stammnummer,
    vin: x.vin,
  }));
  const sp = await searchParams;
  const requested = typeof sp.vehicle === "string" ? vehicles.find((x) => x.id === sp.vehicle) : undefined;
  const matching = vehicles.find(
    (x) => (values["18"] && x.stammnummer === values["18"]) || (values["23"] && x.vin === values["23"]),
  );
  const defaultTarget = requested?.id ?? matching?.id ?? "new";
  const imageUrl = job.imageKey ? `/api/files/${job.imageKey}` : null;
  const readOnDevice = job.provider === "ocr";
  const holderStored = !!result.holderCiphertext && user.storeHolderData;

  return (
    <div className="max-w-6xl">
      <PageTitle title={t("reviewTitle")} subtitle={t("reviewSubtitle")} />
      <ScanSteps current={2} />
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3 lg:sticky lg:top-20 lg:self-start">
          {imageUrl ? (
            <>
              <a href={imageUrl} target="_blank" rel="noopener" className="group block overflow-hidden rounded-2xl border border-ink-200 bg-ink-900/5">
                {/* eslint-disable-next-line @next/next/no-img-element -- private file behind auth */}
                <img src={imageUrl} alt={t("imageAlt")} className="mx-auto max-h-[75vh] w-full object-contain" data-testid="scan-image" data-source="server" />
              </a>
              <a href={imageUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-sm text-brand-700 underline">
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                {t("openImage")}
              </a>
            </>
          ) : (
            <LocalScanImage jobId={job.id} alt={t("imageAlt")} missingText={t("localImageMissing")} />
          )}
          <div className="space-y-2">
            {job.provider === "mock" && <Alert tone="info">{t("mockNotice")}</Alert>}
            <Alert tone="info" data-testid="scan-engine-notice">
              {readOnDevice ? t("ocrNotice") : t("aiNotice")}
            </Alert>
            {result.fallback && (
              <Alert tone="warning" data-testid="scan-fallback-notice">
                {t("ocrFallbackNotice")}
              </Alert>
            )}
            {job.holderDetected && (
              <Alert tone={holderStored ? "info" : "warning"} data-testid="holder-notice">
                {holderStored ? t("holderDetectedStore") : t("holderDetected")}
              </Alert>
            )}
            <p className="flex items-start gap-2 text-sm text-ink-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
              {!imageUrl ? t("imageNotUploaded") : user.keepScanImages ? t("imageKept") : t("imageDeleted")}
            </p>
          </div>
        </div>
        <ScanReviewForm
          jobId={job.id}
          fields={vehicleFieldDefs(locale)}
          values={values}
          issues={(job.issues ?? []) as Issue[]}
          confidence={job.confidence ?? {}}
          vehicles={vehicles}
          defaultTarget={defaultTarget}
          guessedType={guessVehicleType(values["19"])}
        />
      </div>
    </div>
  );
}
