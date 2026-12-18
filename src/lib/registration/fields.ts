/**
 * Felder des Schweizer Fahrzeugausweises.
 * Nummerierung gemäss ASTRA-Wegleitung zu den Prüfungsberichten 13.20 A/B,
 * die der Fahrzeugausweis übernimmt. Bezeichnungen sind eigene, beschreibende
 * Übersetzungen (nicht der amtliche Wortlaut).
 */

export type Localized = { de: string; fr: string; it: string; en: string };

export type FieldKind = "text" | "int" | "decimal" | "date" | "plate" | "seats" | "cantonDate";

export type RegistrationFieldDef = {
  nr: string;
  side: "holder" | "vehicle";
  /** Vehicle columns filled from this field (vehicle side only). */
  keys: string[];
  kind: FieldKind;
  unit?: string;
  example?: string;
  /** Shown in the scan review and in the vehicle profile. */
  core: boolean;
  label: Localized;
  short: Localized;
  explanation: Localized;
};

export const REGISTRATION_FIELDS: RegistrationFieldDef[] = [
  {
    nr: "01-06",
    side: "holder",
    keys: [],
    kind: "text",
    core: false,
    label: { de: "Halter (Name und Adresse)", fr: "Détenteur (nom et adresse)", it: "Detentore (nome e indirizzo)", en: "Owner (name and address)" },
    short: {
      de: "Name bzw. Firma und Wohnadresse der Halterin oder des Halters.",
      fr: "Nom ou raison sociale et adresse du détenteur ou de la détentrice.",
      it: "Nome o ragione sociale e indirizzo del detentore o della detentrice.",
      en: "Name or company and home address of the owner.",
    },
    explanation: {
      de: "In den Feldern 01 bis 06 stehen Name, Vorname oder Firmenbezeichnung sowie Strasse, Postleitzahl und Wohnort. Ist der Standort des Fahrzeugs nicht der Wohnort, werden beide vermerkt. Diese Angaben sind Personendaten. Unsere App speichert sie standardmässig nicht – für die Fahrzeugverwaltung brauchst du nur die rechte Seite des Ausweises.",
      fr: "Les champs 01 à 06 contiennent le nom, le prénom ou la raison sociale ainsi que la rue, le code postal et le domicile. Si le lieu de stationnement diffère du domicile, les deux sont indiqués. Ce sont des données personnelles. Par défaut, notre application ne les enregistre pas – pour gérer votre véhicule, seule la partie droite du permis est nécessaire.",
      it: "I campi da 01 a 06 riportano nome, cognome o ragione sociale, via, NPA e domicilio. Se il luogo di stazionamento è diverso dal domicilio, vengono indicati entrambi. Sono dati personali. Per impostazione predefinita la nostra app non li salva: per gestire il veicolo basta la parte destra della licenza.",
      en: "Fields 01 to 06 contain the surname, first name or company name, plus street, postcode and town. If the vehicle is kept somewhere other than the home address, both are noted. These are personal details. By default, our app does not store them – to manage your vehicle, you only need the right-hand side of the document.",
    },
  },
  {
    nr: "07",
    side: "holder",
    keys: [],
    kind: "date",
    core: false,
    label: { de: "Geburtsdatum", fr: "Date de naissance", it: "Data di nascita", en: "Date of birth" },
    short: {
      de: "Geburtsdatum der Halterin oder des Halters.",
      fr: "Date de naissance du détenteur ou de la détentrice.",
      it: "Data di nascita del detentore o della detentrice.",
      en: "Date of birth of the owner.",
    },
    explanation: {
      de: "Das Geburtsdatum (Tag, Monat, Jahr) der Halterin oder des Halters. Bei Firmen bleibt das Feld leer. Auch dieses Feld speichern wir nur, wenn du das ausdrücklich einschaltest.",
      fr: "La date de naissance (jour, mois, année) du détenteur. Pour les entreprises, le champ reste vide. Nous n'enregistrons ce champ que si vous l'activez explicitement.",
      it: "La data di nascita (giorno, mese, anno) del detentore. Per le aziende il campo resta vuoto. Salviamo questo campo solo se lo attivi espressamente.",
      en: "The owner's date of birth (day, month, year). For companies, the field stays empty. We only store this field if you explicitly turn it on.",
    },
  },
  {
    nr: "08",
    side: "holder",
    keys: [],
    kind: "text",
    core: false,
    label: { de: "Heimatstaat", fr: "État d'origine", it: "Stato d'origine", en: "Country of citizenship" },
    short: {
      de: "Staatsangehörigkeit der Halterin oder des Halters.",
      fr: "Nationalité du détenteur ou de la détentrice.",
      it: "Nazionalità del detentore o della detentrice.",
      en: "Nationality of the owner.",
    },
    explanation: {
      de: "Hier steht der Staat der Halterin oder des Halters gemäss der Länderliste der Behörden.",
      fr: "Indique l'État du détenteur selon la liste des pays utilisée par les autorités.",
      it: "Indica lo Stato del detentore secondo l'elenco dei paesi usato dalle autorità.",
      en: "Shows the owner's country of citizenship according to the authorities' list of countries.",
    },
  },
  {
    nr: "09",
    side: "holder",
    keys: [],
    kind: "text",
    core: false,
    label: { de: "Versicherung", fr: "Assurance", it: "Assicurazione", en: "Insurance" },
    short: {
      de: "Haftpflichtversicherung des Fahrzeugs (Kurzform).",
      fr: "Assurance responsabilité civile du véhicule (forme abrégée).",
      it: "Assicurazione di responsabilità civile del veicolo (forma abbreviata).",
      en: "Third-party liability insurance of the vehicle (short form).",
    },
    explanation: {
      de: "Kurzbezeichnung der Motorfahrzeug-Haftpflichtversicherung, die für das Kontrollschild gilt. Ohne gültige Haftpflichtversicherung darf ein Fahrzeug in der Schweiz nicht verkehren. In der App kannst du die Versicherung und das Ablaufdatum der Police separat erfassen, um rechtzeitig an die Kündigungsfrist erinnert zu werden.",
      fr: "Désignation abrégée de l'assurance responsabilité civile valable pour les plaques. Sans assurance RC valable, un véhicule ne peut pas circuler en Suisse. Dans l'application, vous pouvez saisir l'assureur et l'échéance de la police pour recevoir un rappel à temps du délai de résiliation.",
      it: "Denominazione abbreviata dell'assicurazione di responsabilità civile valida per le targhe. Senza un'assicurazione RC valida un veicolo non può circolare in Svizzera. Nell'app puoi registrare l'assicuratore e la scadenza della polizza per ricevere un promemoria in tempo per il termine di disdetta.",
      en: "Short name of the motor third-party liability insurer that covers the number plate. Without valid liability insurance, a vehicle may not be driven in Switzerland. In the app you can record the insurer and the policy expiry date separately, so you are reminded of the notice period in good time.",
    },
  },
  {
    nr: "13",
    side: "holder",
    keys: [],
    kind: "text",
    core: false,
    label: { de: "Kantonale Vermerke", fr: "Mentions cantonales", it: "Annotazioni cantonali", en: "Cantonal entries" },
    short: {
      de: "Vermerke des Strassenverkehrsamts, je nach Kanton.",
      fr: "Mentions de l'office de la circulation, selon le canton.",
      it: "Annotazioni dell'ufficio della circolazione, secondo il cantone.",
      en: "Entries by the road traffic office, depending on the canton.",
    },
    explanation: {
      de: "Der Inhalt dieses Feldes wird vom jeweiligen Kanton bestimmt, zum Beispiel Hinweise zu Wechselschildern. Feld 13 ist im Ausweis durch einen Strich von Feld 14 getrennt.",
      fr: "Le contenu de ce champ est défini par chaque canton, par exemple des indications sur les plaques interchangeables. Le champ 13 est séparé du champ 14 par un trait.",
      it: "Il contenuto di questo campo è definito da ogni cantone, ad esempio indicazioni sulle targhe trasferibili. Il campo 13 è separato dal campo 14 da una linea.",
      en: "Each canton decides what goes into this field, for example notes on interchangeable plates. On the document, field 13 is separated from field 14 by a line.",
    },
  },
  {
    nr: "14",
    side: "holder",
    keys: [],
    kind: "text",
    core: false,
    label: { de: "Verfügungen der Behörde", fr: "Décisions de l'autorité", it: "Disposizioni dell'autorità", en: "Official conditions" },
    short: {
      de: "Auflagen und Codes, z. B. zu Anhängelast oder Bereifung.",
      fr: "Conditions et codes, p. ex. charge remorquable ou pneus.",
      it: "Condizioni e codici, p. es. carico rimorchiabile o pneumatici.",
      en: "Conditions and codes, e.g. on towing capacity or tyres.",
    },
    explanation: {
      de: "Hier stehen Auflagen der Behörde, oft als Codes mit kurzem Text – zum Beispiel zulässige Reifen, Anhängelasten oder Ausnahmen. Die Auflagen gelten verbindlich. Häufig bei Leasingfahrzeugen: Code 178 «Halterwechsel verboten» – das Auto kann dann erst auf jemand anderen eingelöst werden, wenn der Eintrag gelöscht ist. Bei Unklarheiten gibt das Strassenverkehrsamt Auskunft.",
      fr: "Ce champ contient les conditions imposées par l'autorité, souvent sous forme de codes avec un court texte – par exemple les pneus admis, les charges remorquables ou des dérogations. Elles sont contraignantes. Fréquent pour les véhicules en leasing : le code 178 « Changement de détenteur interdit » – le véhicule ne peut alors être immatriculé au nom d'une autre personne qu'une fois l'inscription radiée. En cas de doute, l'office de la circulation renseigne.",
      it: "Qui figurano le condizioni dell'autorità, spesso come codici con un breve testo – per esempio pneumatici ammessi, carichi rimorchiabili o deroghe. Sono vincolanti. Frequente per i veicoli in leasing: il codice 178 «Cambiamento del detentore vietato» – il veicolo può essere immatricolato a nome di un'altra persona solo dopo la cancellazione dell'iscrizione. In caso di dubbio l'ufficio della circolazione fornisce informazioni.",
      en: "This field lists conditions set by the authority, often as codes with a short text – for example permitted tyres, towing capacities or exemptions. The conditions are binding. Common on leased cars: code 178 “change of holder prohibited” – the car can only be registered to someone else once the entry has been removed. If anything is unclear, the road traffic office can help.",
    },
  },
  {
    nr: "15",
    side: "vehicle",
    keys: ["plateCanton", "plateNumber"],
    kind: "plate",
    example: "ZH 123456",
    core: true,
    label: { de: "Kontrollschild", fr: "Plaques de contrôle", it: "Targhe di controllo", en: "Number plate" },
    short: {
      de: "Kantonskürzel und Nummer des Kontrollschilds.",
      fr: "Sigle du canton et numéro des plaques.",
      it: "Sigla del cantone e numero di targa.",
      en: "Canton code and number of the plate.",
    },
    explanation: {
      de: "Das Kontrollschild besteht aus dem Kantonskürzel (z. B. ZH, BE, VD) und einer Nummer mit bis zu sechs Ziffern. Die Nummer gehört zur Halterin oder zum Halter, nicht zum Fahrzeug: Bei einem Fahrzeugwechsel kann sie mitgenommen werden. Seit der E-Vignette ist die Autobahnvignette an das Kontrollschild gebunden.",
      fr: "Les plaques se composent du sigle du canton (p. ex. ZH, BE, VD) et d'un numéro jusqu'à six chiffres. Le numéro appartient au détenteur, pas au véhicule : il peut être repris lors d'un changement de véhicule. Depuis l'e-vignette, la vignette autoroutière est liée aux plaques.",
      it: "Le targhe sono composte dalla sigla del cantone (p. es. ZH, BE, TI) e da un numero fino a sei cifre. Il numero appartiene al detentore, non al veicolo: può essere ripreso in caso di cambio di veicolo. Con la e-vignetta, il contrassegno autostradale è legato alla targa.",
      en: "The number plate consists of the canton code (e.g. ZH, BE, VD) and a number with up to six digits. The number belongs to the owner, not the vehicle: you can take it with you when you change vehicles. Since the e-vignette, the motorway vignette is linked to the number plate.",
    },
  },
  {
    nr: "17",
    side: "vehicle",
    keys: ["specialUse"],
    kind: "text",
    core: false,
    label: { de: "Besondere Verwendung", fr: "Utilisation particulière", it: "Utilizzo particolare", en: "Special use" },
    short: {
      de: "Sonderverwendung, z. B. Veteranenfahrzeug.",
      fr: "Utilisation spéciale, p. ex. véhicule vétéran.",
      it: "Uso speciale, p. es. veicolo veterano.",
      en: "Special use, e.g. veteran vehicle.",
    },
    explanation: {
      de: "Ein Eintrag hier kennzeichnet besondere Fahrzeuge, etwa Veteranenfahrzeuge, Behindertenfahrzeuge oder Ambulanzen. Bei den meisten Privatfahrzeugen ist das Feld leer.",
      fr: "Une mention ici désigne des véhicules particuliers, par exemple vétérans, véhicules pour personnes handicapées ou ambulances. Pour la plupart des véhicules privés, le champ est vide.",
      it: "Una voce qui contraddistingue veicoli particolari, come veicoli veterani, veicoli per disabili o ambulanze. Per la maggior parte dei veicoli privati il campo è vuoto.",
      en: "An entry here marks special vehicles, such as veteran vehicles, vehicles for people with disabilities or ambulances. For most private vehicles the field is empty.",
    },
  },
  {
    nr: "18",
    side: "vehicle",
    keys: ["stammnummer"],
    kind: "text",
    example: "123.456.789",
    core: true,
    label: { de: "Stammnummer", fr: "Numéro matricule", it: "Numero di matricola", en: "Vehicle ID number (Stammnummer)" },
    short: {
      de: "Eindeutige Schweizer Fahrzeugnummer, meist im Format 123.456.789.",
      fr: "Numéro suisse unique du véhicule, en général au format 123.456.789.",
      it: "Numero svizzero univoco del veicolo, di solito nel formato 123.456.789.",
      en: "Unique Swiss vehicle number, usually in the format 123.456.789.",
    },
    explanation: {
      de: "Die Stammnummer identifiziert das Fahrzeug in der Schweiz eindeutig und bleibt ein Fahrzeugleben lang gleich, auch bei einem Halterwechsel. Sie ist meist neunstellig (123.456.789); sehr alte Fahrzeuge haben acht Stellen. Versicherungen, Garagen und Behörden fragen oft nach ihr – zum Beispiel beim Abschluss einer Versicherung oder beim Verkauf.",
      fr: "Le numéro matricule identifie de manière unique le véhicule en Suisse et reste le même pendant toute sa vie, même en cas de changement de détenteur. Il compte généralement neuf chiffres (123.456.789) ; les véhicules très anciens en ont huit. Assurances, garages et autorités le demandent souvent, par exemple pour conclure une assurance ou lors d'une vente.",
      it: "Il numero di matricola identifica in modo univoco il veicolo in Svizzera e resta invariato per tutta la sua vita, anche in caso di cambio di detentore. Di solito ha nove cifre (123.456.789); i veicoli molto vecchi ne hanno otto. Assicurazioni, garage e autorità lo chiedono spesso, per esempio per stipulare un'assicurazione o in caso di vendita.",
      en: "The vehicle ID number («Stammnummer») uniquely identifies the vehicle in Switzerland and stays the same for its whole life, even when the owner changes. It usually has nine digits (123.456.789); very old vehicles have eight. Insurers, garages and authorities often ask for it – for example when you take out insurance or sell the vehicle.",
    },
  },
  {
    nr: "19",
    side: "vehicle",
    keys: ["vehicleCategory"],
    kind: "text",
    example: "Personenwagen",
    core: true,
    label: { de: "Art des Fahrzeugs", fr: "Genre de véhicule", it: "Genere di veicolo", en: "Vehicle type" },
    short: {
      de: "Fahrzeugart, z. B. Personenwagen, Motorrad, Anhänger.",
      fr: "Genre de véhicule, p. ex. voiture de tourisme, motocycle, remorque.",
      it: "Genere di veicolo, p. es. automobile, motoveicolo, rimorchio.",
      en: "Type of vehicle, e.g. car, motorcycle, trailer.",
    },
    explanation: {
      de: "Die Fahrzeugart entspricht der Typengenehmigung. Sie bestimmt unter anderem, welcher Führerausweis nötig ist und in welchem Rhythmus das Fahrzeug zur periodischen Prüfung (MFK) muss. Wohnmobile sind als leichter oder schwerer Motorwagen eingetragen.",
      fr: "Le genre de véhicule correspond à la réception par type. Il détermine notamment le permis de conduire nécessaire et le rythme du contrôle technique périodique (expertise). Les camping-cars sont inscrits comme voitures automobiles légères ou lourdes.",
      it: "Il genere di veicolo corrisponde all'approvazione del tipo. Determina tra l'altro la licenza di condurre necessaria e la frequenza del collaudo periodico. I camper sono iscritti come autoveicoli leggeri o pesanti.",
      en: "The vehicle type follows the type approval. Among other things, it determines which driving licence you need and how often the vehicle has to go for its periodic inspection (MFK). Motorhomes are registered as light or heavy motor vehicles.",
    },
  },
  {
    nr: "21",
    side: "vehicle",
    keys: ["makeModel"],
    kind: "text",
    example: "VW Golf",
    core: true,
    label: { de: "Marke und Typ", fr: "Marque et type", it: "Marca e tipo", en: "Make and type" },
    short: {
      de: "Hersteller und Modellbezeichnung.",
      fr: "Constructeur et désignation du modèle.",
      it: "Costruttore e designazione del modello.",
      en: "Manufacturer and model name.",
    },
    explanation: {
      de: "Marke und Typ stammen aus der Typengenehmigung. Die Bezeichnung kann von der Verkaufsbezeichnung des Herstellers abweichen und enthält manchmal Motor- oder Ausstattungscodes.",
      fr: "La marque et le type proviennent de la réception par type. La désignation peut différer du nom commercial et contient parfois des codes de moteur ou d'équipement.",
      it: "Marca e tipo derivano dall'approvazione del tipo. La designazione può differire dal nome commerciale e contiene talvolta codici del motore o dell'equipaggiamento.",
      en: "Make and type come from the type approval. The name can differ from the manufacturer's sales name and sometimes contains engine or equipment codes.",
    },
  },
  {
    nr: "23",
    side: "vehicle",
    keys: ["vin"],
    kind: "text",
    example: "WVWZZZ1KZAW000000",
    core: true,
    label: { de: "Fahrgestellnummer (VIN)", fr: "Numéro de châssis (VIN)", it: "Numero di telaio (VIN)", en: "Chassis number (VIN)" },
    short: {
      de: "Weltweit eindeutige Fahrzeug-Identifikationsnummer, meist 17 Zeichen.",
      fr: "Numéro d'identification unique au monde, généralement 17 caractères.",
      it: "Numero di identificazione univoco al mondo, di solito 17 caratteri.",
      en: "Vehicle identification number, unique worldwide, usually 17 characters.",
    },
    explanation: {
      de: "Die Fahrgestellnummer ist am Fahrzeug eingeschlagen oder eingeprägt und weltweit eindeutig. Moderne Fahrzeuge haben eine 17-stellige VIN ohne die Buchstaben I, O und Q. Mit ihr lassen sich Ersatzteile genau bestimmen und Fahrzeugdaten prüfen.",
      fr: "Le numéro de châssis est frappé ou estampé sur le véhicule et unique au monde. Les véhicules modernes ont un VIN de 17 caractères sans les lettres I, O et Q. Il permet de déterminer précisément les pièces de rechange et de vérifier les données du véhicule.",
      it: "Il numero di telaio è punzonato o impresso sul veicolo ed è univoco al mondo. I veicoli moderni hanno un VIN di 17 caratteri senza le lettere I, O e Q. Permette di identificare con precisione i ricambi e di verificare i dati del veicolo.",
      en: "The chassis number is stamped or embossed on the vehicle and is unique worldwide. Modern vehicles have a 17-character VIN without the letters I, O and Q. It lets you identify spare parts exactly and check vehicle data.",
    },
  },
  {
    nr: "24",
    side: "vehicle",
    keys: ["typeApproval"],
    kind: "text",
    example: "3AA2 32",
    core: true,
    label: { de: "Typengenehmigung", fr: "Réception par type", it: "Approvazione del tipo", en: "Type approval" },
    short: {
      de: "Nummer der Schweizer Typengenehmigung oder «IVI».",
      fr: "Numéro de réception par type suisse ou « IVI ».",
      it: "Numero di approvazione svizzera del tipo o « IVI ».",
      en: "Number of the Swiss type approval or «IVI».",
    },
    explanation: {
      de: "Die Typengenehmigungsnummer (umgangssprachlich «Typenschein-Nummer») verweist auf die technischen Daten des Fahrzeugtyps beim Bundesamt für Strassen (ASTRA). Bei Fahrzeugen, die über ein europäisches Übereinstimmungszertifikat (CoC) zugelassen wurden, steht «IVI» oder «IVIX». Ein angehängtes «M» bedeutet, dass das Fahrzeug vor der ersten Zulassung geändert wurde.",
      fr: "Le numéro de réception par type renvoie aux données techniques du type de véhicule auprès de l'Office fédéral des routes (OFROU). Pour les véhicules immatriculés sur la base d'un certificat de conformité européen (CoC), on trouve « IVI » ou « IVIX ». Un « M » ajouté signifie que le véhicule a été modifié avant la première immatriculation.",
      it: "Il numero di approvazione del tipo rimanda ai dati tecnici del tipo di veicolo presso l'Ufficio federale delle strade (USTRA). Per i veicoli immatricolati sulla base di un certificato di conformità europeo (CoC) figura « IVI » o « IVIX ». Una « M » aggiunta significa che il veicolo è stato modificato prima della prima immatricolazione.",
      en: "The type approval number refers to the technical data of the vehicle type held by the Federal Roads Office (FEDRO/ASTRA). For vehicles registered with a European certificate of conformity (CoC), it shows «IVI» or «IVIX». An «M» at the end means the vehicle was modified before its first registration.",
    },
  },
  {
    nr: "25",
    side: "vehicle",
    keys: ["bodyType"],
    kind: "text",
    example: "Limousine",
    core: false,
    label: { de: "Karosserie", fr: "Carrosserie", it: "Carrozzeria", en: "Body" },
    short: {
      de: "Karosserieform, z. B. Limousine oder Kombi.",
      fr: "Forme de carrosserie, p. ex. berline ou break.",
      it: "Forma della carrozzeria, p. es. berlina o station wagon.",
      en: "Body style, e.g. saloon or estate.",
    },
    explanation: {
      de: "Die Karosserieform gemäss Typengenehmigung, etwa Limousine, Kombi, Cabriolet oder Kastenwagen.",
      fr: "La forme de carrosserie selon la réception par type, p. ex. berline, break, cabriolet ou fourgon.",
      it: "La forma della carrozzeria secondo l'approvazione del tipo, p. es. berlina, station wagon, cabriolet o furgone.",
      en: "The body style according to the type approval, such as saloon, estate, convertible or panel van.",
    },
  },
  {
    nr: "26",
    side: "vehicle",
    keys: ["color"],
    kind: "text",
    example: "grau",
    core: false,
    label: { de: "Farbe", fr: "Couleur", it: "Colore", en: "Colour" },
    short: {
      de: "Grundfarbe des Fahrzeugs.",
      fr: "Couleur principale du véhicule.",
      it: "Colore principale del veicolo.",
      en: "Main colour of the vehicle.",
    },
    explanation: {
      de: "Die Grundfarbe des Fahrzeugs nach einer festen Farbliste der Behörden. Nach einer Umlackierung in eine andere Grundfarbe muss der Ausweis angepasst werden.",
      fr: "La couleur principale selon une liste fixe des autorités. Après une peinture dans une autre couleur principale, le permis doit être adapté.",
      it: "Il colore principale secondo un elenco fisso delle autorità. Dopo una riverniciatura in un altro colore principale la licenza deve essere aggiornata.",
      en: "The main colour of the vehicle from a fixed list used by the authorities. If the vehicle is repainted in a different main colour, the document must be updated.",
    },
  },
  {
    nr: "27",
    side: "vehicle",
    keys: ["seatsTotal", "seatsFront"],
    kind: "seats",
    example: "5 / 2",
    core: false,
    label: { de: "Plätze", fr: "Places", it: "Posti", en: "Seats" },
    short: {
      de: "Sitzplätze total und davon vorne.",
      fr: "Places assises au total et à l'avant.",
      it: "Posti a sedere in totale e davanti.",
      en: "Total seats and how many of them in front.",
    },
    explanation: {
      de: "Die zulässige Anzahl Sitzplätze inklusive Fahrerin oder Fahrer, dazu die Zahl der Plätze vorne. Bei Fahrzeugen mit europäischem Übereinstimmungszertifikat kann das Feld leer sein.",
      fr: "Le nombre de places autorisées, conducteur compris, ainsi que les places à l'avant. Pour les véhicules avec certificat de conformité européen, le champ peut être vide.",
      it: "Il numero di posti ammessi, conducente compreso, e quelli anteriori. Per i veicoli con certificato di conformità europeo il campo può essere vuoto.",
      en: "The permitted number of seats including the driver, plus the number of seats in front. For vehicles with a European certificate of conformity, the field may be empty.",
    },
  },
  {
    nr: "30",
    side: "vehicle",
    keys: ["curbWeightKg"],
    kind: "int",
    unit: "kg",
    example: "1350",
    core: true,
    label: { de: "Leergewicht", fr: "Poids à vide", it: "Peso a vuoto", en: "Kerb weight" },
    short: {
      de: "Gewicht des fahrbereiten Fahrzeugs ohne Ladung.",
      fr: "Poids du véhicule prêt à rouler, sans chargement.",
      it: "Peso del veicolo pronto a circolare, senza carico.",
      en: "Weight of the vehicle ready to drive, without load.",
    },
    explanation: {
      de: "Das Leergewicht gemäss Typengenehmigung oder Wägung. Es ist Grundlage für die Nutzlast und in einigen Kantonen für die Motorfahrzeugsteuer.",
      fr: "Le poids à vide selon la réception par type ou un pesage. Il sert de base à la charge utile et, dans certains cantons, à l'impôt sur les véhicules.",
      it: "Il peso a vuoto secondo l'approvazione del tipo o una pesatura. È la base per il carico utile e, in alcuni cantoni, per l'imposta di circolazione.",
      en: "The kerb weight according to the type approval or a weighing. It is the basis for the payload and, in some cantons, for the motor vehicle tax.",
    },
  },
  {
    nr: "31",
    side: "vehicle",
    keys: ["trailerLoadKg"],
    kind: "int",
    unit: "kg",
    example: "1500",
    core: true,
    label: { de: "Anhängelast", fr: "Charge remorquable", it: "Carico rimorchiabile", en: "Towing capacity" },
    short: {
      de: "Maximal zulässiges Gewicht eines Anhängers.",
      fr: "Poids maximal autorisé d'une remorque.",
      it: "Peso massimo ammesso di un rimorchio.",
      en: "Maximum permitted weight of a trailer.",
    },
    explanation: {
      de: "So schwer darf ein Anhänger höchstens sein, den das Fahrzeug ziehen darf. Ist das Feld entwertet, darf das Fahrzeug keinen Anhänger ziehen. Wichtig vor dem Kauf eines Wohnwagens oder Pferdeanhängers – und beachte auch die Kategorie deines Führerausweises.",
      fr: "Poids maximal d'une remorque que le véhicule est autorisé à tracter. Si le champ est barré, le véhicule ne peut pas tracter de remorque. Important avant l'achat d'une caravane ou d'un van – vérifiez aussi la catégorie de votre permis de conduire.",
      it: "Peso massimo di un rimorchio che il veicolo può trainare. Se il campo è annullato, il veicolo non può trainare rimorchi. Importante prima di acquistare una roulotte o un rimorchio per cavalli – verifica anche la categoria della tua licenza di condurre.",
      en: "The maximum weight of a trailer the vehicle is allowed to tow. If the field is struck out, the vehicle may not tow a trailer. Important before buying a caravan or horse trailer – and check the category of your driving licence too.",
    },
  },
  {
    nr: "32",
    side: "vehicle",
    keys: ["payloadKg"],
    kind: "int",
    unit: "kg",
    example: "500",
    core: false,
    label: { de: "Nutzlast", fr: "Charge utile", it: "Carico utile", en: "Payload" },
    short: {
      de: "Differenz zwischen Gesamtgewicht und Leergewicht.",
      fr: "Différence entre poids total et poids à vide.",
      it: "Differenza tra peso totale e peso a vuoto.",
      en: "Difference between gross weight and kerb weight.",
    },
    explanation: {
      de: "Die Nutzlast ist das Gewicht, das du zuladen darfst: Personen, Gepäck und Dachlast zusammen. Sie ergibt sich aus Gesamtgewicht minus Leergewicht.",
      fr: "La charge utile est le poids que vous pouvez charger : personnes, bagages et charge sur le toit compris. Elle correspond au poids total moins le poids à vide.",
      it: "Il carico utile è il peso che puoi caricare: persone, bagagli e carico sul tetto insieme. Corrisponde al peso totale meno il peso a vuoto.",
      en: "The payload is the weight you are allowed to add: passengers, luggage and roof load together. It is the gross weight minus the kerb weight.",
    },
  },
  {
    nr: "33",
    side: "vehicle",
    keys: ["grossWeightKg"],
    kind: "int",
    unit: "kg",
    example: "1850",
    core: true,
    label: { de: "Gesamtgewicht", fr: "Poids total", it: "Peso totale", en: "Gross weight" },
    short: {
      de: "Höchstes zulässiges Gewicht inklusive Ladung.",
      fr: "Poids maximal autorisé, chargement compris.",
      it: "Peso massimo ammesso, carico compreso.",
      en: "Maximum permitted weight including load.",
    },
    explanation: {
      de: "Das zulässige Gesamtgewicht ist entscheidend für die Führerausweis-Kategorie (z. B. bis 3500 kg mit Kategorie B) und in vielen Kantonen eine Grundlage der Motorfahrzeugsteuer.",
      fr: "Le poids total autorisé est déterminant pour la catégorie de permis (p. ex. jusqu'à 3500 kg avec la catégorie B) et sert dans de nombreux cantons de base à l'impôt sur les véhicules.",
      it: "Il peso totale ammesso è determinante per la categoria della licenza di condurre (p. es. fino a 3500 kg con la categoria B) e in molti cantoni è una base per l'imposta di circolazione.",
      en: "The permitted gross weight determines the driving licence category (e.g. up to 3,500 kg with category B) and is one basis for the motor vehicle tax in many cantons.",
    },
  },
  {
    nr: "35",
    side: "vehicle",
    keys: ["trainWeightKg"],
    kind: "int",
    unit: "kg",
    example: "3350",
    core: false,
    label: { de: "Gewicht des Zuges", fr: "Poids de l'ensemble", it: "Peso del convoglio", en: "Train weight" },
    short: {
      de: "Zulässiges Gesamtgewicht von Zugfahrzeug und Anhänger.",
      fr: "Poids total autorisé du véhicule tracteur et de la remorque.",
      it: "Peso totale ammesso di veicolo trainante e rimorchio.",
      en: "Permitted gross weight of towing vehicle and trailer.",
    },
    explanation: {
      de: "Das höchste zulässige Gewicht von Fahrzeug und Anhänger zusammen. Bei vielen Personenwagen bleibt das Feld leer, weil die Anhängelast (Feld 31) bereits massgebend ist.",
      fr: "Le poids maximal autorisé du véhicule et de la remorque ensemble. Pour de nombreuses voitures, le champ reste vide car la charge remorquable (champ 31) est déjà déterminante.",
      it: "Il peso massimo ammesso di veicolo e rimorchio insieme. Per molte automobili il campo resta vuoto perché il carico rimorchiabile (campo 31) è già determinante.",
      en: "The maximum permitted weight of the vehicle and trailer together. For many cars the field stays empty because the towing capacity (field 31) already applies.",
    },
  },
  {
    nr: "36",
    side: "vehicle",
    keys: ["firstRegistration"],
    kind: "date",
    example: "15.03.2019",
    core: true,
    label: { de: "1. Inverkehrsetzung", fr: "1re mise en circulation", it: "1a messa in circolazione", en: "First registration" },
    short: {
      de: "Datum der ersten Zulassung des Fahrzeugs.",
      fr: "Date de la première immatriculation du véhicule.",
      it: "Data della prima immatricolazione del veicolo.",
      en: "Date the vehicle was first registered.",
    },
    explanation: {
      de: "Das Datum, an dem das Fahrzeug zum ersten Mal zugelassen wurde – bei Importen das ausländische Datum. Daraus berechnet sich der Zeitpunkt der ersten periodischen Prüfung (MFK), und es ist wichtig für den Wiederverkaufswert.",
      fr: "La date de la première immatriculation du véhicule – pour les importations, la date étrangère. Elle sert à calculer la première expertise périodique et compte pour la valeur de revente.",
      it: "La data della prima immatricolazione del veicolo – per le importazioni, la data estera. Serve a calcolare il primo collaudo periodico ed è importante per il valore di rivendita.",
      en: "The date the vehicle was registered for the first time – for imports, the foreign date. It is used to work out when the first periodic inspection (MFK) is due, and it matters for the resale value.",
    },
  },
  {
    nr: "37",
    side: "vehicle",
    keys: ["displacementCcm"],
    kind: "int",
    unit: "cm³",
    example: "1498",
    core: true,
    label: { de: "Hubraum", fr: "Cylindrée", it: "Cilindrata", en: "Engine capacity" },
    short: {
      de: "Hubraum des Motors in Kubikzentimetern.",
      fr: "Cylindrée du moteur en centimètres cubes.",
      it: "Cilindrata del motore in centimetri cubi.",
      en: "Engine capacity in cubic centimetres.",
    },
    explanation: {
      de: "Der Hubraum in cm³ gemäss Typengenehmigung. Elektrofahrzeuge haben keinen Hubraum. In einigen Kantonen ist der Hubraum eine Grundlage der Motorfahrzeugsteuer.",
      fr: "La cylindrée en cm³ selon la réception par type. Les véhicules électriques n'en ont pas. Dans certains cantons, elle sert de base à l'impôt sur les véhicules.",
      it: "La cilindrata in cm³ secondo l'approvazione del tipo. I veicoli elettrici non ne hanno. In alcuni cantoni è una base per l'imposta di circolazione.",
      en: "The engine capacity in cm³ according to the type approval. Electric vehicles have no engine capacity. In some cantons, engine capacity is one basis for the motor vehicle tax.",
    },
  },
  {
    nr: "38",
    side: "vehicle",
    keys: ["issueCanton", "issueDate"],
    kind: "cantonDate",
    example: "ZH 02.05.2023",
    core: false,
    label: { de: "Ausstellung des Ausweises", fr: "Établissement du permis", it: "Rilascio della licenza", en: "Issue of the document" },
    short: {
      de: "Ausstellender Kanton und Ausstellungsdatum.",
      fr: "Canton émetteur et date d'établissement.",
      it: "Cantone di rilascio e data di rilascio.",
      en: "Issuing canton and date of issue.",
    },
    explanation: {
      de: "Welcher Kanton den Ausweis wann ausgestellt hat. Ein neuer Ausweis wird zum Beispiel bei einem Halterwechsel, Umzug in einen anderen Kanton oder einer technischen Änderung ausgestellt.",
      fr: "Quel canton a établi le permis et quand. Un nouveau permis est établi par exemple lors d'un changement de détenteur, d'un déménagement dans un autre canton ou d'une modification technique.",
      it: "Quale cantone ha rilasciato la licenza e quando. Una nuova licenza viene rilasciata per esempio in caso di cambio di detentore, trasloco in un altro cantone o modifica tecnica.",
      en: "Which canton issued the document and when. A new document is issued, for example, when the owner changes, after a move to another canton or after a technical modification.",
    },
  },
  {
    nr: "39",
    side: "vehicle",
    keys: ["lastInspectionDate", "lastInspectionCanton"],
    kind: "cantonDate",
    example: "ZH 10.06.2024",
    core: true,
    label: { de: "Prüfungen (MFK)", fr: "Contrôles (expertise)", it: "Collaudi", en: "Inspections (MFK)" },
    short: {
      de: "Datum und Kanton der letzten Fahrzeugprüfung.",
      fr: "Date et canton du dernier contrôle technique.",
      it: "Data e cantone dell'ultimo collaudo.",
      en: "Date and canton of the last vehicle inspection.",
    },
    explanation: {
      de: "Hier wird die letzte amtliche Prüfung (MFK) eingetragen. Zusammen mit der 1. Inverkehrsetzung lässt sich abschätzen, wann die nächste periodische Prüfung fällig ist. Das verbindliche Datum steht im Aufgebot des Kantons – unsere App erinnert dich rechtzeitig.",
      fr: "Ce champ indique le dernier contrôle officiel (expertise). Avec la 1re mise en circulation, on peut estimer quand le prochain contrôle périodique sera dû. La date contraignante figure dans la convocation du canton – notre application vous le rappelle à temps.",
      it: "Qui è registrato l'ultimo collaudo ufficiale. Insieme alla 1a messa in circolazione si può stimare quando sarà dovuto il prossimo collaudo periodico. La data vincolante figura nella convocazione del cantone – la nostra app te lo ricorda in tempo.",
      en: "The last official inspection (MFK) is entered here. Together with the first registration, it lets you estimate when the next periodic inspection is due. The binding date is in the canton's notice – our app reminds you in good time.",
    },
  },
  {
    nr: "55",
    side: "vehicle",
    keys: ["roofLoadKg"],
    kind: "int",
    unit: "kg",
    example: "75",
    core: false,
    label: { de: "Dachlast", fr: "Charge sur le toit", it: "Carico sul tetto", en: "Roof load" },
    short: {
      de: "Zulässige Last auf dem Dach (Dachbox, Velos).",
      fr: "Charge autorisée sur le toit (coffre, vélos).",
      it: "Carico ammesso sul tetto (box, biciclette).",
      en: "Permitted load on the roof (roof box, bikes).",
    },
    explanation: {
      de: "So viel darf auf dem Dach transportiert werden, inklusive Dachträger und Dachbox. Fehlt ein Eintrag, gelten die Angaben des Herstellers. Bei Fahrzeugen mit europäischem Übereinstimmungszertifikat bleibt das Feld oft leer.",
      fr: "Charge maximale transportable sur le toit, barres et coffre compris. Sans indication, les données du constructeur s'appliquent. Pour les véhicules avec certificat de conformité européen, le champ reste souvent vide.",
      it: "Il carico massimo trasportabile sul tetto, barre e box inclusi. In assenza di indicazione valgono i dati del costruttore. Per i veicoli con certificato di conformità europeo il campo resta spesso vuoto.",
      en: "How much you may carry on the roof, including roof rack and roof box. If there is no entry, the manufacturer's figures apply. For vehicles with a European certificate of conformity, the field is often empty.",
    },
  },
  {
    nr: "72",
    side: "vehicle",
    keys: ["emissionCode"],
    kind: "text",
    example: "EURO 6D",
    core: false,
    label: { de: "Emissionscode", fr: "Code d'émissions", it: "Codice delle emissioni", en: "Emission code" },
    short: {
      de: "Abgasvorschrift, nach der das Fahrzeug zugelassen ist.",
      fr: "Norme antipollution selon laquelle le véhicule est admis.",
      it: "Norma sui gas di scarico secondo cui il veicolo è ammesso.",
      en: "Emission standard the vehicle is approved under.",
    },
    explanation: {
      de: "Der Emissionscode zeigt, nach welcher Abgasvorschrift (z. B. einer Euro-Norm) das Fahrzeug zugelassen wurde. Er ist für Abgaskontrollen relevant und in einigen Kantonen für Steuerrabatte.",
      fr: "Le code d'émissions indique la norme antipollution (p. ex. une norme Euro) selon laquelle le véhicule a été admis. Il compte pour les contrôles antipollution et, dans certains cantons, pour des rabais d'impôt.",
      it: "Il codice delle emissioni indica la norma sui gas di scarico (p. es. una norma Euro) secondo cui il veicolo è stato ammesso. È rilevante per i controlli dei gas di scarico e in alcuni cantoni per sconti d'imposta.",
      en: "The emission code shows which exhaust standard (e.g. a Euro standard) the vehicle was approved under. It matters for emission tests and, in some cantons, for tax discounts.",
    },
  },
  {
    nr: "76",
    side: "vehicle",
    keys: ["powerKw"],
    kind: "decimal",
    unit: "kW",
    example: "110",
    core: true,
    label: { de: "Leistung", fr: "Puissance", it: "Potenza", en: "Power" },
    short: {
      de: "Motorleistung in Kilowatt (kW × 1.36 = PS).",
      fr: "Puissance du moteur en kilowatts (kW × 1,36 = ch).",
      it: "Potenza del motore in kilowatt (kW × 1,36 = CV).",
      en: "Engine power in kilowatts (kW × 1.36 = PS).",
    },
    explanation: {
      de: "Die Motorleistung in kW. Für PS multiplizierst du mit 1.36: 110 kW entsprechen rund 150 PS. Einige Kantone berechnen die Motorfahrzeugsteuer (auch) nach der Leistung.",
      fr: "La puissance du moteur en kW. Pour obtenir des chevaux, multiplie par 1,36 : 110 kW correspondent à environ 150 ch. Certains cantons calculent l'impôt sur les véhicules (aussi) selon la puissance.",
      it: "La potenza del motore in kW. Per ottenere i CV moltiplica per 1,36: 110 kW corrispondono a circa 150 CV. Alcuni cantoni calcolano l'imposta di circolazione (anche) in base alla potenza.",
      en: "The engine power in kW. For metric horsepower (PS), multiply by 1.36: 110 kW is about 150 PS. Some cantons base the motor vehicle tax (partly) on power.",
    },
  },
  {
    nr: "78",
    side: "vehicle",
    keys: ["powerToWeight"],
    kind: "decimal",
    unit: "kW/kg",
    example: "0.165",
    core: false,
    label: { de: "Leistungsgewicht", fr: "Rapport puissance/poids", it: "Rapporto potenza/peso", en: "Power-to-weight ratio" },
    short: {
      de: "Verhältnis Leistung zu Gewicht, nur bei Motorrädern.",
      fr: "Rapport puissance/poids, uniquement pour les motocycles.",
      it: "Rapporto potenza/peso, solo per i motoveicoli.",
      en: "Ratio of power to weight, motorcycles only.",
    },
    explanation: {
      de: "Nur bei Motorrädern eingetragen: das Verhältnis von Leistung zu Gewicht in kW/kg. Es ist wichtig für die Führerausweis-Kategorien A1, A beschränkt und A.",
      fr: "Indiqué uniquement pour les motocycles : le rapport entre la puissance et le poids en kW/kg. Il est déterminant pour les catégories de permis A1, A limitée et A.",
      it: "Indicato solo per i motoveicoli: il rapporto tra potenza e peso in kW/kg. È determinante per le categorie di licenza A1, A limitata e A.",
      en: "Only entered for motorcycles: the ratio of power to weight in kW/kg. It matters for the driving licence categories A1, restricted A and A.",
    },
  },
];

export const VEHICLE_FIELDS = REGISTRATION_FIELDS.filter((f) => f.side === "vehicle");
export const HOLDER_FIELDS = REGISTRATION_FIELDS.filter((f) => f.side === "holder");

export function getField(nr: string) {
  return REGISTRATION_FIELDS.find((f) => f.nr === nr);
}

export function localized(value: Localized, locale: string): string {
  return (value as Record<string, string>)[locale] ?? value.de;
}

/** All registration column keys on the vehicle table. */
export const REGISTRATION_KEYS = VEHICLE_FIELDS.flatMap((f) => f.keys);

export const SWISS_CANTONS = [
  "AG", "AI", "AR", "BE", "BL", "BS", "FR", "GE", "GL", "GR", "JU", "LU", "NE",
  "NW", "OW", "SG", "SH", "SO", "SZ", "TG", "TI", "UR", "VD", "VS", "ZG", "ZH",
] as const;

/** Special plate prefixes (federal administration, army, etc.). */
export const SPECIAL_PLATE_PREFIXES = ["A", "M", "P"] as const;
