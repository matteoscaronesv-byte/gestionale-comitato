/*! ver-app:202612311200 */
"use strict";
(function () {
  const { $, el, toast, fmtDate, slug, b64ToBytes } = UI;
  const POLL_MS = window.DEMO_POLL_MS || 60 * 1000;           // con il numero di revisione un controllo costa pochissimo

  /* ============================================================ archivio locale (IndexedDB) */
  const DB = {
    _db: null,
    open() {
      if (this._db) return Promise.resolve(this._db);
      return new Promise((res, rej) => {
        const r = indexedDB.open("gestionale-comitato", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("kv");
        r.onsuccess = () => { this._db = r.result; res(this._db); };
        r.onerror = () => rej(r.error);
      });
    },
    async tx(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction("kv", mode); const s = t.objectStore("kv"); const out = fn(s); t.oncomplete = () => res(out instanceof IDBRequest ? out.result : out); t.onerror = () => rej(t.error); }); },
    get(k) { return this.tx("readonly", s => s.get(k)); },
    set(k, v) { return this.tx("readwrite", s => s.put(v, k)); },
    del(k) { return this.tx("readwrite", s => s.delete(k)); },
    keys() { return this.tx("readonly", s => s.getAllKeys()); },
  };

  if (window.DEMO_MEMDB) { const m = new Map(); Object.assign(DB, { open: async () => null, get: async k => { const v = m.get(k); return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }, set: async (k, v) => { m.set(k, JSON.parse(JSON.stringify(v))); }, del: async k => { m.delete(k); }, keys: async () => [...m.keys()] }); }

  /* ============================================================ stato */
  let S = { settings: {}, items: [], outbox: [], seen: [], lastSync: null, online: navigator.onLine, view: "cittadini", filters: { type: "", stato: "", q: "", origine: "" }, lists: [] };
  let pollTimer = null, syncing = false, PRIV = null, EVT = null, TES = null, TAV = null, CONS = null, DOCW = null, MSG = null;

  async function loadState() {
    S.settings = (await DB.get("settings")) || (window.DEMO_SETTINGS ? JSON.parse(JSON.stringify(window.DEMO_SETTINGS)) : {});
    S.items = (await DB.get("items")) || [];
    S.outbox = (await DB.get("outbox")) || [];
    S.seen = (await DB.get("seen")) || [];
    S.lastSync = (await DB.get("lastSync")) || null; S.rev = (await DB.get("rev")) || null;
    S.notifiche = (await DB.get("notifiche")) || []; S.notifSeen = (await DB.get("notifSeen")) || ""; S.notifPush = (await DB.get("notifPush")) || "";
    S.rubrica = (await DB.get("rubrica")) || [];
  }
  const saveOutbox = () => DB.set("outbox", S.outbox);

  /* ============================================================ API */
  /* 2.26 le letture d'apertura arrivano in una richiesta sola; la stessa lettura chiesta due volte parte una volta sola; gli elenchi già scaricati si riusano per qualche minuto */
  const PRONTE = new Map(), INVOLO = new Map(), ELENCHI = { prg_list: 1, reg_elenco: 1, appunti_list: 1, doc_elenco: 1 };
  async function api(action, body = {}, timeout = 90000) {
    const lett = LETTURE.has(action), k = action + JSON.stringify(body), p = PRONTE.get(k); if (p) { if (Date.now() - p.t < p.ms) { if (p.una) PRONTE.delete(k); return JSON.parse(p.j); } PRONTE.delete(k); }
    if (!lett) PRONTE.clear(); else if (INVOLO.has(k)) return INVOLO.get(k);
    const w = chiama(action, body, timeout).then(j => { if (ELENCHI[action]) PRONTE.set(k, { j: JSON.stringify(j), t: Date.now(), ms: 180000 }); if (!lett) PRONTE.clear(); return j; });
    if (lett) { INVOLO.set(k, w); const via = () => INVOLO.delete(k); w.then(via, via); } return w;
  }
  let senzaInsieme = false;
  async function insieme(az) {
    if (senzaInsieme) return null; let j; try { j = await chiama("insieme", { azioni: az }, 60000); } catch (e) { if (/non riconosciuta/i.test(e.message)) { senzaInsieme = true; return null; } throw e; }
    az.forEach((a, i) => { const r = (j.esiti || [])[i]; if (!r || !r.ok) return; const d = { ...a }; delete d.action; PRONTE.set(a.action + JSON.stringify(d), { j: JSON.stringify(r), t: Date.now(), ms: ELENCHI[a.action] ? 180000 : 15000, una: !ELENCHI[a.action] }); }); return j;
  }
  async function chiama(action, body = {}, timeout = 90000) {
    if (!S.settings.api || !S.settings.key) throw new Error("Collegamento all'archivio non configurato.");
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), timeout);
    try {
      const r = await fetch(S.settings.api, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action, key: S.settings.key, ...body }), signal: ctl.signal, redirect: "follow" });
      const j = await r.json();
      if (!LETTURE.has(action)) svuotaMC();                       // 2.10: dopo una scrittura le pagine si rileggono
      if (!j.ok && j.istruzioni) { PRIV && PRIV.istruzioni(j.istruzioni); const e = new Error(j.error); e.server = true; e.istr = true; throw e; }
      if (!j.ok && !j.conflict) { const e = new Error(j.error || "Errore dell'archivio"); e.server = true; e.forbidden = !!j.forbidden; throw e; }
      return j;
    } catch (e) {
      if (!e.server) { const x = new Error("Archivio non raggiungibile (" + (e.name === "AbortError" ? "tempo scaduto" : "connessione assente") + ")."); x.network = true; throw x; }
      throw e;
    } finally { clearTimeout(tm); }
  }
  const connected = () => !!(S.settings.api && S.settings.key);
  /* 2.11 – marchio del Comitato: arriva dall'archivio (il codice dell'app è pubblico e neutro) */
  /* moduli cartacei vuoti: dallo schema già completato con i dati del Comitato (prima era un file fisso) */
  function cartaM() {
    const K = ["id", "t", "label", "text", "hint", "req", "opts", "other", "vertical", "rows", "cols", "showIf", "fields", "items", "min"];
    const pul = (f) => { const o = {}; K.forEach(k => { if (f[k] !== undefined) o[k] = k === "fields" && Array.isArray(f[k]) ? f[k].map(x => typeof x === "string" ? x : pul(x)) : f[k]; }); return o; };
    const mod = {}; ["segnalazione", "proposte", "rifiuti", "adesione", "albo"].forEach(t => { const F = FORMS[t]; if (!F) return;
      mod[t] = { tipo: t, title: F.title, subtitle: F.subtitle || "", prefix: F.prefix || "", box: F.box || null, intro: F.intro || "", sections: (F.sections || []).map(s => ({ title: s.title, text: s.text || "", fields: (s.fields || []).map(pul) })), riservato: (F.riservato || []).map(pul) }; });
    mod.esterno = JSON.parse(JSON.stringify(CARTA.ESTERNO).replace(/«PUNTO»/g, () => JSON.stringify(String(MARCHIO.punto || "la sede del Comitato")).slice(1, -1)).replace(/«EMAIL»/g, () => JSON.stringify(String(MARCHIO.email || "")).slice(1, -1)));
    return { email: MARCHIO.email, logo: MARCHIO.logoCarta || MARCHIO.logo || "", nome: MARCHIO.nome, nomeEsteso: MARCHIO.nomeEsteso, etichetta: MARCHIO.etichetta, territorio: MARCHIO.territorio, territorioEsteso: MARCHIO.territorioEsteso, moduli: mod };
  }
  function marchioUsa(m) {
    marchioApplica(m);
    LOGO_DATA = MARCHIO.logo || ""; LOGO_SIDE = MARCHIO.logoAppGestionale || MARCHIO.logoSide || MARCHIO.logo || "";   // 2.11.5 logo «App Gestionale»
    LOGO_PDF = MARCHIO.logoPdf || ""; LOGO_CREST = MARCHIO.crest || "";
    LOGO_STEMMA = MARCHIO.stemma || MARCHIO.crest || ""; LOGO_BIANCO = MARCHIO.logoBianco || "";
    const img = (sel, src) => { const x = document.querySelector(sel); if (x) { x.src = src || ""; x.hidden = !src; } };
    img("#logo", LOGO_DATA); img("#foot-logo", LOGO_CREST); img("#slogo", LOGO_SIDE); img("#mlogo", LOGO_STEMMA);
    const tx = (sel, t) => document.querySelectorAll(sel).forEach(x => { x.textContent = t; });
    tx(".brand-k", MARCHIO.etichetta || "Comitato"); tx(".brand-q", MARCHIO.territorioEsteso || MARCHIO.territorio || ""); tx(".brand-b", (MARCHIO.breve || "Comitato").replace(/^Comitato\s+/i, ""));
    const sl = document.querySelector("#slogo"); if (sl) sl.alt = "Logo del " + MARCHIO.nomeEsteso;
    document.querySelectorAll(".side-brand .app-tag").forEach(x => { x.style.display = MARCHIO.logoAppGestionale ? "none" : ""; });   // il logo «App Gestionale» lo dice già
    document.title = "Gestionale" + (marchioPresente() ? " – " + MARCHIO.breve : " del Comitato");
  }
  async function marchioAggiorna(ver) {
    if (!connected() || (ver && ver === MARCHIO.ver)) return false;
    try { const r = await api("marchio"); if (!r.marchio) return false; await DB.set("marchio", r.marchio); marchioUsa(r.marchio); return true; } catch (e) { return false; }
  }
  /* modelli Word di lettera e patto: pesanti, si scaricano solo quando servono e restano sul dispositivo */
  async function modelliMarchio() {
    if (LETTERA_DOCX && PATTO_DOCX && LETTERA_IMG) return;
    let c = null; try { c = await DB.get("marchioModelli"); } catch (e) { }
    if (!c || c.ver !== MARCHIO.ver) {
      if (!connected()) throw new Error("Per il primo uso dei modelli Word serve la rete.");
      const [l, p, i] = await Promise.all(["lettera", "patto", "letteraImg"].map(k => api("marchio_file", { k }).then(r => r.dati)));
      if (!l) throw new Error("I modelli del Comitato non sono ancora nell'archivio: un Coordinatore li importa da Impostazioni › Dati del Comitato.");
      c = { ver: MARCHIO.ver, l, p, i }; try { await DB.set("marchioModelli", c); } catch (e) { }
    }
    LETTERA_DOCX = c.l; PATTO_DOCX = c.p; LETTERA_IMG = c.i || {};
  }
  /* 2.14 modelli «lettera» e «relazione» dei documenti su carta intestata: si tengono sul dispositivo solo quando ci sono tutti e due */
  async function modelliDocumenti() {
    await modelliMarchio(); if (CARTAINT.pronto("relazione")) return;
    let c = null; try { c = await DB.get("marchioDocumenti2"); } catch (e) { }
    if (!c || c.ver !== MARCHIO.ver) { const [l, r] = await Promise.all(["docLettera", "docRelazione"].map(k => api("marchio_file", { k }).then(x => x.dati, () => null))); c = { ver: MARCHIO.ver, l, r }; if (l && r) try { await DB.set("marchioDocumenti2", c); } catch (e) { } }
    CARTAINT.carica(c.l, c.r);
  }
  /* 2.10 – apertura veloce delle pagine Consiglio Direttivo, Tavoli tematici, Albo-aderenti-tessere e Avvisi.
     La risposta resta in memoria (e nel dispositivo) finché l'archivio non cambia: stessa revisione → la pagina si apre subito,
     senza chiedere nulla all'archivio. Ogni scrittura svuota la memoria; dopo la sincronizzazione le pagine si preparano in sottofondo. */
  const LETTURE = new Set(["list", "get", "file", "whoami", "notifiche", "ass_elenco", "vol_patti", "tavoli_list", "dir_componenti", "mdir_list", "tessere_elenco", "avvisi_list", "prg_rel", "msg_citt_list", "tavolo_cerca", "ops", "firma_info", "tessera_mia", "tessera_verifica", "rubrica", "dump", "appunti_list", "appunto_leggi", "appunto_pdf", "doc_elenco", "doc_apri", "ocr_testo", "com_esporta", "avvisi_config", "insieme", "evt_stato", "marchio", "marchio_file", "privacy_istruzioni", "privacy_stato", "cestino", "vol_riepilogo", "vol_attivita", "avviso_foto", "cr_foto", "cr_fonti", "pc_list", "pc_file", "prg_list", "prg_leggi", "prg_file", "prg_arch", "reg_elenco", "reg_file"]);
  let MC = null, mcT = 0;
  const mcChiave = (a, b) => a + (b && Object.keys(b).length ? JSON.stringify(b) : "");
  async function mcCarica() { if (!MC) { try { MC = (await DB.get("apiCache")) || {}; } catch (e) { MC = {}; } } return MC; }
  function mcSalva() { clearTimeout(mcT); mcT = setTimeout(() => { try { DB.set("apiCache", MC || {}); } catch (e) { } }, 400); }
  function svuotaMC() { MC = {}; mcSalva(); }
  const VISTE = { tavoli_list: ["tavoli", "direttivo"], dir_componenti: ["direttivo"], mdir_list: ["direttivo"], tessere_elenco: ["tessere"], avvisi_list: ["avvisi", "volontari"] };
  async function rinfresca(action, body, k, c) {
    const rv = S.rev; let d; try { d = await api(action, body); } catch (e) { return; } const io = S.settings.operatore?.nome || ""; if (c.op !== io || MC[k] !== c) return;
    const uguali = JSON.stringify(d) === JSON.stringify(c.data); MC[k] = { rev: rv, op: io, data: d, t: Date.now() }; mcSalva(); if (uguali) return; if (action === "tavoli_list") opzTavoli(d.tavoli);
    const a = document.activeElement; if (!VISTE[action].includes(S.view) || document.querySelector(".sheet-bg,.mp-bg,.scx,.dcw-ed,.prj-ov,.rlp,#tv-prj") || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
    const y = window.scrollY; await renderHome(); window.scrollTo(0, y);
  }
  async function apiC(action, body = {}, opt = {}) {
    await mcCarica();
    const k = mcChiave(action, body), c = MC[k], io = S.settings.operatore?.nome || "";
    if (c && !opt.forza && c.op === io && S.rev && c.rev === S.rev) return c.data;
    if (c && !opt.forza && c.op === io && VISTE[action]) { rinfresca(action, body, k, c); return c.data; }      // 2.26 la pagina si apre subito con i dati che ci sono e si aggiorna da sola
    const d = await api(action, body);
    MC[k] = { rev: S.rev, op: io, data: d, t: Date.now() }; mcSalva();
    if (action === "tavoli_list") opzTavoli(d.tavoli);
    return d;
  }
  /* 2.10.1: nel resoconto e nella scheda progetto il Tavolo si sceglie tra quelli istituiti; «Altro» resta per proporne uno nuovo */
  function opzTavoli(T) {
    try {
      const nomi = (T || []).slice().sort((a, b) => (a.stato === "Chiuso") - (b.stato === "Chiuso")).map(t => t.nome).filter((n, i, a) => n && a.indexOf(n) === i);
      if (!nomi.length) return;
      const campo = (tp, id) => FORMS[tp].sections.flatMap(x => x.fields || []).find(f => f.id === id);
      campo("verbale_tavolo", "tavolo").opts = nomi.concat(["Altro"]);
      const al = campo("verbale_tavolo", "tavolo_altro"); al.label = "Nuovo Tavolo (non ancora istituito)"; al.hint = "Al salvataggio i Coordinatori ricevono la richiesta di istituirlo con delibera del Direttivo.";
      campo("scheda", "tavolo").opts = nomi;
    } catch (e) { }
  }
  mcCarica().then(() => { const c = Object.values(MC || {}).find(x => x && x.data && x.data.tavoli); if (c) opzTavoli(c.data.tavoli); });
  /* letture da preparare dopo la sincronizzazione (solo Direttivo; tessere ed elenco operatori solo ai Coordinatori) */
  let preT = 0;
  function preparaPagine() {
    clearTimeout(preT);
    preT = setTimeout(async () => {
      const op = S.settings.operatore, pm = (op && op.permessi) || {}; if (!connected() || !op || pm.ente || pm.comune) return;
      const L = ["dir_componenti", "tavoli_list", "mdir_list", "avvisi_list", "tessere_elenco"].concat(pm.coordinatore ? ["ops"] : []);
      const mancano = L.filter(a => { const c = (MC || {})[a]; return !(c && c.op === op.nome && c.rev === S.rev); });
      try { await mcCarica(); if (mancano.length) await insieme([{ action: "msg_citt_list" }].concat(mancano.map(a => ({ action: a })), [{ action: "prg_list", tavolo: "" }, { action: "reg_elenco" }, { action: "appunti_list" }])); } catch (e) { return; }
      try { await MSG.carica(); } catch (e) { if (e.network) return; }
      for (const a of L) { if (syncing) return; const c = (MC || {})[a]; if (c && c.op === op.nome && c.rev === S.rev) continue; try { const d = await api(a); MC[a] = { rev: S.rev, op: op.nome, data: d, t: Date.now() }; mcSalva(); if (a === "tavoli_list") opzTavoli(d.tavoli); } catch (e) { if (e.network) return; } }
    }, 700);
  }

  /* ============================================================ sincronizzazione */
  /* Sincronizzazione: prima si inviano le modifiche in coda, poi si chiede l'elenco solo se l'archivio è cambiato
     (numero di revisione). Le richieste arrivate durante una sincronizzazione vengono eseguite subito dopo. */
  let syncAgain = null;
  async function sync(opts = {}) {
    if (!connected()) return;
    if (syncing) { syncAgain = { quiet: (syncAgain ? syncAgain.quiet : true) && !!opts.quiet, keepView: (syncAgain ? syncAgain.keepView : true) && !!opts.keepView, full: !!opts.full || !!(syncAgain && syncAgain.full) }; return; }
    syncing = true; if (!opts.quiet) status("Sincronizzazione…");
    try {
      const inviati = await flushOutbox();
      const r = await withRetry(() => api("list", { rev: opts.full || inviati ? undefined : S.rev }, 60000), opts.quiet ? 1 : 2);
      if (r.operatore && JSON.stringify(r.operatore) !== JSON.stringify(S.settings.operatore)) { S.settings.operatore = r.operatore; await DB.set("settings", S.settings); }
      if (r.coordinatori && JSON.stringify(r.coordinatori) !== JSON.stringify(S.settings.coordinatori)) { S.settings.coordinatori = r.coordinatori; await DB.set("settings", S.settings); }
      if (r.assegnabili && JSON.stringify(r.assegnabili) !== JSON.stringify(S.settings.assegnabili)) { S.settings.assegnabili = r.assegnabili; await DB.set("settings", S.settings); }
      if (r.marchioVer !== undefined && r.marchioVer !== MARCHIO.ver) { if (await marchioAggiorna(r.marchioVer)) { LETTERA_DOCX = PATTO_DOCX = LETTERA_IMG = null; } }
      if (window.ICONE_APP) window.ICONE_APP(S.settings.api);
      S.lastSync = new Date().toISOString(); DB.set("lastSync", S.lastSync); S.online = true; preparaPagine();
      const pv = JSON.stringify(r.privacy || null), cambiata = pv !== JSON.stringify(S.privacy || null); S.privacy = r.privacy || null;
      if (cambiata && r.unchanged && S.view === "cittadini" && !opts.keepView) renderCurrent();
      if (!r.unchanged) {
        S.items = r.items; S.rev = r.rev; await DB.set("items", S.items); DB.set("rev", S.rev);
        checkNew(opts.quiet);
        if (r.notifiche) onNotifiche(r.notifiche);
        if (!opts.keepView && S.view !== "record" && S.view !== "settings") renderCurrent(); else mChrome();
      }
    } catch (e) {
      S.online = !e.network ? S.online : false;
      if (!opts.quiet && !e.istr) toast(e.message, "warn");
    } finally {
      syncing = false; status();
      if (syncAgain) { const o = syncAgain; syncAgain = null; setTimeout(() => sync(o), 50); }
    }
  }
  async function withRetry(fn, n) {
    for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (!e.network || i >= n) throw e; await new Promise(r => setTimeout(r, 1200 * (i + 1))); } }
  }

  async function flushOutbox() {
    let n = 0;
    for (let i = 0; i < S.outbox.length;) {
      const job = S.outbox[i];
      try { await withRetry(() => runJob(job), 1); n++; }
      catch (e) {
        if (e.network || e.istr) throw e;                          // rete assente o istruzioni da accettare: si riprova dopo
        job.tries = (job.tries || 0) + 1; job.err = e.message;
        if (e.forbidden || job.tries >= 3) {                       // errore dell'archivio ripetuto: il lavoro esce dalla coda, la copia resta sul dispositivo
          S.outbox.splice(i, 1); await saveOutbox();
          toast("Non inviato all'archivio: " + e.message + " La copia resta su questo dispositivo.", "warn");
        } else { await saveOutbox(); i++; }                         // si passa al successivo: un errore non blocca tutta la coda
      }
    }
    return n;
  }
  async function runJob(job) {
    {
      let r;
      if (job.op === "create") {
        r = await api("create", { payload: job.payload, origine: job.origine });
        const old = job.localId, id = r.id;
        const rec = await DB.get("rec:" + old);
        if (rec) { rec.id = id; rec.meta = { ...(rec.meta || {}), version: r.version, pending: false, stato: rec.meta?.stato === "Da sincronizzare" ? (FORMS[rec.type].group === "cittadini" ? "Nuovo" : "Bozza") : rec.meta?.stato };
          rec.atts = (rec.atts || []).map(a => ({ ...a, local: false })); await DB.set("rec:" + id, rec); await DB.del("rec:" + old); }
        S.outbox.slice(1).forEach(j => { if (j.id === old) { j.id = id; if (j.body) j.body.id = id; } });
        toast(`Documento sincronizzato: numero ${id}.`, "ok");
      } else if (job.op === "update") {
        r = await api("update", { ...job.body, conRecord: false });
        if (r.conflict) {
          S.outbox.shift(); await saveOutbox();
          await DB.set("conflict:" + job.body.id, job.body);
          toast(`Conflitto su ${job.body.id}: ${r.error} Le tue modifiche sono conservate: apri la pratica per decidere.`, "warn");
          return;
        }
        const rec = await DB.get("rec:" + job.body.id); if (rec) { rec.meta = { ...(rec.meta || {}), version: r.version, pending: false }; await DB.set("rec:" + job.body.id, rec); }
      } else if (job.op === "pdf") {
        await api("pdf", job.body);
      }
      S.outbox.shift(); await saveOutbox();
    }
  }

  /* 2.8.0: l'archivio restituisce con il salvataggio la voce dell'elenco, la pratica aggiornata e la revisione:
     niente seconda lettura della pratica e niente nuovo scaricamento dell'elenco. */
  async function applicaEsito(r, sigsDu, firmeImg) {
    if (!r) return null;
    if (r.item) {
      const i = S.items.findIndex(x => x.id === r.item.id);
      if (i >= 0) S.items[i] = r.item; else S.items.unshift(r.item);
      if (r.rev && r.rev_prima && String(S.rev) === String(r.rev_prima)) { S.rev = r.rev; DB.set("rev", S.rev); }   // nessun altro ha modificato nel frattempo
      await DB.set("items", S.items);
    }
    if (!r.record) return null;
    const rec = r.record; delete rec.sigData;
    rec.sigs = sigsDu || {}; if (firmeImg) rec.firmeImg = { ...(firmeImg || {}), ...(rec.firmeImg || {}) };
    await DB.set("rec:" + rec.id, rec);
    return rec;
  }
  async function queue(job) { S.outbox.push(job); await saveOutbox(); status(); }

  function checkNew(quiet) {
    const nuovi = S.items.filter(i => i.stato === "Nuovo" && !S.seen.includes(i.id));
    document.title = (S.items.filter(i => i.stato === "Nuovo").length ? `(${S.items.filter(i => i.stato === "Nuovo").length}) ` : "") + "Gestionale" + (marchioPresente() ? " – " + MARCHIO.breve : " del Comitato");
    if (nuovi.length) {
      const msg = nuovi.length === 1 ? `Nuovo modulo: ${nuovi[0].id} – ${FORMS[nuovi[0].type].short}` : `${nuovi.length} nuovi moduli dai cittadini`;
      showBanner(msg);
      S.seen = [...new Set([...S.seen, ...nuovi.map(i => i.id)])].slice(-2000); DB.set("seen", S.seen);
    }
  }
  /* ============================================================ notifiche (campanella)
     L'archivio scrive le novità (nuove pratiche, risposte e-mail, firme da apporre, ricevute PEC…) e il Gestionale
     le riceve con la sincronizzazione. Con il permesso del sistema compaiono anche come avviso del telefono o del PC. */
  const NIC = { nuova: "📥", risposta: "✉️", firma: "✍️", pec: "📨", inviata: "📤", errore: "⚠️", privacy: "🛡️", progetto: "📋", cittadino: "💬" };
  const nonLette = () => (S.notifiche || []).filter(n => n.t > (S.notifSeen || ""));
  function onNotifiche(list) {
    S.notifiche = list || []; DB.set("notifiche", S.notifiche);
    const max = S.notifiche.reduce((a, n) => n.t > a ? n.t : a, "");
    if (!S.notifPush) { S.notifPush = max; DB.set("notifPush", max); }              // primo collegamento: niente raffica di avvisi
    const nuove = S.notifiche.filter(n => n.t > S.notifPush);
    if (nuove.length) { S.notifPush = max; DB.set("notifPush", max); avvisoSistema(nuove); }
    bell();
  }
  async function avvisoSistema(nuove) {
    if (!S.settings.desktop || !("Notification" in window) || Notification.permission !== "granted") return;
    const body = nuove.length === 1 ? nuove[0].testo : nuove.slice(0, 3).map(n => "• " + n.testo.slice(0, 90)).join("\n") + (nuove.length > 3 ? `\n… e altre ${nuove.length - 3}` : "");
    const title = nuove.length === 1 ? "Gestionale del Comitato" : `Gestionale del Comitato – ${nuove.length} novità`;
    try { const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
      if (reg && reg.showNotification) await reg.showNotification(title, { body, tag: "ct-notifiche", icon: "icon-192.png", badge: "icon-192.png", data: { id: nuove[0].id } });
      else new Notification(title, { body }); } catch (e) { try { new Notification(title, { body }); } catch (x) { } }
  }
  function bell() {
    const n = nonLette().length;
    [["#bell-n", n], ["#mbell-n", n]].forEach(([sel, v]) => { const b = $(sel); if (b) { b.textContent = v > 99 ? "99+" : String(v); b.hidden = !v; } });
  }
  const quandoBreve = (iso) => { const d = new Date(iso); if (isNaN(d)) return ""; const oggi = new Date(); const s = d.toDateString() === oggi.toDateString();
    return s ? "oggi " + d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) : d.toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); };
  function apriMsg(id) { if (S.view === "record" && cur && cur.dirty && !confirmLeave()) return; cur = null; MSG.apri(id); S.view = "messaggi"; S.lastTab = "messaggi"; renderHome(); window.scrollTo(0, 0); }
  /* 2.19 una notifica di un progetto apre la sua pagina nel Tavolo */
  async function apriPrg(id) { if (S.view === "record" && cur && cur.dirty && !confirmLeave()) return; if (await TAV.apriProgetto(id)) { cur = null; S.view = "tavoli"; S.lastTab = "tavoli"; renderHome(); window.scrollTo(0, 0); } else openRecord(id); }
  function apriReg() { if (S.view === "record" && cur && cur.dirty && !confirmLeave()) return; cur = null; S.view = "interni"; S.lastTab = "interni"; renderHome(); window.scrollTo(0, 0); }
  function openNotifiche() {
    const close = () => sh.remove(), prima = S.notifSeen || "";
    const list = el("div", { class: "nt-list" });
    const its = S.notifiche || [];
    if (!its.length) list.append(el("p", { class: "muted" }, connected() ? "Nessuna novità per ora." : "Collegati all'archivio per ricevere le novità."));
    its.forEach(n => list.append(el("button", { type: "button", class: "nt-row" + (n.t > prima ? " new" : ""), onclick: () => { close(); if (n.tipo === "cittadino") apriMsg(n.id); else if (n.tipo === "progetto") apriPrg(n.id); else if (n.tipo === "regolamento") apriReg(); else if (n.id && (S.items.some(i => i.id === n.id))) openRecord(n.id); } },
      el("span", { class: "nt-ic" }, NIC[n.tipo] || "🔔"), el("span", { class: "nt-b" }, el("span", { class: "nt-t" }, n.testo), el("span", { class: "muted small" }, quandoBreve(n.t) + (n.id ? " · " + n.id : ""))))));
    const sh = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sh) close(); } }, el("div", { class: "sheet msheet wide-sheet", role: "dialog", "aria-label": "Notifiche" },
      el("div", { class: "msheet-h" }, el("b", {}, "🔔 Notifiche"), el("button", { type: "button", class: "mic-btn", "aria-label": "Chiudi", onclick: close }, ic("close"))),
      el("p", { class: "hint" }, "Le novità dell'archivio: nuove pratiche, risposte arrivate per e-mail, firme da apporre, ricevute PEC. Non arrivano più per e-mail."),
      list,
      !S.settings.desktop && "Notification" in window ? el("button", { type: "button", class: "btn small", onclick: async () => { S.settings.desktop = true; await DB.set("settings", S.settings); try { const p = await Notification.requestPermission(); toast(p === "granted" ? "Avvisi attivati su questo dispositivo." : "Il sistema non ha autorizzato gli avvisi: restano nella campanella.", p === "granted" ? "ok" : "warn"); } catch (e) { } close(); } }, "🔔 Avvisami anche con le notifiche del telefono o del PC") : null,
      el("button", { type: "button", class: "link", onclick: close }, "Chiudi")));
    document.body.append(sh);
    const max = its.reduce((a, n) => n.t > a ? n.t : a, prima);
    S.notifSeen = max; DB.set("notifSeen", max); bell();
  }
  function showBanner(msg) {
    const b = $("#banner"); b.innerHTML = "";
    b.append(el("span", {}, "🔔 " + msg), el("button", { class: "btn small", onclick: () => { b.hidden = true; S.view = "cittadini"; S.filters.stato = "Nuovo"; renderHome(); } }, "Vedi"), el("button", { class: "link small", onclick: () => b.hidden = true }, "Chiudi"));
    b.hidden = false;
  }

  function status(msg) {
    const st = $("#status"); if (!st) return;
    st.innerHTML = "";
    const on = connected() && S.online;
    st.append(...[el("span", { class: "dot " + (on ? "on" : "off"), title: on ? "Collegato all'archivio" : "Non collegato" }),
      el("span", {}, msg || (connected() ? (S.online ? "Collegato" : "Senza connessione") : "Solo su questo dispositivo")),
      S.outbox.length ? el("span", { class: "badge new", title: "Modifiche da inviare all'archivio" }, String(S.outbox.length)) : null,
      S.lastSync ? el("span", { class: "muted" }, " · aggiornato " + new Date(S.lastSync).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })) : null].filter(Boolean));
    mChrome(); bell();
    const uc = $("#ucard"); if (uc) { uc.innerHTML = ""; const o = S.settings.operatore; if (o) uc.append(el("span", { class: "av lg", style: "background:var(--acc)" }, iniziali(o.nome)), el("span", {}, el("b", {}, o.nome), el("small", {}, o.ruolo || "Operatore"))); if (!isEnte() && !permessi()?.comune) { uc.title = "La mia tessera"; uc.style.cursor = "pointer"; uc.onclick = () => TES && TES.mia(); } }
    sideNav();
    const op = $("#operatore"); if (op) op.textContent = S.settings.operatore ? S.settings.operatore.nome + (S.settings.operatore.ruolo ? " · " + S.settings.operatore.ruolo : "") + (S.settings.operatore.permessi && !S.settings.operatore.permessi.coordinatore && Object.values(S.settings.operatore.permessi.interni || {}).some(Boolean) ? " (autorizzato)" : "") : "";
  }

  /* ============================================================ pagina di accesso (2.5.1) */
  function renderAccesso() {
    if (document.getElementById("accesso")) return;
    const apiIn = el("input", { type: "url", id: "s_api", placeholder: "https://script.google.com/macros/s/…/exec", value: S.settings.api || "", autocomplete: "off" });
    const keyIn = el("input", { type: "password", id: "s_key", placeholder: "CT-…", autocomplete: "off" });
    const eye = el("button", { type: "button", class: "pga-occhio", "aria-label": "Mostra la chiave", onclick: () => { keyIn.type = keyIn.type === "password" ? "text" : "password"; eye.textContent = keyIn.type === "password" ? "Mostra" : "Nascondi"; } }, "Mostra");
    const entra = el("button", { type: "submit", class: "btn primary pga-entra", id: "s_connect" }, "Entra nel gestionale →");
    let box = null;
    const form = el("form", { class: "pga-form", onsubmit: async (ev) => {
      ev.preventDefault();
      const a = apiIn.value.trim(), k = keyIn.value.trim();
      if (!a) { toast("Manca l'indirizzo dell'archivio: lo ricevi dal Coordinatore insieme alla chiave.", "warn"); apiIn.focus(); return; }
      if (!k) { toast("Inserisci la tua chiave personale.", "warn"); keyIn.focus(); return; }
      S.settings.api = a; S.settings.key = k; entra.disabled = true;
      try {
        const r = await api("whoami"); S.settings.operatore = r.operatore; S.settings.foglio = r.foglio; S.settings.locale = false; S.settings.started = true;
        await DB.set("settings", S.settings); S.online = true; box.chiudi();
        toast("Collegato come " + r.operatore.nome + ".", "ok"); EVT.reset(); renderHome();
        if (r.istruzioni) PRIV.istruzioni(r.istruzioni); else sync(); startPoll(); EVT.avvia();
      } catch (e) { S.settings.key = ""; S.settings.operatore = null; toast(e.message, "warn"); }
      finally { entra.disabled = false; }
    } },
      el("h2", {}, "Accedi"),
      el("p", { class: "pga-lead" }, "Usa la chiave personale che ti hanno rilasciato i Coordinatori. È nominativa: non condividerla con nessuno, nemmeno con gli altri componenti del Direttivo."),
      S.settings.api ? el("details", {}, el("summary", {}, "Indirizzo dell'archivio"), el("p", { class: "pga-hint" }, "È già impostato: cambialo solo se te lo chiede un Coordinatore."), apiIn)
        : [el("label", { class: "pga-lab", for: "s_api" }, "Indirizzo dell'archivio"), apiIn, el("p", { class: "pga-hint" }, "Lo ricevi dal Coordinatore insieme alla chiave.")],
      el("label", { class: "pga-lab", for: "s_key" }, "Chiave personale"), el("div", { class: "pga-campo" }, keyIn, eye),
      el("p", { class: "pga-hint" }, "Chiave smarrita o telefono rubato? Avvisa subito un Coordinatore: la chiave viene disattivata e te ne rilascia una nuova. Resta salvata solo su questo dispositivo."),
      entra,
      el("div", { class: "pga-sep" }),
      creaAccesso.info(el, "Al primo accesso, e a ogni nuova versione, leggi e accetti le istruzioni per chi tratta i dati: finché non le accetti il gestionale resta bloccato."),
      el("button", { type: "button", class: "pga-locale", id: "s_locale", onclick: async () => {
        S.settings.api = ""; S.settings.key = ""; S.settings.operatore = null; S.settings.locale = true; S.settings.started = true;
        await DB.set("settings", S.settings); box.chiudi(); EVT.reset(); renderHome(); toast("Lavori solo su questo dispositivo. Per collegarti all'archivio vai in Impostazioni.", "ok");
      } }, "Lavora solo su questo dispositivo, senza archivio"));
    /* 2.11.6 logo «App Gestionale»: dall'archivio (anche prima di entrare), disegnato su tela e protetto */
    const LK = "gest_logo_acc", lgB = MARCHIO.logoAppGestionaleBianco || (!MARCHIO.logoAppGestionale && (() => { try { return localStorage.getItem(LK + "_b"); } catch (e) { return null; } })()) || "", lg0 = lgB || MARCHIO.logoAppGestionale || (() => { try { return localStorage.getItem(LK); } catch (e) { return null; } })();
    const tela = creaAccesso.logoProtetto(lg0, 250, 250), neutro = el("span", { class: "pga-neutro", "aria-hidden": "true" }), cornice = el("div", { class: "pga-logoapp" + (lg0 ? " on" : "") + (lgB ? " bi" : "") }, tela, neutro);
    neutro.innerHTML = '<svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/></svg>';
    const prendiLogo = async () => { const du = await creaAccesso.caricaLogo(apiIn.value, "gestionale", LK); if (du) { tela.disegna(du.bianco || du.logo); cornice.classList.add("on"); cornice.classList.toggle("bi", !!du.bianco); } };
    apiIn.addEventListener("change", prendiLogo); apiIn.addEventListener("blur", prendiLogo);
    { const h = location.hash.match(/^#collega\??(.*)$/); if (h) { const q = new URLSearchParams(h[1]); if (q.get("a")) apiIn.value = q.get("a"); history.replaceState(null, "", location.pathname + location.search); } }
    if (apiIn.value) prendiLogo();
    box = creaAccesso({ el, logo: null, logoEl: cornice, etichetta: null, titolo: "Gestionale del Comitato",
      intro: "Accesso riservato al Direttivo e ai referenti autorizzati" + (marchioPresente() ? " del " + MARCHIO.nomeEsteso : " del Comitato") + ". Serve la chiave personale che ti hanno dato i Coordinatori.",
      punti: ["Pratiche dei cittadini: segnalazioni, proposte, rifiuti, adesioni e Albo volontari", "Avvisi ai cittadini, documenti interni e comunicazioni del Direttivo", "Modalità criticità: eventi, esercitazioni e rapporti con l'ente"],
      privacy: "I dati dei cittadini sono riservati: li vede solo chi è autorizzato dai Coordinatori. Ogni accesso resta nel Registro accessi.",
      scheda: [form], piede: "Gestionale del Comitato · versione " + (window.APP_VER || "") + " · sei un operatore dell'ente? Usa il Portale dell'ente" });
    document.body.append(box);
    (S.settings.api ? keyIn : apiIn).focus();
  }

  /* ============================================================ impostazioni / accesso */
  /* 2.9.3 – menù personale sul lato destro (come il Profilo dell'App Direttivo): chi sono, la mia tessera, impostazioni */
  function mPersonale() {
    document.querySelector(".mp-bg")?.remove();
    const o = S.settings.operatore, on = connected() && S.online, ente = isEnte(), comune = !!permessi()?.comune;
    const chiudi = () => { bg.classList.remove("in"); setTimeout(() => bg.remove(), 180); document.removeEventListener("keydown", esc); };
    const esc = (e) => { if (e.key === "Escape") chiudi(); };
    const vai = (fn) => () => { chiudi(); fn(); };
    const riga = (id, icona, t, sub, fn) => el("button", { type: "button", class: "mrow", id, onclick: fn }, el("span", { class: "mrow-ic" }, typeof icona === "string" ? ic(icona) : icona), el("span", { class: "mrow-t" }, t, sub ? el("small", {}, sub) : null), ic("chevron_right"));
    const tesBox = el("div", { class: "mp-tes" });
    const pannello = el("aside", { class: "mp", role: "dialog", "aria-label": "Il mio profilo" },
      el("div", { class: "mp-h" }, el("b", {}, "Il mio profilo"), el("button", { type: "button", class: "mic-btn", id: "mp-chiudi", "aria-label": "Chiudi", onclick: chiudi }, ic("close"))),
      el("div", { class: "mp-io" }, el("span", { class: "mp-av" }, o?.nome ? iniziali(o.nome) : "?"),
        el("span", { class: "mp-n" }, el("b", {}, o?.nome || "Non collegato"), el("small", {}, o?.ruolo || (ente ? "Ente" : "Operatore")),
          el("small", { class: "mp-st" }, el("span", { class: "dot " + (on ? "on" : "off") }), connected() ? (S.online ? "Collegato · chiave personale attiva" : "Senza connessione") : "Solo su questo dispositivo",
            S.outbox.length ? " · " + S.outbox.length + " da inviare" : ""))),
      (!ente && !comune) ? el("div", { class: "mp-sez" }, el("span", { class: "mlab" }, "La mia tessera"), tesBox) : null,
      el("div", { class: "mrows mp-rows" },
        (!ente && !comune) ? riga("mp-tessera", svgI("tessera"), "Mostra la tessera con il QR", "Per farti riconoscere come componente del Direttivo", vai(() => TES && TES.mia())) : null,
        riga("mp-set", "settings", "Impostazioni", "Archivio, chiave personale, conservazione", vai(() => renderSettings())),
        riga("mp-sync", "sync", "Sincronizza ora", S.lastSync ? "Ultimo aggiornamento " + new Date(S.lastSync).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) : null, vai(() => $("#msync")?.click())),
        window.APP_PWA ? riga("mp-guida", "help", "Guida all'app", null, vai(() => window.open("guida.pdf", "_blank", "noopener"))) : null));
    const bg = el("div", { class: "mp-bg", onclick: (e) => { if (e.target === bg) chiudi(); } }, pannello);
    document.body.append(bg); document.addEventListener("keydown", esc); requestAnimationFrame(() => bg.classList.add("in"));
    if (!ente && !comune) {
      if (!connected()) tesBox.append(el("div", { class: "tes-card dir vuota" }, el("b", {}, "La mia tessera"), el("small", {}, "Collegati all'archivio per vederla")));
      else { tesBox.append(el("div", { class: "tes-card dir vuota" }, el("small", {}, "Caricamento…")));
        api("tessera_mia").then(r => { tesBox.innerHTML = ""; const t = r && r.tessera;
          tesBox.append(t ? el("button", { type: "button", class: "mp-carta", "aria-label": "Apri la tessera con il QR", onclick: vai(() => TES.mia()) }, TES.carta(t, false))
            : el("div", { class: "tes-card dir vuota" }, el("b", {}, "La mia tessera"), el("small", {}, "Non ancora rilasciata"))); })
          .catch(() => { tesBox.innerHTML = ""; tesBox.append(el("div", { class: "tes-card dir vuota" }, el("b", {}, "La mia tessera"), el("small", {}, "Non disponibile ora"))); }); }
    }
  }
  /* 2.11 Impostazioni › Dati del Comitato: il file privato «marchio-comitato.json» (nome, loghi, territorio, confini, modelli Word)
     si importa una volta nell'archivio; tutte le app lo ricevono dopo l'accesso. Il file non va pubblicato. */
  function renderMarchio() {
    const inp = el("input", { type: "file", id: "mar-file", accept: ".json,application/json" }), out = el("p", { class: "hint" });
    const btn = el("button", { type: "button", class: "btn primary", id: "mar-imp", onclick: async () => {
      const f = inp.files[0]; if (!f) { toast("Scegli il file marchio-comitato.json.", "warn"); return; }
      btn.disabled = true; out.textContent = "Carico i dati nell'archivio…";
      try { const m = JSON.parse(await f.text()); if (!m.nome) throw new Error("Il file non contiene i dati di un Comitato.");
        const r = await api("marchio_importa", { marchio: m }, 300000); out.textContent = "Dati importati (versione " + r.ver + ").";
        await marchioAggiorna(""); LETTERA_DOCX = PATTO_DOCX = LETTERA_IMG = null; toast("Dati del Comitato aggiornati su tutte le app.", "ok"); renderSettings(); }
      catch (e) { out.textContent = e.message; btn.disabled = false; } } }, "Importa nell'archivio");
    return el("section", { class: "sec", id: "sec-marchio" }, el("h3", {}, "Dati del Comitato"),
      marchioPresente() ? el("div", { class: "mar-cur" }, MARCHIO.logo ? el("img", { src: MARCHIO.logo, alt: "" }) : null, el("span", {}, el("b", {}, MARCHIO.nome), el("small", {}, (MARCHIO.territorio || "") + " · versione " + MARCHIO.ver)))
        : el("p", { class: "box warnbox" }, "Nell'archivio non ci sono ancora nome, logo e territorio del Comitato: le app restano neutre. Aggiungi Marchio.gs al progetto Apps Script (consigliato) oppure importa il file marchio-comitato.json."),
      MARCHIO.fonte === "script"
        ? el("p", { class: "hint" }, "Nome, loghi, zone, recapiti, confini, allerta, modelli Word e moduli da stampare arrivano dal progetto Apps Script dell'archivio (file Marchio.gs e Marchio_*.html): non serve importare nulla. Per cambiarli si aggiornano quei file e si pubblica una nuova versione dell'app web.")
        : el("p", { class: "hint" }, "Nome, loghi, zone, recapiti, confini sulla mappa e modelli Word della lettera e del patto non stanno nel codice delle app (che è pubblico). Il modo consigliato è aggiungerli al progetto Apps Script (Marchio.gs); in alternativa importa qui il file marchio-comitato.json."),
      MARCHIO.fonte === "script" ? null : el("div", { class: "inrow" }, inp, btn), out);
  }
  function renderSettings(first) {
    S.view = "settings";
    const main = $("#main"); main.innerHTML = ""; main.className = "";
    const apiIn = el("input", { type: "url", id: "s_api", placeholder: "https://script.google.com/macros/s/…/exec", value: S.settings.api || "" });
    const keyIn = el("input", { type: "password", id: "s_key", placeholder: "CT-…", value: S.settings.key || "", autocomplete: "off" });
    mChrome(); if (isM()) main.className = "mmain mset";
    const paste = navigator.clipboard && navigator.clipboard.readText ? el("button", { type: "button", class: "btn small mpaste", onclick: async () => { try { apiIn.value = (await navigator.clipboard.readText()).trim(); } catch (e) { toast("Incolla non consentito: tieni premuto nel campo e scegli Incolla.", "warn"); } } }, ic("content_paste"), "Incolla") : null;
    const eye = el("button", { type: "button", class: "mic-btn meye", "aria-label": "Mostra la chiave", onclick: () => { keyIn.type = keyIn.type === "password" ? "text" : "password"; eye.firstChild.textContent = keyIn.type === "password" ? "visibility" : "visibility_off"; } }, ic("visibility"));
    main.append(...[first ? (LOGO_PDF ? el("img", { class: "welcome-logo", src: LOGO_PDF, alt: "Logo del " + MARCHIO.nome }) : null) : null,
      el("div", { class: "form-head" }, first ? null : el("button", { class: "link", onclick: renderHome }, "← Torna all'elenco"), el("h2", {}, first ? "Benvenuto nel Gestionale del Comitato" : "Impostazioni")),
      el("p", { class: "lead" }, "Inserisci l'indirizzo dell'archivio e la tua chiave personale, ricevuti dal Coordinatore. La chiave resta solo su questo dispositivo: non condividerla."),
      el("section", { class: "sec" },
        el("div", { class: "field" }, el("label", { class: "lab mnum", for: "s_api" }, el("span", { class: "n" }, "1"), "Indirizzo dell'archivio (app web)"), el("div", { class: "inrow" }, apiIn, paste)),
        el("div", { class: "field" }, el("label", { class: "lab mnum", for: "s_key" }, el("span", { class: "n" }, "2"), "Chiave personale"), el("div", { class: "inrow" }, keyIn, eye),
          el("p", { class: "hint mlock" }, ic("lock"), "Resta solo su questo dispositivo. Non condividerla.")),
        el("div", { class: "bottom-actions" },
          el("button", { class: "btn primary", id: "s_connect", onclick: async () => {
            S.settings.api = apiIn.value.trim(); S.settings.key = keyIn.value.trim();
            try { const r = await api("whoami"); S.settings.operatore = r.operatore; S.settings.foglio = r.foglio; S.settings.locale = false; await DB.set("settings", S.settings); S.online = true; toast("Collegato come " + r.operatore.nome + ".", "ok"); EVT.reset(); renderHome(); if (r.istruzioni) PRIV.istruzioni(r.istruzioni); else sync(); startPoll(); EVT.avvia(); }
            catch (e) { toast(e.message, "warn"); }
          } }, "Collega"),
          el("button", { class: "btn ghost", onclick: async () => { S.settings.api = ""; S.settings.key = ""; S.settings.operatore = null; S.settings.locale = true; await DB.set("settings", S.settings); EVT.reset(); renderHome(); } }, "Lavora solo su questo dispositivo"))),
      (installEvt || (/iphone|ipad|ipod/i.test(navigator.userAgent) && !navigator.standalone)) && location.protocol === "https:" && !matchMedia("(display-mode: standalone)").matches
        ? el("section", { class: "sec" }, el("h3", {}, "App sul telefono"), el("button", { type: "button", class: "btn", onclick: () => $("#btn-install").click() }, "📲 Installa l'app")) : null,
      window.APP_PWA ? el("p", { class: "mguide" }, el("a", { href: "guida.pdf", target: "_blank", rel: "noopener" }, ic("help"), "Guida all'app")) : null,
      !first && connected() && !isEnte() && !permessi()?.comune ? el("section", { class: "sec" }, el("h3", {}, "Comitato e tessere"), el("p", { class: "hint" }, "Aderenti, Albo dei Volontari e Consiglio Direttivo con le tessere; la tua tessera del Direttivo con il QR."),
        el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "btn-tessere", onclick: () => { S.view = "tessere"; S.lastTab = "tessere"; renderHome(); } }, "Aderenti, Albo e Direttivo"),
          el("button", { type: "button", class: "btn", id: "btn-miatessera", onclick: () => TES.mia() }, "La mia tessera"))) : null,
      !first && connected() && !isEnte() ? el("section", { class: "sec" }, el("h3", {}, "Esporta in Excel"), el("p", { class: "hint" }, "Scarica tutte le pratiche, un foglio per tipologia (segnalazioni, proposte, rifiuti, verbali…)."), el("button", { type: "button", class: "btn", id: "btn-excel", onclick: () => excelDialog() }, "⬇ Scarica Excel")) : null,
      !first && connected() && isCoord() ? el("section", { class: "sec privsec" }, el("h3", {}, "Gestione dei dati personali"),
        el("p", { class: "hint" }, "Accordo di contitolarità, istruzioni agli autorizzati, informativa ai cittadini, registro dei trattamenti, richieste, violazioni, conservazione e registro accessi. Visibile solo ai Coordinatori."),
        el("button", { type: "button", class: "btn primary", id: "btn-privacy", onclick: () => PRIV.apri() }, "Apri la gestione dei dati personali")) : null,
      !first && connected() && !isEnte() ? renderConservaAvvisi() : null,
      !first && connected() && isCoord() ? renderMarchio() : null,
      !first && connected() && isCoord() ? renderFirma() : null,
      !first && connected() && isCoord() ? renderCestino() : null,
      !first && connected() && isCoord() ? renderOperatori() : null,
      first ? null : el("section", { class: "sec" }, el("h3", {}, "Avvisi e dati locali"),
        el("div", { class: "field" }, el("label", { class: "opt single" }, el("input", { type: "checkbox", checked: !!S.settings.desktop, onchange: async e => {
          S.settings.desktop = e.target.checked; await DB.set("settings", S.settings);
          if (e.target.checked && "Notification" in window) { try { const p = await Notification.requestPermission(); if (p !== "granted") toast("Il sistema non ha autorizzato gli avvisi: le novità restano nella campanella.", "warn"); } catch (x) { } }
        } }), " Avvisami con le notifiche del telefono o del PC (nuove pratiche, risposte e-mail, firme da apporre, ricevute PEC)")),
        isEnte() ? null : el("div", { class: "field" }, el("button", { class: "btn", onclick: downloadAll }, "Scarica tutto l'archivio per lavorare senza connessione"),
          el("p", { class: "hint" }, "Copia su questo dispositivo i dati di tutte le pratiche (gli allegati si scaricano quando li apri).")),
        el("div", { class: "field" }, el("button", { class: "btn ghost", onclick: async () => {
          if (S.outbox.length) { toast("Ci sono modifiche non ancora inviate: sincronizza prima di cancellare.", "warn"); return; }
          for (const k of await DB.keys()) if (k !== "settings") await DB.del(k);
          S.items = []; S.seen = []; toast("Dati locali cancellati.", "ok"); } }, "Cancella i dati salvati su questo dispositivo"),
          el("p", { class: "hint" }, "Da usare su un computer condiviso, al termine del lavoro.")))].filter(Boolean));
  }

  /* ============================================================ riscontro al cittadino */
  const ESITO_C = { "Nuovo": "ricevuta", "In lavorazione": "in lavorazione", "Accettato": "accolta", "Inoltrato al Comune / ente": "inoltrata al Comune / all'ente competente", "Respinto": "non accolta", "Chiuso": "conclusa" };
  const MODELLI = {
    "In lavorazione": "Il Comitato ha preso in carico la tua comunicazione e la sta approfondendo. Ti terremo informato sugli sviluppi.",
    "Accettato": "Il Consiglio Direttivo ha accolto la tua comunicazione e la porterà avanti.",
    "Inoltrato al Comune / ente": "Abbiamo inoltrato la tua comunicazione al Comune / all'ente competente. Ti aggiorneremo appena riceveremo una risposta.",
    "Respinto": "Il Consiglio Direttivo ha esaminato la tua comunicazione ma non può darle seguito, per questo motivo: ",
    "Chiuso": "La questione che ci avevi segnalato risulta risolta / conclusa. Grazie per la collaborazione.",
  };
  const mailOk = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(String(e || "").trim());
  function riscontroBox(rec, meta, statoSel) {
    const email = String(rec.values?.email || "").trim(), dir = meta.origine === "Direttivo";
    const box = el("div", { class: "riscontro" }, el("div", { class: "lab" }, "✉ Riscontro al cittadino"));
    (rec.riscontri || []).slice(-3).reverse().forEach(r => box.append(el("p", { class: "hint ris-old" }, `Inviato il ${r.quando} da ${r.chi} – esito «${r.esito}»`)));
    if (dir) { box.append(el("p", { class: "hint" }, "Comunicazione del Direttivo: nessun cittadino da avvisare.")); return box; }
    if (!mailOk(email)) { box.append(el("p", { class: "hint" }, "Il cittadino non ha indicato un'e-mail valida: il riscontro va dato per telefono o di persona, poi annotalo qui sopra.")); return box; }
    if (!connected()) { box.append(el("p", { class: "hint" }, "Per inviare il riscontro serve la connessione.")); return box; }
    const testo = el("textarea", { id: "ris_testo", rows: 3, maxlength: 4000, placeholder: "Messaggio per il cittadino: cosa è stato fatto, esito, prossimi passi. Le annotazioni interne non vengono inviate." });
    const chk = el("input", { type: "checkbox", id: "ris_on", onchange: () => { area.hidden = !chk.checked; if (chk.checked) { if (!testo.value.trim()) testo.value = MODELLI[statoSel.value] || ""; testo.focus(); } } });
    const area = el("div", { hidden: true }, testo, el("p", { class: "hint" }, "Arriva a ", el("b", {}, email), " con il numero della pratica e lo stato scelto qui sopra. Viene registrato nella cronologia."));
    statoSel.addEventListener("change", () => { const m = MODELLI[statoSel.value]; if (statoSel.value !== (meta.stato || "")) { if (!chk.checked) { chk.checked = true; area.hidden = false; } if (m && (!testo.value.trim() || Object.values(MODELLI).includes(testo.value.trim()))) testo.value = m; } });
    box.append(el("label", { class: "opt single" }, chk, " Invia un aggiornamento al cittadino con l'esito"), area);
    return box;
  }

  /* ============================================================ fascicolo: comunicazioni collegate e storico */
  const EVENTI = ["Risposta ricevuta", "Sollecito inviato", "Comunicazione inviata", "Intervento eseguito", "Sopralluogo", "Incontro", "Altro"];
  const EV_IC = { "Risposta ricevuta": "📩", "Sollecito inviato": "⏰", "Comunicazione inviata": "📤", "Intervento eseguito": "🛠", "Sopralluogo": "👀", "Incontro": "🤝", "Altro": "•" };
  function labelOf(F, k) { if (/_da$/.test(k) && labelOf(F, k.slice(0, -3)) !== k.slice(0, -3)) return labelOf(F, k.slice(0, -3)) + " (firmatario)"; for (const s of F.sections || []) for (const f of s.fields || []) if (f.id === k) return f.label; for (const f of F.riservato || []) if (f.id === k) return f.label; return k; }
  const dmy = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "") ? d.split("-").reverse().join("/") : (d || "");
  const evKey = (e) => { const r = String(e.registrato || ""), d = dmy(e.data); return sortKey(r.slice(0, 10) === d ? r : e.data) + "~" + String(e.n).padStart(3, "0"); };
  const sortKey = (d) => { const m = String(d || "").match(/^(\d\d)\/(\d\d)\/(\d{4})\s*(\d\d:\d\d)?/); if (m) return m[3] + m[2] + m[1] + (m[4] || "00:00"); const n = String(d || "").match(/^(\d{4})-(\d\d)-(\d\d)/); return n ? n[1] + n[2] + n[3] + "12:00" : ""; };
  function fascicoloPanel(rec) {
    const fz = rec.fascicolo, sec = el("section", { class: "sec fasc" }, el("h3", {}, "Storico e comunicazioni collegate"));
    if (!connected()) { sec.append(el("p", { class: "hint" }, "Collegati all'archivio per vedere e aggiornare lo storico.")); return sec; }
    if (!fz) { sec.append(el("p", { class: "hint" }, "Storico non disponibile: riapri la pratica.")); return sec; }
    const root = fz.capofila, isRoot = root === rec.id, coll = (fz.collegate || []).filter(c => c.id !== root);
    if (!isRoot) sec.append(el("div", { class: "box fasc-in" }, "Questa comunicazione fa parte del fascicolo di ", el("button", { class: "link", onclick: () => openRecord(root) }, root), " (prima segnalazione). Lo storico qui sotto è quello dell'intero fascicolo."));
    else if (!coll.length && !(fz.storico || []).length) sec.append(el("p", { class: "hint" }, "Qui si raccolgono le altre segnalazioni sullo stesso problema, le risposte di Comune ed enti e gli interventi fatti. Collega le comunicazioni successive a questa, che resta la prima del fascicolo."));
    // linea del tempo
    const voci = [];
    (fz.collegate || []).forEach(c => voci.push({ k: sortKey(c.ricevuto), el: el("div", { class: "tl-i comm" + (c.id === rec.id ? " me" : "") },
      el("span", { class: "tl-d" }, String(c.ricevuto || "").slice(0, 10)),
      el("span", { class: "tl-b" }, el("b", {}, c.id === root ? "Prima comunicazione" : "Comunicazione collegata"), " · ", c.id === rec.id ? el("b", {}, c.id) : el("button", { class: "link", onclick: () => openRecord(c.id) }, c.id),
        " – " + (FORMS[c.type]?.short || "") + (c.origine === "Direttivo" ? " del Direttivo" : c.nome ? " di " + c.nome : "") + (c.oggetto ? ": " + c.oggetto : ""), " ", stBadge(c.stato),
        c.id !== root && c.id !== rec.id ? null : null)) }));
    (fz.storico || []).forEach(e => voci.push({ k: evKey(e), el: el("div", { class: "tl-i ev" },
      el("span", { class: "tl-d" }, dmy(e.data)),
      el("span", { class: "tl-b" }, el("b", {}, (EV_IC[e.tipo] || "•") + " " + e.tipo), e.soggetto ? " – " + e.soggetto : "", el("br"), el("span", { class: "tl-t" }, e.testo),
        (e.atts || []).length ? el("span", { class: "tl-a" }, (e.atts || []).map(a => el("button", { class: "link small", onclick: () => openAtt({ ...a, kind: /^image/.test(a.mime || "") ? "image" : /pdf/.test(a.mime || "") ? "pdf" : "other", title: a.name }) }, "📎 " + a.name))) : null,
        el("span", { class: "muted small" }, ` registrato da ${e.chi} il ${e.registrato}`))) }));
    voci.sort((a, b) => a.k.localeCompare(b.k));
    if (voci.length > 1 || (fz.storico || []).length) sec.append(el("div", { class: "timeline" }, voci.map(v => v.el)));
    // azioni
    const coms = S.items.filter(i => i.type === "comunicazione" && i.collegata && (fz.collegate || []).some(c => c.id === i.collegata));
    if (coms.length) sec.append(el("div", { class: "box com-in" }, el("b", {}, "Comunicazioni ufficiali: "), coms.map((c, k) => [k ? " · " : "", el("button", { class: "link", type: "button", onclick: () => openRecord(c.id) }, c.oggetto.split(" – ")[0] || c.id), " ", stBadge(c.stato)])));
    const bar = el("div", { class: "row-btns" },
      puoInterno("comunicazione") ? el("button", { class: "btn primary", type: "button", id: "btn-inoltra", onclick: () => inoltra(rec) }, "📤 Inoltra a Comune / ente") : null,
      el("button", { class: "btn", type: "button", onclick: () => eventoDialog(rec, root) }, "+ Aggiungi evento allo storico"),
      el("button", { class: "btn", type: "button", onclick: () => collegaDialog(rec, root, isRoot ? "dentro" : "dentro") }, "🔗 Collega un'altra comunicazione"),
      isRoot && !coll.length ? el("button", { class: "link small", type: "button", onclick: () => collegaDialog(rec, root, "fuori") }, "Questa riguarda un problema già segnalato? Collegala alla prima") : null,
      !isRoot ? el("button", { class: "link small", type: "button", onclick: async () => { if (!confirm("Scollegare " + rec.id + " dal fascicolo di " + root + "?")) return; try { await api("scollega", { id: rec.id }); toast("Comunicazione scollegata.", "ok"); await sync({ quiet: true, keepView: true }); openRecord(rec.id, true); } catch (e) { toast(e.message, "warn"); } } }, "Scollega dal fascicolo") : null);
    sec.append(bar);
    return sec;
  }
  function collegaDialog(rec, root, verso) {
    // verso "dentro": scegli una comunicazione da aggiungere a questo fascicolo; "fuori": scegli la prima a cui collegare questa
    const close = () => sh.remove();
    const cand = S.items.filter(i => FORMS[i.type]?.group === "cittadini" && i.id !== rec.id && i.id !== root && (verso === "fuori" || i.collegata !== root));
    const q = el("input", { type: "search", placeholder: "Cerca per numero, via, nome, oggetto…", id: "cg_q" });
    const list = el("div", { class: "cg-list" });
    const draw = () => { list.innerHTML = ""; const qq = q.value.toLowerCase();
      const its = cand.filter(i => !qq || [i.id, i.nome, i.zona, i.oggetto].join(" ").toLowerCase().includes(qq)).slice(0, 60);
      if (!its.length) list.append(el("p", { class: "muted" }, "Nessuna comunicazione trovata."));
      its.forEach(i => list.append(el("button", { type: "button", class: "cg-row", onclick: async () => {
        const id = verso === "fuori" ? rec.id : i.id, a = verso === "fuori" ? i.id : root;
        if (!confirm(verso === "fuori" ? `Collegare ${rec.id} al fascicolo di ${i.collegata || i.id}?` : `Collegare ${i.id} al fascicolo di ${root}?`)) return;
        try { const r = await api("collega", { id, a }); close(); toast(`Collegata al fascicolo di ${r.capofila}.`, "ok"); await sync({ quiet: true, keepView: true }); openRecord(rec.id, true); } catch (e) { toast(e.message, "warn"); } } },
        el("b", {}, i.id), " " + (FORMS[i.type]?.short || "") + " · " + String(i.ricevuto || "").slice(0, 10) + (i.zona ? " · " + i.zona : ""), el("br"), el("span", { class: "muted" }, (i.oggetto || "") + (i.collegata ? " (già nel fascicolo " + i.collegata + ")" : "")))));
    };
    q.oninput = draw;
    const sh = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sh) close(); } }, el("div", { class: "sheet msheet wide-sheet", role: "dialog", "aria-label": "Collega" },
      el("b", {}, verso === "fuori" ? "A quale comunicazione precedente si riferisce " + rec.id + "?" : "Quale comunicazione riguarda lo stesso problema di " + root + "?"),
      el("p", { class: "hint" }, "Le comunicazioni collegate formano un unico fascicolo, che parte dalla prima segnalazione. Ognuna resta con il suo numero e il suo stato."),
      q, list, el("button", { type: "button", class: "link", onclick: close }, "Annulla")));
    document.body.append(sh); draw(); q.focus();
  }
  function eventoDialog(rec, root) {
    const close = () => sh.remove();
    const store = { values: { data: UI.today() }, sigs: {}, atts: [], onChange: () => { } };
    const tipo = el("select", { id: "ev_tipo" }, EVENTI.map(t => el("option", { value: t }, t)));
    const data = el("input", { type: "date", id: "ev_data", value: UI.today() });
    const sogg = el("input", { type: "text", id: "ev_sogg", placeholder: "Es. " + (MARCHIO.comune || "Comune") + " – Settore Lavori pubblici, Polizia locale" });
    const testo = el("textarea", { id: "ev_testo", rows: 4, placeholder: "Cosa è successo: contenuto della risposta, intervento eseguito, esito del sopralluogo…" });
    const att = UI.renderAttachments(store, { title: "Allegati (facoltativi)", hint: "Es. la lettera di risposta o la foto dell'intervento.", maxFiles: 6, maxMB: 15, paper: false });
    const dest = ((rec.fascicolo || {}).collegate || []).map(c => S.items.find(i => i.id === c.id) || c).filter(i => i.origine !== "Direttivo" && mailOk(i.email));
    const msg = el("textarea", { id: "ev_msg", rows: 3, maxlength: 4000, placeholder: "Messaggio per i cittadini (non includere informazioni riservate)" });
    const inf = el("input", { type: "checkbox", id: "ev_inf", disabled: !dest.length, onchange: () => { msgBox.hidden = !inf.checked; if (inf.checked && !msg.value.trim()) msg.value = testo.value.trim(); } });
    const msgBox = el("div", { hidden: true }, msg, el("p", { class: "hint" }, "Riceveranno l'e-mail: " + dest.map(i => i.id + (i.nome ? " (" + i.nome + ")" : "")).join(", ") + "."));
    const infBox = el("div", { class: "riscontro" }, el("label", { class: "opt single" }, inf, " ✉ Informa via e-mail i cittadini del fascicolo" + (dest.length ? " (" + dest.length + ")" : " – nessuno ha indicato un'e-mail")), msgBox);
    const go = el("button", { type: "button", class: "btn primary", id: "ev_go", onclick: async () => {
      if (testo.value.trim().length < 3) { toast("Descrivi l'evento.", "warn"); return; }
      go.disabled = true; status("Registro l'evento…");
      if (inf.checked && !msg.value.trim()) { toast("Scrivi il messaggio per i cittadini.", "warn"); go.disabled = false; return; }
      let r; try { r = await api("evento", { id: rec.id, evento: { tipo: tipo.value, data: data.value, soggetto: sogg.value.trim(), testo: testo.value.trim(), informa: inf.checked, messaggio: msg.value.trim(),
          atts: store.atts.map(a => ({ name: a.name, mime: a.mime, b64: a.kind === "image" ? a.data.split(",")[1] : a.b64 })) } }, 180000);
        close(); toast("Evento aggiunto allo storico del fascicolo " + root + "." + ((r.informati || []).length ? " Cittadini informati: " + r.informati.join(", ") + "." : ""), "ok"); await sync({ quiet: true, keepView: true }); openRecord(rec.id, true); }
      catch (e) { go.disabled = false; toast(e.message, "warn"); } finally { status(); }
    } }, "Aggiungi allo storico");
    const sh = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sh) close(); } }, el("div", { class: "sheet msheet wide-sheet", role: "dialog", "aria-label": "Evento" },
      el("b", {}, "Nuovo evento nello storico di " + root),
      el("div", { class: "ev-grid" }, el("div", { class: "field" }, el("label", { class: "lab", for: "ev_tipo" }, "Tipo"), tipo), el("div", { class: "field" }, el("label", { class: "lab", for: "ev_data" }, "Data"), data)),
      el("div", { class: "field" }, el("label", { class: "lab", for: "ev_sogg" }, "Soggetto (chi ha risposto, chi è intervenuto, a chi si è scritto)"), sogg),
      el("div", { class: "field" }, el("label", { class: "lab", for: "ev_testo" }, "Descrizione *"), testo),
      att, infBox, el("div", { class: "row-btns" }, go, el("button", { type: "button", class: "link", onclick: close }, "Annulla"))));
    document.body.append(sh); testo.focus();
  }

  /* ============================================================ esportazione in Excel
     Un foglio per tipologia (Segnalazioni, Proposte, Rifiuti, …) con tutti i dati del modulo, la lavorazione
     e i collegamenti a cartella e PDF. I dati completi si scaricano dall'archivio al momento. */
  const dIt = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v).split("-").reverse().join("/") : v;
  function cellOf(f, v) {
    if (v === undefined || v === null || v === "") return "";
    switch (f.t) {
      case "date": return dIt(v);
      case "check1": return v ? "Sì" : "";
      case "check": { const o = typeof v === "string" ? { sel: [v] } : Array.isArray(v) ? { sel: v } : v; return [...(o.sel || []), o.other ? "Altro: " + o.other : ""].filter(Boolean).join("; "); }
      case "geo": return UI.GEO.punti(v).map(p => p.lat.toFixed(6) + ", " + p.lng.toFixed(6)).join("; ");
      case "items": return (Array.isArray(v) ? v : []).map((it, i) => (i + 1) + ") " + (f.fields || []).map(x => it && it[x.id] ? x.label + ": " + cellOf(x, it[x.id]) : "").filter(Boolean).join(" – ")).join("\n");
      case "grid": return (f.rows || []).map((r, ri) => { const p = (f.cols || []).slice(1).map((c, ci) => v[ri + "_" + ci] ? c + ": " + v[ri + "_" + ci] : "").filter(Boolean); return p.length ? r + " → " + p.join("; ") : ""; }).filter(Boolean).join("\n");
      default: return typeof v === "object" ? JSON.stringify(v) : String(v);
    }
  }
  function fieldsOfForm(F, riservato) {
    const out = [];
    (riservato ? [{ fields: F.riservato || [] }] : F.sections || []).forEach(sec => (sec.fields || []).forEach(f => { if (!["info", "sign"].includes(f.t)) out.push(f); }));
    return out;
  }
  function sheetFor(type, items) {
    const F = FORMS[type], cit = F.group === "cittadini";
    const campi = fieldsOfForm(F), ris = cit ? fieldsOfForm(F, true) : [];
    const head = ["Numero", "Ricevuto il", "Stato", "Origine", "Inserito da", ...(cit ? ["Assegnato a"] : []), "Ultimo aggiornamento", "Aggiornato da",
      ...campi.map(f => f.label), ...ris.map(f => "Comitato – " + f.label), ...(cit ? [] : ["Firme"]), "Annotazioni", "Allegati (n.)", "Cartella allegati", "PDF archiviato"];
    const rows = [head];
    items.forEach(it => { const r = it.record || {}, v = r.values || {}, rv = r.riservato || {};
      rows.push([it.id, it.ricevuto, it.stato, it.origine, it.inserito || r.inserito_da || "", ...(cit ? [it.assegnato || ""] : []), it.aggiornato || "", it.aggiornato_da || "",
        ...campi.map(f => cellOf(f, v[f.id])), ...ris.map(f => cellOf(f, rv[f.id])),
        ...(cit ? [] : [(r.firme || []).map(x => x.nome + " (" + x.quando + ")").join("; ")]),
        (r.note || []).map(n => n.quando + " – " + n.chi + ": " + n.testo).join("\n"), (r.atts || []).length || "", it.cartella || "", it.pdf || ""]); });
    const widths = head.map((h, i) => i === 0 ? 16 : /descri|note|annota|discuss|sintesi|testo|motiv|propost/i.test(h) ? 48 : /indirizzo|luogo|oggetto|titolo/i.test(h) ? 32 : Math.min(28, Math.max(12, h.length + 2)));
    const XN = { segnalazione: "Segnalazioni", proposte: "Proposte", rifiuti: "Rifiuti", adesione: "Adesioni", albo: "Albo Volontari", verbale_assemblea: "Verbali Assemblea", verbale_direttivo: "Verbali Direttivo", verbale_tavolo: "Tavoli tematici", scheda: "Schede progetto", patto: "Patti di collaborazione", comunicazione: "Comunicazioni ufficiali" };
    return { name: XN[type] || F.name, rows, widths };
  }
  async function exportExcel(types) {
    if (!connected()) { toast("Per scaricare l'Excel serve il collegamento all'archivio.", "warn"); return; }
    status("Preparo il file Excel…");
    try {
      const r = await api("dump", { types }, 180000);
      const per = {}; r.items.forEach(it => (per[it.type] = per[it.type] || []).push(it));
      const ord = [...ORDER.cittadini, ...ORDER.uscita, ...ORDER.interno, ...Object.keys(FORMS)].filter((k, i, a) => a.indexOf(k) === i && types.includes(k));
      const sk = (i) => String(i.ricevuto || "").replace(/^(\d\d)\/(\d\d)\/(\d{4})(.*)$/, "$3$2$1$4");
      const sheets = ord.map(k => sheetFor(k, (per[k] || []).sort((a, b) => sk(a).localeCompare(sk(b)))));
      const oggi = new Date().toISOString().slice(0, 10);
      const nome = types.length === 1 ? `Pratiche_${(PLUR[types[0]] || FORMS[types[0]].short).replace(/\W+/g, "_")}_${oggi}.xlsx` : `Pratiche_Comitato_${oggi}.xlsx`;
      saveFile(XLSX.build(sheets), nome, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      toast(`Excel pronto: ${r.items.length} pratiche in ${sheets.length} ${sheets.length === 1 ? "foglio" : "fogli"}.`, "ok");
    } catch (e) { toast(e.message, "warn"); } finally { status(); }
  }
  function excelDialog(pre) {
    const close = () => sh.remove();
    const keys = [...ORDER.cittadini, ...ORDER.uscita, ...ORDER.interno];
    const chk = keys.map(k => el("input", { type: "checkbox", value: k, checked: pre ? pre.includes(k) : true }));
    const sh = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sh) close(); } }, el("div", { class: "sheet msheet", role: "dialog", "aria-label": "Scarica Excel" },
      el("b", {}, "Scarica le pratiche in Excel"),
      el("p", { class: "hint" }, "Un foglio per ogni tipologia, con tutti i dati, lo stato, le annotazioni e i collegamenti a cartelle e PDF."),
      el("div", { class: "xl-list" }, keys.map((k, i) => el("label", { class: "opt" }, chk[i], " " + FORMS[k].name, el("span", { class: "muted" }, " (" + S.items.filter(x => x.type === k).length + ")")))),
      el("div", { class: "row-btns" }, el("button", { type: "button", class: "link small", onclick: () => chk.forEach(c => c.checked = true) }, "Tutte"), el("button", { type: "button", class: "link small", onclick: () => chk.forEach(c => c.checked = false) }, "Nessuna")),
      el("button", { type: "button", class: "btn primary", id: "xl_go", onclick: () => { const t = chk.filter(c => c.checked).map(c => c.value); if (!t.length) { toast("Scegli almeno una tipologia.", "warn"); return; } close(); exportExcel(t); } }, "Scarica Excel"),
      el("button", { type: "button", class: "link", onclick: close }, "Annulla")));
    document.body.append(sh);
  }

  /* ============================================================ importazione di verbali già scritti (PDF, Word, LibreOffice)
     Il testo viene letto sul dispositivo; le voci riconosciute riempiono il modulo, che si apre per il controllo prima del salvataggio.
     Il file originale diventa il primo allegato (i PDF vengono uniti in coda al PDF del verbale). */
  const VERBALI = ["verbale_assemblea", "verbale_direttivo", "verbale_tavolo"];
  const TIPI_IMP = { comunicazione: "Comunicazione ufficiale già inviata (a Comune, enti o Comitati)", verbale_assemblea: "Verbale dell'Assemblea", verbale_direttivo: "Verbale del Consiglio Direttivo", verbale_tavolo: "Resoconto di un Tavolo tematico", scheda: "Scheda progetto", patto: "Patto di collaborazione" };
  const ETICHETTE_IMP = { numero: "Numero", data: "Data", ora_inizio: "Inizio", ora_fine: "Chiusura", orario: "Orario", luogo: "Luogo", modalita: "Modalità", tipo: "Tipo", presidente: "Presiede", verbalizzante: "Verbalizza", referente: "Referente",
    direttivo_presenti: "Direttivo presente", direttivo_assenti: "Direttivo assente", presenti: "Presenti", n_presenti: "N. presenti", assenti_giust: "Assenti giustificati", assenti_ingiust: "Assenti", componenti: "Partecipanti", altri: "Altri partecipanti", ospiti: "Ospiti", numero_legale: "Numero legale", odg: "Ordine del giorno", argomenti: "Argomenti", prossima: "Prossima seduta", decisioni: "Deliberazioni", svolgimento: "Svolgimento" };
  function importaDialog(pref) {
    const tipi = ORDER.interno.concat(["comunicazione"]).filter(puoInterno);   // 2.10.1 anche le comunicazioni ufficiali già inviate
    if (!tipi.length) { toast("Solo i Coordinatori o gli operatori autorizzati possono importare documenti interni.", "warn"); return; }
    const close = () => sh.remove();
    const inp = el("input", { type: "file", id: "imp_file", class: "vh", accept: ".pdf,.docx,.odt,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.oasis.opendocument.text,text/plain" });
    const out = el("div", { class: "imp-out" });
    const box = el("div", { class: "sheet msheet imp-sheet", role: "dialog", "aria-label": "Importa un documento" },
      el("b", {}, "Importa un documento da PDF o Word"),
      el("p", { class: "hint" }, "Scegli il documento già scritto: verbale, resoconto, scheda progetto, patto di collaborazione o comunicazione ufficiale già inviata (anche ad altri Comitati di quartiere) (PDF con testo, Word .docx o LibreOffice .odt). Il Gestionale legge il testo su questo dispositivo, riempie le voci che riconosce e allega il file originale. Prima di salvare potrai controllare e correggere tutto."),
      el("label", { class: "btn primary", for: "imp_file", id: "imp_scegli" }, "Scegli il file"), inp, out,
      el("button", { type: "button", class: "link", onclick: close }, "Annulla"));
    const sh = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sh) close(); } }, box);
    document.body.append(sh);
    inp.onchange = async () => {
      const file = inp.files[0]; inp.value = ""; if (!file) return;
      if (file.size > 15 * 1048576) { toast("File troppo pesante (massimo 15 MB).", "warn"); return; }
      out.innerHTML = ""; out.append(el("p", { class: "hint" }, "Leggo «" + file.name + "»…"));
      const sc = box.querySelector("#imp_scegli"); sc.textContent = "Scegli un altro file"; sc.className = "btn";
      let r, letto;
      try { letto = await IMPORTA.testo(file); r = IMPORTA.riconosci(letto.testo, file.name, pref, letto.celle); }
      catch (e) { out.innerHTML = ""; out.append(el("p", { class: "box warnbox" }, "⚠ " + (e.message || "Non riesco a leggere il file."))); return; }
      const scansione = letto.tipo === "pdf" && letto.testo.replace(/\s+/g, "").length < 40;
      let tipo = tipi.includes(r.tipo) ? r.tipo : tipi[0];
      const sel = el("select", { id: "imp_tipo" }, tipi.map(k => el("option", { value: k, selected: k === tipo }, TIPI_IMP[k])));
      const lista = el("div", { class: "imp-list" });
      const etichette = () => VERBALI.includes(tipo) ? ETICHETTE_IMP : Object.fromEntries(FORMS[tipo].sections.flatMap(x => x.fields).filter(f => f.id && f.label).map(f => [f.id, f.label.length > 38 ? f.label.slice(0, 36) + "…" : f.label]));
      const draw = () => { lista.innerHTML = ""; const v = r.values; const EI = etichette(); const ks = Object.keys(EI).filter(k => v[k] !== undefined && v[k] !== "" && !(Array.isArray(v[k]) && !v[k].length));
        if (!ks.length) { lista.append(el("p", { class: "hint" }, scansione ? "Il PDF non contiene testo (è una scansione o una foto): il file verrà allegato e le voci andranno compilate a mano." : "Nessuna voce riconosciuta: il file verrà allegato e le voci andranno compilate a mano.")); return; }
        lista.append(el("p", { class: "hint" }, `Voci riconosciute (${ks.length}). Controllale nel modulo prima di salvare:`));
        if (r.avviso) lista.append(el("p", { class: "box warnbox" }, "⚠ " + r.avviso));
        lista.append(el("dl", { class: "imp-dl" }, ks.flatMap(k => { let x = v[k];
          if (Array.isArray(x)) x = x.map((it, i) => (i + 1) + ". " + (it.titolo || "")).join("  ·  "); else if (x && typeof x === "object") x = (x.sel || []).concat(x.other ? [x.other] : []).join(", "); else if (x === true) x = "sì"; else if (/^\d{4}-\d{2}-\d{2}$/.test(x)) x = fmtDate(x);
          x = String(x); return [el("dt", {}, EI[k]), el("dd", {}, x.length > 160 ? x.slice(0, 160) + "…" : x)]; }))); };
      sel.onchange = () => { tipo = sel.value; r = IMPORTA.riconosci(letto.testo, file.name, tipo, letto.celle); draw(); };
      draw();
      out.innerHTML = "";
      out.append(el("p", {}, el("b", {}, file.name), " · ", letto.tipo.toUpperCase(), scansione ? " · senza testo" : ` · ${letto.testo.length.toLocaleString("it-IT")} caratteri letti`),
        el("label", { class: "lab", for: "imp_tipo" }, "Tipo di documento"), sel, lista,
        el("button", { type: "button", class: "btn primary", id: "imp_apri", onclick: async () => {
          const buf = new Uint8Array(await file.arrayBuffer()), isPdf = letto.tipo === "pdf";
          const att = { local: true, kind: isPdf ? "pdf" : "other", name: file.name, mime: file.type || (isPdf ? "application/pdf" : letto.tipo === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "application/octet-stream"), title: (tipo === "comunicazione" ? "Lettera originale – " : "Verbale originale – ") + file.name.replace(/\.[^.]+$/, ""), desc: "File importato il " + new Date().toLocaleDateString("it-IT"), b64: UI.bytesToB64(buf) };
          const values = { ...r.values, importato: `${file.name} – importato il ${new Date().toLocaleDateString("it-IT")}${S.settings.operatore?.nome ? " da " + S.settings.operatore.nome : ""}`, testo_originale: letto.testo.slice(0, 30000) };
          close(); await openNew(tipo, undefined, true, values, "import", [att]);
          toast("Controlla le voci riconosciute e completa il documento, poi salvalo.", "ok"); } }, "Apri il documento e controlla"));
    };
  }

  /* ============================================================ eliminazione (solo Coordinatori) */
  function eliminaDialog(rec) {
    if (rec.id.startsWith("LOC-")) {
      if (!confirm("Eliminare questa bozza non ancora inviata all'archivio? L'operazione non si può annullare.")) return;
      (async () => { await DB.del("rec:" + rec.id); const q = S.outbox.findIndex(j => j.localId === rec.id); if (q >= 0) { S.outbox.splice(q, 1); await saveOutbox(); } if (cur && cur.draftKey) await dropDraft(cur); toast("Bozza eliminata.", "ok"); renderHome(); })();
      return;
    }
    if (!isCoord()) { toast("Solo i Coordinatori possono eliminare le pratiche.", "warn"); return; }
    if (!connected()) { toast("Per eliminare una pratica serve la connessione.", "warn"); return; }
    const close = () => sh.remove();
    const mot = el("textarea", { id: "el_motivo", rows: 2, placeholder: "Es. modulo inviato due volte, prova, richiesta dell'interessato" });
    const ok = el("input", { type: "checkbox", id: "el_ok", onchange: () => go.disabled = !ok.checked });
    const go = el("button", { type: "button", class: "btn danger", id: "el_go", disabled: true, onclick: async () => {
      if (mot.value.trim().length < 3) { toast("Scrivi il motivo dell'eliminazione.", "warn"); return; }
      go.disabled = true;
      try { await api("elimina", { id: rec.id, motivo: mot.value.trim(), version: rec.meta?.version });
        await DB.del("rec:" + rec.id); S.items = S.items.filter(i => i.id !== rec.id); await DB.set("items", S.items);
        close(); cur = null; toast(`Pratica ${rec.id} eliminata. Si può ripristinare dalle Impostazioni › Cestino.`, "ok"); renderHome(); }
      catch (e) { go.disabled = false; toast(e.message, "warn"); }
    } }, "Elimina la pratica");
    const F = FORMS[rec.type];
    const sh = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sh) close(); } }, el("div", { class: "sheet msheet", role: "dialog", "aria-label": "Elimina" },
      el("b", {}, "Eliminare " + F.name.toLowerCase() + " " + rec.id + "?"),
      el("p", { class: "hint" }, "La pratica sparisce dall'elenco e dalla mappa. Resta nel Cestino dell'archivio (con il motivo e il tuo nome) e la sua cartella va nel cestino di Drive: un Coordinatore può ripristinarla entro 30 giorni."),
      (rec.firme || []).length ? el("p", { class: "box warnbox" }, "Attenzione: il documento è firmato da " + rec.firme.map(x => x.nome).join(", ") + ".") : null,
      el("div", { class: "field" }, el("label", { class: "lab", for: "el_motivo" }, "Motivo (obbligatorio)"), mot),
      el("label", { class: "opt single" }, ok, " Confermo di voler eliminare la pratica " + rec.id + "."),
      go, el("button", { type: "button", class: "link", onclick: close }, "Annulla")));
    document.body.append(sh); mot.focus();
  }
  function renderCestino() {
    const box = el("section", { class: "sec" }, el("h3", {}, "Cestino – pratiche eliminate"));
    const body = el("div", {}, el("p", { class: "muted" }, "Carico…")); box.append(body);
    const draw = (items) => { body.innerHTML = "";
      if (!items.length) { body.append(el("p", { class: "muted" }, "Il Cestino è vuoto.")); return; }
      body.append(el("div", { class: "cestino" }, items.map(i => el("div", { class: "cest-row" },
        el("span", {}, el("b", {}, i.id), " · " + (FORMS[i.type]?.short || i.type) + (i.oggetto ? " · " + i.oggetto : ""), el("br"),
          el("small", { class: "muted" }, `Eliminata il ${i.eliminata} da ${i.da} – motivo: ${i.motivo}`)),
        el("button", { type: "button", class: "btn small", onclick: async (e) => { e.target.disabled = true;
          try { await api("ripristina", { id: i.id }); toast(`Pratica ${i.id} ripristinata.`, "ok"); await sync({ quiet: true, keepView: true }); api("cestino").then(r => draw(r.items)); } catch (x) { e.target.disabled = false; toast(x.message, "warn"); } } }, "Ripristina")))));
    };
    api("cestino").then(r => draw(r.items)).catch(e => { body.innerHTML = ""; body.append(el("p", { class: "box warnbox" }, e.message)); });
    return box;
  }

  /* ============================================================ firma grafica dei Coordinatori
     Caricata una volta (foto o scansione JPEG/PNG): il Gestionale toglie lo sfondo chiaro, ritaglia e la
     salva nell'archivio come PNG trasparente. Si applica ai documenti con la spunta di accettazione. */
  async function prepFirma(file) {
    const url = URL.createObjectURL(file);
    try {
      const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Immagine non leggibile: usa un file JPEG o PNG.")); i.src = url; });
      const k = Math.min(1, 1400 / im.width, 900 / im.height), w = Math.round(im.width * k), h = Math.round(im.height * k);
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d");
      g.drawImage(im, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h), px = d.data;
      let lumSum = 0; for (let i = 0; i < px.length; i += 4) lumSum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      const bg = lumSum / (px.length / 4), soglia = Math.min(bg - 45, 190);       // tutto ciò che è vicino al colore del foglio diventa trasparente
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, L = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        if (L > soglia) { px[i + 3] = 0; continue; }
        const a = Math.min(1, (soglia - L) / 60); px[i + 3] = Math.round(255 * a);
        px[i] = Math.round(px[i] * 0.6); px[i + 1] = Math.round(px[i + 1] * 0.6); px[i + 2] = Math.round(px[i + 2] * 0.6 + 40);   // inchiostro più deciso, tendente al blu
        if (a > 0.3) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      if (x1 < 0 || (x1 - x0) < 20) throw new Error("Non trovo la firma nell'immagine: fotografala su un foglio bianco, con buona luce.");
      g.putImageData(d, 0, 0);
      const pad = 8; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
      const out = document.createElement("canvas"); const kw = Math.min(1, 700 / (x1 - x0 + 1));
      out.width = Math.round((x1 - x0 + 1) * kw); out.height = Math.round((y1 - y0 + 1) * kw);
      out.getContext("2d").drawImage(cv, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, out.width, out.height);
      return out.toDataURL("image/png");
    } finally { URL.revokeObjectURL(url); }
  }
  function renderFirma() {
    const box = el("section", { class: "sec firma-set" }, el("h3", {}, "La mia firma grafica"),
      el("p", { class: "hint" }, "Carica una volta sola la foto o la scansione della tua firma (JPEG o PNG, su foglio bianco). Il Gestionale toglie lo sfondo e la conserva nell'archivio del Comitato: la userai per firmare verbali, resoconti, schede e comunicazioni ufficiali con una spunta di accettazione. Quando firmi, gli altri Coordinatori ricevono l'avviso nella campanella."));
    const body = el("div", {}, el("p", { class: "muted" }, "Carico…")); box.append(body);
    const draw = (r) => {
      body.innerHTML = "";
      const prev = el("div", { class: "firma-prev" }, r.firma ? el("img", { src: r.firma, alt: "La tua firma" }) : el("span", { class: "muted" }, "Nessuna firma caricata"));
      let nuova = null;
      const fileIn = el("input", { type: "file", accept: "image/jpeg,image/png", id: "f_firma", class: "vh", onchange: async e => {
        const f = e.target.files[0]; if (!f) return;
        try { nuova = await prepFirma(f); prev.innerHTML = ""; prev.append(el("img", { src: nuova, alt: "Anteprima della firma" })); salva.disabled = false; toast("Controlla l'anteprima e premi «Salva la firma».", "ok"); }
        catch (x) { toast(x.message, "warn"); } finally { e.target.value = ""; }
      } });
      const salva = el("button", { type: "button", class: "btn primary", id: "f_salva", disabled: true, onclick: async () => {
        try { salva.disabled = true; const x = await api("firma_set", { img: nuova || undefined }); nuova = null; firmaMia = null; toast("Firma salvata nell'archivio.", "ok"); draw(x); }
        catch (e) { salva.disabled = false; toast(e.message, "warn"); }
      } }, "Salva la firma");
      body.append(prev,
        el("div", { class: "row-btns" }, el("label", { class: "btn", for: "f_firma" }, r.firma ? "Sostituisci l'immagine" : "Carica l'immagine della firma"), fileIn,
          r.firma ? el("button", { type: "button", class: "link small", onclick: async () => { if (!confirm("Rimuovere la tua firma grafica dall'archivio? I documenti già firmati restano firmati.")) return; try { firmaMia = null; draw(await api("firma_set", { rimuovi: true })); } catch (e) { toast(e.message, "warn"); } } }, "Rimuovi") : null),
        el("div", { class: "bottom-actions" }, salva),
        el("p", { class: "hint" }, "Coordinatori: " + r.coordinatori.map(c => c.nome + (c.firma ? " ✔ firma" : " – firma da caricare")).join(" · ")));
    };
    api("firma_info").then(draw).catch(e => { body.innerHTML = ""; body.append(el("p", { class: "box warnbox" }, e.message)); });
    return box;
  }

  /* firma grafica del Coordinatore collegato, salvata nell'archivio (Impostazioni › La mia firma) */
  let firmaMia = null;
  UI.API.firmaPropria = async () => {
    if (!isCoord()) throw new Error("Solo i Coordinatori possono firmare come Coordinatore.");
    if (!connected()) throw new Error("Per usare la firma del Coordinatore serve il collegamento all'archivio.");
    if (!firmaMia) { const r = await api("firma_info"); firmaMia = r.firma || ""; }
    if (!firmaMia) { toast("Carica prima la tua firma grafica in Impostazioni › La mia firma.", "warn"); return null; }
    return { nome: S.settings.operatore?.nome || "", ruolo: S.settings.operatore?.ruolo || "Coordinatore", img: firmaMia };
  };
  /* pannello firme nella scheda di un documento interno */
  function firmePanel(rec) {
    const meta = rec.meta || {}, firme = rec.firme || [], me = S.settings.operatore?.nome || "";
    const nomi = [...new Set([...(meta.coordinatori || []), ...firme.map(x => x.nome)])];
    const attese = (meta.coordinatori || []).filter(n => !firme.some(x => x.nome === n));
    const patto = rec.type === "patto";
    const sec = el("section", { class: "sec firme-sec" }, el("h3", {}, patto ? "Firma del proponente" : "Firme dei Coordinatori"));
    if (patto) sec.append(el("p", { class: "hint" }, "Il patto lo firma solo il Coordinatore proponente indicato all'inizio del patto" + (rec.values?.prop_nome ? ": " + rec.values.prop_nome + "." : ". Indicalo e salva.")));
    if (!nomi.length) sec.append(el("p", { class: "muted" }, patto ? "Nessun proponente indicato." : "Nessun Coordinatore attivo nell'archivio."));
    sec.append(el("div", { class: "firme-list" }, nomi.map(n => { const x = firme.find(f => f.nome === n);
      return el("div", { class: "firma-row" + (x ? " ok" : "") }, ic(x ? "check_circle" : "schedule", !!x),
        el("span", { class: "firma-t" }, el("b", {}, n), x ? `Firmato il ${x.quando}` : "In attesa di firma"),
        x && rec.firmeImg?.[x.fileId] ? el("img", { class: "firma-img", src: rec.firmeImg[x.fileId], alt: "Firma di " + n }) : null); })));
    if ((rec.firme_annullate || []).length) sec.append(el("p", { class: "hint" }, "Firme precedenti annullate per modifica del contenuto: " + rec.firme_annullate.map(x => `${x.nome} (${x.annullata})`).join(", ") + "."));
    if (cur.isNew || !connected()) { sec.append(el("p", { class: "hint" }, cur.isNew ? "Si firma dopo aver salvato il documento nell'archivio." : "Per firmare serve la connessione.")); return sec; }
    if (isCoord() && attese.includes(me)) {
      const chk = el("input", { type: "checkbox", id: "f_accetto", onchange: () => btn.disabled = !chk.checked });
      const btn = el("button", { type: "button", class: "btn primary", id: "f_firma_doc", disabled: true, onclick: async () => {
        if (cur.dirty) { toast("Salva prima le modifiche, poi firma.", "warn"); return; }
        btn.disabled = true; status("Firmo il documento…");
        try { const r = await api("firma", { id: rec.id, accetto: true, version: meta.version });
          toast(r.attese.length ? `Documento firmato. Avviso nella campanella di: ${(r.avvisati || []).join(", ") || r.attese.join(", ")}.` : patto ? "Patto firmato dal proponente." : "Documento firmato da tutti i Coordinatori.", "ok");
          await sync({ quiet: true, keepView: true }); openRecord(rec.id, true); }
        catch (e) { btn.disabled = false; toast(e.message, "warn"); if (/carica la tua firma/i.test(e.message)) renderSettings(); }
        finally { status(); }
      } }, ic("draw"), "Firma il documento");
      sec.append(el("label", { class: "opt single accetta" }, chk, " Ho letto il documento e accetto di apporvi la mia firma grafica."), el("div", { class: "row-btns" }, btn));
    } else if (attese.length && puoInterno(rec.type)) {
      sec.append(el("div", { class: "row-btns" }, el("button", { type: "button", class: "btn", onclick: async () => {
        try { const r = await api("firma_richiesta", { id: rec.id }); toast("Richiesta di firma nella campanella di: " + ((r.avvisati || []).join(", ") || r.attese.join(", ")) + ".", "ok"); } catch (e) { toast(e.message, "warn"); } } }, ic("notifications"), "Chiedi la firma ai Coordinatori")));
    }
    if (firme.length && puoInterno(rec.type)) sec.append(el("p", { class: "hint warn-t" }, "Il documento è firmato: se ne modifichi il contenuto le firme vengono annullate e andranno ripetute."));
    sec.append(el("p", { class: "hint" }, "Firma grafica apposta nel Gestionale con dichiarazione di accettazione, data e ora registrate. Non sostituisce la firma digitale qualificata."));
    return sec;
  }
  const canon = (o) => Array.isArray(o) ? "[" + o.map(canon).join(",") + "]" : o && typeof o === "object" ? "{" + Object.keys(o).sort().map(k => JSON.stringify(k) + ":" + canon(o[k])).join(",") + "}" : JSON.stringify(o === undefined ? null : o);
  const fascBadge = (i) => i.collegata ? el("span", { class: "tag-fasc", title: (i.type === "comunicazione" ? "Nata dalla pratica " : "Collegata al fascicolo di ") + i.collegata }, "↳ " + i.collegata)
    : (() => { const n = S.items.filter(x => x.collegata === i.id && FORMS[x.type]?.group === "cittadini").length; return n ? el("span", { class: "tag-fasc root", title: n + " comunicazioni collegate" }, "🔗 " + (n + 1)) : null; })();
  const daFirmare = (i) => isCoord() && (i.firmeAttese || []).includes(S.settings.operatore?.nome);

  /* Coordinatori: autorizzazioni degli operatori per i documenti interni */
  function renderOperatori() {
    const box = el("section", { class: "sec" }, el("h3", {}, "Operatori e autorizzazioni"),
      el("p", { class: "hint" }, "Verbali del Direttivo, resoconti dei Tavoli e schede progetto li creano e modificano i Coordinatori. Qui puoi autorizzare altri componenti del Direttivo, per ciascun tipo di documento. Le modifiche valgono dalla loro prossima sincronizzazione."));
    box.append(el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "btn-nuovo-op", onclick: () => TES.nuovoOperatore(() => { const n = renderOperatori(); box.replaceWith(n); }) }, "+ Aggiungi un operatore"),
      el("button", { type: "button", class: "btn", onclick: () => { S.view = "tessere"; S.lastTab = "tessere"; renderHome(); } }, "Attiva e disattiva gli operatori")));
    const body = el("div", {}, el("p", { class: "muted" }, "Carico l'elenco…")); box.append(body);
    api("ops").then(r => {
      body.innerHTML = "";
      const tipi = Object.keys(r.tipi);
      body.append(el("div", { class: "tbl-wrap" }, el("table", { class: "tbl ops" },
        el("thead", {}, el("tr", {}, el("th", {}, "Operatore"), el("th", {}, "Ruolo"), tipi.map(k => el("th", {}, r.tipi[k])), el("th", {}, "Ultimo accesso"))),
        el("tbody", {}, r.operatori.map(o => {
          const coord = o.permessi.coordinatore;
          if (o.ente) return el("tr", { class: o.attivo ? "ente" : "off" }, el("td", { "data-l": "Operatore" }, el("b", {}, o.nome), o.attivo ? "" : " (chiave revocata)"), el("td", { "data-l": "Ruolo" }, o.ruolo || "—"),
            el("td", { colspan: tipi.length, "data-l": "Accesso" }, el("span", { class: "hint" }, "Solo eventi e criticità · "), el("label", { class: "opt single" }, el("input", { type: "checkbox", checked: !!o.apertura, disabled: !o.attivo, "aria-label": "Apertura eventi – " + o.nome,
              onchange: async (e) => { try { await api("ente_aut", { riga: o.riga, apertura: e.target.checked }); toast(o.nome + (e.target.checked ? " può aprire eventi ed esercitazioni." : " non può più aprire eventi."), "ok"); } catch (x) { toast(x.message, "warn"); e.target.checked = !e.target.checked; } } }), " può aprire eventi ed esercitazioni")),
            el("td", { "data-l": "Ultimo accesso" }, o.ultimo || "—"));
          const boxes = tipi.map(k => el("td", { "data-l": r.tipi[k] }, el("label", { class: "opt single" }, el("input", { type: "checkbox", checked: !!o.permessi.interni[k], disabled: coord || !o.attivo, "aria-label": r.tipi[k] + " – " + o.nome,
            onchange: async () => {
              const sel = [...boxes.map(td => td.querySelector("input"))].map((x, i) => x.checked ? tipi[i] : null).filter(Boolean);
              try { await api("setaut", { riga: o.riga, tipi: sel }); toast("Autorizzazioni di " + o.nome + " aggiornate.", "ok"); } catch (e) { toast(e.message, "warn"); }
            } }), coord ? " sempre" : "")));
          return el("tr", { class: o.attivo ? "" : "off" }, el("td", { "data-l": "Operatore" }, el("b", {}, o.nome), o.attivo ? "" : " (chiave revocata)"), el("td", { "data-l": "Ruolo" }, o.ruolo || "—"), boxes, el("td", { "data-l": "Ultimo accesso" }, o.ultimo || "—"));
        })))));
    }).catch(e => { body.innerHTML = ""; body.append(el("p", { class: "box warnbox" }, e.message)); });
    return box;
  }

  async function downloadAll() {
    try { status("Scarico l'archivio…"); const r = await api("dump", {}, 180000);
      for (const it of r.items) { const rec = it.record || {}; rec.meta = { stato: it.stato, origine: it.origine, ricevuto: it.ricevuto, assegnato: it.assegnato, aggiornato: it.aggiornato, aggiornato_da: it.aggiornato_da, pdf: it.pdf, version: it.version }; await DB.set("rec:" + it.id, rec); }
      S.items = r.items.map(({ record, ...x }) => x); await DB.set("items", S.items);
      toast(`Archivio copiato su questo dispositivo: ${r.items.length} documenti.`, "ok");
    } catch (e) { toast(e.message, "warn"); } finally { status(); }
  }

  /* ============================================================ elenco */
  async function localDrafts() {
    const out = [];
    for (const k of await DB.keys()) if (String(k).startsWith("rec:LOC-")) { const r = await DB.get(k); out.push(r); }
    return out;
  }
  function stBadge(s) { return el("span", { class: "st st-" + String(s || "").replace(/[^A-Za-z]+/g, "-").replace(/-$/, "") }, s || ""); }

  async function renderHome() {
    if (S.view !== "tavoli") PROGETTI.chiudi();                       // 2.21 salva e lascia libera la relazione aperta
    S.view = S.view === "settings" || S.view === "record" || S.view === "privacy" ? (S.lastTab || "cittadini") : S.view;
    if (S.view === "riunioni") { S.view = "direttivo"; S.dirTab = "riunioni"; }                 // 2.9.8: le riunioni sono una scheda del Consiglio Direttivo
    if (isEnte()) S.view = "eventi";                                   // operatore dell'ente: solo eventi e criticità
    if (connected() && TAV && !S.tavoli && !isEnte() && !permessi()?.comune) { S.tavoli = []; TAV.carica().catch(() => { }); }
    S.lastTab = S.view;
    const main = $("#main"); main.innerHTML = ""; main.className = "wide";
    if (permessi()?.consigliere) {                                     // 2.10.1 consigliere comunale: ospite, usa l'App Direttivo
      main.append(el("div", { class: "box", style: "max-width:640px;margin:40px auto" }, el("h2", {}, "Accesso da consigliere comunale"),
        el("p", {}, "La tua chiave è di ospite: segnali come i cittadini, leggi pratiche e Tavoli senza i dati personali dei cittadini e ricevi in incarico le segnalazioni da portare al " + (MARCHIO.comune || "Comune") + "."),
        el("p", {}, "Usa l'App Direttivo con la stessa chiave. Il Gestionale è riservato al Consiglio Direttivo."),
        el("button", { class: "btn", onclick: () => renderSettings() }, "Impostazioni e scollegamento")));
      return;
    }
    document.body.classList.toggle("v-eventi", S.view === "eventi");
    document.body.classList.toggle("ro-livello", connected() && soloLettura());
    if (connected() && LIV_NOTA[livello()] && !S.notaLivVista) { S.notaLivVista = true; toast(LIV_NOTA[livello()], "ok"); }
    const mf = $("#mfind");          // 2.18: fuori dagli elenchi la lente porta alle pratiche con la ricerca aperta (prima si vedeva ma non faceva nulla)
    if (mf) { mf.hidden = isEnte(); mf.onclick = () => { const v = $("#mnav [data-v=cittadini]"); if (!v) return; v.click(); setTimeout(() => { if (S.view === "cittadini" && $("#mfind")) $("#mfind").click(); }, 350); }; }
    if (isM()) {
      if (!["cittadini", "direttivo", "interni", "mappa", "avvisi", "eventi", "tessere", "tavoli", "riunioni", "menu", "volontari", "messaggi", "appunti"].includes(S.view)) { S.view = "cittadini"; S.lastTab = "cittadini"; }
      mChrome(); main.className = "mmain";
      if (!connected()) main.append(el("p", { class: "box" }, "Stai lavorando solo su questo dispositivo. ", el("button", { class: "link", onclick: () => renderSettings() }, "Collegati")));
      if (S.view === "interni") await mInterni(main);
      else if (S.view === "eventi") await EVT.render(main);
      else if (S.view === "tessere") { main.append(el("div", { class: "mtitle" }, el("h2", {}, "Aderenti, Albo e Direttivo"), el("span", {}, "Elenchi e tessere"))); await TES.render(main); }
      else if (S.view === "tavoli") await TAV.render(main);
      else if (S.view === "menu") mSchedaMenu(main);
      else if (S.view === "riunioni") await TAV.renderRiunioni(main);
      else if (S.view === "avvisi") await renderAvvisi(main);
      else if (S.view === "volontari") await renderVolontari(main);
      else if (S.view === "messaggi") { main.append(el("div", { class: "mtitle" }, el("h2", {}, "Messaggi dai cittadini"), el("span", {}, "Scritti a te dall'App Cittadino"))); await renderMessaggi(main); }
      else if (S.view === "appunti") { main.append(el("div", { class: "mtitle" }, el("h2", {}, "Appunti"), el("span", {}, "Idee, problemi e cose da fare"))); await renderAppunti(main); }
      else if (S.view === "direttivo") await CONS.render(main, S.dirTab || "uff");
      else if (S.view === "mappa") { main.append(el("div", { class: "mtitle" }, el("h2", {}, "Mappa"), el("span", {}, "Comunicazioni con il punto indicato"))); renderMappa(main); }
      else mPratiche(main);   // Figma D-APP 01: lo sportello sta nella pagina Avvisi
      window.scrollTo(0, 0); return;
    }
    mChrome(); S.lists = [];
    sideNav();
    const PH = { cittadini: ["Pratiche dei cittadini", "Segnalazioni, proposte, rifiuti, adesioni e Albo volontari ricevuti dall'app dei cittadini, dal link pubblico e dai punti di ascolto."],
      direttivo: ["Consiglio Direttivo", "Comunicazioni ufficiali, comunicazioni dei Coordinatori al Direttivo, riunioni, componenti e referenti di zona."],
      interni: ["Documenti interni", "Regolamenti, verbali dell'Assemblea e del Direttivo, resoconti dei Tavoli tematici, schede progetto e patti di collaborazione."],
      mappa: ["Mappa", "Pratiche con il punto indicato sulla mappa."],
      avvisi: ["Avvisi ai cittadini", "Avvisi del Comitato che compaiono nella pagina «Avvisi» dell'App Cittadino."],
      eventi: ["Eventi e criticità", ""],
      volontari: ["Attività dei volontari", "Riepilogo delle attività pubblicate per i volontari dell'Albo: referenti, risposte dall'App Cittadino e partecipanti del Direttivo."],
      messaggi: ["Messaggi dai cittadini", "Scritti a te dall'App Cittadino da chi ha una tessera del Comitato. Li vedi solo tu."],
      appunti: ["Appunti", "Il tuo spazio per idee, problemi e cose da fare. Una pagina si può pubblicare al Direttivo o inoltrare al Direttivo o a un Tavolo: va nell'ordine del giorno della riunione successiva."],
      documenti: ["Documenti su carta intestata", "Scrivi, apri e modifica documenti Word senza uscire dal Gestionale, sempre con l'intestazione del Comitato."],
      riunioni: ["Riunioni del Direttivo", "Convocazioni con l'ordine del giorno per e-mail e sulla chat del Direttivo almeno 5 giorni prima (48 ore in caso di urgenza), risposte dei componenti, presenze e numero legale (art. 9 del Regolamento comunale)."],
      tavoli: ["Tavoli tematici", "Gruppi di lavoro istituiti dal Direttivo: studiano, preparano proposte e progetti, riferiscono almeno ogni due mesi; decide il Direttivo."],
      tessere: ["Aderenti, Albo e Direttivo", "Aderenti al Comitato, iscritti all'Albo dei Volontari e componenti del Consiglio Direttivo, con le tessere: rilascio, invio del codice e revoca."],
      cartaceo: ["Modulo cartaceo", "Moduli consegnati su carta al punto di ascolto o ricevuti per e-mail, da ricopiare nell'archivio."] }[S.view] || ["", ""];
    const col = el("div", { class: "gcol" }), rcol = S.view === "cittadini" ? colonnaDestra() : null;
    main.append(el("div", { class: "gwrap" + (rcol ? " has-r" : "") }, col, rcol));
    if (S.view !== "eventi") { const lg = { direttivo: MARCHIO.logoDirettivo, tavoli: MARCHIO.logoTavoli }[S.view], tx = [el("h1", {}, PH[0]), el("p", {}, PH[1])];      // 2.16 loghi di Direttivo e Tavoli
      col.append(lg ? el("div", { class: "phead con-lg" }, el("img", { class: "ph-lg", src: lg, alt: "" }), el("div", {}, ...tx)) : el("div", { class: "phead" }, ...tx)); }
    if (S.view === "cittadini" || S.view === "avvisi") col.append(bannerSportello());
    if (!connected()) col.append(el("p", { class: "box" }, "Stai lavorando solo su questo dispositivo: i documenti interni restano qui finché non ti colleghi all'archivio. ", el("button", { class: "link", onclick: () => renderSettings() }, "Collegati")));
    if (S.view === "cittadini") renderCittadini(col);
    else if (S.view === "interni") await renderInterni(col);
    else if (S.view === "mappa") renderMappa(col);
    else if (S.view === "direttivo") await CONS.render(col, S.dirTab || "uff");
    else if (S.view === "avvisi") await renderAvvisi(col);
    else if (S.view === "volontari") await renderVolontari(col);
    else if (S.view === "messaggi") await renderMessaggi(col);
    else if (S.view === "appunti") await renderAppunti(col);
    else if (S.view === "documenti") await DOCW.render(col);
    else if (S.view === "eventi") await EVT.render(col);
    else if (S.view === "tessere") await TES.render(col);
    else if (S.view === "tavoli") await TAV.render(col);
    else if (S.view === "riunioni") await TAV.renderRiunioni(col);
    else renderCartaceo(col);
  }


  /* Impostazioni › Avvisi ai cittadini: per quanto tempo l'archivio conserva gli avvisi scaduti e le bozze (decidono i Coordinatori) */
  const CONSERVA_OPZ = [[30, "30 giorni"], [90, "3 mesi"], [180, "6 mesi"], [365, "1 anno"], [730, "2 anni"], [0, "Sempre (non cancellarli)"]];
  const conservaTesto = (g) => (CONSERVA_OPZ.find(o => o[0] === g) || [0, g + " giorni"])[1];
  function renderConservaAvvisi() {
    const sec = el("section", { class: "sec", id: "sec-conserva-avvisi" }, el("h3", {}, "Avvisi ai cittadini · conservazione"),
      el("p", { class: "hint" }, "Per quanto tempo l'archivio tiene gli avvisi dopo che non servono più: gli avvisi scaduti si contano dalla data «fino al», le bozze dall'ultima modifica. Passato questo tempo vengono cancellati. Gli avvisi ancora visibili ai cittadini e quelli pubblicati senza scadenza non si cancellano mai."));
    const corpo = el("div", {}, el("p", { class: "muted" }, "Caricamento…")); sec.append(corpo);
    api("avvisi_config").then(r => {
      corpo.innerHTML = "";
      if (!isCoord()) { corpo.append(el("p", {}, el("b", {}, "Conservazione: "), conservaTesto(r.conserva), el("span", { class: "muted" }, " · la decidono i Coordinatori."))); return; }
      const sel = el("select", { id: "avv_conserva", "aria-label": "Conserva gli avvisi" }, CONSERVA_OPZ.map(([g, l]) => el("option", { value: String(g), selected: g === r.conserva }, l)));
      const info = el("p", { class: "hint" }, r.daEliminare ? `Con l'impostazione attuale ${r.daEliminare === 1 ? "1 avviso è" : r.daEliminare + " avvisi sono"} da cancellare: succede alla prossima apertura dell'elenco.` : "");
      corpo.append(el("div", { class: "field" }, el("label", { class: "lab", for: "avv_conserva" }, "Conserva gli avvisi scaduti e le bozze per"), sel),
        el("button", { type: "button", class: "btn primary", id: "avv_conserva_salva", onclick: async () => {
          const g = Number(sel.value);
          if (g && !confirm(`Gli avvisi scaduti da più di ${conservaTesto(g)} e le bozze ferme da più di ${conservaTesto(g)} verranno cancellati dall'archivio. Continuare?`)) return;
          try { const x = await api("avvisi_config", { giorni: g }); info.textContent = ""; toast(`Conservazione degli avvisi: ${conservaTesto(x.conserva)}.` + (x.eliminati ? ` Cancellati ${x.eliminati} avvisi vecchi.` : ""), "ok"); }
          catch (e) { toast(e.message || String(e), "warn"); } } }, "Salva"), info);
    }).catch(e => { corpo.innerHTML = ""; corpo.append(el("p", { class: "muted" }, "Impostazione non disponibile: " + (e.message || e))); });
    return sec;
  }
  /* ---------------- avvisi ai cittadini (2.4): li pubblicano i Coordinatori, l'App Cittadino li legge da …/exec?avvisi=1 ---------------- */
  const AVV_TIPI = ["Comitato", "Assemblea", "Sportello", "Lavori", "Viabilità", "Altro"];
  /* date dello sportello: secondo e ultimo martedì del mese, ore 17-18 (come nell'App Cittadino) */
  function dateSportello(n) {
    const out = [], now = new Date();
    for (let m = 0; m < 14 && out.length < n; m++) { const first = new Date(now.getFullYear(), now.getMonth() + m, 1), mese = first.getMonth(), tue = [];
      for (let d = new Date(first); d.getMonth() === mese; d.setDate(d.getDate() + 1)) if (d.getDay() === 2) tue.push(new Date(d));
      [tue[1], tue[tue.length - 1]].forEach(d => { const f = new Date(d); f.setHours(18, 0, 0, 0); const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        if (f > now && out.length < n && !out.some(x => x.iso === iso)) out.push({ iso, d }); }); }
    return out;
  }
  /* banner dello sportello nel Gestionale (2.4.7): stessa data che vedono i cittadini (chiusure e spostamenti dagli avvisi
     «Sportello» pubblicati e visibili) e, per i Coordinatori, i pulsanti per l'avviso di chiusura o di spostamento */
  const oraFineG = (ora) => { const m = String(ora || "").match(/(\d{1,2})(?:[.:](\d{2}))?\s*$/); return m ? [+m[1], +(m[2] || 0)] : [18, 0]; };
  function sportelliG(n) {
    const oggi = UI.today(), ch = new Map();
    (S.avvisi || []).forEach(a => { if (a.stato === "Pubblicato" && a.chiuso && (!a.dal || a.dal <= oggi) && (!a.al || a.al >= oggi)) ch.set(a.chiuso, a); });
    const L = dateSportello(n + 4).map(x => { const a = ch.get(x.iso) || null; return { ...x, chiuso: !!a, avviso: a, spostatoA: a && a.spostato || "" }; });
    ch.forEach((a, iso) => { if (!a.spostato) return; const [h, mi] = oraFineG(a.ora), f = new Date(a.spostato + "T00:00"); f.setHours(h, mi, 0, 0);
      if (f > new Date() && !L.some(x => x.iso === a.spostato && !x.chiuso)) L.push({ iso: a.spostato, d: new Date(a.spostato + "T00:00"), chiuso: false, avviso: a, recupero: iso, ora: a.ora || "" }); });
    return L.sort((x, y) => x.d - y.d).slice(0, n);
  }
  let spoCarica = null;
  function bannerSportello() {
    const box = el("section", { class: "spo-g", "aria-label": "Sportello del Comitato" });
    if (S.avvisi === undefined && connected() && !spoCarica) spoCarica = apiC("avvisi_list").then(r => { S.avvisi = r.avvisi || []; S.avvisiPuoi = !!r.puoi; S.avvisiConserva = r.conserva; S.avvisiDir = r.direttivo || S.avvisiDir || []; })
      .catch(() => { }).finally(() => { spoCarica = null; document.querySelectorAll(".spo-g").forEach(b => b.replaceWith(bannerSportello())); });
    const T = sportelliG(4), s0 = T[0]; if (!s0) return box;
    const Mai = (t) => t.replace(/^./, c => c.toUpperCase()), ora = (x) => "ore " + (x.ora || "17–18");
    const sp = s0.chiuso && s0.spostatoA, aperto = T.find(x => !x.chiuso), s1 = T[1];
    box.classList.toggle("chiuso", !!s0.chiuso);
    box.append(el("div", { class: "spo-k" }, "SPORTELLO DEL COMITATO · " + (s0.chiuso ? (sp ? "SPOSTATO" : "CHIUSO") : s0.recupero ? "NUOVA DATA" : "PROSSIMO APPUNTAMENTO")),
      el("div", { class: "spo-row" },
        el("div", { class: "spo-tile", "aria-hidden": "true" }, el("small", {}, s0.d.toLocaleDateString("it-IT", { weekday: "short" }).replace(".", "").toUpperCase()), el("b", {}, String(s0.d.getDate())), el("small", {}, s0.d.toLocaleDateString("it-IT", { month: "short" }).replace(".", "").toUpperCase())),
        el("div", { class: "spo-t" }, el("b", {}, Mai(giornoLungo(s0.iso)) + (s0.chiuso ? ": sportello " + (sp ? "spostato" : "chiuso") : "")),
          el("span", {}, s0.chiuso ? (s0.avviso.testo || (sp ? "Lo sportello di questa data si tiene in un altro giorno." : "In questa data lo sportello non si tiene.")).slice(0, 160) : ora(s0) + (MARCHIO.sportello ? " · " + MARCHIO.sportello : "")))),
      el("div", { class: "spo-pills" },
        el("span", { class: "spo-pill" }, sp ? "Nuova data: " + giornoLungo(sp) + ", ore " + (s0.avviso.ora || "17–18") : s0.chiuso ? (aperto ? "Prossimo sportello aperto: " + giornoLungo(aperto.iso) + ", " + ora(aperto) : "Nessuna data aperta") : s0.recupero ? "Al posto di " + giornoLungo(s0.recupero) : "2° e ultimo martedì del mese"),
        !s0.chiuso && s1 ? el("span", { class: "spo-pill" }, "Poi: " + giornoLungo(s1.iso) + (s1.chiuso ? (s1.spostatoA ? " (spostato)" : " (chiuso)") : "")) : null));
    if (S.avvisi === undefined && connected()) box.append(el("small", { class: "spo-nota" }, "Controllo gli avvisi di chiusura…"));
    else if (!connected()) box.append(el("small", { class: "spo-nota" }, "Senza collegamento: le chiusure pubblicate non sono visibili qui."));
    if (connected() && isGuida()) {
      const prossimo = T.find(x => !x.chiuso && !x.recupero) || dateSportello(1)[0];
      const altra = prossimo.iso !== s0.iso ? " del " + new Date(prossimo.iso + "T12:00").toLocaleDateString("it-IT", { day: "numeric", month: "short" }) : "";
      const apri = (modo) => { avvEd = { tipo: "Sportello", chiuso: prossimo.iso, dal: UI.today(), al: prossimo.iso, stato: "Pubblicato", _modo: modo }; if (S.view === "record" && cur && cur.dirty && !confirmLeave()) return; S.view = "avvisi"; S.lastTab = "avvisi"; renderHome(); };
      box.append(el("div", { class: "spo-az" },
        s0.chiuso && s0.avviso ? el("button", { type: "button", class: "btn small spo-b", onclick: () => { avvEd = { ...s0.avviso }; S.view = "avvisi"; S.lastTab = "avvisi"; renderHome(); } }, "Modifica l'avviso") : null,
        el("button", { type: "button", class: "btn small spo-b spo-chiudi", title: "Avviso ai cittadini: sportello di " + giornoLungo(prossimo.iso) + " chiuso", onclick: () => apri("chiudi") }, "Avviso di chiusura" + altra),
        el("button", { type: "button", class: "btn small spo-b spo-sposta", title: "Avviso ai cittadini: sportello di " + giornoLungo(prossimo.iso) + " spostato", onclick: () => apri("sposta") }, "Sposta la data" + altra)));
    }
    return box;
  }
  const giornoLungo = (iso) => new Date(iso + "T12:00").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
  const piuGiorni = (n) => { const d = new Date(Date.now() + n * 864e5); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const statoAvv = (a) => { const o = UI.today(); if (a.stato !== "Pubblicato") return "bozza"; if (a.al && a.al < o) return "scaduto"; if (a.dal && a.dal > o) return "futuro"; return "visibile"; };
  const AVV_ST = { visibile: ["Pubblicato", "ok"], futuro: ["Programmato", "info"], scaduto: ["Scaduto", "off"], bozza: ["Bozza", "warn"] };
  let avvF = "attivi", avvEd = null;
  /* foto degli avvisi (2.4.3): fino a 3, ridotte qui (lato lungo 1280 px, JPEG) prima dell'invio; nell'archivio stanno su Drive */
  const AVV_TESTO_MAX = 10000, AVV_FOTO_MAX = 3, avvFotoCache = new Map();
  function avvFotoDati(f) {
    if (f.data) return Promise.resolve(f.data);
    if (!avvFotoCache.has(f.id)) avvFotoCache.set(f.id, api("avviso_foto", { foto: f.id }).then(r => r.data || "").catch(() => { avvFotoCache.delete(f.id); return ""; }));
    return avvFotoCache.get(f.id);
  }
  function avvFotoImg(f, cls) {
    const im = el("img", { class: cls || "avv-foto", alt: "Foto dell'avviso", loading: "lazy" });
    avvFotoDati(f).then(d => { if (d) im.src = d; else im.replaceWith(el("span", { class: (cls || "avv-foto") + " vuota" }, "foto non disponibile")); });
    im.onclick = () => { if (!im.src) return; const o = el("div", { class: "avv-zoom", role: "dialog", "aria-label": "Foto dell'avviso", onclick: () => o.remove() }, el("img", { src: im.src, alt: "Foto dell'avviso" }), el("button", { type: "button", class: "btn small" }, "Chiudi")); document.body.append(o); };
    return im;
  }
  function avvRiduciFoto(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => { const k = Math.min(1, 1280 / Math.max(im.width, im.height)), w = Math.round(im.width * k), h = Math.round(im.height * k);
        const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
        URL.revokeObjectURL(url); let q = 0.8, d = c.toDataURL("image/jpeg", q); while (d.length > 600000 && q > 0.4) { q -= 0.1; d = c.toDataURL("image/jpeg", q); } res(d); };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("«" + file.name + "» non è un'immagine leggibile (usa JPEG o PNG; le foto HEIC dell'iPhone vanno prima convertite o scattate come «Più compatibile»).")); };
      im.src = url;
    });
  }
  const avvFotoNorm = (L) => (L || []).map(f => typeof f === "string" ? { id: f } : f).filter(f => f && (f.id || f.data));
  async function renderAvvisi(box) {
    const m = isM();
    if (m) box.append(el("div", { class: "mtitle" }, el("h2", {}, "Avvisi ai cittadini"), el("span", {}, "Compaiono nella pagina «Avvisi» dell'App Cittadino")), bannerSportello());
    if (!connected()) { box.append(el("p", { class: "box" }, "Gli avvisi stanno nell'archivio: per vederli e pubblicarli serve il collegamento. ", el("button", { class: "link", onclick: () => renderSettings() }, "Collegati"))); return; }
    const w = el("div", { class: "avv" }); box.append(w);
    w.append(el("p", { class: "muted" }, "Caricamento…"));
    let r; try { r = await apiC("avvisi_list"); } catch (e) { w.innerHTML = ""; w.append(el("p", { class: "box warnbox" }, "Avvisi non disponibili: " + (e.message || e))); return; }
    S.avvisi = r.avvisi || []; S.avvisiPuoi = !!r.puoi; S.avvisiConserva = r.conserva; S.avvisiDir = r.direttivo || S.avvisiDir || [];
    if (r.eliminati) toast(`${r.eliminati} avvisi vecchi cancellati dall'archivio (conservazione: ${conservaTesto(r.conserva)}).`, "ok");
    disegnaAvvisi(w);
  }
  /* 2.12.1 Cittadini e territorio › Attività dei volontari: riepilogo (in programma, concluse, comunicazioni e bozze) */
  let volFiltro = "programma";
  /* 2.27 attività dei volontari in base ai patti di collaborazione */
  const PATTO_ST = { "In vigore": "ok", "Da sottoscrivere": "warn", "Scaduto": "off", "Non accolto": "off" };
  function pattiBox(P, puoi) {
    if (!P.length) return el("section", { class: "vr-pt" }, el("h3", {}, "Patti di collaborazione"), el("p", { class: "muted" }, "Nessun patto in archivio. Quando ne registri uno nei documenti interni, da qui crei le attività dei volontari che prevede."));
    const d = (s) => s ? s.split("-").reverse().join("/") : "";
    return el("section", { class: "vr-pt" }, el("h3", {}, "Patti di collaborazione"), el("p", { class: "muted" }, "Parti dal patto per organizzare le attività: luogo e lavori previsti si compilano da soli e restano collegati."),
      el("div", { class: "vr-ptg" }, P.map(p => { const prog = p.attivita.filter(a => a.fase === "programma"), n = p.voci.filter(v => p.fatte[v]).length, ok = p.stato === "In vigore";
        return el("article", { class: "vr-ptc", "data-patto": p.id }, el("div", { class: "vr-h" }, el("div", {}, el("small", { class: "vr-d" }, [p.numero ? "Patto n. " + p.numero : p.id, p.zona].filter(Boolean).join(" · ")), el("b", {}, p.titolo)), el("span", { class: "avv-st " + PATTO_ST[p.stato] }, p.stato)),
          el("p", { class: "vr-ptd" }, p.stato === "Da sottoscrivere" ? "Le attività si preparano in bozza e si pubblicano dopo la firma con il Comune, che attiva l'assicurazione." : [p.firma ? "Firmato il " + d(p.firma) : "", p.scadenza ? (p.stato === "Scaduto" ? "scaduto il " : "scade il ") + d(p.scadenza) : p.durata ? "durata: " + p.durata : ""].filter(Boolean).join(", ")),
          el("div", { class: "vr-ptn" }, ...[[prog.length, "in programma"], [p.svolte, p.svolte === 1 ? "svolta" : "svolte"], [p.persone, p.persone === 1 ? "persona" : "persone"], [String(p.ore).replace(".", ","), "ore dichiarate"]].map(([x, l]) => el("span", {}, el("b", {}, String(x)), l))),
          p.voci.length ? el("details", { class: "vr-det" }, el("summary", {}, "Lavori previsti: " + n + " su " + p.voci.length + " già organizzati"), el("ul", { class: "vr-ptv" }, p.voci.map(v => el("li", { class: p.fatte[v] ? "ok" : "" }, el("span", {}, v), p.fatte[v] ? el("small", {}, p.fatte[v] + (p.fatte[v] === 1 ? " attività" : " attività")) : puoi && (ok || p.stato === "Da sottoscrivere") ? el("button", { type: "button", class: "link small", onclick: () => daPatto(p, v) }, "Organizza") : null)))) : null,
          el("div", { class: "inrow" }, puoi && (ok || p.stato === "Da sottoscrivere") ? el("button", { type: "button", class: "btn small primary", "data-da-patto": p.id, onclick: () => daPatto(p) }, svgI("piu", 15), "Nuova attività") : null, el("button", { type: "button", class: "btn small", onclick: () => openRecord(p.id) }, "Apri il patto"))); })));
  }
  function daPatto(p, voce) {
    S.patti = S.patti || [p]; const l = p.luogo.split("\n")[0].slice(0, 140);
    avvEd = { tipo: "Comitato", titolo: (voce || p.titolo).slice(0, 80), testo: voce ? "Attività del patto di collaborazione «" + p.titolo + "»." : "", dal: UI.today(), al: "", per: "volontari", stato: "Bozza", att: { patto: p.id, pattoTitolo: p.titolo, voce: voce || "", ritrovo: l } }; S.view = "avvisi"; S.lastTab = "avvisi"; renderHome(); window.scrollTo(0, 0);
  }
  /* nel modulo dell'attività: scelta del patto e del lavoro previsto, con le regole del patto */
  function pattoCampo(v, ridisegna, tit) {
    const b = el("div", { class: "avv-campo", id: "avv_patto_box" });
    const dis = () => { b.innerHTML = ""; const P = S.patti || [], p = P.find(x => x.id === v.att.patto), d = (s) => s.split("-").reverse().join("/");
      const sel = el("select", { id: "avv_patto", onchange: e => { const n = P.find(x => x.id === e.target.value); v.att.patto = n ? n.id : ""; v.att.pattoTitolo = n ? n.titolo : ""; v.att.voce = ""; if (n && !v.att.ritrovo) { v.att.ritrovo = n.luogo.split("\n")[0].slice(0, 140); const r = $("#avv_att_ritrovo"); if (r) r.value = v.att.ritrovo; } dis(); ridisegna(); } }, el("option", { value: "" }, "Nessun patto"), P.filter(x => x.stato !== "Non accolto" || x.id === v.att.patto).map(x => el("option", { value: x.id, selected: x.id === v.att.patto ? "selected" : null }, x.titolo + (x.stato === "In vigore" ? "" : " (" + x.stato.toLowerCase() + ")"))));
      if (v.att.patto && !p) sel.append(el("option", { value: v.att.patto, selected: "selected" }, v.att.pattoTitolo || v.att.patto));
      b.append(el("label", { class: "lab", for: "avv_patto" }, "Patto di collaborazione"), sel);
      if (p && p.voci.length) b.append(el("label", { class: "lab", for: "avv_voce" }, "Lavoro previsto dal patto"), el("select", { id: "avv_voce", onchange: e => { v.att.voce = e.target.value; if (v.att.voce && (!v.titolo || v.titolo === p.titolo.slice(0, 80) || p.voci.some(x => x.slice(0, 80) === v.titolo))) { v.titolo = v.att.voce.slice(0, 80); tit.value = v.titolo; } ridisegna(); } }, el("option", { value: "" }, "Non specificato"), p.voci.map(x => el("option", { value: x, selected: x === v.att.voce ? "selected" : null }, x.length > 90 ? x.slice(0, 88) + "…" : x))));
      if (p) b.append(el("small", { class: p.stato === "In vigore" ? "muted" : "avv-pw" }, p.stato === "In vigore" ? "Patto in vigore dal " + d(p.firma) + (p.scadenza ? " al " + d(p.scadenza) + ": il giorno deve cadere in questo periodo" : "") + ". Controlla che l'assicurazione prevista copra questa attività." : p.stato === "Da sottoscrivere" ? "Il patto non è ancora sottoscritto con il Comune: salva in bozza e pubblica dopo la firma." : "Il patto è scaduto: rinnovalo prima di pubblicare."), p.risorse || p.sostegno ? el("small", { class: "muted" }, [p.risorse ? "Risorse del patto: " + p.risorse.slice(0, 240) : "", p.sostegno ? "Dal Comune: " + p.sostegno : ""].filter(Boolean).join(" · ")) : null);
      else b.append(el("small", { class: "muted" }, "Facoltativo. Se l'attività rientra in un patto, scegli quale: si controllano firma e scadenza e l'attività entra nel suo riepilogo.")); };
    dis(); api("vol_patti").then(r => { const era = JSON.stringify(S.patti); S.patti = r.patti; if (b.isConnected || !era) { if (JSON.stringify(r.patti) !== era && !b.contains(document.activeElement)) dis(); } }).catch(() => { }); return b;
  }
  async function renderMessaggi(box) { const b = el("div", {}); box.append(b); await MSG.render(b); }
  async function renderVolontari(box) {
    if (isM()) box.append(el("div", { class: "mtitle" }, el("h2", {}, "Attività dei volontari"), el("span", {}, "Riepilogo, referenti e risposte")));
    if (!connected()) { box.append(el("p", { class: "box" }, "Le attività stanno nell'archivio: per vederle serve il collegamento. ", el("button", { class: "link", onclick: () => renderSettings() }, "Collegati"))); return; }
    const w = el("div", { class: "vr" }); box.append(w); w.append(el("p", { class: "muted" }, "Caricamento…"));
    let r; try { r = await apiC("vol_riepilogo"); } catch (e) { w.innerHTML = ""; w.append(el("p", { class: "box warnbox" }, "Riepilogo non disponibile: " + (e.message || e))); return; }
    const A = r.attivita || [], V = r.volontari; let PT = null; try { PT = await apiC("vol_patti"); S.patti = PT.patti; } catch (e) { }
    const disegna = () => {
      w.innerHTML = "";
      const n = (f) => A.filter(a => a.fase === f).length, rispTot = A.reduce((t, a) => t + a.conta.si + a.conta.forse + a.conta.no + a.conta.msg, 0);
      const prog = A.filter(a => a.fase === "programma"), senzaRef = prog.filter(a => !a.referenti.length).length, scoperte = prog.filter(a => a.posti && a.conta.si + a.direttivo.length < a.posti).length;
      const kpi = (num, t, s, tono) => el("div", { class: "vr-k" + (tono ? " " + tono : "") }, el("b", {}, String(num)), el("span", {}, t), s ? el("small", {}, s) : null);
      w.append(el("div", { class: "vr-kpi" }, kpi(n("programma"), "In programma", scoperte ? scoperte + " con posti ancora da coprire" : "posti coperti", scoperte ? "warn" : ""),
        kpi(n("conclusa"), "Concluse", ""), kpi(rispTot, "Risposte dei volontari", "dall'App Cittadino con la tessera"), V ? kpi(V.length, "Volontari che hanno risposto", "") : kpi(n("comunicazione"), "Comunicazioni", "")));
      if (senzaRef) w.append(el("p", { class: "box warnbox" }, senzaRef === 1 ? "Un'attività in programma non ha referenti: aprila in «Avvisi ai cittadini» e scegline almeno uno." : senzaRef + " attività in programma non hanno referenti."));
      if (PT) w.append(pattiBox(PT.patti, PT.puoi && S.avvisiPuoi !== false && isCoord()));
      const F = [["programma", "In programma"], ["conclusa", "Concluse"], ["comunicazione", "Comunicazioni"], ["bozza", "Bozze"], ["tutte", "Tutte"]];
      w.append(el("div", { class: "vr-bar" }, el("div", { class: "avv-tipi", role: "group", "aria-label": "Filtro" }, F.map(([k, l]) => el("button", { type: "button", class: "avv-f" + (volFiltro === k ? " on" : ""), "aria-pressed": volFiltro === k ? "true" : "false",
        onclick: () => { volFiltro = k; disegna(); } }, l + (k === "tutte" ? "" : " (" + n(k) + ")")))),
        S.avvisiPuoi !== false ? el("button", { type: "button", class: "btn", onclick: () => { S.view = "avvisi"; S.lastTab = "avvisi"; renderHome(); } }, svgI("piu", 16), "Nuova attività in «Avvisi»") : null));
      const L = A.filter(a => volFiltro === "tutte" || a.fase === volFiltro);
      if (!L.length) w.append(el("p", { class: "muted vr-vuoto" }, "Nessuna attività in questo elenco."));
      const gg = (a) => a.data ? new Date(a.data + "T12:00").toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) + (a.inizio ? " · " + a.inizio + (a.fine ? "–" + a.fine : "") : "") : (a.dal ? "dal " + a.dal.split("-").reverse().join("/") : "");
      const pill = (t, k) => el("span", { class: "avv-st " + k }, t);
      const FASE = { programma: ["In programma", "info"], conclusa: ["Conclusa", "off"], comunicazione: ["Comunicazione", "ok"], bozza: ["Bozza", "warn"] };
      L.forEach(a => {
        const c = a.conta, pres = c.si + a.direttivo.length;
        const card = el("article", { class: "vr-c" },
          el("div", { class: "vr-h" }, el("div", {}, el("small", { class: "vr-d" }, gg(a) + (a.ambito ? " · " + a.ambito : "")), el("b", {}, a.titolo)), pill(...FASE[a.fase])),
          el("div", { class: "vr-r" }, el("span", { class: "lab" }, "Referenti"), a.referenti.length ? el("span", {}, a.referenti.join(" e ")) : el("span", { class: "vr-no" }, "nessun referente")),
          a.patto ? el("div", { class: "vr-r" }, el("span", { class: "lab" }, "Patto"), el("span", {}, el("button", { type: "button", class: "link", onclick: () => openRecord(a.patto) }, a.pattoTitolo || a.patto), a.voce ? el("small", { class: "muted", style: "display:block" }, a.voce) : null)) : null,
          a.ritrovo ? el("div", { class: "vr-r" }, el("span", { class: "lab" }, "Ritrovo"), el("span", {}, a.ritrovo)) : null,
          a.data ? el("div", { class: "vr-r" }, el("span", { class: "lab" }, a.fase === "conclusa" ? "Presenti (dichiarati)" : "Partecipano"),
            el("span", { class: "vr-pres" }, el("b", {}, String(pres)), a.posti ? el("span", { class: "muted" }, " su " + a.posti + " che servono") : null,
              a.posti ? el("span", { class: "vr-bar-p", "aria-hidden": "true" }, el("i", { style: "width:" + Math.min(100, Math.round(pres / a.posti * 100)) + "%" })) : null)) : null,
          el("div", { class: "avv-risp-n" }, a.data ? [pill(c.si + " partecipano", "ok"), pill(c.forse + " forse", "warn"), pill(c.no + " non possono", "off")] : null, c.msg ? pill(c.msg + (c.msg === 1 ? " messaggio" : " messaggi"), "info") : null,
            a.direttivo.length ? pill("Direttivo: " + a.direttivo.join(", "), "info") : null));
        if (a.risposte && a.risposte.length) card.append(el("details", { class: "vr-det" }, el("summary", {}, `Risposte dei volontari (${a.risposte.length})`),
          el("div", { class: "tbl-wrap" }, el("table", { class: "avv-risp-t" }, el("thead", {}, el("tr", {}, el("th", {}, "Volontario"), el("th", {}, "Tessera"), el("th", {}, "Partecipa"), el("th", {}, "Messaggio"), el("th", {}, "Aggiornata"))),
            el("tbody", {}, a.risposte.map(x => el("tr", {}, el("td", {}, x.nome), el("td", {}, x.tessera), el("td", {}, x.disp || "—"), el("td", {}, x.testo || ""), el("td", {}, x.agg))))))));
        else if (!a.risposte && c.si + c.forse + c.no + c.msg) card.append(el("small", { class: "muted" }, "Nomi e messaggi li vedono i Coordinatori, il Segretario e i referenti dell'attività."));
        w.append(card);
      });
      if (V) w.append(el("section", { class: "vr-v" }, el("h3", {}, "Volontari che hanno risposto"), el("p", { class: "muted" }, "Conteggio dalle risposte nell'App Cittadino: «Svolte» sono le attività concluse a cui il volontario aveva risposto «Partecipo». Visibile solo ai Coordinatori e al Segretario."),
        V.length ? el("div", { class: "tbl-wrap" }, el("table", { class: "avv-risp-t" }, el("thead", {}, el("tr", {}, ["Volontario", "Tessera", "Svolte", "Partecipo", "Forse", "Non posso", "Messaggi", "Ultima risposta"].map(t => el("th", {}, t)))),
          el("tbody", {}, V.map(v => el("tr", {}, el("td", {}, v.nome), el("td", {}, v.tessera), el("td", {}, el("b", {}, String(v.fatte))), el("td", {}, String(v.si)), el("td", {}, String(v.forse)), el("td", {}, String(v.no)), el("td", {}, String(v.msg)), el("td", {}, v.ultima))))))
          : el("p", { class: "muted" }, "Nessun volontario ha ancora risposto dall'App Cittadino.")));
    };
    disegna();
  }
  function disegnaAvvisi(w) {
    document.querySelectorAll(".spo-g").forEach(b => b.replaceWith(bannerSportello()));      // il banner segue subito chiusure e spostamenti
    w.innerHTML = "";
    if (avvEd) return editorAvviso(w, avvEd);
    const L = S.avvisi || [], cnt = { attivi: 0, bozze: 0, passati: 0 };
    L.forEach(a => { const s = statoAvv(a); cnt[s === "bozza" ? "bozze" : s === "scaduto" ? "passati" : "attivi"]++; });
    w.append(el("p", { class: "hint" }, "Quello che pubblichi qui compare nella pagina «Avvisi» dell'App Cittadino alla prossima apertura (entro 5 minuti), dal giorno indicato fino alla scadenza. Gli avvisi «Solo i volontari dell'Albo» non compaiono lì: vanno nella pagina «Volontari» dell'app, che si apre a chi si iscrive all'Albo. Nel Portale non compaiono. L'allerta meteo non si scrive qui: l'app la prende da sola da AllertaLiguria."));
    const bar = el("div", { class: "avv-bar" },
      ...[["attivi", "Pubblicati e programmati"], ["bozze", "Bozze"], ["passati", "Scaduti"]].map(([k, l]) => el("button", { type: "button", class: "avv-f" + (avvF === k ? " on" : ""), onclick: () => { avvF = k; disegnaAvvisi(w); } }, `${l} ${cnt[k]}`)),
      S.avvisiPuoi ? el("button", { type: "button", class: "btn primary", id: "avv-nuovo", onclick: () => { avvEd = { tipo: "Comitato", dal: UI.today(), al: piuGiorni(14), stato: "Pubblicato" }; disegnaAvvisi(w); } }, "+ Nuovo avviso") : null);
    w.append(bar);
    if (!S.avvisiPuoi) w.append(el("p", { class: "box" }, "Pubblicano e modificano gli avvisi i Coordinatori e il Segretario. Tu li vedi come appaiono ai cittadini."));
    if (S.avvisiConserva !== undefined) w.append(el("p", { class: "hint avv-cons" }, (S.avvisiConserva ? `Gli avvisi scaduti e le bozze restano nell'archivio per ${conservaTesto(S.avvisiConserva)}, poi si cancellano. ` : "Gli avvisi restano nell'archivio senza limite di tempo. "),
      el("button", { type: "button", class: "link small", onclick: () => { renderSettings(); setTimeout(() => $("#sec-conserva-avvisi")?.scrollIntoView({ block: "start" }), 400); } }, "Cambia nelle Impostazioni")));
    const vis = L.filter(a => { const s = statoAvv(a); return avvF === "bozze" ? s === "bozza" : avvF === "passati" ? s === "scaduto" : s === "visibile" || s === "futuro"; });
    if (!vis.length) w.append(el("p", { class: "muted avv-vuoto" }, avvF === "attivi" ? "Nessun avviso visibile ai cittadini in questo momento." : "Nessun avviso."));
    vis.forEach(a => { const s = statoAvv(a), [sl, sc] = AVV_ST[s];
      w.append(el("article", { class: "avv-card" },
        el("div", { class: "avv-top" }, el("span", { class: "avv-occ" }, a.tipo.toUpperCase() + (a.dal ? " · dal " + dIt(a.dal) : "")), a.per === "volontari" ? el("span", { class: "avv-st vol" }, "Solo volontari dell'Albo") : null, a.evidenza ? el("span", { class: "avv-st info" }, "In evidenza") : null, el("span", { class: "avv-st " + sc }, sl)),
        el("h3", {}, a.titolo), a.per === "volontari" && a.att ? el("div", { class: "avv-att" }, attRighe(a.att).map(([k, x]) => el("span", {}, el("b", {}, k + ": "), x))) : null, a.chiuso ? el("p", { class: "avv-chiuso" }, a.spostato ? `Sportello di ${giornoLungo(a.chiuso)} spostato a ${giornoLungo(a.spostato)}, ore ${a.ora || "17–18"}: il banner dello sportello lo mostra` : "Sportello chiuso " + giornoLungo(a.chiuso) + ": il banner dello sportello nell'app lo mostra") : null,
        a.testo ? el("p", { class: "avv-txt" }, a.testo) : null,
        a.per === "volontari" && a.risp ? rispVolontari(a) : null,
        (a.foto || []).length ? el("div", { class: "avv-fotos" }, avvFotoNorm(a.foto).map(f => avvFotoImg(f))) : null,
        a.link ? el("a", { href: a.link, target: "_blank", rel: "noopener", class: "small" }, a.link) : null,
        el("p", { class: "avv-meta" }, (a.al ? "Visibile fino al " + dIt(a.al) : "Senza scadenza") + " · " + a.id + " · " + (a.aggDa ? "aggiornato da " + a.aggDa : "scritto da " + a.da)),
        S.avvisiPuoi ? el("div", { class: "avv-az" },
          el("button", { type: "button", class: "btn small", onclick: () => { avvEd = { ...a }; disegnaAvvisi(w); } }, "Modifica"),
          el("button", { type: "button", class: "btn small", onclick: () => salvaAvviso(w, { ...a, stato: a.stato === "Pubblicato" ? "Bozza" : "Pubblicato" }) }, a.stato === "Pubblicato" ? "Ritira (torna bozza)" : "Pubblica"),
          el("button", { type: "button", class: "link small danger", onclick: async () => { if (!confirm(`Eliminare l'avviso «${a.titolo}»? Sparisce anche dall'app dei cittadini.`)) return;
            try { const x = await api("avviso_delete", { id: a.id }); S.avvisi = x.avvisi; toast("Avviso eliminato.", "ok"); disegnaAvvisi(w); } catch (e) { toast(e.message || String(e), "warn"); } } }, "Elimina")) : null)); });
  }
  async function salvaAvviso(w, a) {
    try { const x = await api("avviso_save", { avviso: { ...a, foto: avvFotoNorm(a.foto).map(f => f.id ? { id: f.id } : { data: f.data }) } }); S.avvisi = x.avvisi; avvEd = null;
      toast(a.stato === "Pubblicato" ? (a.dal && a.dal > UI.today() ? `Avviso programmato: i cittadini lo vedranno dal ${dIt(a.dal)}.` : "Avviso pubblicato: i cittadini lo vedono alla prossima apertura dell'app.") : "Avviso salvato come bozza: i cittadini non lo vedono.", "ok");
      disegnaAvvisi(w); } catch (e) { toast(e.message || String(e), "warn"); }
  }
  /* 2.12 risposte dei volontari dall'App Cittadino (con la tessera) e componenti del Direttivo che partecipano */
  function rispVolontari(a) {
    const r = a.risp, c = r.conta || {}, att = !!(a.att && a.att.data), R = r.risposte;
    const pill = (t, k) => el("span", { class: "avv-st " + k }, t);
    const box = el("div", { class: "avv-risp" }, el("div", { class: "avv-risp-n" }, el("b", {}, "Risposte dei volontari: "),
      att ? [pill(c.si + " partecipano", "ok"), pill(c.forse + " forse", "warn"), pill(c.no + " non possono", "off")] : null, c.msg ? pill(c.msg + " messaggi", "info") : null,
      !att && !c.msg ? el("span", { class: "muted" }, "nessuna") : null),
      (r.direttivo || []).length ? el("small", { class: "muted" }, "Dal Direttivo partecipano: " + r.direttivo.join(", ")) : null);
    if (R && R.length) box.append(el("details", {}, el("summary", {}, `Vedi le risposte (${R.length})`),
      el("div", { class: "tbl-wrap" }, el("table", { class: "avv-risp-t" }, el("thead", {}, el("tr", {}, el("th", {}, "Volontario"), el("th", {}, "Tessera"), el("th", {}, "Partecipa"), el("th", {}, "Messaggio"), el("th", {}, "Aggiornata"))),
        el("tbody", {}, R.map(x => el("tr", {}, el("td", {}, x.nome), el("td", {}, x.tessera), el("td", {}, x.disp || "—"), el("td", {}, x.testo || ""), el("td", {}, x.agg))))))));
    else if (!R && (c.si + c.forse + c.no + c.msg)) box.append(el("small", { class: "muted" }, "Nomi e messaggi li vedono i Coordinatori, il Segretario e i referenti dell'attività."));
    return box;
  }
  function attRighe(t) {
    const g = t.data ? new Date(t.data + "T12:00").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }) : "";
    return [["Quando", [g, t.inizio ? "dalle " + t.inizio + (t.fine ? " alle " + t.fine : "") : ""].filter(Boolean).join(", ")], ["Ritrovo", t.ritrovo], ["Cosa portare", t.portare], ["Referenti", (t.referenti && t.referenti.length ? t.referenti.join(" e ") : t.referente)], ["Servono", +t.posti ? t.posti + " volontari" : ""], ["Ambito", t.ambito], ["Patto", t.patto ? t.pattoTitolo : ""]].filter(x => x[1]);
  }
  function editorAvviso(w, a) {
    const v = { tipo: "Comitato", titolo: "", testo: "", link: "", dal: UI.today(), al: "", evidenza: false, chiuso: "", spostato: "", ora: "", per: "tutti", ...a }; v.foto = avvFotoNorm(v.foto);
    v.att = { data: "", inizio: "", fine: "", ritrovo: "", portare: "", referente: "", posti: "", ambito: "", patto: "", pattoTitolo: "", voce: "", ...(a.att || {}) };
    v.att.referenti = (v.att.referenti || []).slice();
    let modoSpo = v._modo || (v.spostato ? "sposta" : "chiudi"); delete v._modo;
    const anteprima = el("div", { class: "avv-prev" });
    const ridisegna = () => { anteprima.innerHTML = ""; anteprima.append(el("small", { class: "avv-occ c" }, (v.per === "volontari" ? "SOLO VOLONTARI · " : "") + v.tipo.toUpperCase() + (v.dal ? " · dal " + dIt(v.dal) : "")), el("b", {}, v.titolo || "Titolo dell'avviso"), el("span", { class: "avv-prev-t" }, v.testo || "Testo dell'avviso"));
      if (v.per === "volontari" && (v.att.data || v.att.ritrovo)) anteprima.append(el("div", { class: "avv-att" }, attRighe(v.att).map(([k, x]) => el("span", {}, el("b", {}, k + ": "), x))));
      // come nell'App Cittadino: al massimo 3 righe, le foto si vedono solo aprendo la comunicazione
      const tl = anteprima.querySelector(".avv-prev-t"); requestAnimationFrame(() => { const oltre = tl.scrollHeight > tl.clientHeight + 2;
        if (oltre || v.foto.length) anteprima.insertBefore(el("span", { class: "avv-prev-leggi" }, (oltre ? "Leggi tutto" : "Apri la comunicazione") + (v.foto.length ? ` · ${v.foto.length} foto` : "")), tl.nextSibling); });
      if (v.tipo === "Sportello" && v.chiuso) { const sp = modoSpo === "sposta" && v.spostato;
        anteprima.append(el("div", { class: "avv-spo" }, el("small", {}, "SPORTELLO DEL COMITATO · " + (sp ? "SPOSTATO" : "CHIUSO")), el("b", {}, giornoLungo(v.chiuso).replace(/^./, c => c.toUpperCase()) + ": sportello " + (sp ? "spostato" : "chiuso")),
          el("span", {}, v.testo || (sp ? "Lo sportello di questa data si tiene in un altro giorno." : "In questa data lo sportello non si tiene.")),
          sp ? el("span", { class: "avv-spo-pill" }, "Nuova data: " + giornoLungo(v.spostato) + ", ore " + (v.ora || "17–18")) : null)); } };
    const campo = (lab, inp, extra) => el("label", { class: "avv-campo" }, el("span", { class: "lab" }, lab), inp, extra || null);
    const conta = el("small", { class: "muted" });
    const tit = el("input", { id: "avv_titolo", type: "text", maxlength: 80, value: v.titolo, oninput: e => { v.titolo = e.target.value; conta.textContent = `${v.titolo.length}/80`; ridisegna(); } });
    const contaT = el("small", { class: "muted" });
    const tes = el("textarea", { id: "avv_testo", rows: 10, maxlength: AVV_TESTO_MAX, oninput: e => { v.testo = e.target.value; contaT.textContent = `${v.testo.length}/${AVV_TESTO_MAX}`; ridisegna(); } }); tes.value = v.testo; contaT.textContent = `${v.testo.length}/${AVV_TESTO_MAX}`;
    /* foto */
    const fotoBox = el("div", { class: "avv-fotoed" });
    const fileInp = el("input", { type: "file", id: "avv_foto", accept: "image/jpeg,image/png,image/*", multiple: true, hidden: true, onchange: async e => {
      const files = [...e.target.files]; e.target.value = "";
      for (const f of files) { if (v.foto.length >= AVV_FOTO_MAX) { toast(`Al massimo ${AVV_FOTO_MAX} foto per avviso.`, "warn"); break; }
        try { v.foto.push({ data: await avvRiduciFoto(f) }); } catch (x) { toast(x.message, "warn"); } }
      disegnaFoto(); ridisegna(); } });
    const disegnaFoto = () => { fotoBox.innerHTML = "";
      v.foto.forEach((f, i) => fotoBox.append(el("div", { class: "avv-fotoit" }, avvFotoImg(f),
        el("button", { type: "button", class: "avv-fotox", "aria-label": `Togli la foto ${i + 1}`, title: "Togli la foto", onclick: () => { v.foto.splice(i, 1); disegnaFoto(); ridisegna(); } }, "×"))));
      if (v.foto.length < AVV_FOTO_MAX) fotoBox.append(el("button", { type: "button", class: "btn small", id: "avv_foto_agg", onclick: () => fileInp.click() }, "+ Aggiungi foto"));
      fotoBox.append(fileInp); };
    disegnaFoto();
    const tipi = el("div", { class: "avv-tipi", role: "radiogroup", "aria-label": "Tipo di avviso" }, AVV_TIPI.map(t => el("button", { type: "button", class: "avv-f" + (v.tipo === t ? " on" : ""), "aria-pressed": v.tipo === t ? "true" : "false",
      onclick: (e) => { v.tipo = t; tipi.querySelectorAll("button").forEach(b => { b.classList.toggle("on", b === e.currentTarget); b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false"); }); boxChiuso.hidden = t !== "Sportello"; if (t !== "Sportello") { v.chiuso = ""; v.spostato = ""; v.ora = ""; } ridisegna(); } }, t)));
    /* sportello chiuso: si sceglie una delle prossime date e il banner dell'App Cittadino diventa «Sportello chiuso» */
    const alInp = el("input", { id: "avv_al", type: "date", value: v.al, onchange: e => { v.al = e.target.value; } });
    const dd = dateSportello(8); if (v.chiuso && !dd.some(x => x.iso === v.chiuso)) dd.unshift({ iso: v.chiuso });
    /* 2.4.7: chiusura o spostamento a un'altra data (anche non di martedì), con l'orario se diverso da 17–18 */
    const titoloAuto = () => { if (!v.chiuso) return; const g = giornoLungo(v.chiuso);
      if (!v.titolo || /^Sportello (chiuso|spostato)/.test(v.titolo)) { v.titolo = modoSpo === "sposta" && v.spostato ? "Sportello spostato a " + giornoLungo(v.spostato) : "Sportello chiuso " + g; tit.value = v.titolo; conta.textContent = `${v.titolo.length}/80`; }
      const fine = modoSpo === "sposta" && v.spostato > v.chiuso ? v.spostato : v.chiuso; if (!v.al || v.al < fine || /^Sportello/.test(v.titolo)) { v.al = fine; alInp.value = v.al; } };
    const selCh = el("select", { id: "avv_chiuso", onchange: e => { v.chiuso = e.target.value; boxSposta.hidden = !v.chiuso; titoloAuto(); ridisegna(); } },
      el("option", { value: "" }, "Nessuna: avviso generico sullo sportello"), dd.map(x => el("option", { value: x.iso, selected: v.chiuso === x.iso }, giornoLungo(x.iso).replace(/^./, c => c.toUpperCase()))));
    const spoData = el("input", { id: "avv_spostato", type: "date", min: UI.today(), value: v.spostato, onchange: e => { v.spostato = e.target.value; titoloAuto(); ridisegna(); } });
    const spoOra = el("input", { id: "avv_ora", type: "text", maxlength: 30, placeholder: "17–18", value: v.ora, oninput: e => { v.ora = e.target.value; ridisegna(); } });
    const boxNuova = el("div", { class: "avv-date" }, campo("Nuova data", spoData), campo("Orario (se diverso da 17–18)", spoOra));
    const modi = el("div", { class: "avv-tipi", role: "radiogroup", "aria-label": "Chiusura o spostamento" }, [["chiudi", "Sportello chiuso"], ["sposta", "Spostato a un'altra data"]].map(([k, l]) =>
      el("button", { type: "button", class: "avv-f" + (modoSpo === k ? " on" : ""), id: "avv_modo_" + k, "aria-pressed": modoSpo === k ? "true" : "false", onclick: (e) => { modoSpo = k;
        modi.querySelectorAll("button").forEach(b => { b.classList.toggle("on", b === e.currentTarget); b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false"); });
        boxNuova.hidden = k !== "sposta"; if (k !== "sposta") { v.spostato = ""; v.ora = ""; spoData.value = ""; spoOra.value = ""; } titoloAuto(); ridisegna(); } }, l)));
    boxNuova.hidden = modoSpo !== "sposta";
    const boxSposta = el("div", { class: "avv-campo" }, el("span", { class: "lab" }, "Cosa succede quel giorno?"), modi, boxNuova); boxSposta.hidden = !v.chiuso;
    const boxChiuso = el("div", { class: "avv-campo avv-chbox" }, el("label", { class: "lab", for: "avv_chiuso" }, "Quale sportello è chiuso o spostato?"), selCh, boxSposta,
      el("small", { class: "muted" }, "Se scegli una data, nell'App Cittadino, nel Portale, nel banner del sito e nel Gestionale il banner dello sportello di quel giorno diventa «Sportello chiuso» o «Sportello spostato», con il testo dell'avviso e la nuova data o il prossimo sportello aperto."));
    boxChiuso.hidden = v.tipo !== "Sportello" || v.per === "volontari";
    /* 2.9.2 destinatari: tutti i cittadini (pagina Avvisi) o solo i volontari dell'Albo (pagina «Volontari» dell'App Cittadino) */
    const optAmb = (() => { try { for (const sc of FORMS.albo.sections) for (const x of sc.fields) if (x.id === "attivita") return x.opts; } catch (e) { } return []; })();
    const ai = (k, attr) => el("input", { id: "avv_att_" + k, value: v.att[k] || "", ...attr, oninput: e => { v.att[k] = e.target.value; if (k === "data" && v.att.data && (!v.al || v.al < v.att.data)) { v.al = v.att.data; alInp.value = v.al; } ridisegna(); } });
    /* 2.12 referenti dell'attività: 1 o 2 componenti del Direttivo (dall'App Direttivo possono aggiungersi o togliersi) */
    const refBox = el("div", { class: "avv-campo", id: "avv_refbox" });
    const disegnaRef = () => { refBox.innerHTML = ""; const D = [...new Set([...(S.avvisiDir || []), ...v.att.referenti])];
      refBox.append(el("span", { class: "lab" }, "Referenti dell'attività (almeno 1, al massimo 2, del Direttivo)"),
        el("div", { class: "avv-tipi", role: "group", "aria-label": "Referenti" }, D.map(n => { const on = v.att.referenti.includes(n);
          return el("button", { type: "button", class: "avv-f" + (on ? " on" : ""), "aria-pressed": on ? "true" : "false", onclick: () => {
            if (on) v.att.referenti = v.att.referenti.filter(x => x !== n); else { if (v.att.referenti.length >= 2) { toast("Al massimo 2 referenti: togli prima uno dei due.", "warn"); return; } v.att.referenti.push(n); }
            v.att.referente = v.att.referenti.join(" e "); disegnaRef(); ridisegna(); } }, n); })),
        el("small", { class: "muted" }, D.length ? "Il nome dei referenti compare nell'avviso ai volontari. Dall'App Direttivo i componenti possono aggiungersi (fino a 2) o togliersi se resta un altro referente." : "Nessun componente del Direttivo trovato: controlla il foglio Operatori.")); };
    disegnaRef();
    const boxAtt = el("div", { class: "avv-campo avv-chbox", id: "avv_attbox" }, el("span", { class: "lab" }, "Attività dei volontari (facoltativo: per un avviso generico ai volontari lascia vuoto)"),
      pattoCampo(v, ridisegna, tit),
      el("div", { class: "avv-date" }, campo("Giorno", ai("data", { type: "date", min: UI.today() })), campo("Dalle", ai("inizio", { type: "time" })), campo("Alle", ai("fine", { type: "time" }))),
      campo("Ritrovo", ai("ritrovo", { type: "text", maxlength: 140, placeholder: "es. " + (MARCHIO.esempioLuogo || "piazza della chiesa") })),
      campo("Cosa portare", ai("portare", { type: "text", maxlength: 200, placeholder: "es. guanti, scarpe chiuse, acqua" })),
      refBox,
      el("div", { class: "avv-date" }, campo("Volontari che servono", ai("posti", { type: "number", min: 0, max: 999 })),
        campo("Ambito", el("select", { id: "avv_att_ambito", onchange: e => { v.att.ambito = e.target.value; ridisegna(); } }, [""].concat(optAmb).map(o => el("option", { value: o, selected: o === v.att.ambito ? "selected" : null }, o || "—"))))),
      el("small", { class: "muted" }, "L'avviso resta visibile fino al giorno dell'attività. I volontari con la tessera rispondono dall'App Cittadino (partecipo, forse, non posso e un messaggio): le risposte compaiono sotto l'avviso e le vedono anche i referenti nell'App Direttivo."));
    boxAtt.hidden = v.per !== "volontari";
    const perBox = el("div", { class: "avv-tipi", role: "radiogroup", "aria-label": "Per chi è l'avviso" }, [["tutti", "Tutti i cittadini"], ["volontari", "Solo i volontari dell'Albo"]].map(([k, l]) =>
      el("button", { type: "button", id: "avv_per_" + k, class: "avv-f" + (v.per === k ? " on" : ""), "aria-pressed": v.per === k ? "true" : "false", onclick: (e) => { v.per = k;
        perBox.querySelectorAll("button").forEach(b => { b.classList.toggle("on", b === e.currentTarget); b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false"); });
        boxAtt.hidden = k !== "volontari"; boxChiuso.hidden = v.tipo !== "Sportello" || k === "volontari"; if (k === "volontari") { v.chiuso = ""; v.spostato = ""; }
        $("#avv_pubblica").textContent = k === "volontari" ? "Pubblica per i volontari" : "Pubblica nell'app dei cittadini"; ridisegna(); } }, l)));
    conta.textContent = `${v.titolo.length}/80`; ridisegna();
    w.append(el("section", { class: "sec avv-ed" }, el("h3", {}, a.id ? "Modifica avviso " + a.id : "Nuovo avviso"),
      el("div", { class: "lab" }, "Per chi è"), perBox, el("div", { class: "lab" }, "Tipo di avviso"), tipi, boxChiuso, boxAtt,
      campo("Titolo (massimo 80 caratteri)", tit, conta),
      campo(`Testo (massimo ${AVV_TESTO_MAX} caratteri; nell'app dei cittadini si vedono le prime 3 righe; «Leggi tutto» apre la comunicazione completa con le foto)`, tes, contaT),
      el("div", { class: "avv-campo" }, el("span", { class: "lab" }, `Foto (facoltative, al massimo ${AVV_FOTO_MAX})`), fotoBox,
        el("small", { class: "muted" }, "JPEG o PNG dal telefono o dal PC: il Gestionale le rimpicciolisce prima di inviarle. Niente volti riconoscibili, targhe o dati personali senza consenso.")),
      campo("Collegamento (facoltativo, deve iniziare con https://)", el("input", { id: "avv_link", type: "url", value: v.link, placeholder: "https://…", oninput: e => { v.link = e.target.value.trim(); } })),
      el("div", { class: "avv-date" }, campo("Visibile dal", el("input", { id: "avv_dal", type: "date", value: v.dal, onchange: e => { v.dal = e.target.value; ridisegna(); } })),
        campo("Fino al (compreso)", alInp)),
      el("label", { class: "avv-ck" }, el("input", { type: "checkbox", id: "avv_evid", checked: !!v.evidenza, onchange: e => { v.evidenza = e.target.checked; } }), "In evidenza: resta in cima alla lista dei cittadini"),
      el("div", { class: "lab" }, "Anteprima nell'App Cittadino"), anteprima,
      el("div", { class: "avv-az" },
        el("button", { type: "button", class: "btn primary", id: "avv_pubblica", onclick: () => { if (v.chiuso && modoSpo === "sposta" && !v.spostato) { toast("Scegli la nuova data dello sportello.", "warn"); spoData.focus(); return; }
          if (v.per === "volontari" && v.att.data && !v.att.referenti.length) { toast("Scegli almeno un referente dell'attività.", "warn"); refBox.scrollIntoView({ block: "center" }); return; } salvaAvviso(w, { ...v, stato: "Pubblicato" }); } }, v.per === "volontari" ? "Pubblica per i volontari" : "Pubblica nell'app dei cittadini"),
        el("button", { type: "button", class: "btn", id: "avv_bozza", onclick: () => salvaAvviso(w, { ...v, stato: "Bozza" }) }, "Salva come bozza"),
        el("button", { type: "button", class: "link", onclick: () => { avvEd = null; disegnaAvvisi(w); } }, "Annulla")),
      el("p", { class: "hint" }, "Scrivi per tutti i cittadini: niente nomi di persone o dati personali negli avvisi.")));
    tit.focus();
  }
  /* ---------------- 2.15 allegati presi dall'archivio: appunti (copia PDF) e documenti su carta intestata (PDF o Word) */
  const attLocale = (nome, mime, b64, titolo, desc) => { const k = /^image\/(jpeg|png|webp|gif)$/.test(mime) ? "image" : mime === "application/pdf" ? "pdf" : "other", a = { local: true, kind: k, name: nome, mime, title: titolo || nome.replace(/\.[^.]+$/, ""), desc: desc || "" };
    if (k === "image") a.data = "data:" + mime + ";base64," + b64; else a.b64 = b64; return a; };
  const pesoAtt = (L) => L.filter(a => a.local).reduce((n, a) => n + ((a.b64 || a.data || "").length * 0.75), 0), MAXATT = 18 * 1048576;
  function mettiAtt(store, L) { let n = 0, no = 0; L.forEach(a => { if (store.atts.filter(x => x.local).length >= 12 || pesoAtt(store.atts) + pesoAtt([a]) > MAXATT) { no++; return; } store.atts.push(a); n++; }); if (no) toast(no + (no === 1 ? " file non aggiunto" : " file non aggiunti") + ": massimo 12 file e 18 MB in tutto.", "warn"); return n; }
  /* appunti della riunione: si allegano da soli al verbale o al resoconto, nella copia inviata con la convocazione */
  async function attSeduta(s) {
    const st = { atts: [] }; if (!(s.appunti || []).length) return undefined; toast("Allego gli appunti della riunione…");
    for (const p of s.appunti) { const D1 = "Appunto " + p.id + " di " + p.autore + ", allegato alla convocazione n. " + s.numero;
      try { if (p.pdf) { const f = (await api("file", { fileId: p.pdf }, 120000)).file; mettiAtt(st, [attLocale(p.nome || f.name, f.mime, f.b64, p.titolo, D1)]); } else { const r = await api("appunto_pdf", { id: p.id }, 120000); mettiAtt(st, [attLocale(r.nome, "application/pdf", r.b64, p.titolo, D1)]); }
        for (const a of p.files || []) { const f = (await api("file", { fileId: a.id }, 120000)).file; mettiAtt(st, [attLocale(a.nome, a.mime || f.mime, f.b64, a.nome.replace(/\.[^.]+$/, ""), "File dell'appunto " + p.id)]); } }
      catch (e) { toast("Appunto «" + p.titolo + "» non allegato: " + e.message, "warn"); } }
    return st.atts.length ? st.atts : undefined;
  }
  function daArchivio(tipo, store, att) {
    const com = tipo === "comunicazione", fatto = (L) => { const n = mettiAtt(store, L), a = att(); if (a && a.redraw) a.redraw(); store.onChange && store.onChange(); return n; };
    const finestra = (tit, sotto, ...k) => { const f = el("div", { class: "sheet-bg", onclick: e => { if (e.target === f) f.remove(); } }, el("div", { class: "sheet da-s", role: "dialog", "aria-modal": "true", "aria-label": tit }, el("h2", {}, tit), el("p", { class: "hint" }, sotto), ...k)); document.body.append(f); return f; };
    const scegli = (L, riga, vuoto) => { const q = el("input", { type: "search", class: "agg-q", placeholder: "Cerca", "aria-label": "Cerca" }), out = el("div", { class: "agg-l" }), sel = new Set();
      const dis = () => { const t = q.value.trim().toLowerCase(), F1 = L.filter(x => !t || JSON.stringify(riga(x)).toLowerCase().includes(t)); out.innerHTML = ""; if (!F1.length) out.append(el("p", { class: "hint" }, L.length ? "Nessun risultato." : vuoto));
        F1.slice(0, 80).forEach(x => { const [b, s] = riga(x); out.append(el("label", { class: "agg-p", "data-da": x.id }, el("input", { type: "checkbox", checked: sel.has(x) ? "checked" : null, onchange: e => { e.target.checked ? sel.add(x) : sel.delete(x); } }), el("span", { style: "flex:1" }, el("b", {}, b), el("small", {}, s)))); }); };
      q.oninput = dis; dis(); return { nodo: el("div", { class: "agg" }, q, out), sel }; };
    const appunti = async () => {
      let D1; try { D1 = await apiC("appunti_list"); } catch (e) { toast(e.message, "warn"); return; }
      const tn = tipo === "verbale_tavolo" ? (v => typeof v === "string" ? v : ((v && v.sel) || [])[0] || "")(store.values.tavolo) : "", dove = (x) => (x.inoltri || []).map(i => i.nome), mio = (x) => tn ? dove(x).includes(tn) : dove(x).includes("Consiglio Direttivo");
      const L = D1.direttivo.slice().sort((a, b) => mio(b) - mio(a)), S1 = scegli(L, x => [x.titolo, [x.autore, x.id, dove(x).length ? "inoltrato a " + dove(x).join(", ") : "pubblicato al Direttivo", (x.allegati || []).length ? x.allegati.length + " file" : ""].filter(Boolean).join(" · ")], "Nessun appunto inoltrato o pubblicato."), fi = el("input", { type: "checkbox", id: "da-file", checked: "checked" });
      const ok = el("button", { type: "button", class: "btn primary", id: "da-ok", onclick: async () => { if (!S1.sel.size) { toast("Scegli almeno un appunto.", "warn"); return; } ok.disabled = true; ok.textContent = "Preparo gli allegati…"; const A = [];
        try { for (const x of S1.sel) { const r = await api("appunto_pdf", { id: x.id }, 120000); A.push(attLocale(r.nome, "application/pdf", r.b64, x.titolo, "Appunto " + x.id + " di " + x.autore)); if (fi.checked) for (const a of r.allegati) { const f0 = (await api("file", { fileId: a.id }, 120000)).file; A.push(attLocale(a.nome, a.mime || f0.mime, f0.b64, a.nome.replace(/\.[^.]+$/, ""), "File dell'appunto " + x.id)); } }
          const n = fatto(A); f.remove(); if (n) toast(n === 1 ? "1 allegato aggiunto: salva il documento." : n + " allegati aggiunti: salva il documento.", "ok"); } catch (e) { ok.disabled = false; ok.textContent = "Allega"; toast(e.message, "warn"); } } }, "Allega");
      const f = finestra("Allega dagli appunti", "Si allega una copia in PDF com'è oggi: se l'appunto cambia, il documento conserva la copia.", S1.nodo, el("label", { class: "opt single" }, fi, " Allega anche i file dell'appunto"), el("div", { class: "inrow" }, ok, el("button", { type: "button", class: "btn", onclick: () => f.remove() }, "Annulla")));
    };
    const carta = async () => {
      let D1; try { D1 = await apiC("doc_elenco"); } catch (e) { toast(e.message, "warn"); return; }
      const puoPdf = DOCW && DOCW.puoPdf(); if (com && !puoPdf) { toast("Per una comunicazione ufficiale serve il PDF del documento: aprila dal Gestionale sul computer.", "warn"); return; }
      let fmt = puoPdf ? "pdf" : "word"; const S1 = scegli(D1.documenti, x => [x.nome, [x.tipo === "relazione" ? "Relazione" : "Lettera", x.id, "aggiornato il " + String(x.aggiornato).slice(0, 10) + " da " + x.agg_da].join(" · ")], "Nessun documento su carta intestata.");
      const seg = com || !puoPdf ? null : el("div", { class: "seg tes-seg", role: "group", "aria-label": "Formato" }, [["pdf", "PDF"], ["word", "Word"]].map(([k, l]) => el("button", { type: "button", "data-fmt": k, "aria-pressed": k === fmt ? "true" : "false", onclick: e => { fmt = k; seg.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false")); } }, l)));
      const ok = el("button", { type: "button", class: "btn primary", id: "da-ok", onclick: async () => { if (!S1.sel.size) { toast("Scegli almeno un documento.", "warn"); return; } ok.disabled = true; ok.textContent = fmt === "pdf" ? "Preparo il PDF…" : "Allego…"; const A = [];
        try { for (const x of S1.sel) { const r = await api("doc_apri", { id: x.id }, 180000), d = "Documento " + x.id + " su carta intestata, versione " + x.ver;
            if (fmt === "pdf") A.push(attLocale(x.nome + ".pdf", "application/pdf", UI.bytesToB64(await DOCW.pdf(x, b64ToBytes(r.b64))), x.nome, d)); else A.push(attLocale(x.nome + ".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", r.b64, x.nome, d)); }
          const n = fatto(A); if (com && n) { const ta = document.querySelector('.field[data-id="allegati_elenco"] textarea'); if (ta) { const g = ta.value.split("\n").map(z => z.trim()).filter(Boolean); A.slice(0, n).forEach(a => { if (!g.includes(a.title)) g.push(a.title); }); ta.value = g.join("\n"); ta.dispatchEvent(new Event("input", { bubbles: true })); } }
          f.remove(); if (n) toast((n === 1 ? "1 documento allegato" : n + " documenti allegati") + ": controllalo e salva.", "ok"); } catch (e) { ok.disabled = false; ok.textContent = "Allega"; toast(e.message, "warn"); } } }, "Allega");
      const f = finestra("Allega da carta intestata", com ? "Il documento entra in PDF in coda alla lettera, che resta un solo file, e il titolo si aggiunge all'elenco degli allegati." : "Si allega una copia della versione attuale. In PDF entra nel PDF finale del documento; in Word resta un file a parte.", S1.nodo, seg, el("div", { class: "inrow" }, ok, el("button", { type: "button", class: "btn", onclick: () => f.remove() }, "Annulla")));
    };
    return [com ? null : el("button", { type: "button", class: "btn", id: "att-app", onclick: appunti }, "+ Dagli appunti"), el("button", { type: "button", class: "btn", id: "att-carta", onclick: carta }, "+ Da carta intestata")].filter(Boolean);
  }
  /* 2.13 Appunti: modulo comune con l'App Direttivo (src/appunti.js) */
  async function renderAppunti(box) {
    if (!connected()) { box.append(el("p", { class: "box" }, "Collegati all'archivio per usare gli Appunti.")); return; }
    const b = el("div", {}); box.append(b); await APPUNTI.render(b, S.appId || null);
  }
  /* menu laterale del PC (voci di menu della grafica Figma) */
  const VOCI = [["cittadini", "Pratiche dei cittadini", "inbox"], ["direttivo", "Consiglio Direttivo", "send"], ["tavoli", "Tavoli tematici", "persone"], ["appunti", "Appunti", "nota"], ["documenti", "Documenti su carta intestata", "word"], ["interni", "Documenti interni", "file"], ["avvisi", "Avvisi ai cittadini", "megafono"], ["messaggi", "Messaggi dai cittadini", "mail"], ["volontari", "Attività dei volontari", "cuore"], ["mappa", "Mappa", "map"], ["cartaceo", "Modulo cartaceo", "pen"], ["eventi", "Eventi e criticità", "allerta"], ["tessere", "Aderenti, Albo e Direttivo", "tessera"]];
  function sideNav() {
    const nav = $("#snav"); if (!nav) return; nav.innerHTML = "";
    const cnt = { messaggi: MSG ? MSG.nuovi() : 0, eventi: EVT ? EVT.nonLette() : 0, cittadini: S.items.filter(i => i.stato === "Nuovo").length, interni: S.items.filter(i => daFirmare(i) && !FORMS[i.type]?.uscita).length, direttivo: S.items.filter(i => daFirmare(i) && FORMS[i.type]?.uscita).length };
    const att = ["record", "settings"].includes(S.view) ? (S.view === "settings" ? "" : S.lastTab) : S.view;
    // 2.9.10: voci raggruppate per argomento (stessi gruppi del Menu sul telefono)
    const GRP = [["Pratiche", ["cittadini", "cartaceo", "mappa"]], ["Consiglio Direttivo", ["direttivo", "tavoli", "appunti", "documenti", "interni"]], ["Cittadini e territorio", ["messaggi", "avvisi", "volontari", "eventi", "tessere"]]];
    const ord = GRP.flatMap(g => g[1]).concat(VOCI.map(v => v[0]).filter(k => !GRP.some(g => g[1].includes(k))));
    const gTit = {}; GRP.forEach(([t, ks]) => { gTit[ks[0]] = t; });
    ord.map(k => VOCI.find(v => v[0] === k)).filter(Boolean).filter(([k]) => !isEnte() || k === "eventi").forEach(([k, l, icn]) => (!isEnte() && gTit[k] ? nav.append(el("div", { class: "snav-g", role: "presentation" }, gTit[k])) : null, nav.append(el("button", { class: "tab" + (att === k ? " on" : ""), type: "button", role: "tab", "aria-selected": att === k ? "true" : "false",
      onclick: () => { if (S.view === "record" && cur && cur.dirty && !confirmLeave()) return; if (APPUNTI.aperta()) APPUNTI.chiudi(); S.appId = null; if (k === "tavoli") TAV.inizio(); if (k === "messaggi") MSG.apri(""); S.view = k; S.lastTab = k; S.filters.type = ""; renderHome(); } }, svgI(icn, 20), el("span", { class: "tl" }, l),
      cnt[k] ? el("span", { class: "badge new", title: k === "cittadini" ? "Nuove da vedere" : k === "eventi" ? "Criticità non lette" : k === "messaggi" ? "Conversazioni da leggere" : "Da firmare" }, String(cnt[k])) : null))));
    const set = $("#btn-settings"); if (set) set.classList.toggle("on", S.view === "settings" || S.view === "privacy");
    // Figma D-PC 01: riquadro «Modalità evento attiva» in fondo alla barra laterale (non sul cruscotto stesso)
    const sx = $("#side-extra"), ev = EVT && EVT.dati && EVT.dati.attivo;
    if (sx) { sx.innerHTML = ""; if (ev && S.view !== "eventi" && !isEnte()) { const es = ev.tipo === "Esercitazione";
      sx.append(el("div", { class: "side-box " + (es ? "warn" : "warn") }, el("div", { class: "k" }, svgI("allerta", 16), es ? "ESERCITAZIONE IN CORSO" : "MODALITÀ EVENTO ATTIVA"),
        el("p", {}, (es ? "Prova: " + ev.titolo : (ev.livello && ev.livello !== "Nessuna" ? "Allerta " + ev.livello.toLowerCase() : ev.titolo)) + " · presidio del Comitato " + String(ev.presidio || "non attivo").toLowerCase()),
        el("button", { type: "button", class: "btn", onclick: () => { S.view = "eventi"; S.lastTab = "eventi"; renderHome(); } }, "Cruscotto evento", svgI("freccia", 16)))); } }
  }
  /* colonna destra (oltre 1380 px): avvisi della campanella */
  function colonnaDestra() {
    const ns = (S.notifiche || []).slice(0, 4);
    const icn = (t) => ({ nuova: ["inbox", ""], risposta: ["mail", "ok"], firma: ["firma", "acc"], pec: ["send", "info"], inviata: ["send", "info"], errore: ["allerta", "acc"], progetto: ["nota", "info"], cittadino: ["mail", "ok"] }[t] || ["bell", ""]);
    const ev = EVT && EVT.dati && EVT.dati.attivo, crs = ev ? (EVT.dati.criticita || []) : [];
    const riga = (t, n, tono) => el("div", { class: "rv-r" }, el("span", {}, t), el("b", { class: "rv-n " + (tono || "") }, String(n)));
    const evBox = ev ? el("section", { class: "rbox rv" }, el("div", { class: "rv-chips" }, ev.tipo === "Esercitazione" ? el("span", { class: "ev-chip gold" }, "Esercitazione") : el("span", { class: "ev-chip gold" }, "Allerta " + String(ev.livello || "").toLowerCase()), ev.zona ? el("span", { class: "ev-chip" }, "Zona " + ev.zona) : null),
      el("h3", { class: "rv-t" }, ev.titolo),
      el("div", { class: "rv-r" }, el("span", {}, "Presidio del Comitato"), el("span", { class: "ev-chip " + (ev.presidio === "Attivo" ? "ok" : "") }, ev.presidio || "—")),
      riga("Criticità aperte", crs.length, "acc"), riga("Da inoltrare", crs.filter(c => c.trasmissione === "Da inoltrare").length, "gold"), riga("Prese in carico dall'ente", crs.filter(c => c.trasmissione === "Presa in carico dall'ente").length, "ok"),
      el("button", { type: "button", class: "btn primary", onclick: () => { S.view = "eventi"; S.lastTab = "eventi"; renderHome(); } }, "Apri il cruscotto evento", svgI("freccia", 16))) : null;
    return el("aside", { class: "rcol", "aria-label": "Avvisi" }, evBox, ev ? null : bannerSportello(),
      el("section", { class: "rbox" }, el("h3", {}, "Avvisi"),
        ns.length ? ns.map(n => { const [a, c] = icn(n.tipo); return el("button", { type: "button", class: "avv", onclick: () => n.tipo === "cittadino" ? apriMsg(n.id) : n.tipo === "progetto" ? apriPrg(n.id) : n.tipo === "regolamento" ? apriReg() : n.id ? openRecord(n.id) : openNotifiche() }, el("span", { class: "avv-i " + c }, svgI(a, 16)), el("span", { class: "avv-b" }, el("span", {}, n.testo || ""), el("small", {}, [n.id, n.quando].filter(Boolean).join(" · ")))); })
          : el("p", { class: "hint" }, "Nessun avviso recente."),
        ns.length ? el("button", { type: "button", class: "btn small", onclick: () => openNotifiche() }, "Tutti gli avvisi") : null),
      privBox());
  }
  function privBox() {
    const p = S.privacy; if (!p || !isCoord() || !(p.da_firmare.length || p.richieste)) return null;
    const d = p.da_firmare[0];
    return el("section", { class: "rbox acc", id: "rbox-priv" }, el("div", { class: "k" }, svgI("scudo", 16), "Dati personali · solo Coordinatori"),
      el("p", {}, d ? (d.titolo + " v" + d.versione + " in firma: " + (d.mancano === 1 ? "manca la firma di 1 Coordinatore." : "mancano le firme di " + d.mancano + " Coordinatori.")) : "", p.richieste ? (d ? " " : "") + (p.richieste === 1 ? "1 richiesta di un cittadino" : p.richieste + " richieste dei cittadini") + " in scadenza." : ""),
      el("button", { type: "button", class: "btn", style: "background:var(--acc2);color:#fff", onclick: () => PRIV.apri(d ? (d.tipo.startsWith("informativa") ? "informativa" : d.tipo) : "richieste") }, d ? "Firma ora" : "Apri", svgI("firma", 16)));
  }
  function renderCurrent() { if (["cittadini", "interni", "cartaceo", "mappa", "direttivo"].includes(S.view)) renderHome(); }

  /* ============================================================ mappa delle comunicazioni */
  const GEO = UI.GEO;
  const hasGeo = (k) => (FORMS[k].sections || []).some(sec => (sec.fields || []).some(f => f.t === "geo"));
  const PIN_L = { segnalazione: "S", proposte: "P", rifiuti: "R", scheda: "PG", patto: "PC" };
  const posOf = (i) => { const p = i.pos; return GEO.valid(p) ? p : null; };
  const puntiOf = (i) => (Array.isArray(i.punti) && i.punti.length ? i.punti : [i.pos]).filter(GEO.valid);
  function renderMappa(main) {
    const types = Object.keys(FORMS).filter(hasGeo);
    const M = S.mapF || (S.mapF = { types: types.slice(), stato: "", q: "", periodo: "" });
    const col = (k) => (typeof MAPPA !== "undefined" && MAPPA.colori[k]) || "#8b1e1e";
    const its = S.items.filter(i => types.includes(i.type));
    const conPunto = its.filter(posOf);
    if (!GEO.ok()) { main.append(el("p", { class: "box warnbox" }, "La mappa non è disponibile in questo browser.")); return; }
    const legend = el("div", { class: "map-legend" }, types.map(k => {
      const n = conPunto.filter(i => i.type === k).length;
      return el("label", { class: "chip" + (M.types.includes(k) ? " on" : ""), style: `--c:${col(k)}` },
        el("input", { type: "checkbox", checked: M.types.includes(k), onchange: e => { M.types = e.target.checked ? [...M.types, k] : M.types.filter(x => x !== k); e.target.parentNode.classList.toggle("on", e.target.checked); draw(); } }),
        el("span", { class: "dotc" }), `${FORMS[k].short} (${n})`);
    }));
    const stati = [...new Set([...STATI.cittadini, ...STATI.interno, ...STATI.patto])];
    const st = el("select", { "aria-label": "Stato", onchange: e => { M.stato = e.target.value; draw(); } }, el("option", { value: "" }, "Tutti gli stati"),
      el("option", { value: "aperte", selected: M.stato === "aperte" }, "Solo da lavorare (non chiuse/respinte)"), stati.map(s => el("option", { value: s, selected: M.stato === s }, s)));
    const per = el("select", { "aria-label": "Periodo", onchange: e => { M.periodo = e.target.value; draw(); } },
      [["", "Qualsiasi data"], ["30", "Ultimi 30 giorni"], ["90", "Ultimi 3 mesi"], ["365", "Ultimo anno"]].map(([v, l]) => el("option", { value: v, selected: M.periodo === v }, l)));
    const q = el("input", { type: "search", placeholder: "Cerca numero, oggetto, zona…", value: M.q, oninput: e => { M.q = e.target.value; draw(); } });
    const mapDiv = el("div", { class: "map-big", id: "mappa-gestionale" });
    const note = el("p", { class: "hint", id: "map-note" });
    main.append(legend, el("div", { class: "filters" }, q, st, per), mapDiv, note);

    const dataOf = (i) => { const m = String(i.ricevuto || "").match(/^(\d\d)\/(\d\d)\/(\d{4})(?:\s+(\d\d):(\d\d))?/); return m ? new Date(+m[3], m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)) : null; };
    let map = null, layer = null, first = true;
    function popup(i) {
      const F = FORMS[i.type], d = el("div", { class: "pop" });
      d.append(el("div", { class: "pop-t" }, i.oggetto || "(senza titolo)"),
        el("div", { class: "pop-k" }, el("span", { class: "dotc", style: `--c:${col(i.type)}` }), " ", F.name),
        el("div", {}, el("b", {}, "Ricevuta il: "), i.ricevuto || "—"),
        el("div", {}, el("b", {}, "Stato: "), stBadge(i.stato)),
        i.zona ? el("div", {}, el("b", {}, "Zona: "), i.zona) : null,
        el("div", {}, el("b", {}, "Origine: "), (i.origine || "—") + (i.inserito ? " – " + i.inserito : "")),
        el("div", { class: "mono" }, "N. " + i.id),
        el("button", { class: "btn small primary", type: "button", onclick: () => openRecord(i.id) }, "Apri la comunicazione"));
      return d;
    }
    function draw() {
      if (!map) return;
      const qq = (M.q || "").toLowerCase(), lim = M.periodo ? Date.now() - (+M.periodo) * 864e5 : 0;
      const shown = conPunto.filter(i => M.types.includes(i.type) &&
        (!M.stato || (M.stato === "aperte" ? !["Chiuso", "Respinto", "Archiviato"].includes(i.stato) : i.stato === M.stato)) &&
        (!lim || ((dataOf(i) || 0) >= lim)) &&
        (!qq || [i.id, i.oggetto, i.zona, i.nome].join(" ").toLowerCase().includes(qq)));
      layer.clearLayers();
      shown.forEach(i => {
        const pp = puntiOf(i);
        if (pp.length > 1) L.polyline(pp.map(p => [p.lat, p.lng]), { color: col(i.type), weight: 2, dashArray: "5 6", opacity: .7, interactive: false }).addTo(layer);
        pp.forEach((p, k) => L.marker([p.lat, p.lng], { icon: GEO.pin(col(i.type), (PIN_L[i.type] || "") + (pp.length > 1 ? k + 1 : "")), title: i.id + " – " + (i.oggetto || "") + (pp.length > 1 ? " · punto " + (k + 1) + " di " + pp.length : ""), riseOnHover: true })
          .bindPopup(() => popup(i), { minWidth: Math.min(230, innerWidth - 90), maxWidth: Math.min(320, innerWidth - 90), autoPanPaddingTopLeft: [10, 20], autoPanPaddingBottomRight: [10, 20] }).addTo(layer));
      });
      const senza = its.filter(i => M.types.includes(i.type) && !posOf(i)).length;
      note.textContent = `${shown.length} comunicazioni sulla mappa` + (senza ? ` · ${senza} senza punto indicato (visibili negli elenchi)` : "") + ". Tocca un segnaposto per i dettagli.";
      if (first && !S.mapView && shown.length) { map.fitBounds(L.latLngBounds(shown.flatMap(i => puntiOf(i).map(p => [p.lat, p.lng]))).pad(0.2), { maxZoom: 16 }); }
      first = false;
    }
    GEO.whenVisible(mapDiv, () => {
      const v = S.mapView;
      map = L.map(mapDiv).setView(v ? v.c : MAPPA.centro, v ? v.z : MAPPA.zoom);
      GEO.tiles(map); try { confiniSu(map); } catch (e) { }
      layer = L.layerGroup().addTo(map);
      map.on("moveend", () => { S.mapView = { c: [map.getCenter().lat, map.getCenter().lng], z: map.getZoom() }; });
      draw();
      setTimeout(() => map.invalidateSize(), 200);
    });
  }

  /* 2.9.4 – adesioni e iscrizioni all'Albo restano tra le pratiche solo finché sono «Nuovo» o «In lavorazione»:
     una volta confermate (Accettato / Inoltrato) stanno solo in «Aderenti, Albo e Direttivo».
     Le respinte o chiuse si ritrovano scegliendo quello stato nel filtro, così restano rintracciabili. */
  const ISCRIZIONI = ["adesione", "albo"], ISCR_APERTE = ["Nuovo", "In lavorazione", "Da sincronizzare"];
  const inPratiche = (i, f) => !ISCRIZIONI.includes(i.type) || ISCR_APERTE.includes(i.stato) || (!!f && !!f.stato && f.stato === i.stato && ["Respinto", "Chiuso"].includes(i.stato));
  const praticheCittadini = (f) => S.items.filter(i => FORMS[i.type] && FORMS[i.type].group === "cittadini" && inPratiche(i, f));

  function renderCittadini(main) {
    const its = praticheCittadini(S.filters);
    const K = [["Nuovo", "Nuove da vedere", "k-new"], ["In lavorazione", "In lavorazione", "k-work"], ["Inoltrato al Comune / ente", "Inoltrate al Comune / enti", "k-fw"], ["Chiuso", "Chiuse", "k-done"]];
    const oggi = new Date().toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" }), me = S.settings.operatore?.nome || "";
    const SUB = { "Nuovo": n => { const o = its.filter(i => i.stato === "Nuovo" && String(i.ricevuto || "").startsWith(oggi)).length; return o ? o + " arrivate oggi" : "da aprire"; },
      "In lavorazione": () => { const a = me ? its.filter(i => i.stato === "In lavorazione" && String(i.assegnato || "").includes(me)).length : 0; return a ? a + (a === 1 ? " assegnata a te" : " assegnate a te") : "in carico al Comitato"; },
      "Inoltrato al Comune / ente": () => "in attesa di risposta", "Chiuso": () => "con riscontro al cittadino" };
    main.append(el("div", { class: "kpi" }, K.map(([st, l, c]) => el("button", { class: c + (S.filters.stato === st ? " sel" : ""), type: "button", onclick: () => { S.filters.stato = S.filters.stato === st ? "" : st; renderHome(); } },
      el("span", { class: "n" }, String(its.filter(i => i.stato === st).length)), el("span", { class: "l" }, l), el("span", { class: "s" }, SUB[st]())))));
    main.append(el("div", { class: "cards fchips" }, el("button", { type: "button", class: "fchip" + (!S.filters.type ? " on" : ""), onclick: () => { S.filters.type = ""; renderHome(); } }, "Tutte"), ORDER.cittadini.map(k => {
      const n = its.filter(i => i.type === k), nn = n.filter(i => i.stato === "Nuovo").length;
      return el("button", { type: "button", class: "card" + (S.filters.type === k ? " sel" : ""), onclick: () => { S.filters.type = S.filters.type === k ? "" : k; renderHome(); } },
        el("span", { class: "card-t0" }, (PLUR[k] || FORMS[k].short) + (n.length ? " · " + n.length : "")), el("span", { class: "card-s" }, nn ? (nn === 1 ? "1 nuova" : nn + " nuove") : `${n.length} in archivio`));
    })));
    renderTable(main, its, STATI.cittadini);
    // Figma: stato ed Excel stanno in fondo alla riga dei filtri, non su una riga a parte
    const fl = main.querySelector(".filters"), fc = main.querySelector(".fchips"); if (!isM() && fl && fc) { fl.classList.add("in-chips"); fc.append(fl); }
  }

  function renderTable(main, its, stati, local = [], f = S.filters) {
    const q = el("input", { type: "search", placeholder: "Cerca per numero, nome, zona, oggetto…", value: f.q, oninput: e => { f.q = e.target.value; draw(); } });
    const st = el("select", { "aria-label": "Stato", onchange: e => { f.stato = e.target.value; draw(); } }, el("option", { value: "" }, "Tutti gli stati"), [...stati, "Da sincronizzare"].map(s => el("option", { value: s, selected: f.stato === s }, s)));
    const origini = [...new Set(its.map(i => i.origine).filter(Boolean))];
    const or = origini.length > 1 ? el("select", { "aria-label": "Origine", onchange: e => { f.origine = e.target.value; draw(); } }, el("option", { value: "" }, "Tutte le origini"), origini.map(o => el("option", { value: o, selected: f.origine === o }, o === "Direttivo" ? "Direttivo (inserite dagli operatori)" : o))) : null;
    const tbox = el("div", { class: "tbl-wrap" });
    const gq = $("#gsearch"); if (gq && !isM()) f.q = gq.value || "";
    main.append(el("div", { class: "filters" }, q, st, or, f === S.filters && stati === STATI.cittadini ? el("button", { type: "button", class: "btn small xl-btn", title: "Scarica in Excel", onclick: () => excelDialog(S.filters.type ? [S.filters.type] : ORDER.cittadini) }, "⬇ Excel") : null), tbox);
    const draw = () => {
      const qq = f.q.toLowerCase();
      const all = [...local, ...its].filter(i => (!f.type || i.type === f.type) && (!f.stato || i.stato === f.stato) && (!f.origine || i.origine === f.origine) &&
        (!qq || [i.id, i.nome, i.zona, i.oggetto, i.email, i.assegnato, i.inserito, i.origine].join(" ").toLowerCase().includes(qq)));
      const sk = (i) => i.sortKey || (/^(\d\d)\/(\d\d)\/(\d{4})\s*(\d\d:\d\d)?/.test(i.ricevuto || "") ? String(i.ricevuto).replace(/^(\d\d)\/(\d\d)\/(\d{4})\s*(\d\d:\d\d)?.*$/, "$3$2$1$4") : "") + i.id;
      all.sort((a, b) => sk(b).localeCompare(sk(a)));
      tbox.innerHTML = "";
      if (!all.length) { tbox.append(el("p", { class: "empty" }, connected() && !S.lastSync ? "Premi «Sincronizza» per scaricare le pratiche." : "Nessun documento.")); return; }
      if (!isM()) { tbox.append(el("table", { class: "tbl schede" },
        el("thead", {}, el("tr", {}, el("th", {}, "Pratiche"))),
        el("tbody", {}, all.map(i => el("tr", { class: i.stato === "Nuovo" ? "is-new" : "", tabindex: "0", "aria-label": i.id + " " + (i.oggetto || ""), onclick: () => openRecord(i.id), onkeydown: e => { if (e.key === "Enter") openRecord(i.id); } },
          el("td", { class: "pc" }, ...schedaPratica(i))))))); return; }
      tbox.append(el("table", { class: "tbl" },
        el("thead", {}, el("tr", {}, ["N.", "Tipo", "Data", "Da / Responsabile", "Zona", "Oggetto", "Stato", "Assegnato a"].map(h => el("th", {}, h)))),
        el("tbody", {}, all.map(i => el("tr", { class: i.stato === "Nuovo" ? "is-new" : "", tabindex: "0", onclick: () => openRecord(i.id), onkeydown: e => { if (e.key === "Enter") openRecord(i.id); } },
          el("td", { class: "mono", "data-l": "N." }, i.id.startsWith("LOC-") ? "—" : i.id), el("td", { "data-l": "Tipo" }, FORMS[i.type]?.short || i.type), el("td", { "data-l": "Data" }, String(i.ricevuto || "").slice(0, 10)),
          el("td", { "data-l": "Da" }, i.nome || "", i.origine === "Direttivo" ? el("span", { class: "tag-dir", title: "Inserita da " + (i.inserito || "un componente del Direttivo") }, "Direttivo") : null), el("td", { "data-l": "Zona" }, i.zona || ""), el("td", { class: "ogg", "data-l": "Oggetto" }, i.oggetto || ""), el("td", { "data-l": "Stato" }, stBadge(i.stato), fascBadge(i), daFirmare(i) ? el("span", { class: "tag-firma" }, "Da firmare") : (i.firme || []).length ? el("span", { class: "tag-firmato", title: "Firmato da " + i.firme.join(", ") }, "✔ " + i.firme.length) : null), el("td", { "data-l": "Assegnata" }, i.assegnato || ""))))));
    };
    draw(); S.lists.push({ f, draw });
  }

  /* permessi sui documenti interni: Coordinatori o operatori autorizzati (deciso dall'archivio) */
  const permessi = () => S.settings.operatore?.permessi;
  const puoInterno = (type) => { if (!connected()) return true; const p = permessi(); return !p || !!(p.interni || {})[type]; };
  const isCoord = () => !!permessi()?.coordinatore;
  /* 2.11 ruoli: Coordinatori e Segretario guidano il Comitato (comunicazioni, avvisi, rubrica); gli eletti lavorano sui documenti dei loro incarichi;
     invitati e consiglieri leggono e segnalano. Il server applica le stesse regole: qui si nascondono solo i pulsanti inutili. */
  const isGuida = () => { const p = permessi(); return !connected() || !p || !!(p.guida || p.coordinatore); };
  const livello = () => permessi()?.livello || (isCoord() ? "coordinatore" : "eletto");
  const soloLettura = () => ["invitato", "consigliere", "ente", "comune"].includes(livello());
  const LIV_NOTA = { segretario: "Segretario/a: accesso completo come i Coordinatori, tranne chiavi, operatori, dati personali e marchio.",
    eletto: "Componente eletto: leggi tutto e lavori sui documenti dei Tavoli e degli incarichi che ti sono affidati. Comunicazioni ufficiali e avvisi li firmano Coordinatori e Segretario.",
    invitato: "Invitato al Consiglio (senza voto): leggi tutto in sola lettura, puoi segnalare come Direttivo e registrare i moduli cartacei." };
  const isEnte = () => !!permessi()?.ente;
  const statiOf = (F) => STATI[F.stati || F.group];

  /* 2.25 regolamenti: in cima ai Documenti interni */
  function regolamenti(main) { if (!connected()) return; const b = el("section", { id: "regolamenti" }); main.append(b); REGOL.render(b); }
  async function renderInterni(main) {
    regolamenti(main);
    const ok = ORDER.interno.filter(puoInterno);
    main.append(el("div", { class: "new-docs" }, ORDER.interno.map(k => puoInterno(k)
      ? el("button", { class: "btn primary", onclick: () => openNew(k) }, "+ " + FORMS[k].name)
      : el("button", { class: "btn locked", disabled: true, title: "Riservato ai Coordinatori o agli operatori autorizzati" }, "🔒 " + FORMS[k].name))));
    if (ORDER.interno.some(puoInterno)) main.lastChild.append(el("button", { type: "button", class: "btn", id: "btn-importa", onclick: importaDialog }, "⇪ Importa un documento (PDF o Word)"));
    if (connected()) main.lastChild.append(el("button", { type: "button", class: "btn xl-btn", onclick: () => excelDialog(ORDER.interno) }, "⬇ Excel"));
    if (ok.length < ORDER.interno.length) main.append(el("p", { class: "box note-perm" }, "🔒 Verbali, resoconti dei Tavoli, schede progetto e patti di collaborazione possono essere creati e modificati solo dai Coordinatori o dagli operatori che un Coordinatore ha autorizzato. Puoi consultarli e generarne il PDF."));
    const its = S.items.filter(i => FORMS[i.type] && FORMS[i.type].group === "interno" && !FORMS[i.type].uscita);
    const loc = (await localDrafts()).filter(r => FORMS[r.type].group === "interno" && !FORMS[r.type].uscita).map(r => ({ id: r.id, type: r.type, ricevuto: (r.creato || "").slice(0, 10).split("-").reverse().join("/"), stato: "Da sincronizzare", nome: "", zona: "", oggetto: summaryOf(r), sortKey: "9" + r.creato }));
    const df = its.filter(daFirmare);
    if (df.length) main.append(el("div", { class: "box firmabox" }, "✍ ", el("b", {}, df.length === 1 ? "1 documento attende la tua firma: " : df.length + " documenti attendono la tua firma: "), df.flatMap((i, k) => [k ? ", " : "", el("button", { class: "link", onclick: () => openRecord(i.id) }, i.id)])));
    main.append(el("div", { class: "cards fchips" }, el("button", { type: "button", class: "fchip" + (!S.filters.type ? " on" : ""), onclick: () => { S.filters.type = ""; renderHome(); } }, "Tutti"), ORDER.interno.map(k => el("button", { type: "button", class: "card" + (S.filters.type === k ? " sel" : ""), onclick: () => { S.filters.type = S.filters.type === k ? "" : k; renderHome(); } },
      el("span", { class: "card-t0" }, FORMS[k].short + " · " + its.filter(i => i.type === k).length), el("span", { class: "card-s" }, `${its.filter(i => i.type === k).length} in archivio`)))));
    renderTable(main, its, [...new Set([...STATI.interno, ...STATI.patto])], loc);
  }

  /* Comunicazioni scritte da un componente del Direttivo (segnalazioni, proposte, rifiuti) */
  const TIPI_DIRETTIVO = ["segnalazione", "proposte", "rifiuti"];
  const NON_RICHIESTI_DIRETTIVO = ["consenso_dati", "firma", "email"];
  /* Menu «Comunicazioni del Direttivo»: le comunicazioni ufficiali (lettere a Comune ed enti, numerate n/anno)
     e le segnalazioni scritte da un componente del Direttivo. */
  const SF_COM = { type: "", stato: "", q: "", origine: "" }, SF_DIR = { type: "", stato: "", q: "", origine: "" };
  async function renderDirettivo(main) {
    const op = S.settings.operatore?.nome, m = isM();

    // --- comunicazioni ufficiali
    const its = S.items.filter(i => i.type === "comunicazione");
    const loc = (await localDrafts()).filter(r => r.type === "comunicazione").map(r => ({ id: r.id, type: r.type, ricevuto: (r.creato || "").slice(0, 10).split("-").reverse().join("/"), stato: "Da sincronizzare", nome: "", zona: "", oggetto: summaryOf(r), sortKey: "9" + r.creato }));
    const puo = puoInterno("comunicazione");
    const df = its.filter(daFirmare);
    const sec = el("section", { class: "dir-sec" },
      el("h3", { class: "dir-h" }, "Comunicazioni ufficiali"),
      el("p", { class: "lead" }, "Lettere del Consiglio Direttivo a Comune, enti e gestori, sul modello del Comitato: si firmano qui, si inviano per e-mail dal Gestionale o si esportano per la PEC. Le ricevute PEC e le risposte arrivano nella comunicazione e nella pratica collegata."),
      el("div", { class: "new-docs" },
        puo ? el("button", { class: "btn primary", id: "btn-new-com", onclick: () => openNew("comunicazione", undefined, false, { luogo: MARCHIO.citta || "", modo: "E-mail dal Gestionale", dest_lettera: "Spett.le\n" }) }, "+ Nuova comunicazione ufficiale") : null,
        puo ? el("button", { class: "btn", id: "btn-imp-com", title: "Lettere già inviate a Comune, enti o altri Comitati di quartiere: PDF o Word", onclick: () => importaDialog("comunicazione") }, "Importa una lettera già inviata")
          : el("button", { class: "btn locked", disabled: true, title: "Riservato ai Coordinatori o agli operatori autorizzati" }, "🔒 Nuova comunicazione ufficiale"),
        isGuida() ? el("button", { class: "btn", type: "button", id: "btn-rubrica", onclick: () => rubricaDialog() }, "📇 Rubrica indirizzi") : null,
        connected() && !m ? el("button", { type: "button", class: "btn xl-btn", onclick: () => excelDialog(["comunicazione"]) }, "⬇ Excel") : null),
      df.length ? el("div", { class: "box firmabox" }, "✍ ", el("b", {}, df.length === 1 ? "1 comunicazione attende la tua firma: " : df.length + " comunicazioni attendono la tua firma: "), df.flatMap((i, k) => [k ? ", " : "", el("button", { class: "link", onclick: () => openRecord(i.id) }, i.id)])) : null);
    main.append(sec);
    if (m) { const list = el("div", { class: "mlist" }); mFilter([...loc, ...its], SF_COM).forEach(i => list.append(mCard(i, { icon: true }))); if (!its.length && !loc.length) list.append(el("p", { class: "empty" }, "Nessuna comunicazione ufficiale.")); main.append(list); }
    else renderTable(main, its, STATI.comunicazione, loc, SF_COM);
    // --- segnalazioni del Direttivo
    main.append(el("section", { class: "dir-sec" }, el("h3", { class: "dir-h" }, "Segnalazioni del Direttivo"),
      el("p", { class: "lead" }, "Per le segnalazioni, le proposte e le comunicazioni su rifiuti e igiene che nascono da un componente del Direttivo (sopralluoghi, riunioni, osservazioni dirette). Vengono archiviate come quelle dei cittadini, con origine «Direttivo» e il nome di chi le ha inserite" + (op ? ` (${op})` : "") + "; non parte la ricevuta via e-mail."),
      el("div", { class: "cards" }, TIPI_DIRETTIVO.map(k => el("button", { class: "card", onclick: () => openNew(k, "Direttivo") }, el("span", { class: "card-t" }, FORMS[k].name), el("span", { class: "card-s" }, FORMS[k].subtitle))))));
    const mie = S.items.filter(i => i.origine === "Direttivo");
    if (mie.length) { if (m) { const l2 = el("div", { class: "mlist" }); mFilter(mie, SF_DIR).forEach(i => l2.append(mCard(i))); main.append(l2); } else renderTable(main, mie, STATI.cittadini, [], SF_DIR); }
  }

  /* 2.9.8 moduli cartacei vuoti da stampare */
  /* 2.10: sul telefono e nell'app installata il modulo vuoto si apre dentro il Gestionale (con «Chiudi»), non in una finestra
     nuova che nell'app non si può chiudere né stampare */
  function stampaVuoto(tipo) {
    const app = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
    if (!isM() && !app && CARTA.stampa(tipo, cartaM(), "")) return;
    const html = CARTA.html(tipo, cartaM(), "").replace("</head>", "<style>.bar{display:none!important}body{background:#fff}@media screen{html{zoom:var(--z,1)}}</style></head>");
    const fr = el("iframe", { class: "cv-if", title: "Modulo da stampare" }); fr.srcdoc = html;
    fr.onload = () => { try { fr.contentDocument.documentElement.style.setProperty("--z", String(Math.min(1, (fr.clientWidth - 6) / 800))); } catch (e) { } };
    const chiudi = () => { ov.remove(); document.removeEventListener("keydown", esc); };
    const esc = (e) => { if (e.key === "Escape") chiudi(); };
    const ov = el("div", { class: "cv-ov", role: "dialog", "aria-label": "Modulo vuoto da stampare" },
      el("div", { class: "cv-h" }, el("button", { type: "button", class: "btn", id: "cv-chiudi", onclick: chiudi }, "← Indietro"), el("b", {}, "Modulo vuoto"),
        el("button", { type: "button", class: "btn primary", id: "cv-stampa", onclick: () => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast("Stampa non disponibile su questo dispositivo.", "warn"); } } }, "Stampa o salva PDF")),
      fr, el("p", { class: "cv-n" }, "Nella finestra di stampa scegli la stampante oppure «Salva come PDF». Poi tocca «Indietro»."));
    document.body.append(ov); document.addEventListener("keydown", esc);
  }
  function moduliVuoti() {
    return el("section", { class: "dir-sec carta-sec" }, el("h3", { class: "dir-h" }, "Moduli vuoti da stampare"),
      el("p", { class: "lead" }, "Versione da compilare a penna: riquadri ben visibili, righe per scrivere, caselle da barrare, firma e spazio riservato al Comitato. Si stampano in A4 o si salvano in PDF."),
      el("div", { class: "carta-grid" }, ...CARTA.elenco(cartaM()).map(m => el("button", { type: "button", class: "carta-b", "data-carta": m.tipo, onclick: () => stampaVuoto(m.tipo) },
        svgI("pen", 20), el("span", {}, el("b", {}, m.titolo), el("small", {}, m.sotto)), el("em", {}, "Stampa")))));
  }
  function renderCartaceo(main) {
    main.append(moduliVuoti());
    main.append(el("p", { class: "lead" }, "Per i moduli consegnati su carta al punto di ascolto o ricevuti per e-mail: scansiona il foglio con la fotocamera, controlla le voci lette e salva. Entreranno nell'archivio come i moduli online, con origine «Cartaceo»."),
      el("div", { class: "cards" }, ORDER.cittadini.map(k => el("button", { class: "card", onclick: () => openNew(k, "Cartaceo / punto di ascolto") }, el("span", { class: "card-t" }, FORMS[k].name), el("span", { class: "card-s" }, FORMS[k].subtitle))),
        el("button", { class: "card", id: "cart-est", onclick: () => TES && TES.nuovoEsterno({ carta: true }) }, el("span", { class: "card-t" }, "Partecipante esterno ai Tavoli"), el("span", { class: "card-s" }, "Esperti e associazioni che chiedono di partecipare ai Tavoli tematici"))));
  }

  function summaryOf(rec) {
    const v = rec.values || {}, F = FORMS[rec.type];
    if (rec.type === "verbale_direttivo") return `Verbale n. ${v.numero || ""} del ${fmtDate(v.data)}`;
    if (rec.type === "verbale_assemblea") return `Assemblea – verbale n. ${v.numero || ""} del ${fmtDate(v.data)}`;
    if (rec.type === "verbale_tavolo") return `${v.tavolo === "Altro" ? v.tavolo_altro || "" : v.tavolo || ""} – ${fmtDate(v.data)}`;
    if (rec.type === "comunicazione") return `Comunicazione ${v.numero || "(numero al salvataggio)"} – ${String(v.oggetto || "").slice(0, 150)}`;
    let s = v[F.subjectField]; if (s && typeof s === "object") s = (s.sel || []).join(", ");
    return String(s || v.titolo || v.descrizione || "").slice(0, 160);
  }

  /* ============================================================ documento */
  let cur = null; // { rec, F, store, rstore, meta, isNew, origine, editCitizen, dirty }

  /* Nuovo modulo: un solo modulo in compilazione per tipo e provenienza. Si salva da solo mentre si scrive e,
     riaprendo lo stesso modulo, si riprende quello (nessuna copia). Il codice «token» fa sì che l'archivio
     registri una sola pratica anche se il salvataggio parte due volte. */
  const newToken = () => { const a = new Uint8Array(12); crypto.getRandomValues(a); return "G" + Array.from(a, b => b.toString(16).padStart(2, "0")).join(""); };
  const draftKey = (type, origine) => "nuovo:" + type + ":" + (origine || "Operatore");
  async function openNew(type, origine, fresh, prefill, chiave, allegati) {
    if (FORMS[type].group === "interno" && !puoInterno(type)) { toast("Solo i Coordinatori o gli operatori autorizzati possono creare questo documento.", "warn"); return; }
    const key = draftKey(type, origine) + (chiave ? ":" + chiave : "");
    if (fresh) await DB.del(key);
    let rec = await DB.get(key), ripreso = !!rec;
    if (!rec) {
      rec = { id: "LOC-" + Date.now().toString(36), token: newToken(), type, values: {}, riservato: {}, atts: [], sigs: {}, note: [], creato: new Date().toISOString(), meta: { stato: "Da sincronizzare", origine: origine || "Operatore", version: 0, pending: true } };
      if (origine === "Direttivo") { rec.values = { nome: S.settings.operatore?.nome || "", consenso_dati: true, data_firma: UI.today() }; rec.inserito_da = S.settings.operatore?.nome || ""; }
      if (prefill) rec.values = { ...rec.values, ...prefill };
      if (allegati) rec.atts = allegati;
    }
    cur = { rec, F: FORMS[type], isNew: true, origine: origine || "Operatore", editCitizen: true, direttivo: origine === "Direttivo", draftKey: key, ripreso: ripreso && rec.salvato, chiave };
    renderRecord();
  }
  let draftTimer = null;
  function saveDraftSoon() {
    if (!cur || !cur.isNew || !cur.draftKey) return;
    clearTimeout(draftTimer);
    const c = cur;
    draftTimer = setTimeout(() => { if (!c.draftKey) return; const r = c.rec;
      DB.set(c.draftKey, { ...r, values: c.store.values, riservato: c.rstore.values, sigs: c.store.sigs, atts: c.store.atts, salvato: new Date().toISOString() }); }, 500);
  }
  async function dropDraft(c) { clearTimeout(draftTimer); if (c && c.draftKey) { await DB.del(c.draftKey); c.draftKey = null; } }

  async function openRecord(id, fresh) {
    let rec = await DB.get("rec:" + id);
    const local = !!rec && !rec.meta?.pending && rec.meta?.version;
    if (local && !fresh && connected() && !id.startsWith("LOC-")) {       // apre subito la copia del dispositivo, poi controlla l'archivio
      const conflict0 = await DB.get("conflict:" + id);
      cur = { rec, F: FORMS[rec.type], isNew: false, origine: rec.meta?.origine, editCitizen: FORMS[rec.type].group === "interno", conflict: conflict0 };
      renderRecord(); refreshRecord(id, rec.meta.version); return;
    }
    if (connected() && !id.startsWith("LOC-")) {
      try {
        status("Apro " + id + "…");
        const r = await api("get", { id });
        rec = r.record; rec.sigs = rec.sigData || {}; delete rec.sigData;
        await DB.set("rec:" + id, rec); S.online = true;
        if (rec.meta.stato === "Nuovo" && !S.seen.includes(id)) { S.seen.push(id); DB.set("seen", S.seen); }
      } catch (e) { if (!rec) { toast(e.message, "warn"); status(); return; } toast("Senza connessione: mostro la copia salvata su questo dispositivo.", "warn"); }
      finally { status(); }
    }
    if (!rec) { toast("Documento non disponibile su questo dispositivo: collegati e sincronizza.", "warn"); return; }
    const conflict = await DB.get("conflict:" + id);
    cur = { rec, F: FORMS[rec.type], isNew: id.startsWith("LOC-"), origine: rec.meta?.origine, editCitizen: FORMS[rec.type].group === "interno" || id.startsWith("LOC-"), conflict };
    renderRecord();
  }

  function renderRecord() {
    S.view = "record"; cur.subheadEl = null;
    const { rec, F } = cur, meta = rec.meta || {};
    const citizen = F.group === "cittadini";
    cur.store = { values: JSON.parse(JSON.stringify(rec.values || {})), sigs: { ...(rec.sigs || {}) }, atts: (rec.atts || []).map(a => ({ ...a })), readonly: (citizen && !cur.editCitizen) || (!citizen && !puoInterno(rec.type)), onChange: () => { cur.dirty = true; saveDraftSoon(); } };
    cur.store.firmaCoord = isCoord() && (!citizen || cur.direttivo || meta.origine === "Direttivo");   // documenti interni e comunicazioni del Direttivo
    if (F.key === "patto") {                       // proponente = uno dei Coordinatori (l'unico che firma il patto)
      const fp = F.sections[0].fields.find(x => x.id === "prop_nome"), cs = [...(S.settings.coordinatori || [])], v0 = cur.store.values.prop_nome;
      if (v0 && !cs.some(n => n.toLowerCase() === String(v0).trim().toLowerCase())) cs.push(v0);
      if (cs.length) { fp.t = "radio"; fp.opts = cs; } else { fp.t = "text"; delete fp.opts; }
      if (cur.isNew && !v0 && isCoord() && S.settings.operatore?.nome) cur.store.values.prop_nome = cs.find(n => n === S.settings.operatore.nome) || "";
    }
    cur.rstore = { values: JSON.parse(JSON.stringify(rec.riservato || {})), sigs: {}, atts: [], onChange: () => { cur.dirty = true; saveDraftSoon(); } };
    cur.dirty = false;
    const main = $("#main"); main.innerHTML = ""; main.className = "";
    const stati = statiOf(F);
    const statoSel = el("select", { id: "r_stato", onchange: () => cur.dirty = true }, stati.map(s => el("option", { value: s, selected: (meta.stato || stati[0]) === s }, s)));
    const tavNomi = TAV ? TAV.nomi() : [];
    const assNomi = (S.settings.assegnabili || []);                  // 2.10.1 componenti del Direttivo e consiglieri comunali
    const assIn = el("input", { type: "text", id: "r_assegnato", list: tavNomi.length || assNomi.length ? "r_ass_tav" : null, value: meta.assegnato || "", placeholder: "Referente di quartiere, Tavolo, componente del Direttivo o consigliere comunale", oninput: () => cur.dirty = true });
    const notaIn = el("textarea", { id: "r_nota", rows: 2, placeholder: "Annotazione interna (resta nella cronologia della pratica)", oninput: () => cur.dirty = true });
    const torna = () => { if (cur.dirty && !confirmLeave()) return; if (F.key === "comunicazione") { S.view = "direttivo"; S.lastTab = "direttivo"; } renderHome(); };
    main.append(el("div", { class: "recbar" },
      el("button", { class: "btn back-btn", type: "button", onclick: torna }, "← Torna all'elenco"),
      el("span", { class: "recbar-t" }, el("b", {}, F.short || F.name), " ", el("span", { class: "mono" }, cur.isNew ? "nuovo" : F.key === "comunicazione" && rec.values?.numero ? rec.values.numero + " · " + rec.id : rec.id)),
      (!citizen && !puoInterno(rec.type)) ? null : el("button", { class: "btn primary small", type: "button", onclick: save }, cur.isNew ? "Salva" : "Salva le modifiche")));
    main.append(el("div", { class: "form-head" },
      el("h2", {}, F.name), el("p", { class: "sub" }, cur.isNew ? (cur.direttivo ? "Nuova comunicazione del Direttivo – inserita da " + (S.settings.operatore?.nome || "operatore") : cur.origine && citizen ? "Nuovo inserimento da modulo " + cur.origine.toLowerCase() : "Nuovo documento") : `N. ${rec.id} · ${meta.ricevuto || ""} · origine: ${meta.origine || ""}${meta.aggiornato_da ? " · ultimo aggiornamento: " + meta.aggiornato_da + " " + (meta.aggiornato || "") : ""}`)));
    if (cur.isNew && cur.ripreso) main.append(el("div", { class: "box" }, "Hai ripreso il modulo che avevi iniziato il " + new Date(cur.ripreso).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }) + " su questo dispositivo. ",
      el("button", { class: "link", type: "button", onclick: () => { if (confirm("Cancellare i dati inseriti e ricominciare da un modulo vuoto?")) openNew(rec.type, cur.origine, true, rec.type === "comunicazione" ? { luogo: MARCHIO.citta || "", modo: "E-mail dal Gestionale" } : null, cur.chiave); } }, "Ricomincia da zero")));
    if (cur.conflict) main.append(el("div", { class: "box warnbox" }, el("b", {}, "Conflitto di salvataggio. "), "Qualcun altro ha modificato questa pratica mentre lavoravi senza connessione. Qui sotto vedi la versione dell'archivio. ",
      el("button", { class: "btn small", onclick: async () => { cur.store.values = cur.conflict.values || cur.store.values; cur.rstore.values = cur.conflict.riservato || cur.rstore.values; const body = { ...cur.conflict, force: true }; await DB.del("conflict:" + rec.id); cur.conflict = null; await doUpdate(body); } }, "Sovrascrivi con le mie modifiche"),
      el("button", { class: "link small", onclick: async () => { await DB.del("conflict:" + rec.id); cur.conflict = null; renderRecord(); } }, "Scarta le mie modifiche")));
    // pannello lavorazione
    const panel = el("section", { class: "sec work" }, el("h3", {}, citizen ? "Lavorazione del Comitato" : "Stato del documento"),
      el("div", { class: "work-grid" },
        el("div", { class: "field" }, el("label", { class: "lab", for: "r_stato" }, "Stato"), statoSel),
        citizen ? el("div", { class: "field" }, el("label", { class: "lab", for: "r_assegnato" }, "Assegnata a"), assIn, tavNomi.length || assNomi.length ? el("datalist", { id: "r_ass_tav" }, ...tavNomi.map(n => el("option", { value: n })), ...assNomi.map(a => el("option", { value: a.nome, label: a.nome + " · " + a.tipo }))) : null,
          assNomi.some(a => a.tipo === "Consigliere comunale" && String(meta.assegnato || "").includes(a.nome)) ? el("p", { class: "hint" }, "Affidata a un consigliere comunale: la vede nell'App Direttivo, senza i dati personali del cittadino, e la porta all'attenzione del Comune.") : null) : null));
    if (citizen && F.riservato) { const box = el("div"); F.riservato.forEach(f => box.append(UI.renderField(f, cur.rstore))); cur.rstore.root = box; panel.append(box); UI.refreshVisibility(cur.rstore); }
    panel.append(el("div", { class: "field" }, el("label", { class: "lab", for: "r_nota" }, "Nuova annotazione interna"), notaIn));
    if (citizen && !cur.isNew) panel.append(riscontroBox(rec, meta, statoSel));
    if ((rec.note || []).length) panel.append(el("div", { class: "history" }, el("div", { class: "lab" }, "Cronologia delle modifiche e annotazioni"), (rec.note || []).slice().reverse().map(n => el("div", { class: "hist" + (n.tipo === "modifica" ? " mod" : "") }, el("span", { class: "muted" }, `${n.quando} – ${n.chi}: `),
      n.tipo === "riscontro" ? "✉ " + n.testo : n.tipo === "modifica" ? "ha modificato " + (n.campi || []).map(k => labelOf(F, k)).join(", ") : n.testo))));
    const actions = (sticky) => el("div", { class: "bottom-actions" + (sticky ? " sticky" : "") },
      sticky ? el("button", { class: "btn back-btn", type: "button", onclick: () => { if (cur.dirty && !confirmLeave()) return; renderHome(); } }, "← Elenco") : null,
      (!citizen && !puoInterno(rec.type)) ? el("span", { class: "muted" }, "🔒 Sola lettura") : el("button", { class: "btn primary", onclick: save }, cur.isNew ? "Salva nell'archivio" : "Salva le modifiche"),
      el("button", { class: "btn", onclick: () => makePdf(false) }, F.key === "comunicazione" ? "📄 Anteprima della lettera (PDF)" : "Genera PDF"),
      F.key === "comunicazione" ? el("button", { class: "btn", onclick: () => scaricaWord() }, "⬇ Lettera in Word") : null,
      F.key === "patto" ? el("button", { class: "btn", onclick: () => scaricaPatto() }, "⬇ Patto in Word") : null,
      connected() && !cur.isNew && F.key !== "comunicazione" ? el("button", { class: "btn", onclick: () => makePdf(true) }, "Genera PDF e archivia su Drive") : null,
      citizen && !cur.isNew && connected() && puoInterno("comunicazione") ? el("button", { class: "btn", onclick: () => inoltra(rec) }, "📤 Inoltra a Comune / ente") : null,
      meta.pdf ? el("a", { class: "btn ghost", href: meta.pdf, target: "_blank", rel: "noopener" }, "PDF archiviato") : null,
      (rec.id.startsWith("LOC-") && !cur.draftKey) || (!cur.isNew && isCoord() && connected()) ? el("button", { class: "btn danger-ghost", onclick: () => eliminaDialog(rec) }, rec.id.startsWith("LOC-") ? "Elimina bozza" : "Elimina pratica") : null);
    if (citizen && !cur.isNew) {
      main.append(panel, actions());
      const dirAltro = meta.origine === "Direttivo" && rec.inserito_da && rec.inserito_da !== S.settings.operatore?.nome;
      const head = cur.subheadEl = el("div", { class: "subhead" }, el("h3", {}, meta.origine === "Direttivo" ? "Comunicazione del Direttivo – compilata da " + (rec.inserito_da || "operatore") : "Dati inviati dal cittadino"),
        dirAltro ? el("span", { class: "muted small" }, "🔒 Può modificarla solo " + rec.inserito_da + ": tu puoi aggiungere annotazioni ed eventi allo storico") : el("button", { class: "link small", onclick: () => { cur.editCitizen = !cur.editCitizen; rec.values = cur.store.values; rec.riservato = cur.rstore.values; const keep = { st: statoSel.value, as: assIn.value, no: notaIn.value, rv: cur.rstore.values }; renderRecord(); $("#r_stato").value = keep.st; $("#r_assegnato").value = keep.as; $("#r_nota").value = keep.no; } }, cur.editCitizen ? (meta.origine === "Direttivo" ? "Blocca la modifica" : "Blocca i dati del cittadino") : (meta.origine === "Direttivo" ? "Modifica il contenuto" : "Correggi i dati del cittadino")));
      main.append(head);
    }
    /* 2.11.1 resoconto e scheda di un Tavolo: intestazione in cima con il logo del Comitato (principale) e quello del Tavolo scelto,
       che cambia appena si seleziona il Tavolo durante la compilazione */
    if (rec.type === "verbale_tavolo" || rec.type === "scheda") {
      const ih = el("div", { class: "int-tav", id: "int-tav" }); main.append(ih);
      const aggiornaInt = () => { const v = cur.store.values, t = logoTavoloPdf(rec.type, v), sel = (x => typeof x === "string" ? x : ((x && x.sel) || [])[0] || "")(v.tavolo);
        const nome = t.nomeTavolo || (sel === "Altro" ? (v.tavolo_altro || "Nuovo Tavolo") : sel);
        ih.replaceChildren(                                   // 2.11.4 solo i due loghi affiancati: Comitato e Tavolo
          LOGO_PDF || LOGO_DATA ? el("img", { class: "it-lc", src: LOGO_PDF || LOGO_DATA, alt: "Logo del " + (MARCHIO.nome || "Comitato") }) : null,
          t.logoTavolo ? el("img", { class: "it-lt", src: t.logoTavolo, alt: "Logo del Tavolo " + nome }) : el("span", { class: "it-ph ms", title: nome ? "Il Tavolo non ha ancora un logo" : "Scegli il Tavolo qui sotto", "aria-hidden": "true" }, "groups"));
      };
      aggiornaInt(); const oc = cur.store.onChange; cur.store.onChange = () => { oc && oc(); aggiornaInt(); };
    }
    if (rec.type === "verbale_direttivo" && MARCHIO.logoDirettivo) main.append(el("div", { class: "int-tav" }, el("img", { class: "it-lc it-cd", src: MARCHIO.logoDirettivo, alt: "Logo del Consiglio Direttivo" })));      // 2.16
    /* 2.11.2 patto di collaborazione: intestazione del Comune (stemma e nome) come nel modulo comunale */
    if (rec.type === "patto" && MARCHIO.pattoEnte && MARCHIO.pattoEnte.nome) main.append(el("div", { class: "int-ente" },
      MARCHIO.pattoEnte.logo ? el("img", { src: MARCHIO.pattoEnte.logo, alt: "Stemma del " + MARCHIO.pattoEnte.nome }) : null,
      el("b", {}, MARCHIO.pattoEnte.nome), el("span", {}, MARCHIO.pattoEnte.titolo || F.title)));
    const formBox = el("div"); main.append(formBox);
    UI.renderForm(F, cur.store, formBox, { box: (!citizen || cur.isNew) && !cur.direttivo });
    if (citizen && (cur.direttivo || meta.origine === "Direttivo")) {          // comunicazione del Direttivo: niente firma né consenso, solo il nominativo di chi compila
      const autore = rec.inserito_da || S.settings.operatore?.nome || "";
      formBox.querySelectorAll("section.sec").forEach(sct => { if (sct.querySelector('.field[data-id="consenso_dati"]')) sct.replaceWith(el("section", { class: "sec dir-firma" }, el("h3", {}, "Compilata da"),
        el("p", {}, el("b", {}, autore), " – Consiglio Direttivo del Comitato", cur.isNew ? "" : " · " + String(meta.ricevuto || "").slice(0, 10)),
        el("p", { class: "hint" }, "Vale il nominativo di chi compila; un Coordinatore può aggiungere la propria firma grafica. Le modifiche al contenuto restano a chi l'ha compilata; gli altri operatori aggiungono annotazioni ed eventi allo storico."),
        (() => { const fs = F.sections.flatMap(x => x.fields).find(x => x.t === "sign");
          if (!fs || (!cur.store.firmaCoord && !cur.store.sigs[fs.id])) return null;
          return el("div", { class: "dir-firma-coord" }, el("p", { class: "lab" }, "Firma del Coordinatore (facoltativa)"), UI.renderField({ ...fs, label: "Firma" }, cur.store)); })())); });
      const nm = formBox.querySelector('.field[data-id="nome"] input'); if (nm) { nm.readOnly = true; nm.title = "Nominativo di chi compila"; }
      const lb = formBox.querySelector('.field[data-id="nome"] .lab'); if (lb) lb.firstChild.textContent = "Compilata da (Direttivo) ";
    }
    const attDel = ORDER.interno.includes(rec.type) && puoInterno(rec.type) && connected();
    const extra = !citizen && puoInterno(rec.type) ? daArchivio(rec.type, cur.store, () => att) : null;           // 2.15 appunti e documenti su carta intestata
    const att = UI.renderAttachments(cur.store, { readonly: !citizen && !puoInterno(rec.type), canDelete: attDel, extra, title: F.attachTitle || "Foto e allegati", hint: "Le foto e i PDF vengono inseriti nel PDF finale; gli altri file vengono incorporati come allegati." + (attDel ? " Con ✕ puoi eliminare anche gli allegati già in archivio: l'eliminazione avviene quando salvi." : ""), onOpen: openAtt });
    if (citizen && cur.isNew && !cur.direttivo && cur.origine === "Cartaceo / punto di ascolto") {             // 2.26 prima il foglio, poi le voci
      const st = cur.store, F0 = F.sections.flatMap(x => x.fields || []).filter(f => /^(text|email|tel|date|area)$/.test(f.t) && f.id !== "data_firma").map(f => f.id), pag = st.atts.filter(a => a.local && a.scan);
      const riq = SCANNER.riquadro({ pagine: pag, max: 6, titolo: "Scansiona il modulo cartaceo", b1: "btn primary", b2: "btn", toast: (t) => toast(t, "ok"), letto: cur.letto, vedi: (a) => { const w = window.open(""); if (w) { const im = w.document.createElement("img"); im.src = a.data; im.style.maxWidth = "100%"; w.document.body.append(im); w.document.title = "Modulo cartaceo"; } },
        pagina: (url, n) => ({ local: true, scan: true, kind: "image", name: "modulo_" + n + ".jpg", mime: "image/jpeg", title: "Modulo cartaceo firmato – pagina " + n, desc: "", data: url }),
        cambia: () => { st.atts = pag.concat(st.atts.filter(a => !(a.local && a.scan))); st.atts.filter(a => a.scan).forEach((a, i) => { a.title = "Modulo cartaceo firmato – pagina " + (i + 1); a.name = "modulo_" + (i + 1) + ".jpg"; }); att.redraw(); st.onChange && st.onChange(); },
        leggi: connected() ? async (b64) => (await api("ocr_testo", { mime: "application/pdf", b64, nome: "modulo" }, 180000)).testo : null, campi: F0,
        riempi: (v, testo) => { const L = Object.keys(v).filter(k => F0.includes(k) && !String(st.values[k] || "").trim()); L.forEach(k => { st.values[k] = v[k]; }); cur.letto = testo; if (!L.length) return 0;
          rec.values = st.values; rec.riservato = cur.rstore.values; rec.atts = st.atts; rec.sigs = st.sigs; const y = window.scrollY; renderRecord(); window.scrollTo(0, y); cur.dirty = true; saveDraftSoon();
          L.forEach(k => { const f = document.querySelector('#main .field[data-id="' + k + '"]'); if (f) { f.classList.add("scr-letto"); f.addEventListener("input", () => f.classList.remove("scr-letto"), { once: true }); } }); return L.length; } });
      const s0 = formBox.querySelector("section.sec"), sz = el("div", { class: "scr-sec", style: "margin-bottom:18px" }, riq); if (isM()) s0.prepend(sz); else s0.before(el("section", { class: "sec scr-sec" }, riq));
    }
    const secs = formBox.querySelectorAll("section.sec");
    if (citizen && !cur.isNew) formBox.append(att); else formBox.insertBefore(att, secs[secs.length - 1]);
    if (!citizen || cur.isNew) { main.append(panel); }
    if (!citizen && !cur.isNew) panel.after(firmePanel(rec));
    if (F.key === "comunicazione" && !cur.isNew) { const cp = comPanel(rec); main.querySelector(".firme-sec").after(cp); if (connected()) cp.after(portalePanel(rec)); }
    if (F.key === "comunicazione" && !cur.store.readonly) rubricaPicker(formBox);
    ["importato", "testo_originale"].forEach(k => { const x = formBox.querySelector(`.field[data-id="${k}"] input, .field[data-id="${k}"] textarea`); if (x) { x.readOnly = true; x.classList.add("ro"); } });
    if (F.key === "comunicazione") { const n = formBox.querySelector('.field[data-id="numero"] input'); if (n) { n.readOnly = true; n.placeholder = "assegnato al salvataggio"; n.title = "Numero di protocollo assegnato dall'archivio"; } }
    if (F.key === "comunicazione" && !cur.isNew) formBox.before(...[panel, main.querySelector(".firme-sec"), main.querySelector(".com-sec"), main.querySelector(".pc-sec")].filter(Boolean));   // prima lo stato, le firme e l'invio, poi il testo
    if (citizen && !cur.isNew && !rec.id.startsWith("LOC-")) panel.after(fascicoloPanel(rec));
    if (citizen && !cur.isNew && !rec.id.startsWith("LOC-") && connected()) { const fs = main.querySelector(".fasc"); (fs || panel).after(portalePanel(rec)); }
    main.append(actions(true));
    mChrome();
    if (isM()) { main.className = "mmain mrec"; const o = { main, rec, F, meta, citizen, panel, statoSel, formBox, att, subhead: citizen && !cur.isNew ? cur.subheadEl : null }; if (cur.isNew) mWizard(o); else mRecord(o); }
    window.scrollTo(0, 0);
  }
  async function refreshRecord(id, have) {
    try {
      const r = await withRetry(() => api("get", { id, have }), 1); S.online = true;
      if (!cur || cur.rec.id !== id || S.view !== "record") return;
      if (r.unchanged) {
        if (r.fascicolo && JSON.stringify(r.fascicolo) !== JSON.stringify(cur.rec.fascicolo)) {
          cur.rec.fascicolo = r.fascicolo; DB.set("rec:" + id, cur.rec);
          const old = document.querySelector(".fasc"); if (old) old.replaceWith(fascicoloPanel(cur.rec));
        }
        return;
      }
      const rec = r.record; rec.sigs = rec.sigData || {}; delete rec.sigData; await DB.set("rec:" + id, rec);
      if (rec.meta.stato === "Nuovo" && !S.seen.includes(id)) { S.seen.push(id); DB.set("seen", S.seen); }
      if (cur.dirty) { toast("La pratica è stata aggiornata nell'archivio da " + (rec.meta.aggiornato_da || "un altro operatore") + ": salvando vedrai l'avviso di conflitto.", "warn"); return; }
      const y = window.scrollY; cur.rec = rec; renderRecord(); window.scrollTo(0, y);
    } catch (e) { if (e.network) { S.online = false; status(); } }
  }
  function confirmLeave() { if (cur && cur.isNew && cur.draftKey) return true;   // il modulo nuovo resta salvato come bozza su questo dispositivo
    return window.confirm ? window.confirm("Ci sono modifiche non salvate. Uscire comunque?") : true; }

  /* Salvataggio di PDF e allegati. Sul telefono (soprattutto iPhone con l'app sulla schermata Home) il
     download diretto non funziona bene: si mostra un pannello con «Condividi / Salva su File» e «Apri». */
  const isTouch = () => matchMedia("(pointer:coarse)").matches || /iphone|ipad|ipod|android/i.test(navigator.userAgent);
  function saveFile(bytes, name, mime) {
    const blob = new Blob([bytes], { type: mime || "application/octet-stream" });
    const url = URL.createObjectURL(blob); setTimeout(() => URL.revokeObjectURL(url), 600000);
    let file = null; try { file = new File([blob], name, { type: blob.type }); } catch (e) { }
    const canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
    if (!isTouch()) { const link = el("a", { href: url, download: name }); document.body.append(link); link.click(); link.remove(); return "download"; }
    const close = () => sheet.remove();
    const sheet = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sheet) close(); } },
      el("div", { class: "sheet", role: "dialog", "aria-label": "File pronto" },
        el("b", {}, "📄 " + name),
        canShare ? el("button", { class: "btn primary", type: "button", onclick: async () => { try { await navigator.share({ files: [file], title: name }); close(); } catch (e) { if (e.name !== "AbortError") toast("Condivisione non riuscita: usa «Apri».", "warn"); } } }, "Condividi / Salva su File") : null,
        el("a", { class: "btn", href: url, target: "_blank", rel: "noopener", download: name, onclick: () => setTimeout(close, 300) }, "Apri"),
        el("button", { class: "link", type: "button", onclick: close }, "Chiudi")));
    document.body.append(sheet);
    return "sheet";
  }

  async function openAtt(a) {
    try {
      const bytes = await attBytes(a, true); if (!bytes) return;
      saveFile(bytes, a.name || "allegato", a.mime || (a.kind === "image" ? "image/jpeg" : a.kind === "pdf" ? "application/pdf" : "application/octet-stream"));
    } catch (e) { toast(e.message, "warn"); }
  }
  async function attBytes(a, loud) {
    if (a.data) return b64ToBytes(a.data.split(",")[1]);
    if (a.b64) return b64ToBytes(a.b64);
    if (!a.fileId) return null;
    let f = await DB.get("file:" + a.fileId);
    if (!f) {
      if (!connected()) { if (loud) throw new Error("Allegato non disponibile senza collegamento."); return null; }
      try { f = (await api("file", { fileId: a.fileId }, 120000)).file; await DB.set("file:" + a.fileId, f); }
      catch (e) { if (loud) throw e; return null; }
    }
    return b64ToBytes(f.b64);
  }

  function collect() {
    const { rec, F } = cur;
    const miss = UI.missing(F, cur.store.values, cur.store.sigs);
    return { miss, stato: $("#r_stato").value, assegnato: ($("#r_assegnato") || {}).value || "", nota: $("#r_nota").value.trim() };
  }

  let saving = false;
  async function save() {
    if (saving) return;                                     // niente doppio salvataggio
    saving = true; document.querySelectorAll(".bottom-actions .btn.primary, .mactions .btn.primary").forEach(b => b.disabled = true);
    try { await save0(); } finally { saving = false; document.querySelectorAll(".bottom-actions .btn.primary, .mactions .btn.primary").forEach(b => b.disabled = false); }
  }
  async function save0() {
    const { rec, F } = cur; const c = collect();
    if (cur.direttivo || rec.meta?.origine === "Direttivo") c.miss = c.miss.filter(m => !NON_RICHIESTI_DIRETTIVO.includes(m.f.id));
    if (c.miss.length && F.group === "cittadini" && cur.isNew) { UI.markMissing($("#main"), c.miss); toast(`Mancano ${c.miss.length} voci obbligatorie del modulo.`, "warn"); return; }
    const newAtts = cur.store.atts.filter(a => a.local).map(a => ({ kind: a.kind, name: a.name, mime: a.mime, title: a.title, desc: a.desc, b64: a.kind === "image" ? a.data.split(",")[1] : a.b64 }));
    if (cur.isNew) {
      rec.token = rec.token || newToken();
      const payload = { type: rec.type, token: rec.token, values: cur.store.values, riservato: cur.rstore.values, stato: c.stato, sigs: Object.fromEntries(Object.entries(cur.store.sigs).filter(([k, v]) => v)), atts: newAtts };
      rec.values = cur.store.values; rec.riservato = cur.rstore.values; rec.sigs = cur.store.sigs; rec.atts = cur.store.atts; rec.meta.stato = "Da sincronizzare";
      if (c.nota) rec.note = [...(rec.note || []), { quando: new Date().toLocaleString("it-IT"), chi: S.settings.operatore?.nome || "", testo: c.nota }];
      await DB.set("rec:" + rec.id, rec);
      if (connected()) {
        try { const r = await api("create", { payload, origine: cur.origine, conRecord: true }); await DB.del("rec:" + rec.id); await dropDraft(cur);
          const q = S.outbox.findIndex(j => j.op === "create" && j.localId === rec.id); if (q >= 0) { S.outbox.splice(q, 1); await saveOutbox(); }
          toast(r.duplicato ? `Già registrato nell'archivio con il numero ${r.id}: nessuna copia creata.` : `Salvato nell'archivio con il numero ${r.id}.`, "ok");
          const nuovo = await applicaEsito(r, payload.sigs);
          if (!nuovo) await sync({ quiet: true, keepView: true }); else setTimeout(() => sync({ quiet: true, keepView: true }), 1500);   // l'elenco completo si allinea in sottofondo
          return openRecord(r.id); }
        catch (e) { if (!e.network) { toast(e.message, "warn"); return; } }
      }
      const prev = S.outbox.find(j => j.op === "create" && j.localId === rec.id);
      if (prev) { prev.payload = payload; await saveOutbox(); } else await queue({ op: "create", localId: rec.id, payload, origine: cur.origine });
      await dropDraft(cur);
      cur.dirty = false;
      toast(connected() ? "Senza connessione: salvato su questo dispositivo, verrà inviato alla prossima sincronizzazione." : "Salvato su questo dispositivo.", "ok");
      return renderRecord();
    }
    if (F.group === "interno" && (rec.firme || []).length && canon(cur.store.values) !== canon(rec.values || {}) &&
      !confirm("Il documento è già firmato da " + rec.firme.map(x => x.nome).join(", ") + ". Modificandone il contenuto le firme vengono annullate e andranno ripetute. Salvare comunque?")) return;
    const body = { id: rec.id, version: rec.meta?.version, stato: c.stato, nota: c.nota || undefined,
      riservato: F.group === "cittadini" ? cur.rstore.values : undefined,
      values: (F.group === "interno" || cur.editCitizen) ? cur.store.values : undefined,
      assegnato: F.group === "cittadini" ? c.assegnato : undefined,
      sigs: Object.fromEntries(Object.keys(cur.store.sigsChanged || {}).map(k => [k, cur.store.sigs[k] || ""])),
      addAtts: newAtts, atts: cur.store.atts.filter(a => !a.local),
      riscontro: $("#ris_on") && $("#ris_on").checked && $("#ris_testo").value.trim() ? { testo: $("#ris_testo").value.trim() } : undefined };
    if (body.riscontro && !confirm("Inviare al cittadino (" + (rec.values?.email || "") + ") l'aggiornamento con esito «" + (ESITO_C[c.stato] || c.stato) + "»?")) return;
    await doUpdate(body);
  }

  async function doUpdate(body) {
    const { rec } = cur;
    // copia locale aggiornata subito
    if (body.values) rec.values = body.values; if (body.riservato) rec.riservato = body.riservato;
    rec.meta = { ...(rec.meta || {}), stato: body.stato || rec.meta?.stato, assegnato: body.assegnato ?? rec.meta?.assegnato };
    if (body.nota) rec.note = [...(rec.note || []), { quando: new Date().toLocaleString("it-IT"), chi: S.settings.operatore?.nome || "", testo: body.nota }];
    if (connected()) {
      try {
        const r = await api("update", { ...body, conRecord: true });
        if (r.conflict) { await DB.set("conflict:" + rec.id, body); toast(r.error, "warn"); return openRecord(rec.id, true); }
        toast(r.riscontro ? "Modifiche salvate e riscontro inviato a " + r.riscontro + "." : "Modifiche salvate nell'archivio.", "ok");
        if (!r.item) { const it = S.items.find(i => i.id === rec.id); if (it) { it.stato = body.stato || it.stato; it.assegnato = body.assegnato ?? it.assegnato; it.version = r.version; DB.set("items", S.items); } }
        const agg = await applicaEsito(r, cur.store.sigs, rec.firmeImg);
        if (!agg) return openRecord(rec.id, true);
        await dropDraft(cur); cur.dirty = false;
        const y = window.scrollY; cur = { rec: agg, F: FORMS[agg.type], isNew: false, origine: agg.meta?.origine, editCitizen: FORMS[agg.type].group === "interno", conflict: null };
        await DB.del("conflict:" + agg.id); renderRecord(); window.scrollTo(0, y);
        return;
      } catch (e) { if (!e.network) { toast(e.message, "warn"); return; } }
    }
    rec.meta.pending = true;
    rec.sigs = { ...rec.sigs, ...cur.store.sigs }; rec.atts = cur.store.atts;
    await DB.set("rec:" + rec.id, rec);
    await queue({ op: "update", id: rec.id, body });
    cur.dirty = false;
    toast("Senza connessione: modifiche salvate su questo dispositivo, verranno inviate alla prossima sincronizzazione.", "ok");
    renderRecord();
  }

  async function makePdf(archive) {
    if (cur.F.key === "comunicazione") return anteprimaLettera();
    const { rec, F } = cur; const c = collect();
    const btns = document.querySelectorAll(".bottom-actions .btn"); btns.forEach(b => b.disabled = true);
    status("Preparo il PDF…");
    try {
      const atts = [];
      for (const a of cur.store.atts) {
        const x = { ...a };
        if (!a.local && a.fileId && (a.kind === "image" || a.kind === "pdf" || a.kind === "other")) { const b = await attBytes(a, false); if (!b) x.missing = true; else x._bytes = b; }
        atts.push(x);
      }
      const meta = { id: cur.isNew ? "" : rec.id, stato: c.stato, ricevuto: rec.meta?.ricevuto, origine: rec.meta?.origine || cur.origine, inserito: rec.inserito_da || (cur.direttivo ? S.settings.operatore?.nome : ""), assegnato: c.assegnato, note: [...(rec.note || []), ...(c.nota ? [{ quando: "nuova", chi: S.settings.operatore?.nome || "", testo: c.nota }] : [])] };
      meta.autore = meta.inserito || "";
      if (meta.note) meta.note = meta.note.map(n => n.tipo === "modifica" ? { ...n, testo: "Modificate le voci: " + (n.campi || []).map(k => labelOf(F, k)).join(", ") } : n);
      if (rec.fascicolo) { const fz = rec.fascicolo, voci = [];
        (fz.collegate || []).forEach(c => voci.push({ k: sortKey(c.ricevuto), data: String(c.ricevuto || "").slice(0, 10), titolo: (c.id === fz.capofila ? "Prima comunicazione " : "Comunicazione collegata ") + c.id + " – " + (FORMS[c.type]?.short || ""), testo: c.oggetto || "", nota: "Stato: " + (c.stato || "") }));
        (fz.storico || []).forEach(e => voci.push({ k: evKey(e), data: dmy(e.data), titolo: e.tipo + (e.soggetto ? " – " + e.soggetto : ""), testo: e.testo, nota: `Registrato da ${e.chi} il ${e.registrato}` + ((e.atts || []).length ? " · allegati: " + e.atts.map(a => a.name).join(", ") : "") }));
        voci.sort((a, b) => a.k.localeCompare(b.k)); meta.fascicolo = { capofila: fz.capofila, collegate: fz.collegate, storico: fz.storico, voci }; }
      if (F.group === "interno" && !cur.isNew) { meta.firme = (rec.firme || []).map(x => ({ ...x, img: rec.firmeImg?.[x.fileId] })); meta.firmeAttese = (rec.meta?.coordinatori || []).filter(n => !(rec.firme || []).some(x => x.nome === n)); if (rec.type === "patto") meta.firmeTitolo = "Firma del proponente"; }
      const sigs = { ...cur.store.sigs };
      if (["verbale_direttivo", "verbale_assemblea"].includes(rec.type) && !sigs.firma && (meta.firme || []).length) {     // il Coordinatore che presiede: usa la sua firma grafica, se ha firmato
        const pres = String(cur.store.values.presidente || "").toLowerCase();
        const x = meta.firme.find(f => f.img && pres && pres.includes(f.nome.toLowerCase().split(" ").pop()));
        if (x) sigs.firma = x.img;
      }
      const bytes = await PDFGEN.build(F, { values: cur.store.values, sigs, riservato: cur.rstore.values, atts, meta },
        { operatore: S.settings.operatore?.nome, ...logoTavoloPdf(rec.type, cur.store.values), getBytes: async (a) => a._bytes || (a.data ? b64ToBytes(a.data.split(",")[1]) : a.b64 ? b64ToBytes(a.b64) : null) });
      const who = cur.store.values.cognome || cur.store.values.nome || cur.store.values.titolo || cur.store.values.numero || "";
      const name = `${F.file}_${cur.isNew ? UI.today() : rec.id}${who ? "_" + slug(who) : ""}.pdf`;
      const how = saveFile(bytes, name, "application/pdf");
      const miss = atts.filter(a => a.missing).length;
      toast(`PDF generato${miss ? ` (${miss} allegati non disponibili senza connessione)` : ""}${how === "download" ? ": lo trovi nei download." : "."}`, miss ? "warn" : "ok");
      if (archive) {
        const body = { id: rec.id, name, b64: UI.bytesToB64(bytes) };
        try { const r = await api("pdf", body, 180000); toast("PDF archiviato su Drive.", "ok"); rec.meta.pdf = r.url; await DB.set("rec:" + rec.id, rec); renderRecord(); }
        catch (e) { if (e.network) { await queue({ op: "pdf", id: rec.id, body }); toast("Senza connessione: il PDF sarà archiviato alla prossima sincronizzazione.", "warn"); } else toast(e.message, "warn"); }
      }
    } catch (e) { console.error(e); toast("Errore nella generazione del PDF: " + (e.message || e), "warn"); }
    finally { btns.forEach(b => b.disabled = false); status(); }
  }

  /* ============================================================ comunicazioni ufficiali del Direttivo
     Lettera sul modello Word del Comitato (PDF e Word), firma dei Coordinatori, invio per e-mail dall'archivio oppure
     esportazione .eml per la PEC, importazione delle ricevute PEC, rubrica degli indirizzi. */
  const BREVE_ = () => MARCHIO.breve || "Comitato";
  const escH = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function indirizziDi(txt) {
    const out = [];
    String(txt || "").split(/[\n;,]+/).forEach(l => { const m = l.match(/[^\s<>"',;:()]+@[^\s<>"',;:()]+\.[A-Za-z]{2,}/); if (!m) return;
      const email = m[0].toLowerCase(); if (out.some(o => o.email === email)) return; out.push({ nome: l.replace(m[0], "").replace(/[<>"]/g, "").trim(), email }); });
    return out;
  }
  async function recDi(id) {
    let r = await DB.get("rec:" + id);
    if (connected()) { try { const x = await api("get", { id }); r = x.record; r.sigs = r.sigData || {}; delete r.sigData; await DB.set("rec:" + id, r); } catch (e) { if (!r) throw e; } }
    if (!r) throw new Error("Pratica " + id + " non disponibile su questo dispositivo.");
    return r;
  }
  const oggiIt = () => new Date().toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" });
  /* scheda della pratica da allegare: senza annotazioni interne, dati riservati e storico; recapiti del cittadino solo se richiesto */
  async function praticaPdf(pid, conDati) {
    const it = S.items.find(i => i.id === pid); if (!it) return null;
    const pr = await recDi(pid), F = FORMS[pr.type], values = { ...(pr.values || {}) };
    if (!conDati) ["nome", "cognome", "ente", "email", "telefono", "cellulare"].forEach(k => { if (values[k]) values[k] = k === "nome" ? "(dati del segnalante riservati al Comitato)" : ""; });
    const atts = [];
    for (const a of pr.atts || []) { if (a.rel || !["image", "pdf"].includes(a.kind)) continue; const b = await attBytes(a, false); atts.push(b ? { ...a, _bytes: b } : { ...a, missing: true }); }
    return await PDFGEN.build(F, { values, sigs: conDati ? (pr.sigs || {}) : {}, riservato: {}, atts, meta: { id: pid, ricevuto: pr.meta?.ricevuto || it.ricevuto } },
      { esterno: true, note: false, box: false, operatore: S.settings.operatore?.nome, getBytes: async (a) => a._bytes || null });
  }
  function firmatari(rec, v) {
    const coord = rec.meta?.coordinatori || [], firme = rec.firme || [];
    let nomi = coord.length ? coord : firme.map(x => x.nome);
    if (!nomi.length && v.firmatari) nomi = String(v.firmatari).replace(/\(.*?\)/g, "").split(/[;,]/).map(x => x.trim()).filter(Boolean);
    return nomi.map(n => { const x = firme.find(f => f.nome === n); return { nome: n, ruolo: "Coordinatore", img: x ? rec.firmeImg?.[x.fileId] : null }; });
  }
  async function datiLettera(rec, v, atts, conUnione) {
    const pid = String(v.pratica || "").trim(), it = pid ? S.items.find(i => i.id === pid) : null;
    let prv = null; if (it && v.tabella) { try { prv = (await recDi(pid)).values; } catch (e) { } }
    const inv = (rec.invii || [])[0], inoltro = inv ? String(inv.quando).slice(0, 10) : oggiIt();
    const tabella = v.tabella && it ? LETTERA.tabella({ ...it, tipo: FORMS[it.type]?.name }, prv, inoltro) : null;
    const firme = firmatari(rec, v), allegati = String(v.allegati_elenco || "").split("\n").map(x => x.trim()).filter(Boolean), unisci = [];
    if (conUnione) {
      if (it && v.allegato_pratica) { const b = await praticaPdf(pid, !!v.dati_cittadino); if (b) unisci.push({ bytes: b, titolo: `Scheda ${FORMS[it.type].name.toLowerCase()} n. ${pid}` }); }
      for (const a of atts || []) { const b = await attBytes(a, false); if (!b) continue; if (a.kind === "pdf") unisci.push({ bytes: b, titolo: a.title || a.name }); else if (a.kind === "image") unisci.push({ img: b, titolo: a.title || a.name, desc: a.desc }); }
    }
    return { numero: v.numero, data: v.data, luogo: v.luogo, dest: v.dest_lettera, epc: v.epc_lettera, oggetto: v.oggetto, testo: v.testo, tabella, firme, allegati, unisci, bozza: !firme.length || firme.some(f => !f.img) };
  }
  const nomeLettera = (v, ext) => `Comunicazione_${String(v.numero || "bozza").replace(/\W+/g, "-")}${v.oggetto ? "_" + slug(v.oggetto) : ""}.${ext}`;
  /* 2.11 resoconto/verbale di un Tavolo: logo del Comitato come principale e logo del Tavolo come secondario */
  function logoTavoloPdf(type, v) {
    if (type !== "verbale_tavolo" && type !== "scheda") return {};
    const n = (x => typeof x === "string" ? x : ((x && x.sel) || [])[0] || (x && x.other) || "")(v && v.tavolo);
    const t = (S.tavoli || []).find(x => x.nome === n); return t ? { logoTavolo: t.logo || MARCHIO.logoTavoli || "", nomeTavolo: t.nome } : MARCHIO.logoTavoli ? { logoTavolo: MARCHIO.logoTavoli, nomeTavolo: "" } : {};
  }
  async function letteraPdf(rec) { const v = rec === cur?.rec ? cur.store.values : rec.values || {}; const atts = rec === cur?.rec ? cur.store.atts : rec.atts || [];
    await modelliMarchio(); const d = await datiLettera(rec, v, atts, true); return { bytes: await LETTERA.pdf(d), name: nomeLettera(v, "pdf"), d, v }; }
  async function anteprimaLettera() {
    status("Preparo la lettera…");
    try { const x = await letteraPdf(cur.rec); const how = saveFile(x.bytes, x.name, "application/pdf");
      toast((x.d.bozza ? "Anteprima della lettera: mancano ancora delle firme. " : "Lettera pronta. ") + (how === "download" ? "La trovi nei download." : ""), x.d.bozza ? "warn" : "ok"); }
    catch (e) { console.error(e); toast("Errore nella lettera: " + (e.message || e), "warn"); } finally { status(); }
  }
  /* patto di collaborazione: Word sul modello del patto inviato al Comune (destinatario dal marchio del Comitato) */
  async function scaricaPatto() {
    try { await modelliMarchio(); const v = { ...(cur.store.values || {}) }, rec = cur.rec || {}, prop = String(v.prop_nome || "").trim().toLowerCase();
      const x = (rec.firme || []).find(f => f.nome.trim().toLowerCase() === prop), img = x ? rec.firmeImg?.[x.fileId] : null;
      v.firma_da = img ? v.prop_nome + " (Coordinatore)" : "";
      if (!img) toast("Il patto non è ancora firmato dal proponente: il Word esce senza firma.", "warn");
      saveFile(PATTO.docx(v, img), PATTO.nome(v), "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      toast("Patto in Word sul modello del Comune: controllalo, firmalo e invialo con PEC" + (MARCHIO.pecComune ? " a " + MARCHIO.pecComune : " al Comune") + ".", "ok"); }
    catch (e) { console.error(e); toast("Errore nel file Word: " + (e.message || e), "warn"); }
  }
  async function scaricaWord() {
    try { await modelliMarchio(); const v = cur.store.values, d = await datiLettera(cur.rec, v, [], false);
      saveFile(LETTERA.docx(d), nomeLettera(v, "docx"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      toast("Lettera in Word sul modello del Comitato: le firme grafiche e gli allegati sono solo nel PDF.", "ok"); }
    catch (e) { console.error(e); toast("Errore nel file Word: " + (e.message || e), "warn"); }
  }
  /* dalla pratica del cittadino: nuova comunicazione già compilata */
  function inoltra(rec) {
    if (cur && cur.dirty && !confirmLeave()) return;
    const F = FORMS[rec.type], v = rec.values || {}, it = S.items.find(i => i.id === rec.id) || {}, meta = rec.meta || {};
    const nome = F.name.toLowerCase(), luogo = String(v.luogo || v.indirizzo || "").replace(/\s+/g, " ").trim();
    const zona = it.zona || (typeof v.zona === "string" ? v.zona : ""), ric = String(meta.ricevuto || it.ricevuto || "").slice(0, 10);
    const ogg = String(it.oggetto || summaryOf(rec) || "").replace(/\s+/g, " ").slice(0, 160);
    openNew("comunicazione", undefined, false, {
      luogo: MARCHIO.citta || "", data: UI.today(), pratica: rec.id, tabella: true, allegato_pratica: true, dati_cittadino: false, modo: "E-mail dal Gestionale", dest_lettera: "Spett.le\n",
      oggetto: `${F.name} n. ${rec.id}${zona ? " – " + zona : ""}${luogo ? ", " + luogo : ""}: ${ogg}. Richiesta di intervento.`,
      testo: `Si trasmette la ${nome} n. ${rec.id}, pervenuta a questo Comitato il ${ric}${luogo ? " e relativa a " + luogo : zona ? " e relativa alla zona di " + zona : ""}, il cui contenuto è riepilogato nella tabella seguente e nella scheda allegata.\n\nSi chiede a Codesto Ente di voler verificare quanto segnalato e di adottare gli interventi di competenza, dandone cortese riscontro a questo Comitato.\n\nIn attesa di un cortese riscontro, si porgono distinti saluti.`,
      allegati_elenco: `Scheda della ${nome} n. ${rec.id}` }, "pratica-" + rec.id);
    toast("Comunicazione preparata dalla pratica " + rec.id + ": scegli i destinatari dalla rubrica, controlla il testo e salva.", "ok");
  }
  const RIC_L = { "accettazione": "Accettazione", "avvenuta-consegna": "Avvenuta consegna", "non-accettazione": "Non accettazione", "errore-consegna": "Errore di consegna", "preavviso-errore-consegna": "Preavviso di errore di consegna", "presa-in-carico": "Presa in carico" };
  function comPanel(rec) {
    const v = rec.values || {}, pid = String(v.pratica || "").trim();
    const sec = el("section", { class: "sec com-sec" }, el("h3", {}, "Invio, ricevute PEC e risposte"));
    if (pid) sec.append(el("p", {}, "Pratica collegata: ", S.items.some(i => i.id === pid) ? el("button", { class: "link", type: "button", onclick: () => openRecord(pid) }, pid) : el("b", {}, pid), el("span", { class: "muted" }, " – l'invio, le ricevute e le risposte compaiono anche nel suo storico.")));
    const voci = [];
    const fileBtn = (x) => x.fileId ? el("button", { class: "link small", type: "button", onclick: () => openAtt({ fileId: x.fileId, name: x.file || x.name || "file", mime: x.mime || "" }) }, "📎 " + (x.file || x.name || "file")) : null;
    (rec.invii || []).forEach(x => voci.push({ k: sortKey(x.quando), e: el("div", { class: "tl-i ev" }, el("span", { class: "tl-d" }, String(x.quando).slice(0, 10)),
      el("span", { class: "tl-b" }, el("b", {}, "📤 " + x.modo), " – a " + (x.a || []).map(o => o.nome ? `${o.nome} <${o.email}>` : o.email).join(", ") + ((x.cc || []).length ? " · cc " + x.cc.join(", ") : ""), el("br"), el("span", { class: "muted small" }, (x.oggetto || "") + (x.da ? " · da " + x.da : "")), " ", fileBtn(x))) }));
    (rec.ricevute || []).forEach(x => { const err = /errore|non-acc|virus/.test(x.tipo);
      voci.push({ k: sortKey(x.data + " " + String(x.ora || "").slice(0, 5)), e: el("div", { class: "tl-i ev" + (err ? " err" : "") }, el("span", { class: "tl-d" }, x.data),
        el("span", { class: "tl-b" }, el("b", {}, (err ? "⚠️ " : "📨 ") + "Ricevuta PEC: " + (RIC_L[x.tipo] || x.tipo)), " " + (x.ora || "") + (x.consegna ? " – consegnata a " + x.consegna : x.destinatari?.length ? " – per " + x.destinatari.join(", ") : ""),
          x.errore && x.errore !== "nessuno" ? el("span", { class: "warn-t" }, " errore: " + x.errore) : null, " ", fileBtn(x))) }); });
    (rec.risposte || []).forEach(x => voci.push({ k: sortKey(x.quando), e: el("div", { class: "tl-i ev" }, el("span", { class: "tl-d" }, String(x.quando).slice(0, 10)),
      el("span", { class: "tl-b" }, el("b", {}, "✉️ Risposta da " + x.da), el("br"), el("span", { class: "tl-t" }, x.testo || "(senza testo)"),
        (x.atts || []).length ? el("span", { class: "tl-a" }, x.atts.map(a => el("button", { class: "link small", type: "button", onclick: () => openAtt({ ...a, kind: /^image/.test(a.mime || "") ? "image" : /pdf/.test(a.mime || "") ? "pdf" : "other" }) }, "📎 " + a.name))) : null)) }));
    voci.sort((a, b) => a.k.localeCompare(b.k));
    sec.append(voci.length ? el("div", { class: "timeline" }, voci.map(x => x.e)) : el("p", { class: "hint" }, "Non ancora inviata."));
    const can = connected() && puoInterno("comunicazione");
    const rin = el("input", { type: "file", id: "pec_files", class: "vh", multiple: true, accept: ".eml,.xml,message/rfc822,application/xml,text/xml", onchange: async e => { const fl = [...e.target.files]; e.target.value = ""; if (fl.length) await importaRicevute(rec, fl); } });
    sec.append(el("div", { class: "row-btns" },
      can ? el("button", { type: "button", class: "btn" + (v.modo !== "PEC (esportazione .eml)" ? " primary" : ""), id: "com_invia", onclick: () => inviaDialog(rec) }, "✉ Invia per e-mail…") : null,
      can ? el("button", { type: "button", class: "btn" + (v.modo === "PEC (esportazione .eml)" ? " primary" : ""), id: "com_eml", onclick: () => esportaEml(rec) }, "📨 Esporta .eml per la PEC") : null,
      can ? el("label", { class: "btn", for: "pec_files" }, "📥 Importa ricevute PEC") : null, can ? rin : null),
      el("p", { class: "hint" }, can ? "Con la PEC: apri il file .eml con il programma della PEC (Thunderbird, Outlook…), controlla il mittente e invia; poi importa qui le ricevute di accettazione e di consegna (file .eml o daticert.xml). Le risposte all'e-mail arrivano al Comitato e si registrano qui da sole." : "Per inviare serve la connessione e l'autorizzazione alle comunicazioni ufficiali."));
    return sec;
  }
  /* ============================================================ 2.7.0 Portale delle comunicazioni (uffici del Comune)
     Il Direttivo inoltra una pratica dei cittadini o pubblica una comunicazione ufficiale; segue stato, protocollo e risposte. */
  const PC_UFFICI = ["Lavori pubblici", "Verde pubblico", "Mobilità e viabilità", "Igiene urbana e rifiuti", "Patrimonio", "Polizia locale", "Protezione civile", "Servizi sociali", "Urbanistica ed edilizia", "Partecipazione e quartieri", "Segreteria del Sindaco", "Altro"];
  const PC_TONO = { "Da leggere": "#8b1e1e", "Letta": "#555", "Ricevuta": "#1d3f7a", "Assegnata all'ufficio": "#8a5a00", "Risposta inviata": "#1d6b3a", "Chiusa": "#1d6b3a" };
  const dtPc = (iso) => iso ? new Date(iso).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
  function portalePanel(rec) {
    const com = rec.type === "comunicazione", l = rec.portale || [], sec = el("section", { class: "sec pc-sec" }, el("h3", {}, "Portale delle comunicazioni del Comune"));
    const puo = connected() && !S.settings.operatore?.permessi?.ente && (!com || puoInterno("comunicazione"));
    const aperta = l.find(x => x.stato !== "Chiusa" && x.rif === rec.id);
    if (!l.length) sec.append(el("p", { class: "hint" }, com ? "Pubblica la lettera nel portale degli uffici comunali: l'ufficio segna ricevuta, protocollo e assegnazione e risponde; tutto torna qui e nella pratica collegata. La PEC resta il canale per gli atti formali."
      : "Inoltra la pratica agli uffici del Comune attraverso il portale: nome, e-mail, telefono e firma del cittadino non vengono trasmessi. Stato, protocollo e risposte tornano nello storico del fascicolo."));
    l.forEach(x => {
      const voci = (x.storico || []).filter(s => !/^(Risposta|Richiesta di chiarimenti|Messaggio del Comitato)\b/.test(s.testo)).map(s => ({ t: s.t, e: el("div", { class: "tl-i" + (s.parte === "Comune" ? " ev" : "") }, el("span", { class: "tl-d" }, dtPc(s.t)), el("span", { class: "tl-b" }, s.testo, el("span", { class: "muted" }, " · " + s.chi))) }))
        .concat((x.messaggi || []).map(m => ({ t: m.t + "~", e: el("div", { class: "tl-i me" }, el("span", { class: "tl-d" }, dtPc(m.t)), el("span", { class: "tl-b" }, el("b", {}, (m.parte === "Comune" ? "🏛 " + (m.tipo || "Messaggio") + " – " + m.chi + (m.ufficio ? " (" + m.ufficio + ")" : "") : "✉ Comitato – " + m.chi)), el("br"), el("span", { class: "tl-t" }, m.testo),
          (m.atts || []).length ? el("span", { class: "tl-a" }, m.atts.map(a => el("button", { class: "link small", type: "button", onclick: () => pcApri(x, a) }, "📎 " + a.name))) : null)) })));
      voci.sort((a, b) => String(a.t).localeCompare(String(b.t)));
      const tx = el("textarea", { rows: 2, id: "pc_msg_" + x.id, placeholder: "Messaggio all'ufficio comunale (es. risposta a una richiesta di chiarimenti)" });
      sec.append(el("div", { class: "box pc-box" },
        el("div", { class: "pc-h" }, el("b", {}, x.id), el("span", { class: "pc-st", style: "background:" + (PC_TONO[x.stato] || "#555") }, x.stato), x.priorita === "Urgente" ? el("span", { class: "pc-st", style: "background:#8b1e1e" }, "Urgente") : null,
          el("span", { class: "muted small" }, (x.rif !== rec.id ? "da " + x.rif + " · " : "") + "inoltrata il " + dtPc(x.inviata) + " da " + x.inviata_da)),
        el("div", { class: "pc-kv" }, [["Ufficio indicato", x.ufficio_ind], ["Ufficio assegnato", x.ufficio], ["Protocollo comunale", x.protocollo], ["Letta", x.letta ? dtPc(x.letta) + " · " + x.letta_da : ""], ["Risposta", x.risposta ? dtPc(x.risposta) : ""]]
          .map(([k, v]) => el("span", {}, el("small", {}, k), el("b", {}, v || "—")))),
        (x.allegati || []).length ? el("p", { class: "small" }, "Allegati inoltrati: ", x.allegati.map(a => el("button", { class: "link small", type: "button", onclick: () => pcApri(x, a) }, "📎 " + (a.titolo || a.name) + " "))) : null,
        el("div", { class: "timeline" }, voci.map(v => v.e)),
        puo ? el("div", { class: "pc-scrivi" }, tx, el("button", { type: "button", class: "btn", onclick: async (ev) => {
          if (tx.value.trim().length < 3) { toast("Scrivi il messaggio.", "warn"); tx.focus(); return; }
          ev.target.disabled = true; try { await api("pc_rispondi", { id: x.id, testo: tx.value.trim() }); toast("Messaggio inviato all'ufficio comunale.", "ok"); openRecord(rec.id, true); } catch (e) { toast(e.message, "warn"); ev.target.disabled = false; } } }, "Invia all'ufficio")) : null));
    });
    if (puo && !aperta) sec.append(el("div", { class: "row-btns" }, el("button", { type: "button", class: "btn primary", id: "pc_inoltra", onclick: () => pcDialog(rec) }, com ? "🏛 Pubblica nel Portale del Comune…" : "🏛 Inoltra al Portale del Comune…")));
    return sec;
  }
  async function pcApri(x, a) {
    try { status("Apro " + a.name + "…"); const r = await api("pc_file", { id: x.id, fileId: a.fileId }, 120000);
      const bin = atob(r.file.b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); saveFile(u8, r.file.name, r.file.mime); }
    catch (e) { toast(e.message, "warn"); } finally { status(); }
  }
  function pcDialog(rec) {
    if (cur && cur.dirty) { toast("Salva prima le modifiche.", "warn"); return; }
    const com = rec.type === "comunicazione", v = rec.values || {}, it = S.items.find(i => i.id === rec.id) || {}, close = () => sh.remove();
    const luogo = String(v.luogo || v.indirizzo || "").replace(/\s+/g, " ").trim();
    const ogg = el("input", { type: "text", id: "pc_ogg", value: com ? String(v.oggetto || "").replace(/\s+/g, " ") : String(it.oggetto || summaryOf(rec) || "").replace(/\s+/g, " ").slice(0, 200) });
    const tx = el("textarea", { id: "pc_tx", rows: 6 });
    tx.value = com ? `Si trasmette la Comunicazione n. ${v.numero || ""} del Consiglio Direttivo, avente per oggetto «${String(v.oggetto || "").replace(/\s+/g, " ").trim()}».${v.modo === "PEC (esportazione .eml)" ? " La lettera è stata inviata anche via PEC." : ""}\nRestiamo a disposizione per ogni chiarimento.`
      : `${FORMS[rec.type].name} n. ${rec.id} pervenuta al Comitato il ${String(rec.meta?.ricevuto || it.ricevuto || "").slice(0, 10)}${luogo ? ", relativa a " + luogo : ""}${it.zona ? " (zona " + it.zona + ")" : ""}.\n\n${String(v.descrizione || v.testo || v.proposta || it.oggetto || "").trim()}\n\nSi chiede di verificare quanto segnalato e di comunicare al Comitato l'esito.`;
    const uff = el("select", { id: "pc_uff" }, el("option", { value: "" }, "Non indicato"), PC_UFFICI.map(u => el("option", { value: u }, u)));
    const pri = el("select", { id: "pc_pri" }, el("option", { value: "Ordinaria" }, "Ordinaria"), el("option", { value: "Urgente" }, "Urgente"));
    const atts = (rec.atts || []).filter(a => a.fileId && ["image", "pdf"].includes(a.kind));
    const chk = atts.map(a => { const c = el("input", { type: "checkbox", value: a.fileId, checked: a.kind === "image" }); return el("label", { class: "opt single" }, c, " " + (a.kind === "image" ? "📷 " : "📄 ") + (a.title || a.name)); });
    const stP = !com && !["Inoltrato al Comune / ente", "Chiuso", "Respinto"].includes(rec.meta?.stato) ? el("input", { type: "checkbox", id: "pc_stp", checked: true }) : null;
    const go = el("button", { type: "button", class: "btn primary", id: "pc_go", onclick: async () => {
      if (tx.value.trim().length < 10) { toast("Scrivi il testo per l'ufficio.", "warn"); tx.focus(); return; }
      if (!com && /@|\b\d{9,11}\b/.test(tx.value) && !confirm("Il testo sembra contenere un'e-mail o un numero di telefono. Il portale non deve trasmettere i recapiti del cittadino: inoltrare comunque?")) return;
      go.disabled = true; status(com ? "Preparo la lettera firmata…" : "Inoltro al Portale del Comune…");
      try {
        const body = { id: rec.id, oggetto: ogg.value.trim(), testo: tx.value.trim(), ufficio: uff.value, priorita: pri.value, allegati: chk.map(l => l.querySelector("input")).filter(c => c.checked).map(c => c.value), stato: stP ? stP.checked : false };
        if (com) { const x = await letteraPdf(rec); body.pdf = { name: x.name, mime: "application/pdf", b64: UI.bytesToB64(x.bytes) }; }
        const r = await api("pc_inoltra", body, 300000);
        close(); toast((com ? "Comunicazione pubblicata" : "Pratica inoltrata") + " nel Portale del Comune (" + r.id + ").", "ok");
        await sync({ quiet: true, keepView: true }); openRecord(rec.id, true);
      } catch (e) { go.disabled = false; toast(e.message, "warn"); } finally { status(); }
    } }, com ? "Pubblica nel portale" : "Inoltra al Comune");
    const sh = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sh) close(); } }, el("div", { class: "sheet msheet wide-sheet", role: "dialog", "aria-label": "Portale del Comune" },
      el("b", {}, com ? `Pubblica la Comunicazione ${v.numero || ""} nel Portale del Comune` : `Inoltra ${rec.id} al Portale del Comune`),
      el("div", { class: "box" }, com ? "Gli uffici comunali vedono la lettera firmata in PDF e il testo qui sotto. Ricevuta, protocollo e risposte tornano in questa comunicazione" + (v.pratica ? " e nella pratica " + v.pratica + "." : ".")
        : "Gli uffici comunali vedono solo oggetto, testo, luogo, zona, posizione e gli allegati che spunti. Nome, e-mail, telefono e firma di chi ha scritto non vengono trasmessi: controlla che non compaiano nel testo."),
      el("div", { class: "field" }, el("label", { class: "lab", for: "pc_ogg" }, "Oggetto"), ogg),
      el("div", { class: "field" }, el("label", { class: "lab", for: "pc_tx" }, "Testo per l'ufficio"), tx),
      el("div", { class: "pc-2" }, el("div", { class: "field" }, el("label", { class: "lab", for: "pc_uff" }, "Ufficio a cui è destinata"), uff), el("div", { class: "field" }, el("label", { class: "lab", for: "pc_pri" }, "Priorità"), pri)),
      atts.length ? el("div", { class: "field" }, el("span", { class: "lab" }, "Allegati da trasmettere"), chk) : null,
      stP ? el("label", { class: "opt single" }, stP, ` Porta la pratica allo stato «Inoltrato al Comune / ente»`) : null,
      el("div", { class: "row-btns" }, go, el("button", { type: "button", class: "link", onclick: close }, "Annulla"))));
    document.body.append(sh); tx.focus();
  }
  function attesaFirme(rec) { return (rec.meta?.coordinatori || []).filter(n => !(rec.firme || []).some(x => x.nome === n)); }
  const testoEmail = (v) => `Buongiorno,\nsi trasmette in allegato la Comunicazione n. ${v.numero || ""} del Consiglio Direttivo del ${MARCHIO.nomeEsteso}, avente per oggetto:\n«${String(v.oggetto || "").replace(/\s+/g, " ").trim()}».\n\nRestiamo a disposizione per ogni chiarimento.\nDistinti saluti.`;
  const oggettoEmail = (rec, v) => `${BREVE_()} – Comunicazione ${v.numero || ""} [${rec.id}]${v.pratica ? " – rif. " + String(v.pratica).trim() : ""} – ${String(v.oggetto || "").replace(/\s+/g, " ").slice(0, 160)}`;
  function inviaDialog(rec) {
    if (cur && cur.dirty) { toast("Salva prima le modifiche alla comunicazione.", "warn"); return; }
    const v = rec.values || {}, to = indirizziDi(v.dest_email), cc = indirizziDi(v.epc_email), pid = String(v.pratica || "").trim(), pit = pid ? S.items.find(i => i.id === pid) : null;
    if (!to.length) { toast("Indica almeno un indirizzo nel campo «E-mail dei destinatari» (puoi usare la rubrica) e salva.", "warn"); return; }
    const attese = attesaFirme(rec), close = () => sh.remove();
    const ogg = el("input", { type: "text", id: "inv_ogg", value: oggettoEmail(rec, v) });
    const tx = el("textarea", { id: "inv_testo", rows: 7 }); tx.value = testoEmail(v);
    const stP = pit && !["Inoltrato al Comune / ente", "Chiuso", "Respinto"].includes(pit.stato) ? el("input", { type: "checkbox", id: "inv_stato", checked: true }) : null;
    const msg = el("textarea", { id: "inv_msg", rows: 3 }); msg.value = MODELLI["Inoltrato al Comune / ente"];
    const pubb = pit && pit.origine !== "Direttivo" && mailOk(pit.email);
    const inf = pubb ? el("input", { type: "checkbox", id: "inv_inf", onchange: () => { mb.hidden = !inf.checked; } }) : null, mb = el("div", { hidden: true }, msg);
    const forza = attese.length ? el("input", { type: "checkbox", id: "inv_forza", onchange: () => go.disabled = !forza.checked }) : null;
    const go = el("button", { type: "button", class: "btn primary", id: "inv_go", disabled: !!attese.length, onclick: async () => {
      go.disabled = true; status("Preparo la lettera e invio…");
      try { const x = await letteraPdf(rec);
        const r = await api("com_invia", { id: rec.id, version: rec.meta?.version, pdf: { name: x.name, mime: "application/pdf", b64: UI.bytesToB64(x.bytes) }, oggetto: ogg.value.trim(), testo: tx.value.trim(),
          statoPratica: stP && stP.checked ? "Inoltrato al Comune / ente" : "", informa: inf && inf.checked ? msg.value.trim() : "" }, 300000);
        close(); toast(`Comunicazione ${v.numero} inviata a ${r.a.map(o => o.email).join(", ")}.` + ((r.informati || []).length ? " Cittadini informati: " + r.informati.join(", ") + "." : ""), "ok");
        await sync({ quiet: true, keepView: true }); openRecord(rec.id, true);
      } catch (e) { go.disabled = false; toast(e.message, "warn"); } finally { status(); }
    } }, "Invia l'e-mail");
    const sh = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sh) close(); } }, el("div", { class: "sheet msheet wide-sheet", role: "dialog", "aria-label": "Invia per e-mail" },
      el("b", {}, `Invia la Comunicazione ${v.numero || ""} per e-mail`),
      el("div", { class: "box" }, el("div", {}, el("b", {}, "A: "), to.map(o => o.nome ? `${o.nome} <${o.email}>` : o.email).join(", ")),
        el("div", {}, el("b", {}, "Cc: "), [...cc.map(o => o.email), MARCHIO.email].filter(Boolean).join(", ")),
        el("div", { class: "muted small" }, "Allegato: la lettera in PDF" + (v.allegato_pratica && pid ? " con la scheda della pratica " + pid : "") + ". Le risposte arrivano al Comitato e si registrano nella comunicazione" + (pid ? " e nella pratica." : "."))),
      el("div", { class: "field" }, el("label", { class: "lab", for: "inv_ogg" }, "Oggetto dell'e-mail"), ogg, el("p", { class: "hint" }, "Lascia il riferimento tra parentesi quadre: serve a collegare le risposte.")),
      el("div", { class: "field" }, el("label", { class: "lab", for: "inv_testo" }, "Testo dell'e-mail"), tx, v.tabella && pid ? el("p", { class: "hint" }, "Sotto il testo viene aggiunta la tabella riassuntiva della segnalazione.") : null),
      stP ? el("label", { class: "opt single" }, stP, ` Porta la pratica ${pid} allo stato «Inoltrato al Comune / ente»`) : null,
      inf ? el("div", { class: "riscontro" }, el("label", { class: "opt single" }, inf, ` ✉ Informa il cittadino della pratica ${pid} (${pit.email})`), mb) : null,
      attese.length ? el("div", { class: "box warnbox" }, "Mancano le firme di: " + attese.join(", ") + ". ", el("label", { class: "opt single" }, forza, " Invia comunque")) : null,
      el("div", { class: "row-btns" }, go, el("button", { type: "button", class: "link", onclick: close }, "Annulla"))));
    document.body.append(sh); ogg.focus();
  }
  async function esportaEml(rec) {
    if (cur && cur.dirty) { toast("Salva prima le modifiche alla comunicazione.", "warn"); return; }
    const v = rec.values || {}, to = indirizziDi(v.dest_email), cc = indirizziDi(v.epc_email);
    if (!to.length) { toast("Indica almeno un indirizzo nel campo «E-mail dei destinatari» e salva.", "warn"); return; }
    const attese = attesaFirme(rec);
    if (attese.length && !confirm("Mancano le firme di " + attese.join(", ") + ". Esportare comunque?")) return;
    status("Preparo il messaggio per la PEC…");
    try {
      const x = await letteraPdf(rec), testo = testoEmail(v), ogg = oggettoEmail(rec, v);
      const tab = x.d.tabella ? "<p><b>Riepilogo della segnalazione</b></p><table cellpadding='4' style='border-collapse:collapse'>" + x.d.tabella.map(([k, t]) => `<tr><td style='background:#f2f2f2;border:1px solid #ccc'><b>${escH(k)}</b></td><td style='border:1px solid #ccc'>${escH(t)}</td></tr>`).join("") + "</table>" : "";
      const text = testo + (x.d.tabella ? "\n\nRiepilogo della segnalazione\n" + x.d.tabella.map(([k, t]) => `${k}: ${t}`).join("\n") : "") + "\n\nIl Consiglio Direttivo\n" + MARCHIO.nomeMedio + "\n" + MARCHIO.email;
      const html = `<div style="font-family:Georgia,serif;white-space:pre-wrap">${escH(testo)}</div>${tab}<p>Il Consiglio Direttivo<br>${escH(MARCHIO.nomeMedio)}<br>${escH(MARCHIO.email)}</p>`;
      const mitt = String(v.mittente || S.settings.pec || MARCHIO.email).trim();
      const ccAll = [...cc]; if (MARCHIO.email && !ccAll.some(o => o.email === MARCHIO.email)) ccAll.push({ nome: MARCHIO.breve, email: MARCHIO.email });
      const eml = LETTERA.eml({ from: { nome: MARCHIO.nome, email: (mitt.match(/[^\s<>]+@[^\s<>]+/) || [MARCHIO.email])[0] }, to, cc: ccAll, subject: ogg, text, html, attachments: [{ name: x.name, mime: "application/pdf", bytes: x.bytes }] });
      const nome = x.name.replace(/\.pdf$/, ".eml");
      saveFile(eml, nome, "message/rfc822");
      if (v.mittente) { S.settings.pec = v.mittente; DB.set("settings", S.settings); }
      try { await api("com_esporta", { id: rec.id, oggetto: ogg, eml: { name: nome, mime: "message/rfc822", b64: UI.bytesToB64(eml) }, pdf: { name: x.name, mime: "application/pdf", b64: UI.bytesToB64(x.bytes) } }, 300000);
        toast("File .eml pronto: aprilo con il programma della PEC e invialo. Dopo l'invio importa qui le ricevute.", "ok"); await sync({ quiet: true, keepView: true }); openRecord(rec.id, true); }
      catch (e) { toast("File .eml pronto, ma non registrato nell'archivio: " + e.message, "warn"); }
    } catch (e) { console.error(e); toast("Errore nell'esportazione: " + (e.message || e), "warn"); } finally { status(); }
  }
  async function importaRicevute(rec, files) {
    let n = 0;
    for (const f of files) {
      const u8 = new Uint8Array(await f.arrayBuffer()), info = LETTERA.pec(u8);
      if (!info) { toast(`${f.name}: non è una ricevuta PEC riconosciuta (manca il daticert.xml).`, "warn"); continue; }
      status("Registro la ricevuta…");
      try { const r = await api("com_ricevuta", { id: rec.id, info, file: { name: f.name, mime: f.type || (/\.xml$/i.test(f.name) ? "application/xml" : "message/rfc822"), b64: UI.bytesToB64(u8) } }, 300000);
        n++; toast(r.gia ? `${f.name}: ricevuta già registrata.` : `Ricevuta di ${RIC_L[info.tipo] || info.tipo} del ${info.data} registrata. Stato: ${r.stato}.`, /errore|non-acc/.test(info.tipo) ? "warn" : "ok"); }
      catch (e) { toast(e.message, "warn"); } finally { status(); }
    }
    if (n) { await sync({ quiet: true, keepView: true }); openRecord(rec.id, true); }
  }
  /* rubrica degli indirizzi (foglio «Rubrica» dell'archivio, copia sul dispositivo per lavorare senza rete) */
  async function caricaRubrica() { if (connected()) { try { const r = await api("rubrica"); S.rubrica = r.rubrica; DB.set("rubrica", S.rubrica); } catch (e) { } } return S.rubrica || []; }
  function rubricaDialog(onPick) {
    const close = () => sh.remove();
    const q = el("input", { type: "search", placeholder: "Cerca nome o indirizzo…", id: "rb_q" }), list = el("div", { class: "rb-list" }), scelti = new Set();
    const nome = el("input", { type: "text", id: "rb_nome", placeholder: "Es. " + (MARCHIO.comune || "Comune") + " – Settore Lavori pubblici" });
    const mails = el("textarea", { id: "rb_mail", rows: 2, placeholder: "Uno o più indirizzi, uno per riga (anche PEC)" });
    const nota = el("input", { type: "text", id: "rb_note", placeholder: "Note (facoltative), es. «PEC istituzionale»" });
    let riga = 0;
    const formT = el("b", {}, "Nuova voce");
    const reset = () => { riga = 0; nome.value = ""; mails.value = ""; nota.value = ""; formT.textContent = "Nuova voce"; canc.hidden = true; };
    const salva = el("button", { type: "button", class: "btn primary small", id: "rb_salva", onclick: async () => {
      if (!connected()) { toast("Per modificare la rubrica serve la connessione.", "warn"); return; }
      try { const r = await api("rubrica_set", { riga: riga || undefined, nome: nome.value.trim(), emails: mails.value.split(/[\n;, ]+/).map(x => x.trim()).filter(Boolean), note: nota.value.trim() });
        S.rubrica = r.rubrica; DB.set("rubrica", S.rubrica); toast("Rubrica aggiornata.", "ok"); reset(); draw(); } catch (e) { toast(e.message, "warn"); } } }, "Salva nella rubrica");
    const canc = el("button", { type: "button", class: "link small", hidden: true, onclick: async () => { if (!confirm("Eliminare «" + nome.value + "» dalla rubrica?")) return;
      try { const r = await api("rubrica_set", { riga, elimina: true }); S.rubrica = r.rubrica; DB.set("rubrica", S.rubrica); reset(); draw(); } catch (e) { toast(e.message, "warn"); } } }, "Elimina questa voce");
    const draw = () => { list.innerHTML = ""; const qq = q.value.toLowerCase();
      const its = (S.rubrica || []).filter(c => !qq || (c.nome + " " + c.emails.join(" ") + " " + c.note).toLowerCase().includes(qq));
      if (!its.length) list.append(el("p", { class: "muted" }, (S.rubrica || []).length ? "Nessuna voce trovata." : "La rubrica è vuota: aggiungi qui sotto i primi indirizzi."));
      if (!(S.rubrica || []).length) { const d = document.getElementById("rb_form"); if (d) d.open = true; }
      its.forEach(c => list.append(el("div", { class: "rb-row" },
        el("div", { class: "rb-n" }, el("b", {}, c.nome), c.note ? el("span", { class: "muted small" }, " · " + c.note) : null,
          el("button", { type: "button", class: "link small", onclick: () => { document.getElementById("rb_form").open = true; riga = c.riga; nome.value = c.nome; mails.value = c.emails.join("\n"); nota.value = c.note || ""; formT.textContent = "Modifica: " + c.nome; canc.hidden = false; nome.focus(); } }, "modifica")),
        el("div", { class: "rb-m" }, c.emails.map(m => onPick ? el("label", { class: "opt single" }, el("input", { type: "checkbox", checked: scelti.has(c.riga + "|" + m), onchange: e => { e.target.checked ? scelti.add(c.riga + "|" + m) : scelti.delete(c.riga + "|" + m); } }), " " + m) : el("span", { class: "mono small" }, m + " "))))));
    };
    q.oninput = draw;
    const sh = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sh) close(); } }, el("div", { class: "sheet msheet wide-sheet", role: "dialog", "aria-label": "Rubrica" },
      el("div", { class: "msheet-h" }, el("b", {}, "📇 Rubrica degli indirizzi"), el("button", { type: "button", class: "mic-btn", "aria-label": "Chiudi", onclick: close }, ic("close"))),
      el("p", { class: "hint" }, onPick ? "Spunta gli indirizzi da aggiungere alla comunicazione." : "Indirizzi di Comune, enti e gestori, condivisi da tutto il Direttivo."),
      q, list,
      onPick ? el("div", { class: "row-btns" }, el("button", { type: "button", class: "btn primary", id: "rb_usa", onclick: () => {
        const sel = []; (S.rubrica || []).forEach(c => c.emails.forEach(m => { if (scelti.has(c.riga + "|" + m)) sel.push({ nome: c.nome, email: m }); }));
        if (!sel.length) { toast("Spunta almeno un indirizzo.", "warn"); return; } close(); onPick(sel); } }, "Aggiungi gli indirizzi scelti")) : null,
      el("details", { class: "rb-form", id: "rb_form", open: !onPick || !(S.rubrica || []).length }, el("summary", {}, "Aggiungi o modifica una voce"), el("div", {}, formT,
        el("div", { class: "field" }, el("label", { class: "lab", for: "rb_nome" }, "Nominativo"), nome),
        el("div", { class: "field" }, el("label", { class: "lab", for: "rb_mail" }, "E-mail"), mails),
        el("div", { class: "field" }, el("label", { class: "lab", for: "rb_note" }, "Note"), nota),
        el("div", { class: "row-btns" }, salva, canc))),
      el("button", { type: "button", class: "link", onclick: close }, "Chiudi")));
    document.body.append(sh); draw(); caricaRubrica().then(draw);
  }
  /* pulsanti «Dalla rubrica» accanto agli indirizzi della comunicazione */
  function rubricaPicker(formBox) {
    [["dest_email", "dest_lettera"], ["epc_email", "epc_lettera"]].forEach(([fe, fl]) => {
      const fld = formBox.querySelector(`.field[data-id="${fe}"]`), ta = fld && fld.querySelector("textarea"); if (!ta) return;
      const set = (id, val) => { const t = formBox.querySelector(`.field[data-id="${id}"] textarea`); if (!t) return; t.value = val; t.dispatchEvent(new Event("input", { bubbles: true })); };
      fld.append(el("button", { type: "button", class: "btn small rb-pick", "data-for": fe, onclick: () => rubricaDialog(sel => {
        const gia = indirizziDi(ta.value).map(o => o.email), nuove = sel.filter(o => !gia.includes(o.email));
        set(fe, [ta.value.trim(), ...nuove.map(o => `${o.nome} <${o.email}>`)].filter(Boolean).join("\n"));
        const lt = formBox.querySelector(`.field[data-id="${fl}"] textarea`);
        if (lt) { const righe0 = lt.value.split("\n").map(x => x.trim()); const agg = []; nuove.forEach(o => { if (!righe0.includes(o.nome) && !agg.includes(o.nome)) agg.push(o.nome); if (!righe0.includes(o.email)) agg.push(o.email); });
          set(fl, [lt.value.replace(/\s+$/, ""), ...agg].filter(Boolean).join("\n")); }
        toast(nuove.length + " indirizzi aggiunti.", "ok");
      }) }, "📇 Dalla rubrica"));
    });
  }

  /* ============================================================ app telefono: interfaccia mobile
     Sotto i 700 px di larghezza il gestionale usa l'impostazione dell'app: intestazione compatta,
     barra di navigazione in basso (Pratiche, Interni, Nuova, Mappa, Impostazioni), schede a card,
     stato a riquadri, sezioni a scomparsa e nuovi moduli compilati a passi. */
  const isM = () => matchMedia("(max-width:700px)").matches;
  /* icone a linea della grafica Figma (stesso stile delle «Icona/…» del file) */
  const SVGP = {
    orologio: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M10 2h4"/>',
    foto: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>', 
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    map: '<path d="M14.1 6.3 9.9 4.2a2 2 0 0 0-1.8 0L3.6 6.4A1 1 0 0 0 3 7.3v12.1a1 1 0 0 0 1.4.9l3.7-1.9a2 2 0 0 1 1.8 0l4.2 2.1a2 2 0 0 0 1.8 0l4.5-2.2a1 1 0 0 0 .6-.9V5.3a1 1 0 0 0-1.4-.9l-3.7 1.9a2 2 0 0 1-1.8 0z"/><path d="M15 6v15"/><path d="M9 3v15"/>',
    pen: '<path d="M12 20h9"/><path d="M16.4 3.6a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z"/>',
    pin: '<path d="M20 10c0 4.99-5.54 10.19-7.4 11.8a1 1 0 0 1-1.2 0C9.54 20.19 4 14.99 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    allerta: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    scudo: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    impostazioni: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M2 14h4"/><path d="M10 8h4"/><path d="M18 16h4"/>',
    megafono: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    piu: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    freccia: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    firma: '<path d="m15 5 4 4"/><path d="M13 7 8.7 2.7a2.41 2.41 0 0 0-3.4 0L2.7 5.3a2.41 2.41 0 0 0 0 3.4L7 13"/><path d="m8 6 2-2"/><path d="M2 22h4l10.5-10.5a2.12 2.12 0 0 0-4-4L2 18Z"/>',
    persone: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    sync: '<path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M3 21v-5h5"/><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    tessera: '<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/><path d="M6 15h4"/>',
    nota: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>', word: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m8 9 1.6 6L12 9.8l2.4 5.2L16 9"/>',
    cuore: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    ente: '<path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="m12 2 8 5H4z"/>',
  };
  const svgI = (name, size) => { const s0 = document.createElementNS("http:" + "/" + "/www.w3.org/2000/svg", "svg"); s0.setAttribute("viewBox", "0 0 24 24"); s0.setAttribute("class", "si"); s0.setAttribute("aria-hidden", "true");
    if (size) { s0.style.width = size + "px"; s0.style.height = size + "px"; } s0.innerHTML = SVGP[name] || ""; return s0; };
  const SIGLA = (i) => { const m = String(i.id || "").match(/^([A-Z]{2,4})-/); return m ? m[1] : (FORMS[i.type]?.prefix || "NUO"); };
  const avatar = (i, cls) => el("span", { class: "av" + (cls ? " " + cls : ""), style: "background:" + colT(i.type), "aria-hidden": "true" }, SIGLA(i));
  const quando = (r) => { const m = String(r || "").match(/^(\d\d)\/(\d\d)\/(\d{4})(?:\s+(\d\d:\d\d))?/); if (!m) return String(r || "");
    const d = new Date(+m[3], m[2] - 1, +m[1]), oggi = new Date(); oggi.setHours(0, 0, 0, 0); const g = Math.round((oggi - d) / 864e5);
    return (g === 0 ? "oggi" : g === 1 ? "ieri" : g > 1 && g < 7 ? d.toLocaleDateString("it-IT", { weekday: "long" }) : m[1] + "/" + m[2] + (m[3] !== String(oggi.getFullYear()) ? "/" + m[3] : "")) + (m[4] && g < 2 ? ", " + m[4] : ""); };
  const iniziali = (n) => String(n || "").split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join("") || "?";
  /* scheda della pratica (componente «Scheda pratica» di Figma), uguale su PC e telefono */
  function schedaPratica(i) {
    const F = FORMS[i.type] || {}, sotto = [i.nome && i.origine !== "Direttivo" ? "Da " + i.nome : "", i.origine === "Direttivo" ? "Inserita dal Direttivo" + (i.inserito ? " · " + i.inserito : "") : i.origine && i.origine !== "Online" ? i.origine : "", i.assegnato ? "Assegnata a " + i.assegnato : ""].filter(Boolean).join(" · ");
    return [el("span", { class: "pc-h" }, avatar(i), el("span", { class: "pc-m" }, el("b", { class: "mono0" }, i.id.startsWith("LOC-") ? "Bozza su questo dispositivo" : i.id), el("small", {}, quando(i.ricevuto) + (F.group === "cittadini" || !F.short ? "" : " · " + F.short))), stBadge(i.stato)),
      el("span", { class: "pc-t" }, i.oggetto || (["adesione", "albo"].includes(i.type) ? (i.type === "albo" ? "Iscrizione all'Albo dei Volontari" : "Dichiarazione di adesione al Comitato") : "(senza oggetto)")),
      i.estratto ? el("span", { class: "pc-d", title: sotto }, i.estratto) : sotto ? el("span", { class: "pc-d" }, sotto) : null,
      el("span", { class: "pc-f" }, i.zona ? [svgI("pin", 14), el("span", {}, i.zona)] : null, el("span", { class: "sp" }), fascBadge(i), daFirmare(i) ? el("span", { class: "tag-firma" }, "Da firmare") : (i.firme || []).length ? el("span", { class: "tag-firmato", title: "Firmato da " + (i.firme || []).join(", ") }, "✔ firme " + i.firme.length) : null, i.origine === "Direttivo" ? el("span", { class: "tag-dir" }, "Direttivo") : null)].filter(Boolean);
  }
  const ic = (name, fill) => el("span", { class: "ms" + (fill ? " fill" : ""), "aria-hidden": "true" }, name);
  const PLUR = { comunicazione: "Comunicazioni", segnalazione: "Segnalazioni", proposte: "Proposte", rifiuti: "Rifiuti", adesione: "Adesioni", albo: "Albo", verbale_assemblea: "Assemblee", verbale_direttivo: "Verbali", verbale_tavolo: "Tavoli", scheda: "Schede", patto: "Patti" };
  const ICON = { comunicazione: "edit_note", segnalazione: "campaign", proposte: "edit_note", rifiuti: "delete", adesione: "person", albo: "groups", verbale_assemblea: "groups", verbale_direttivo: "description", verbale_tavolo: "groups", scheda: "assignment", patto: "assignment" };
  const colT = (k) => (typeof MAPPA !== "undefined" && MAPPA.colori[k]) || "#8b1e1e";
  const ddmm = (r) => { const m = String(r || "").match(/^(\d\d)\/(\d\d)/); return m ? m[1] + "/" + m[2] : ""; };

  function mChrome() {
    const m = isM(); document.body.classList.toggle("m", m); document.body.classList.toggle("ente", isEnte());
    const tg = document.querySelector(".side-brand .app-tag"); if (tg) tg.textContent = isEnte() ? "Accesso dell'ente" : "Gestionale del Direttivo";
    const be = $("#mnav-badge4"), ne = EVT ? EVT.nonLette() : 0; if (be) { be.textContent = ne; be.hidden = !ne; }
    document.body.classList.toggle("m-full", m && (S.view === "record"));
    if (!m) return;
    const nNew = S.items.filter(i => i.stato === "Nuovo").length;
    const nav = $("#mnav"); if (!nav) return;
    const vt = S.view === "settings" || S.view === "privacy" ? "menu" : S.lastTab || S.view, tab = MSEZ[vt] || vt;
    nav.querySelectorAll("[data-v]").forEach(b => b.classList.toggle("on", b.dataset.v === tab));
    const bd = $("#mnav-badge"); if (bd) { bd.textContent = nNew; bd.hidden = !nNew; }
    const bf = $("#mnav-badge2"), nf = S.items.filter(i => daFirmare(i) && !FORMS[i.type]?.uscita).length; if (bf) { bf.textContent = nf; bf.hidden = !nf; }
    const bc = $("#mnav-badge3"), nc = S.items.filter(i => daFirmare(i) && FORMS[i.type]?.uscita).length; if (bc) { bc.textContent = nc; bc.hidden = !nc; }
    { const o = S.settings.operatore, on = connected() && S.online, sub = $("#mtop-sub");
      if (sub) { sub.innerHTML = ""; sub.append(el("span", { class: "dot " + (on ? "on" : "off") }), el("span", {}, [o?.nome || "Non collegato", o?.ruolo || (connected() ? "" : "solo su questo dispositivo"), connected() && !S.online ? "offline" : ""].filter(Boolean).join(" · "))); }
      const st = $("#mset"); if (st) { st.classList.add("mav"); st.innerHTML = ""; st.append(el("span", { class: "mav-t", "aria-hidden": "true" }, o?.nome ? iniziali(o.nome) : "⚙")); }
      const sy = $("#msync"); if (sy) { sy.querySelector(".mnav-b")?.remove(); if (S.outbox.length) sy.append(el("span", { class: "mnav-b", title: "Modifiche da inviare" }, String(S.outbox.length))); } }
    const ms = $("#mstatus"); if (ms) { ms.innerHTML = ""; const on = connected() && S.online, o = S.settings.operatore;
      ms.append(...[el("span", { class: "mu-av" }, iniziali(o?.nome || "?")), el("span", { class: "mu-t" }, el("b", { class: "who" }, o?.nome || "Non collegato"),
        el("span", {}, el("span", { class: "dot " + (on ? "on" : "off") }), [o?.ruolo, connected() ? (S.online ? "chiave personale attiva" : "senza connessione") : "solo su questo dispositivo"].filter(Boolean).join(" · "))),
        S.outbox.length ? el("span", { class: "badge new", title: "Modifiche da inviare" }, String(S.outbox.length)) : null].filter(Boolean)); }
  }
  /* 2.9.10 – telefono: cinque schede (Pratiche, Direttivo, Nuova, Eventi, Menu); le altre voci stanno nella scheda «Menu», divise per gruppi */
  const MSEZ = { interni: "menu", mappa: "menu", avvisi: "menu", tessere: "menu", volontari: "menu", messaggi: "menu", appunti: "menu", tavoli: "menu", riunioni: "direttivo" };
  function mSchedaMenu(main) {
    const ente = isEnte(), comune = !!permessi()?.comune, pieno = !ente && !comune;
    const nNew = S.items.filter(i => i.stato === "Nuovo").length, nInt = S.items.filter(i => daFirmare(i) && !FORMS[i.type]?.uscita).length,
      nUsc = S.items.filter(i => daFirmare(i) && FORMS[i.type]?.uscita).length, nEv = EVT ? EVT.nonLette() : 0;
    const vai = (v, tab) => () => { if (tab) S.dirTab = tab; S.view = v; S.lastTab = v; renderHome(); };
    const voce = (id, icona, t, sub, fn, n) => el("button", { type: "button", class: "mvo", id: "mv-" + id, onclick: fn },
      el("span", { class: "mvo-ic" + (String(icona).startsWith("data:") ? " lg" : "") }, String(icona).startsWith("data:") ? el("img", { src: icona, alt: "" }) : svgI(icona, 21), n ? el("span", { class: "mvo-n" }, String(n)) : null), el("b", {}, t), sub ? el("small", {}, sub) : null);
    const gruppo = (t, voci) => { voci = voci.filter(Boolean); return voci.length ? el("section", { class: "mgrp" }, el("div", { class: "mlab" }, t), el("div", { class: "mgr" + (voci.length % 2 ? " dispari" : "") }, ...voci)) : null; };
    const o = S.settings.operatore;
    main.append(el("div", { class: "mtitle" }, el("h2", {}, "Menu"), el("span", {}, "Tutte le funzioni del Gestionale, divise per argomento")),
      el("button", { type: "button", class: "mvo-io", id: "mv-profilo", onclick: () => mPersonale() }, el("span", { class: "mp-av" }, o?.nome ? iniziali(o.nome) : "?"),
        el("span", { class: "mvo-io-t" }, el("b", {}, o?.nome || "Non collegato"), el("small", {}, (o?.ruolo || "") + (o?.ruolo ? " · " : "") + "tessera, impostazioni, sincronizzazione")), ic("chevron_right")),
      gruppo("Pratiche", [voce("cittadini", "inbox", "Pratiche dei cittadini", "Segnalazioni, proposte, rifiuti, adesioni", vai("cittadini"), nNew), voce("mappa", "map", "Mappa", "Pratiche con il punto", vai("mappa")),
        voce("nuova", "piu", "Nuova pratica", "Anche da modulo cartaceo", () => mNuova()), pieno ? voce("carta", "pen", "Moduli vuoti", "Da stampare e compilare a penna", () => fogliVuoti()) : null]),
      pieno ? gruppo("Consiglio Direttivo", [voce("uff", "send", "Comunicazioni ufficiali", "Lettere, firme e PEC", vai("direttivo", "uff"), nUsc), voce("mdir", "megafono", "Al Direttivo", "Messaggi dei Coordinatori", vai("direttivo", "mdir")),
        voce("riunioni", "firma", "Riunioni", "Convocazioni e presenze", vai("direttivo", "riunioni")), voce("componenti", MARCHIO.logoDirettivo || "persone", "Componenti e zone", "Referenti di zona e incarichi", vai("direttivo", "componenti")),
        voce("tavoli", MARCHIO.logoTavoli || "persone", "Tavoli tematici", "Progetti, riunioni, resoconti", vai("tavoli")), voce("appunti", "nota", "Appunti", "Personali e del Direttivo", () => { S.appId = null; vai("appunti")(); }), voce("interni", "file", "Documenti interni", "Regolamenti, verbali, schede, patti", vai("interni"), nInt)]) : null,
      gruppo("Cittadini e territorio", [pieno ? voce("messaggi", "mail", "Messaggi dai cittadini", "Scritti a te dall'App Cittadino", vai("messaggi"), MSG ? MSG.nuovi() : 0) : null, pieno ? voce("avvisi", "megafono", "Avvisi ai cittadini", "Pagina «Avvisi» dell'App Cittadino", vai("avvisi")) : null, voce("volontari", "cuore", "Attività dei volontari", "Riepilogo, referenti e risposte", vai("volontari")), voce("eventi", "allerta", "Eventi e criticità", "Allerta, presidio, esercitazioni", vai("eventi"), nEv),
        pieno ? voce("tessere", "tessera", "Aderenti, Albo e Direttivo", "Elenchi e tessere", vai("tessere")) : null]),
      gruppo("Il mio profilo", [pieno ? voce("mia", "tessera", "La mia tessera", "QR per farti riconoscere", () => TES && TES.mia()) : null, voce("set", "impostazioni", "Impostazioni", "Archivio, chiave, conservazione", () => renderSettings()),
        voce("sync", "sync", "Sincronizza ora", S.lastSync ? "Ultimo aggiornamento " + new Date(S.lastSync).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) : "Invia e ricevi le modifiche", () => $("#msync")?.click())]));
  }
  function fogliVuoti() { const f = el("div", { class: "sheet-bg", onclick: e => { if (e.target === f) f.remove(); } }, el("div", { class: "sheet msheet" }, el("div", { class: "msheet-h" }, el("b", {}, "Moduli vuoti da stampare"), el("button", { type: "button", class: "mic-btn", "aria-label": "Chiudi", onclick: () => f.remove() }, ic("close"))), moduliVuoti())); document.body.append(f); }
  function mNav(v) {
    if (v === "nuova") return mNuova();
    if (v === "settings") return renderSettings();
    if (v === "notifiche") return openNotifiche();
    S.view = v; S.lastTab = v; renderHome();
  }

  function mCard(i, opts = {}) {
    const F = FORMS[i.type] || {};
    if (!opts.vecchia) return el("button", { class: "mcard", type: "button", onclick: () => openRecord(i.id) }, ...schedaPratica(i));
    return el("button", { class: "mcard", type: "button", onclick: () => openRecord(i.id) },
      opts.icon ? el("span", { class: "mcard-ic" }, ic(ICON[i.type] || "description")) : null,
      el("span", { class: "mcard-b" },
        opts.icon ? null : el("span", { class: "mcard-k" }, el("span", { class: "dotc", style: `--c:${colT(i.type)}` }), el("b", {}, F.short || i.type),
          i.origine === "Direttivo" ? el("span", { class: "tag-dir" }, "Direttivo") : null, el("span", { class: "mono" }, i.id.startsWith("LOC-") ? "bozza" : i.id)),
        el("span", { class: "mcard-t" }, i.oggetto || (["adesione", "albo"].includes(i.type) ? (i.type === "albo" ? "Iscrizione all'Albo dei Volontari" : "Dichiarazione di adesione al Comitato") : "(senza oggetto)")),
        el("span", { class: "mcard-s" }, stBadge(i.stato), fascBadge(i), daFirmare(i) ? el("span", { class: "tag-firma" }, "Da firmare") : (i.firme || []).length ? el("span", { class: "tag-firmato" }, "✔ firme " + i.firme.length) : null, el("span", {}, [opts.icon ? F.short : i.zona, ddmm(i.ricevuto)].filter(Boolean).join(" · ")))));
  }
  function mChips(keys, cur0, onPick, allLabel) {
    return el("div", { class: "mchips" }, [["", allLabel || "Tutte"], ...keys.map(k => [k, PLUR[k] || FORMS[k].short])].map(([k, l]) =>
      el("button", { type: "button", class: "mchip" + ((cur0 || "") === k ? " on" : ""), onclick: () => onPick(k) }, l)));
  }
  function mSearch(f, draw) {
    return el("label", { class: "msearch" }, ic("search"), el("input", { type: "search", placeholder: "Cerca numero, nome, via…", value: f.q, "aria-label": "Cerca", oninput: e => { f.q = e.target.value; draw(); } }));
  }
  function mFilter(its, f) {
    const qq = (f.q || "").toLowerCase();
    const sk = (i) => i.sortKey || (/^(\d\d)\/(\d\d)\/(\d{4})\s*(\d\d:\d\d)?/.test(i.ricevuto || "") ? String(i.ricevuto).replace(/^(\d\d)\/(\d\d)\/(\d{4})\s*(\d\d:\d\d)?.*$/, "$3$2$1$4") : "") + i.id;
    return its.filter(i => (!f.type || i.type === f.type) && (!f.stato || i.stato === f.stato) &&
      (!qq || [i.id, i.nome, i.zona, i.oggetto, i.assegnato, i.inserito].join(" ").toLowerCase().includes(qq))).sort((a, b) => sk(b).localeCompare(sk(a)));
  }

  function mPratiche(main) {
    const f = S.filters, its = praticheCittadini(f);
    const nuovi = its.filter(i => i.stato === "Nuovo");
    if (false) main.append(el("div", { class: "mbanner" }, ic("notifications"),
      el("span", { class: "mbanner-t" }, el("b", {}, nuovi.length === 1 ? "1 nuova comunicazione" : nuovi.length + " nuove comunicazioni"), el("span", {}, "Ultima: " + (FORMS[nuovi[0].type]?.short || "") + (nuovi[0].zona ? " da " + nuovi[0].zona : ""))),
      el("button", { type: "button", onclick: () => { f.stato = "Nuovo"; renderHome(); } }, "Vedi")));
    const K = [["Nuovo", "Da leggere", "k-new"], ["In lavorazione", "In lavorazione", "k-work"], ["Inoltrato al Comune / ente", "Inoltrate", "k-fw"]].concat(f.stato === "Chiuso" ? [["Chiuso", "Chiuse", "k-done"]] : []);
    main.querySelector(".mbanner")?.before(el("div", { class: "mtitle" }, el("h2", {}, "Pratiche dei cittadini")));
    if (!main.querySelector(".mtitle")) main.append(el("div", { class: "mtitle" }, el("h2", {}, "Pratiche dei cittadini")));
    main.append(el("div", { class: "mkpi" }, K.map(([st, l, c]) => el("button", { type: "button", class: c + (f.stato === st ? " sel" : ""), onclick: () => { f.stato = f.stato === st ? "" : st; renderHome(); } },
      el("span", { class: "n" }, String(its.filter(i => i.stato === st).length)), el("span", { class: "l" }, l)))));
    const list = el("div", { class: "mlist" });
    const draw = () => { list.innerHTML = ""; const all = mFilter(its, f);
      if (f.stato) list.append(el("button", { type: "button", class: "mchip on solo", onclick: () => { f.stato = ""; renderHome(); } }, "Stato: " + f.stato, ic("close")));
      if (!all.length) list.append(el("p", { class: "empty" }, connected() && !S.lastSync ? "Tocca ⟳ per scaricare le pratiche." : "Nessuna comunicazione."));
      all.slice(0, 300).forEach(i => list.append(mCard(i))); };
    // Figma D-APP 01: niente ricerca e filtri sempre aperti; la ricerca si apre dall'icona in alto, il tipo resta filtrabile da lì
    const cerca = mSearch(f, draw); cerca.classList.add("mfold"); if (!f.q) cerca.hidden = true;
    // 2.9.4: filtro per tipo di comunicazione sempre visibile, con il numero di pratiche per tipo
    const nT = (k) => its.filter(i => !k || i.type === k).length;
    const tipi = el("div", { class: "mchips mtipi", role: "group", "aria-label": "Tipo di comunicazione" }, [["", "Tutte"], ...ORDER.cittadini.map(k => [k, PLUR[k] || FORMS[k].short])].map(([k, l]) =>
      el("button", { type: "button", class: "mchip" + ((f.type || "") === k ? " on" : ""), "data-tipo": k || "tutte", "aria-pressed": String((f.type || "") === k), onclick: () => { f.type = (f.type || "") === k ? "" : k; renderHome(); } },
        l, el("span", { class: "mchip-n" }, String(nT(k))))));
    const tg = $("#mfind"); if (tg) { tg.hidden = false; tg.onclick = () => { cerca.hidden = !cerca.hidden; if (!cerca.hidden) cerca.querySelector("input").focus(); }; }
    main.append(tipi, cerca, list,
      connected() ? el("button", { type: "button", class: "btn mxl", onclick: () => excelDialog(f.type ? [f.type] : ORDER.cittadini) }, ic("description"), "Scarica in Excel") : "");
    draw();
    requestAnimationFrame(() => { const on = tipi.querySelector(".mchip.on"); if (on && on.dataset.tipo !== "tutte") tipi.scrollLeft = Math.max(0, on.offsetLeft - 16); });
  }

  async function mInterni(main) {
    const f = S.filters;
    main.append(el("div", { class: "mtitle" }, el("h2", {}, "Documenti interni"), el("span", {}, "Verbali dell'Assemblea e del Direttivo, resoconti e schede progetto")));
    regolamenti(main);
    main.append(el("div", { class: "mlab" }, "Crea nuovo"), el("div", { class: "mrows" }, ORDER.interno.map(k => puoInterno(k)
      ? el("button", { type: "button", class: "mrow", onclick: () => openNew(k) }, el("span", { class: "mrow-ic" }, ic("add")), el("span", { class: "mrow-t" }, FORMS[k].name), ic("chevron_right"))
      : el("div", { class: "mrow off" }, el("span", { class: "mrow-ic" }, ic("lock")), el("span", { class: "mrow-t" }, FORMS[k].name, el("small", {}, "Solo Coordinatori o autorizzati")))),
      ORDER.interno.some(puoInterno) ? el("button", { type: "button", class: "mrow", id: "mbtn-importa", onclick: importaDialog }, el("span", { class: "mrow-ic" }, ic("picture_as_pdf")), el("span", { class: "mrow-t" }, "Importa un documento", el("small", {}, "Verbale, scheda o patto da PDF o Word")), ic("chevron_right")) : null));
    const its = S.items.filter(i => FORMS[i.type] && FORMS[i.type].group === "interno" && !FORMS[i.type].uscita);
    const loc = (await localDrafts()).filter(r => FORMS[r.type].group === "interno" && !FORMS[r.type].uscita).map(r => ({ id: r.id, type: r.type, ricevuto: (r.creato || "").slice(0, 10).split("-").reverse().join("/"), stato: "Da sincronizzare", oggetto: summaryOf(r), sortKey: "9" + r.creato }));
    const df = its.filter(daFirmare);
    if (df.length) main.querySelector(".mtitle").after(el("div", { class: "mbanner" }, ic("draw"),
      el("span", { class: "mbanner-t" }, el("b", {}, df.length === 1 ? "1 documento da firmare" : df.length + " documenti da firmare"), el("span", {}, df[0].oggetto || df[0].id)),
      el("button", { type: "button", onclick: () => openRecord(df[0].id) }, "Apri")));
    const list = el("div", { class: "mlist" });
    const draw = () => { list.innerHTML = ""; const all = mFilter([...loc, ...its], f);
      if (!all.length) list.append(el("p", { class: "empty" }, "Nessun documento."));
      all.forEach(i => list.append(mCard(i, { icon: true }))); };
    main.append(mChips(ORDER.interno, f.type, k => { f.type = k; renderHome(); }, "Tutti"), list,
      connected() ? el("button", { type: "button", class: "btn mxl", onclick: () => excelDialog(f.type ? [f.type] : ORDER.interno) }, ic("description"), "Scarica in Excel") : "");
    draw();
  }

  function mNuova() {
    const close = () => sh.remove();
    const row = (icon, t, s, fn, off) => el("button", { type: "button", class: "mrow" + (off ? " off" : ""), disabled: !!off, onclick: () => { close(); fn(); } },
      el("span", { class: "mrow-ic" }, ic(off ? "lock" : icon)), el("span", { class: "mrow-t" }, t, s ? el("small", {}, s) : null), off ? null : ic("chevron_right"));
    const sh = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sh) close(); } }, el("div", { class: "sheet msheet", role: "dialog", "aria-label": "Nuova" },
      el("div", { class: "msheet-h" }, el("b", {}, "Nuova"), el("button", { type: "button", class: "mic-btn", "aria-label": "Chiudi", onclick: close }, ic("close"))),
      el("div", { class: "mlab" }, "Come Direttivo"),
      el("div", { class: "mrows" }, row("edit_note", "Comunicazione ufficiale", puoInterno("comunicazione") ? "Lettera a Comune o enti, numerata e firmata" : "Solo Coordinatori o autorizzati", () => openNew("comunicazione", undefined, false, { luogo: MARCHIO.citta || "", modo: "E-mail dal Gestionale", dest_lettera: "Spett.le\n" }), !puoInterno("comunicazione")),
        ...TIPI_DIRETTIVO.map(k => row(ICON[k], FORMS[k].name, "Con il tuo nome, senza ricevuta al cittadino", () => openNew(k, "Direttivo")))),
      el("div", { class: "mlab" }, "Da modulo cartaceo"),
      el("div", { class: "mrows" }, ORDER.cittadini.map(k => row("description", FORMS[k].name, "Scansiona il foglio e controlla le voci", () => openNew(k, "Cartaceo / punto di ascolto"))),
        row("description", "Partecipante esterno ai Tavoli", "Scansiona il foglio e controlla le voci", () => TES && TES.nuovoEsterno({ carta: true }))),
      el("div", { class: "mlab" }, "Documento interno"),
      el("div", { class: "mrows" }, ORDER.interno.map(k => row("add", FORMS[k].name, puoInterno(k) ? "" : "Solo Coordinatori o autorizzati", () => openNew(k), !puoInterno(k))),
        row("picture_as_pdf", "Importa un documento", ORDER.interno.some(puoInterno) ? "Verbale, scheda o patto da PDF o Word" : "Solo Coordinatori o autorizzati", importaDialog, !ORDER.interno.some(puoInterno)))));
    document.body.append(sh);
  }

  /* scheda pratica sul telefono: barra in alto, stato a riquadri, sezioni a scomparsa, azioni fisse in basso */
  function mRecord(o) {
    const { main, rec, F, meta, citizen, panel, statoSel, formBox, att, subhead } = o;
    main.querySelectorAll(".bottom-actions, .form-head, .recbar").forEach(x => x.remove());
    const back = el("div", { class: "mbar" },
      el("button", { type: "button", class: "mback", onclick: () => { if (cur.dirty && !confirmLeave()) return; if (F.key === "comunicazione") { S.view = "direttivo"; S.lastTab = "direttivo"; } renderHome(); } }, ic("chevron_left"), citizen ? "Pratiche" : F.key === "comunicazione" ? "Direttivo" : "Interni"),
      el("button", { type: "button", class: "mic-btn", "aria-label": "Altre azioni", onclick: () => mMenu(o) }, ic("more_vert")));
    const head = el("div", { class: "mhead" },
      el("div", { class: "mcard-k" }, el("span", { class: "dotc", style: `--c:${colT(rec.type)}` }), el("b", {}, F.name), el("span", { class: "mono" }, rec.id.startsWith("LOC-") ? "bozza" : rec.id)),
      el("h2", {}, summaryOf(rec) || F.name),
      el("div", { class: "msub" }, [meta.ricevuto ? "Ricevuta il " + String(meta.ricevuto).slice(0, 10) : "", meta.origine ? meta.origine.toLowerCase() : "", (rec.values || {}).zona || ""].filter(Boolean).join(" · ")));
    main.prepend(back, head);
    // stato a riquadri (la tendina resta nascosta e viene usata per il salvataggio)
    const ro = !citizen && !puoInterno(rec.type);
    const principali = citizen ? ["Nuovo", "In lavorazione", "Inoltrato al Comune / ente", "Chiuso"] : F.key === "comunicazione" ? ["Bozza", "Inviata", "Consegnata", "Riscontrata"] : statiOf(F);
    const altri = statiOf(F).filter(s => !principali.includes(s));
    const tiles = el("div", { class: "mtiles" }); const extra = el("div", { class: "mtiles", hidden: !altri.includes(statoSel.value) });
    const tile = (s) => el("button", { type: "button", class: "mtile" + (statoSel.value === s ? " on" : ""), disabled: ro, onclick: () => { statoSel.value = s; cur.dirty = true; main.querySelectorAll(".mtile").forEach(t => t.classList.toggle("on", t.dataset.s === s)); }, "data-s": s },
      el("span", { class: "mradio" }), s === "Inoltrato al Comune / ente" ? "Inoltrato al Comune" : s);
    principali.forEach(s => tiles.append(tile(s))); altri.forEach(s => extra.append(tile(s)));
    statoSel.closest(".field").classList.add("m-hide");
    const h3 = panel.querySelector("h3"); if (h3) h3.textContent = citizen ? "Stato della pratica" : "Stato del documento";
    (h3 || panel.firstChild).after(tiles, ...(altri.length ? [el("button", { type: "button", class: "mlink", onclick: e => { extra.hidden = !extra.hidden; } }, "Altri stati: " + altri.join(", ")), extra] : []));
    const nota = panel.querySelector("#r_nota"); if (nota) { nota.placeholder = "Es. «Chiamato l'ufficio tecnico»"; const l = panel.querySelector('label[for="r_nota"]'); if (l) l.textContent = "Aggiungi una nota"; }
    // dati riservati e cronologia in sezioni separate
    const ris = cur.rstore.root;
    const hist = panel.querySelector(".history");
    const acc = (icon, title, body, count, open) => el("details", { class: "macc", open: !!open }, el("summary", {}, ic(icon), el("span", {}, title), count != null ? el("span", { class: "mcount" }, String(count)) : null, ic("expand_more")), body);
    const blocks = [];
    if (ris && citizen) { ris.remove(); blocks.push(acc("lock", "Dati riservati del Comitato", ris)); }
    if (hist) { hist.remove(); hist.querySelector(".lab")?.remove(); blocks.push(acc("history", "Cronologia", hist, (rec.note || []).length)); }
    const fs = main.querySelector(".firme-sec"), fz = main.querySelector(".fasc"), cs = main.querySelector(".com-sec");
    if (citizen && !cur.isNew) {
      if (subhead) subhead.remove();
      const box = el("div", {}, subhead ? subhead.querySelector("button") : null, formBox);
      att.remove();
      blocks.push(acc("person", meta.origine === "Direttivo" ? "Dati della comunicazione" : "Dati del cittadino", box, null, cur.editCitizen));
      blocks.push(acc("photo_library", "Foto e allegati", att, (cur.store.atts || []).length));
      panel.after(...blocks);
    } else {
      panel.after(...blocks);
    }
    if (fz) panel.after(fz);
    if (cs) panel.after(cs);
    if (fs) panel.after(fs);
    // azioni fisse
    main.append(el("div", { class: "mactions" },
      el("button", { type: "button", class: "btn mbtn", onclick: () => makePdf(false) }, ic("picture_as_pdf"), "PDF"),
      ro ? el("span", { class: "mro" }, ic("lock"), "Sola lettura") : el("button", { type: "button", class: "btn primary mbtn wide", onclick: save }, cur.isNew ? "Salva nell'archivio" : "Salva le modifiche")));
  }
  function mMenu(o) {
    const { rec, meta, citizen } = o;
    const close = () => sh.remove();
    const row = (icon, t, fn) => el("button", { type: "button", class: "mrow", onclick: () => { close(); fn(); } }, el("span", { class: "mrow-ic" }, ic(icon)), el("span", { class: "mrow-t" }, t));
    const sh = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sh) close(); } }, el("div", { class: "sheet msheet" },
      el("div", { class: "mrows" }, [
        row("picture_as_pdf", o.F.key === "comunicazione" ? "Anteprima della lettera (PDF)" : "Genera PDF", () => makePdf(false)),
        o.F.key === "comunicazione" ? row("description", "Lettera in Word", () => scaricaWord()) : null,
        o.F.key === "patto" ? row("description", "Patto in Word", () => scaricaPatto()) : null,
        connected() && !cur.isNew && o.F.key !== "comunicazione" ? row("cloud_upload", "Genera PDF e archivia su Drive", () => makePdf(true)) : null,
        citizen && !cur.isNew && connected() && puoInterno("comunicazione") ? row("edit_note", "Inoltra a Comune / ente", () => inoltra(rec)) : null,
        meta.pdf ? row("description", "Apri il PDF archiviato", () => window.open(meta.pdf, "_blank", "noopener")) : null,
        citizen && !cur.isNew && !(meta.origine === "Direttivo" && rec.inserito_da && rec.inserito_da !== S.settings.operatore?.nome) ? row("edit", cur.editCitizen ? "Blocca i dati del cittadino" : "Correggi i dati del cittadino", () => { cur.editCitizen = !cur.editCitizen; rec.values = cur.store.values; rec.riservato = cur.rstore.values; renderRecord(); }) : null,
        (rec.id.startsWith("LOC-") && !cur.draftKey) || (!cur.isNew && isCoord() && connected()) ? row("delete", rec.id.startsWith("LOC-") ? "Elimina bozza" : "Elimina pratica", () => eliminaDialog(rec)) : null].filter(Boolean)),
      el("button", { type: "button", class: "link", onclick: close }, "Chiudi")));
    document.body.append(sh);
  }

  /* nuovi moduli sul telefono: un passo per sezione */
  function mWizard(o) {
    const { main, rec, F, panel, formBox, att } = o;
    main.querySelectorAll(".bottom-actions, .form-head, .recbar").forEach(x => x.remove());
    const secs = [...formBox.querySelectorAll(":scope > section.sec")].filter(x => x !== att && !x.contains(att));
    const last = el("section", { class: "sec" }, el("h3", {}, F.group === "interno" ? "Allegati e stato" : "Foto e allegati"));
    att.remove(); last.append(att); if (panel.isConnected) { panel.remove(); } last.append(panel); formBox.append(last);
    const steps = [...secs.filter(x => !x.classList.contains("scr-sec")), last];
    const intro = formBox.querySelector(":scope > .box"); const reqNote = formBox.querySelector(":scope > .req-note");
    let k = 0;
    const bar = el("div", { class: "mprog" }), lab = el("div", { class: "mstep" });
    const sub = cur.direttivo ? "Come Direttivo · " + (S.settings.operatore?.nome || "") : cur.origine && F.group === "cittadini" ? "Da modulo cartaceo" : "Documento interno";
    main.prepend(el("div", { class: "mwiz" },
      el("div", { class: "mwiz-h" }, el("button", { type: "button", class: "mic-btn", "aria-label": "Chiudi", onclick: () => { if (cur.dirty && !confirmLeave()) return; renderHome(); } }, ic("close")),
        el("span", { class: "mwiz-t" }, el("b", {}, F.name), el("span", {}, sub))), bar, lab));
    const prev = el("button", { type: "button", class: "btn mbtn" }, "Indietro");
    const next = el("button", { type: "button", class: "btn primary mbtn wide" });
    main.append(el("div", { class: "mactions" }, prev, next));
    const fieldsOf = (i) => i < F.sections.length ? F.sections[i].fields.map(f => f.id) : [];
    const missIn = (i) => { let m = UI.missing(F, cur.store.values, cur.store.sigs); if (cur.direttivo) m = m.filter(x => !NON_RICHIESTI_DIRETTIVO.includes(x.f.id)); return m.filter(x => fieldsOf(i).includes(x.f.id)); };
    const show = (i) => {
      k = i; steps.forEach((s, j) => s.hidden = j !== k);
      if (intro) intro.hidden = k !== 0 || !!cur.origine || !!cur.direttivo; if (reqNote) reqNote.hidden = k === steps.length - 1;
      bar.innerHTML = ""; steps.forEach((_, j) => bar.append(el("span", { class: j <= k ? "on" : "" })));
      lab.innerHTML = ""; lab.append(el("b", {}, `Passo ${k + 1} di ${steps.length}`), " · " + (steps[k].querySelector("h3")?.textContent || ""));
      prev.disabled = k === 0; next.innerHTML = "";
      if (k === steps.length - 1) next.append("Salva nell'archivio"); else next.append("Avanti", ic("arrow_forward"));
      window.scrollTo(0, 0);
    };
    prev.onclick = () => { if (k > 0) show(k - 1); };
    next.onclick = () => {
      if (k < steps.length - 1) { const m = missIn(k); if (m.length && F.group === "cittadini") { UI.markMissing(steps[k], m); toast(`Completa le voci obbligatorie (${m.length}).`, "warn"); return; } show(k + 1); return; }
      for (let i = 0; i < F.sections.length; i++) { const m = missIn(i); if (m.length && F.group === "cittadini") { show(i); UI.markMissing(steps[i], m); toast("Completa le voci obbligatorie di questo passo.", "warn"); return; } }
      save();
    };
    show(0);
  }

  /* 2.18 Esc chiude la finestra aperta, come il tocco fuori dal riquadro (se la finestra lo permette) */
  window.addEventListener("keydown", (e) => { if (e.key !== "Escape") return; const n = document.querySelectorAll(".sheet-bg,.mp-bg"), u = n[n.length - 1]; if (u) setTimeout(() => { if (u.isConnected && document.querySelectorAll(".sheet-bg,.mp-bg").length === n.length) u.click(); }, 0); }, true);

  /* ============================================================ app sul telefono (PWA) */
  let installEvt = null;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; const b = $("#btn-install"); if (b) b.hidden = false; });
  window.addEventListener("appinstalled", () => { const b = $("#btn-install"); if (b) b.hidden = true; toast("App installata.", "ok"); });
  function setupInstall() {
    const b = $("#btn-install"); if (!b) return;
    const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (standalone || location.protocol !== "https:") { b.hidden = true; return; }
    if (ios) b.hidden = false;
    b.onclick = async () => {
      if (installEvt) { installEvt.prompt(); try { await installEvt.userChoice; } catch (e) { } installEvt = null; b.hidden = true; return; }
      toast(ios ? "Su iPhone: tocca il pulsante Condividi di Safari (quadrato con la freccia) e scegli «Aggiungi alla schermata Home»." : "Apri il menu del browser (⋮) e scegli «Installa app» o «Aggiungi a schermata Home».", "warn");
    };
  }

  /* ============================================================ avvio */
  function startPoll() { clearInterval(pollTimer); if (connected()) pollTimer = setInterval(() => { if (navigator.onLine && document.visibilityState !== "hidden") sync({ quiet: true, keepView: S.view === "record" }); }, POLL_MS); }
  const syncSoon = () => { if (!connected() || !navigator.onLine) return; const age = Date.now() - Date.parse(S.lastSync || 0); if (S.outbox.length || !(age < 20000)) sync({ quiet: true, keepView: S.view === "record" || S.view === "settings" }); };
  window.addEventListener("online", () => { S.online = true; status(); syncSoon(); });
  window.addEventListener("offline", () => { S.online = false; status(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncSoon(); });

  document.addEventListener("DOMContentLoaded", async () => {
    try { marchioUsa(await DB.get("marchio")); } catch (e) { marchioUsa(null); }   // 2.11 dati del Comitato salvati sul dispositivo
    const sb = $("#side-brand"); if (sb) { sb.addEventListener("click", () => { S.view = "cittadini"; renderHome(); }); sb.addEventListener("keydown", e => { if (e.key === "Enter") { S.view = "cittadini"; renderHome(); } }); }
    const gs = $("#gsearch"); if (gs) gs.addEventListener("input", () => { if (!["cittadini", "direttivo", "interni"].includes(S.view)) { S.view = S.lastTab && S.lastTab !== "mappa" && S.lastTab !== "cartaceo" ? S.lastTab : "cittadini"; renderHome(); }
      (S.lists || []).forEach(x => { x.f.q = gs.value; x.draw(); }); });
    const br = $("#brand"); br.addEventListener("click", () => renderHome()); br.addEventListener("keydown", e => { if (e.key === "Enter") renderHome(); });
    $("#btn-sync").addEventListener("click", () => PRONTE.clear() || connected() ? sync({ keepView: S.view === "record", full: true }) : renderSettings());
    $("#btn-settings").addEventListener("click", () => renderSettings());
    $("#btn-bell")?.addEventListener("click", () => openNotifiche());
    $("#mbell")?.addEventListener("click", () => openNotifiche());
    $("#mset")?.addEventListener("click", () => { if (S.view === "record" && cur && cur.dirty && !confirmLeave()) return; mPersonale(); });
    if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener?.("message", e => { if (e.data && e.data.apri && S.items.some(i => i.id === e.data.apri)) openRecord(e.data.apri); });
    setupInstall();
    const hdrH = () => { const h = document.querySelector("header.top"); document.documentElement.style.setProperty("--hdrh", (h && getComputedStyle(h).position === "sticky" ? h.offsetHeight : 0) + "px"); };
    hdrH(); window.addEventListener("resize", hdrH);
    $("#msync")?.addEventListener("click", () => PRONTE.clear() || connected() ? sync({ keepView: S.view === "record", full: true }) : renderSettings());
    document.querySelectorAll("#mnav [data-v]").forEach(b => b.addEventListener("click", () => { if (S.view === "record" && cur && cur.dirty && !confirmLeave()) return; mNav(b.dataset.v); }));
    let wasM = isM();
    window.addEventListener("resize", () => { const m = isM(); if (m === wasM) return; wasM = m;
      if (S.view === "record") { if (!cur || !cur.dirty) renderRecord(); else mChrome(); } else if (S.view === "settings") renderSettings(); else if (S.view === "privacy") PRIV.ridisegna(); else renderHome(); });
    window.addEventListener("online", () => { S.online = true; sync({ quiet: true, keepView: S.view === "record" }); });
    window.addEventListener("offline", () => { S.online = false; status(); });
    try { await loadState(); } catch (e) { toast("Archivio locale del browser non disponibile: " + e.message, "warn"); }
    status();
    /* 2.5.1: chi non è collegato e non ha scelto di lavorare solo sul dispositivo vede la pagina di accesso */
    if (S.settings.locale === undefined) S.settings.locale = !!(S.settings.started && !S.settings.api);
    renderHome();
    if (connected()) { sync({ quiet: true }); startPoll(); EVT.avvia(); }
    else if (!S.settings.locale) renderAccesso();
  });
  EVT = creaEventi({ el, toast, api, isM, svgI, S, connected, GEO: UI.GEO, renderHome: () => renderHome(), dopo: () => { sideNav(); mChrome(); }, vai: () => { if (S.view === "record" && cur && cur.dirty && !confirmLeave()) return; S.view = "eventi"; S.lastTab = "eventi"; renderHome(); } });
  CONS = creaConsiglio({ el, toast, api, apiC, tes: () => TES, isCoord, isM, svgI, S, connected, openRecord: (id) => openRecord(id), ic, renderHome: () => renderHome(), riunioni: (c) => TAV.renderRiunioni(c), ufficiali: (c) => renderDirettivo(c) });
  MSG = creaMessaggi({ el, toast, api, svgI, S, connected, conta: () => { sideNav(); if (isM()) mChrome(); }, segnala: () => openNew("segnalazione", "Direttivo") });
  TAV = creaTavoli({ apriAppunto: (id) => { S.appId = id; S.view = "appunti"; S.lastTab = "appunti"; renderHome(); window.scrollTo(0, 0); }, relazioneModelli: async () => { await modelliDocumenti(); return { modello: CARTAINT.relazione(), font: LETTERA_DOCX, img: LETTERA_IMG, marchio: MARCHIO }; }, el, toast, api, apiC, isCoord, isM, svgI, S, connected, openRecord: (id) => openRecord(id), openNew: (...a) => openNew(...a), attSeduta, ic, registraEsterno: (o) => TES && TES.nuovoEsterno(o) });
  TES = creaTessere({ el, toast, api, apiC, vaiComponenti: () => { S.dirTab = "componenti"; S.view = "direttivo"; S.lastTab = "direttivo"; renderHome(); }, isCoord, isM, svgI, S, connected, openRecord: (id) => openRecord(id), openNew: (...a) => openNew(...a), stampaVuoto: (t) => stampaVuoto(t), ic, CREST: LOGO_CREST });
  REGOL.init({ gest: true, scrive: () => DOCW.puoPdf(), api: (a, x, ms) => api(a, x, ms || 60000), toast: (t) => toast(t, "ok"), editor: (x, b, salva, dopo) => DOCW.esterno(x, b, salva, dopo),
    verbali: (o) => S.items.filter(i => i.type === (o === "assemblea" ? "verbale_assemblea" : "verbale_direttivo")).map(i => [i.id, i.oggetto || ""]) });
  DOCW = creaDocumenti({ el, toast, api, apiC, isM, svgI, S, connected, modelli: modelliDocumenti });
  APPUNTI.init({ call: api, toast, puoInoltrare: () => ["coordinatore", "segretario"].includes(livello()) || isCoord(), inoltrato: () => svuotaMC(), fissa: (id) => { S.appId = id; },
    vai: (id) => { S.appId = id; S.view = "appunti"; S.lastTab = "appunti"; renderHome(); window.scrollTo(0, 0); } });
  PRIV = creaPrivacy({ el, toast, api, isCoord, isM, svgI, iniziali, renderHome, renderSettings, sync, S, mChrome, sideNav, saveFile });
  window.__gest = { get S() { return S; }, DB, sync, PRIV, openRecord: (id) => openRecord(id) };
})();
