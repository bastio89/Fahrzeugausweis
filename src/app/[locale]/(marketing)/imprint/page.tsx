import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { brand } from "@/config/brand";
import { pageMetadata } from "@/lib/seo";

const labels = {
  de: { operator: "Betreiberin", contact: "Kontakt", uid: "UID", rep: "Vertretungsberechtigt", privacy: "Datenschutz", liability: "Haftungsausschluss", liabilityText: "Die Inhalte dieser Website und App wurden sorgfältig erstellt. Für Richtigkeit, Vollständigkeit und Aktualität übernehmen wir keine Gewähr. Diese App ist kein amtliches Angebot." },
  fr: { operator: "Exploitant", contact: "Contact", uid: "IDE", rep: "Personne autorisée à représenter", privacy: "Protection des données", liability: "Exclusion de responsabilité", liabilityText: "Les contenus de ce site et de cette app ont été élaborés avec soin. Nous ne garantissons pas leur exactitude, exhaustivité et actualité. Cette app n'est pas une offre officielle." },
  it: { operator: "Gestore", contact: "Contatto", uid: "IDI", rep: "Persona autorizzata a rappresentare", privacy: "Protezione dei dati", liability: "Esclusione di responsabilità", liabilityText: "I contenuti di questo sito e di questa app sono stati redatti con cura. Non garantiamo la loro correttezza, completezza e attualità. Questa app non è un'offerta ufficiale." },
  en: { operator: "Operator", contact: "Contact", uid: "UID", rep: "Authorised representative", privacy: "Data protection", liability: "Disclaimer", liabilityText: "The content of this website and app has been prepared with care. We accept no liability for its accuracy, completeness or timeliness. This app is not an official service." },
} as const;

export async function generateMetadata({ params }: PageProps<"/[locale]/imprint">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "footer" });
  return pageMetadata({ locale, path: "/imprint", title: t("imprint"), description: t("imprint") });
}

export default async function ImprintPage({ params }: PageProps<"/[locale]/imprint">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("footer");
  const key = (locale in labels ? locale : "de") as keyof typeof labels;
  const l = labels[key];
  const c = brand.company;
  return (
    <article className="mx-auto max-w-3xl px-5 pt-12 pb-20 sm:px-6 sm:pt-20">
      <h1 className="text-headline text-ink-950">{t("imprint")}</h1>
      <div className="prose-legal mt-8">
        <h2>{l.operator}</h2>
        <p>
          {c.name} ({c.legalForm[key]})
          <br />
          {c.street}
          <br />
          {c.city}
          <br />
          {c.country[key]}
        </p>
        <h2>{l.contact}</h2>
        <p>
          <a href={`mailto:${c.email}`}>{c.email}</a>
        </p>
        {c.uid && (
          <>
            <h2>{l.uid}</h2>
            <p>{c.uid}</p>
          </>
        )}
        <h2>{l.rep}</h2>
        <p>{c.representative}</p>
        <h2>{l.privacy}</h2>
        <p>
          {c.privacyContact}, <a href={`mailto:${c.email}`}>{c.email}</a>
        </p>
        <h2>{l.liability}</h2>
        <p>{l.liabilityText}</p>
      </div>
    </article>
  );
}
