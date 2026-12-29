/**
 * Rechtstexte als VORLAGEN. Sie müssen vor dem Launch von einer Fachperson
 * geprüft werden. Firma und Dienstleister kommen aus src/config/brand.ts.
 * Was von der Konfiguration abhängt (Beta, KI), wird beim Build eingesetzt:
 * Nach einer Änderung von BILLING_MODE oder AI_PROVIDER neu deployen.
 * Bei MWST-Pflicht in den AGB, Abschnitt 4, «inklusive MWST» ergänzen.
 */
import { brand } from "@/config/brand";
import { isBeta } from "@/lib/billing/mode";
import type { Localized } from "@/lib/registration/fields";
import { aiMode } from "@/lib/scan/ai-mode";

export type LegalSection = { heading: Localized; paragraphs: Localized[]; list?: Localized[] };
export type LegalDoc = { title: Localized; updated: string; sections: LegalSection[] };

const L = (de: string, fr: string, it: string, en: string): Localized => ({ de, fr, it, en });

/** Email service for the list in section 5 of the privacy policy. */
function emailProcessor(): Localized {
  const { name, country } = brand.processors.email;
  return L(
    `E-Mail-Versand: ${name}, ${country.de}.`,
    `Envoi d'e-mails : ${name}, ${country.fr}.`,
    `Invio di e-mail: ${name}, ${country.it}.`,
    `Email sending: ${name}, ${country.en}.`,
  );
}

/** AI provider for the same list; without AI it says that no photos are passed on. */
function aiProcessor(): Localized {
  if (aiMode() !== "openai") {
    return L(
      "KI-Texterkennung: zurzeit nicht im Einsatz. Es gehen keine Fotos an einen KI-Dienstleister.",
      "Reconnaissance du texte par IA : actuellement pas utilisée. Aucune photo n'est transmise à un prestataire d'IA.",
      "Riconoscimento del testo con IA: attualmente non in uso. Nessuna foto viene trasmessa a un fornitore di IA.",
      "AI text recognition: currently not in use. No photos are passed on to an AI provider.",
    );
  }
  const ai = brand.processors.ai;
  const who = ai
    ? L(`${ai.name}, ${ai.country.de}.`, `${ai.name}, ${ai.country.fr}.`, `${ai.name}, ${ai.country.it}.`, `${ai.name}, ${ai.country.en}.`)
    : L(
        "ein externer KI-Dienstleister. Name und Standort teilen wir dir auf Anfrage mit.",
        "un prestataire d'IA externe. Nous vous communiquons son nom et son lieu sur demande.",
        "un fornitore di IA esterno. Su richiesta ti comunichiamo nome e sede.",
        "an external AI provider. We will tell you its name and location on request.",
      );
  const training = ai?.noTraining
    ? L(
        " Die Daten werden nicht für das Training verwendet.",
        " Les données ne sont pas utilisées pour l'entraînement.",
        " I dati non vengono utilizzati per l'addestramento.",
        " The data is not used for training.",
      )
    : L("", "", "", "");
  return L(
    `KI-Texterkennung (beim Ausweis nur, wenn die Erkennung auf dem Gerät nicht reicht, und beim Auslesen von Belegen, Policen und MFK-Aufgeboten): ${who.de}${training.de}`,
    `Reconnaissance du texte par IA (pour le permis uniquement si la reconnaissance sur l'appareil ne suffit pas, et pour la lecture de justificatifs, polices et convocations) : ${who.fr}${training.fr}`,
    `Riconoscimento del testo con IA (per la licenza solo se il riconoscimento sul dispositivo non basta, e per la lettura di giustificativi, polizze e convocazioni): ${who.it}${training.it}`,
    `AI text recognition (for the registration only if recognition on the device is not enough, and for reading receipts, policies and inspection notices): ${who.en}${training.en}`,
  );
}

export const privacyDoc = (): LegalDoc => ({
  title: L("Datenschutzerklärung", "Déclaration de protection des données", "Informativa sulla protezione dei dati", "Privacy policy"),
  updated: "2026-12-29",
  sections: [
    {
      heading: L("1. Verantwortliche Stelle", "1. Responsable du traitement", "1. Titolare del trattamento", "1. Controller"),
      paragraphs: [
        L(
          "Verantwortlich für die Bearbeitung deiner Personendaten ist die im Impressum genannte Betreiberin dieser App. Bei Fragen zum Datenschutz erreichst du uns unter der dort angegebenen E-Mail-Adresse.",
          "Le responsable du traitement de vos données personnelles est l'exploitant de cette app indiqué dans les mentions légales. Pour toute question relative à la protection des données, vous pouvez nous joindre à l'adresse e-mail qui y figure.",
          "Il titolare del trattamento dei tuoi dati personali è il gestore di questa app indicato nell'impressum. Per domande sulla protezione dei dati puoi contattarci all'indirizzo e-mail ivi indicato.",
          "The controller responsible for processing your personal data is the operator of this app named in the imprint. If you have questions about data protection, you can reach us at the email address given there.",
        ),
        L(
          "Diese Erklärung richtet sich nach dem Schweizer Datenschutzgesetz (DSG). Soweit die Datenschutz-Grundverordnung der EU (DSGVO) anwendbar ist, gelten die Ausführungen sinngemäss.",
          "Cette déclaration est fondée sur la loi suisse sur la protection des données (LPD). Dans la mesure où le règlement général sur la protection des données de l'UE (RGPD) est applicable, les explications s'appliquent par analogie.",
          "La presente informativa si basa sulla legge svizzera sulla protezione dei dati (LPD). Nella misura in cui sia applicabile il regolamento generale sulla protezione dei dati dell'UE (RGPD), le spiegazioni valgono per analogia.",
          "This policy is based on the Swiss Federal Act on Data Protection (FADP). Where the EU General Data Protection Regulation (GDPR) applies, the explanations apply accordingly.",
        ),
      ],
    },
    {
      heading: L("2. Welche Daten wir bearbeiten", "2. Données traitées", "2. Dati trattati", "2. What data we process"),
      paragraphs: [
        L(
          "Wir bearbeiten nur Daten, die für die Nutzung der App nötig sind oder die du freiwillig angibst:",
          "Nous ne traitons que les données nécessaires à l'utilisation de l'app ou que vous fournissez volontairement :",
          "Trattiamo solo i dati necessari per l'uso dell'app o che fornisci volontariamente:",
          "We only process data that is needed to use the app or that you provide voluntarily:",
        ),
      ],
      list: [
        L(
          "Kontodaten: Name, E-Mail-Adresse, Passwort (nur als sicherer Hash gespeichert), Spracheinstellung, optional Zwei-Faktor-Schlüssel.",
          "Données de compte : nom, adresse e-mail, mot de passe (enregistré uniquement sous forme de hachage sécurisé), langue, éventuellement clé d'authentification à deux facteurs.",
          "Dati dell'account: nome, indirizzo e-mail, password (salvata solo come hash sicuro), lingua, eventualmente chiave di autenticazione a due fattori.",
          "Account data: name, email address, password (stored only as a secure hash), language setting, optionally a two-factor key.",
        ),
        L(
          "Fahrzeugdaten aus dem Fahrzeugausweis (rechte Seite), z. B. Kontrollschild, Stammnummer, Fahrgestellnummer, Marke und Typ, Gewichte und Prüfdaten.",
          "Données du véhicule issues du permis de circulation (page de droite), p. ex. plaques, numéro matricule, numéro de châssis, marque et type, poids et dates d'expertise.",
          "Dati del veicolo dalla licenza di circolazione (pagina destra), ad es. targa, numero di matricola, numero di telaio, marca e tipo, pesi e date di collaudo.",
          "Vehicle data from the registration document (right-hand side), e.g. number plate, vehicle ID number, chassis number, make and type, weights and inspection dates.",
        ),
        L(
          "Halterdaten (Name, Adresse, Geburtsdatum) nur, wenn du die entsprechende Einstellung aktivierst. Sie werden dann verschlüsselt gespeichert.",
          "Données du détenteur (nom, adresse, date de naissance) uniquement si vous activez le paramètre correspondant. Elles sont alors enregistrées de manière chiffrée.",
          "Dati del detentore (nome, indirizzo, data di nascita) solo se attivi l'impostazione corrispondente. Vengono allora salvati in forma cifrata.",
          "Owner details (name, address, date of birth) only if you turn on the corresponding setting. They are then stored encrypted.",
        ),
        L(
          "Inhalte, die du erfasst: Dokumente, Kosten, Tankfüllungen, Kilometerstände, Erinnerungen und Notizen.",
          "Contenus que vous saisissez : documents, coûts, pleins, kilométrages, rappels et remarques.",
          "Contenuti che inserisci: documenti, costi, rifornimenti, chilometraggi, promemoria e note.",
          "Content you enter: documents, costs, refuelling, mileage readings, reminders and notes.",
        ),
        L(
          "Angaben für einen Verkauf (ab Plus): Preis, Beschreibung, Kontaktangaben und deine Auswahl, welche Fahrzeugdaten im Dossier und hinter dem Teilen-Link sichtbar sind.",
          "Indications pour une vente (dès Plus) : prix, description, coordonnées et votre choix des données du véhicule visibles dans le dossier et derrière le lien de partage.",
          "Dati per una vendita (da Plus): prezzo, descrizione, dati di contatto e la tua scelta di quali dati del veicolo sono visibili nel dossier e dietro il link di condivisione.",
          "Details for a sale (from Plus): price, description, contact details and your choice of which vehicle data is visible in the dossier and behind the share link.",
        ),
        L(
          "Technische Daten: IP-Adresse und Browserangaben in Sitzungs- und Server-Logs, zur Sicherheit und Fehlersuche.",
          "Données techniques : adresse IP et informations du navigateur dans les journaux de session et de serveur, pour la sécurité et le dépannage.",
          "Dati tecnici: indirizzo IP e informazioni sul browser nei log di sessione e del server, per sicurezza e risoluzione dei problemi.",
          "Technical data: IP address and browser information in session and server logs, for security and troubleshooting.",
        ),
        L(
          "Zahlungsdaten werden direkt vom Zahlungsdienstleister bearbeitet; wir erhalten keine vollständigen Karten- oder TWINT-Daten.",
          "Les données de paiement sont traitées directement par le prestataire de paiement ; nous ne recevons pas les données complètes de carte ou TWINT.",
          "I dati di pagamento sono trattati direttamente dal fornitore di servizi di pagamento; non riceviamo i dati completi della carta o di TWINT.",
          "Payment data is processed directly by the payment provider; we do not receive complete card or TWINT details.",
        ),
      ],
    },
    {
      heading: L("3. Zwecke", "3. Finalités", "3. Finalità", "3. Purposes"),
      paragraphs: [
        L(
          "Wir verwenden die Daten, um die App bereitzustellen (Konto, Fahrzeugverwaltung, Texterkennung, Erinnerungen per E-Mail und Push), Abos abzurechnen, Partnerangebote anzuzeigen und Provisionen abzurechnen (Abschnitt 6), Anfragen zu beantworten, Missbrauch zu verhindern und die Erkennungsqualität zu messen (nur anhand von Korrekturstatistiken, ohne Inhalte weiterzugeben). Wir verkaufen keine Daten und verwenden keine Werbe-Tracker.",
          "Nous utilisons les données pour fournir l'app (compte, gestion des véhicules, reconnaissance du texte, rappels par e-mail et push), facturer les abonnements, afficher des offres de partenaires et décompter les commissions (section 6), répondre aux demandes, prévenir les abus et mesurer la qualité de la reconnaissance (uniquement à partir de statistiques de corrections, sans transmettre de contenus). Nous ne vendons pas de données et n'utilisons pas de traceurs publicitaires.",
          "Utilizziamo i dati per fornire l'app (account, gestione dei veicoli, riconoscimento del testo, promemoria via e-mail e push), fatturare gli abbonamenti, mostrare offerte dei partner e conteggiare le provvigioni (sezione 6), rispondere alle richieste, prevenire abusi e misurare la qualità del riconoscimento (solo tramite statistiche sulle correzioni, senza trasmettere contenuti). Non vendiamo dati e non utilizziamo tracker pubblicitari.",
          "We use the data to provide the app (account, vehicle management, text recognition, reminders by email and push), to bill subscriptions, to show partner offers and settle commissions (section 6), to answer requests, to prevent abuse and to measure recognition quality (only through correction statistics, without passing on content). We do not sell data and do not use advertising trackers.",
        ),
        L(
          "Kalender-Abo: Erstellst du auf der Seite «Erinnerungen» einen Kalender-Link, ruft der Kalender, in dem du ihn abonnierst (z. B. Apple, Google oder Microsoft), regelmässig Titel und Datum deiner offenen Erinnerungen und den Fahrzeugnamen ab und speichert sie nach seinen eigenen Bedingungen. Kontrollschild und Notizen sind nicht enthalten. Du kannst den Link jederzeit ersetzen oder löschen.",
          "Abonnement d'agenda : si vous créez un lien d'agenda sur la page « Rappels », l'agenda dans lequel vous vous abonnez (p. ex. Apple, Google ou Microsoft) récupère régulièrement le titre et la date de vos rappels ouverts ainsi que le nom du véhicule et les enregistre selon ses propres conditions. Les plaques et les remarques n'y figurent pas. Vous pouvez remplacer ou supprimer le lien à tout moment.",
          "Abbonamento al calendario: se crei un link del calendario nella pagina «Promemoria», il calendario in cui ti abboni (ad es. Apple, Google o Microsoft) recupera regolarmente titolo e data dei tuoi promemoria aperti e il nome del veicolo e li salva secondo le proprie condizioni. Targa e note non sono incluse. Puoi sostituire o eliminare il link in qualsiasi momento.",
          "Calendar subscription: if you create a calendar link on the «Reminders» page, the calendar you subscribe with (e.g. Apple, Google or Microsoft) regularly fetches the title and date of your open reminders and the vehicle name, and stores them under its own terms. The number plate and notes are not included. You can replace or delete the link at any time.",
        ),
        L(
          "Haushalt: Teilst du ein Fahrzeug, senden wir der eingeladenen Adresse eine E-Mail mit deinem Namen und dem Fahrzeugnamen. Personen, die die Einladung annehmen, sehen die Daten dieses Fahrzeugs (ohne Halterdaten) mit Kosten, Tankbuch, Servicebuch, Reifen und Dokumenten und können Einträge erfassen und Belege scannen; Einträge und Scans zählen zu deinem Konto. Du kannst Einladungen zurückziehen und Personen jederzeit entfernen, sie können selbst austreten. Offene Einladungen verfallen nach 14 Tagen.",
          "Ménage : si vous partagez un véhicule, nous envoyons à l'adresse invitée un e-mail avec votre nom et le nom du véhicule. Les personnes qui acceptent l'invitation voient les données de ce véhicule (sans les données du détenteur) avec les frais, le carnet de carburant, le carnet d'entretien, les pneus et les documents, et peuvent saisir des entrées et scanner des justificatifs ; les entrées et les scans comptent pour votre compte. Vous pouvez retirer des invitations et des personnes à tout moment ; elles peuvent aussi se retirer elles-mêmes. Les invitations ouvertes expirent après 14 jours.",
          "Economia domestica: se condividi un veicolo, inviamo all'indirizzo invitato un'e-mail con il tuo nome e il nome del veicolo. Le persone che accettano l'invito vedono i dati di questo veicolo (senza i dati del detentore) con costi, registro dei rifornimenti, libretto di servizio, pneumatici e documenti e possono registrare voci e scansionare ricevute; voci e scansioni contano per il tuo account. Puoi ritirare inviti e rimuovere persone in qualsiasi momento; anche loro possono uscire. Gli inviti aperti scadono dopo 14 giorni.",
          "Household: if you share a vehicle, we send the invited address an email with your name and the vehicle's name. People who accept the invitation see this vehicle's data (without holder data) with costs, fuel log, service book, tyres and documents and can add entries and scan receipts; entries and scans count towards your account. You can withdraw invitations and remove people at any time, and they can leave themselves. Open invitations expire after 14 days.",
        ),
        L(
          "Typendaten: Steht in Feld 24 eine Typengenehmigungsnummer, ruft Veholio beim Bundesamt für Strassen (ASTRA) die öffentlich zugänglichen Typendaten zu dieser Nummer ab (opendata.astra.admin.ch). Dabei übermitteln wir nur die Nummer, keine Angaben zu dir oder deinem Fahrzeug. Die Typendaten speichern wir ohne Bezug zu deinem Konto bis zu 30 Tage zwischen.",
          "Données de type : si le champ 24 contient un numéro de réception par type, Veholio consulte les données de type publiques correspondantes auprès de l'Office fédéral des routes (OFROU) (opendata.astra.admin.ch). Nous ne transmettons que le numéro, aucune donnée vous concernant ou concernant votre véhicule. Nous conservons les données de type jusqu'à 30 jours en cache, sans lien avec votre compte.",
          "Dati del tipo: se nel campo 24 figura un numero di approvazione del tipo, Veholio consulta i dati del tipo pubblici relativi a questo numero presso l'Ufficio federale delle strade (USTRA) (opendata.astra.admin.ch). Trasmettiamo solo il numero, nessun dato su di te o sul tuo veicolo. Conserviamo i dati del tipo in una memoria temporanea per al massimo 30 giorni, senza legame con il tuo account.",
          "Type data: if field 24 contains a type approval number, Veholio retrieves the public type data for this number from the Federal Roads Office (FEDRO) (opendata.astra.admin.ch). We only send the number, no information about you or your vehicle. We cache the type data for up to 30 days without any link to your account.",
        ),
        L(
          "Erstellst du einen Teilen-Link, kann jede Person, die den Link kennt, die von dir freigegebenen Angaben ohne Konto ansehen und als PDF herunterladen. Kontrollschild, Stammnummer, Fahrgestellnummer und Kosten sind zu Beginn ausgeblendet; Halterdaten, Versicherungsdaten und die Dateien deiner Dokumente sind nie Teil davon. Wir zählen nur die Anzahl Aufrufe, ohne IP-Adresse oder Profil, und weisen Suchmaschinen an, die Seite nicht aufzunehmen. Der Link läuft 90 Tage nach dem Erstellen oder Verlängern ab. Du kannst ihn jederzeit verlängern, ersetzen oder deaktivieren; ohne Plus- oder Pro-Plan ist er pausiert.",
          "Si vous créez un lien de partage, toute personne qui connaît le lien peut consulter sans compte les indications que vous avez libérées et les télécharger en PDF. Plaques, numéro matricule, numéro de châssis et coûts sont masqués au départ ; les données du détenteur, les données d'assurance et les fichiers de vos documents n'en font jamais partie. Nous comptons uniquement le nombre de consultations, sans adresse IP ni profil, et demandons aux moteurs de recherche de ne pas indexer la page. Le lien expire 90 jours après sa création ou sa prolongation. Vous pouvez le prolonger, le remplacer ou le désactiver à tout moment ; sans formule Plus ou Pro, il est suspendu.",
          "Se crei un link di condivisione, chiunque conosca il link può vedere senza account i dati che hai reso visibili e scaricarli in PDF. Targa, numero di matricola, numero di telaio e costi sono nascosti all'inizio; i dati del detentore, i dati assicurativi e i file dei tuoi documenti non ne fanno mai parte. Contiamo solo il numero di visite, senza indirizzo IP né profilo, e chiediamo ai motori di ricerca di non indicizzare la pagina. Il link scade 90 giorni dopo la creazione o la proroga. Puoi prorogarlo, sostituirlo o disattivarlo in qualsiasi momento; senza piano Plus o Pro è sospeso.",
          "If you create a share link, anyone who knows the link can view the details you have released without an account and download them as a PDF. The number plate, Stammnummer, VIN and costs are hidden at first; holder data, insurance data and the files of your documents are never part of it. We only count the number of views, without IP address or profile, and ask search engines not to index the page. The link expires 90 days after it is created or extended. You can extend, replace or deactivate it at any time; without a Plus or Pro plan it is paused.",
        ),
        L(
          "Sendest du eine Kontaktanfrage, während du angemeldet bist, verknüpfen wir sie mit deinem Konto und deinem Plan, damit wir Anfragen mit Pro-Plan bevorzugt bearbeiten können.",
          "Si vous envoyez une demande de contact en étant connecté à votre compte, nous la relions à votre compte et à votre formule afin de traiter en priorité les demandes avec la formule Pro.",
          "Se invii una richiesta di contatto mentre hai effettuato l'accesso, la colleghiamo al tuo account e al tuo piano, per trattare con priorità le richieste con piano Pro.",
          "If you send a contact request while signed in, we link it to your account and your plan so that we can handle requests with the Pro plan first.",
        ),
      ],
    },
    {
      heading: L("4. Ausweis- und Beleg-Scan", "4. Scan du permis et des justificatifs", "4. Scansione della licenza e delle ricevute", "4. Registration and receipt scan"),
      paragraphs: [
        L(
          "Für die automatische Erkennung wird das Foto im Browser verkleinert und von Metadaten (z. B. Standort) befreit. Optional kannst du die linke Hälfte schwärzen. Zuerst liest eine Texterkennung den Ausweis direkt auf deinem Gerät; dabei verlässt das Foto dein Gerät nicht, an uns gehen nur die erkannten Fahrzeugdaten. Reicht das nicht (oder hast du gewählt, Halterdaten zu speichern), wird das Bild verschlüsselt an uns und an den unten genannten KI-Dienstleister übermittelt, der die Felder ausliest. Hast du gewählt, Scan-Fotos aufzubewahren, laden wir das Foto in jedem Fall hoch. Sonst löschen wir ein hochgeladenes Bild nach dem Speichern. Nicht bestätigte Scans werden spätestens nach 24 Stunden gelöscht.",
          "Pour la reconnaissance automatique, la photo est réduite dans le navigateur et débarrassée de ses métadonnées (p. ex. localisation). Vous pouvez masquer la moitié gauche. Une reconnaissance de texte lit d'abord le permis directement sur votre appareil ; la photo ne quitte alors pas votre appareil, seules les données du véhicule reconnues nous sont transmises. Si cela ne suffit pas (ou si vous avez choisi d'enregistrer les données du détenteur), l'image est transmise de manière chiffrée à nous et au prestataire d'IA mentionné ci-dessous, qui lit les champs. Si vous avez choisi de conserver les photos de scan, nous envoyons toujours la photo. Sinon, nous supprimons une image envoyée après l'enregistrement. Les scans non confirmés sont supprimés au plus tard après 24 heures.",
          "Per il riconoscimento automatico la foto viene ridotta nel browser e privata dei metadati (ad es. posizione). Puoi oscurare la metà sinistra. Prima un riconoscimento del testo legge la licenza direttamente sul tuo dispositivo; la foto non lascia il dispositivo e ci vengono trasmessi solo i dati del veicolo riconosciuti. Se non basta (o se hai scelto di salvare i dati del detentore), l'immagine viene trasmessa in forma cifrata a noi e al fornitore di IA indicato di seguito, che legge i campi. Se hai scelto di conservare le foto delle scansioni, carichiamo sempre la foto. Altrimenti eliminiamo un'immagine caricata dopo il salvataggio. Le scansioni non confermate vengono eliminate al più tardi dopo 24 ore.",
          "For automatic recognition, the photo is reduced in size in the browser and stripped of metadata (e.g. location). Optionally, you can black out the left half. First, text recognition reads the document directly on your device; the photo does not leave your device, and only the recognised vehicle data is sent to us. If that is not enough (or if you chose to store owner details), the image is sent encrypted to us and to the AI provider named below, which reads the fields. If you chose to keep scan photos, we always upload the photo. Otherwise we delete an uploaded image once you save. Unconfirmed scans are deleted after 24 hours at the latest.",
        ),
        L(
          "Belege (ab Plus) wie Tankquittungen und Werkstattrechnungen liest ebenfalls zuerst die Texterkennung auf deinem Gerät; an uns gehen dann nur Datum, Beträge, Menge, Kategorie und der Name der Tankstelle oder Garage. Reicht das nicht, wird das Foto verschlüsselt an uns und an den KI-Dienstleister übermittelt, der diese Werte ausliest; Namen, Adressen und Kartennummern werden dabei nicht übernommen. Das Foto speichern wir dafür nicht. Nur wenn du den Beleg bei den Dokumenten ablegst, laden wir das Foto beim Speichern hoch und bewahren es wie deine übrigen Dokumente auf.",
          "Les justificatifs (dès Plus) comme les tickets de carburant et les factures de garage sont aussi lus d'abord par la reconnaissance de texte sur votre appareil ; seuls la date, les montants, la quantité, la catégorie et le nom de la station ou du garage nous sont alors transmis. Si cela ne suffit pas, la photo est transmise de manière chiffrée à nous et au prestataire d'IA, qui lit ces valeurs ; les noms, adresses et numéros de carte ne sont pas repris. Nous n'enregistrons pas la photo à cette fin. Ce n'est que si vous classez le justificatif dans les documents que nous envoyons la photo lors de l'enregistrement et la conservons comme vos autres documents.",
          "Anche le ricevute (da Plus), come gli scontrini di rifornimento e le fatture dell'officina, vengono lette prima dal riconoscimento del testo sul tuo dispositivo; ci vengono trasmessi solo data, importi, quantità, categoria e il nome della stazione o dell'officina. Se non basta, la foto viene trasmessa in forma cifrata a noi e al fornitore di IA, che legge questi valori; nomi, indirizzi e numeri di carta non vengono ripresi. A questo scopo non salviamo la foto. Solo se archivi la ricevuta nei documenti carichiamo la foto al salvataggio e la conserviamo come gli altri tuoi documenti.",
          "Receipts (from Plus) such as fuel receipts and garage invoices are also read first by text recognition on your device; only the date, amounts, quantity, category and the name of the filling station or garage are then sent to us. If that is not enough, the photo is sent encrypted to us and to the AI provider, which reads these values; names, addresses and card numbers are not taken over. We do not store the photo for this. Only if you file the receipt under documents do we upload the photo when you save and keep it like your other documents.",
        ),
        L(
          "Servicerechnung, Police und MFK-Aufgebot (ab Plus): Wählst du «fotografieren» im Servicebuch, bei der Versicherung oder beim MFK-Termin, wird das Foto verkleinert und von Metadaten befreit an den KI-Dienstleister übermittelt. Er liest nur die Werte für das Formular aus (z. B. Betrag, Datum, Garage, Ablaufdatum); du prüfst sie vor dem Speichern. Das Foto speichern wir nur, wenn «Foto unter Dokumente ablegen» angehakt ist – dann wie jedes andere Dokument, bis du es löschst. Jedes Auslesen zählt zu den Scans deines Abos.",
          "Facture d'entretien, police et convocation à l'expertise (dès Plus) : si vous choisissez « photographier » dans le carnet d'entretien, pour l'assurance ou pour l'expertise, la photo est réduite, débarrassée de ses métadonnées et transmise au prestataire d'IA. Celui-ci ne lit que les valeurs du formulaire (p. ex. montant, date, garage, échéance) ; vous les vérifiez avant d'enregistrer. Nous ne conservons la photo que si « Classer la photo dans les documents » est coché – elle est alors traitée comme tout autre document, jusqu'à ce que vous la supprimiez. Chaque lecture compte dans les scans de votre abonnement.",
          "Fattura di servizio, polizza e convocazione al collaudo (da Plus): se scegli «fotografa» nel libretto di servizio, per l'assicurazione o per il collaudo, la foto viene ridotta, privata dei metadati e trasmessa al fornitore di IA. Questo legge solo i valori del modulo (ad es. importo, data, officina, scadenza); li verifichi prima di salvare. Conserviamo la foto solo se «Archivia la foto nei documenti» è selezionato – allora come qualsiasi altro documento, finché non la elimini. Ogni lettura conta tra le scansioni del tuo abbonamento.",
          "Service invoice, policy and inspection notice (from Plus): if you choose «photograph» in the service book, for insurance or for the inspection date, the photo is reduced in size, stripped of metadata and sent to the AI provider. It only reads the values for the form (e.g. amount, date, garage, expiry date); you check them before saving. We only keep the photo if «File the photo under documents» is ticked – then like any other document, until you delete it. Each reading counts towards the scans of your plan.",
        ),
      ],
    },
    {
      heading: L("5. Dienstleister und Speicherort", "5. Prestataires et lieu de stockage", "5. Fornitori e luogo di archiviazione", "5. Service providers and storage location"),
      paragraphs: [
        L(
          "Wir setzen sorgfältig ausgewählte Dienstleister ein, die Daten nur in unserem Auftrag bearbeiten:",
          "Nous faisons appel à des prestataires soigneusement sélectionnés qui ne traitent les données que sur notre mandat :",
          "Ci avvaliamo di fornitori accuratamente selezionati che trattano i dati solo su nostro incarico:",
          "We use carefully selected service providers who only process data on our behalf:",
        ),
      ],
      list: [
        L(
          "Datenbank und Dateispeicher: Supabase, Rechenzentrum in Irland (EU).",
          "Base de données et stockage de fichiers : Supabase, centre de données en Irlande (UE).",
          "Database e archiviazione dei file: Supabase, centro dati in Irlanda (UE).",
          "Database and file storage: Supabase, data centre in Ireland (EU).",
        ),
        L(
          "Webhosting: Vercel, Serverregion Frankfurt (EU).",
          "Hébergement web : Vercel, région de serveurs Francfort (UE).",
          "Hosting web: Vercel, regione server Francoforte (UE).",
          "Web hosting: Vercel, server region Frankfurt (EU).",
        ),
        aiProcessor(),
        emailProcessor(),
        // No payments during the beta
        ...(isBeta()
          ? []
          : [
              L(
                "Zahlungen: Stripe (inkl. TWINT); Stripe ist für Zahlungsdaten eigenständig verantwortlich.",
                "Paiements : Stripe (y c. TWINT) ; Stripe est responsable de manière indépendante des données de paiement.",
                "Pagamenti: Stripe (incl. TWINT); Stripe è responsabile in modo autonomo dei dati di pagamento.",
                "Payments: Stripe (incl. TWINT); Stripe is independently responsible for payment data.",
              ),
            ]),
      ],
    },
    {
      heading: L("6. Partnerangebote", "6. Offres de partenaires", "6. Offerte dei partner", "6. Partner offers"),
      paragraphs: [
        L(
          "Vor dem letzten Kündigungstag deiner Autoversicherung zeigen wir dir in der App einen gekennzeichneten Hinweis auf einen Prämienvergleich bei einem Partner (Vergleichsportal). Wir vergleichen keine Versicherungen und empfehlen keine Versicherer. Schliesst du über den Link eine Offerte oder Versicherung ab, erhalten wir vom Partner eine Provision. Die Hinweise kannst du in den Einstellungen jederzeit abschalten.",
          "Avant le dernier jour pour résilier votre assurance auto, nous vous montrons dans l'app une mention signalée comme telle vers une comparaison de primes chez un partenaire (comparateur). Nous ne comparons pas d'assurances et ne recommandons aucun assureur. Si vous demandez une offre ou concluez une assurance via le lien, le partenaire nous verse une commission. Vous pouvez désactiver ces mentions à tout moment dans les paramètres.",
          "Prima dell'ultimo giorno utile per disdire la tua assicurazione auto ti mostriamo nell'app un'indicazione contrassegnata come tale verso un confronto dei premi presso un partner (portale di confronto). Non confrontiamo assicurazioni e non raccomandiamo assicuratori. Se tramite il link richiedi un'offerta o stipuli un'assicurazione, il partner ci versa una provvigione. Puoi disattivare queste indicazioni in qualsiasi momento nelle impostazioni.",
          "Before the last day to cancel your car insurance, we show you a labelled note in the app about a premium comparison with a partner (comparison site). We do not compare insurance or recommend insurers. If you take out a quote or insurance through the link, we receive a commission from the partner. You can turn off these notes in the settings at any time.",
        ),
        L(
          "Klickst du auf ein Partnerangebot, speichern wir den Klick (Zeitpunkt, Partner, Ort in der App, übergebene Felder) und geben dem Partner nur eine zufällige Klick-ID mit. Daraus kann der Partner nicht auf dich schliessen. Meldet der Partner einen Abschluss, ordnen wir die Provision über diese Klick-ID zu. Fahrzeugdaten zum Vorausfüllen (z. B. Marke und Typ, 1. Inverkehrsetzung, Typengenehmigung, Leistung, Treibstoff, aktuelle Versicherung) übergeben wir nur, wenn du das beim Weiterleiten wählst. Name, E-Mail-Adresse, Kontrollschild, Stammnummer, Fahrgestellnummer und Halterdaten geben wir nie weiter. Ab dem Klick gilt auf der Website des Partners dessen Datenschutzerklärung; der Partner ist für seine Bearbeitung selbst verantwortlich.",
          "Si vous cliquez sur une offre de partenaire, nous enregistrons le clic (moment, partenaire, emplacement dans l'app, champs transmis) et ne transmettons au partenaire qu'un identifiant de clic aléatoire. Le partenaire ne peut pas en déduire votre identité. Si le partenaire signale une conclusion, nous attribuons la commission grâce à cet identifiant. Nous ne transmettons des données du véhicule pour préremplir le formulaire (p. ex. marque et type, 1re mise en circulation, réception par type, puissance, carburant, assurance actuelle) que si vous le choisissez lors de la redirection. Nous ne transmettons jamais le nom, l'adresse e-mail, les plaques, le numéro matricule, le numéro de châssis ni les données du détenteur. Dès le clic, la déclaration de protection des données du partenaire s'applique sur son site ; le partenaire est lui-même responsable de son traitement.",
          "Se clicchi su un'offerta di un partner, salviamo il clic (momento, partner, posizione nell'app, campi trasmessi) e trasmettiamo al partner solo un ID di clic casuale. Il partner non può risalire a te. Se il partner segnala una stipulazione, attribuiamo la provvigione tramite questo ID. Trasmettiamo dati del veicolo per precompilare il modulo (ad es. marca e tipo, 1a messa in circolazione, approvazione del tipo, potenza, carburante, assicurazione attuale) solo se lo scegli al momento del reindirizzamento. Non trasmettiamo mai nome, indirizzo e-mail, targa, numero di matricola, numero di telaio né dati del detentore. Dal clic vale sul sito del partner la sua informativa sulla protezione dei dati; il partner è responsabile del proprio trattamento.",
          "If you click on a partner offer, we store the click (time, partner, place in the app, fields passed on) and only give the partner a random click ID. The partner cannot identify you from it. If the partner reports a sale, we attribute the commission using this click ID. We only pass on vehicle data for pre-filling (e.g. make and type, first registration, type approval, power, fuel, current insurance) if you choose to when you continue. We never pass on your name, email address, number plate, vehicle ID number, chassis number or owner details. From the click on, the partner's privacy policy applies on its website; the partner is responsible for its own processing.",
        ),
        L(
          "Hinweise auf Partnerangebote per E-Mail erhältst du nur, wenn du ausdrücklich eingewilligt hast (bei der Registrierung oder in den Einstellungen). Wir speichern den Zeitpunkt der Einwilligung. Du kannst sie jederzeit in den Einstellungen oder über den Link in jeder solchen E-Mail widerrufen; die Erinnerungen bleiben davon unberührt.",
          "Vous ne recevez des mentions d'offres de partenaires par e-mail que si vous y avez expressément consenti (lors de l'inscription ou dans les paramètres). Nous enregistrons le moment du consentement. Vous pouvez le révoquer à tout moment dans les paramètres ou via le lien figurant dans chacun de ces e-mails ; les rappels n'en sont pas affectés.",
          "Ricevi indicazioni su offerte dei partner via e-mail solo se hai dato il tuo consenso esplicito (al momento della registrazione o nelle impostazioni). Salviamo il momento del consenso. Puoi revocarlo in qualsiasi momento nelle impostazioni o tramite il link presente in ciascuna di queste e-mail; i promemoria non ne sono toccati.",
          "You only receive emails about partner offers if you have expressly consented (when registering or in the settings). We store the time of consent. You can withdraw it at any time in the settings or with the link in each such email; your reminders are not affected.",
        ),
      ],
    },
    {
      heading: L("7. Bekanntgabe ins Ausland", "7. Communication à l'étranger", "7. Comunicazione all'estero", "7. Disclosure abroad"),
      paragraphs: [
        L(
          "Daten können in Staaten der EU bzw. des EWR bearbeitet werden, die gemäss Bundesrat einen angemessenen Datenschutz bieten. Bei einer Übermittlung in andere Staaten (z. B. die USA) stützen wir uns auf die Standardvertragsklauseln der EU-Kommission mit Schweizer Ergänzungen oder auf eine Zertifizierung nach dem Swiss-U.S. Data Privacy Framework.",
          "Les données peuvent être traitées dans des États de l'UE ou de l'EEE qui, selon le Conseil fédéral, offrent une protection adéquate. En cas de transfert vers d'autres États (p. ex. les États-Unis), nous nous fondons sur les clauses contractuelles types de la Commission européenne avec compléments suisses ou sur une certification selon le Swiss-U.S. Data Privacy Framework.",
          "I dati possono essere trattati in Stati dell'UE o del SEE che secondo il Consiglio federale offrono una protezione adeguata. In caso di trasferimento verso altri Stati (ad es. gli USA) ci basiamo sulle clausole contrattuali tipo della Commissione europea con integrazioni svizzere o su una certificazione secondo lo Swiss-U.S. Data Privacy Framework.",
          "Data may be processed in EU or EEA countries that provide adequate data protection according to the Federal Council. For transfers to other countries (e.g. the USA), we rely on the EU Commission's standard contractual clauses with Swiss amendments or on certification under the Swiss-U.S. Data Privacy Framework.",
        ),
      ],
    },
    {
      heading: L("8. Cookies und Analyse", "8. Cookies et analyse", "8. Cookie e analisi", "8. Cookies and analytics"),
      paragraphs: [
        L(
          "Wir verwenden nur technisch notwendige Cookies, insbesondere für die Anmeldung. Falls wir eine Reichweitenmessung einsetzen, ist sie cookielos und speichert keine persönlichen Profile.",
          "Nous n'utilisons que des cookies techniquement nécessaires, notamment pour la connexion. Si nous mesurons l'audience, cette mesure se fait sans cookies et sans profils personnels.",
          "Utilizziamo solo cookie tecnicamente necessari, in particolare per l'accesso. Se misuriamo l'audience, lo facciamo senza cookie e senza profili personali.",
          "We only use technically necessary cookies, in particular for logging in. If we use audience measurement, it is cookieless and does not store personal profiles.",
        ),
      ],
    },
    {
      heading: L("9. Aufbewahrung", "9. Conservation", "9. Conservazione", "9. Retention"),
      paragraphs: [
        L(
          "Wir speichern deine Daten, solange dein Konto besteht. Beim Löschen des Kontos werden alle Daten inklusive Dateien gelöscht. Buchhaltungsrelevante Belege bewahren wir gemäss gesetzlicher Pflicht 10 Jahre auf. Server-Logs und IP-Adressen in Sicherheitsprotokollen werden nach spätestens 30 Tagen gelöscht, die Sicherheitsprotokolle selbst nach 12 Monaten. Nicht bestätigte Scans (Foto und Halterdaten) löschen wir nach 24 Stunden, Kontaktanfragen nach 12 Monaten. Bei Klicks auf Partnerangebote entfernen wir den Bezug zu deinem Konto und Fahrzeug nach 13 Monaten; die Provisionsabrechnung bewahren wir ohne Personenbezug 10 Jahre auf.",
          "Nous conservons vos données tant que votre compte existe. Lors de la suppression du compte, toutes les données, fichiers compris, sont supprimées. Les pièces comptables sont conservées 10 ans conformément à l'obligation légale. Les journaux de serveur et les adresses IP des journaux de sécurité sont supprimés au plus tard après 30 jours, les journaux de sécurité eux-mêmes après 12 mois. Les scans non confirmés (photo et données du détenteur) sont supprimés après 24 heures, les demandes de contact après 12 mois. Pour les clics sur des offres de partenaires, nous supprimons le lien avec votre compte et votre véhicule après 13 mois ; le décompte des commissions est conservé 10 ans sans référence personnelle.",
          "Conserviamo i tuoi dati finché esiste il tuo account. Con l'eliminazione dell'account vengono eliminati tutti i dati, file compresi. I documenti contabili vengono conservati per 10 anni secondo l'obbligo di legge. I log del server e gli indirizzi IP nei registri di sicurezza vengono eliminati al più tardi dopo 30 giorni, i registri di sicurezza stessi dopo 12 mesi. Le scansioni non confermate (foto e dati del detentore) vengono eliminate dopo 24 ore, le richieste di contatto dopo 12 mesi. Per i clic su offerte dei partner eliminiamo il collegamento con il tuo account e il tuo veicolo dopo 13 mesi; il conteggio delle provvigioni viene conservato per 10 anni senza riferimento personale.",
          "We store your data as long as your account exists. When you delete your account, all data including files is deleted. We keep accounting records for 10 years as required by law. Server logs and IP addresses in security logs are deleted after 30 days at the latest, the security logs themselves after 12 months. We delete unconfirmed scans (photo and owner details) after 24 hours and contact requests after 12 months. For clicks on partner offers, we remove the link to your account and vehicle after 13 months; we keep the commission records without personal reference for 10 years.",
        ),
      ],
    },
    {
      heading: L("10. Deine Rechte", "10. Vos droits", "10. I tuoi diritti", "10. Your rights"),
      paragraphs: [
        L(
          "Du hast das Recht auf Auskunft, Berichtigung, Löschung und Herausgabe deiner Daten. Vieles kannst du direkt in der App erledigen (Export und Kontolöschung in den Einstellungen). Du kannst dich zudem beim Eidgenössischen Datenschutz- und Öffentlichkeitsbeauftragten (EDÖB) beschweren.",
          "Vous avez le droit d'accéder à vos données, de les faire rectifier, effacer et remettre. Vous pouvez faire une grande partie directement dans l'app (export et suppression du compte dans les paramètres). Vous pouvez en outre déposer une plainte auprès du Préposé fédéral à la protection des données et à la transparence (PFPDT).",
          "Hai il diritto di accesso, rettifica, cancellazione e consegna dei tuoi dati. Molto puoi farlo direttamente nell'app (esportazione ed eliminazione dell'account nelle impostazioni). Puoi inoltre presentare reclamo all'Incaricato federale della protezione dei dati e della trasparenza (IFPDT).",
          "You have the right to information, correction, deletion and release of your data. You can do much of this directly in the app (export and account deletion in the settings). You can also lodge a complaint with the Federal Data Protection and Information Commissioner (FDPIC).",
        ),
      ],
    },
    {
      heading: L("11. Sicherheit", "11. Sécurité", "11. Sicurezza", "11. Security"),
      paragraphs: [
        L(
          "Alle Verbindungen sind verschlüsselt (TLS). Halterdaten werden zusätzlich auf Feldebene verschlüsselt. Passwörter werden nur als Hash gespeichert, und du kannst eine Zwei-Faktor-Authentifizierung aktivieren.",
          "Toutes les connexions sont chiffrées (TLS). Les données du détenteur sont en outre chiffrées au niveau des champs. Les mots de passe ne sont enregistrés que sous forme de hachage, et vous pouvez activer l'authentification à deux facteurs.",
          "Tutte le connessioni sono cifrate (TLS). I dati del detentore sono inoltre cifrati a livello di campo. Le password vengono salvate solo come hash e puoi attivare l'autenticazione a due fattori.",
          "All connections are encrypted (TLS). Owner details are additionally encrypted at field level. Passwords are only stored as a hash, and you can turn on two-factor authentication.",
        ),
      ],
    },
    {
      heading: L("12. Änderungen", "12. Modifications", "12. Modifiche", "12. Changes"),
      paragraphs: [
        L(
          "Wir können diese Erklärung anpassen. Es gilt die jeweils hier veröffentlichte Fassung. Über wesentliche Änderungen informieren wir per E-Mail.",
          "Nous pouvons adapter cette déclaration. La version publiée ici fait foi. Nous informons par e-mail des modifications importantes.",
          "Possiamo modificare la presente informativa. Fa fede la versione pubblicata qui. Informiamo via e-mail sulle modifiche sostanziali.",
          "We may amend this policy. The version published here applies. We will inform you of significant changes by email. This English version is a translation for your convenience; in case of discrepancies, the German version prevails.",
        ),
      ],
    },
  ],
});

export const termsDoc = (): LegalDoc => ({
  title: L("Allgemeine Geschäftsbedingungen", "Conditions générales", "Condizioni generali", "Terms and conditions"),
  updated: "2026-12-29",
  sections: [
    {
      heading: L("1. Geltungsbereich", "1. Champ d'application", "1. Campo d'applicazione", "1. Scope"),
      paragraphs: [
        L(
          "Diese AGB regeln die Nutzung der App zwischen der im Impressum genannten Betreiberin und den Nutzerinnen und Nutzern. Mit der Registrierung akzeptierst du diese AGB.",
          "Les présentes CG régissent l'utilisation de l'app entre l'exploitant indiqué dans les mentions légales et les utilisatrices et utilisateurs. En vous inscrivant, vous acceptez ces CG.",
          "Le presenti CG disciplinano l'uso dell'app tra il gestore indicato nell'impressum e le utenti e gli utenti. Con la registrazione accetti queste CG.",
          "These terms govern the use of the app between the operator named in the imprint and its users. By registering, you accept these terms.",
        ),
      ],
    },
    {
      heading: L("2. Leistungen", "2. Prestations", "2. Prestazioni", "2. Services"),
      paragraphs: [
        L(
          "Die App hilft bei der Verwaltung von Fahrzeugdaten, Dokumenten, Kosten und Terminen. Sie ist keine amtliche Anwendung und ersetzt weder den Fahrzeugausweis noch Mitteilungen von Behörden (z. B. das MFK-Aufgebot). Berechnete Termine sind Schätzungen. Die automatische Texterkennung kann Fehler enthalten; du bist dafür verantwortlich, die Daten vor dem Speichern zu prüfen.",
          "L'app aide à gérer les données de véhicules, documents, coûts et échéances. Elle n'est pas une application officielle et ne remplace ni le permis de circulation ni les communications des autorités (p. ex. la convocation à l'expertise). Les dates calculées sont des estimations. La reconnaissance automatique du texte peut comporter des erreurs ; il vous incombe de vérifier les données avant de les enregistrer.",
          "L'app aiuta a gestire dati dei veicoli, documenti, costi e scadenze. Non è un'applicazione ufficiale e non sostituisce né la licenza di circolazione né le comunicazioni delle autorità (ad es. la convocazione al collaudo). Le date calcolate sono stime. Il riconoscimento automatico del testo può contenere errori; sei responsabile di verificare i dati prima del salvataggio.",
          "The app helps you manage vehicle data, documents, costs and dates. It is not an official application and replaces neither the registration document nor notices from authorities (e.g. the MFK notice). Calculated dates are estimates. Automatic text recognition may contain errors; you are responsible for checking the data before saving.",
        ),
      ],
    },
    {
      heading: L("3. Konto", "3. Compte", "3. Account", "3. Account"),
      paragraphs: [
        L(
          "Du musst bei der Registrierung wahre Angaben machen und deine Zugangsdaten geheim halten. Pro Person ist ein Gratis-Konto erlaubt. Du darfst nur Fahrzeugausweise erfassen, zu deren Bearbeitung du berechtigt bist.",
          "Vous devez fournir des informations exactes lors de l'inscription et garder vos identifiants secrets. Un compte gratuit par personne est autorisé. Vous ne pouvez saisir que des permis de circulation que vous êtes autorisé à traiter.",
          "Devi fornire dati veritieri al momento della registrazione e mantenere segrete le tue credenziali. È consentito un account gratuito per persona. Puoi registrare solo licenze di circolazione che sei autorizzato a trattare.",
          "You must provide truthful information when registering and keep your login details secret. One free account is allowed per person. You may only add registration documents you are entitled to process.",
        ),
      ],
    },
    {
      heading: L("4. Pläne, Preise und Zahlung", "4. Plans, prix et paiement", "4. Piani, prezzi e pagamento", "4. Plans, prices and payment"),
      paragraphs: [
        ...(isBeta()
          ? [
              L(
                "Während der Beta sind alle Funktionen des Plans Plus für alle Konten kostenlos, und es gibt keine kostenpflichtigen Abos. Das Ende der Beta kündigen wir mindestens 30 Tage im Voraus per E-Mail an. Danach gilt der Gratis-Plan, ausser du schliesst selbst ein Abo ab. Die folgenden Bestimmungen zu Preisen und Abos gelten erst ab dann.",
                "Pendant la bêta, toutes les fonctions du plan Plus sont gratuites pour tous les comptes et il n'y a pas d'abonnement payant. Nous annonçons la fin de la bêta au moins 30 jours à l'avance par e-mail. Le plan gratuit s'applique ensuite, sauf si vous souscrivez vous-même un abonnement. Les dispositions suivantes sur les prix et les abonnements ne s'appliquent qu'à partir de ce moment.",
                "Durante la beta tutte le funzioni del piano Plus sono gratuite per tutti gli account e non ci sono abbonamenti a pagamento. Annunciamo la fine della beta almeno 30 giorni prima via e-mail. In seguito si applica il piano gratuito, salvo che tu sottoscriva un abbonamento. Le disposizioni seguenti su prezzi e abbonamenti valgono solo da quel momento.",
                "During the beta, all features of the Plus plan are free for every account and there are no paid subscriptions. We announce the end of the beta by email at least 30 days in advance. After that, the free plan applies unless you take out a subscription yourself. The following provisions on prices and subscriptions only apply from then on.",
              ),
            ]
          : []),
        L(
          "Der Gratis-Plan ist kostenlos. Die Preise der kostenpflichtigen Pläne sind auf der Preisseite in CHF angegeben; es sind Endpreise. Abos werden im Voraus monatlich oder jährlich belastet und verlängern sich automatisch um die gewählte Periode, bis sie gekündigt werden.",
          "Le plan gratuit est sans frais. Les prix des plans payants figurent sur la page des prix en CHF ; il s'agit de prix finaux. Les abonnements sont débités à l'avance mensuellement ou annuellement et se renouvellent automatiquement pour la période choisie jusqu'à leur résiliation.",
          "Il piano gratuito non ha costi. I prezzi dei piani a pagamento sono indicati nella pagina dei prezzi in CHF; si tratta di prezzi finali. Gli abbonamenti vengono addebitati in anticipo mensilmente o annualmente e si rinnovano automaticamente per il periodo scelto fino alla disdetta.",
          "The free plan costs nothing. The prices of the paid plans are shown in CHF on the pricing page; they are final prices. Subscriptions are charged in advance monthly or yearly and renew automatically for the chosen period until they are cancelled.",
        ),
        L(
          "Preisänderungen kündigen wir mindestens 30 Tage im Voraus an; sie gelten ab der nächsten Verlängerung.",
          "Nous annonçons les modifications de prix au moins 30 jours à l'avance ; elles s'appliquent dès le prochain renouvellement.",
          "Annunciamo le modifiche di prezzo almeno 30 giorni prima; si applicano dal rinnovo successivo.",
          "We announce price changes at least 30 days in advance; they apply from the next renewal.",
        ),
      ],
    },
    {
      heading: L("5. Kündigung", "5. Résiliation", "5. Disdetta", "5. Cancellation"),
      paragraphs: [
        L(
          "Du kannst ein Abo jederzeit auf Ende der laufenden Periode kündigen. Bereits bezahlte Beträge werden nicht anteilig zurückerstattet, ausser das Gesetz verlangt es. Danach gilt der Gratis-Plan; bestehende Daten bleiben erhalten. Du kannst dein Konto jederzeit löschen.",
          "Vous pouvez résilier un abonnement à tout moment pour la fin de la période en cours. Les montants déjà payés ne sont pas remboursés au prorata, sauf si la loi l'exige. Le plan gratuit s'applique ensuite ; les données existantes sont conservées. Vous pouvez supprimer votre compte à tout moment.",
          "Puoi disdire un abbonamento in qualsiasi momento per la fine del periodo in corso. Gli importi già pagati non vengono rimborsati pro rata, salvo che la legge lo richieda. In seguito si applica il piano gratuito; i dati esistenti restano conservati. Puoi eliminare il tuo account in qualsiasi momento.",
          "You can cancel a subscription at any time, effective at the end of the current period. Amounts already paid are not refunded proportionally unless the law requires it. After that, the free plan applies; existing data is kept. You can delete your account at any time.",
        ),
      ],
    },
    {
      heading: L("6. Verfügbarkeit", "6. Disponibilité", "6. Disponibilità", "6. Availability"),
      paragraphs: [
        L(
          "Wir bemühen uns um eine hohe Verfügbarkeit, können aber keinen unterbrechungsfreien Betrieb garantieren. Wartungsarbeiten führen wir wenn möglich zu Randzeiten durch.",
          "Nous nous efforçons d'assurer une haute disponibilité, mais ne pouvons garantir un fonctionnement ininterrompu. Les travaux de maintenance sont effectués si possible en dehors des heures de pointe.",
          "Ci impegniamo a garantire un'elevata disponibilità, ma non possiamo garantire un funzionamento ininterrotto. Le manutenzioni vengono eseguite se possibile in orari marginali.",
          "We strive for high availability but cannot guarantee uninterrupted operation. Where possible, we carry out maintenance at off-peak times.",
        ),
      ],
    },
    {
      heading: L("7. Haftung", "7. Responsabilité", "7. Responsabilità", "7. Liability"),
      paragraphs: [
        L(
          "Wir haften für Schäden nur bei Vorsatz oder grober Fahrlässigkeit. Insbesondere haften wir nicht für verpasste Termine, Bussen oder Folgen falsch erkannter oder falsch erfasster Daten. Zwingende gesetzliche Haftungsbestimmungen bleiben vorbehalten.",
          "Nous ne répondons des dommages qu'en cas d'intention ou de négligence grave. Nous ne répondons notamment pas des échéances manquées, des amendes ou des conséquences de données mal reconnues ou mal saisies. Les dispositions légales impératives en matière de responsabilité demeurent réservées.",
          "Rispondiamo dei danni solo in caso di dolo o colpa grave. In particolare non rispondiamo di scadenze mancate, multe o conseguenze di dati riconosciuti o inseriti in modo errato. Sono fatte salve le disposizioni legali imperative in materia di responsabilità.",
          "We are only liable for damage caused intentionally or through gross negligence. In particular, we are not liable for missed dates, fines or the consequences of incorrectly recognised or incorrectly entered data. Mandatory statutory liability provisions remain reserved.",
        ),
      ],
    },
    {
      heading: L("8. Deine Inhalte", "8. Vos contenus", "8. I tuoi contenuti", "8. Your content"),
      paragraphs: [
        L(
          "Deine Daten und Dokumente gehören dir. Du räumst uns nur die Rechte ein, die nötig sind, um die App zu betreiben. Du darfst keine rechtswidrigen Inhalte hochladen.",
          "Vos données et documents vous appartiennent. Vous ne nous accordez que les droits nécessaires à l'exploitation de l'app. Vous ne pouvez pas télécharger de contenus illicites.",
          "I tuoi dati e documenti ti appartengono. Ci concedi solo i diritti necessari per gestire l'app. Non puoi caricare contenuti illeciti.",
          "Your data and documents belong to you. You only grant us the rights needed to operate the app. You may not upload unlawful content.",
        ),
        L(
          "Mit dem Dossier und dem Teilen-Link machst du die von dir gewählten Angaben Dritten zugänglich. Für die Richtigkeit dieser Angaben und für den Verkauf selbst bist du verantwortlich; wir sind nicht Partei eines Kaufvertrags. Teile keine Daten anderer Personen ohne deren Einverständnis.",
          "Avec le dossier et le lien de partage, vous rendez accessibles à des tiers les indications que vous avez choisies. Vous êtes responsable de leur exactitude et de la vente elle-même ; nous ne sommes pas partie à un contrat de vente. Ne partagez pas de données d'autres personnes sans leur accord.",
          "Con il dossier e il link di condivisione rendi accessibili a terzi i dati che hai scelto. Sei responsabile della loro correttezza e della vendita stessa; non siamo parte di un contratto di compravendita. Non condividere dati di altre persone senza il loro consenso.",
          "With the dossier and the share link, you make the details you have chosen accessible to third parties. You are responsible for the accuracy of these details and for the sale itself; we are not a party to any purchase contract. Do not share other people's data without their consent.",
        ),
      ],
    },
    {
      heading: L("9. Partnerangebote", "9. Offres de partenaires", "9. Offerte dei partner", "9. Partner offers"),
      paragraphs: [
        L(
          "Die App kann gekennzeichnete Hinweise auf Angebote von Partnern zeigen, z. B. einen Prämienvergleich für die Autoversicherung. Wir vermitteln und vergleichen keine Versicherungen; Vergleich, Offerte und Vertrag kommen ausschliesslich zwischen dir und dem Partner bzw. dem Versicherer zustande. Für Inhalte und Angebote auf der Website des Partners ist dieser verantwortlich. Bei einem Abschluss über einen solchen Hinweis erhalten wir eine Provision. Du kannst die Hinweise in den Einstellungen abschalten.",
          "L'app peut afficher des mentions signalées comme telles vers des offres de partenaires, p. ex. une comparaison de primes d'assurance auto. Nous n'agissons pas comme intermédiaire et ne comparons pas d'assurances ; la comparaison, l'offre et le contrat sont conclus exclusivement entre vous et le partenaire ou l'assureur. Le partenaire est responsable des contenus et offres de son site. Lors d'une conclusion via une telle mention, nous recevons une commission. Vous pouvez désactiver ces mentions dans les paramètres.",
          "L'app può mostrare indicazioni contrassegnate come tali verso offerte di partner, ad es. un confronto dei premi per l'assicurazione auto. Non fungiamo da intermediari e non confrontiamo assicurazioni; confronto, offerta e contratto si concludono esclusivamente tra te e il partner o l'assicuratore. Il partner è responsabile dei contenuti e delle offerte sul suo sito. In caso di stipulazione tramite una tale indicazione riceviamo una provvigione. Puoi disattivare queste indicazioni nelle impostazioni.",
          "The app may show labelled notes about offers from partners, e.g. a premium comparison for car insurance. We do not broker or compare insurance; comparison, quote and contract are solely between you and the partner or insurer. The partner is responsible for the content and offers on its website. If you sign up through such a note, we receive a commission. You can turn off these notes in the settings.",
        ),
      ],
    },
    {
      heading: L("10. Änderungen der AGB", "10. Modification des CG", "10. Modifica delle CG", "10. Changes to the terms"),
      paragraphs: [
        L(
          "Wir können diese AGB ändern. Wesentliche Änderungen teilen wir mindestens 30 Tage im Voraus per E-Mail mit. Bist du nicht einverstanden, kannst du vor Inkrafttreten kündigen.",
          "Nous pouvons modifier ces CG. Nous communiquons les modifications importantes au moins 30 jours à l'avance par e-mail. Si vous n'êtes pas d'accord, vous pouvez résilier avant leur entrée en vigueur.",
          "Possiamo modificare queste CG. Comunichiamo le modifiche sostanziali almeno 30 giorni prima via e-mail. Se non sei d'accordo, puoi disdire prima della loro entrata in vigore.",
          "We may change these terms. We will notify you of significant changes by email at least 30 days in advance. If you do not agree, you can cancel before they take effect.",
        ),
      ],
    },
    {
      heading: L("11. Recht und Gerichtsstand", "11. Droit applicable et for", "11. Diritto applicabile e foro", "11. Applicable law and jurisdiction"),
      paragraphs: [
        L(
          "Es gilt Schweizer Recht. Gerichtsstand ist Menziken (Kanton Aargau), am Sitz der Betreiberin; vorbehalten bleiben zwingende Gerichtsstände für Konsumentinnen und Konsumenten.",
          "Le droit suisse est applicable. Le for est à Menziken (canton d'Argovie), au siège de l'exploitant, sous réserve des fors impératifs pour les consommateurs.",
          "Si applica il diritto svizzero. Il foro è Menziken (Cantone di Argovia), presso la sede del gestore, fatti salvi i fori imperativi per i consumatori.",
          "Swiss law applies. The place of jurisdiction is Menziken (canton of Aargau), the operator's registered office; mandatory places of jurisdiction for consumers remain reserved. This English version is a translation for your convenience; in case of discrepancies, the German version prevails.",
        ),
      ],
    },
  ],
});
