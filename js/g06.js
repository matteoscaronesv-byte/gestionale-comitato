/*! ver-app:202612311200 */
/* Gestionale 2.3 – Gestione dei dati personali (solo Coordinatori) e istruzioni da accettare.
   Schermate Figma D-PC 03/04 e D-APP 02/03. Ogni permesso è comunque controllato dall'archivio. */
function creaPrivacy(G) {
  const { el, toast, api, isCoord, isM, svgI, iniziali, renderHome, renderSettings, sync, S } = G;
  const TIT = { accordo: "Accordo di contitolarità", istruzioni: "Istruzioni agli autorizzati", informativa_ordinaria: "Informativa – moduli ordinari", informativa_criticita: "Informativa – criticità sul territorio" };
  const TABS = [["accordo", "Accordo di contitolarità"], ["istruzioni", "Istruzioni agli autorizzati"], ["informativa", "Informativa"], ["registro", "Registro dei trattamenti"], ["richieste", "Richieste dei cittadini"], ["violazioni", "Violazioni"], ["conservazione", "Conservazione"], ["accessi", "Registro accessi"]];
  const TIPI_C = { segnalazione: "Segnalazioni", proposte: "Proposte", rifiuti: "Rifiuti e igiene", adesione: "Adesioni", albo: "Albo dei Volontari" };
  const chip = (t, tono) => el("span", { class: "chipx " + (tono || "") }, t);
  const breve = (h) => h ? h.slice(0, 4) + "…" + h.slice(-4) : "";
  let P = null, tab = "accordo", infTipo = "informativa_ordinaria";

  /* ------------------------------------------------------------ istruzioni da accettare (D-PC 03 / D-APP 03) */
  let gateAperto = false;
  function istruzioni(ist, dopo) {
    if (gateAperto || !ist) return; gateAperto = true;
    const nome = el("input", { type: "text", id: "ist_nome", autocomplete: "name", placeholder: "Nome e cognome" });
    const spunta = el("input", { type: "checkbox", id: "ist_ok" });
    const vai = el("button", { type: "button", class: "btn primary big", id: "ist_vai" }, "Accetto e continuo", svgI("check", 18));
    const bg = el("div", { class: "gate-bg", role: "dialog", "aria-modal": "true", "aria-labelledby": "ist_t" },
      el("div", { class: "gate" },
        el("div", { class: "kick" }, "Dati personali · versione " + ist.versione),
        el("h2", { id: "ist_t" }, "Prima di iniziare"),
        el("p", { class: "lead" }, ist.coordinatore ? "Le istruzioni per chi tratta i dati dei cittadini sono state aggiornate. Rileggile e confermale." : "I Coordinatori hanno messo in vigore la versione " + ist.versione + " delle istruzioni per chi tratta i dati dei cittadini. Finché non le accetti, il Gestionale resta bloccato."),
        el("div", { class: "gate-doc" }, el("pre", {}, ist.testo || ""), el("p", { class: "hint" }, "Firmate da " + (ist.firmatari || []).join(" e ") + (ist.vigore ? " · in vigore dal " + String(ist.vigore).slice(0, 10) : ""))),
        el("label", { class: "accetta" }, spunta, el("span", {}, "Ho letto e accetto le istruzioni")),
        el("div", { class: "field" }, el("label", { class: "lab", for: "ist_nome" }, "Scrivi nome e cognome per confermare"), nome),
        vai,
        el("p", { class: "hint" }, "L'accettazione resta registrata nell'archivio del Comitato con la data e la versione.")));
    vai.onclick = async () => {
      if (!spunta.checked) { toast("Spunta «Ho letto e accetto le istruzioni».", "warn"); return; }
      if (nome.value.trim().length < 3) { toast("Scrivi il tuo nome e cognome.", "warn"); nome.focus(); return; }
      vai.disabled = true;
      try { await api("privacy_accetta", { versione: ist.versione, accetto: true, nome: nome.value.trim() }); bg.remove(); gateAperto = false; toast("Istruzioni accettate. Buon lavoro!", "ok"); if (dopo) dopo(); else sync({ full: true }); }
      catch (e) { vai.disabled = false; toast(e.message, "warn"); }
    };
    document.body.append(bg); setTimeout(() => spunta.focus(), 50);
  }

  /* ------------------------------------------------------------ sezione riservata (D-PC 04 / D-APP 02) */
  async function apri(t) {
    if (!isCoord()) { toast("Sezione riservata ai Coordinatori.", "warn"); return; }
    S.view = "privacy"; if (t) tab = t;
    const main = document.querySelector("#main"); main.innerHTML = ""; main.className = isM() ? "mmain mpriv" : "wide";
    G.mChrome(); G.sideNav();
    main.append(el("p", { class: "muted" }, "Carico la gestione dei dati personali…"));
    try { P = await api("privacy_stato"); } catch (e) { main.innerHTML = ""; main.append(el("p", { class: "box warnbox" }, e.message), el("button", { class: "btn", onclick: () => renderSettings() }, "← Impostazioni")); return; }
    disegna();
  }
  function disegna() {
    const main = document.querySelector("#main"); main.innerHTML = "";
    const col = el("div", { class: "gcol" }), rcol = isM() ? null : colonna();
    main.append(el("div", { class: "gwrap" + (rcol ? " has-r pr" : "") }, col, rcol));
    col.append(el("div", { class: "phead" },
      el("div", { class: "kick" }, isM() ? el("button", { type: "button", class: "link", onclick: () => renderSettings() }, "← Impostazioni") : "Impostazioni"),
      el("div", { class: "phead-r" }, el("h1", {}, "Gestione dei dati personali"), el("span", { class: "chipx acc" }, svgI("scudo", 15), " Visibile solo ai Coordinatori")),
      el("p", {}, "Titolari del trattamento: i Coordinatori del Comitato. Qui si tengono, si aggiornano e si firmano tutti gli atti sui dati personali.")));
    col.append(el("div", { class: "cards fchips ptabs", role: "tablist" }, TABS.map(([k, l]) => el("button", { type: "button", role: "tab", class: "fchip" + (tab === k ? " on" : ""), "aria-selected": tab === k ? "true" : "false", onclick: () => { tab = k; disegna(); } }, l))));
    const box = el("section", { class: "pcard" }); col.append(box);
    if (tab === "accordo" || tab === "istruzioni") docPanel(box, tab);
    else if (tab === "informativa") {
      box.append(el("div", { class: "seg2" }, [["informativa_ordinaria", "Moduli ordinari"], ["informativa_criticita", "Criticità sul territorio"]].map(([k, l]) => el("button", { type: "button", class: infTipo === k ? "on" : "", onclick: () => { infTipo = k; disegna(); } }, l))));
      docPanel(box, infTipo);
    }
    else if (tab === "registro") registro(box);
    else if (tab === "richieste") richieste(box);
    else if (tab === "violazioni") violazioni(box);
    else if (tab === "conservazione") conservazione(box);
    else accessi(box);
    if (isM()) col.append(colonna(true));
  }
  function colonna(mob) {
    const v = P.istruzioni_versione, acc = P.accettazioni.filter(a => a.attivo), okN = acc.filter(a => a.ok).length;
    const di = (t) => { const d = P.documenti[t]; return d.vigore ? chip("v" + d.vigore.versione + " in vigore", "ok") : d.ultimo ? chip("v" + d.ultimo.versione + " " + d.ultimo.stato.toLowerCase(), "warn") : chip("—"); };
    return el("aside", { class: mob ? "rcol-m" : "rcol" },
      el("section", { class: "rbox" }, el("div", { class: "rh" }, el("h3", {}, "Istruzioni agli autorizzati"), v ? chip("v" + v + " · " + okN + " di " + acc.length, okN === acc.length ? "ok" : "acc") : chip("non in vigore")),
        acc.map(a => el("div", { class: "prow" }, el("span", { class: "av", style: "background:var(--acc)" }, iniziali(a.nome)), el("span", { class: "pm" }, el("b", {}, a.nome), el("small", {}, a.ruolo)), !v ? null : a.ok ? chip("Accettate", "ok") : chip("Accesso bloccato", "acc"))),
        el("p", { class: "hint" }, v ? "Chi non ha accettato l'ultima versione non può aprire le pratiche." : "Le istruzioni entrano in vigore quando le firmano tutti i Coordinatori; da quel momento ogni operatore deve accettarle.")),
      el("section", { class: "rbox" }, el("h3", {}, "Informativa ai cittadini"),
        el("div", { class: "rrow" }, "Moduli ordinari", di("informativa_ordinaria")), el("div", { class: "rrow" }, "Criticità sul territorio", di("informativa_criticita")),
        el("p", { class: "hint" }, "Pubblicata nell'app dei cittadini e nel link pubblico; ogni pratica registra la versione accettata.")),
      el("section", { class: "rbox" }, el("h3", {}, "Scadenze"),
        P.scadenze.length ? P.scadenze.map(s => el("div", { class: "avv" }, el("span", { class: "avv-i" }, svgI("persone", 16)), el("span", { class: "avv-b" }, el("span", {}, "Richiesta " + s.id + " – " + s.interessato), el("small", {}, "risposta entro il " + s.scadenza))))
          : el("p", { class: "hint" }, "Nessuna richiesta dei cittadini in attesa di risposta."),
        el("button", { type: "button", class: "btn small", onclick: () => { tab = "conservazione"; disegna(); } }, "Controlla la conservazione")));
  }

  /* documento con versioni e firme dei Coordinatori */
  function docPanel(box, tipo) {
    const d = P.documenti[tipo], u = d.ultimo, vg = d.vigore, me = S.settings.operatore?.nome;
    if (!u) { box.append(el("p", {}, "Documento non ancora creato: esegui «Comitato › Aggiorna l'archivio» nel Foglio.")); return; }
    const nCoord = P.coordinatori.length, nF = u.firme.length;
    const tono = u.stato === "In vigore" ? "ok" : u.stato === "In firma" ? "warn" : "warn";
    box.append(el("div", { class: "pc-head" }, el("h2", {}, (TIT[tipo] || tipo) + " · versione " + u.versione), chip(u.stato === "In firma" ? "In firma · " + nF + " di " + nCoord : u.stato, tono)));
    box.append(el("p", { class: "hint" }, u.stato === "Bozza" ? "Bozza modificabile. Quando il testo è pronto premi «Avvia la firma»: il testo viene bloccato e i Coordinatori lo firmano con la firma grafica."
      : (u.stato === "In firma" ? "Testo bloccato · impronta SHA-256 " + breve(u.impronta) + " · entra in vigore quando lo firmano tutti i Coordinatori in carica."
        : "In vigore dal " + String(u.vigore).slice(0, 16) + " · impronta SHA-256 " + breve(u.impronta) + ".")));
    if (vg && vg.versione !== u.versione) box.append(el("p", { class: "box okbox" }, "Resta in vigore la versione " + vg.versione + " (dal " + String(vg.vigore).slice(0, 10) + ") finché la nuova non è firmata da tutti."));
    let ta = null;
    if (u.stato === "Bozza") { ta = el("textarea", { id: "pd_testo", rows: 16, class: "pd-testo" }, u.testo); box.append(ta); }
    else box.append(el("div", { class: "pd-box" }, el("pre", {}, u.testo)));
    if (u.stato !== "Bozza") {
      box.append(el("h3", {}, "Firme"));
      const firmati = Object.fromEntries(u.firme.map(f => [f.nome, f.quando]));
      box.append(el("div", { class: "pfirme" }, P.coordinatori.map(c => el("div", { class: "prow" }, el("span", { class: "av", style: "background:var(--acc)" }, iniziali(c.nome)),
        el("span", { class: "pm" }, el("b", {}, c.nome), el("small", {}, "Coordinatore · " + (firmati[c.nome] ? firmati[c.nome] : u.stato === "In firma" ? "avviso inviato nella campanella" : "—") + (c.firma ? "" : " · firma grafica da caricare"))),
        firmati[c.nome] ? chip("Firmato", "ok") : chip("In attesa", "warn")))));
    }
    const azioni = el("div", { class: "row-btns" });
    if (u.stato === "Bozza") {
      azioni.append(el("button", { type: "button", class: "btn", onclick: () => salva(tipo, ta.value) }, "Salva la bozza"),
        el("button", { type: "button", class: "btn primary", id: "pd_avvia", onclick: async () => { if (ta.value !== u.testo) { if (!(await salva(tipo, ta.value, true))) return; }
          if (!confirm("Avviare la firma? Il testo viene bloccato; per cambiarlo servirà una nuova versione e le firme raccolte decadranno.")) return;
          try { P = (await api("privacy_doc_avvia", { tipo })).stato; toast("Firma avviata: i Coordinatori ricevono l'avviso nella campanella.", "ok"); disegna(); } catch (e) { toast(e.message, "warn"); } } }, "Avvia la firma", svgI("firma", 16)));
    }
    if (u.stato === "In firma" && !u.firme.some(f => f.nome === me)) {
      const ok = el("input", { type: "checkbox", id: "pd_ok" });
      box.append(el("label", { class: "accetta" }, ok, el("span", {}, "Ho letto e accetto il testo, versione " + u.versione + " (impronta " + breve(u.impronta) + ")")));
      azioni.append(el("button", { type: "button", class: "btn primary", id: "pd_firma", onclick: async (ev) => {
        if (!ok.checked) { toast("Spunta «Ho letto e accetto» prima di firmare.", "warn"); return; }
        ev.target.disabled = true;
        try { const r = await api("privacy_firma", { tipo, accetto: true, impronta: u.impronta }); P = r.stato; toast(r.vigore ? "Firmato da tutti i Coordinatori: il documento è in vigore." : "Firma registrata. Manca la firma degli altri Coordinatori.", "ok"); if (r.vigore) archiviaPdf(tipo).catch(() => { }); disegna(); }
        catch (e) { ev.target.disabled = false; toast(e.message, "warn"); } } }, "Firma con la mia firma grafica", svgI("firma", 16)));
    }
    azioni.append(el("button", { type: "button", class: "btn", onclick: () => scaricaPdf(tipo) }, "Scarica il PDF", svgI("file", 16)));
    if (u.stato !== "Bozza") azioni.append(el("button", { type: "button", class: "btn", id: "pd_nuova", onclick: () => modifica(box, tipo, u) }, "Nuova versione del testo"));
    if (u.pdf) azioni.append(el("a", { class: "btn ghost", href: u.pdf, target: "_blank", rel: "noopener" }, "PDF firmato su Drive"));
    box.append(azioni);
    box.append(el("p", { class: "box warnbox small2" }, svgI("allerta", 16), " Se il testo viene modificato, le firme raccolte decadono e il documento va firmato di nuovo da tutti i Coordinatori."));
  }
  async function salva(tipo, testo, zitto) {
    try { const r = await api("privacy_doc_salva", { tipo, testo }); P = r.stato; if (!zitto) { toast(r.invariato ? "Nessuna modifica da salvare." : "Testo salvato.", "ok"); disegna(); } return true; }
    catch (e) { toast(e.message, "warn"); return false; }
  }
  function modifica(box, tipo, u) {
    const ta = el("textarea", { rows: 16, class: "pd-testo", id: "pd_nuovo" }, u.testo);
    const bg = el("div", { class: "sheet-bg" }, el("div", { class: "sheet msheet wide-sheet2", role: "dialog", "aria-label": "Nuova versione" },
      el("div", { class: "msheet-h" }, el("b", {}, "Nuova versione – " + (TIT[tipo] || tipo))),
      el("p", { class: "hint" }, u.stato === "In firma" ? "Il documento è in firma: salvando, le firme già raccolte vengono annullate e si firma la nuova versione." : "La versione in vigore resta valida finché la nuova non è firmata da tutti i Coordinatori."),
      ta, el("div", { class: "row-btns" }, el("button", { type: "button", class: "btn primary", id: "pd_salva_nuova", onclick: async () => { if (await salva(tipo, ta.value, true)) { bg.remove(); toast("Nuova versione salvata.", "ok"); disegna(); } } }, "Salva la nuova versione"),
        el("button", { type: "button", class: "btn", onclick: () => bg.remove() }, "Annulla"))));
    document.body.append(bg); ta.focus();
  }
  /* PDF del documento con le firme e l'impronta (pdf-lib, caratteri standard) */
  async function pdfBytes(tipo) {
    const d = P.documenti[tipo].ultimo; let firme = [];
    if (d.stato !== "Bozza") { try { firme = (await api("privacy_firme_img", { id: d.id })).firme; } catch (e) { } }
    const { PDFDocument, StandardFonts, rgb } = PDFLib, doc = await PDFDocument.create(), f = await doc.embedFont(StandardFonts.Helvetica), fb = await doc.embedFont(StandardFonts.HelveticaBold);
    const W1252 = (s) => String(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[→⇒]/g, "->").replace(/[^\x20-\x7e\xa0-\xff€–—…«»•·]/g, "");
    let pg = doc.addPage([595, 842]), y = 790; const L = 56, R = 539;
    const riga = (t, font, size, gap) => { const parole = W1252(t).split(" "); let cur = "";
      const out = () => { if (y < 70) { pg = doc.addPage([595, 842]); y = 790; } pg.drawText(cur, { x: L, y, size, font, color: rgb(.12, .12, .12) }); y -= size * 1.42; cur = ""; };
      parole.forEach(w => { const p = cur ? cur + " " + w : w; if (font.widthOfTextAtSize(p, size) > R - L && cur) { out(); cur = w; } else cur = p; }); out(); y -= gap || 0; };
    riga(APP_NOME, fb, 10, 2); riga((TIT[tipo] || tipo) + " – versione " + d.versione + " – " + d.stato, fb, 13, 6);
    d.testo.split("\n").forEach(r => r.trim() ? riga(r, /^(art\.|[A-Z ÀÈÉÌÒÙ']{12,})/i.test(r.trim()) && r.length < 90 ? fb : f, 10.5, 2) : (y -= 6));
    y -= 10; riga("Impronta SHA-256 del testo: " + (d.impronta || "(bozza: non ancora bloccato)"), f, 8.5, 4);
    if (d.stato !== "Bozza") { riga("Firme dei Coordinatori", fb, 11, 4);
      for (const x of firme) { if (y < 120) { pg = doc.addPage([595, 842]); y = 790; } riga(x.nome + " – " + (x.ruolo || "Coordinatore") + " – firmato il " + x.quando, f, 10, 2);
        if (x.img) { try { const im = await doc.embedPng(x.img); const h = 34, w = Math.min(160, im.width * h / im.height); pg.drawImage(im, { x: L, y: y - h + 6, width: w, height: h }); y -= h + 6; } catch (e) { } } }
      if (d.attese.length) riga("In attesa di firma: " + d.attese.join(", "), f, 10, 2);
      if (d.vigore) riga("In vigore dal " + d.vigore, f, 10, 2); }
    riga("Documento generato dal Gestionale del Comitato il " + new Date().toLocaleString("it-IT"), f, 8, 0);
    return doc.save();
  }
  const APP_NOME = { toString: () => MARCHIO.nomeMedio || MARCHIO.nome || "Comitato" };
  async function scaricaPdf(tipo) {
    try { const b = await pdfBytes(tipo), d = P.documenti[tipo].ultimo; G.saveFile(b, d.id + "_" + tipo + ".pdf", "application/pdf"); if (d.stato === "In vigore" && !d.pdf) archiviaPdf(tipo, b).catch(() => { }); }
    catch (e) { toast("PDF non creato: " + e.message, "warn"); }
  }
  async function archiviaPdf(tipo, b) {
    P = await api("privacy_stato"); const d = P.documenti[tipo].ultimo; if (d.stato !== "In vigore" || d.pdf) return;
    b = b || await pdfBytes(tipo); let s = ""; const u8 = new Uint8Array(b); for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    await api("privacy_pdf", { id: d.id, b64: btoa(s) }); P = await api("privacy_stato"); if (S.view === "privacy") disegna();
  }

  /* registro dei trattamenti */
  function registro(box) {
    const H = ["Trattamento", "Finalità", "Interessati", "Dati", "Destinatari", "Conservazione", "Misure di sicurezza"];
    let righe = P.registro.map(r => r.slice(0, 7));
    const tb = el("div", { class: "preg" });
    const draw = () => { tb.innerHTML = ""; righe.forEach((r, i) => tb.append(el("details", { class: "preg-r", open: i === righe.length - 1 && !r[0] },
      el("summary", {}, el("b", {}, r[0] || "(nuovo trattamento)"), el("small", {}, r[5] || "")),
      el("div", { class: "preg-g" }, H.map((h, j) => el("label", { class: "field" }, el("span", { class: "lab" }, h), el("textarea", { rows: j ? 2 : 1, oninput: e => { r[j] = e.target.value; } }, r[j] || "")))),
      el("button", { type: "button", class: "link small", onclick: () => { if (confirm("Togliere questo trattamento dal registro?")) { righe.splice(i, 1); draw(); } } }, "Togli dal registro")))); };
    draw();
    box.append(el("div", { class: "pc-head" }, el("h2", {}, "Registro dei trattamenti"), chip(righe.length + " trattamenti")),
      el("p", { class: "hint" }, "Art. 30 GDPR. Precompilato con i trattamenti del Comitato: controllalo e aggiornalo quando cambia qualcosa."), tb,
      el("div", { class: "row-btns" }, el("button", { type: "button", class: "btn", onclick: () => { righe.push(["", "", "", "", "", "", ""]); draw(); } }, "+ Aggiungi un trattamento"),
        el("button", { type: "button", class: "btn primary", id: "preg_salva", onclick: async () => { try { const r = await api("privacy_registro", { righe }); P.registro = r.registro; toast("Registro salvato.", "ok"); disegna(); } catch (e) { toast(e.message, "warn"); } } }, "Salva il registro"),
        el("button", { type: "button", class: "btn", onclick: () => esportaRegistro() }, "Scarica in Excel")));
  }
  function esportaRegistro() {
    if (typeof XLSX === "undefined") { toast("Esportazione non disponibile.", "warn"); return; }
    const head = ["Trattamento", "Finalità", "Categorie di interessati", "Categorie di dati", "Destinatari", "Conservazione", "Misure di sicurezza", "Aggiornato il", "Aggiornato da"];
    G.saveFile(XLSX.build([{ name: "Registro trattamenti", rows: [head, ...P.registro] }]), "Registro_trattamenti_Comitato.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }
  /* richieste dei cittadini (30 giorni) */
  function richieste(box) {
    const TIPI = ["Accesso", "Rettifica", "Cancellazione", "Limitazione", "Opposizione", "Portabilità", "Revoca del consenso"];
    const f = { interessato: el("input", { type: "text", id: "ric_chi", placeholder: "Nome e recapito" }), tipo: el("select", { id: "ric_tipo" }, el("option", { value: "" }, "Tipo di richiesta…"), TIPI.map(t => el("option", {}, t))),
      pratica: el("input", { type: "text", id: "ric_pratica", placeholder: "es. SEG-2026-0012" }), data: el("input", { type: "date", id: "ric_data", value: new Date().toISOString().slice(0, 10) }), note: el("textarea", { rows: 2, id: "ric_note" }) };
    box.append(el("div", { class: "pc-head" }, el("h2", {}, "Richieste dei cittadini"), chip(P.richieste.filter(r => !r["Data risposta"]).length + " aperte", "warn")),
      el("p", { class: "hint" }, "Accesso, rettifica, cancellazione e altri diritti (artt. 15-22 GDPR): risposta entro un mese (art. 12). Il Gestionale calcola la scadenza a 30 giorni e avvisa nella campanella."),
      el("div", { class: "pgrid" }, el("label", { class: "field" }, el("span", { class: "lab" }, "Chi chiede"), f.interessato), el("label", { class: "field" }, el("span", { class: "lab" }, "Tipo"), f.tipo),
        el("label", { class: "field" }, el("span", { class: "lab" }, "Pratica collegata"), f.pratica), el("label", { class: "field" }, el("span", { class: "lab" }, "Ricevuta il"), f.data)),
      el("label", { class: "field" }, el("span", { class: "lab" }, "Note"), f.note),
      el("div", { class: "row-btns" }, el("button", { type: "button", class: "btn primary", id: "ric_salva", onclick: async () => {
        try { const r = await api("privacy_richiesta", { richiesta: { interessato: f.interessato.value, tipo: f.tipo.value, pratica: f.pratica.value.trim().toUpperCase(), data: f.data.value, note: f.note.value } }); P.richieste = r.richieste; P.scadenze = r.richieste.filter(x => !x["Data risposta"]).map(x => ({ id: x.ID, scadenza: x.Scadenza, interessato: x.Interessato })); toast("Richiesta registrata: " + r.id, "ok"); disegna(); }
        catch (e) { toast(e.message, "warn"); } } }, "Registra la richiesta")));
    box.append(el("div", { class: "plist" }, P.richieste.slice().reverse().map(r => { const es = el("input", { type: "text", value: r.Esito || "", placeholder: "Esito / risposta data" }), dr = el("input", { type: "date" });
      return el("div", { class: "pitem" }, el("div", { class: "pi-h" }, el("b", {}, r.ID + " · " + r.Tipo), r["Data risposta"] ? chip("Risposta " + r["Data risposta"], "ok") : chip("Entro il " + r.Scadenza, "warn")),
        el("small", {}, r.Interessato + (r["Pratica collegata"] ? " · " + r["Pratica collegata"] : "") + " · ricevuta il " + r.Data + " · " + r["Inserita da"]),
        r["Data risposta"] ? (r.Esito ? el("p", {}, r.Esito) : null) : el("div", { class: "pgrid" }, es, dr, el("button", { type: "button", class: "btn small", onclick: async () => { if (!dr.value) { toast("Indica la data della risposta.", "warn"); return; } try { const x = await api("privacy_richiesta", { richiesta: { riga: r.riga, esito: es.value, data_risposta: dr.value.split("-").reverse().join("/") } }); P.richieste = x.richieste; P.scadenze = x.richieste.filter(y => !y["Data risposta"]).map(y => ({ id: y.ID, scadenza: y.Scadenza, interessato: y.Interessato })); disegna(); } catch (e) { toast(e.message, "warn"); } } }, "Chiudi la richiesta")));
    })));
  }
  function violazioni(box) {
    const f = { descrizione: el("textarea", { rows: 3, id: "vio_desc", placeholder: "Cosa è successo, quando, come ve ne siete accorti" }), dati: el("input", { type: "text", id: "vio_dati", placeholder: "Quali dati e di quante persone" }), rischio: el("input", { type: "text", placeholder: "Basso / medio / alto e perché" }),
      misure: el("textarea", { rows: 2, placeholder: "Chiave revocata, password cambiate, avvisati gli interessati…" }), garante: el("input", { type: "checkbox" }), interessati: el("input", { type: "checkbox" }) };
    box.append(el("div", { class: "pc-head" }, el("h2", {}, "Violazioni dei dati"), chip(P.violazioni.length + " registrate")),
      el("p", { class: "box warnbox small2" }, svgI("allerta", 16), " Se i dati possono finire a persone non autorizzate (telefono perso, e-mail sbagliata, accesso sospetto) registra qui subito: i Coordinatori vengono avvisati. La notifica al Garante, se il rischio non è improbabile, va fatta entro 72 ore (art. 33 GDPR)."),
      el("label", { class: "field" }, el("span", { class: "lab" }, "Descrizione"), f.descrizione), el("div", { class: "pgrid" }, el("label", { class: "field" }, el("span", { class: "lab" }, "Dati coinvolti"), f.dati), el("label", { class: "field" }, el("span", { class: "lab" }, "Valutazione del rischio"), f.rischio)),
      el("label", { class: "field" }, el("span", { class: "lab" }, "Misure adottate"), f.misure),
      el("label", { class: "opt single" }, f.garante, " Comunicata al Garante"), el("label", { class: "opt single" }, f.interessati, " Interessati informati"),
      el("div", { class: "row-btns" }, el("button", { type: "button", class: "btn danger", id: "vio_salva", onclick: async () => { try { const r = await api("privacy_violazione", { violazione: { descrizione: f.descrizione.value, dati: f.dati.value, rischio: f.rischio.value, misure: f.misure.value, garante: f.garante.checked, interessati: f.interessati.checked } }); P.violazioni = r.violazioni; toast("Violazione registrata (" + r.id + "): i Coordinatori sono stati avvisati.", "ok"); disegna(); } catch (e) { toast(e.message, "warn"); } } }, "Registra la violazione")),
      el("div", { class: "plist" }, P.violazioni.slice().reverse().map(v => el("div", { class: "pitem" }, el("div", { class: "pi-h" }, el("b", {}, v.ID + " · " + v["Data e ora"]), chip(v["Comunicata al Garante"] === "sì" ? "Comunicata al Garante" : "Garante: no", v["Comunicata al Garante"] === "sì" ? "ok" : "warn")),
        el("p", {}, v.Descrizione), el("small", {}, [v["Dati coinvolti"], v["Misure adottate"], "registrata da " + v["Inserita da"]].filter(Boolean).join(" · "))))));
  }
  function conservazione(box) {
    const ins = {}, out = el("div", { class: "plist" });
    box.append(el("div", { class: "pc-head" }, el("h2", {}, "Conservazione")),
      el("p", { class: "hint" }, "Per quanti mesi si tengono i dati dopo la chiusura della pratica (0 = fino alla revoca, per adesioni e Albo). Poi la pratica va resa anonima (si tolgono nome, e-mail, telefono, firma e allegati; restano tipo, data, luogo e oggetto) o eliminata."),
      el("div", { class: "pgrid" }, Object.entries(TIPI_C).map(([k, l]) => el("label", { class: "field" }, el("span", { class: "lab" }, l + " (mesi)"), ins[k] = el("input", { type: "number", min: 0, max: 600, value: P.conservazione[k] })))),
      el("div", { class: "row-btns" }, el("button", { type: "button", class: "btn", onclick: async () => { const periodi = {}; Object.keys(ins).forEach(k => periodi[k] = +ins[k].value); try { P.conservazione = (await api("privacy_conservazione", { periodi })).conservazione; toast("Periodi salvati.", "ok"); } catch (e) { toast(e.message, "warn"); } } }, "Salva i periodi"),
        el("button", { type: "button", class: "btn primary", id: "cons_cerca", onclick: async () => { out.innerHTML = ""; out.append(el("p", { class: "muted" }, "Controllo…"));
          try { const r = await api("privacy_scadute"); out.innerHTML = ""; if (!r.scadute.length) out.append(el("p", { class: "hint" }, "Nessuna pratica oltre il periodo di conservazione."));
            r.scadute.forEach(x => out.append(el("div", { class: "pitem" }, el("div", { class: "pi-h" }, el("b", {}, x.id), chip(x.stato + " il " + x.chiusa)), el("small", {}, x.oggetto + " · conservazione " + x.mesi + " mesi"),
              el("div", { class: "row-btns" }, el("button", { type: "button", class: "btn small", onclick: () => anon(x.id, "anonimizza") }, "Rendi anonima"), el("button", { type: "button", class: "btn small danger-ghost", onclick: () => anon(x.id, "elimina") }, "Elimina (Cestino)"))))); }
          catch (e) { out.innerHTML = ""; toast(e.message, "warn"); } } }, "Pratiche oltre il periodo di conservazione")), out);
    async function anon(id, modo) {
      const motivo = prompt((modo === "elimina" ? "Eliminare " : "Rendere anonima ") + id + "?\nScrivi il motivo (resta nel Registro attività):", "Periodo di conservazione scaduto"); if (!motivo) return;
      try { await api("privacy_anonimizza", { id, modo, motivo }); toast(id + (modo === "elimina" ? " spostata nel Cestino." : " resa anonima."), "ok"); document.querySelector("#cons_cerca").click(); sync({ quiet: true }); } catch (e) { toast(e.message, "warn"); }
    }
  }
  function accessi(box) {
    const chi = el("select", { id: "acc_chi" }, el("option", { value: "" }, "Tutti gli operatori"), P.accettazioni.map(a => el("option", { value: a.nome }, a.nome)));
    const id = el("input", { type: "text", id: "acc_id", placeholder: "Pratica (es. SEG-2026-0012)" }), out = el("div", { class: "tbl-wrap" });
    const cerca = async () => { out.innerHTML = ""; try { const r = await api("privacy_accessi", { operatore: chi.value, id: id.value.trim() });
      out.append(r.righe.length ? el("table", { class: "tbl" }, el("thead", {}, el("tr", {}, ["Quando", "Chi", "Azione", "Pratica", "Dettagli"].map(h => el("th", {}, h)))), el("tbody", {}, r.righe.map(x => el("tr", {}, x.map(c => el("td", {}, c)))))) : el("p", { class: "hint" }, "Nessuna voce.")); } catch (e) { toast(e.message, "warn"); } };
    box.append(el("div", { class: "pc-head" }, el("h2", {}, "Registro accessi")), el("p", { class: "hint" }, "Chi ha aperto o modificato cosa e quando (ultime 3.000 voci del Registro attività)."),
      el("div", { class: "pgrid" }, chi, id, el("button", { type: "button", class: "btn primary", onclick: cerca }, "Cerca")), out);
    cerca();
  }
  return { istruzioni, apri, aperta: () => S.view === "privacy", ridisegna: () => { if (P) disegna(); } };
}

;/* Gestionale 2.5 – Eventi e criticità: modalità criticità (evento reale) ed esercitazione.
   Grafica: Figma «Gestionale Comitato», sezione 6 (CR 01 – CR 08). Stessa pagina per il Direttivo e per l'operatore
   dell'ente: l'archivio decide cosa può vedere e fare ciascuno (campi in lista bianca per l'ente). */
function creaEventi(G) {
  const { el, toast, api, isM, svgI, S, connected, GEO } = G;
  let corpo = null;
  let D = null, modo = "", tipoNuovo = "Esercitazione", rapId = "", sel = "", filtro = "tutte", map = null, strato = null, mapEv = "", primoFit = true, timer = null, giro = 0, caricando = null;
  const A = (n, ...k) => { n.append(...k.flat(9).filter(x => x !== null && x !== undefined && x !== false && x !== "")); return n; };
  const esE = (e) => e && e.tipo === "Esercitazione";
  const ente = () => !!(S.settings.operatore && S.settings.operatore.permessi && S.settings.operatore.permessi.ente);
  const hm = (iso) => iso ? new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) : "";
  const gm = (iso) => iso ? new Date(iso).toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit" }) : "";
  const gmh = (iso) => iso ? gm(iso) + " alle " + hm(iso) : "";
  const oggi = (iso) => iso && new Date(iso).toDateString() === new Date().toDateString();
  const quando = (iso) => iso ? (oggi(iso) ? "oggi " + hm(iso) : gm(iso) + " " + hm(iso)) : "—";
  const trascorso = (da) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(da)) / 60000)); return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") + " min"; };
  const fraMin = (n) => n === null || n === undefined ? "—" : n < 1 ? "< 1 min" : (n >= 60 ? Math.floor(n / 60) + " h " + Math.round(n % 60) + " min" : (Math.round(n * 10) / 10).toString().replace(".", ",") + " min");
  const nonLetta = (c) => ente() ? !c.letta_ente : !c.letta_dir;
  const posOf = (c) => { const m = String(c.pos || "").match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/); return m ? { lat: +m[1], lng: +m[2] } : null; };
  const corto = (id) => String(Number(String(id || "").split("-").pop()) || "");
  const chip = (t, tono, extra) => el("span", { class: "ev-chip " + (tono || ""), ...(extra || {}) }, t);
  const TONO_TRAS = { "Da inoltrare": "warn", "Visibile all'ente": "info", "Inoltrata": "info", "Ricevuta dall'ente": "info", "Presa in carico dall'ente": "ok", "Non di competenza": "gold" };
  const TONO_QUAL = { "Non verificata": "", "Chiarita dal segnalante": "acc", "Corroborata da altre fonti": "ok", "Confermata dall'ente": "ok" };
  const TONO_SIT = { "In corso": "acc", "Evoluzione da accertare": "warn", "Cessazione riferita": "ok", "Chiusa": "" };
  const COL = (c) => nonLetta(c) ? "#8b1e1e" : c.trasmissione === "Presa in carico dall'ente" ? "#1d6b3a" : c.trasmissione === "Non di competenza" ? "#8a5a00" : /Ricevuta|Inoltrata|Visibile/.test(c.trasmissione) ? "#1d3f7a" : "#b45309";

  /* ------------------------------------------------------------ dati */
  async function carica(quiet) {
    if (!connected()) return null;
    if (caricando) return caricando;
    caricando = (async () => {
      try { D = await api("evt_stato", {}, 40000); aggiornaBarra(); G.dopo(); return D; }
      catch (e) { if (!quiet && !e.istr) toast(e.message, "warn"); return null; }
      finally { caricando = null; }
    })();
    return caricando;
  }
  async function agisci(action, body, msg) {
    try { const r = await api(action, body, 60000); if (msg) toast(msg, "ok"); await carica(true); return r; }
    catch (e) { toast(e.message, "warn"); return null; }
  }
  function nonLette() { return D && D.attivo ? D.criticita.filter(nonLetta).length : 0; }
  /* aggiornamento periodico: ogni 30 s con un evento aperto o con la pagina aperta, altrimenti ogni 2 minuti */
  function avvia() {
    clearInterval(timer);
    timer = setInterval(async () => {
      giro++;
      if (!connected() || !navigator.onLine || document.visibilityState === "hidden") return;
      const attento = (D && (D.attivo || D.programmata)) || S.view === "eventi" || ente();
      if (attento || giro % 4 === 0) { await carica(true); if (S.view === "eventi" && !modo) aggiorna(); }
      else aggiornaBarra();
    }, 30000);
    carica(true).then(() => { if (S.view === "eventi") G.renderHome(); });
  }

  /* ------------------------------------------------------------ banner in alto, largo tutto lo schermo */
  function aggiornaBarra() {
    const b = document.getElementById("evbar"); if (!b) return;
    const e = D && D.attivo;
    document.body.classList.toggle("evon", !!e);
    if (!e) { b.hidden = true; b.innerHTML = ""; return; }
    b.hidden = false; b.className = "evbar " + (esE(e) ? "ese" : "reale");
    b.innerHTML = "";
    const condotta = e.parte === "Ente" ? "condotta dall'ente" + (e.partecipanti && e.partecipanti.ente_nome ? " (" + e.partecipanti.ente_nome + ")" : "") : "condotta dal Comitato";
    A(b, el("span", { class: "evb-dot", "aria-hidden": "true" }),
      el("b", { class: "evb-k" }, esE(e) ? "ESERCITAZIONE · NON È UN'EMERGENZA REALE" : "EVENTO IN CORSO" + (e.livello && e.livello !== "Nessuna" ? " · ALLERTA " + e.livello.toUpperCase() : "")),
      el("span", { class: "evb-t" }, e.id + " · " + (esE(e) ? "Scenario: " : "") + e.titolo + (e.zona ? " · zona " + e.zona : "")),
      el("span", { class: "evb-o" }, esE(e) ? "Inizio " + hm(e.inizio) + (e.fine ? " · fine prevista " + hm(e.fine) : "") + " · " + condotta : "Aperto il " + gmh(e.inizio) + (e.parte === "Ente" ? " dall'ente" : "") + (e.presidio ? " · presidio: " + e.presidio.toLowerCase() : "")),
      el("span", { class: "evb-pm" }, esE(e) ? "Prova in corso" : "Presidio " + String(e.presidio || "non attivo").toLowerCase()),
      el("span", { class: "evb-p" }, svgI("orologio", 13), (isM() ? "" : "Tempo trascorso ") + trascorso(e.inizio)));
    // Figma 2.6.1: niente pulsante nel banner; sul telefono il riquadro stesso apre il cruscotto
    b.onclick = isM() && S.view !== "eventi" ? () => G.vai() : null; b.style.cursor = b.onclick ? "pointer" : "";
  }

  /* ------------------------------------------------------------ pagina */
  let radice = null;
  async function render(main) {
    radice = el("div", { class: "ev-wrap" + (isM() ? " m" : "") }); A(main, radice);
    if (!connected()) { A(radice, el("p", { class: "box" }, "Eventi e criticità funzionano solo collegati all'archivio.")); return; }
    if (!D) { A(radice, el("p", { class: "muted" }, "Carico eventi e criticità…")); await carica(); radice.innerHTML = ""; }
    if (!D) { A(radice, el("p", { class: "box warnbox" }, "Eventi e criticità non disponibili: controlla la connessione e riprova."), el("button", { type: "button", class: "btn", onclick: () => G.renderHome() }, "Riprova")); return; }
    disegna();
  }
  function disegna() {
    if (!radice) return; radice.innerHTML = ""; map = null; mapEv = "";
    if (modo === "nuovo") return formNuovo(radice);
    if (modo === "rapporto") return vistaRapporto(radice);
    if (D.attivo) return cruscotto(radice);
    return home(radice);
  }
  function aggiorna() {
    if (!radice || !radice.isConnected) return;
    const att = document.activeElement;
    if (att && radice.contains(att) && /INPUT|TEXTAREA|SELECT/.test(att.tagName)) return;      // non si disturba chi scrive
    if (D.attivo && mapEv === D.attivo.id && radice.querySelector(".ev-list")) { parti(); return; }
    disegna();
  }

  /* ------------------------------------------------------------ nessun evento aperto (CR 08 / home del Comitato) */
  function home(w) {
    A(w, testata(["Nessun evento aperto"], ente() ? "Eventi e criticità" : "Eventi e criticità",
      "Nessun evento aperto. " + (D.puoAprire ? "Puoi attivare la modalità criticità per un'allerta o un'emergenza, oppure avviare un'esercitazione." : "Quando un Coordinatore o l'ente apre un evento, qui compaiono mappa e criticità."), null));
    if (D.programmata) A(w, riquadroStato(D.programmata, "Esercitazione programmata", "Inizia alle " + hm(D.programmata.inizio) + " del " + gm(D.programmata.inizio) + ". I partecipanti sono stati avvisati.", [D.puoAprire ? ["Annulla l'esercitazione", () => chiudi(D.programmata)] : null]));
    if (D.sospesa) A(w, riquadroStato(D.sospesa, "Esercitazione sospesa", "Sospesa perché è stato aperto un evento reale. Puoi riprenderla o terminarla.", [D.puoAprire ? ["Riprendi la prova", () => agisci("evt_riprendi", { id: D.sospesa.id }, "Esercitazione ripresa.").then(disegna)] : null, D.puoAprire ? ["Termina e vai al rapporto", () => chiudi(D.sospesa)] : null]));
    if (D.puoAprire && !D.programmata) {
      const az = el("div", { class: "ev-azioni" });
      const carta = (tipo, tit, testo, tono, btn) => el("div", { class: "ev-az " + tono },
        el("h2", {}, tit), el("p", {}, testo),
        el("button", { type: "button", class: "btn " + (tono === "ese" ? "ese" : "primary"), onclick: () => { tipoNuovo = tipo; modo = "nuovo"; disegna(); } }, btn + " →"));
      A(az, carta("Evento reale", "Modalità criticità – evento reale", "Allerta meteo, frana, allagamento o altra emergenza. Il Comitato attiva il presidio" + (ente() ? " e riceve subito l'avviso" : "") + "; lo stato dell'evento diventa pubblico per l'App Cittadino.", "reale", "Apri evento reale"),
        carta("Esercitazione", "Esercitazione", "Prova a porte chiuse: scenario, orario e copione di segnalazioni simulate. I cittadini non vedono nulla; le pratiche hanno codici ESE separati.", "ese", "Avvia esercitazione"));
      A(w, az);
    }
    A(w, el("section", { class: "ev-card" }, el("h3", {}, "Chi può attivare e cosa succede"),
      el("ul", { class: "ev-punti" }, ["Aprono un evento i Coordinatori del Comitato e gli operatori dell'ente abilitati (chiave nominativa con «apertura eventi»).",
        "Quando apre l'ente, il Comitato riceve subito l'avviso nella campanella e su Telegram; l'evento si chiude da entrambe le parti.",
        "Un solo evento alla volta: se è in corso un'esercitazione e si apre un evento reale, la prova si sospende da sola.",
        "Ogni apertura, chiusura e azione dell'ente resta nel Registro attività con nome, data e ora."].map(t => el("li", {}, t)))));
    storico(w);
  }
  function riquadroStato(e, tit, testo, bott) {
    return el("section", { class: "ev-card ev-stato ese" }, el("div", { class: "ev-k" }, tit + " · " + e.id), el("b", {}, e.titolo), el("p", { class: "hint" }, testo),
      el("div", { class: "ev-btns" }, bott.filter(Boolean).map(([t, f]) => el("button", { type: "button", class: "btn small", onclick: f }, t))));
  }
  function storico(w) {
    const evs = (D.eventi || []).filter(e => e.stato === "Chiuso");
    A(w, el("section", { class: "ev-card" }, el("h3", {}, "Eventi ed esercitazioni precedenti"),
      evs.length ? evs.map(e => el("button", { type: "button", class: "ev-prec", onclick: () => { rapId = e.id; modo = "rapporto"; disegna(); } },
        el("span", { class: "ev-prec-b" }, el("b", {}, (esE(e) ? "Esercitazione · " : "") + e.titolo),
          el("small", {}, [e.id, gm(e.inizio) + (e.chiuso_il ? " – " + gm(e.chiuso_il) : ""), e.n + (e.n === 1 ? " criticità" : " criticità"), e.parte === "Ente" ? "aperto dall'ente" : "aperto dal Comitato", e.rapporto && e.rapporto.cancellata ? "pratiche di prova cancellate" : ""].filter(Boolean).join(" · "))),
        el("span", { class: "ev-prec-a" }, esE(e) ? "Apri rapporto →" : "Riepilogo →")))
        : el("p", { class: "hint" }, "Ancora nessun evento chiuso.")));
  }
  function testata(chips, titolo, sotto, destra) {
    return el("div", { class: "ev-head" }, el("div", { class: "ev-head-b" },
      chips && chips.length ? el("div", { class: "ev-chips" }, chips.map(c => Array.isArray(c) ? chip(c[0], c[1]) : chip(c, ""))) : null,
      el("h1", {}, titolo), sotto ? el("p", { class: "ev-sub" }, sotto) : null), destra || null);
  }

  /* ------------------------------------------------------------ nuovo evento o esercitazione (CR 02 / CR 07) */
  const ESEMPIO = [
    { min: 3, categoria: "Mancanza di energia elettrica", titolo: "Mancanza di energia elettrica", luogo: "Zona collinare alta", pos: null, evoluzione: "Stabile", n: 2 },
    { min: 6, categoria: "Danno a strada, muro o infrastruttura", titolo: "Danno a muro di sostegno", luogo: "Via Priocco", pos: { lat: 44.3352, lng: 8.4466 }, evoluzione: "Non so", n: 1 },
    { min: 20, categoria: "Allagamento di strada o spazio pubblico", titolo: "Allagamento del sottopasso", luogo: "Sottopasso della via principale", pos: null, evoluzione: "In aumento", n: 4 },
    { min: 41, categoria: "Frana, smottamento o materiale sulla strada", titolo: "Frana sulla carreggiata", luogo: "Strada comunale collinare, km 1,2", pos: null, evoluzione: "In aumento", n: 3, descrizione: "Terra e sassi sulla carreggiata, metà strada ostruita." }];
  function formNuovo(w) {
    const es = () => v.tipo === "Esercitazione";
    const ora = new Date(Date.now() + 5 * 60000); ora.setSeconds(0, 0);
    const locale = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const v = { tipo: tipoNuovo, titolo: "", livello: "Arancione", zona: "B", rif: "", messaggio: "", inizio: locale(new Date()), durata_min: 120, partecipanti: { ente: true }, copione: [] };
    const corpo = el("div", { class: "ev-form-b" });
    const regole = el("aside", { class: "ev-card ev-regole" });
    A(w, testata([[ente() ? "Accesso dell'ente" : "Allerta verde", ""], ["Nessun evento aperto", "acc"]], "Nuovo evento",
      ente() ? "Aperto dall'ente: il Comitato riceve subito l'avviso (campanella e Telegram) e attiva il suo presidio." : "Un solo evento alla volta. L'evento reale rende pubblico lo stato dell'evento nell'App Cittadino; l'esercitazione no.",
      el("button", { type: "button", class: "btn ghost", onclick: () => { modo = ""; disegna(); } }, "Annulla")),
      el("div", { class: "ev-form" }, el("section", { class: "ev-card" }, corpo), regole));
    const draw = () => {
      corpo.innerHTML = ""; regole.innerHTML = "";
      const tipi = el("div", { class: "ev-tipi", role: "radiogroup", "aria-label": "Tipo di evento" }, [["Evento reale", "Allerta o emergenza in corso: il presidio si attiva e lo stato dell'evento è pubblico"], ["Esercitazione", "Prova a porte chiuse: i cittadini non vedono nulla"]].map(([t, s]) =>
        el("button", { type: "button", role: "radio", "aria-checked": v.tipo === t ? "true" : "false", class: "ev-tipo " + (t === "Esercitazione" ? "ese" : "reale") + (v.tipo === t ? " on" : ""), onclick: () => { v.tipo = t; draw(); } },
          el("b", {}, (v.tipo === t ? "● " : "○ ") + t), el("span", {}, s))));
      const campo = (lab, inp, cls) => el("label", { class: "ev-f " + (cls || "") }, el("span", { class: "lab" }, lab), inp);
      const tit = el("input", { type: "text", id: "ev_titolo", value: v.titolo, maxlength: 160, placeholder: es() ? "Es. frana sulla strada collinare dopo allerta arancione" : "Es. Maltempo 27–28 novembre", oninput: e => v.titolo = e.target.value });
      const liv = el("select", { id: "ev_livello", onchange: e => v.livello = e.target.value }, D.livelli.map(l => el("option", { value: l, selected: v.livello === l }, l === "Nessuna" ? "Nessuna allerta" : "Allerta " + l.toLowerCase())));
      const zona = el("select", { id: "ev_zona", onchange: e => v.zona = e.target.value }, ["A", "B", "C", "D", "E"].map(z => el("option", { value: z, selected: v.zona === z }, "Zona " + z)));
      A(corpo, tipi, el("div", { class: "ev-row" }, campo(es() ? "Scenario" : "Nome dell'evento", tit, "g2"), campo("Livello di allerta", liv), campo("Zona di allertamento", zona)));
      if (es()) {
        const ini = el("input", { type: "datetime-local", id: "ev_inizio", value: v.inizio, onchange: e => v.inizio = e.target.value });
        const dur = el("select", { id: "ev_durata", onchange: e => v.durata_min = +e.target.value }, [[30, "30 minuti"], [60, "1 ora"], [90, "1 ora e mezza"], [120, "2 ore"], [180, "3 ore"], [240, "4 ore"]].map(([m, l]) => el("option", { value: m, selected: v.durata_min === m }, l)));
        A(corpo, el("div", { class: "ev-row" }, campo("Inizio", ini), campo("Durata", dur)));
        A(corpo, el("div", { class: "lab ev-lab" }, "Chi partecipa"),
          el("label", { class: "ev-chk" }, el("input", { type: "checkbox", checked: true, disabled: true }), el("span", {}, el("b", {}, ente() ? (MARCHIO.breve || "Comitato") + " – Direttivo" : "Direttivo del Comitato"), el("small", {}, "Avviso «[ESERCITAZIONE]» nella campanella e su Telegram"))),
          ente() ? el("label", { class: "ev-chk" }, el("input", { type: "checkbox", checked: true, disabled: true }), el("span", {}, el("b", {}, "Operatori dell'ente"), el("small", {}, "Tutti gli operatori con chiave dell'ente vedono la prova con la banda arancione")))
            : el("label", { class: "ev-chk" }, el("input", { type: "checkbox", id: "ev_ente", checked: !!v.partecipanti.ente, onchange: e => v.partecipanti.ente = e.target.checked }), el("span", {}, el("b", {}, "Ente collegato (Comune, Protezione civile)"), el("small", {}, "Vede le criticità di prova nel suo accesso, con la banda arancione"))));
        const cop = el("div", { class: "ev-cop" });
        const drawCop = () => {
          cop.innerHTML = "";
          v.copione.forEach((p, i) => A(cop, el("div", { class: "ev-passo" },
            el("input", { type: "number", min: 0, max: 600, value: p.min, "aria-label": "Minuti dall'inizio", class: "min", onchange: e => p.min = +e.target.value }),
            el("select", { "aria-label": "Categoria", onchange: e => { p.categoria = e.target.value; if (!p.titolo) p.titolo = p.categoria; } }, D.categorie.map(c => el("option", { value: c, selected: p.categoria === c }, c))),
            el("input", { type: "text", value: p.titolo || "", placeholder: "Descrizione breve", "aria-label": "Descrizione breve", oninput: e => p.titolo = e.target.value }),
            el("input", { type: "text", value: p.luogo || "", placeholder: "Luogo", "aria-label": "Luogo", oninput: e => p.luogo = e.target.value }),
            el("button", { type: "button", class: "link", "aria-label": "Togli", onclick: () => { v.copione.splice(i, 1); drawCop(); } }, "✕"))));
          if (!v.copione.length) A(cop, el("p", { class: "hint" }, "Nessuna segnalazione simulata: durante la prova le inserisce il Direttivo con «+ Segnalazione simulata». Puoi anche preparare un copione: compaiono da sole all'orario indicato."));
        };
        A(corpo, el("div", { class: "ev-cop-h" }, el("span", { class: "lab" }, "Copione delle segnalazioni simulate (minuti dall'inizio)"), el("span", { class: "sp" }),
          el("button", { type: "button", class: "link", onclick: () => { v.copione = ESEMPIO.map(x => ({ ...x })); drawCop(); } }, "Usa l'esempio"),
          el("button", { type: "button", class: "link", onclick: () => { v.copione.push({ min: (v.copione.length ? v.copione[v.copione.length - 1].min + 5 : 0), categoria: "Altro", titolo: "", luogo: "" }); drawCop(); } }, "+ Aggiungi")), cop);
        drawCop();
      } else {
        A(corpo, el("div", { class: "ev-row" }, campo("Riferimento ufficiale (facoltativo)", el("input", { type: "text", value: v.rif, placeholder: "Es. messaggio di allerta regionale n. …, ordinanza sindacale", oninput: e => v.rif = e.target.value }), "g3")),
          el("div", { class: "ev-row" }, campo("Messaggio pubblico breve (facoltativo)", el("input", { type: "text", maxlength: 280, value: v.messaggio, placeholder: "Es. Presidio del Comitato attivo fino alle 22", oninput: e => v.messaggio = e.target.value }), "g3")));
      }
      const avvia = el("button", { type: "button", class: "btn " + (es() ? "ese" : "primary"), id: "ev_avvia", onclick: async () => {
        if ((v.titolo || "").trim().length < 3) { toast(es() ? "Descrivi lo scenario dell'esercitazione." : "Scrivi il nome dell'evento.", "warn"); return; }
        if (!es() && !confirm("Aprire la modalità criticità per un evento REALE?\nIl Direttivo" + (ente() ? "" : " e l'ente") + " ricevono l'avviso e lo stato dell'evento diventa pubblico.")) return;
        avvia.disabled = true;
        const d = { ...v, inizio: es() && v.inizio ? new Date(v.inizio).toISOString() : "" };
        const r = await agisci("evt_apri", { evento: d }, es() ? "Esercitazione avviata." : "Evento aperto: modalità criticità attiva.");
        avvia.disabled = false;
        if (r) { modo = ""; sel = ""; primoFit = true; if (r.sospesa) toast("L'esercitazione " + r.sospesa + " è stata sospesa.", "warn"); disegna(); }
      } }, es() ? "Avvia esercitazione" : "Apri evento reale");
      A(corpo, el("div", { class: "ev-btns end" }, avvia));
      A(regole, el("h3", {}, es() ? "Regole dell'esercitazione" : "Cosa succede con l'evento reale"),
        el("ul", { class: "ev-punti " + (es() ? "ese" : "") }, (es() ? ["Nessun avviso pubblico e nessun banner per i cittadini.",
          "Codici separati ESE-…: le prove non entrano nelle criticità reali né nei numeri annuali.", "Avvisi e Telegram con «[ESERCITAZIONE]». Nessuna e-mail o PEC al Comune.",
          "Se si apre un evento reale la prova si sospende da sola.", "A fine prova il rapporto con i tempi; i dati di prova si cancellano dopo 30 giorni."]
          : ["Il Direttivo riceve l'avviso nella campanella e su Telegram" + (ente() ? "." : "; l'ente collegato vede le criticità nel suo accesso."), "Lo stato dell'evento (nome, livello, presidio, messaggio) diventa pubblico per l'App Cittadino e il Portale.",
            "Le criticità hanno codici CRT-… e tre stati: qualità, trasmissione all'ente, situazione.", "Un'eventuale esercitazione in corso viene sospesa.", "L'evento si chiude dal cruscotto, dal Comitato o dall'ente."]).map(t => el("li", {}, t))));
    };
    draw();
  }

  /* ------------------------------------------------------------ cruscotto dell'evento (CR 01, 03, 05, 06) */
  let kpiBox, listBox, detBox, filtBox, presBox;
  function cruscotto(w) {
    const e = D.attivo, es = esE(e);
    const chiudiBtn = D.puoAprire ? el("button", { type: "button", class: "btn ghost", onclick: () => chiudi(e) }, es ? "Termina prova" : "Chiudi evento", svgI("check", 16)) : null;
    A(w, testata([es ? ["Esercitazione", "gold"] : ["Allerta " + (e.livello || "").toLowerCase(), e.livello === "Rossa" ? "acc" : "gold"], "Zona di allertamento " + (e.zona || "B"), [es ? "In corso · " + trascorso(e.inizio) : "Evento aperto", "acc"]],
      (ente() ? "Criticità segnalate · " : es ? "Esercitazione · " : "") + e.titolo,
      (es ? "Avviata" : "Aperto") + " da " + e.aperto_da + (e.parte === "Ente" ? " (ente)" : "") + " il " + gmh(e.inizio) + (es && e.copione_n ? " · copione di " + e.copione_n + " segnalazioni simulate (" + e.copione_fatti + " arrivate)" : "") + (e.rif ? " · rif. " + e.rif : "") + (ente() ? " · ultimo aggiornamento " + hm(D.ora) : ""),
      chiudiBtn));
    presBox = el("div", { class: "ev-pres" }); A(w, presBox);
    kpiBox = el("div", { class: "ev-kpi" }); A(w, kpiBox);
    const mapDiv = el("div", { class: "ev-map", id: "ev-mappa", role: "application", "aria-label": "Mappa delle criticità" });
    filtBox = el("div", { class: "ev-filtri" }); listBox = el("div", { class: "ev-list" }); detBox = el("aside", { class: "ev-det", "aria-live": "polite" });
    const azioni = ente() ? null : el("div", { class: "ev-btns ev-btns-l" },
      el("button", { type: "button", class: "btn " + (es ? "ese" : "primary"), onclick: () => nuovaCriticita() }, es ? "+ Segnalazione simulata" : "+ Nuova criticità", svgI(es ? "allerta" : "send", 16)));
    corpo = el("div", { class: "ev-body" },
      el("section", { class: "ev-card ev-mapcard" }, el("div", { class: "ev-card-h" }, el("h3", {}, "Mappa delle criticità")),
        el("div", { class: "ev-mapw" }, mapDiv, el("div", { class: "ev-leg" }, [["#8b1e1e", "Non letta"], ["#b45309", "Da inoltrare"], ["#1d3f7a", "Ricevuta"], ["#1d6b3a", "Presa in carico"], ["#8a5a00", "Non di comp."]].map(([c, t]) => el("span", {}, el("i", { style: "background:" + c }), t))))),
      el("section", { class: "ev-listcard" }, el("div", { class: "ev-lh" }, el("h3", { id: "ev-list-t" }, es ? "Criticità simulate" : "Criticità aperte"), filtBox), listBox, azioni,
        el("p", { class: "hint ev-nota" }, "Più segnalazioni non rendono automaticamente «corroborata» una criticità. Al cittadino si mostra «presa in carico» solo dopo la conferma dell'ente.")),
      detBox);
    A(w, corpo);
    mapEv = e.id;
    GEO.whenVisible(mapDiv, () => {
      if (!window.L) return;
      map = L.map(mapDiv, { scrollWheelZoom: !isM() }).setView(MAPPA.centro, MAPPA.zoom); GEO.tiles(map); if (typeof confiniSu === "function") try { confiniSu(map); } catch (e) { } strato = L.layerGroup().addTo(map);
      setTimeout(() => map && map.invalidateSize(), 200); marcatori();
    });
    parti();
  }
  function parti() {
    if (!D.attivo) return disegna();
    const crs = D.criticita, e = D.attivo, es = esE(e);
    const n = (f) => crs.filter(f).length;
    const tile = (num, lab, tono) => el("div", { class: "ev-t " + (tono || "") }, el("b", {}, String(num)), el("span", {}, lab));
    kpiBox.innerHTML = "";
    A(kpiBox, tile(crs.length, es ? "Criticità simulate" : "Criticità aperte"), tile(crs.reduce((a, c) => a + (c.n || 1), 0), "Segnalazioni ricevute"),
      tile(n(nonLetta), ente() ? "Da leggere" : "Non lette", "acc"), tile(n(c => c.trasmissione === "Presa in carico dall'ente"), "Prese in carico dall'ente", "ok"), tile(n(c => c.trasmissione === "Non di competenza"), "Non di competenza", "gold"));
    presBox.innerHTML = "";
    if (ente()) A(presBox, el("div", { class: "ev-card ev-pres-b" }, svgI("scudo", 18), el("span", {}, el("b", {}, es ? "Esercitazione" : "Accesso limitato"),
      el("small", {}, es ? "Le criticità sono simulate: segna ricevuta e presa in carico come in un evento vero, servono a misurare i tempi. Nessun intervento reale viene attivato." : "Vedi solo le criticità degli eventi aperti. Nomi, e-mail e telefoni dei cittadini non sono visibili: se servono, chiedili al referente del Comitato.")),
      chip("Ogni accesso è registrato", "")));
    else {
      const att = e.presidio === "Attivo";
      A(presBox, el("div", { class: "ev-card ev-pres-b" },
        el("button", { type: "button", class: "ev-sw" + (att ? " on" : ""), role: "switch", "aria-checked": att ? "true" : "false", "aria-label": "Presidio del Comitato",
          onclick: () => agisci("evt_presidio", { id: e.id, presidio: att ? "Non presidiato" : "Attivo" }, att ? "Presidio segnato come non presidiato." : "Presidio attivo.").then(() => parti()) }, el("i")),
        el("span", {}, el("b", {}, (es ? "Presidio di prova: " : "Presidio del Comitato: ") + (e.presidio || "").toLowerCase()),
          el("small", {}, es ? "Non visibile ai cittadini · nessun avviso pubblico" : "Visibile ai cittadini nell'App" + (e.messaggio ? " · «" + e.messaggio + "»" : ""))),
        el("span", { class: "sp" }),
        es ? chip("Telegram: «[ESERCITAZIONE]»", "ok") : chip("Avviso Telegram al presidio", "ok"),
        e.partecipanti && e.partecipanti.ente ? chip((es ? "Ente in prova" : "Ente collegato") + (e.partecipanti.ente_nome ? ": " + e.partecipanti.ente_nome : ""), "info") : chip("Senza ente", "")));
    }
    filtBox.innerHTML = "";
    if (n(nonLetta) || filtro === "nonlette") A(filtBox, el("button", { type: "button", class: "ev-f-nl" + (filtro === "nonlette" ? " on" : ""), "aria-pressed": filtro === "nonlette" ? "true" : "false",
      title: filtro === "nonlette" ? "Mostra tutte" : "Mostra solo le non lette", onclick: () => { filtro = filtro === "nonlette" ? "tutte" : "nonlette"; parti(); } }, (ente() ? "Da leggere: " : "Non lette: ") + n(nonLetta)));
    const viste = crs.filter(c => filtro === "nonlette" ? nonLetta(c) : filtro === "dapresa" ? !/Presa in carico|Non di competenza/.test(c.trasmissione) : true)
      .sort((a, b) => (nonLetta(b) - nonLetta(a)) || String(b.inserita).localeCompare(String(a.inserita)));
    listBox.innerHTML = "";
    if (!viste.length) A(listBox, el("p", { class: "hint" }, crs.length ? "Nessuna criticità con questo filtro." : es ? "Ancora nessuna segnalazione simulata." : "Ancora nessuna criticità per questo evento."));
    const CAT_T = (k) => /allag|acqua/i.test(k) ? "info" : /frana|smott|materiale/i.test(k) ? "gold" : /albero|ostacolo/i.test(k) ? "" : /energia|acqua|comunic/i.test(k) ? "info" : "";
    const corta = (k) => String(k || "").replace(/ di strada o spazio pubblico| in prossimità di edifici|, smottamento o materiale sulla strada|, ramo o ostacolo caduto| a strada, muro o infrastruttura| a una località interrotto| di energia elettrica| di acqua o comunicazioni/i, "");
    const fa = (iso) => { if (!iso) return ""; const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 1 ? "ora" : m < 60 ? m + " min fa" : m < 1440 ? Math.floor(m / 60) + " h fa" : gm(iso); };
    const ultimaDi = (c) => { const st = c.storico || []; return st.length ? st[st.length - 1].t : c.inserita; };
    viste.forEach(c => { const sig = c.simulata ? "ESE" : "CRT", av = nonLetta(c) ? "#8b1e1e" : COL(c);
      A(listBox, el("button", { type: "button", class: "ev-c" + (sel === c.id ? " sel" : "") + (nonLetta(c) ? " nl" : ""), onclick: () => scegli(c.id), "aria-label": c.id + " " + (c.titolo || c.categoria) + (nonLetta(c) ? ", non letta" : "") },
        el("span", { class: "ev-c-h" }, el("span", { class: "ev-av", style: "background:" + av }, sig),
          el("span", { class: "ev-c-m" }, el("b", {}, c.id), el("small", {}, c.inserita_da && (c.n || 1) === 1 && c.fonte !== "Cittadini" ? "inserita dal Direttivo" : (c.n || 1) + ((c.n || 1) === 1 ? " segnalazione" : " segnalazioni") + " · ultima " + fa(ultimaDi(c)))),
          chip(corta(c.categoria) || "Altro", CAT_T(c.categoria || ""))),
        el("span", { class: "ev-c-t" }, c.titolo || c.categoria),
        c.pda ? el("span", { class: "ev-c-pda" }, svgI("pin", 13), "Punto di attenzione " + c.pda + (c.luogo ? " · " + c.luogo : "")) : c.luogo ? el("span", { class: "ev-c-luo" }, svgI("pin", 13), c.luogo) : null,
        el("span", { class: "ev-c-q" }, el("span", {}, el("small", {}, "Qualità"), chip(String(c.qualita || "").replace(" dal segnalante", "").replace(" da altre fonti", "").replace(" dall'ente", ""), TONO_QUAL[c.qualita])),
          el("span", {}, el("small", {}, "Trasmissione"), chip(c.trasmissione, TONO_TRAS[c.trasmissione])), el("span", {}, el("small", {}, "Situazione"), chip(c.situazione, TONO_SIT[c.situazione]))),
        el("span", { class: "ev-c-q1" }, [String(c.qualita || "").replace(" dal segnalante", "").replace(" da altre fonti", "").toLowerCase(), String(c.trasmissione || "").toLowerCase(), String(c.situazione || "").toLowerCase()].filter(Boolean).join(" · ").replace(/^./, x => x.toUpperCase())),
        c.fonte === "Cittadini" || c.n_foto ? el("small", { class: "ev-c-d" }, c.fonte === "Cittadini" ? chip("Cittadini", "info") : null, c.n_foto ? el("span", { class: "ev-fn" }, svgI("foto", 13), String(c.n_foto)) : null) : null)); });
    const lt = document.getElementById("ev-list-t"); if (lt) lt.textContent = (es ? "Criticità simulate" : "Criticità aperte") + " (" + crs.length + ")";
    if (sel && !crs.some(c => c.id === sel)) sel = "";
    dettaglio();
    marcatori();
    aggiornaBarra();
  }
  function marcatori() {
    if (!map || !strato || !D.attivo) return;
    strato.clearLayers(); const pts = [];
    D.criticita.forEach(c => { const p = posOf(c); if (!p) return; pts.push([p.lat, p.lng]);
      L.marker([p.lat, p.lng], { icon: GEO.pin(COL(c), corto(c.id)), title: c.id + " – " + (c.titolo || c.categoria), riseOnHover: true, zIndexOffset: sel === c.id ? 1000 : 0 }).on("click", () => scegli(c.id)).addTo(strato); });
    if (primoFit && pts.length) { map.fitBounds(L.latLngBounds(pts).pad(0.25), { maxZoom: 16 }); primoFit = false; }
  }
  async function scegli(id) {
    sel = id; const c = D.criticita.find(x => x.id === id);
    parti();
    if (isM()) setTimeout(() => detBox.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    if (c && nonLetta(c)) { try { await api("cr_letta", { id }); c[ente() ? "letta_ente" : "letta_dir"] = new Date().toISOString(); parti(); G.dopo(); } catch (e) { } }
    const p = c && posOf(c); if (p && map) map.panTo([p.lat, p.lng]);
  }
  function dettaglio() {
    detBox.innerHTML = "";
    const c = D.criticita.find(x => x.id === sel);
    if (corpo) corpo.classList.toggle("has-sel", !!c);
    if (c) A(detBox, el("button", { type: "button", class: "ev-back", onclick: () => { sel = ""; parti(); } }, "← Torna all'elenco"));
    if (!c) { detBox.className = "ev-det ev-card vuoto"; A(detBox, el("p", { class: "hint" }, "Seleziona una criticità dall'elenco o dalla mappa per vedere i dettagli" + (ente() ? " e aggiornare lo stato per il Comitato." : ", cambiarne lo stato o preparare la scheda di inoltro."))); return; }
    detBox.className = "ev-det ev-card";
    const p = posOf(c), riga = (k, v, cls) => v ? el("div", { class: "ev-kv" }, el("span", {}, k), el("b", { class: cls || "" }, v)) : null;
    A(detBox, el("div", { class: "ev-c-h" }, el("b", { class: "ev-cod" }, c.id), nonLetta(c) ? chip("Non letta", "acc") : null, c.simulata ? chip("SIMULATA", "gold") : null, el("span", { class: "sp" }), el("small", {}, (c.n || 1) + (c.n === 1 ? " segnalazione" : " segnalazioni"))),
      el("h2", {}, c.titolo || c.categoria),
      el("div", { class: "ev-kvs" }, riga("Categoria", c.categoria), riga("Luogo", [c.luogo, p ? GEO.fmt(p) : ""].filter(Boolean).join(" · ")), riga("Ultima osservazione", quando(c.osservata)),
        riga("Evoluzione", c.evoluzione, c.evoluzione === "In aumento" ? "red" : c.evoluzione === "In diminuzione" ? "green" : ""), riga("Qualità", c.qualita), riga("Fonte", c.fonte === "Cittadini" ? "Cittadini (App Cittadino)" : c.fonte), riga("Trasmissione", c.trasmissione), riga("Situazione", c.situazione)),
      c.descrizione ? el("p", { class: "ev-desc" }, c.descrizione) : null,
      p ? el("a", { class: "link small", href: GEO.osm(p), target: "_blank", rel: "noopener" }, "Apri il punto in OpenStreetMap") : null,
      boxFoto(c), ente() ? null : boxFonti(c));
    if (ente()) {
      A(detBox, el("p", { class: "ev-priv" }, "🔒 Nomi, e-mail e telefoni dei segnalanti non sono visibili all'ente. Per un contatto rivolgersi al referente del Comitato."));
      const nota = el("textarea", { rows: 2, id: "ev_nota_ente", placeholder: "Nota per il Comitato (facoltativa): es. «Squadra inviata, strada chiusa al km 1»" });
      const manda = async (stato) => { const r = await agisci("cr_ente", { id: c.id, stato, nota: nota.value }, stato ? "Stato aggiornato per il Comitato." : "Nota inviata al Comitato."); if (r) parti(); };
      A(detBox, el("div", { class: "lab" }, "Aggiorna lo stato per il Comitato"),
        el("div", { class: "ev-ente-b" }, el("button", { type: "button", class: "btn info-o" + (c.ricevuta_ente ? " fatto" : ""), onclick: () => manda("ricevuta") }, "Ricevuta"),
          el("button", { type: "button", class: "btn ok" + (c.presa ? " fatto" : ""), onclick: () => manda("presa") }, "Presa in carico"),
          el("button", { type: "button", class: "btn gold-o" + (c.trasmissione === "Non di competenza" ? " fatto" : ""), onclick: () => manda("non_competenza") }, "Non di competenza")),
        nota, el("div", { class: "ev-btns" }, el("button", { type: "button", class: "btn small", onclick: () => manda("") }, "Invia solo la nota")),
        el("p", { class: "hint" }, esE(D.attivo) ? "Esercitazione: i cambi di stato servono a misurare i tempi di risposta. Nessun intervento reale viene attivato." : "Il Comitato riceve subito l'avviso. Non puoi modificare né eliminare le criticità."));
    } else {
      const sl = (lab, k, lista) => el("label", { class: "ev-f" }, el("span", { class: "lab" }, lab), el("select", { "data-k": k }, lista.map(x => el("option", { value: x, selected: c[k] === x }, x))));
      const ni = el("textarea", { rows: 2, placeholder: "Nota interna del Direttivo (l'ente non la vede)" });
      const ne = el("textarea", { rows: 2, placeholder: "Nota per l'ente (la vede l'operatore dell'ente)" });
      const sels = el("div", { class: "ev-sels" }, sl("Qualità", "qualita", D.qualita), sl("Trasmissione", "trasmissione", D.trasmissione), sl("Situazione", "situazione", D.situazione));
      const salva = async (extra) => {
        const b = { id: c.id, ...extra }; sels.querySelectorAll("select").forEach(s => b[s.dataset.k] = s.value);
        if (ni.value.trim()) b.nota = ni.value; if (ne.value.trim()) b.nota_ente = ne.value;
        const r = await agisci("cr_aggiorna", b, extra && extra.urgente ? "Avviso «Da segnalare subito» inviato al gruppo Telegram." : "Criticità aggiornata."); if (r) parti();
      };
      A(detBox, sels, ni, ne,
        el("div", { class: "ev-btns" }, el("button", { type: "button", class: "btn primary", onclick: () => salva() }, "Salva"), el("button", { type: "button", class: "btn small", onclick: () => salva({ piu: 1 }) }, "+1 segnalazione")),
        el("div", { class: "ev-btns" }, el("button", { type: "button", class: "btn acc2", onclick: () => schedaInoltro(c) }, "Scheda di inoltro", svgI("send", 16)),
          el("button", { type: "button", class: "btn danger", onclick: () => { if (confirm("Inviare subito l'avviso «Da segnalare subito» al gruppo Telegram del presidio?")) salva({ urgente: true }); } }, "Da segnalare subito", svgI("allerta", 16))),
        (c.note_int || []).length ? el("div", { class: "ev-note" }, el("div", { class: "lab" }, "Note interne"), c.note_int.slice().reverse().map(x => el("p", {}, el("small", {}, quando(x.t) + " · " + x.chi), x.testo))) : null);
    }
    if ((c.note_ente || []).length) A(detBox, el("div", { class: "ev-note" }, el("div", { class: "lab" }, "Note con l'ente"), c.note_ente.slice().reverse().map(x => el("p", { class: x.ente ? "da-ente" : "" }, el("small", {}, quando(x.t) + " · " + (x.ente ? x.chi + " (ente)" : ente() ? "Comitato" : x.chi)), x.testo))));
    A(detBox, el("details", { class: "ev-storia" }, el("summary", {}, "Cronologia (" + (c.storico || []).length + ")"), (c.storico || []).slice().reverse().map(s => el("p", {}, el("small", {}, quando(s.t) + " · " + s.chi), s.testo))));
  }
  /* foto inviate dai cittadini (2.6.0): si caricano solo a richiesta; per l'ente ogni visione è registrata */
  const FOTO = {};
  function boxFoto(c) {
    if (!c.n_foto) return null;
    const box = el("div", { class: "ev-foto" });
    const mostra = (lst) => { box.innerHTML = ""; A(box, el("div", { class: "lab" }, "Foto (" + lst.length + ")"), el("div", { class: "ev-foto-g" }, lst.map((f, i) => {
      const src = "data:" + (f.mime || "image/jpeg") + ";base64," + f.b64;
      return el("button", { type: "button", class: "ev-foto-t", "aria-label": "Ingrandisci la foto " + (i + 1), onclick: () => ingrandisci(src) }, el("img", { src, alt: "Foto " + (i + 1) + " della criticità " + c.id }));
    })), ente() ? el("p", { class: "hint" }, "Le foto non devono ritrarre persone. La visione è registrata nel Registro attività del Comitato.") : null); };
    if (FOTO[c.id] && FOTO[c.id].n === c.n_foto) { mostra(FOTO[c.id].l); return box; }
    A(box, el("button", { type: "button", class: "btn small", id: "ev_foto_b", onclick: async (ev) => {
      ev.target.disabled = true; ev.target.textContent = "Carico le foto…";
      try { const r = await api("cr_foto", { id: c.id }, 60000); FOTO[c.id] = { n: c.n_foto, l: r.foto || [] }; mostra(FOTO[c.id].l); }
      catch (e) { toast(e.message, "warn"); ev.target.disabled = false; ev.target.textContent = "Mostra le foto (" + c.n_foto + ")"; }
    } }, svgI("foto", 16), "Mostra le foto (" + c.n_foto + ")"));
    return box;
  }
  function ingrandisci(src) {
    const o = el("div", { class: "ev-lb", role: "dialog", "aria-modal": "true", "aria-label": "Foto ingrandita", onclick: () => o.remove() }, el("img", { src, alt: "Foto ingrandita" }), el("button", { type: "button", class: "btn", onclick: () => o.remove() }, "Chiudi"));
    document.body.append(o); o.querySelector("button").focus();
    const k = (e) => { if (e.key === "Escape") { o.remove(); document.removeEventListener("keydown", k); } }; document.addEventListener("keydown", k);
  }
  /* chi ha segnalato con l'App Cittadino: solo Direttivo, con nome e recapito (consultazione registrata) */
  function boxFonti(c) {
    if (c.fonte !== "Cittadini") return null;
    const box = el("div", { class: "ev-fonti" });
    A(box, el("button", { type: "button", class: "btn small", onclick: async (ev) => {
      ev.target.disabled = true;
      try {
        const r = await api("cr_fonti", { id: c.id }, 60000); box.innerHTML = "";
        A(box, el("div", { class: "lab" }, "Segnalazioni dei cittadini (" + r.fonti.length + ")"),
          r.fonti.length ? r.fonti.slice().reverse().map(f => el("div", { class: "ev-fonte" },
            el("div", { class: "ev-c-h" }, el("b", {}, f.nome), el("span", { class: "sp" }), el("small", {}, f.ricevuta)),
            el("small", {}, [f.contatto, f.come === "riferito" ? "riferita da altri" : "vista di persona", f.evoluzione, f.foto ? f.foto + " foto" : ""].filter(Boolean).join(" · ")),
            f.descrizione ? el("p", {}, f.descrizione) : null))
          : el("p", { class: "hint" }, "Nessuna segnalazione trovata."),
          el("p", { class: "hint" }, "Nomi e recapiti sono riservati al Direttivo: non vanno inoltrati all'ente. La consultazione è registrata."));
      } catch (e) { toast(e.message, "warn"); ev.target.disabled = false; }
    } }, "Chi ha segnalato (" + (c.n || 1) + ")"));
    return box;
  }
  function schedaInoltro(c) {
    const e = D.attivo, p = posOf(c);
    const testo = [(esE(e) ? "[ESERCITAZIONE] " : "") + "[" + c.id + "] " + (c.titolo || c.categoria), "",
      "Evento: " + e.id + " – " + e.titolo, "Categoria: " + c.categoria, "Luogo: " + (c.luogo || "—") + (p ? " (coordinate " + GEO.fmt(p) + " – " + GEO.osm(p) + ")" : ""),
      "Ultima osservazione: " + gmh(c.osservata), "Descrizione: " + (c.descrizione || "—"), "Evoluzione: " + c.evoluzione, "Segnalazioni: " + (c.n || 1) + " · Qualità: " + c.qualita + " · Situazione: " + c.situazione, "",
      "Referente del Comitato: " + ((S.settings.operatore || {}).nome || "") + " – " + (MARCHIO.nome || "Comitato"),
      "Nella risposta lasciare il codice [" + c.id + "] nell'oggetto."].join("\n");
    const ta = el("textarea", { rows: 14, readonly: true, class: "ev-scheda" }, testo);
    const close = () => bg.remove();
    const bg = el("div", { class: "sheet-bg", onclick: (ev) => { if (ev.target === bg) close(); } }, el("div", { class: "sheet ev-sheet", role: "dialog", "aria-label": "Scheda di inoltro" },
      el("h3", {}, "Scheda di inoltro · " + c.id), el("p", { class: "hint" }, "Testo pronto da copiare o da inviare per e-mail all'ente competente. Non servono lettera né PDF."), ta,
      el("div", { class: "ev-btns" },
        el("button", { type: "button", class: "btn primary", onclick: async () => { try { await navigator.clipboard.writeText(testo); toast("Scheda copiata.", "ok"); } catch (x) { ta.select(); document.execCommand("copy"); toast("Scheda copiata.", "ok"); } } }, "Copia il testo"),
        el("a", { class: "btn", href: "mailto:?subject=" + encodeURIComponent((esE(e) ? "[ESERCITAZIONE] " : "") + "[" + c.id + "] " + (c.titolo || c.categoria)) + "&body=" + encodeURIComponent(testo) }, "Apri nell'e-mail"),
        el("button", { type: "button", class: "btn", onclick: async () => { const r = await agisci("cr_aggiorna", { id: c.id, trasmissione: "Inoltrata" }, "Segnata come inoltrata."); if (r) { close(); parti(); } } }, "Segna come inoltrata"),
        el("button", { type: "button", class: "btn ghost", onclick: close }, "Chiudi"))));
    A(document.body, bg);
  }
  function nuovaCriticita() {
    const es = esE(D.attivo), st = { values: { posizione: null, categoria: D.categorie[0], evoluzione: "Non so", n: 1 } };
    const close = () => bg.remove();
    const cat = el("select", { id: "cr_cat", onchange: e => st.values.categoria = e.target.value }, D.categorie.map(c => el("option", { value: c }, c)));
    const tit = el("input", { type: "text", id: "cr_tit", maxlength: 140, placeholder: "Es. Albero caduto sulla strada comunale" });
    const luo = el("input", { type: "text", id: "cr_luogo", maxlength: 200, placeholder: "Via, civico o località" });
    const des = el("textarea", { rows: 3, id: "cr_desc", placeholder: "Cosa si vede, da quando, se ci sono rischi" });
    const evo = el("select", { id: "cr_evo" }, D.evoluzioni.map(c => el("option", { value: c, selected: c === "Non so" }, c)));
    const num = el("input", { type: "number", min: 1, max: 99, value: 1, id: "cr_n" });
    const urg = el("input", { type: "checkbox", id: "cr_urg" });
    const geo = UI.renderField({ id: "posizione", t: "geo", label: "Punto sulla mappa", hint: "Facoltativo: il punto rappresenta la criticità, non chi la segnala." }, st);
    const f = (lab, x) => el("label", { class: "ev-f" }, el("span", { class: "lab" }, lab), x);
    const salva = el("button", { type: "button", class: "btn " + (es ? "ese" : "primary"), id: "cr_salva", onclick: async () => {
      salva.disabled = true;
      const r = await agisci("cr_nuova", { urgente: urg.checked, criticita: { categoria: cat.value, titolo: tit.value || cat.value, luogo: luo.value, pos: st.values.posizione, descrizione: des.value, evoluzione: evo.value, n: +num.value || 1 } },
        (es ? "Segnalazione simulata inserita." : "Criticità inserita.") + (urg.checked ? " Avviso Telegram inviato." : ""));
      salva.disabled = false; if (r) { close(); sel = r.criticita.id; parti(); }
    } }, es ? "Inserisci la segnalazione simulata" : "Inserisci la criticità");
    const bg = el("div", { class: "sheet-bg" }, el("div", { class: "sheet ev-sheet", role: "dialog", "aria-label": "Nuova criticità" },
      el("h3", {}, es ? "Segnalazione simulata" : "Nuova criticità"), es ? el("p", { class: "hint" }, "Codice ESE-…: resta nell'esercitazione e non entra nelle criticità reali.") : el("p", { class: "hint" }, "Se ci sono persone in pericolo chiama subito il 112: il Comitato non è un servizio di soccorso."),
      f("Tipo di criticità", cat), f("Descrizione breve", tit), f("Luogo", luo), geo, f("Descrizione", des), el("div", { class: "ev-row" }, f("Evoluzione", evo), f("Segnalazioni", num)),
      el("label", { class: "ev-chk" }, urg, el("span", {}, el("b", {}, "Da segnalare subito"), el("small", {}, "Avviso al gruppo Telegram del presidio"))),
      el("div", { class: "ev-btns end" }, el("button", { type: "button", class: "btn ghost", onclick: close }, "Annulla"), salva)));
    A(document.body, bg); tit.focus();
  }
  async function chiudi(e) {
    const es = esE(e);
    if (!confirm(es ? "Terminare l'esercitazione " + e.id + "?\nSi apre il rapporto finale con i tempi." : "Chiudere l'evento " + e.id + " «" + e.titolo + "»?\nIl canale criticità si chiude e i cittadini non vedono più l'evento.")) return;
    const r = await agisci("evt_chiudi", { id: e.id }, es ? "Esercitazione terminata." : "Evento chiuso.");
    if (r) { sel = ""; if (es) { rapId = e.id; modo = "rapporto"; } else modo = ""; G.renderHome(); }
  }

  /* ------------------------------------------------------------ rapporto (CR 04) */
  async function vistaRapporto(w) {
    A(w, el("p", { class: "muted" }, "Carico il rapporto…"));
    let r; try { r = await api("evt_rapporto", { id: rapId }, 60000); } catch (e) { w.innerHTML = ""; A(w, el("p", { class: "box warnbox" }, e.message), el("button", { type: "button", class: "btn", onclick: () => { modo = ""; disegna(); } }, "Torna agli eventi")); return; }
    w.innerHTML = "";
    const e = r.evento, es = esE(e), M = r.rapporto.medie || {}, canc = (e.rapporto || {}).cancellata || r.rapporto.cancellata;
    A(w, testata([[es ? "Esercitazione" : "Evento reale", es ? "gold" : ""], "Zona di allertamento " + (e.zona || "B"), ["Terminata", "acc"]], (es ? "Rapporto · " : "Riepilogo · ") + e.titolo,
      (es ? "Esercitazione del " : "Evento del ") + gm(e.inizio) + " · " + hm(e.inizio) + "–" + hm(e.chiuso_il) + " · " + (e.parte === "Ente" ? "aperto dall'ente" : "aperto dal Comitato") + " · " + (M.segnalazioni || 0) + " segnalazioni in " + (M.criticita || 0) + " criticità",
      el("button", { type: "button", class: "btn ghost", onclick: () => { modo = ""; disegna(); } }, "Torna agli eventi")));
    const tile = (num, lab, tono) => el("div", { class: "ev-t " + tono }, el("b", {}, num), el("span", {}, lab));
    A(w, el("div", { class: "ev-kpi" }, tile(fraMin(M.letta), "media · prima lettura del Direttivo", "info"), tile(fraMin(M.ricevuta), "media · ricevuta dall'ente", "info"),
      tile(fraMin(M.presa), "media · presa in carico dall'ente", "ok"), tile(String(M.tardive || 0), "non lette entro 10 min", "acc")));
    const righe = (r.rapporto.righe || []);
    const pa = e.partecipanti || {}, crsR = r.criticita || [];
    const daCit = crsR.filter(c => c.fonte === "Cittadini").length;
    const voce = (t, v, ok) => el("li", { class: ok === false ? "no" : "" }, el("span", {}, t), el("b", {}, v));
    A(w, el("div", { class: "ev-rp2" },
      el("section", { class: "ev-card" }, el("h3", {}, "Chi ha partecipato"), el("ul", { class: "ev-rp-l" },
        voce("Direttivo del Comitato", "presidio " + String(e.presidio || "—").toLowerCase()),
        voce("Ente", pa.ente ? (pa.ente_nome || "collegato") : "non collegato", !!pa.ente),
        voce("Volontari dell'Albo", pa.volontari ? "coinvolti" : "non coinvolti", !!pa.volontari),
        es ? null : voce("Cittadini (App Cittadino)", daCit ? daCit + (daCit === 1 ? " criticità" : " criticità") : "nessuna segnalazione", !!daCit))),
      es ? el("section", { class: "ev-card" }, el("h3", {}, "Copione"), el("ul", { class: "ev-rp-l" },
        voce("Segnalazioni simulate previste", String(e.copione_n || 0)), voce("Arrivate durante la prova", canc ? "—" : String(e.copione_fatti || 0)),
        canc ? null : voce("Inserite a mano dal Direttivo", String(Math.max(0, (M.criticita || 0) - (e.copione_fatti || 0))))),
        el("p", { class: "hint" }, "Le pratiche simulate hanno codici ESE e non compaiono mai ai cittadini."))
      : el("section", { class: "ev-card" }, el("h3", {}, "Esito"), el("ul", { class: "ev-rp-l" },
        voce("Criticità", String(M.criticita || 0)), voce("Segnalazioni ricevute", String(M.segnalazioni || 0)),
        voce("Prese in carico dall'ente", String(righe.filter(x => x.presa !== null).length)), voce("Non di competenza", String(righe.filter(x => /competenza/i.test(x.esito || "")).length))))));
    const csv = () => {
      const q = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"', mi = (x) => x === null || x === undefined ? "" : String(Math.round(x * 10) / 10).replace(".", ",");
      const t = [["Codice", "Criticità", "Luogo", "Inserita", "Letta (min)", "Ricevuta ente (min)", "Presa in carico (min)", "Esito"].map(q).join(";")]
        .concat(righe.map(x => [x.id, x.titolo, x.luogo, x.inserita ? new Date(x.inserita).toLocaleString("it-IT") : "", mi(x.letta), mi(x.ricevuta), mi(x.presa), x.esito].map(q).join(";"))).join("\r\n");
      const a = el("a", { href: URL.createObjectURL(new Blob(["\ufeff" + t], { type: "text/csv;charset=utf-8" })), download: e.id + "-tempi.csv" }); document.body.append(a); a.click(); a.remove();
    };
    const card = el("section", { class: "ev-card" }, el("h3", {}, "Tempi per criticità"),
      righe.length ? el("div", { class: "tbl-wrap" }, el("table", { class: "tbl ev-tab" }, el("thead", {}, el("tr", {}, ["Codice", "Criticità", "Inserita", "Letta", "Ricevuta ente", "Presa in carico", "Esito"].map(t => el("th", {}, t)))),
        el("tbody", {}, righe.map(x => el("tr", {}, el("td", { class: "mono" }, x.id), el("td", {}, [x.titolo, x.luogo].filter(Boolean).join(" · ")), el("td", {}, hm(x.inserita)),
          el("td", { class: x.letta === null || x.letta > 10 ? "red" : "" }, x.letta === null ? "mai" : (x.letta < 1 ? "" : "+") + fraMin(x.letta)), el("td", {}, x.ricevuta === null ? "—" : (x.ricevuta < 1 ? "" : "+") + fraMin(x.ricevuta)), el("td", {}, x.presa === null ? "—" : (x.presa < 1 ? "" : "+") + fraMin(x.presa)), el("td", {}, x.esito))))))
        : el("p", { class: "hint" }, "Nessuna criticità in questo evento."),
      canc ? el("p", { class: "hint" }, "Pratiche di prova cancellate il " + gmh(canc) + ": restano solo questi tempi.") : null);
    const stampa = () => {
      const h = "<!DOCTYPE html><html lang=it><head><meta charset=utf-8><title>Rapporto " + e.id + "</title><style>body{font:13px Arial,sans-serif;margin:24px;color:#1f1f1f}h1{font-size:20px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:5px 7px;text-align:left}th{background:#f3f1ee}.k{display:flex;gap:12px;margin:12px 0}.k div{border:1px solid #ddd;border-radius:8px;padding:8px 12px}</style></head><body>" +
        "<p>" + esc(MARCHIO.nome || "Comitato") + " · " + (es ? "Rapporto di esercitazione" : "Riepilogo evento") + "</p><h1>" + esc(e.id + " – " + e.titolo) + "</h1><p>" + esc(gmh(e.inizio) + " – " + gmh(e.chiuso_il) + " · aperto da " + e.aperto_da + (e.parte === "Ente" ? " (ente)" : "") + " · chiuso da " + (e.chiuso_da || "")) + "</p>" +
        "<div class=k><div>Prima lettura media: <b>" + fraMin(M.letta) + "</b></div><div>Ricevuta dall'ente: <b>" + fraMin(M.ricevuta) + "</b></div><div>Presa in carico: <b>" + fraMin(M.presa) + "</b></div><div>Non lette entro 10 min: <b>" + (M.tardive || 0) + "</b></div></div>" +
        "<table><tr><th>Codice</th><th>Criticità</th><th>Inserita</th><th>Letta</th><th>Ricevuta ente</th><th>Presa in carico</th><th>Esito</th></tr>" + righe.map(x => "<tr><td>" + esc(x.id) + "</td><td>" + esc([x.titolo, x.luogo].filter(Boolean).join(" · ")) + "</td><td>" + hm(x.inserita) + "</td><td>" + (x.letta === null ? "mai" : (x.letta < 1 ? "" : "+") + fraMin(x.letta)) + "</td><td>" + (x.ricevuta === null ? "—" : (x.ricevuta < 1 ? "" : "+") + fraMin(x.ricevuta)) + "</td><td>" + (x.presa === null ? "—" : (x.presa < 1 ? "" : "+") + fraMin(x.presa)) + "</td><td>" + esc(x.esito) + "</td></tr>").join("") + "</table>" +
        "<p style='margin-top:18px;color:#666'>Generato dal Gestionale del Comitato il " + new Date().toLocaleString("it-IT") + "</p><script>print()</script></body></html>";
      const wnd = window.open("", "_blank"); if (wnd) { wnd.document.write(h); wnd.document.close(); } else toast("Il browser ha bloccato la finestra di stampa.", "warn");
    };
    A(w, card, el("div", { class: "ev-btns end" },
      es && !canc && D.coordinatore ? el("button", { type: "button", class: "btn danger-ghost", onclick: async () => { if (!confirm("Cancellare definitivamente le criticità simulate di " + e.id + "? Resta solo il rapporto con i tempi.")) return; const x = await agisci("ese_cancella", { id: e.id }, "Pratiche di prova cancellate."); if (x) disegna(); } }, "Cancella le pratiche di prova") : null,
      righe.length ? el("button", { type: "button", class: "btn ghost", onclick: csv }, "Esporta i tempi (CSV)") : null,
      el("button", { type: "button", class: "btn primary", onclick: stampa }, es ? "Scarica il rapporto (PDF)" : "Stampa il riepilogo (PDF)")));
  }
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  return { render, avvia, carica, aggiornaBarra, nonLette, get dati() { return D; }, reset() { D = null; modo = ""; sel = ""; aggiornaBarra(); } };
}

;/* ---------------- QR (codifica byte, correzione M), sul telefono: nessun dato esce dall'app ----------------
   Riduzione dell'algoritmo pubblico di Project Nayuki (licenza MIT). */
const QR = (() => {
  const ECC = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28];
  const BLK = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49];
  const raw = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
  const dataCw = (v) => Math.floor(raw(v) / 8) - ECC[v] * BLK[v];
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 0xFF; };
  const divisor = (d) => { const r = new Array(d).fill(0); r[d - 1] = 1; let root = 1; for (let i = 0; i < d; i++) { for (let j = 0; j < r.length; j++) { r[j] = mul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = mul(root, 0x02); } return r; };
  const remainder = (data, div) => { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => r[i] ^= mul(c, f)); } return r; };
  const align = (v) => { if (v === 1) return []; const n = Math.floor(v / 7) + 2, step = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, out = [6]; for (let p = v * 4 + 10; out.length < n; p -= step) out.splice(1, 0, p); return out; };
  function make(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text)));
    let v = 1; for (; v <= 40; v++) { const cc = v < 10 ? 8 : 16; if (4 + cc + bytes.length * 8 <= dataCw(v) * 8) break; }
    if (v > 40) throw new Error("Testo troppo lungo per il QR");
    const bits = []; const put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => put(b, 8));
    const cap = dataCw(v) * 8; put(0, Math.min(4, cap - bits.length)); put(0, (8 - bits.length % 8) % 8);
    for (let p = 0xEC; bits.length < cap; p ^= 0xEC ^ 0x11) put(p, 8);
    const dat = []; for (let i = 0; i < bits.length; i += 8) dat.push(bits.slice(i, i + 8).reduce((a, b) => a << 1 | b, 0));
    const nb = BLK[v], ec = ECC[v], rw = Math.floor(raw(v) / 8), ns = nb - rw % nb, sl = Math.floor(rw / nb), dv = divisor(ec), blocks = [];
    for (let i = 0, k = 0; i < nb; i++) { const d = dat.slice(k, k + sl - ec + (i < ns ? 0 : 1)); k += d.length; const e = remainder(d, dv); if (i < ns) d.push(0); blocks.push(d.concat(e)); }
    const all = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== sl - ec || j >= ns) all.push(b[i]); });
    const S = v * 4 + 17, m = [...Array(S)].map(() => new Array(S).fill(false)), fn = [...Array(S)].map(() => new Array(S).fill(false));
    const set = (x, y, d) => { m[y][x] = d; fn[y][x] = true; };
    for (let i = 0; i < S; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const finder = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), xx = x + dx, yy = y + dy; if (xx >= 0 && xx < S && yy >= 0 && yy < S) set(xx, yy, d !== 2 && d !== 4); } };
    finder(3, 3); finder(S - 4, 3); finder(3, S - 4);
    const ap = align(v), na = ap.length;
    for (let i = 0; i < na; i++) for (let j = 0; j < na; j++) { if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ap[i] + dx, ap[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
    const fmt = (mask) => { const d = (0 << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((d << 10) | r) ^ 0x5412;   // livello M = 00
      for (let i = 0; i <= 5; i++) set(8, i, ((b >>> i) & 1) === 1); set(8, 7, ((b >>> 6) & 1) === 1); set(8, 8, ((b >>> 7) & 1) === 1); set(7, 8, ((b >>> 8) & 1) === 1);
      for (let i = 9; i < 15; i++) set(14 - i, 8, ((b >>> i) & 1) === 1);
      for (let i = 0; i < 8; i++) set(S - 1 - i, 8, ((b >>> i) & 1) === 1); for (let i = 8; i < 15; i++) set(8, S - 15 + i, ((b >>> i) & 1) === 1); set(8, S - 8, true); };
    fmt(0);
    if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const bt = ((b >>> i) & 1) === 1, a = S - 11 + i % 3, c = Math.floor(i / 3); set(a, c, bt); set(c, a, bt); } }
    let i = 0;
    for (let right = S - 1; right >= 1; right -= 2) { if (right === 6) right = 5;
      for (let vert = 0; vert < S; vert++) for (let j = 0; j < 2; j++) { const x = right - j, up = ((right + 1) & 2) === 0, y = up ? S - 1 - vert : vert;
        if (!fn[y][x] && i < all.length * 8) { m[y][x] = ((all[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; } } }
    const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x, y) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
    const applica = (k) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (!fn[y][x] && MASK[k](x, y) === 0) m[y][x] = !m[y][x]; };
    const penalita = () => { let p = 0;
      const linee = (get) => { for (let a = 0; a < S; a++) { let run = 1; for (let b = 1; b <= S; b++) { if (b < S && get(a, b) === get(a, b - 1)) run++; else { if (run >= 5) p += run - 2; run = 1; } }
        for (let b = 0; b + 10 < S + 4; b++) { const seq = [1, 0, 1, 1, 1, 0, 1].map(Boolean); const w = (k) => k < 0 || k >= S ? false : get(a, k);
          let ok = true; for (let k = 0; k < 7; k++) if (w(b + k) !== seq[k]) { ok = false; break; }
          if (ok && ((!w(b - 1) && !w(b - 2) && !w(b - 3) && !w(b - 4)) || (!w(b + 7) && !w(b + 8) && !w(b + 9) && !w(b + 10)))) p += 40; } } };
      linee((a, b) => m[a][b]); linee((a, b) => m[b][a]);
      for (let y = 0; y < S - 1; y++) for (let x = 0; x < S - 1; x++) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3; }
      let dk = 0; m.forEach(r => r.forEach(c => { if (c) dk++; })); p += (Math.ceil(Math.abs(dk * 20 - S * S * 10) / (S * S)) - 1) * 10; return p; };
    let best = 0, min = Infinity;
    for (let k = 0; k < 8; k++) { applica(k); fmt(k); const p = penalita(); if (p < min) { min = p; best = k; } applica(k); }
    applica(best); fmt(best);
    return m;
  }
  function svg(text, px = 6) {
    const m = make(text), S = m.length, q = 4, n = S + q * 2; let d = "";
    m.forEach((r, y) => r.forEach((c, x) => { if (c) d += `M${x + q} ${y + q}h1v1h-1z`; }));
    return `<svg viewBox="0 0 ${n} ${n}" width="${n * px}" height="${n * px}" shape-rendering="crispEdges" role="img" aria-label="Codice QR"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#101623"/></svg>`;
  }
  return { make, svg };
})();
