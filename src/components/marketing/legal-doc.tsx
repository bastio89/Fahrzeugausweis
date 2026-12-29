import { getTranslations } from "next-intl/server";
import type { LegalDoc } from "@/content/legal";
import { localized } from "@/lib/registration/fields";
import { formatDate } from "@/lib/utils";
import { isBeta } from "@/lib/billing/mode";
import { Alert } from "@/components/ui/alert";

export async function LegalDocView({ doc, locale }: { doc: LegalDoc; locale: string }) {
  const t = await getTranslations("legal");
  return (
    <article className="mx-auto max-w-3xl px-5 pt-12 pb-20 sm:px-6 sm:pt-20">
      <h1 className="text-headline text-ink-950">{localized(doc.title, locale)}</h1>
      <p className="mt-2 text-sm text-ink-500">{t("lastUpdated", { date: formatDate(doc.updated, locale) })}</p>
      {isBeta() ? (
        <Alert className="mt-6">{t("betaNote")}</Alert>
      ) : (
        <Alert tone="warning" className="mt-6">
          {t("templateNote")}
        </Alert>
      )}
      <div className="prose-legal mt-6">
        {doc.sections.map((s) => (
          <section key={s.heading.de}>
            <h2>{localized(s.heading, locale)}</h2>
            {s.paragraphs.map((p) => (
              <p key={p.de}>{localized(p, locale)}</p>
            ))}
            {s.list && (
              <ul>
                {s.list.map((li) => (
                  <li key={li.de}>{localized(li, locale)}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </article>
  );
}
