/**
 * Rechtstexte als VORLAGEN. Sie müssen vor dem Launch von einer Fachperson
 * geprüft und mit den echten Angaben (Firma, Dienstleister) ergänzt werden.
 * Platzhalter stehen in eckigen Klammern.
 */
import type { Localized } from "@/lib/registration/fields";

export type LegalSection = { heading: Localized; paragraphs: Localized[]; list?: Localized[] };
export type LegalDoc = { title: Localized; updated: string; sections: LegalSection[] };

const L = (de: string, fr: string, it: string): Localized => ({ de, fr, it });

export const PRIVACY: LegalDoc = {
  title: L("Datenschutzerklärung", "Déclaration de protection des données", "Informativa sulla protezione dei dati"),
  updated: "2026-12-18",
  sections: [
    {
      heading: L("1. Verantwortliche Stelle", "1. Responsable du traitement", "1. Titolare del trattamento"),
      paragraphs: [
        L(
          "Verantwortlich für die Bearbeitung deiner Personendaten ist die im Impressum genannte Betreiberin dieser App. Bei Fragen zum Datenschutz erreichst du uns unter der dort angegebenen E-Mail-Adresse.",
          "Le responsable du traitement de vos données personnelles est l'exploitant de cette app indiqué dans les mentions légales. Pour toute question relative à la protection des données, vous pouvez nous joindre à l'adresse e-mail qui y figure.",
          "Il titolare del trattamento dei tuoi dati personali è il gestore di questa app indicato nell'impressum. Per domande sulla protezione dei dati puoi contattarci all'indirizzo e-mail ivi indicato.",
        ),
        L(
          "Diese Erklärung richtet sich nach dem Schweizer Datenschutzgesetz (DSG). Soweit die Datenschutz-Grundverordnung der EU (DSGVO) anwendbar ist, gelten die Ausführungen sinngemäss.",
          "Cette déclaration est fondée sur la loi suisse sur la protection des données (LPD). Dans la mesure où le règlement général sur la protection des données de l'UE (RGPD) est applicable, les explications s'appliquent par analogie.",
          "La presente informativa si basa sulla legge svizzera sulla protezione dei dati (LPD). Nella misura in cui sia applicabile il regolamento generale sulla protezione dei dati dell'UE (RGPD), le spiegazioni valgono per analogia.",
        ),
      ],
    },
    {
      heading: L("2. Welche Daten wir bearbeiten", "2. Données traitées", "2. Dati trattati"),
      paragraphs: [
        L(
          "Wir bearbeiten nur Daten, die für die Nutzung der App nötig sind oder die du freiwillig angibst:",
          "Nous ne traitons que les données nécessaires à l'utilisation de l'app ou que vous fournissez volontairement :",
          "Trattiamo solo i dati necessari per l'uso dell'app o che fornisci volontariamente:",
        ),
      ],
      list: [
        L(
          "Kontodaten: Name, E-Mail-Adresse, Passwort (nur als sicherer Hash gespeichert), Spracheinstellung, optional Zwei-Faktor-Schlüssel.",
          "Données de compte : nom, adresse e-mail, mot de passe (enregistré uniquement sous forme de hachage sécurisé), langue, éventuellement clé d'authentification à deux facteurs.",
          "Dati dell'account: nome, indirizzo e-mail, password (salvata solo come hash sicuro), lingua, eventualmente chiave di autenticazione a due fattori.",
        ),
        L(
          "Fahrzeugdaten aus dem Fahrzeugausweis (rechte Seite), z. B. Kontrollschild, Stammnummer, Fahrgestellnummer, Marke und Typ, Gewichte und Prüfdaten.",
          "Données du véhicule issues du permis de circulation (page de droite), p. ex. plaques, numéro matricule, numéro de châssis, marque et type, poids et dates d'expertise.",
          "Dati del veicolo dalla licenza di circolazione (pagina destra), ad es. targa, numero di matricola, numero di telaio, marca e tipo, pesi e date di collaudo.",
        ),
        L(
          "Halterdaten (Name, Adresse, Geburtsdatum) nur, wenn du die entsprechende Einstellung aktivierst. Sie werden dann verschlüsselt gespeichert.",
          "Données du détenteur (nom, adresse, date de naissance) uniquement si vous activez le paramètre correspondant. Elles sont alors enregistrées de manière chiffrée.",
          "Dati del detentore (nome, indirizzo, data di nascita) solo se attivi l'impostazione corrispondente. Vengono allora salvati in forma cifrata.",
        ),
        L(
          "Inhalte, die du erfasst: Dokumente, Kosten, Tankfüllungen, Kilometerstände, Erinnerungen und Notizen.",
          "Contenus que vous saisissez : documents, coûts, pleins, kilométrages, rappels et remarques.",
          "Contenuti che inserisci: documenti, costi, rifornimenti, chilometraggi, promemoria e note.",
        ),
        L(
          "Angaben für einen Verkauf (ab Plus): Preis, Beschreibung, Kontaktangaben und deine Auswahl, welche Fahrzeugdaten im Dossier und hinter dem Teilen-Link sichtbar sind.",
          "Indications pour une vente (dès Plus) : prix, description, coordonnées et votre choix des données du véhicule visibles dans le dossier et derrière le lien de partage.",
          "Dati per una vendita (da Plus): prezzo, descrizione, dati di contatto e la tua scelta di quali dati del veicolo sono visibili nel dossier e dietro il link di condivisione.",
        ),
        L(
          "Technische Daten: IP-Adresse und Browserangaben in Sitzungs- und Server-Logs, zur Sicherheit und Fehlersuche.",
          "Données techniques : adresse IP et informations du navigateur dans les journaux de session et de serveur, pour la sécurité et le dépannage.",
          "Dati tecnici: indirizzo IP e informazioni sul browser nei log di sessione e del server, per sicurezza e risoluzione dei problemi.",
        ),
        L(
          "Zahlungsdaten werden direkt vom Zahlungsdienstleister bearbeitet; wir erhalten keine vollständigen Karten- oder TWINT-Daten.",
          "Les données de paiement sont traitées directement par le prestataire de paiement ; nous ne recevons pas les données complètes de carte ou TWINT.",
          "I dati di pagamento sono trattati direttamente dal fornitore di servizi di pagamento; non riceviamo i dati completi della carta o di TWINT.",
        ),
      ],
    },
    {
      heading: L("3. Zwecke", "3. Finalités", "3. Finalità"),
      paragraphs: [
        L(
          "Wir verwenden die Daten, um die App bereitzustellen (Konto, Fahrzeugverwaltung, Texterkennung, Erinnerungen per E-Mail und Push), Abos abzurechnen, Partnerangebote anzuzeigen und Provisionen abzurechnen (Abschnitt 6), Anfragen zu beantworten, Missbrauch zu verhindern und die Erkennungsqualität zu messen (nur anhand von Korrekturstatistiken, ohne Inhalte weiterzugeben). Wir verkaufen keine Daten und verwenden keine Werbe-Tracker.",
          "Nous utilisons les données pour fournir l'app (compte, gestion des véhicules, reconnaissance du texte, rappels par e-mail et push), facturer les abonnements, afficher des offres de partenaires et décompter les commissions (section 6), répondre aux demandes, prévenir les abus et mesurer la qualité de la reconnaissance (uniquement à partir de statistiques de corrections, sans transmettre de contenus). Nous ne vendons pas de données et n'utilisons pas de traceurs publicitaires.",
          "Utilizziamo i dati per fornire l'app (account, gestione dei veicoli, riconoscimento del testo, promemoria via e-mail e push), fatturare gli abbonamenti, mostrare offerte dei partner e conteggiare le provvigioni (sezione 6), rispondere alle richieste, prevenire abusi e misurare la qualità del riconoscimento (solo tramite statistiche sulle correzioni, senza trasmettere contenuti). Non vendiamo dati e non utilizziamo tracker pubblicitari.",
        ),
        L(
          "Erstellst du einen Teilen-Link, kann jede Person, die den Link kennt, die von dir freigegebenen Angaben ohne Konto ansehen und als PDF herunterladen. Kontrollschild, Stammnummer, Fahrgestellnummer und Kosten sind zu Beginn ausgeblendet; Halterdaten, Versicherungsdaten und die Dateien deiner Dokumente sind nie Teil davon. Wir zählen nur die Anzahl Aufrufe, ohne IP-Adresse oder Profil, und weisen Suchmaschinen an, die Seite nicht aufzunehmen. Du kannst den Link jederzeit ersetzen oder deaktivieren; ohne Plus- oder Pro-Plan ist er pausiert.",
          "Si vous créez un lien de partage, toute personne qui connaît le lien peut consulter sans compte les indications que vous avez libérées et les télécharger en PDF. Plaques, numéro matricule, numéro de châssis et coûts sont masqués au départ ; les données du détenteur, les données d'assurance et les fichiers de vos documents n'en font jamais partie. Nous comptons uniquement le nombre de consultations, sans adresse IP ni profil, et demandons aux moteurs de recherche de ne pas indexer la page. Vous pouvez remplacer ou désactiver le lien à tout moment ; sans formule Plus ou Pro, il est suspendu.",
          "Se crei un link di condivisione, chiunque conosca il link può vedere senza account i dati che hai reso visibili e scaricarli in PDF. Targa, numero di matricola, numero di telaio e costi sono nascosti all'inizio; i dati del detentore, i dati assicurativi e i file dei tuoi documenti non ne fanno mai parte. Contiamo solo il numero di visite, senza indirizzo IP né profilo, e chiediamo ai motori di ricerca di non indicizzare la pagina. Puoi sostituire o disattivare il link in qualsiasi momento; senza piano Plus o Pro è sospeso.",
        ),
        L(
          "Sendest du eine Kontaktanfrage, während du angemeldet bist, verknüpfen wir sie mit deinem Konto und deinem Plan, damit wir Anfragen mit Pro-Plan bevorzugt bearbeiten können.",
          "Si vous envoyez une demande de contact en étant connecté à votre compte, nous la relions à votre compte et à votre formule afin de traiter en priorité les demandes avec la formule Pro.",
          "Se invii una richiesta di contatto mentre hai effettuato l'accesso, la colleghiamo al tuo account e al tuo piano, per trattare con priorità le richieste con piano Pro.",
        ),
      ],
    },
    {
      heading: L("4. Ausweis- und Beleg-Scan", "4. Scan du permis et des justificatifs", "4. Scansione della licenza e delle ricevute"),
      paragraphs: [
        L(
          "Für die automatische Erkennung wird das Foto im Browser verkleinert und von Metadaten (z. B. Standort) befreit. Optional kannst du die linke Hälfte schwärzen. Zuerst liest eine Texterkennung den Ausweis direkt auf deinem Gerät; dabei verlässt das Foto dein Gerät nicht, an uns gehen nur die erkannten Fahrzeugdaten. Reicht das nicht (oder hast du gewählt, Halterdaten zu speichern), wird das Bild verschlüsselt an uns und an den unten genannten KI-Dienstleister übermittelt, der die Felder ausliest. Hast du gewählt, Scan-Fotos aufzubewahren, laden wir das Foto in jedem Fall hoch. Sonst löschen wir ein hochgeladenes Bild nach dem Speichern. Nicht bestätigte Scans werden spätestens nach 24 Stunden gelöscht.",
          "Pour la reconnaissance automatique, la photo est réduite dans le navigateur et débarrassée de ses métadonnées (p. ex. localisation). Vous pouvez masquer la moitié gauche. Une reconnaissance de texte lit d'abord le permis directement sur votre appareil ; la photo ne quitte alors pas votre appareil, seules les données du véhicule reconnues nous sont transmises. Si cela ne suffit pas (ou si vous avez choisi d'enregistrer les données du détenteur), l'image est transmise de manière chiffrée à nous et au prestataire d'IA mentionné ci-dessous, qui lit les champs. Si vous avez choisi de conserver les photos de scan, nous envoyons toujours la photo. Sinon, nous supprimons une image envoyée après l'enregistrement. Les scans non confirmés sont supprimés au plus tard après 24 heures.",
          "Per il riconoscimento automatico la foto viene ridotta nel browser e privata dei metadati (ad es. posizione). Puoi oscurare la metà sinistra. Prima un riconoscimento del testo legge la licenza direttamente sul tuo dispositivo; la foto non lascia il dispositivo e ci vengono trasmessi solo i dati del veicolo riconosciuti. Se non basta (o se hai scelto di salvare i dati del detentore), l'immagine viene trasmessa in forma cifrata a noi e al fornitore di IA indicato di seguito, che legge i campi. Se hai scelto di conservare le foto delle scansioni, carichiamo sempre la foto. Altrimenti eliminiamo un'immagine caricata dopo il salvataggio. Le scansioni non confermate vengono eliminate al più tardi dopo 24 ore.",
        ),
        L(
          "Belege (ab Plus) wie Tankquittungen und Werkstattrechnungen liest ebenfalls zuerst die Texterkennung auf deinem Gerät; an uns gehen dann nur Datum, Beträge, Menge, Kategorie und der Name der Tankstelle oder Garage. Reicht das nicht, wird das Foto verschlüsselt an uns und an den KI-Dienstleister übermittelt, der diese Werte ausliest; Namen, Adressen und Kartennummern werden dabei nicht übernommen. Das Foto speichern wir dafür nicht. Nur wenn du den Beleg bei den Dokumenten ablegst, laden wir das Foto beim Speichern hoch und bewahren es wie deine übrigen Dokumente auf.",
          "Les justificatifs (dès Plus) comme les tickets de carburant et les factures de garage sont aussi lus d'abord par la reconnaissance de texte sur votre appareil ; seuls la date, les montants, la quantité, la catégorie et le nom de la station ou du garage nous sont alors transmis. Si cela ne suffit pas, la photo est transmise de manière chiffrée à nous et au prestataire d'IA, qui lit ces valeurs ; les noms, adresses et numéros de carte ne sont pas repris. Nous n'enregistrons pas la photo à cette fin. Ce n'est que si vous classez le justificatif dans les documents que nous envoyons la photo lors de l'enregistrement et la conservons comme vos autres documents.",
          "Anche le ricevute (da Plus), come gli scontrini di rifornimento e le fatture dell'officina, vengono lette prima dal riconoscimento del testo sul tuo dispositivo; ci vengono trasmessi solo data, importi, quantità, categoria e il nome della stazione o dell'officina. Se non basta, la foto viene trasmessa in forma cifrata a noi e al fornitore di IA, che legge questi valori; nomi, indirizzi e numeri di carta non vengono ripresi. A questo scopo non salviamo la foto. Solo se archivi la ricevuta nei documenti carichiamo la foto al salvataggio e la conserviamo come gli altri tuoi documenti.",
        ),
      ],
    },
    {
      heading: L("5. Dienstleister und Speicherort", "5. Prestataires et lieu de stockage", "5. Fornitori e luogo di archiviazione"),
      paragraphs: [
        L(
          "Wir setzen sorgfältig ausgewählte Dienstleister ein, die Daten nur in unserem Auftrag bearbeiten:",
          "Nous faisons appel à des prestataires soigneusement sélectionnés qui ne traitent les données que sur notre mandat :",
          "Ci avvaliamo di fornitori accuratamente selezionati che trattano i dati solo su nostro incarico:",
        ),
      ],
      list: [
        L(
          "Datenbank und Dateispeicher: Supabase, Rechenzentrum in Irland (EU).",
          "Base de données et stockage de fichiers : Supabase, centre de données en Irlande (UE).",
          "Database e archiviazione dei file: Supabase, centro dati in Irlanda (UE).",
        ),
        L(
          "Webhosting: Vercel, Serverregion Frankfurt (EU).",
          "Hébergement web : Vercel, région de serveurs Francfort (UE).",
          "Hosting web: Vercel, regione server Francoforte (UE).",
        ),
        L(
          "KI-Texterkennung (nur wenn die Erkennung auf dem Gerät nicht reicht): [Name und Standort des KI-Anbieters]. Daten werden nicht für das Training verwendet [vertraglich bestätigen].",
          "Reconnaissance du texte par IA (uniquement si la reconnaissance sur l'appareil ne suffit pas) : [nom et lieu du fournisseur d'IA]. Les données ne sont pas utilisées pour l'entraînement [à confirmer contractuellement].",
          "Riconoscimento del testo con IA (solo se il riconoscimento sul dispositivo non basta): [nome e sede del fornitore di IA]. I dati non vengono utilizzati per l'addestramento [da confermare contrattualmente].",
        ),
        L("E-Mail-Versand: [Name und Standort des E-Mail-Dienstes].", "Envoi d'e-mails : [nom et lieu du service e-mail].", "Invio di e-mail: [nome e sede del servizio e-mail]."),
        L(
          "Zahlungen: Stripe (inkl. TWINT); Stripe ist für Zahlungsdaten eigenständig verantwortlich.",
          "Paiements : Stripe (y c. TWINT) ; Stripe est responsable de manière indépendante des données de paiement.",
          "Pagamenti: Stripe (incl. TWINT); Stripe è responsabile in modo autonomo dei dati di pagamento.",
        ),
      ],
    },
    {
      heading: L("6. Partnerangebote", "6. Offres de partenaires", "6. Offerte dei partner"),
      paragraphs: [
        L(
          "Vor dem letzten Kündigungstag deiner Autoversicherung zeigen wir dir in der App einen gekennzeichneten Hinweis auf einen Prämienvergleich bei einem Partner (Vergleichsportal). Wir vergleichen keine Versicherungen und empfehlen keine Versicherer. Schliesst du über den Link eine Offerte oder Versicherung ab, erhalten wir vom Partner eine Provision. Die Hinweise kannst du in den Einstellungen jederzeit abschalten.",
          "Avant le dernier jour pour résilier votre assurance auto, nous vous montrons dans l'app une mention signalée comme telle vers une comparaison de primes chez un partenaire (comparateur). Nous ne comparons pas d'assurances et ne recommandons aucun assureur. Si vous demandez une offre ou concluez une assurance via le lien, le partenaire nous verse une commission. Vous pouvez désactiver ces mentions à tout moment dans les paramètres.",
          "Prima dell'ultimo giorno utile per disdire la tua assicurazione auto ti mostriamo nell'app un'indicazione contrassegnata come tale verso un confronto dei premi presso un partner (portale di confronto). Non confrontiamo assicurazioni e non raccomandiamo assicuratori. Se tramite il link richiedi un'offerta o stipuli un'assicurazione, il partner ci versa una provvigione. Puoi disattivare queste indicazioni in qualsiasi momento nelle impostazioni.",
        ),
        L(
          "Klickst du auf ein Partnerangebot, speichern wir den Klick (Zeitpunkt, Partner, Ort in der App, übergebene Felder) und geben dem Partner nur eine zufällige Klick-ID mit. Daraus kann der Partner nicht auf dich schliessen. Meldet der Partner einen Abschluss, ordnen wir die Provision über diese Klick-ID zu. Fahrzeugdaten zum Vorausfüllen (z. B. Marke und Typ, 1. Inverkehrsetzung, Typengenehmigung, Leistung, Treibstoff, aktuelle Versicherung) übergeben wir nur, wenn du das beim Weiterleiten wählst. Name, E-Mail-Adresse, Kontrollschild, Stammnummer, Fahrgestellnummer und Halterdaten geben wir nie weiter. Ab dem Klick gilt auf der Website des Partners dessen Datenschutzerklärung; der Partner ist für seine Bearbeitung selbst verantwortlich.",
          "Si vous cliquez sur une offre de partenaire, nous enregistrons le clic (moment, partenaire, emplacement dans l'app, champs transmis) et ne transmettons au partenaire qu'un identifiant de clic aléatoire. Le partenaire ne peut pas en déduire votre identité. Si le partenaire signale une conclusion, nous attribuons la commission grâce à cet identifiant. Nous ne transmettons des données du véhicule pour préremplir le formulaire (p. ex. marque et type, 1re mise en circulation, réception par type, puissance, carburant, assurance actuelle) que si vous le choisissez lors de la redirection. Nous ne transmettons jamais le nom, l'adresse e-mail, les plaques, le numéro matricule, le numéro de châssis ni les données du détenteur. Dès le clic, la déclaration de protection des données du partenaire s'applique sur son site ; le partenaire est lui-même responsable de son traitement.",
          "Se clicchi su un'offerta di un partner, salviamo il clic (momento, partner, posizione nell'app, campi trasmessi) e trasmettiamo al partner solo un ID di clic casuale. Il partner non può risalire a te. Se il partner segnala una stipulazione, attribuiamo la provvigione tramite questo ID. Trasmettiamo dati del veicolo per precompilare il modulo (ad es. marca e tipo, 1a messa in circolazione, approvazione del tipo, potenza, carburante, assicurazione attuale) solo se lo scegli al momento del reindirizzamento. Non trasmettiamo mai nome, indirizzo e-mail, targa, numero di matricola, numero di telaio né dati del detentore. Dal clic vale sul sito del partner la sua informativa sulla protezione dei dati; il partner è responsabile del proprio trattamento.",
        ),
        L(
          "Hinweise auf Partnerangebote per E-Mail erhältst du nur, wenn du ausdrücklich eingewilligt hast (bei der Registrierung oder in den Einstellungen). Wir speichern den Zeitpunkt der Einwilligung. Du kannst sie jederzeit in den Einstellungen oder über den Link in jeder solchen E-Mail widerrufen; die Erinnerungen bleiben davon unberührt.",
          "Vous ne recevez des mentions d'offres de partenaires par e-mail que si vous y avez expressément consenti (lors de l'inscription ou dans les paramètres). Nous enregistrons le moment du consentement. Vous pouvez le révoquer à tout moment dans les paramètres ou via le lien figurant dans chacun de ces e-mails ; les rappels n'en sont pas affectés.",
          "Ricevi indicazioni su offerte dei partner via e-mail solo se hai dato il tuo consenso esplicito (al momento della registrazione o nelle impostazioni). Salviamo il momento del consenso. Puoi revocarlo in qualsiasi momento nelle impostazioni o tramite il link presente in ciascuna di queste e-mail; i promemoria non ne sono toccati.",
        ),
      ],
    },
    {
      heading: L("7. Bekanntgabe ins Ausland", "7. Communication à l'étranger", "7. Comunicazione all'estero"),
      paragraphs: [
        L(
          "Daten können in Staaten der EU bzw. des EWR bearbeitet werden, die gemäss Bundesrat einen angemessenen Datenschutz bieten. Bei einer Übermittlung in andere Staaten (z. B. die USA) stützen wir uns auf die Standardvertragsklauseln der EU-Kommission mit Schweizer Ergänzungen oder auf eine Zertifizierung nach dem Swiss-U.S. Data Privacy Framework.",
          "Les données peuvent être traitées dans des États de l'UE ou de l'EEE qui, selon le Conseil fédéral, offrent une protection adéquate. En cas de transfert vers d'autres États (p. ex. les États-Unis), nous nous fondons sur les clauses contractuelles types de la Commission européenne avec compléments suisses ou sur une certification selon le Swiss-U.S. Data Privacy Framework.",
          "I dati possono essere trattati in Stati dell'UE o del SEE che secondo il Consiglio federale offrono una protezione adeguata. In caso di trasferimento verso altri Stati (ad es. gli USA) ci basiamo sulle clausole contrattuali tipo della Commissione europea con integrazioni svizzere o su una certificazione secondo lo Swiss-U.S. Data Privacy Framework.",
        ),
      ],
    },
    {
      heading: L("8. Cookies und Analyse", "8. Cookies et analyse", "8. Cookie e analisi"),
      paragraphs: [
        L(
          "Wir verwenden nur technisch notwendige Cookies, insbesondere für die Anmeldung. Falls wir eine Reichweitenmessung einsetzen, ist sie cookielos und speichert keine persönlichen Profile.",
          "Nous n'utilisons que des cookies techniquement nécessaires, notamment pour la connexion. Si nous mesurons l'audience, cette mesure se fait sans cookies et sans profils personnels.",
          "Utilizziamo solo cookie tecnicamente necessari, in particolare per l'accesso. Se misuriamo l'audience, lo facciamo senza cookie e senza profili personali.",
        ),
      ],
    },
    {
      heading: L("9. Aufbewahrung", "9. Conservation", "9. Conservazione"),
      paragraphs: [
        L(
          "Wir speichern deine Daten, solange dein Konto besteht. Beim Löschen des Kontos werden alle Daten inklusive Dateien gelöscht. Buchhaltungsrelevante Belege bewahren wir gemäss gesetzlicher Pflicht 10 Jahre auf. Server-Logs und IP-Adressen in Sicherheitsprotokollen werden nach spätestens 30 Tagen gelöscht, die Sicherheitsprotokolle selbst nach 12 Monaten. Nicht bestätigte Scans (Foto und Halterdaten) löschen wir nach 24 Stunden, Kontaktanfragen nach 12 Monaten. Bei Klicks auf Partnerangebote entfernen wir den Bezug zu deinem Konto und Fahrzeug nach 13 Monaten; die Provisionsabrechnung bewahren wir ohne Personenbezug 10 Jahre auf.",
          "Nous conservons vos données tant que votre compte existe. Lors de la suppression du compte, toutes les données, fichiers compris, sont supprimées. Les pièces comptables sont conservées 10 ans conformément à l'obligation légale. Les journaux de serveur et les adresses IP des journaux de sécurité sont supprimés au plus tard après 30 jours, les journaux de sécurité eux-mêmes après 12 mois. Les scans non confirmés (photo et données du détenteur) sont supprimés après 24 heures, les demandes de contact après 12 mois. Pour les clics sur des offres de partenaires, nous supprimons le lien avec votre compte et votre véhicule après 13 mois ; le décompte des commissions est conservé 10 ans sans référence personnelle.",
          "Conserviamo i tuoi dati finché esiste il tuo account. Con l'eliminazione dell'account vengono eliminati tutti i dati, file compresi. I documenti contabili vengono conservati per 10 anni secondo l'obbligo di legge. I log del server e gli indirizzi IP nei registri di sicurezza vengono eliminati al più tardi dopo 30 giorni, i registri di sicurezza stessi dopo 12 mesi. Le scansioni non confermate (foto e dati del detentore) vengono eliminate dopo 24 ore, le richieste di contatto dopo 12 mesi. Per i clic su offerte dei partner eliminiamo il collegamento con il tuo account e il tuo veicolo dopo 13 mesi; il conteggio delle provvigioni viene conservato per 10 anni senza riferimento personale.",
        ),
      ],
    },
    {
      heading: L("10. Deine Rechte", "10. Vos droits", "10. I tuoi diritti"),
      paragraphs: [
        L(
          "Du hast das Recht auf Auskunft, Berichtigung, Löschung und Herausgabe deiner Daten. Vieles kannst du direkt in der App erledigen (Export und Kontolöschung in den Einstellungen). Du kannst dich zudem beim Eidgenössischen Datenschutz- und Öffentlichkeitsbeauftragten (EDÖB) beschweren.",
          "Vous avez le droit d'accéder à vos données, de les faire rectifier, effacer et remettre. Vous pouvez faire une grande partie directement dans l'app (export et suppression du compte dans les paramètres). Vous pouvez en outre déposer une plainte auprès du Préposé fédéral à la protection des données et à la transparence (PFPDT).",
          "Hai il diritto di accesso, rettifica, cancellazione e consegna dei tuoi dati. Molto puoi farlo direttamente nell'app (esportazione ed eliminazione dell'account nelle impostazioni). Puoi inoltre presentare reclamo all'Incaricato federale della protezione dei dati e della trasparenza (IFPDT).",
        ),
      ],
    },
    {
      heading: L("11. Sicherheit", "11. Sécurité", "11. Sicurezza"),
      paragraphs: [
        L(
          "Alle Verbindungen sind verschlüsselt (TLS). Halterdaten werden zusätzlich auf Feldebene verschlüsselt. Passwörter werden nur als Hash gespeichert, und du kannst eine Zwei-Faktor-Authentifizierung aktivieren.",
          "Toutes les connexions sont chiffrées (TLS). Les données du détenteur sont en outre chiffrées au niveau des champs. Les mots de passe ne sont enregistrés que sous forme de hachage, et vous pouvez activer l'authentification à deux facteurs.",
          "Tutte le connessioni sono cifrate (TLS). I dati del detentore sono inoltre cifrati a livello di campo. Le password vengono salvate solo come hash e puoi attivare l'autenticazione a due fattori.",
        ),
      ],
    },
    {
      heading: L("12. Änderungen", "12. Modifications", "12. Modifiche"),
      paragraphs: [
        L(
          "Wir können diese Erklärung anpassen. Es gilt die jeweils hier veröffentlichte Fassung. Über wesentliche Änderungen informieren wir per E-Mail.",
          "Nous pouvons adapter cette déclaration. La version publiée ici fait foi. Nous informons par e-mail des modifications importantes.",
          "Possiamo modificare la presente informativa. Fa fede la versione pubblicata qui. Informiamo via e-mail sulle modifiche sostanziali.",
        ),
      ],
    },
  ],
};

export const TERMS: LegalDoc = {
  title: L("Allgemeine Geschäftsbedingungen", "Conditions générales", "Condizioni generali"),
  updated: "2026-12-18",
  sections: [
    {
      heading: L("1. Geltungsbereich", "1. Champ d'application", "1. Campo d'applicazione"),
      paragraphs: [
        L(
          "Diese AGB regeln die Nutzung der App zwischen der im Impressum genannten Betreiberin und den Nutzerinnen und Nutzern. Mit der Registrierung akzeptierst du diese AGB.",
          "Les présentes CG régissent l'utilisation de l'app entre l'exploitant indiqué dans les mentions légales et les utilisatrices et utilisateurs. En vous inscrivant, vous acceptez ces CG.",
          "Le presenti CG disciplinano l'uso dell'app tra il gestore indicato nell'impressum e le utenti e gli utenti. Con la registrazione accetti queste CG.",
        ),
      ],
    },
    {
      heading: L("2. Leistungen", "2. Prestations", "2. Prestazioni"),
      paragraphs: [
        L(
          "Die App hilft bei der Verwaltung von Fahrzeugdaten, Dokumenten, Kosten und Terminen. Sie ist keine amtliche Anwendung und ersetzt weder den Fahrzeugausweis noch Mitteilungen von Behörden (z. B. das MFK-Aufgebot). Berechnete Termine sind Schätzungen. Die automatische Texterkennung kann Fehler enthalten; du bist dafür verantwortlich, die Daten vor dem Speichern zu prüfen.",
          "L'app aide à gérer les données de véhicules, documents, coûts et échéances. Elle n'est pas une application officielle et ne remplace ni le permis de circulation ni les communications des autorités (p. ex. la convocation à l'expertise). Les dates calculées sont des estimations. La reconnaissance automatique du texte peut comporter des erreurs ; il vous incombe de vérifier les données avant de les enregistrer.",
          "L'app aiuta a gestire dati dei veicoli, documenti, costi e scadenze. Non è un'applicazione ufficiale e non sostituisce né la licenza di circolazione né le comunicazioni delle autorità (ad es. la convocazione al collaudo). Le date calcolate sono stime. Il riconoscimento automatico del testo può contenere errori; sei responsabile di verificare i dati prima del salvataggio.",
        ),
      ],
    },
    {
      heading: L("3. Konto", "3. Compte", "3. Account"),
      paragraphs: [
        L(
          "Du musst bei der Registrierung wahre Angaben machen und deine Zugangsdaten geheim halten. Pro Person ist ein Gratis-Konto erlaubt. Du darfst nur Fahrzeugausweise erfassen, zu deren Bearbeitung du berechtigt bist.",
          "Vous devez fournir des informations exactes lors de l'inscription et garder vos identifiants secrets. Un compte gratuit par personne est autorisé. Vous ne pouvez saisir que des permis de circulation que vous êtes autorisé à traiter.",
          "Devi fornire dati veritieri al momento della registrazione e mantenere segrete le tue credenziali. È consentito un account gratuito per persona. Puoi registrare solo licenze di circolazione che sei autorizzato a trattare.",
        ),
      ],
    },
    {
      heading: L("4. Pläne, Preise und Zahlung", "4. Plans, prix et paiement", "4. Piani, prezzi e pagamento"),
      paragraphs: [
        L(
          "Der Gratis-Plan ist kostenlos. Die Preise der kostenpflichtigen Pläne sind auf der Preisseite in CHF angegeben; es sind Endpreise. [falls MWST-pflichtig: «inklusive MWST» ergänzen] Abos werden im Voraus monatlich oder jährlich belastet und verlängern sich automatisch um die gewählte Periode, bis sie gekündigt werden.",
          "Le plan gratuit est sans frais. Les prix des plans payants figurent sur la page des prix en CHF ; il s'agit de prix finaux [si assujetti à la TVA : ajouter « TVA incluse »]. Les abonnements sont débités à l'avance mensuellement ou annuellement et se renouvellent automatiquement pour la période choisie jusqu'à leur résiliation.",
          "Il piano gratuito non ha costi. I prezzi dei piani a pagamento sono indicati nella pagina dei prezzi in CHF; si tratta di prezzi finali [se assoggettati all'IVA: aggiungere «IVA inclusa»]. Gli abbonamenti vengono addebitati in anticipo mensilmente o annualmente e si rinnovano automaticamente per il periodo scelto fino alla disdetta.",
        ),
        L(
          "Preisänderungen kündigen wir mindestens 30 Tage im Voraus an; sie gelten ab der nächsten Verlängerung.",
          "Nous annonçons les modifications de prix au moins 30 jours à l'avance ; elles s'appliquent dès le prochain renouvellement.",
          "Annunciamo le modifiche di prezzo almeno 30 giorni prima; si applicano dal rinnovo successivo.",
        ),
      ],
    },
    {
      heading: L("5. Kündigung", "5. Résiliation", "5. Disdetta"),
      paragraphs: [
        L(
          "Du kannst ein Abo jederzeit auf Ende der laufenden Periode kündigen. Bereits bezahlte Beträge werden nicht anteilig zurückerstattet, ausser das Gesetz verlangt es. Danach gilt der Gratis-Plan; bestehende Daten bleiben erhalten. Du kannst dein Konto jederzeit löschen.",
          "Vous pouvez résilier un abonnement à tout moment pour la fin de la période en cours. Les montants déjà payés ne sont pas remboursés au prorata, sauf si la loi l'exige. Le plan gratuit s'applique ensuite ; les données existantes sont conservées. Vous pouvez supprimer votre compte à tout moment.",
          "Puoi disdire un abbonamento in qualsiasi momento per la fine del periodo in corso. Gli importi già pagati non vengono rimborsati pro rata, salvo che la legge lo richieda. In seguito si applica il piano gratuito; i dati esistenti restano conservati. Puoi eliminare il tuo account in qualsiasi momento.",
        ),
      ],
    },
    {
      heading: L("6. Verfügbarkeit", "6. Disponibilité", "6. Disponibilità"),
      paragraphs: [
        L(
          "Wir bemühen uns um eine hohe Verfügbarkeit, können aber keinen unterbrechungsfreien Betrieb garantieren. Wartungsarbeiten führen wir wenn möglich zu Randzeiten durch.",
          "Nous nous efforçons d'assurer une haute disponibilité, mais ne pouvons garantir un fonctionnement ininterrompu. Les travaux de maintenance sont effectués si possible en dehors des heures de pointe.",
          "Ci impegniamo a garantire un'elevata disponibilità, ma non possiamo garantire un funzionamento ininterrotto. Le manutenzioni vengono eseguite se possibile in orari marginali.",
        ),
      ],
    },
    {
      heading: L("7. Haftung", "7. Responsabilité", "7. Responsabilità"),
      paragraphs: [
        L(
          "Wir haften für Schäden nur bei Vorsatz oder grober Fahrlässigkeit. Insbesondere haften wir nicht für verpasste Termine, Bussen oder Folgen falsch erkannter oder falsch erfasster Daten. Zwingende gesetzliche Haftungsbestimmungen bleiben vorbehalten.",
          "Nous ne répondons des dommages qu'en cas d'intention ou de négligence grave. Nous ne répondons notamment pas des échéances manquées, des amendes ou des conséquences de données mal reconnues ou mal saisies. Les dispositions légales impératives en matière de responsabilité demeurent réservées.",
          "Rispondiamo dei danni solo in caso di dolo o colpa grave. In particolare non rispondiamo di scadenze mancate, multe o conseguenze di dati riconosciuti o inseriti in modo errato. Sono fatte salve le disposizioni legali imperative in materia di responsabilità.",
        ),
      ],
    },
    {
      heading: L("8. Deine Inhalte", "8. Vos contenus", "8. I tuoi contenuti"),
      paragraphs: [
        L(
          "Deine Daten und Dokumente gehören dir. Du räumst uns nur die Rechte ein, die nötig sind, um die App zu betreiben. Du darfst keine rechtswidrigen Inhalte hochladen.",
          "Vos données et documents vous appartiennent. Vous ne nous accordez que les droits nécessaires à l'exploitation de l'app. Vous ne pouvez pas télécharger de contenus illicites.",
          "I tuoi dati e documenti ti appartengono. Ci concedi solo i diritti necessari per gestire l'app. Non puoi caricare contenuti illeciti.",
        ),
        L(
          "Mit dem Dossier und dem Teilen-Link machst du die von dir gewählten Angaben Dritten zugänglich. Für die Richtigkeit dieser Angaben und für den Verkauf selbst bist du verantwortlich; wir sind nicht Partei eines Kaufvertrags. Teile keine Daten anderer Personen ohne deren Einverständnis.",
          "Avec le dossier et le lien de partage, vous rendez accessibles à des tiers les indications que vous avez choisies. Vous êtes responsable de leur exactitude et de la vente elle-même ; nous ne sommes pas partie à un contrat de vente. Ne partagez pas de données d'autres personnes sans leur accord.",
          "Con il dossier e il link di condivisione rendi accessibili a terzi i dati che hai scelto. Sei responsabile della loro correttezza e della vendita stessa; non siamo parte di un contratto di compravendita. Non condividere dati di altre persone senza il loro consenso.",
        ),
      ],
    },
    {
      heading: L("9. Partnerangebote", "9. Offres de partenaires", "9. Offerte dei partner"),
      paragraphs: [
        L(
          "Die App kann gekennzeichnete Hinweise auf Angebote von Partnern zeigen, z. B. einen Prämienvergleich für die Autoversicherung. Wir vermitteln und vergleichen keine Versicherungen; Vergleich, Offerte und Vertrag kommen ausschliesslich zwischen dir und dem Partner bzw. dem Versicherer zustande. Für Inhalte und Angebote auf der Website des Partners ist dieser verantwortlich. Bei einem Abschluss über einen solchen Hinweis erhalten wir eine Provision. Du kannst die Hinweise in den Einstellungen abschalten.",
          "L'app peut afficher des mentions signalées comme telles vers des offres de partenaires, p. ex. une comparaison de primes d'assurance auto. Nous n'agissons pas comme intermédiaire et ne comparons pas d'assurances ; la comparaison, l'offre et le contrat sont conclus exclusivement entre vous et le partenaire ou l'assureur. Le partenaire est responsable des contenus et offres de son site. Lors d'une conclusion via une telle mention, nous recevons une commission. Vous pouvez désactiver ces mentions dans les paramètres.",
          "L'app può mostrare indicazioni contrassegnate come tali verso offerte di partner, ad es. un confronto dei premi per l'assicurazione auto. Non fungiamo da intermediari e non confrontiamo assicurazioni; confronto, offerta e contratto si concludono esclusivamente tra te e il partner o l'assicuratore. Il partner è responsabile dei contenuti e delle offerte sul suo sito. In caso di stipulazione tramite una tale indicazione riceviamo una provvigione. Puoi disattivare queste indicazioni nelle impostazioni.",
        ),
      ],
    },
    {
      heading: L("10. Änderungen der AGB", "10. Modification des CG", "10. Modifica delle CG"),
      paragraphs: [
        L(
          "Wir können diese AGB ändern. Wesentliche Änderungen teilen wir mindestens 30 Tage im Voraus per E-Mail mit. Bist du nicht einverstanden, kannst du vor Inkrafttreten kündigen.",
          "Nous pouvons modifier ces CG. Nous communiquons les modifications importantes au moins 30 jours à l'avance par e-mail. Si vous n'êtes pas d'accord, vous pouvez résilier avant leur entrée en vigueur.",
          "Possiamo modificare queste CG. Comunichiamo le modifiche sostanziali almeno 30 giorni prima via e-mail. Se non sei d'accordo, puoi disdire prima della loro entrata in vigore.",
        ),
      ],
    },
    {
      heading: L("11. Recht und Gerichtsstand", "11. Droit applicable et for", "11. Diritto applicabile e foro"),
      paragraphs: [
        L(
          "Es gilt Schweizer Recht. Gerichtsstand ist Menziken (Kanton Aargau), am Sitz der Betreiberin; vorbehalten bleiben zwingende Gerichtsstände für Konsumentinnen und Konsumenten.",
          "Le droit suisse est applicable. Le for est à Menziken (canton d'Argovie), au siège de l'exploitant, sous réserve des fors impératifs pour les consommateurs.",
          "Si applica il diritto svizzero. Il foro è Menziken (Cantone di Argovia), presso la sede del gestore, fatti salvi i fori imperativi per i consumatori.",
        ),
      ],
    },
  ],
};
