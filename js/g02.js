/*! ver-app:202612311400 */
/* 2.11: territorio, recapiti e nomi arrivano dall'archivio (marchio.js); qui solo segnaposto «…» ed elenchi vuoti */
var COMITATI_SV = [];
/* Schemi dei moduli: stessi contenuti dei moduli LibreOffice compilabili */
const ZONE = [];            // zone del territorio (dal marchio)
const ZONE_BREVI = [];      // zone in forma breve per schede progetto e patti
/* Mappa: centro e zoom iniziali sul territorio del Comitato; colori dei segnaposto per tipo */
const MAPPA = { centro: [41.9, 12.5], zoom: 6, colori: { segnalazione: "#c0392b", proposte: "#1f6fb2", rifiuti: "#1e8449", scheda: "#7d3c98", patto: "#0f766e", adesione: "#7f8c8d", albo: "#b9770e", verbale_assemblea: "#555", verbale_direttivo: "#555", verbale_tavolo: "#555", comunicazione: "#1d3f7a" } };
const EMAIL = "«EMAIL»";
const PUNTO = "«PUNTO»";

const chi = (ente) => ({
  title: ente ? "1. Chi propone" : "1. Chi segnala", fields: [
    { id: "nome", t: "text", label: "Nome e cognome", req: true },
    ...(ente ? [{ id: "ente", t: "text", label: "Associazione o ente", hint: "Se proponi a nome di un'organizzazione" }] : []),
    { id: "email", t: "email", label: "E-mail", req: true },
    { id: "telefono", t: "tel", label: "Telefono", hint: "Facoltativo: utile per essere ricontattati" },
  ]
});
const privacy = (scopo, extra = []) => ({
  title: "Informativa sui dati personali e consenso", fields: [
    { t: "info", label: "Informativa", text: `I dati sono raccolti dal Comitato per ${scopo} e, se necessario, per trasmetterli al «COMUNE_DI» o all'ente competente. Sono trattati solo dagli incaricati del Comitato, non sono diffusi né usati per altri scopi (art. 18 del Regolamento comunale dei Comitati Territoriali; Regolamento UE 2016/679). Si possono chiedere in ogni momento accesso, rettifica o cancellazione scrivendo a ${EMAIL}.` },
    { id: "consenso_dati", t: "check1", label: "Consenso", text: "Ho letto l'informativa e acconsento al trattamento dei miei dati", req: true },
    ...extra,
    { id: "data_firma", t: "date", label: "Data", req: true, today: true },
    { id: "firma", t: "sign", label: "Firma" },
  ]
});

const FORMS = {
  segnalazione: {
    group: "cittadini", prefix: "SEG", subjectField: "descrizione", short: "Segnalazione",
    name: "Segnalazione problema", file: "Segnalazione", title: "SEGNALAZIONE PROBLEMA",
    subtitle: "Per segnalare al Comitato problemi del quartiere, specialmente se gravi o non risolti",
    box: { title: "Prima di compilare", lines: [
      "Pericolo immediato per persone o cose: chiamare subito il 112.",
      "Piccoli guasti e disservizi: segnalarli direttamente al Comune con l'app Municipium (sezione «Segnalazioni»).",
      "Illuminazione pubblica: numero verde 800.060.266 o relativa applicazione.",
      `Chi non usa questi canali può consegnare il modulo presso ${PUNTO}, o inviarlo a ${EMAIL}.`] },
    sections: [
      chi(false),
      { title: "2. Dove", fields: [
        { id: "zona", t: "radio", label: "Zona del quartiere", req: true, opts: ZONE, vertical: true },
        { id: "luogo", t: "area", rows: 2, label: "Indirizzo o luogo preciso", req: true, hint: "Via e civico, piazza, nome del giardino, numero del palo della luce…" },
        { id: "posizione", t: "geo", label: "Punto sulla mappa", hint: "Facoltativo: tocca la mappa, cerca l'indirizzo o usa la tua posizione per indicare il punto preciso." }] },
      { title: "3. Il problema", fields: [
        { id: "tema", t: "check", label: "Tema", req: true, other: true, opts: ["Illuminazione pubblica", "Strade, marciapiedi e segnaletica", "Verde pubblico", "Decoro e pulizia", "Rifiuti e contenitori", "Arredo urbano", "Veicoli abbandonati", "Acque, fognature, frane", "Sicurezza"] },
        { id: "descrizione", t: "area", rows: 5, label: "Descrizione del problema", req: true },
        { id: "da_quando", t: "text", label: "Da quando si presenta" },
        { id: "gravita", t: "radio", label: "Gravità", opts: ["Bassa", "Media", "Alta: rischio per persone o cose"] },
        { id: "gia_segnalato", t: "radio", label: "Già segnalato ad altri?", opts: ["No", "Sì"] },
        { id: "gia_dettagli", t: "text", label: "Se sì: a chi, data e n. pratica", showIf: ["gia_segnalato", "Sì"] }] },
      privacy("gestire la segnalazione"),
    ],
    riservato: [
      { id: "r_numero", t: "text", label: "Segnalazione n." }, { id: "r_data", t: "date", label: "Ricevuta il" },
      { id: "r_seguito", t: "check", label: "Seguito", opts: ["Comunicazione al Comune / ente", "Indirizzata ai canali diretti del Comune", "Non di competenza"] },
      { id: "r_prot", t: "text", label: "Comunicazione n. / protocollo" },
      { id: "r_riscontro", t: "date", label: "Riscontro al cittadino del" }, { id: "r_esito", t: "text", label: "Esito" },
      { id: "r_chiusura", t: "date", label: "Chiusa il" }],
  },
  proposte: {
    group: "cittadini", prefix: "PRO", subjectField: "titolo", short: "Proposta",
    name: "Modulo proposte", file: "Proposta", title: "MODULO PROPOSTE",
    subtitle: "Idee e proposte dei cittadini e delle associazioni per migliorare il quartiere",
    box: { title: "Come funziona", lines: [
      "Ogni proposta è registrata e assegnata al Referente di quartiere o al Tavolo tematico competente.",
      "Il Consiglio Direttivo la esamina e decide se presentarla al Comune o trasformarla in un progetto del Comitato.",
      "Chi propone può partecipare allo sviluppo dell'idea, anche senza essere aderente al Comitato.",
      `Consegna: ${PUNTO}, oppure via e-mail a ${EMAIL}.`] },
    sections: [
      chi(true),
      { title: "2. Dove", fields: [
        { id: "zona", t: "radio", label: "Zona interessata", req: true, opts: [...ZONE, "Tutto il territorio del Comitato"], vertical: true },
        { id: "luogo", t: "area", rows: 2, label: "Luogo preciso" },
        { id: "posizione", t: "geo", label: "Punto sulla mappa", hint: "Facoltativo: tocca la mappa, cerca l'indirizzo o usa la tua posizione per indicare il punto preciso." }] },
      { title: "3. La proposta", fields: [
        { id: "titolo", t: "text", label: "Titolo (sintetizza l'argomento)", req: true },
        { id: "ambito", t: "check", label: "Ambito", other: true, opts: ["Verde e beni comuni", "Strade e viabilità", "Ambiente e rifiuti", "Scuole, giovani e socialità", "Cultura ed eventi"] },
        { id: "descrizione", t: "area", rows: 6, label: "Descrizione dettagliata", req: true },
        { id: "benefici", t: "area", rows: 2, label: "Benefici per il quartiere", hint: "Chi ne trarrebbe vantaggio e perché" },
        { id: "realizzazione", t: "area", rows: 3, label: "Come si potrebbe realizzare", hint: "Facoltativo: chi può occuparsene, risorse, tempi, esempi già realizzati altrove" }] },
      { title: "4. Partecipazione", fields: [
        { id: "partecipa", t: "radio", label: "Vuoi partecipare allo sviluppo della proposta?", req: true, opts: ["Sì", "No"] },
        { id: "come", t: "check", label: "Se sì, come", showIf: ["partecipa", "Sì"], opts: ["Partecipando al Tavolo tematico", "Iscrivendomi all'Albo dei Volontari", "Desidero solo essere informato sull'esito"] },
        { id: "competenze", t: "text", label: "Competenze che metto a disposizione", showIf: ["partecipa", "Sì"] }] },
      privacy("valutare la proposta e ricontattare chi la presenta"),
    ],
    riservato: [
      { id: "r_numero", t: "text", label: "Proposta n." }, { id: "r_data", t: "date", label: "Ricevuta il" },
      { id: "r_seduta", t: "date", label: "Esame del Direttivo, seduta del" }, { id: "r_verbale", t: "text", label: "Verbale n." },
      { id: "r_esito", t: "radio", label: "Esito", opts: ["Presentata al Comune", "Diventa progetto del Comitato", "Non accolta"] },
      { id: "r_esito_det", t: "text", label: "Comunicazione n. / scheda progetto n. / motivo" },
      { id: "r_riscontro", t: "date", label: "Riscontro al proponente del" }],
  },
  albo: {
    group: "cittadini", prefix: "ALB", subjectField: "cognome", short: "Iscrizione Albo",
    name: "Iscrizione all'Albo dei Volontari", file: "Iscrizione-Albo", title: "ISCRIZIONE ALL'ALBO DEI VOLONTARI",
    subtitle: "Per dare una mano nel quartiere, anche senza essere aderenti al Comitato",
    box: { title: "Cos'è l'Albo dei Volontari", lines: [
      "Il Consiglio Direttivo ha istituito un Albo a cui possono iscriversi tutti, già aderenti o no al Comitato, residenti o no.",
      "Gli iscritti entrano nel gruppo dei volontari, in cui il Direttivo comunica le iniziative a cui si può partecipare.",
      "L'iscrizione è gratuita, non obbliga a partecipare, non dà diritto di voto in Assemblea e si può cancellare in ogni momento.",
      "I lavori pratici (verde, pulizia, piccola manutenzione) si svolgono solo con patto di collaborazione o iniziativa del Comune con assicurazione dei volontari."] },
    sections: [
      { title: "1. Dati personali", fields: [
        { id: "nome", t: "text", label: "Nome", req: true }, { id: "cognome", t: "text", label: "Cognome", req: true },
        { id: "nascita", t: "date", label: "Data di nascita", req: true },
        { id: "cellulare", t: "tel", label: "Cellulare", req: true }, { id: "email", t: "email", label: "E-mail", req: true }] },
      { title: "2. Legame con il quartiere", fields: [
        { id: "zona", t: "radio", label: "Zona di riferimento", req: true, opts: ZONE, vertical: true },
        { id: "legame", t: "check", label: "Rapporto con il quartiere", opts: ["Residente", "Lavoro o studio", "Altro legame", "Nessuno in particolare", "Sono già aderente al Comitato"] }] },
      { title: "3. Disponibilità", fields: [
        { id: "attivita", t: "check", label: "Per quali attività", req: true, other: true, opts: ["Verde e beni comuni", "Eventi e socialità", "Comunicazione e volantinaggio", "Punto di ascolto", "Scuole e giovani", "Vicinanza agli anziani"] },
        { id: "giorni", t: "check", label: "Giorni", opts: ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"] },
        { id: "fasce", t: "check", label: "Fasce orarie", opts: ["Mattina", "Pomeriggio", "Sera"] },
        { id: "frequenza", t: "radio", label: "Frequenza indicativa", opts: ["Saltuaria", "Una volta al mese", "Più volte al mese"] },
        { id: "competenze", t: "area", rows: 2, label: "Competenze o abilitazioni utili", hint: "Mestieri, professioni, patentini, primo soccorso, lingue, uso dei social…" },
        { id: "limitazioni", t: "text", label: "Limitazioni da segnalare per la sicurezza", hint: "Facoltativo" }] },
      { title: "4. Per i minorenni", note: "Sotto i 14 anni si partecipa solo accompagnati da un genitore o da chi ne fa le veci.", fields: [
        { id: "gen_nome", t: "text", label: "Genitore o tutore: nome e cognome" },
        { id: "gen_recapito", t: "text", label: "Recapito del genitore" },
        { id: "gen_consenso", t: "check1", label: "Consenso del genitore", text: "Autorizzo l'iscrizione; il minore partecipa alle attività pratiche solo con un adulto di riferimento" }] },
      { title: "5. Dichiarazioni", fields: [
        { id: "dic_regolamento", t: "check1", label: "Dichiaro", req: true, text: "di sapere che l'iscrizione è gratuita, non obbliga a partecipare e non dà diritto di voto in Assemblea, e che i lavori pratici si svolgono solo con un patto di collaborazione o un'iniziativa del Comune, con l'assicurazione dei volontari" },
        { id: "dic_gratuito", t: "check1", label: "Dichiaro", req: true, text: "che l'attività è volontaria e gratuita e non costituisce rapporto di lavoro" },
        { id: "dic_sicurezza", t: "check1", label: "Dichiaro", req: true, text: "di seguire le indicazioni del referente e usare i dispositivi di protezione forniti" },
        { id: "dic_responsabilita", t: "check1", label: "Dichiaro", req: true, text: "di sapere che rispondo personalmente dei danni causati per colpa o dolo" }] },
      privacy("gestire l'Albo dei Volontari e organizzare le attività", [
        { id: "consenso_assicurazione", t: "check1", label: "Assicurazione", text: "Acconsento alla comunicazione dei miei dati al Comune per la copertura assicurativa" },
        { id: "consenso_gruppo", t: "check1", label: "Gruppo volontari", text: "Acconsento all'inserimento nel gruppo di messaggistica dei volontari" },
        { id: "consenso_immagini", t: "check1", label: "Immagini", text: "Acconsento alla pubblicazione di foto in cui sono riconoscibile (facoltativo)" }]),
    ],
    riservato: [
      { id: "r_numero", t: "text", label: "Iscrizione n." }, { id: "r_data", t: "date", label: "Iscritto il" },
      { id: "r_gruppo", t: "check1", label: "Gruppo volontari", text: "Inserito nel gruppo" },
      { id: "r_canc_data", t: "date", label: "Cancellato il" }, { id: "r_canc_motivo", t: "text", label: "Motivo della cancellazione" }],
  },
  rifiuti: {
    group: "cittadini", prefix: "RIF", subjectField: "descrizione", short: "Rifiuti",
    name: "Raccolta rifiuti e igiene urbana", file: "Rifiuti", title: "RACCOLTA DEI RIFIUTI E IGIENE URBANA",
    subtitle: "Segnalazioni, suggerimenti e domande da portare al gestore del servizio (SEA-S) e al Comune",
    box: { title: "Come funziona", lines: [
      "Il Comitato raccoglie le segnalazioni dei cittadini e le presenta a SEA-S e al Comune, anche negli incontri di quartiere con il gestore.",
      "Data dell'incontro e termine per l'invio del modulo sono comunicati sul sito e sui canali del Comitato.",
      "Rifiuti abbandonati o contenitori danneggiati da sistemare subito: segnalarli anche direttamente con l'app Municipium.",
      `Consegna: ${PUNTO}, oppure via e-mail a ${EMAIL}.`] },
    sections: [
      { ...chi(false), title: "1. Chi scrive" },
      { title: "2. Dove", fields: [
        { id: "zona", t: "radio", label: "Zona", req: true, opts: ZONE, vertical: true },
        { id: "luogo", t: "area", rows: 2, label: "Via, civico o punto di raccolta" },
        { id: "posizione", t: "geo", label: "Punto sulla mappa", hint: "Facoltativo: tocca la mappa, cerca l'indirizzo o usa la tua posizione per indicare il punto preciso." }] },
      { title: "3. Contenuto", fields: [
        { id: "tipo", t: "check", label: "Tipo", req: true, opts: ["Segnalazione", "Suggerimento", "Domanda", "Richiesta di modifica"] },
        { id: "argomento", t: "check", label: "Argomento", req: true, other: true, opts: ["Calendario e orari di raccolta", "Posizione o numero dei contenitori", "Contenitori pieni o danneggiati", "Abbandono di rifiuti", "Ingombranti e sfalci", "Raccolta porta a porta", "Centro di raccolta", "Pulizia e spazzamento strade", "Informazione ai cittadini"] },
        { id: "descrizione", t: "area", rows: 6, label: "Descrizione", req: true },
        { id: "soluzione", t: "area", rows: 2, label: "Proposta di soluzione", hint: "Facoltativo" }] },
      privacy("presentare la segnalazione a SEA-S e al Comune"),
    ],
    riservato: [
      { id: "r_numero", t: "text", label: "N." }, { id: "r_data", t: "date", label: "Ricevuta il" },
      { id: "r_incontro", t: "date", label: "Presentata all'incontro con SEA-S del" },
      { id: "r_prot", t: "text", label: "Comunicazione n." },
      { id: "r_risposta", t: "area", rows: 2, label: "Risposta del gestore / Comune" },
      { id: "r_riscontro", t: "date", label: "Riscontro al cittadino del" }],
  },
  scheda: {
    group: "interno", prefix: "SCH", subjectField: "titolo", short: "Scheda progetto",
    name: "Scheda progetto", file: "Scheda-progetto", title: "SCHEDA PROGETTO",
    subtitle: "Tavoli tematici del Comitato",
    box: { title: "Istruzioni", lines: [
      "Da compilare a cura del responsabile del progetto e consegnare al Segretario.",
      "Il progetto si avvia solo dopo l'approvazione del Consiglio Direttivo.",
      "Il Comitato non gestisce denaro: le risorse arrivano dal Comune o da un soggetto con codice fiscale; le spese si anticipano solo dopo l'autorizzazione del Comune."] },
    attachTitle: "10. Allegati",
    sections: [
      { title: "1. Dati generali", fields: [
        { id: "prog_numero", t: "text", label: "Progetto n. (assegnato dal Segretario)", hint: "es. 3/2026" },
        { id: "titolo", t: "text", label: "Titolo del progetto", req: true },
        { id: "tavolo", t: "check", label: "Tavolo tematico proponente", req: true, other: true, opts: ["Verde e beni comuni", "Strade e viabilità", "Ambiente e rifiuti", "Scuole, giovani e socialità"] },
        { id: "origine", t: "check", label: "Origine della proposta", opts: ["Tavolo", "Referente di quartiere", "Segnalazione", "Modulo proposte", "Altro"] },
        { id: "origine_n", t: "text", label: "N. segnalazione / proposta", hint: "Se la proposta nasce da un modulo" },
        { id: "zona", t: "check", label: "Zona interessata", req: true, other: true, opts: ZONE_BREVI },
        { id: "luogo", t: "area", rows: 2, label: "Luogo o bene interessato", req: true, hint: "Via, piazza, giardino, edificio" },
        { id: "posizione", t: "geo", label: "Punto sulla mappa", hint: "Facoltativo: indica sulla mappa il luogo dell'intervento." },
        { id: "data_presentazione", t: "date", label: "Data di presentazione", today: true }] },
      { title: "2. Descrizione", fields: [
        { id: "problema", t: "area", rows: 3, label: "Problema o bisogno da affrontare", req: true },
        { id: "obiettivo", t: "area", rows: 3, label: "Obiettivo", req: true, hint: "Che cosa cambia nel quartiere a progetto concluso" },
        { id: "interventi", t: "area", rows: 4, label: "Interventi e attività previsti", req: true },
        { id: "beneficiari", t: "area", rows: 2, label: "Destinatari / beneficiari" },
        { id: "risultato_atteso", t: "area", rows: 2, label: "Risultato atteso e come si misura", hint: "Es. panchine ripristinate, partecipanti all'evento, segnalazioni risolte" }] },
      { title: "3. Persone coinvolte", fields: [
        { id: "resp_nome", t: "text", label: "Responsabile del progetto (componente del Direttivo)", req: true },
        { id: "resp_contatti", t: "text", label: "Responsabile: telefono / e-mail" },
        { id: "vice_nome", t: "text", label: "Vice responsabile", req: true },
        { id: "vice_contatti", t: "text", label: "Vice: telefono / e-mail" },
        { id: "volontari", t: "area", rows: 4, label: "Volontari coinvolti e ruoli", hint: "Nome – ruolo. Per attività pratiche devono essere iscritti all'Albo" },
        { id: "soggetti", t: "check", label: "Altri soggetti coinvolti", other: true, opts: ["Comune", "Scuole", "Parrocchie", "Associazioni", "Altri Comitati"] },
        { id: "soggetti_det", t: "text", label: "Dettaglio (ufficio comunale, nome associazione…)" }] },
      { title: "4. Tempi", fields: [
        { id: "fasi", t: "grid", label: "Cronoprogramma", cols: ["Fase", "Attività", "Chi", "Quando"],
          rows: ["1. Preparazione", "2. Richieste al Comune", "3. Realizzazione", "4. Comunicazione ai cittadini", "5. Verifica e chiusura"] },
        { id: "data_inizio", t: "date", label: "Data di inizio prevista" },
        { id: "durata", t: "text", label: "Durata stimata" }] },
      { title: "5. Strumento e risorse", fields: [
        { id: "strumento", t: "radio", label: "Come si realizza", req: true, vertical: true, opts: ["Solo attività del Comitato (proposte, incontri, comunicazione: nessuna spesa né lavoro pratico)", "Patto di collaborazione ordinario con il Comune", "Patto di collaborazione complesso con il Comune", "Iniziativa organizzata dal Comune", "Tramite ente (associazione, parrocchia)"] },
        { id: "strumento_ente", t: "text", label: "Quale ente", showIf: ["strumento", "Tramite ente (associazione, parrocchia)"] },
        { id: "beni", t: "check", label: "Beni e servizi richiesti al Comune", other: true, opts: ["Materiali di consumo", "Attrezzi in comodato", "Dispositivi di protezione", "Uso di spazi comunali", "Affiancamento di personale comunale"] },
        { id: "spese_descr", t: "area", rows: 2, label: "Spese da far autorizzare dal Comune" },
        { id: "spese_importo", t: "text", label: "Importo stimato (€)" },
        { id: "spese_richiesta", t: "check1", label: "Richiesta preventiva", text: "Richiesta preventiva di autorizzazione all'acquisto da presentare" },
        { id: "lettere", t: "area", rows: 2, label: "Lettere ufficiali necessarie", hint: "Richieste, permessi, segnalazioni: le decide il Direttivo" }] },
      { title: "6. Sicurezza", fields: [
        { id: "sic_lavori", t: "radio", label: "Il progetto prevede lavori pratici sul territorio?", req: true, opts: ["No", "Sì"] },
        { id: "sic_ass", t: "radio", label: "Coperto da patto o iniziativa comunale con assicurazione dei volontari?", showIf: ["sic_lavori", "Sì"], opts: ["Sì", "No: il lavoro pratico non si può svolgere"] },
        { id: "sic_ass_estremi", t: "text", label: "Estremi del patto / iniziativa", showIf: ["sic_lavori", "Sì"] },
        { id: "sic_elenco", t: "date", label: "Elenco partecipanti comunicato al Comune il", showIf: ["sic_lavori", "Sì"] },
        { id: "sic_rischi", t: "area", rows: 2, label: "Rischi principali individuati", showIf: ["sic_lavori", "Sì"], hint: "Es. attrezzi, traffico, scivolamento, caldo, presenza di minori" },
        { id: "dpi", t: "check", label: "Dispositivi di protezione necessari", showIf: ["sic_lavori", "Sì"], other: true, opts: ["Guanti", "Scarpe antinfortunistiche", "Gilet alta visibilità", "Occhiali"] },
        { id: "sic_info", t: "text", label: "Informazione sui rischi: data e a cura di", showIf: ["sic_lavori", "Sì"] },
        { id: "sic_escluse", t: "check1", label: "Attività escluse", showIf: ["sic_lavori", "Sì"], text: "Verificato: nessun lavoro in altezza, su strade aperte al traffico o con attrezzature pericolose, salvo previsione del patto" },
        { id: "minori", t: "radio", label: "Minorenni partecipanti", opts: ["No", "Sì"] },
        { id: "min_adulto", t: "text", label: "Adulto di riferimento (consenso dei genitori raccolto)", showIf: ["minori", "Sì"] }] },
      { title: "7. Comunicazione, monitoraggio e mantenimento", fields: [
        { id: "com", t: "check", label: "Come si informano i cittadini", opts: ["Sito", "Social", "Chat", "Bacheche e locandine", "Punto di ascolto", "Incontro pubblico"] },
        { id: "prossimo_aggiornamento", t: "date", label: "Prossimo aggiornamento al Direttivo (almeno ogni due mesi)" },
        { id: "mantenimento", t: "area", rows: 2, label: "Mantenimento dopo la conclusione", hint: "Chi se ne occupa, con quale frequenza, con quali mezzi" }] },
      { title: "8. Approvazione del Consiglio Direttivo (a cura del Segretario)", fields: [
        { id: "appr_data", t: "date", label: "Seduta del" }, { id: "appr_verbale", t: "text", label: "Verbale n." },
        { id: "esito", t: "radio", label: "Esito", opts: ["Approvato", "Approvato con modifiche", "Rinviato", "Non approvato"] },
        { id: "appr_modifiche", t: "area", rows: 2, label: "Modifiche o prescrizioni" },
        { id: "conflitti", t: "radio", label: "Conflitti di interessi dichiarati", opts: ["Nessuno", "Sì (astenuto dal voto)"] },
        { id: "conflitti_det", t: "text", label: "Chi si è astenuto", showIf: ["conflitti", "Sì (astenuto dal voto)"] }] },
      { title: "9. Chiusura del progetto (a cura del responsabile)", fields: [
        { id: "chiusura_data", t: "date", label: "Data di conclusione" },
        { id: "risultati", t: "area", rows: 3, label: "Risultati raggiunti" },
        { id: "n_volontari", t: "text", label: "N. volontari che hanno partecipato" }, { id: "ore", t: "text", label: "Ore complessive" },
        { id: "risposte", t: "area", rows: 2, label: "Risposte ottenute dal Comune o dagli enti", hint: "Protocolli e date: vedi registro comunicazioni" },
        { id: "criticita", t: "area", rows: 2, label: "Criticità e suggerimenti" },
        { id: "presa_data", t: "date", label: "Presa d'atto del Direttivo, seduta del" }, { id: "presa_verbale", t: "text", label: "Verbale n." }] },
      { title: "Firme", fields: [
        { t: "info", label: "Dati personali", text: "I dati personali riportati nella scheda sono usati solo per l'organizzazione del progetto e sono accessibili ai soli incaricati del Comitato (art. 18 del Regolamento comunale)." },
        { id: "data_firma", t: "date", label: "Data", today: true },
        { id: "firma", t: "sign", label: "Firma del responsabile del progetto" },
        { id: "firma_vice", t: "sign", label: "Firma del vice responsabile" }] },
    ],
    riservato: null,
  },
};

/* ---------------- Adesione al Comitato (modulo comunale, art. 6 del Regolamento comunale) ---------------- */
FORMS.adesione = {
  group: "cittadini", prefix: "ADE", subjectField: "cognome", short: "Adesione",
  name: "Dichiarazione di adesione al Comitato", file: "Adesione", title: "DICHIARAZIONE DI ADESIONE AL COMITATO TERRITORIALE",
  subtitle: "«TERRITORIO» – art. 6 del Regolamento per l'articolazione dei Comitati Territoriali",
  box: { title: "Prima di compilare", lines: [
    "Possono aderire coloro che hanno compiuto 16 anni e che risiedono nel quartiere o vi lavorano, studiano o svolgono attività associativa, o hanno altre forme di legame con esso.",
    "Si può aderire a un solo Comitato Territoriale. L'adesione è gratuita.",
    "Gli aderenti votano in Assemblea e possono candidarsi al Consiglio Direttivo.",
    "Il Comitato trasmette la dichiarazione al «COMUNE_DI», che verifica i requisiti. Potrà esserti chiesto di firmarla anche su carta."] },
  sections: [
    { title: "1. Dati del dichiarante", fields: [
      { id: "cognome", t: "text", label: "Cognome", req: true }, { id: "nome", t: "text", label: "Nome", req: true },
      { id: "luogo_nascita", t: "text", label: "Nato/a a", req: true },
      { id: "nascita", t: "date", label: "Data di nascita", req: true, minAge: 16 },
      { id: "comune_residenza", t: "text", label: "Residente in (Comune)", req: true },
      { id: "indirizzo", t: "text", label: "Via e numero civico", req: true },
      { id: "email", t: "email", label: "E-mail", req: true }, { id: "telefono", t: "tel", label: "Telefono", req: true },
      { id: "doc_tipo", t: "radio", label: "Documento di identità", req: true, opts: ["Carta d'identità", "Patente", "Passaporto", "Altro"] },
      { id: "doc_numero", t: "text", label: "Numero del documento", req: true }] },
    { title: "2. Richiesta", fields: [
      { id: "chiede_adesione", t: "check1", label: "Chiede", req: true, text: "di poter aderire al «NOME_MEDIO»" },
      { id: "candidatura", t: "check1", label: "Candidatura", text: "offre la propria candidatura ad essere eletto/a quale membro del Consiglio Direttivo del Comitato" }] },
    { title: "3. Dichiarazioni", note: "Consapevole delle sanzioni penali previste in caso di dichiarazioni mendaci, falsità negli atti e uso di atti falsi, richiamate dall'art. 76 del D.P.R. 28 dicembre 2000, n. 445, il/la sottoscritto/a dichiara:", fields: [
      { id: "dic_eta", t: "check1", label: "Età", req: true, text: "di avere più di sedici anni di età" },
      { id: "motivo", t: "check", label: "Motivo di iscrizione", req: true, other: true, opts: ["Residenza", "Lavoro", "Studio", "Associazionismo"] },
      { id: "motivo_indirizzo", t: "text", label: "Indirizzo di residenza, lavoro, studio o sede dell'associazione nel quartiere", req: true },
      { id: "dic_unico", t: "check1", label: "Unico Comitato", req: true, text: "di non essere iscritto/a in nessun altro Comitato Territoriale del «COMUNE_DI»" },
      { id: "dic_445", t: "check1", label: "Sanzioni", req: true, text: "di essere consapevole delle sanzioni penali previste dall'art. 76 del D.P.R. 445/2000" }] },
    { title: "Informativa sui dati personali e firma", fields: [
      { t: "info", label: "Informativa", text: "Il/la dichiarante è informato/a, ai sensi del D.Lgs. 30 giugno 2003, n. 196, come modificato dal D.Lgs. 10 agosto 2018, n. 101, e del Regolamento UE 2016/679, che i dati personali raccolti saranno trattati e potranno essere comunicati ai soggetti previsti per legge, anche con strumenti informatici, esclusivamente nell'ambito del procedimento per il quale la presente dichiarazione viene resa, e che su di essi è possibile esercitare il diritto di accesso. La dichiarazione è trasmessa al «COMUNE_DI» per la verifica dei requisiti (artt. 6, 9 e 18 del Regolamento comunale)." },
      { id: "consenso_dati", t: "check1", label: "Presa visione", req: true, text: "Ho letto l'informativa sul trattamento dei dati personali" },
      { id: "data_firma", t: "date", label: "«COMUNE», lì", req: true, today: true },
      { id: "firma", t: "sign", label: "Il/La dichiarante" }] },
  ],
  attachHint: "Puoi allegare la copia del documento di identità (facoltativa: potrà esserti chiesta dal Comune).",
  riservato: [
    { id: "r_numero", t: "text", label: "Adesione n." }, { id: "r_data", t: "date", label: "Ricevuta il" },
    { id: "r_requisiti", t: "check", label: "Verifiche del Comitato", opts: ["Età ≥ 16 anni", "Legame con il quartiere", "Firma presente", "Documento presente"] },
    { id: "r_trasmessa", t: "date", label: "Trasmessa al Comune il" },
    { id: "r_esito", t: "radio", label: "Esito della verifica del Comune", opts: ["Idonea", "Non idonea", "In attesa"] },
    { id: "r_elenco", t: "date", label: "Inserita nell'elenco degli aderenti il" },
    { id: "r_note", t: "area", rows: 2, label: "Note" }],
};

/* Voci dei verbali importati da PDF o Word: compaiono solo quando il verbale è stato importato (ifSet: "importato").
   Il testo originale resta consultabile nel Gestionale ma non si ristampa nel PDF, dove il file originale è già allegato. */
const IMP_FILE = { id: "importato", t: "text", label: "Importato dal file", ifSet: "importato", hint: "Il file originale è nell'elenco degli allegati e i PDF vengono uniti in coda al PDF del documento" };
const IMP_TESTO = { id: "testo_originale", t: "area", rows: 8, label: "Testo del documento originale", ifSet: "importato", noPdf: true, hint: "Testo letto dal file: serve per controllare le voci qui sopra e per la ricerca. Non va modificato." };
const IMP_SVOLG = { id: "svolgimento", t: "area", rows: 8, label: "Svolgimento della seduta (dal verbale originale)", ifSet: "importato" };

/* ---------------- Verbale dell'Assemblea ---------------- */
FORMS.verbale_assemblea = {
  group: "interno", prefix: "VAS", subjectField: "numero", short: "Verbale Assemblea",
  name: "Verbale dell'Assemblea", file: "Verbale-Assemblea", title: "VERBALE DELL'ASSEMBLEA DEL COMITATO",
  subtitle: "Art. 8 del Regolamento comunale dei Comitati Territoriali",
  box: { title: "Promemoria", lines: [
    "L'Assemblea è convocata dai Coordinatori almeno una volta l'anno e quando lo chiedono il Sindaco o, per iscritto, almeno il 25% degli aderenti (art. 8 del Regolamento comunale).",
    "Convocazione pubblica con almeno dieci giorni di preavviso: luogo, data, ora e ordine del giorno.",
    "Può votare solo chi ha aderito al Comitato, senza deleghe. Per deliberare serve la presenza del 30% degli aderenti; altrimenti si tiene solo un incontro informativo, senza votazioni.",
    "Le decisioni sono approvate a maggioranza degli aderenti presenti; la revoca di componenti del Direttivo richiede la maggioranza assoluta degli aderenti.",
    "Il verbale è redatto dal Segretario, firmato da chi presiede e consultabile dagli aderenti; se pubblicato, si omettono i dati personali non necessari."] },
  sections: [
    { title: "1. Seduta", fields: [
      IMP_FILE,
      { id: "numero", t: "text", label: "Verbale n.", req: true, hint: "es. 1/2026" },
      { id: "tipo", t: "radio", label: "Tipo di Assemblea", vertical: true, opts: ["Ordinaria annuale (programma e relazione del Direttivo)", "Su richiesta del Sindaco o del 25% degli aderenti", "Assemblea pubblica / incontro informativo"] },
      { id: "data", t: "date", label: "Data", req: true, today: true },
      { id: "ora_inizio", t: "text", label: "Ora di inizio" }, { id: "ora_fine", t: "text", label: "Ora di chiusura" },
      { id: "modalita", t: "radio", label: "Modalità", opts: ["In presenza", "In collegamento audio-video", "Mista"] },
      { id: "luogo", t: "text", label: "Luogo", hint: "es. sede del Comitato, SMS Libertà e Lavoro" },
      { id: "convocazione", t: "text", label: "Convocazione pubblicata il / con", hint: "es. 1/11/2026, sito, e-mail agli aderenti, bacheche, canali del Comune" }] },
    { title: "2. Presenze e validità", fields: [
      { id: "presidente", t: "text", label: "Presiede (Coordinatore)", req: true },
      { id: "verbalizzante", t: "text", label: "Segretario verbalizzante", req: true },
      { id: "n_aderenti", t: "text", label: "Aderenti al Comitato (n.)" }, { id: "n_aderenti_presenti", t: "text", label: "Aderenti presenti (n.)", hint: "Dal foglio delle presenze" },
      { id: "n_cittadini", t: "text", label: "Altri cittadini presenti (n.)" },
      { id: "direttivo_presenti", t: "area", rows: 3, label: "Componenti del Direttivo presenti" },
      { id: "direttivo_assenti", t: "area", rows: 2, label: "Componenti del Direttivo assenti (giustificati)" },
      { id: "ospiti", t: "area", rows: 2, label: "Amministratori comunali, ospiti e invitati" },
      { id: "numero_legale", t: "radio", label: "Numero legale", vertical: true, opts: ["Raggiunto: presente almeno il 30% degli aderenti, l'Assemblea può deliberare", "Non raggiunto: solo incontro informativo, senza votazioni"] }] },
    { title: "3. Ordine del giorno e deliberazioni", fields: [
      { id: "odg", t: "items", label: "Punto", req: true, fields: [
        { id: "titolo", t: "text", label: "Argomento" },
        { id: "discussione", t: "area", rows: 3, label: "Sintesi della discussione" },
        { id: "decisione", t: "area", rows: 2, label: "Decisione" },
        { id: "esito", t: "radio", label: "Esito", opts: ["Approvato", "Respinto", "Rinviato", "Solo informativa"] },
        { id: "voti", t: "text", label: "Voti: favorevoli / contrari / astenuti", hint: "es. 42 / 3 / 5" }] },
      { id: "svolgimento", t: "area", rows: 6, label: "Svolgimento della seduta", hint: "Sintesi degli interventi e delle risposte del Direttivo" },
      { id: "decisioni", t: "area", rows: 3, label: "Deliberazioni assunte" }] },
    { title: "4. Interventi, proposte e seguiti", fields: [
      { id: "interventi", t: "items", label: "Intervento", fields: [
        { id: "chi", t: "text", label: "Chi interviene", hint: "Nome solo se consente; altrimenti «un cittadino»" },
        { id: "tema", t: "text", label: "Tema o zona" },
        { id: "sintesi", t: "area", rows: 2, label: "Segnalazione o proposta" },
        { id: "seguito", t: "text", label: "Seguito", hint: "es. segnalazione SEG-2026-0012, al Tavolo Strade" }] },
      { id: "impegni", t: "area", rows: 2, label: "Impegni del Direttivo", hint: "Chi fa che cosa ed entro quando" },
      { id: "varie", t: "area", rows: 2, label: "Varie ed eventuali" }] },
    { title: "5. Firme e pubblicazione", fields: [
      { id: "data_firma", t: "date", label: "Data", today: true },
      { id: "firma", t: "sign", label: "Il Coordinatore che presiede" },
      { id: "firma_segretario", t: "sign", label: "Il Segretario verbalizzante" },
      { id: "pubblicato_il", t: "date", label: "Verbale pubblicato il", hint: "Senza i dati personali non necessari" },
      IMP_TESTO] },
  ],
  riservato: null,
};

/* ---------------- Verbale del Consiglio Direttivo ---------------- */
FORMS.verbale_direttivo = {
  group: "interno", prefix: "VDI", subjectField: "numero", short: "Verbale Direttivo",
  name: "Verbale del Consiglio Direttivo", file: "Verbale-Direttivo", title: "VERBALE DEL CONSIGLIO DIRETTIVO",
  subtitle: "Art. 9 del Regolamento comunale dei Comitati Territoriali",
  box: { title: "Promemoria", lines: [
    "Seduta valida con la maggioranza dei componenti e almeno un Coordinatore, che la presiede (art. 9 del Regolamento comunale).",
    "Votazioni palesi, salvo diversa decisione della maggioranza dei presenti; in caso di parità la proposta è respinta.",
    "Chi è in conflitto di interessi non partecipa a discussione e voto.",
    "Il verbale è approvato nella seduta successiva e conservato dal Segretario."] },
  sections: [
    { title: "1. Seduta", fields: [
      IMP_FILE,
      { id: "numero", t: "text", label: "Verbale n.", req: true, hint: "es. 5/2026" },
      { id: "data", t: "date", label: "Data della seduta", req: true, today: true },
      { id: "ora_inizio", t: "text", label: "Ora di inizio" }, { id: "ora_fine", t: "text", label: "Ora di chiusura" },
      { id: "modalita", t: "radio", label: "Modalità", opts: ["In presenza", "In collegamento audio-video", "Mista"] },
      { id: "luogo", t: "text", label: "Luogo", hint: "es. sede del Comitato" },
      { id: "convocata_da", t: "radio", label: "Convocata da", opts: ["Coordinatori", "Un terzo dei componenti"] },
      { id: "convocazione", t: "text", label: "Convocazione inviata il / con", hint: "es. 10/11/2026, e-mail e chat del Direttivo" }] },
    { title: "2. Presenze e numero legale", fields: [
      { id: "presidente", t: "text", label: "Presiede (Coordinatore)", req: true },
      { id: "verbalizzante", t: "text", label: "Segretario verbalizzante", req: true },
      { id: "n_componenti", t: "text", label: "Componenti in carica (n.)" }, { id: "n_presenti", t: "text", label: "Componenti presenti (n.)" },
      { id: "presenti", t: "area", rows: 3, label: "Componenti presenti", req: true },
      { id: "assenti_giust", t: "area", rows: 2, label: "Assenti giustificati" },
      { id: "assenti_ingiust", t: "area", rows: 2, label: "Assenti non giustificati" },
      { id: "altri", t: "area", rows: 2, label: "Altri partecipanti senza diritto di voto", hint: "Aderenti, invitati, amministratori comunali, tecnici" },
      { id: "numero_legale", t: "check1", label: "Numero legale", req: true, text: "Seduta valida: presenti la maggioranza dei componenti e almeno un Coordinatore" }] },
    { title: "3. Ordine del giorno e deliberazioni", fields: [
      { id: "odg", t: "items", label: "Punto", req: true, fields: [
        { id: "titolo", t: "text", label: "Argomento" },
        { id: "discussione", t: "area", rows: 3, label: "Sintesi della discussione" },
        { id: "decisione", t: "area", rows: 2, label: "Decisione" },
        { id: "esito", t: "radio", label: "Esito", opts: ["Approvato", "Respinto", "Rinviato", "Solo informativa"] },
        { id: "voti", t: "text", label: "Voti: favorevoli / contrari / astenuti", hint: "es. 7 / 1 / 0" },
        { id: "conflitti", t: "text", label: "Astenuti per conflitto di interessi" }] },
      IMP_SVOLG] },
    { title: "4. Seguiti", fields: [
      { id: "comunicazioni", t: "area", rows: 3, label: "Comunicazioni formali autorizzate", hint: "Oggetto, destinatario, firmatario, n. di protocollo interno" },
      { id: "incarichi", t: "area", rows: 2, label: "Incarichi assegnati", hint: "Chi fa che cosa ed entro quando" },
      { id: "varie", t: "area", rows: 2, label: "Varie ed eventuali" },
      { id: "prossima", t: "date", label: "Prossima seduta" }] },
    { title: "5. Firme e approvazione", fields: [
      { id: "data_firma", t: "date", label: "Data", today: true },
      { id: "firma", t: "sign", label: "Il Coordinatore che presiede" },
      { id: "firma_segretario", t: "sign", label: "Il Segretario verbalizzante" },
      { id: "approvato_il", t: "date", label: "Verbale approvato nella seduta del" },
      IMP_TESTO] },
  ],
  riservato: null,
};

/* ---------------- Verbale di un Tavolo tematico ---------------- */
FORMS.verbale_tavolo = {
  group: "interno", prefix: "VTA", subjectField: "tavolo", short: "Verbale Tavolo",
  name: "Resoconto del Tavolo tematico", file: "Verbale-Tavolo", title: "RESOCONTO DEL TAVOLO TEMATICO",
  subtitle: "Da trasmettere al Segretario",
  box: { title: "Promemoria", lines: [
    "I Tavoli studiano i problemi, preparano proposte e progetti e riferiscono al Direttivo almeno ogni due mesi.",
    "I Tavoli non decidono e non scrivono al Comune: le proposte vanno al Direttivo."] },
  sections: [
    { title: "1. Riunione", fields: [
      IMP_FILE,
      { id: "tavolo", t: "radio", label: "Tavolo", req: true, vertical: true, opts: ["Verde e beni comuni", "Strade e viabilità", "Ambiente e rifiuti", "Scuole, giovani e socialità", "Altro"] },
      { id: "tavolo_altro", t: "text", label: "Quale", showIf: ["tavolo", "Altro"] },
      { id: "numero", t: "text", label: "Riunione n.", hint: "es. 2/2026" },
      { id: "data", t: "date", label: "Data", req: true, today: true },
      { id: "orario", t: "text", label: "Orario" },
      { id: "modalita", t: "radio", label: "Modalità", opts: ["In presenza", "In collegamento audio-video", "Mista"] },
      { id: "luogo", t: "text", label: "Luogo" }] },
    { title: "2. Partecipanti", fields: [
      { id: "referente", t: "text", label: "Referente che coordina", req: true },
      { id: "componenti", t: "area", rows: 2, label: "Componenti del Direttivo" },
      { id: "aderenti", t: "area", rows: 2, label: "Aderenti e volontari dell'Albo" },
      { id: "ospiti", t: "area", rows: 2, label: "Ospiti ed esperti (funzione consultiva)" }] },
    { title: "3. Argomenti trattati", fields: [
      { id: "argomenti", t: "items", label: "Argomento", req: true, fields: [
        { id: "titolo", t: "text", label: "Argomento" },
        { id: "riferimento", t: "text", label: "Riferimento", hint: "es. Segnalazione SEG-2026-0012, Proposta PRO-2026-0003, Scheda progetto" },
        { id: "sintesi", t: "area", rows: 3, label: "Sintesi" },
        { id: "proposta", t: "area", rows: 2, label: "Proposta da sottoporre al Direttivo" }] },
      IMP_SVOLG] },
    { title: "4. Azioni concordate", fields: [
      { id: "azioni", t: "items", label: "Azione", fields: [
        { id: "cosa", t: "text", label: "Che cosa" }, { id: "chi", t: "text", label: "Chi" }, { id: "entro", t: "date", label: "Entro" }] }] },
    { title: "5. Chiusura", fields: [
      { id: "prossima", t: "date", label: "Prossima riunione" },
      { id: "trasmesso", t: "date", label: "Resoconto trasmesso al Segretario il" },
      { id: "data_firma", t: "date", label: "Data", today: true },
      { id: "firma", t: "sign", label: "Il Referente del Tavolo" },
      IMP_TESTO] },
  ],
  riservato: null,
};

/* Comunicazione ufficiale del Direttivo: lettera a Comune ed enti sul modello del Comitato (numero n/anno) */
FORMS.comunicazione = {
  group: "interno", uscita: true, stati: "comunicazione", prefix: "COM", subjectField: "oggetto", short: "Comunicazione", name: "Comunicazione ufficiale",
  file: "Comunicazione", title: "COMUNICAZIONE UFFICIALE DEL CONSIGLIO DIRETTIVO", subtitle: "Lettera del Comitato a Comune, enti e gestori di servizi",
  box: { title: "Come si usa", lines: [
    "Compila destinatari, oggetto e testo, poi salva: l'archivio assegna il numero (es. 4/2026).",
    "Apri l'anteprima della lettera, rileggila e falla firmare ai Coordinatori con la firma grafica.",
    "Inviala per e-mail dal Gestionale oppure esportala in .eml e spediscila con la PEC; poi importa qui le ricevute PEC.",
    "Le risposte all'e-mail arrivano al Comitato e vengono registrate qui e nella pratica collegata."] },
  attachTitle: "Altri allegati (foto, planimetrie, documenti)",
  sections: [
    { title: "1. Numero e data", fields: [
      { id: "numero", t: "text", label: "Comunicazione n. (protocollo)", hint: "Numero di protocollo delle comunicazioni ufficiali: lo assegna l'archivio al primo salvataggio, in ordine (dopo la 3/2026 viene la 4/2026), e non si può cambiare" },
      { id: "data", t: "date", label: "Data della lettera", req: true, today: true },
      { id: "luogo", t: "text", label: "Luogo", hint: "Es. «COMUNE»" }] },
    { title: "2. Destinatari", fields: [
      { id: "dest_lettera", t: "area", rows: 4, label: "Destinatari come compaiono nella lettera", req: true, suggerimenti: COMITATI_SV, suggerimentiTitolo: "Aggiungi un altro Comitato territoriale", hint: "Una riga per voce, es. Spett.le / «COMUNE_DI» – Settore Lavori pubblici / indirizzo e-mail" },
      { id: "dest_email", t: "area", rows: 2, label: "E-mail dei destinatari", hint: "Una per riga: Nome <indirizzo@esempio.it>. Usa «Dalla rubrica» per sceglierli." },
      { id: "epc_lettera", t: "area", rows: 3, label: "Per conoscenza (e p.c.) nella lettera", suggerimenti: COMITATI_SV, suggerimentiTitolo: "Aggiungi un altro Comitato territoriale", hint: "Una riga per voce" },
      { id: "epc_email", t: "area", rows: 2, label: "E-mail per conoscenza", hint: "Una per riga. La casella del Comitato riceve sempre una copia." }] },
    { title: "3. Oggetto e testo", fields: [
      { id: "oggetto", t: "area", rows: 2, label: "Oggetto", req: true },
      { id: "testo", t: "area", rows: 14, label: "Testo della lettera", req: true, hint: "Un paragrafo per riga; le righe che iniziano con «- » diventano un elenco puntato" },
      { id: "allegati_elenco", t: "area", rows: 3, label: "Elenco degli allegati citati nella lettera", hint: "Uno per riga" }] },
    { title: "4. Pratica collegata e invio", fields: [
      { id: "pratica", t: "text", label: "N. della pratica collegata", hint: "Es. SEG-2026-0007: la comunicazione compare nello storico della pratica e ne riceve le risposte" },
      { id: "tabella", t: "check1", label: "Tabella riassuntiva", text: "Inserisci nella lettera e nell'e-mail la tabella con numero, data di ricezione, data di inoltro e posizione della segnalazione" },
      { id: "allegato_pratica", t: "check1", label: "Scheda della pratica", text: "Allega la scheda della segnalazione in PDF (con foto e mappa, senza le annotazioni interne)" },
      { id: "dati_cittadino", t: "check1", label: "Dati del cittadino", text: "Nella scheda allegata mostra nome e recapiti di chi ha segnalato (altrimenti restano riservati)" },
      { id: "modo", t: "radio", label: "Modo di invio", opts: ["E-mail dal Gestionale", "PEC (esportazione .eml)"] },
      { id: "mittente", t: "text", label: "Casella da cui parte la PEC", hint: "Solo per l'esportazione .eml, es. la PEC del Coordinatore delegato" }] },
  ],
  riservato: null,
};

/* ---------------- Patto di collaborazione (proposta al Comune per la cura dei beni comuni) ----------------
   Il Word si genera sul modello del patto inviato il 24/08/2026 (assets/Modello_patto_collaborazione.docx). */
const SOSTEGNI = ["utilizzo spazi comunali", "fornitura beni strumentali/materiali di consumo", "formazione", "affiancamento del personale comunale", "altro"];
const QUALITA_DEF = "«PATTO_RIF»";
const CF_DEF = "«PATTO_CF»";
const FINALITA_DEF = "La presente proposta di Patto è funzionale alla partecipazione all'Avviso Pubblico per la presentazione di proposte di collaborazione presso lo sportello URP – Beni Comuni, per la cura, gestione o rigenerazione dei beni comuni, pubblicato dal «COMUNE_DI».";
/* le sezioni da 1 a 7 seguono il Word, nello stesso ordine e con le stesse voci; la 8 e la 9 restano nell'archivio del Comitato */
FORMS.patto = {
  group: "interno", stati: "patto", prefix: "PAT", subjectField: "titolo", short: "Patto di collaborazione",
  name: "Patto di collaborazione", file: "Patto-di-collaborazione", title: "PROPOSTA DI COLLABORAZIONE PER LA CURA, RIGENERAZIONE E GESTIONE CONDIVISA DEI BENI COMUNI",
  subtitle: "«PATTO_DEST»",
  box: { title: "Come si usa", lines: [
    "Le sezioni da 1 a 7 sono quelle del modulo del Comune, nello stesso ordine: il pulsante «Patto in Word» le stampa sul modello già inviato.",
    "Nei testi lunghi ogni riga diventa un paragrafo; una riga breve che finisce con «:» esce in grassetto (es. «Giardino della Luna:»); una riga che inizia con «-» diventa una voce di elenco.",
    "Un patto già scritto in Word o PDF si carica con «Importa un documento»: le voci riconosciute si compilano da sole.",
    "Il patto lo firma solo il Coordinatore proponente scelto all'inizio (sezione 1), con la propria firma grafica.",
    "Il patto si propone dopo l'approvazione del Consiglio Direttivo; i lavori pratici dei volontari si svolgono solo dopo la sottoscrizione con il Comune, che copre l'assicurazione."] },
  sections: [
    { title: "1. Il sottoscritto", fields: [
      { id: "prop_formula", t: "radio", label: "Formula", opts: ["Il sottoscritto", "La sottoscritta"], def: "Il sottoscritto" },
      { id: "prop_nome", t: "text", label: "Coordinatore proponente (nome e cognome)", req: true, hint: "Il patto lo propone e lo firma uno solo dei Coordinatori: scegli chi." },
      { id: "prop_nascita_luogo", t: "text", label: "Nato/a a", hint: "Comune (provincia), es. Ceva (CN)" },
      { id: "prop_nascita_data", t: "date", label: "Data di nascita" },
      { id: "prop_residenza", t: "text", label: "Residente a", hint: "Comune (provincia), via e numero – CAP" },
      { id: "prop_email", t: "email", label: "Indirizzo di posta elettronica" },
      { id: "prop_tel", t: "text", label: "Cell." }] },
    { title: "2. In qualità di", fields: [
      { id: "prop_qualita", t: "area", rows: 2, label: "In qualità di", req: true, def: QUALITA_DEF },
      { id: "cf", t: "area", rows: 2, label: "Codice fiscale / Partita IVA", def: CF_DEF },
      { id: "sede_comune", t: "text", label: "Con sede a", def: "«COMUNE»" },
      { id: "sede_cap", t: "text", label: "CAP", def: "17100" },
      { id: "sede_indirizzo", t: "text", label: "In via", def: "«PATTO_SEDE»" },
      { id: "sede_email", t: "email", label: "Indirizzo di posta elettronica", def: "«EMAIL»" }] },
    { title: "3. Considerato l'avviso pubblico – Manifesta – Propone", fields: [
      { t: "info", label: "Considerato l'avviso pubblico", text: "che indica a titolo esemplificativo i beni comuni come segue: beni materiali (spazi pubblici come aiuole, aree verdi in generale, aree scolastiche, edifici, portici etc.); beni immateriali (inclusione e coesione sociale, cultura, sostenibilità ambientale, riuso, alfabetizzazione informatica etc.). MANIFESTA il proprio interesse a partecipare all'Avviso pubblico e" },
      { id: "premessa", t: "area", rows: 5, label: "PROPONE", req: true, hint: "Inizia con «il seguente patto di collaborazione, relativo a…»" }] },
    { title: "4. Il patto", fields: [
      { id: "beni", t: "area", rows: 6, label: "Bene materiale o bene immateriale (specificare)", req: true },
      { id: "localizzazione", t: "area", rows: 2, label: "Localizzazione dell'area", req: true },
      { id: "obiettivi", t: "area", rows: 5, label: "Obiettivi della proposta", req: true },
      { id: "attivita", t: "area", rows: 10, label: "Attività che si intendono realizzare", req: true },
      { id: "cittadini", t: "area", rows: 2, label: "Cittadini attivi coinvolti", req: true },
      { id: "durata", t: "text", label: "Durata del patto", req: true, hint: "es. 12 mesi" }] },
    { title: "5. Risorse e sostegno", fields: [
      { id: "risorse", t: "area", rows: 3, label: "Risorse che il proponente intende mettere a disposizione", req: true },
      { id: "sostegno", t: "check", label: "Forme di sostegno richieste al Comune", opts: SOSTEGNI },
      { id: "sostegno_det", t: "area", rows: 2, label: "Specificare" }] },
    { title: "6. Avviso di riferimento", fields: [
      { id: "finalita", t: "area", rows: 3, label: "La presente proposta di Patto è funzionale a…", def: FINALITA_DEF }] },
    { title: "7. Luogo, data e firma", fields: [
      { id: "luogo_firma", t: "text", label: "Luogo", def: "«COMUNE»" },
      { id: "data_proposta", t: "date", label: "Data (li)", req: true, today: true },
      { t: "info", label: "In fede (firma del proponente)", text: "Il patto lo firma una sola persona: il Coordinatore proponente indicato nella sezione 1. Dopo aver salvato, lui firma con «Firma il documento» nel riquadro «Firma del proponente»; la firma grafica entra nel Word e nel PDF." },
      { t: "info", label: "Dati personali", text: "I dati personali del proponente servono solo alla presentazione del patto al Comune e sono accessibili ai soli incaricati del Comitato." }] },
    { title: "8. Dati per l'archivio del Comitato (non vanno nel Word)", fields: [
      { id: "titolo", t: "text", label: "Titolo breve del patto", req: true, hint: "es. Manutenzione degli arredi del parco giochi" },
      { id: "numero", t: "text", label: "Patto n.", hint: "es. 1/2026" },
      { id: "zona", t: "check", label: "Zona interessata", other: true, opts: ZONE_BREVI },
      { id: "posizione", t: "geo", label: "Punto sulla mappa", hint: "Facoltativo: il luogo principale del patto." },
      { id: "scheda_n", t: "text", label: "Scheda progetto collegata", hint: "es. SCH-2026-0001 (se esiste)" },
      IMP_FILE] },
    { title: "9. Approvazione, invio ed esito", fields: [
      { id: "appr_data", t: "date", label: "Approvato dal Consiglio Direttivo nella seduta del" }, { id: "appr_verbale", t: "text", label: "Verbale n." },
      { id: "invio_data", t: "date", label: "Inviato al Comune il" },
      { id: "invio_modo", t: "text", label: "Mezzo di invio", hint: "es. PEC del Comitato a «PEC_COMUNE»" },
      { id: "invio_oggetto", t: "text", label: "Oggetto del messaggio PEC" },
      { id: "prot_comune", t: "text", label: "Protocollo del Comune" },
      { id: "esito", t: "radio", label: "Esito", opts: ["In attesa di riscontro", "Da integrare", "Sottoscritto", "Non accolto"] },
      { id: "firma_data", t: "date", label: "Sottoscritto con il Comune il", showIf: ["esito", "Sottoscritto"] },
      { id: "scadenza", t: "date", label: "Scadenza del patto", showIf: ["esito", "Sottoscritto"] },
      { id: "esito_note", t: "area", rows: 2, label: "Note sull'esito" },
      IMP_TESTO] },
  ],
  riservato: null,
};
/* anche la scheda progetto si può importare da un file */
FORMS.scheda.sections[0].fields.push(IMP_FILE);
FORMS.scheda.sections[FORMS.scheda.sections.length - 1].fields.push(IMP_TESTO);
Object.keys(FORMS).forEach(k => { FORMS[k].key = k; });
const ORDER = { cittadini: ["segnalazione", "proposte", "rifiuti", "adesione", "albo"], interno: ["verbale_assemblea", "verbale_direttivo", "verbale_tavolo", "scheda", "patto"], uscita: ["comunicazione"] };
const STATI = {
  cittadini: ["Nuovo", "In lavorazione", "Accettato", "Inoltrato al Comune / ente", "Respinto", "Chiuso"],
  interno: ["Bozza", "Approvato", "Archiviato"],
  patto: ["Bozza", "Approvato dal Direttivo", "Inviato al Comune", "Sottoscritto", "Concluso", "Non accolto", "Archiviato"],
  comunicazione: ["Bozza", "Approvato", "Esportata per PEC", "Inviata", "Consegnata", "Riscontrata", "Archiviata"] };
if (typeof module !== "undefined") module.exports = { FORMS, ORDER, STATI, ZONE, ZONE_BREVI, EMAIL, MAPPA };

;/* 2.11 – MARCHIO: nome, logo, territorio e recapiti del Comitato.
   Il codice dell'app è pubblico e neutro: questi dati NON stanno nel codice ma nell'archivio del Comitato
   (file «marchio» importato dai Coordinatori). L'app li riceve dopo l'accesso con la chiave e li conserva sul dispositivo.
   Nei testi dei moduli i dati compaiono come segnaposto «NOME» che si sostituiscono qui. */
var MARCHIO_BASE = {
  ver: "", nome: "Comitato di quartiere", breve: "Comitato", etichetta: "Comitato", territorio: "", territorioEsteso: "", intestazione: [], citta: "", cap: "", nomeMedio: "Comitato di quartiere", nomeEsteso: "Comitato di quartiere",
  comune: "", comuneDi: "il Comune", email: "", pec: "", sede: [], sedeBreve: "la sede del Comitato", luogoSedute: "", sportello: "",
  punto: "il punto di ascolto del Comitato", zone: [], zoneBrevi: [], comitatiVicini: [], tavoliBase: [], mappa: { centro: [41.9, 12.5], zoom: 6 },
  confini: null, logo: "", logoBianco: "", logoSide: "", logoCarta: "", logoPdf: "", stemma: "", crest: "", pattoRif: "", pattoDest: "", pattoSede: "", privacyTitolare: "",
  esempioLuogo: "via Roma 1", esempioStrada: "strada comunale", appCittadino: "", appDirettivo: "", gestionale: ""
};
var MARCHIO = Object.assign({}, MARCHIO_BASE);
var MARCHIO_SEGNAPOSTO = [];          // [oggetto, chiave, testo con «…»] raccolti una volta
const MARCHIO_TOK = {
  NOME: m => m.nome, BREVE: m => m.breve, NOME_MEDIO: m => m.nomeMedio, NOME_ESTESO: m => m.nomeEsteso, TERRITORIO: m => m.territorio,
  COMUNE: m => m.comune || "il Comune", COMUNE_DI: m => m.comuneDi, EMAIL: m => m.email || "l'indirizzo e-mail del Comitato", PEC: m => m.pec,
  PUNTO: m => m.punto, PATTO_CF: m => m.pattoCf, PEC_COMUNE: m => m.pecComune || "la PEC del Comune", SEDE: m => (m.sede || []).join(", "), SEDE_BREVE: m => m.sedeBreve, PATTO_RIF: m => m.pattoRif, PATTO_DEST: m => m.pattoDest, PATTO_SEDE: m => m.pattoSede
};
function marchioTesto(s) { return String(s).replace(/«([A-Z_]+)»/g, (x, k) => MARCHIO_TOK[k] ? String(MARCHIO_TOK[k](MARCHIO) || "") : x); }
function marchioRaccogli(o, viste) {
  viste = viste || new Set(); if (!o || typeof o !== "object" || viste.has(o)) return; viste.add(o);
  for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === "string" && v.indexOf("«") >= 0) MARCHIO_SEGNAPOSTO.push([o, k, v]); else if (v && typeof v === "object") marchioRaccogli(v, viste); }
}
/* riempie gli elenchi condivisi senza cambiarne il riferimento (ZONE, ZONE_BREVI, COMITATI_SV, MAPPA) */
function marchioElenco(dest, src) { if (Array.isArray(dest)) dest.splice(0, dest.length, ...(src || [])); }
function marchioApplica(m) {
  Object.keys(MARCHIO).forEach(k => delete MARCHIO[k]);
  Object.assign(MARCHIO, MARCHIO_BASE, m || {});
  if (typeof ZONE !== "undefined") marchioElenco(ZONE, MARCHIO.zone);
  if (typeof ZONE_BREVI !== "undefined") marchioElenco(ZONE_BREVI, MARCHIO.zoneBrevi);
  if (typeof COMITATI_SV !== "undefined") marchioElenco(COMITATI_SV, MARCHIO.comitatiVicini);
  if (typeof MAPPA !== "undefined" && MARCHIO.mappa) { MAPPA.centro = MARCHIO.mappa.centro; MAPPA.zoom = MARCHIO.mappa.zoom; }
  if (typeof CONFINI_SET === "function") CONFINI_SET(MARCHIO.confini);
  if (!MARCHIO_SEGNAPOSTO.length && typeof FORMS !== "undefined") marchioRaccogli(FORMS);
  MARCHIO_SEGNAPOSTO.forEach(([o, k, t]) => { o[k] = marchioTesto(t); });
  return MARCHIO;
}
const marchioPresente = () => !!(MARCHIO && MARCHIO.ver);
