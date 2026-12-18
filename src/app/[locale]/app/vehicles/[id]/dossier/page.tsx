import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Share2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { getLimits } from "@/lib/limits";
import { getVehicle, vehicleName } from "@/lib/vehicles/service";
import { MAX_NOTE_LENGTH, SHARE_LINK_DAYS } from "@/lib/dossier/build";
import { getShareLink, loadDossier, shareUrl } from "@/lib/dossier/service";
import { qrSvg } from "@/lib/dossier/qr";
import { formatDate, formatNumber, todayIso } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { Checkbox, Field, Textarea } from "@/components/ui/form";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { CopyField } from "@/components/ui/copy-field";
import { DossierView } from "@/components/dossier/dossier-view";
import { PrintButton } from "@/components/dossier/print-button";
import { shareLinkAction } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/vehicles/[id]/dossier">): Promise<Metadata> {
  const { locale, id } = await params;
  const user = await requireUser(locale);
  const v = await getVehicle(user.id, id);
  const t = await getTranslations({ locale, namespace: "dossier" });
  const vt = await getTranslations({ locale, namespace: "vehicle" });
  return { title: v ? `${t("title")} – ${vehicleName(v, vt("unnamed"))}` : t("title") };
}

export default async function DossierPage({ params }: PageProps<"/[locale]/app/vehicles/[id]/dossier">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const v = await getVehicle(user.id, id);
  if (!v) notFound();
  const t = await getTranslations("dossier");
  const c = await getTranslations("calendar");

  const [{ limits }, link] = await Promise.all([getLimits(user.id), getShareLink(user.id, v.id)]);
  const active = limits.shareLinks && link && link.expiresAt > new Date() ? link : null;
  const options = { showIdentifiers: link?.showIdentifiers ?? false };
  const dossier = await loadDossier(v, options);
  const url = active ? shareUrl(active.token, locale) : null;
  const qr = url ? await qrSvg(url) : null;

  const hidden = (op: string) => (
    <>
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="vehicleId" value={v.id} />
    </>
  );

  return (
    <div className="space-y-6">
      <Card className="no-print" data-testid="dossier-share">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Share2 className="h-[1.125rem] w-[1.125rem] text-brand-700" aria-hidden="true" />
            {t("title")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-ink-700">
          <p>{t("intro")}</p>

          {!limits.shareLinks ? (
            <Alert tone="info" data-testid="dossier-upsell">
              {t("upsell")}{" "}
              <Link href="/app/settings#billing" className="font-medium underline">
                {t("upsellCta")}
              </Link>
            </Alert>
          ) : (
            <>
              {active && url && (
                <div className="space-y-3 rounded-2xl bg-ink-50 p-4" data-testid="dossier-link">
                  <CopyField value={url} label={t("linkLabel")} copyLabel={c("copy")} copiedLabel={c("copied")} className="bg-white" />
                  <p className="text-xs text-ink-500" data-testid="dossier-link-status">
                    {t("linkStatus", {
                      date: formatDate(active.expiresAt, locale),
                      count: active.viewCount,
                      views: formatNumber(active.viewCount, locale),
                    })}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-brand-700 underline">
                      {t("open")}
                    </a>
                    <form action={shareLinkAction}>
                      {hidden("reset")}
                      <ConfirmButton message={t("resetConfirm")} className="text-sm font-medium text-brand-700 underline">
                        {t("reset")}
                      </ConfirmButton>
                    </form>
                    <form action={shareLinkAction}>
                      {hidden("delete")}
                      <ConfirmButton message={t("deleteConfirm")} className="text-sm font-medium text-ink-600 underline" data-testid="dossier-delete">
                        {t("delete")}
                      </ConfirmButton>
                    </form>
                  </div>
                </div>
              )}
              {link && !active && <Alert tone="warning">{t("expired")}</Alert>}

              <form action={shareLinkAction} className="space-y-4" data-testid="dossier-options">
                {hidden(active ? "save" : "create")}
                <label className="flex items-start gap-3">
                  <Checkbox name="showIdentifiers" defaultChecked={link?.showIdentifiers ?? false} className="mt-0.5" />
                  <span>
                    <span className="block font-medium text-ink-900">{t("showIdentifiers")}</span>
                    <span className="block text-xs text-ink-500">{t("showIdentifiersHint")}</span>
                  </span>
                </label>
                {v.photoKey && (
                  <label className="flex items-start gap-3">
                    <Checkbox name="showPhoto" defaultChecked={link?.showPhoto ?? false} className="mt-0.5" />
                    <span>
                      <span className="block font-medium text-ink-900">{t("showPhoto")}</span>
                      <span className="block text-xs text-ink-500">{t("showPhotoHint")}</span>
                    </span>
                  </label>
                )}
                <Field label={t("note")} htmlFor="dossier-note" hint={t("noteHint")}>
                  <Textarea id="dossier-note" name="note" maxLength={MAX_NOTE_LENGTH} defaultValue={link?.note ?? ""} placeholder={t("notePlaceholder")} rows={3} />
                </Field>
                <div className="flex flex-wrap items-center gap-3">
                  <button type="submit" className={buttonClasses(active ? "outline" : "primary", "sm")} data-testid="dossier-submit">
                    {active ? t("save") : t("create")}
                  </button>
                  <PrintButton label={t("print")} />
                </div>
                <p className="text-xs leading-relaxed text-ink-500">{t("privacyNote", { days: SHARE_LINK_DAYS })}</p>
              </form>
            </>
          )}
        </CardContent>
      </Card>

      {dossier.ownerChangeBan && (
        <Alert tone="warning" className="no-print" data-testid="dossier-178">
          {t("code178")}{" "}
          <Link href="/guide/field/14" className="font-medium underline">
            {t("code178More")}
          </Link>
        </Alert>
      )}

      <Card className="print:rounded-none print:border-0 print:shadow-none">
        <CardContent className="print:p-0">
          <p className="no-print mb-5 text-xs font-semibold tracking-wide text-ink-500 uppercase">{t("preview")}</p>
          <DossierView
            dossier={dossier}
            locale={locale}
            note={active?.note}
            photoUrl={active?.showPhoto && v.photoKey ? `/api/files/${v.photoKey}` : null}
            qrSvg={qr}
            shareUrl={url}
            generatedOn={todayIso()}
          />
        </CardContent>
      </Card>
    </div>
  );
}
