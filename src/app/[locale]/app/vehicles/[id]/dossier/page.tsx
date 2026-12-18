import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarPlus, Download, ExternalLink, FileText, Link2, Lock, QrCode, RefreshCw, Sparkles, Unlink } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { getLimits } from "@/lib/limits";
import { getVehicle } from "@/lib/vehicles/service";
import { getListing, isShareExpired, settingsOf, SHARE_LINK_DAYS, shareExpiresAt, shareUrl } from "@/lib/listing/service";
import { hasOwnerChangeBan } from "@/lib/registration/codes";
import { shareQr } from "@/lib/listing/render";
import { formatDate } from "@/lib/utils";
import { brand } from "@/config/brand";
import { shareLinkAction } from "./actions";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { ListingForm } from "@/components/listing/listing-form";
import { CopyField } from "@/components/listing/copy-field";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/vehicles/[id]/dossier">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "listing" });
  return { title: t("title") };
}

export default async function VehicleDossierPage({ params }: PageProps<"/[locale]/app/vehicles/[id]/dossier">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const v = await getVehicle(user.id, id);
  if (!v) notFound();
  const t = await getTranslations("listing");
  const [{ limits }, listing] = await Promise.all([getLimits(user.id), getListing(v.id)]);
  const settings = settingsOf(listing);
  const token = listing?.shareToken ?? null;

  if (!limits.pdfExport && !limits.shareLinks) {
    return (
      <div className="max-w-4xl space-y-6" data-testid="dossier-upgrade">
        {token && (
          <Alert tone="warning" className="flex flex-wrap items-center gap-3">
            <span className="min-w-0 flex-1">{t("paused")}</span>
            <form action={shareLinkAction}>
              <input type="hidden" name="vehicleId" value={v.id} />
              <input type="hidden" name="op" value="disable" />
              <Button type="submit" variant="outline" size="sm">
                {t("disable")}
              </Button>
            </form>
          </Alert>
        )}
        <Card className="overflow-hidden">
          <div className="grid gap-6 p-6 sm:grid-cols-[auto_1fr] sm:p-8">
            <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-3">
              <h2 className="text-lg font-semibold tracking-[-0.012em] text-ink-950">{t("upgradeTitle")}</h2>
              <p className="max-w-prose text-sm leading-relaxed text-ink-600">{t("intro")}</p>
              <p className="max-w-prose text-sm leading-relaxed text-ink-600">{t("upgradeText")}</p>
              <Link href="/app/settings#billing" className={buttonClasses("primary", "md", "mt-2")}>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {t("upgradeCta")}
              </Link>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const qr = token ? await shareQr(token, 480) : null;
  const url = token ? shareUrl(token) : null;
  const createdAt = listing?.shareCreatedAt ?? null;
  const expiresAt = shareExpiresAt(createdAt);
  const expired = !!token && isShareExpired(createdAt);

  return (
    <div className="max-w-5xl space-y-6">
      <p className="max-w-prose text-sm leading-relaxed text-ink-600">{t("intro")}</p>
      {hasOwnerChangeBan(v.rawFields?.["14"]) && (
        <Alert tone="warning" data-testid="dossier-178">
          {t("code178")}{" "}
          <Link href="/guide/field/14" className="font-medium underline">
            {t("code178More")}
          </Link>
        </Alert>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Card>
          <CardHeader>
            <CardTitle>{t("formTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ListingForm vehicleId={v.id} settings={settings} hasPhoto={!!v.photoKey} />
          </CardContent>
        </Card>

        <div className="space-y-6">
          {limits.pdfExport && (
            <Card data-testid="dossier-pdf">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  {t("pdfTitle")}
                </CardTitle>
                <CardDescription>{t("pdfText")}</CardDescription>
              </CardHeader>
              <CardContent>
                <a href={`/api/vehicles/${v.id}/dossier?locale=${locale}`} className={buttonClasses("primary", "md", "w-full")} data-testid="dossier-download">
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {t("pdfDownload")}
                </a>
              </CardContent>
            </Card>
          )}

          {limits.shareLinks && (
            <Card data-testid="share-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  {t("shareTitle")}
                </CardTitle>
                <CardDescription>
                  {t("shareText")} {t("expiryHint", { days: SHARE_LINK_DAYS })}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {!token || !url || !qr ? (
                  <form action={shareLinkAction}>
                    <input type="hidden" name="vehicleId" value={v.id} />
                    <input type="hidden" name="op" value="create" />
                    <Button type="submit" variant="outline" className="w-full">
                      <QrCode className="h-4 w-4" aria-hidden="true" />
                      {t("shareCreate")}
                    </Button>
                  </form>
                ) : (
                  <>
                    {expired && (
                      <Alert tone="warning" data-testid="share-expired">
                        {t("expired", { date: formatDate(expiresAt, locale) })}
                      </Alert>
                    )}
                    <CopyField value={url} label={t("shareUrl")} copyLabel={t("copy")} copiedLabel={t("copied")} />
                    <div className="flex items-center gap-4">
                      {/* eslint-disable-next-line @next/next/no-img-element -- data URL, nothing to optimize */}
                      <img src={qr} alt={t("qrAlt")} width={112} height={112} className="size-28 shrink-0 rounded-xl border border-ink-200 p-1" />
                      <div className="min-w-0 space-y-2 text-sm">
                        <p className="text-ink-600" data-testid="share-views">
                          {t("views", { count: listing?.shareViews ?? 0, date: formatDate(createdAt, locale) })}
                        </p>
                        {!expired && (
                          <p className="text-ink-600" data-testid="share-valid-until">
                            {t("validUntil", { date: formatDate(expiresAt, locale) })}
                          </p>
                        )}
                        <a href={qr} download={`${brand.shortName}-QR.png`} className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline">
                          <Download className="h-4 w-4" aria-hidden="true" />
                          {t("qrDownload")}
                        </a>
                        <Link
                          href={`/v/${token}`}
                          target="_blank"
                          className="flex items-center gap-1.5 font-semibold text-brand-700 hover:underline"
                          data-testid="share-open"
                        >
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          {t("open")}
                        </Link>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 border-t border-ink-100 pt-4">
                      <form action={shareLinkAction}>
                        <input type="hidden" name="vehicleId" value={v.id} />
                        <input type="hidden" name="op" value="extend" />
                        <Button type="submit" variant={expired ? "primary" : "ghost"} size="sm" data-testid="share-extend">
                          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                          {t("extend", { days: SHARE_LINK_DAYS })}
                        </Button>
                      </form>
                      <form action={shareLinkAction}>
                        <input type="hidden" name="vehicleId" value={v.id} />
                        <input type="hidden" name="op" value="rotate" />
                        <ConfirmButton message={t("rotateHint")} className={buttonClasses("ghost", "sm")} title={t("rotateHint")}>
                          <RefreshCw className="h-4 w-4" aria-hidden="true" />
                          {t("rotate")}
                        </ConfirmButton>
                      </form>
                      <form action={shareLinkAction}>
                        <input type="hidden" name="vehicleId" value={v.id} />
                        <input type="hidden" name="op" value="disable" />
                        <ConfirmButton message={t("rotateHint")} className={buttonClasses("ghost", "sm", "text-red-700 hover:bg-red-50")}>
                          <Unlink className="h-4 w-4" aria-hidden="true" />
                          {t("disable")}
                        </ConfirmButton>
                      </form>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
