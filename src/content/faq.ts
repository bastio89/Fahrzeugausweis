import { isBeta } from "@/lib/billing/mode";
import type { Localized } from "@/lib/registration/fields";

export type FaqItem = { id: string; category: "app" | "document" | "privacy" | "billing"; q: Localized; a: Localized; /** Only during the beta, or only once plans are for sale */ only?: "beta" | "sale" };

export const FAQ_CATEGORIES: Record<FaqItem["category"], Localized> = {
  app: { de: "Die App", fr: "L'app", it: "L'app", en: "The app" },
  document: { de: "Fahrzeugausweis und MFK", fr: "Permis de circulation et expertise", it: "Licenza di circolazione e collaudo", en: "Registration document and MFK" },
  privacy: { de: "Datenschutz und Sicherheit", fr: "Protection des données et sécurité", it: "Protezione dei dati e sicurezza", en: "Privacy and security" },
  billing: { de: "Abo und Zahlung", fr: "Abonnement et paiement", it: "Abbonamento e pagamento", en: "Subscription and payment" },
};

const ITEMS: FaqItem[] = [
  {
    id: "what",
    category: "app",
    q: { de: "Was macht die App?", fr: "Que fait l'app ?", it: "Cosa fa l'app?", en: "What does the app do?" },
    a: {
      de: "Du fotografierst deinen Fahrzeugausweis, die Felder werden automatisch erkannt und nach deiner Prüfung gespeichert. Danach siehst du alle Daten verständlich erklärt, bekommst Erinnerungen für MFK, Vignette, Versicherung und Service und kannst Dokumente, Kosten und Tankfüllungen pro Fahrzeug verwalten.",
      fr: "Vous photographiez votre permis de circulation, les champs sont reconnus automatiquement et enregistrés après votre vérification. Vous voyez ensuite toutes les données expliquées simplement, recevez des rappels pour l'expertise, la vignette, l'assurance et le service et pouvez gérer documents, coûts et pleins par véhicule.",
      it: "Fotografi la licenza di circolazione, i campi vengono riconosciuti automaticamente e salvati dopo la tua verifica. Poi vedi tutti i dati spiegati in modo semplice, ricevi promemoria per collaudo, vignetta, assicurazione e servizio e puoi gestire documenti, costi e rifornimenti per veicolo.",
      en: "You photograph your registration document, the fields are recognised automatically and saved after you have checked them. You then see all the data explained in plain words, get reminders for the MFK inspection, vignette, insurance and service, and can manage documents, costs and refuelling for each vehicle.",
    },
  },
  {
    id: "official",
    category: "app",
    q: {
      de: "Ersetzt die App den Fahrzeugausweis?",
      fr: "L'app remplace-t-elle le permis de circulation ?",
      it: "L'app sostituisce la licenza di circolazione?",
      en: "Does the app replace the registration document?",
    },
    a: {
      de: "Nein. Die App ist keine amtliche Anwendung und kein Angebot des ASTRA oder eines Strassenverkehrsamts. Den Fahrzeugausweis im Original musst du weiterhin im Fahrzeug mitführen.",
      fr: "Non. L'app n'est pas une application officielle ni une offre de l'OFROU ou d'un office de la circulation routière. Vous devez toujours avoir le permis de circulation original dans le véhicule.",
      it: "No. L'app non è un'applicazione ufficiale né un'offerta dell'USTRA o di un ufficio della circolazione. La licenza di circolazione originale deve continuare a trovarsi nel veicolo.",
      en: "No. The app is not an official application and not a service of FEDRO (ASTRA) or a road traffic office. You must still carry the original registration document in the vehicle.",
    },
  },
  {
    id: "accuracy",
    category: "app",
    q: {
      de: "Wie zuverlässig ist die automatische Erkennung?",
      fr: "La reconnaissance automatique est-elle fiable ?",
      it: "Quanto è affidabile il riconoscimento automatico?",
      en: "How reliable is the automatic recognition?",
    },
    a: {
      de: "Bei einem scharfen, gut beleuchteten Foto werden die meisten Felder korrekt erkannt. Fehler sind trotzdem möglich. Deshalb prüfen wir Formate (z. B. Stammnummer und VIN) und Plausibilität automatisch, markieren unsichere Werte, und du bestätigst alle Daten, bevor sie gespeichert werden.",
      fr: "Avec une photo nette et bien éclairée, la plupart des champs sont correctement reconnus. Des erreurs restent possibles. C'est pourquoi nous contrôlons automatiquement les formats (p. ex. numéro matricule et VIN) et la plausibilité, signalons les valeurs incertaines, et vous confirmez toutes les données avant leur enregistrement.",
      it: "Con una foto nitida e ben illuminata la maggior parte dei campi viene riconosciuta correttamente. Gli errori sono comunque possibili. Per questo controlliamo automaticamente formati (ad es. numero di matricola e VIN) e plausibilità, evidenziamo i valori incerti e confermi tutti i dati prima del salvataggio.",
      en: "With a sharp, well-lit photo, most fields are recognised correctly. Mistakes are still possible. That's why we check formats (e.g. vehicle ID number and VIN) and plausibility automatically, highlight uncertain values, and you confirm all data before it is saved.",
    },
  },
  {
    id: "install",
    category: "app",
    q: {
      de: "Gibt es die App im App Store?",
      fr: "L'app est-elle disponible dans l'App Store ?",
      it: "L'app è disponibile nell'App Store?",
      en: "Is the app in the App Store?",
    },
    a: {
      de: "Die App läuft im Browser und lässt sich auf dem Handy wie eine App zum Startbildschirm hinzufügen – mit Kamera und Push-Nachrichten. Auf dem iPhone: in Safari «Teilen» und dann «Zum Home-Bildschirm».",
      fr: "L'app fonctionne dans le navigateur et peut être ajoutée à l'écran d'accueil du téléphone comme une app – avec caméra et notifications push. Sur iPhone : dans Safari, « Partager » puis « Sur l'écran d'accueil ».",
      it: "L'app funziona nel browser e si può aggiungere alla schermata home dello smartphone come un'app – con fotocamera e notifiche push. Su iPhone: in Safari «Condividi» e poi «Aggiungi alla schermata Home».",
      en: "The app runs in the browser, and you can add it to your phone's home screen like an app – with camera and push notifications. On an iPhone: in Safari, tap «Share» and then «Add to Home Screen».",
    },
  },
  {
    id: "stammnummer",
    category: "document",
    q: {
      de: "Wo finde ich die Stammnummer?",
      fr: "Où trouver le numéro matricule ?",
      it: "Dove trovo il numero di matricola?",
      en: "Where do I find the vehicle ID number?",
    },
    a: {
      de: "Die Stammnummer steht in Feld 18 auf der rechten Seite des Fahrzeugausweises, im Format 123.456.789. Sie bleibt dem Fahrzeug ein Leben lang zugeordnet, auch bei einem Halterwechsel.",
      fr: "Le numéro matricule figure au champ 18 sur la page de droite du permis de circulation, au format 123.456.789. Il reste attribué au véhicule toute sa vie, même en cas de changement de détenteur.",
      it: "Il numero di matricola si trova al campo 18 sulla pagina destra della licenza di circolazione, nel formato 123.456.789. Resta assegnato al veicolo per tutta la vita, anche in caso di cambio di detentore.",
      en: "The vehicle ID number («Stammnummer») is in field 18 on the right-hand side of the registration document, in the format 123.456.789. It stays with the vehicle for life, even when the owner changes.",
    },
  },
  {
    id: "mfk",
    category: "document",
    q: {
      de: "Wann muss mein Auto zur MFK?",
      fr: "Quand ma voiture doit-elle passer l'expertise ?",
      it: "Quando deve andare al collaudo la mia auto?",
      en: "When does my car need its MFK inspection?",
    },
    a: {
      de: "Personenwagen und Motorräder werden in der Regel 5 Jahre nach der ersten Inverkehrsetzung erstmals geprüft, danach nach 3 Jahren und anschliessend alle 2 Jahre. Das genaue Datum bestimmt der Kanton mit dem Aufgebot. Unser MFK-Rechner schätzt das Datum, in der App trägst du das Datum aus dem Aufgebot ein.",
      fr: "Les voitures de tourisme et les motos sont généralement expertisées pour la première fois 5 ans après la première mise en circulation, puis après 3 ans et ensuite tous les 2 ans. La date exacte est fixée par le canton dans la convocation. Notre calculateur estime la date ; dans l'app, vous saisissez la date figurant sur la convocation.",
      it: "Automobili e moto vengono di regola collaudate la prima volta 5 anni dopo la prima messa in circolazione, poi dopo 3 anni e in seguito ogni 2 anni. La data esatta è fissata dal cantone con la convocazione. Il nostro calcolatore stima la data; nell'app inserisci la data della convocazione.",
      en: "Cars and motorcycles are usually inspected for the first time 5 years after first registration, then after 3 years and every 2 years after that. The canton sets the exact date in its notice. Our MFK calculator estimates the date; in the app you enter the date from the notice.",
    },
  },
  {
    id: "other-vehicles",
    category: "document",
    q: {
      de: "Funktioniert die App auch für Motorräder, Wohnmobile und Anhänger?",
      fr: "L'app fonctionne-t-elle aussi pour les motos, camping-cars et remorques ?",
      it: "L'app funziona anche per moto, camper e rimorchi?",
      en: "Does the app also work for motorcycles, motorhomes and trailers?",
    },
    a: {
      de: "Ja, du kannst alle Fahrzeugarten erfassen. Die MFK-Fälligkeit berechnen wir automatisch nur für Personenwagen und Motorräder; bei anderen Fahrzeugarten gelten andere Intervalle, dort trägst du das Datum aus dem Aufgebot ein.",
      fr: "Oui, vous pouvez enregistrer tous les types de véhicules. Nous calculons automatiquement l'échéance de l'expertise uniquement pour les voitures de tourisme et les motos ; pour les autres types, d'autres intervalles s'appliquent et vous saisissez la date de la convocation.",
      it: "Sì, puoi registrare tutti i tipi di veicoli. Calcoliamo automaticamente la scadenza del collaudo solo per automobili e moto; per gli altri tipi valgono intervalli diversi e inserisci la data della convocazione.",
      en: "Yes, you can add all vehicle types. We only calculate the MFK due date automatically for cars and motorcycles; other vehicle types have different intervals, so there you enter the date from the notice.",
    },
  },
  {
    id: "receipts",
    category: "app",
    q: {
      de: "Kann ich Tankquittungen und Rechnungen scannen?",
      fr: "Puis-je scanner les tickets de carburant et les factures ?",
      it: "Posso scansionare scontrini di rifornimento e fatture?",
      en: "Can I scan fuel receipts and invoices?",
    },
    a: {
      de: "Ja, ab Plus. Im Fahrzeug unter «Tankbuch» oder «Kosten» tippst du auf «Beleg scannen» und fotografierst die Quittung. Datum, Betrag und bei Tankquittungen die Liter oder kWh werden ausgelesen, zuerst auf deinem Gerät. Nur wenn das nicht reicht, liest unsere KI das Foto. Du prüfst die Werte, ergänzt den Kilometerstand und speicherst. Auf Wunsch wird der Beleg bei den Dokumenten des Fahrzeugs abgelegt. Jeder Beleg zählt als ein Scan. Auch Versicherungspolice, MFK-Aufgebot und Servicerechnungen kannst du fotografieren und auslesen lassen.",
      fr: "Oui, dès Plus. Dans le véhicule, sous « Carburant » ou « Coûts », touchez « Scanner un justificatif » et photographiez le ticket. La date, le montant et, pour les tickets de carburant, les litres ou kWh sont lus, d'abord sur votre appareil. Ce n'est que si cela ne suffit pas que notre IA lit la photo. Vous vérifiez les valeurs, complétez le kilométrage et enregistrez. Si vous le souhaitez, le justificatif est classé dans les documents du véhicule. Chaque justificatif compte comme un scan. Vous pouvez aussi photographier et faire lire la police d'assurance, la convocation à l'expertise et les factures d'entretien.",
      it: "Sì, da Plus. Nel veicolo, sotto «Carburante» o «Costi», tocca «Scansiona ricevuta» e fotografa lo scontrino. Data, importo e, per i rifornimenti, i litri o kWh vengono letti, prima sul tuo dispositivo. Solo se non basta, la nostra IA legge la foto. Controlli i valori, aggiungi il chilometraggio e salvi. Se vuoi, la ricevuta viene archiviata nei documenti del veicolo. Ogni ricevuta conta come una scansione. Puoi anche fotografare e far leggere la polizza assicurativa, la convocazione al collaudo e le fatture di servizio.",
      en: "Yes, from Plus. In the vehicle, under «Fuel» or «Costs», tap «Scan receipt» and photograph the receipt. The date, amount and, for fuel receipts, the litres or kWh are read, first on your device. Only if that is not enough does our AI read the photo. You check the values, add the mileage and save. If you like, the receipt is filed with the vehicle's documents. Each receipt counts as one scan. You can also photograph and have the insurance policy, the MFK notice and service invoices read.",
    },
  },
  {
    id: "dossier",
    category: "app",
    q: {
      de: "Kann ich für den Verkauf ein Fahrzeugdossier erstellen?",
      fr: "Puis-je créer un dossier du véhicule pour la vente ?",
      it: "Posso creare un dossier del veicolo per la vendita?",
      en: "Can I create a vehicle dossier for selling?",
    },
    a: {
      de: "Ja, ab Plus. Im Fahrzeug unter «Dossier» erfasst du Preis, Beschreibung und Kontakt und wählst, was sichtbar ist. Daraus entsteht ein PDF im Stil eines Inserats und auf Wunsch ein Teilen-Link mit QR-Code, den Interessierte ohne Konto öffnen können. Kontrollschild, Stammnummer, VIN und Kosten sind zu Beginn ausgeblendet, Halterdaten und Versicherung erscheinen nie. Servicebuch und Reifen erscheinen ebenfalls. Der Link gilt 90 Tage; du kannst ihn jederzeit verlängern, neu erzeugen oder abschalten.",
      fr: "Oui, dès Plus. Dans le véhicule, sous « Dossier », vous saisissez le prix, la description et le contact et choisissez ce qui est visible. Vous obtenez un PDF présenté comme une annonce et, si vous le souhaitez, un lien de partage avec code QR que les personnes intéressées peuvent ouvrir sans compte. Plaque, numéro matricule, VIN et coûts sont masqués au départ ; les données du détenteur et l'assurance n'apparaissent jamais. Le carnet d'entretien et les pneus y figurent aussi. Le lien est valable 90 jours ; vous pouvez le prolonger, le renouveler ou le désactiver à tout moment.",
      it: "Sì, da Plus. Nel veicolo, alla voce «Dossier», inserisci prezzo, descrizione e contatto e scegli cosa è visibile. Ne risulta un PDF impaginato come un annuncio e, se vuoi, un link di condivisione con codice QR che gli interessati possono aprire senza account. Targa, numero di matricola, VIN e costi sono nascosti all'inizio; i dati del detentore e l'assicurazione non compaiono mai. Compaiono anche il libretto di servizio e i pneumatici. Il link è valido 90 giorni; puoi prorogarlo, rinnovarlo o disattivarlo in qualsiasi momento.",
      en: "Yes, from Plus. In the vehicle, under «Dossier», you enter the price, description and contact details and choose what is visible. This gives you a PDF laid out like a listing and, if you like, a share link with a QR code that interested buyers can open without an account. The number plate, Stammnummer, VIN and costs are hidden at first; holder data and insurance never appear. The service book and tyres are included too. The link is valid for 90 days; you can extend, renew or deactivate it at any time.",
    },
  },
  {
    id: "holder-data",
    category: "privacy",
    q: {
      de: "Was passiert mit meinen Personendaten?",
      fr: "Qu'advient-il de mes données personnelles ?",
      it: "Cosa succede ai miei dati personali?",
      en: "What happens to my personal data?",
    },
    a: {
      de: "Für die Fahrzeugverwaltung brauchst du nur die rechte Seite des Ausweises. Werden auf dem Foto trotzdem Halterdaten erkannt, speichern wir sie standardmässig nicht. Wenn du das in den Einstellungen einschaltest, werden sie verschlüsselt gespeichert. Das Scan-Foto wird nach dem Speichern gelöscht, ausser du willst es behalten.",
      fr: "Pour la gestion du véhicule, seule la page de droite du permis est nécessaire. Si des données du détenteur sont tout de même reconnues sur la photo, nous ne les enregistrons pas par défaut. Si vous l'activez dans les paramètres, elles sont enregistrées de manière chiffrée. La photo du scan est supprimée après l'enregistrement, sauf si vous souhaitez la conserver.",
      it: "Per la gestione del veicolo basta la pagina destra della licenza. Se sulla foto vengono comunque riconosciuti dati del detentore, di default non li salviamo. Se lo attivi nelle impostazioni, vengono salvati in forma cifrata. La foto della scansione viene eliminata dopo il salvataggio, a meno che tu non voglia conservarla.",
      en: "To manage your vehicle, you only need the right-hand side of the document. If owner details are recognised on the photo anyway, we do not store them by default. If you turn this on in the settings, they are stored encrypted. The scan photo is deleted once you save, unless you want to keep it.",
    },
  },
  {
    id: "where",
    category: "privacy",
    q: {
      de: "Wo werden meine Daten gespeichert?",
      fr: "Où mes données sont-elles stockées ?",
      it: "Dove vengono salvati i miei dati?",
      en: "Where is my data stored?",
    },
    a: {
      de: "Datenbank und Dateien liegen in einem Rechenzentrum in Irland (EU), die Webserver in Frankfurt (EU). Der Ausweis wird zuerst direkt auf deinem Gerät gelesen. Nur wenn das nicht reicht, wird das Foto verschlüsselt an einen KI-Dienstleister übermittelt und dort nicht dauerhaft gespeichert. Welche Dienstleister wir einsetzen, steht in der Datenschutzerklärung.",
      fr: "La base de données et les fichiers se trouvent dans un centre de données en Irlande (UE), les serveurs web à Francfort (UE). Le permis est d'abord lu directement sur votre appareil. Seulement si cela ne suffit pas, la photo est transmise de manière chiffrée à un prestataire d'IA, qui ne la conserve pas durablement. La déclaration de protection des données indique quels prestataires nous utilisons.",
      it: "Database e file si trovano in un centro dati in Irlanda (UE), i server web a Francoforte (UE). La licenza viene prima letta direttamente sul tuo dispositivo. Solo se non basta, la foto viene trasmessa in forma cifrata a un fornitore di IA, che non la conserva in modo permanente. L'informativa sulla protezione dei dati indica quali fornitori utilizziamo.",
      en: "The database and files are in a data centre in Ireland (EU), the web servers in Frankfurt (EU). The document is read on your device first. Only if that is not enough is the photo sent encrypted to an AI provider, which does not store it permanently. The privacy policy lists the providers we use.",
    },
  },
  {
    id: "delete",
    category: "privacy",
    q: {
      de: "Kann ich meine Daten exportieren oder löschen?",
      fr: "Puis-je exporter ou supprimer mes données ?",
      it: "Posso esportare o eliminare i miei dati?",
      en: "Can I export or delete my data?",
    },
    a: {
      de: "Ja. In den Einstellungen exportierst du jederzeit alle Daten als Datei und kannst dein Konto mit allen Fahrzeugen, Dokumenten und Einträgen endgültig löschen.",
      fr: "Oui. Dans les paramètres, vous exportez à tout moment toutes vos données dans un fichier et pouvez supprimer définitivement votre compte avec tous les véhicules, documents et entrées.",
      it: "Sì. Nelle impostazioni esporti in qualsiasi momento tutti i dati in un file e puoi eliminare definitivamente il tuo account con tutti i veicoli, documenti e voci.",
      en: "Yes. In the settings you can export all your data as a file at any time and delete your account with all vehicles, documents and entries for good.",
    },
  },
  {
    id: "free",
    category: "billing",
    q: { de: "Ist die App gratis?", fr: "L'app est-elle gratuite ?", it: "L'app è gratuita?", en: "Is the app free?" },
    a: {
      de: "Ja, für bis zu 3 Fahrzeuge mit allen Erinnerungen, Kosten und Tankbuch. Für mehr Fahrzeuge, mehr Speicher und mehr Scans gibt es die Pläne Plus und Pro.",
      fr: "Oui, jusqu'à 3 véhicules avec tous les rappels, les coûts et le carnet de carburant. Pour plus de véhicules, d'espace et de scans, il existe les plans Plus et Pro.",
      it: "Sì, fino a 3 veicoli con tutti i promemoria, i costi e il registro carburante. Per più veicoli, spazio e scansioni ci sono i piani Plus e Pro.",
      en: "Yes, for up to 3 vehicles with all reminders, costs and the fuel log. For more vehicles, storage and scans, there are the Plus and Pro plans.",
    },
  },
  {
    id: "beta",
    category: "billing",
    only: "beta",
    q: {
      de: "Was heisst Beta, und was kostet sie?",
      fr: "Que signifie bêta, et combien cela coûte-t-il ?",
      it: "Cosa significa beta, e quanto costa?",
      en: "What does beta mean, and what does it cost?",
    },
    a: {
      de: "Wir testen die App mit den ersten Nutzerinnen und Nutzern. In dieser Zeit hat jedes Konto alle Funktionen von Plus gratis, ohne Zahlungsangaben. Nach der Beta gilt der Gratis-Plan, ausser du entscheidest dich selbst für ein Abo. Deine Daten bleiben erhalten.",
      fr: "Nous testons l'app avec les premiers utilisateurs. Pendant cette période, chaque compte dispose gratuitement de toutes les fonctions de Plus, sans données de paiement. Après la bêta, le plan gratuit s'applique, sauf si vous choisissez vous-même un abonnement. Vos données sont conservées.",
      it: "Stiamo testando l'app con i primi utenti. In questo periodo ogni account ha gratis tutte le funzioni di Plus, senza dati di pagamento. Dopo la beta si applica il piano gratuito, salvo che tu scelga un abbonamento. I tuoi dati restano conservati.",
      en: "We are testing the app with its first users. During this time, every account has all Plus features for free, without payment details. After the beta, the free plan applies unless you choose a subscription yourself. Your data is kept.",
    },
  },
  {
    id: "cancel",
    category: "billing",
    only: "sale",
    q: {
      de: "Wie kann ich bezahlen und kündigen?",
      fr: "Comment payer et résilier ?",
      it: "Come posso pagare e disdire?",
      en: "How can I pay and cancel?",
    },
    a: {
      de: "Du bezahlst mit TWINT, Kreditkarte, Apple Pay oder Google Pay. Das Abo kannst du jederzeit in den Einstellungen auf Ende der laufenden Periode kündigen. Danach wechselst du automatisch in den Gratis-Plan – deine Daten bleiben erhalten.",
      fr: "Vous payez par TWINT, carte de crédit, Apple Pay ou Google Pay. Vous pouvez résilier l'abonnement à tout moment dans les paramètres pour la fin de la période en cours. Vous passez ensuite automatiquement au plan gratuit – vos données sont conservées.",
      it: "Paghi con TWINT, carta di credito, Apple Pay o Google Pay. Puoi disdire l'abbonamento in qualsiasi momento nelle impostazioni per la fine del periodo in corso. Poi passi automaticamente al piano gratuito – i tuoi dati restano conservati.",
      en: "You pay with TWINT, credit card, Apple Pay or Google Pay. You can cancel the subscription at any time in the settings, effective at the end of the current period. You then switch to the free plan automatically – your data is kept.",
    },
  },
  {
    id: "downgrade",
    category: "billing",
    q: {
      de: "Was passiert, wenn ich mehr Fahrzeuge habe, als der Gratis-Plan erlaubt?",
      fr: "Que se passe-t-il si j'ai plus de véhicules que le plan gratuit n'en permet ?",
      it: "Cosa succede se ho più veicoli di quanti ne permetta il piano gratuito?",
      en: "What happens if I have more vehicles than the free plan allows?",
    },
    a: {
      de: "Nichts geht verloren. Du kannst alle Fahrzeuge weiterhin ansehen und bearbeiten, aber keine neuen hinzufügen, bis du wieder unter dem Limit bist oder upgradest.",
      fr: "Rien n'est perdu. Vous pouvez continuer à consulter et modifier tous les véhicules, mais pas en ajouter de nouveaux tant que vous n'êtes pas repassé sous la limite ou n'avez pas changé de plan.",
      it: "Non si perde nulla. Puoi continuare a vedere e modificare tutti i veicoli, ma non aggiungerne di nuovi finché non torni sotto il limite o passi a un piano superiore.",
      en: "Nothing is lost. You can still view and edit all vehicles, but you can't add new ones until you are back under the limit or upgrade.",
    },
  },
];

/** The questions that apply right now (beta or plans for sale). */
export function faqItems(): FaqItem[] {
  const now = isBeta() ? "beta" : "sale";
  return ITEMS.filter((f) => !f.only || f.only === now);
}
