import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { brand } from "@/config/brand";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { dossierForToken, shareUrl } from "@/lib/dossier/service";
import { qrSvg } from "@/lib/dossier/qr";
import { todayIso } from "@/lib/utils";
import { Logo } from "@/components/site/logo";
import { buttonClasses } from "@/components/ui/button";
import { DossierView } from "@/components/dossier/dossier-view";
import { PrintButton } from "@/components/dossier/print-button";

const LANGUAGE_NAMES: Record<string, string> = { de: "Deutsch", fr: "Français", it: "Italiano", en: "English" };

export async function generateMetadata({ params }: PageProps<"/[locale]/share/[token]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dossier" });
  return {
    title: t("eyebrow"),
    // A secret link: no search engines, and no token in the Referer of outgoing requests.
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

/** Public sale dossier behind a secret link; works without an account. */
export default async function SharedDossierPage({ params }: PageProps<"/[locale]/share/[token]">) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  await connection(); // per request: the link can expire, be replaced or deleted, and views are counted
  const t = await getTranslations("dossier");
  const result = await dossierForToken(token);
  const url = result.status === "ok" ? shareUrl(token, locale) : null;

  return (
    <div className="flex min-h-full flex-1 flex-col bg-ink-50 print:bg-white">
      <header className="no-print border-b border-ink-200/60 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="pressable rounded-xl" aria-label={brand.name}>
            <Logo />
          </Link>
          {result.status === "ok" && (
            <nav aria-label={t("languages")} className="flex flex-wrap gap-1 text-sm">
              {routing.locales.map((l) => (
                <Link
                  key={l}
                  href={`/share/${token}`}
                  locale={l}
                  lang={l}
                  aria-current={l === locale ? "true" : undefined}
                  className={l === locale ? "rounded-full bg-ink-900/5 px-3 py-1 font-semibold text-ink-900" : "rounded-full px-3 py-1 text-ink-600 hover:text-ink-900"}
                >
                  {LANGUAGE_NAMES[l]}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-10 print:p-0">
        {result.status === "inactive" ? (
          <div className="mx-auto max-w-lg space-y-4 rounded-3xl border border-ink-200/70 bg-white p-6 text-center shadow-soft" data-testid="dossier-inactive">
            <h1 className="text-title font-semibold text-ink-950">{t("inactiveTitle")}</h1>
            <p className="text-sm text-ink-600">{t("inactiveText")}</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="no-print flex justify-end">
              <PrintButton label={t("print")} />
            </div>
            <div className="rounded-3xl border border-ink-200/70 bg-white p-5 shadow-soft sm:p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none">
              <DossierView
                dossier={result.dossier}
                locale={locale}
                note={result.note}
                photoUrl={result.photoKey ? `/api/share/${token}/photo` : null}
                qrSvg={url ? await qrSvg(url) : null}
                shareUrl={url}
                generatedOn={todayIso()}
              />
            </div>
          </div>
        )}
      </main>

      <footer className="no-print border-t border-ink-200/60 bg-white">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-5 text-sm text-ink-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>{t("poweredBy", { brand: brand.name })}</p>
          <Link href="/" className={buttonClasses("outline", "sm")}>
            {t("poweredByCta")}
          </Link>
        </div>
      </footer>
    </div>
  );
}
