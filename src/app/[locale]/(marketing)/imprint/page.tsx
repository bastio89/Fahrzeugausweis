import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { brand } from "@/config/brand";
import { Alert } from "@/components/ui/alert";
import { pageMetadata } from "@/lib/seo";

const labels = {
  de: { operator: "Betreiberin", contact: "Kontakt", uid: "UID", rep: "Vertretungsberechtigt", liability: "Haftungsausschluss", liabilityText: "Die Inhalte dieser Website und App wurden sorgfältig erstellt. Für Richtigkeit, Vollständigkeit und Aktualität übernehmen wir keine Gewähr. Diese App ist kein amtliches Angebot." },
  fr: { operator: "Exploitant", contact: "Contact", uid: "IDE", rep: "Personne autorisée à représenter", liability: "Exclusion de responsabilité", liabilityText: "Les contenus de ce site et de cette app ont été élaborés avec soin. Nous ne garantissons pas leur exactitude, exhaustivité et actualité. Cette app n'est pas une offre officielle." },
  it: { operator: "Gestore", contact: "Contatto", uid: "IDI", rep: "Persona autorizzata a rappresentare", liability: "Esclusione di responsabilità", liabilityText: "I contenuti di questo sito e di questa app sono stati redatti con cura. Non garantiamo la loro correttezza, completezza e attualità. Questa app non è un'offerta ufficiale." },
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
  const lt = await getTranslations("legal");
  const l = labels[locale as keyof typeof labels] ?? labels.de;
  const c = brand.company;
  return (
    <article className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="text-3xl font-bold tracking-tight">{t("imprint")}</h1>
      <Alert tone="warning" className="mt-6">
        {lt("templateNote")}
      </Alert>
      <div className="prose-legal mt-6">
        <h2>{l.operator}</h2>
        <p>
          {c.name}
          <br />
          {c.street}
          <br />
          {c.city}
          <br />
          {c.country}
        </p>
        <h2>{l.contact}</h2>
        <p>
          <a href={`mailto:${c.email}`}>{c.email}</a>
        </p>
        <h2>{l.uid}</h2>
        <p>{c.uid}</p>
        <h2>{l.rep}</h2>
        <p>{c.representative}</p>
        <h2>{l.liability}</h2>
        <p>{l.liabilityText}</p>
      </div>
    </article>
  );
}
