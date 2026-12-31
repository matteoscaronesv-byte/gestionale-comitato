/*! ver-app:202612311400 */
/* Gestionale 2.9.0 – Aderenti, Albo dei Volontari e Consiglio Direttivo, con le tessere.
   Tutti i componenti vedono gli elenchi; rilascio, invio del codice e revoca solo ai Coordinatori (controllati anche dall'archivio).
   «La mia tessera»: la tessera del Consiglio Direttivo di chi usa il Gestionale, con il QR. */
function creaTessere(G) {
  const { el, toast, api, isCoord, isM, svgI, S, connected, openRecord, ic } = G, apiC = G.apiC || api;
  let D = null, tab = "aderenti", q = "", box = null;
  const TIPO = { aderente: "Tessera aderente", volontario: "Tessera dell'Albo dei Volontari", direttivo: "Tessera del Consiglio Direttivo", esterno: "Tessera Partecipante esterno" };
  const chip = (t, tono) => el("span", { class: "chipx " + (tono || "") }, t);
  const stT = (s) => chip(s, s === "Attiva" ? "ok" : s === "Cancellazione richiesta" ? "warn" : "acc");
  const RUOLO = (r) => /coordinat/i.test(r) ? "COORDINATORE" : /segretar/i.test(r) ? "SEGRETARIO" : /^\s*invitat/i.test(r) ? "INVITATO" : "CONSIGLIERE";

  function foglio(titolo, ...corpo) {
    const close = () => sh.remove();
    const sh = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sh) close(); } }, el("div", { class: "sheet msheet tes-sheet", role: "dialog", "aria-label": titolo },
      el("div", { class: "msheet-h" }, el("b", {}, titolo), el("button", { type: "button", class: "mic-btn", "aria-label": "Chiudi", onclick: close }, ic("close"))), ...corpo));
    document.body.append(sh); return { sh, close };
  }
  /* tessera disegnata (stessa grafica dell'App Cittadino / App Direttivo) */
  function carta(t, conQr) {
    const cls = t.tipo === "aderente" ? "ade" : t.tipo === "volontario" ? "vol" : t.tipo === "esterno" ? "est" : "dir";
    const qr = el("div", { class: "tes-qr" }); if (conQr && t.qr) qr.innerHTML = QR.svg(t.qr, 4);
    const card = el("div", { class: "tes-card " + cls },
      el("div", { class: "tes-h" }, (typeof LOGO_BIANCO !== "undefined" && LOGO_BIANCO) || G.CREST ? el("img", { class: (typeof LOGO_BIANCO !== "undefined" && LOGO_BIANCO) ? "tes-lb" : "", src: (typeof LOGO_BIANCO !== "undefined" && LOGO_BIANCO) || G.CREST, alt: "" }) : null, el("span", {}, String(MARCHIO.etichetta || "Comitato").toUpperCase(), el("small", {}, [String(MARCHIO.breve || "").replace(/^Comitato\s+(Territoriale\s+)?/i, ""), MARCHIO.citta].filter(Boolean).join(" · "))),
        el("span", { class: "tes-k" }, t.tipo === "direttivo" ? RUOLO(t.ruolo) : t.tipo === "aderente" ? "ADERENTE" : t.tipo === "esterno" ? "PARTECIPANTE ESTERNO" : "VOLONTARIO")),
      el("b", { class: "tes-c" }, t.codice), el("span", { class: "tes-n" }, t.nome),
      el("small", {}, [t.tipo === "direttivo" || t.tipo === "esterno" ? t.ruolo : t.zona, (t.tipo === "esterno" ? "Tavoli tematici dal " : t.tipo === "direttivo" ? "in carica dal " : t.tipo === "aderente" ? "aderente dal " : "nell'Albo dal ") + String(t.dal || t.rilasciata || "").slice(0, 10)].filter(Boolean).join(" · ")));
    /* 2.9.9: il QR sta sotto la tessera, in un riquadro bianco, così la tessera conserva le proporzioni di una carta (85,6 × 54 mm) */
    if (!(conQr && t.qr)) return card;
    return el("div", { class: "tes-wrap" }, card, el("div", { class: "tes-qrb" }, qr, el("b", {}, t.codice)));
  }
  async function mia() {
    if (!connected()) { toast("Collegati all'archivio per vedere la tua tessera.", "warn"); return; }
    try {
      const r = await api("tessera_mia"), t = r.tessera;
      if (!t) { foglio("La mia tessera", el("p", {}, "Non hai ancora una tessera del Consiglio Direttivo."), el("p", { class: "hint" }, isCoord() ? "Puoi rilasciarla da «Aderenti, Albo e Direttivo» › «Consiglio Direttivo»." : "La rilasciano i Coordinatori da «Aderenti, Albo e Direttivo».")); return; }
      foglio("La mia tessera", carta(t, true),
        el("p", { class: "hint" }, "Fai inquadrare il QR per farti riconoscere come componente del Direttivo. Il codice si può mostrare a tutti; il codice di attivazione arriva solo per e-mail e serve per l'App Direttivo."),
        el("div", { class: "tes-dl" }, ...[["Intestatario", t.nome], ["Ruolo", t.ruolo], ["In carica dal", t.dal], ["Stato", t.stato], ["Validità", "Fino a fine mandato"]].map(([k, v]) => el("div", {}, el("span", {}, k), el("b", {}, v || "—")))),
        miaChiave());
    } catch (e) { toast(e.message, "warn"); }
  }
  /* 2.9.6 la propria chiave di accesso si vede solo qui, aprendo la tessera, e solo toccando «Mostra» */
  function miaChiave() {
    const k = String(S.settings.key || ""), val = el("b", { id: "mia_key", class: "mono" }, "•••• •••• ••••");
    let vis = false;
    const mostraB = el("button", { type: "button", class: "btn small", id: "mia_key_m", onclick: () => { vis = !vis; val.textContent = vis ? k : "•••• •••• ••••"; mostraB.textContent = vis ? "Nascondi" : "Mostra la chiave di accesso"; } }, "Mostra la chiave di accesso");
    const copia = el("button", { type: "button", class: "btn small", onclick: async () => { try { await navigator.clipboard.writeText(k); toast("Chiave copiata.", "ok"); } catch (e) { toast("Copia non riuscita.", "warn"); } } }, "Copia");
    return k ? el("div", { class: "tes-att" }, el("span", {}, "Chiave di accesso (personale)"), val, el("small", {}, "Serve per entrare nell'App Direttivo e nel Gestionale su un altro telefono o computer. Non mostrarla a nessuno."), el("div", { class: "inrow" }, mostraB, copia)) : null;
  }
  /* verifica: codice scritto a mano o contenuto del QR (anche da lettore QR collegato al PC, che "scrive" il testo) */
  function verifica() {
    const inp = el("input", { type: "text", class: "tes-q", placeholder: "Codice (es. LAV-ABCD-EFGH) o testo del QR", "aria-label": "Codice o QR" });
    const out = el("div", { class: "tes-ver" });
    const vai = async () => {
      const v = inp.value.trim(); if (!v) return; out.innerHTML = ""; out.append(el("p", { class: "muted" }, "Verifica in corso…"));
      try {
        const r = await api("tessera_verifica", { qr: v }), t = r.tessera; out.innerHTML = "";
        const M = { attiva: ["ok", "Tessera valida"], sconosciuta: ["acc", "Codice non trovato nell'archivio"], sigillo: ["acc", "QR non valido: il sigillo non corrisponde (QR alterato o copiato)"], revocata: ["acc", "Tessera revocata"], cancellata: ["acc", "Tessera cancellata"] };
        const [tono, msg] = M[r.esito] || ["acc", "Tessera non valida (" + r.esito + ")"];
        out.append(el("p", {}, chip(msg, tono)));
        if (t) out.append(el("div", { class: "tes-dl" }, ...[["Codice", t.codice], ["Intestatario", t.nome], ["Tipo", TIPO[t.tipo] || t.tipo], ["Ruolo", t.ruolo], ["Rilasciata il", String(t.dal || "").slice(0, 10)], ["Stato", t.stato]].filter(x => x[1]).map(([k, v]) => el("div", {}, el("span", {}, k), el("b", {}, v)))));
      } catch (e) { out.innerHTML = ""; out.append(el("p", { class: "box" }, e.message)); }
    };
    inp.onkeydown = e => { if (e.key === "Enter") vai(); };
    foglio("Verifica una tessera", el("p", { class: "hint" }, "Scrivi il codice stampato sulla tessera oppure leggi il QR con un lettore collegato al computer. Con il QR si controlla anche il sigillo, che impedisce le tessere contraffatte."), inp,
      el("button", { type: "button", class: "btn primary", onclick: vai }, "Verifica"), out);
    setTimeout(() => inp.focus(), 50);
  }
  async function render(col) {
    box = el("div", { class: "tes" }, el("p", { class: "muted" }, "Caricamento…")); col.append(box);
    if (!connected()) { box.innerHTML = ""; box.append(el("p", { class: "box" }, "Collegati all'archivio per vedere aderenti, volontari e tessere.")); return; }
    try { D = await apiC("tessere_elenco"); } catch (e) { box.innerHTML = ""; box.append(el("p", { class: "box" }, e.message)); return; }
    disegna();
  }
  async function ricarica() { try { D = await apiC("tessere_elenco"); AS = null; disegna(); } catch (e) { toast(e.message, "warn"); } }
  function disegna() {
    if (!box) return; box.innerHTML = "";
    const coord = D.puoi, nA = D.aderenti.length, nAt = D.aderenti.filter(x => x.tessera).length, nV = D.albo.length, nVt = D.albo.filter(x => x.tessera).length, nR = D.richieste.length, nE = EST().filter(x => x.stato === "In attesa").length;
    const m = D.mia;
    box.append(el("div", { class: "tes-top" },
      el("button", { type: "button", class: "tes-mia", onclick: mia }, m ? carta(m, false) : el("div", { class: "tes-card dir vuota" }, el("b", {}, "La mia tessera"), el("small", {}, "Non ancora rilasciata")),
        el("span", { class: "tes-mia-l" }, svgI("persone", 16), m ? "La mia tessera · mostra il QR" : "La mia tessera")),
      el("div", { class: "tes-kpi" },
        kpi(nA, "Aderenti", nAt + " con tessera"), kpi(nV, "Albo dei Volontari", nVt + " con tessera · " + D.albo.filter(x => x.minorenne).length + " minorenni"),
        kpi(D.direttivo.length, "Consiglio Direttivo", D.direttivo.filter(x => x.tessera).length + " con tessera"), kpi(nR, "Cancellazioni", "da registrare", nR ? "warn" : ""))));
    const T = [["aderenti", "Aderenti · " + nA], ["albo", "Albo dei Volontari · " + nV], ["esterni", "Partecipanti esterni · " + EST().filter(x => x.stato !== "Non accettata").length + (nE ? " (" + nE + " da decidere)" : "")], ["associazioni", "Associazioni" + (AS ? " · " + AS.associazioni.filter(a => a.stato === "Attiva").length : "")], ["direttivo", "Consiglio Direttivo · " + D.direttivo.length], ["richieste", "Cancellazioni" + (nR ? " · " + nR : "")], ["chiuse", "Tessere chiuse"]].concat(D.puoi ? [["operatori", "Operatori"]] : []);
    box.append(el("div", { class: "cards fchips ptabs", role: "tablist" }, T.map(([k, l]) => el("button", { type: "button", role: "tab", class: "fchip" + (tab === k ? " on" : ""), "aria-selected": tab === k ? "true" : "false", onclick: () => { tab = k; disegna(); } }, l))));
    const cerca = el("input", { type: "search", class: "tes-q", placeholder: "Cerca per nome, codice, pratica o zona", value: q, "aria-label": "Cerca" });
    let t0 = 0; cerca.oninput = () => { clearTimeout(t0); t0 = setTimeout(() => { q = cerca.value.trim().toLowerCase(); disegna(); const n = box.querySelector(".tes-q"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
    box.append(el("div", { class: "tes-qrow" }, cerca,
      coord && AGG[tab] ? el("button", { type: "button", class: "btn small primary", id: "tes-agg", onclick: () => tab === "esterni" ? nuovoEsterno() : aggiungi(tab) }, svgI("piu", 15), AGG[tab]) : null,
      coord && tab === "associazioni" ? el("button", { type: "button", class: "btn small primary", id: "tes-ass", onclick: () => formAss() }, svgI("piu", 15), "Aggiungi un'associazione") : null,
      coord && (tab === "aderenti" || tab === "albo") ? el("button", { type: "button", class: "btn small", id: "tes-imp", onclick: () => importa(tab === "albo" ? "volontario" : "aderente") }, svgI("upload", 15), "Importa da Excel o PDF") : null,
      coord && (tab === "direttivo" || tab === "operatori") ? el("button", { type: "button", class: "btn small primary", id: "tes-op", onclick: () => nuovoOperatore() }, "+ Aggiungi un operatore") : null,
      coord && ["aderenti", "albo", "direttivo"].includes(tab) ? el("button", { type: "button", class: "btn small", id: "tes-contatti", onclick: () => contatti(tab) }, svgI("mail", 15), "Estrai e-mail e cellulari") : null,
      el("button", { type: "button", class: "btn small", onclick: verifica }, "Verifica una tessera")));
    const ok = (x) => !q || JSON.stringify(x).toLowerCase().includes(q);
    if (tab === "aderenti") tabella(["Aderente", "Pratica", "Contatti", "Tessera", ""], D.aderenti.filter(ok).map(x => riga(x, "aderente")), "Nessuna dichiarazione di adesione.");
    else if (tab === "albo") tabella(["Volontario", "Pratica", "Contatti", "Tessera", ""], D.albo.filter(ok).map(x => riga(x, "volontario")), "Nessuna iscrizione all'Albo.");
    else if (tab === "associazioni") tabAssociazioni(ok);
    else if (tab === "esterni") { box.append(el("p", { class: "hint" }, "Esperti e rappresentanti di associazioni che partecipano solo ai Tavoli tematici, su invito del Referente e con funzione consultiva. Chiedono la tessera dall'App Cittadino o con il modulo cartaceo; la rilasciano i Coordinatori. ", el("button", { type: "button", class: "link", id: "tes-est-carta", onclick: () => G.stampaVuoto("esterno") }, "Stampa il modulo vuoto"), "."));
      tabella(["Persona", "Richiesta", "Tavoli", "Tessera", ""], EST().filter(ok).map(rigaEst), "Nessuna richiesta di partecipanti esterni."); }
    else if (tab === "direttivo") { tabella(["Componente", "Ruolo", "Contatti", "Tessera", ""], D.direttivo.filter(ok).map(rigaDir), "Nessun componente attivo.");
      if (G.vaiComponenti) box.append(el("p", { class: "hint" }, "Zone, incarichi e Tavoli di ciascuno: ", el("button", { type: "button", class: "link", id: "tes-vai-comp", onclick: () => G.vaiComponenti() }, "Consiglio Direttivo › Componenti e ruoli"), ". I dati sono gli stessi: una modifica fatta qui si vede anche là.")); }
    else if (tab === "richieste") tabella(["Intestatario", "Tessera", "Richiesta", "", ""], D.richieste.filter(ok).map(rigaRich), "Nessuna richiesta di cancellazione da registrare.");
    else if (tab === "operatori") { operatori(ok); return; }
    else tabella(["Intestatario", "Tessera", "Chiusa il", "Motivo", ""], D.chiuse.filter(ok).map(t => [el("b", {}, t.nome), [el("span", { class: "mono" }, t.codice), " ", stT(t.stato)], t.chiusa || "—", t.motivo || "—", null]), "Nessuna tessera revocata o cancellata.");
    box.append(el("p", { class: "hint" }, coord ? "La tessera si rilascia solo dopo la conferma della pratica (stato «Accettato» o «Inoltrato al Comune / ente»). Il codice di attivazione si vede una sola volta: consegnalo stampato o invialo per e-mail. Le tessere non scadono."
      : "Rilascio, invio del codice e revoca delle tessere spettano ai Coordinatori. Questi elenchi contengono dati personali: usali solo per l'attività del Comitato."));
  }
  const kpi = (n, l, s, tono) => el("div", { class: "tes-k1 " + (tono || "") }, el("b", {}, String(n)), el("span", {}, l), el("small", {}, s));
  function tabella(h, righe, vuoto) {
    if (!righe.length) { box.append(el("p", { class: "muted" }, vuoto)); return; }
    if (isM()) { box.append(el("div", { class: "tes-list" }, righe.map(r => el("div", { class: "tes-row" }, r.filter(c => c != null && c !== "").map(c => el("div", {}, c)))))); return; }
    box.append(el("div", { class: "tbl-wrap" }, el("table", { class: "tbl tes-tbl" }, el("thead", {}, el("tr", {}, h.map(x => el("th", {}, x)))), el("tbody", {}, righe.map(r => el("tr", {}, r.map(c => el("td", {}, c ?? ""))))))));
  }
  function cellaTessera(t) {
    if (!t) return el("span", { class: "muted" }, "—");
    return el("div", { class: "tes-cell" }, el("span", { class: "mono" }, t.codice), stT(t.stato),
      el("small", { class: "muted" }, t.inviata ? "codice inviato il " + t.inviata.slice(0, 10) + (t.attivata ? " · attivata" : "") : "codice non ancora inviato"));
  }
  function azioni(x, tipo) {
    if (!D.puoi) return null;
    const t = x.tessera, b = [];
    if (tipo !== "direttivo" && x.confermata && !x.minorenne && !D.direttivo.some(d => d.nome.toLowerCase() === String(x.nome).toLowerCase()))
      b.push(el("button", { type: "button", class: "btn small", "data-nomina": x.id, title: "Crea l'operatore con nome, e-mail e telefono di questa pratica", onclick: () => nuovoOperatore(null, { nome: x.nome, email: x.email, telefono: x.telefono, rif: x.id }) }, svgI("persone", 15), "Nel Direttivo"));
    if (tipo === "aderente" && !gia(x, D.albo)) b.push(el("button", { type: "button", class: "btn small", "data-inalbo": x.id, title: "Apre l'iscrizione all'Albo già compilata con questi dati", onclick: () => copia(x, "albo") }, svgI("piu", 15), "Nell'Albo"));
    if (tipo === "volontario" && !x.minorenne && !gia(x, D.aderenti)) b.push(el("button", { type: "button", class: "btn small", "data-inade": x.id, title: "Apre la dichiarazione di adesione già compilata con questi dati", onclick: () => copia(x, "adesione") }, svgI("piu", 15), "Tra gli aderenti"));
    b.push(el("button", { type: "button", class: "btn small", "data-mod": x.id || x.nome, title: "Corregge nome, e-mail, telefono e indirizzo. Tessera e chiave non cambiano.", onclick: () => tipo === "direttivo" ? modificaOp(x) : modificaAnag(x, tipo) }, svgI("pen", 15), "Modifica dati"));
    if (!t) b.push(el("button", { type: "button", class: "btn small primary", disabled: tipo === "direttivo" ? null : (x.confermata ? null : "disabled"), title: x.confermata || tipo === "direttivo" ? "" : "Prima conferma la pratica", onclick: () => rilascia(tipo, tipo === "direttivo" ? x.nome : x.id, x) }, "Rilascia la tessera"));
    else {
      if (tipo === "direttivo" && x.ruoloCambiato) b.push(el("button", { type: "button", class: "btn small primary", onclick: () => rilascia(tipo, x.nome, x) }, "Nuova tessera (ruolo cambiato)"));
      if (t.stato === "Attiva") b.push(el("button", { type: "button", class: "btn small", onclick: () => invia(t, x.email) }, svgI("mail", 15), t.inviata ? "Invia di nuovo" : "Invia il codice"));
      b.push(el("button", { type: "button", class: "btn small", onclick: () => mostra(t) }, "Vedi"));
      if (tipo === "direttivo" && x.riga) b.push(el("button", { type: "button", class: "btn small", "data-chiave": x.nome, onclick: () => inoltraChiave(x) }, svgI("send", 15), "Chiave e codice"));
      b.push(el("button", { type: "button", class: "link small", onclick: () => revoca(t) }, "Revoca"));
    }
    return el("div", { class: "tes-az" }, ...b);
  }
  function riga(x, tipo) {
    return [el("div", {}, el("b", {}, x.nome), x.minorenne ? [" ", chip("Minorenne", "warn")] : null, el("small", { class: "muted", style: "display:block" }, x.zona || x.comune || "")),
      el("div", {}, el("button", { type: "button", class: "link mono", onclick: () => openRecord(x.id) }, x.id), " ", el("span", { class: "st st-" + String(x.stato).replace(/[^A-Za-z]+/g, "-").replace(/-$/, "") }, x.stato),
        el("small", { class: "muted", style: "display:block" }, "dal " + String(x.ricevuto || "").slice(0, 10) + (x.attivita ? " · " + x.attivita : ""))),
      el("div", { class: "small" }, x.email || "—", el("br"), x.telefono || ""),
      cellaTessera(x.tessera), azioni(x, tipo)];
  }
  /* 2.10.2 ruoli del Consiglio: gli invitati partecipano ai lavori ma non votano e non contano per il numero legale */
  const RUOLI_OP = [["Componente", "Componente"], ["Consigliere", "Consigliere"], ["Consigliera", "Consigliera"], ["Segretario", "Segretario"], ["Segretaria", "Segretaria"], ["Coordinatore", "Coordinatore"], ["Coordinatrice", "Coordinatrice"],
    ["Invitato", "Invitato al Consiglio (partecipa, non vota)"], ["Invitata", "Invitata al Consiglio (partecipa, non vota)"]];
  function rigaDir(x) {
    return [el("b", {}, x.nome), el("div", {}, x.ruolo, x.invitato ? [" ", chip("Non vota", "")] : null, x.ruoloCambiato ? [" ", chip("Ruolo cambiato", "warn")] : null), el("div", { class: "small" }, x.email || el("span", { class: "muted" }, "manca nel foglio Operatori"), x.telefono ? [el("br"), x.telefono] : null), cellaTessera(x.tessera), azioni(x, "direttivo")];
  }
  function rigaRich(t) {
    return [el("b", {}, t.nome), el("div", {}, el("span", { class: "mono" }, t.codice), " ", stT(t.stato)), el("small", {}, t.motivo || ""),
      el("button", { type: "button", class: "link", onclick: () => openRecord(t.rif) }, "Apri " + t.rif),
      D.puoi ? el("button", { type: "button", class: "btn small primary", onclick: () => registra(t) }, "Registra la cancellazione") : null];
  }
  /* 2.13 partecipanti esterni ai Tavoli tematici */
  const EST = () => D.esterni || [];
  const nomeTav = (id) => ((S.tavoli || []).find(t => t.id === id) || {}).nome || id;
  function rigaEst(x) {
    const at = x.stato === "In attesa";
    return [el("div", {}, el("b", {}, x.nome), el("small", { class: "muted", style: "display:block" }, [x.ente, x.qualifica].filter(Boolean).join(" · "))),
      el("div", {}, el("span", { class: "mono" }, x.id), " ", chip(x.stato, at ? "warn" : x.stato === "Accettata" ? "ok" : "acc"), el("small", { class: "muted", style: "display:block" }, [String(x.ricevuto || "").slice(0, 10), x.origine, x.email].filter(Boolean).join(" · ") + (x.telefono ? " · " + x.telefono : "")), x.motivo ? el("small", { style: "display:block" }, "«" + x.motivo + "»") : null,
        (x.allegati || []).length ? el("div", {}, ...x.allegati.map((a, i) => el("button", { type: "button", class: "link small", onclick: () => vediFoglio(a) }, "Foglio firmato" + (x.allegati.length > 1 ? " " + (i + 1) : "")))) : null),
      (x.tavoli || []).map(nomeTav).join(", ") || (at ? "Nessuna preferenza" : "Nessun Tavolo: solo progetti in cui è invitato"), x.tessera ? cellaTessera(x.tessera) : "",
      !D.puoi ? null : el("div", { class: "tes-az" }, at ? el("button", { type: "button", class: "btn small primary", "data-est": x.id, onclick: () => decidiEst(x) }, "Esamina la richiesta") : null,
        x.tessera && x.tessera.stato === "Attiva" ? [el("button", { type: "button", class: "btn small", onclick: () => invia(x.tessera, x.email) }, svgI("mail", 15), x.tessera.inviata ? "Invia di nuovo" : "Invia il codice"), el("button", { type: "button", class: "btn small", onclick: () => mostra(x.tessera) }, "Vedi"), el("button", { type: "button", class: "btn small", "data-est-tav": x.id, onclick: () => cambiaTavoli(x) }, (x.tavoli || []).length ? "Cambia i Tavoli" : "Scegli i Tavoli"), el("button", { type: "button", class: "link small", onclick: () => revoca(x.tessera) }, "Revoca")]
          : x.stato === "Accettata" && !x.tessera ? el("button", { type: "button", class: "btn small", onclick: () => rilascia("esterno", x.id, x) }, "Rilascia di nuovo la tessera") : null)];
  }
  /* ---------------- 2.27 associazioni: un profilo con le sue persone; in un Tavolo o in un progetto si mette l'associazione intera ---------------- */
  let AS = null;
  async function caricaAss(poi) { try { const r = await apiC("ass_elenco"); const n = JSON.stringify(r), c = JSON.stringify(AS); AS = r; if (n !== c && poi) poi(); } catch (e) { toast(e.message, "warn"); } }
  function tabAssociazioni(ok) {
    box.append(el("p", { class: "hint" }, "Registra l'associazione e aggiungi le sue persone: ognuna ha la propria tessera. L'associazione intera si mette in un Tavolo da qui o dalla scheda del Tavolo, in un singolo progetto dalla pagina del progetto («Esterni»)."));
    if (!AS) { box.append(el("p", { class: "muted" }, "Caricamento…")); caricaAss(disegna); return; }
    const L = AS.associazioni.filter(ok), V = L.filter(a => a.stato === "Attiva"), C = L.filter(a => a.stato !== "Attiva");
    if (!L.length) { box.append(el("div", { class: "ass-v" }, el("b", {}, q ? "Nessuna associazione trovata" : "Nessuna associazione registrata"), el("p", { class: "hint" }, q ? "Prova con un altro nome." : D.puoi ? "Comincia con «Aggiungi un'associazione», poi inserisci le persone." : "Le registrano i Coordinatori."))); return; }
    box.append(el("div", { class: "ass-g" }, V.map(schedaAss)));
    if (C.length) box.append(el("p", { class: "hint" }, "Profili chiusi: " + C.map(a => a.nome).join(", ") + "."));
  }
  function schedaAss(a) {
    const P = a.persone, senza = P.filter(p => !p.tessera).length;
    return el("article", { class: "ass-c", "data-ass": a.id }, el("header", {}, el("div", {}, el("h3", {}, a.nome), a.scopo ? el("p", {}, a.scopo) : null), D.puoi ? el("button", { type: "button", class: "btn small", "data-ass-mod": a.id, onclick: () => formAss(a) }, svgI("pen", 15), "Modifica") : null),
      el("dl", { class: "ass-d" }, ...[["Referente", a.referente], ["Contatti", [a.email, a.telefono].filter(Boolean).join(" · ")], ["Tavoli", a.tavoli.map(nomeTav).join(", ") || "Nessuno"], ["Progetti", a.progetti.length ? a.progetti.length + (a.progetti.length === 1 ? " progetto" : " progetti") : ""]].filter(r => r[1]).flatMap(([k, v]) => [el("dt", {}, k), el("dd", {}, v)])),
      el("div", { class: "ass-p" }, el("b", {}, "Persone · " + P.length), P.length ? el("ul", {}, P.map(p => el("li", {}, el("span", {}, p.nome, p.ruolo ? el("small", {}, p.ruolo) : null), p.tessera ? chip("Tessera attiva", "ok") : chip(p.stato === "In attesa" ? "Da decidere" : "Senza tessera", "warn"),
        D.puoi ? el("button", { type: "button", class: "link small", "aria-label": "Togli " + p.nome + " dall'associazione", onclick: () => togliPersona(a, p) }, "Togli") : null))) : el("p", { class: "hint" }, "Aggiungi le persone che partecipano per l'associazione.")),
      senza && P.length ? el("p", { class: "hint" }, "Senza tessera la persona non entra nell'App Cittadino: rilasciala da «Partecipanti esterni».") : null,
      D.puoi ? el("div", { class: "inrow" }, el("button", { type: "button", class: "btn small primary", "data-ass-per": a.id, onclick: () => personaAss(a) }, svgI("piu", 15), "Aggiungi una persona"), el("button", { type: "button", class: "btn small", "data-ass-tav": a.id, onclick: () => tavoliAss(a) }, "Scegli i Tavoli"), el("button", { type: "button", class: "link small", onclick: () => chiudiAss(a) }, "Chiudi il profilo")) : null);
  }
  const rifaiAss = async () => { AS = null; await ricarica(); };
  function formAss(a) {
    const x = a || {}, cp = (k, l, t, o) => { const i = el("input", { type: t || "text", id: "as-" + k, maxlength: "120", value: x[k] || "", autocomplete: "off", ...(o || {}) }); return el("div", { class: "field" }, el("label", { class: "lab", for: "as-" + k }, l), i); }, v = (k) => document.getElementById("as-" + k).value.trim();
    const f = foglio(a ? "Modifica l'associazione" : "Aggiungi un'associazione", cp("nome", "Nome dell'associazione"), cp("scopo", "Di che cosa si occupa", "text", { maxlength: "300" }), el("div", { class: "ne-g" }, cp("referente", "Referente dell'associazione"), cp("email", "E-mail dell'associazione", "email"), cp("telefono", "Telefono", "tel")), cp("nota", "Nota interna", "text", { maxlength: "300" }),
      el("p", { class: "hint" }, "I contatti li vedono solo Coordinatori, Segretario, Referenti e vice dei Tavoli."), el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "as-ok", onclick: async (e) => { const b = e.currentTarget; if (v("nome").length < 2) { toast("Scrivi il nome dell'associazione.", "warn"); document.getElementById("as-nome").focus(); return; } b.disabled = true;
        try { await api("ass_salva", { associazione: { id: x.id, nome: v("nome"), scopo: v("scopo"), referente: v("referente"), email: v("email"), telefono: v("telefono"), nota: v("nota") } }); f.close(); toast(a ? "Salvato." : "Associazione registrata: ora aggiungi le persone.", "ok"); rifaiAss(); } catch (y) { b.disabled = false; toast(y.message, "warn"); } } }, a ? "Salva" : "Registra"), el("button", { type: "button", class: "btn", onclick: () => f.close() }, "Annulla")));
  }
  function personaAss(a) {
    const L = EST().filter(e => !e.ass && e.stato !== "Non accettata").map(e => ({ ...e, da: e.ente || e.qualifica }));
    const f = foglio("Persona di «" + a.nome + "»", el("button", { type: "button", class: "btn primary", id: "as-nuova", onclick: () => { f.close(); nuovoEsterno({ ass: a, dopo: () => { AS = null; } }); } }, svgI("pen", 16), "Nuova persona"),
      el("p", { class: "lab agg-t" }, "Oppure collega chi è già tra i partecipanti esterni"), persone(L, async (x) => { if (!confirm("Collegare " + x.nome + " a «" + a.nome + "»?" + (a.tavoli.length ? " Entra anche nei Tavoli dell'associazione." : ""))) return; try { await api("ass_persone", { id: a.id, aggiungi: [x.id] }); f.close(); toast("Persona collegata.", "ok"); rifaiAss(); } catch (e) { toast(e.message, "warn"); } }, "Nessun partecipante esterno da collegare."));
  }
  async function togliPersona(a, p) {
    if (!confirm("Togliere " + p.nome + " da «" + a.nome + "»? Esce dai Tavoli e dai progetti in cui partecipa con l'associazione. La sua tessera resta valida: se non serve più, revocala da «Partecipanti esterni».")) return;
    try { await api("ass_persone", { id: a.id, togli: [p.id] }); toast("Fatto.", "ok"); rifaiAss(); } catch (e) { toast(e.message, "warn"); }
  }
  async function tavoliAss(a) {
    let T = []; try { T = (await apiC("tavoli_list")).tavoli.filter(t => t.stato === "Attivo" || a.tavoli.includes(t.id)); } catch (e) { toast(e.message, "warn"); return; }
    const ck = T.map(t => el("label", { class: "opt single" }, el("input", { type: "checkbox", value: t.id, checked: a.tavoli.includes(t.id) ? "checked" : null }), " " + t.nome + (t.referente ? " (Referente " + t.referente + ")" : "")));
    const f = foglio("Tavoli di «" + a.nome + "»", el("p", { class: "hint" }, "Entrano tutte le persone dell'associazione con la tessera, anche quelle che aggiungi dopo. Per un solo progetto non serve scegliere un Tavolo: invitala dalla pagina del progetto."), el("div", { class: "field" }, ...(ck.length ? ck : [el("p", { class: "hint" }, "Nessun Tavolo attivo.")])),
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "as-tav-ok", onclick: async (e) => { const b = e.currentTarget; b.disabled = true; try { await api("ass_tavoli", { id: a.id, tavoli: ck.map(l => l.querySelector("input")).filter(i => i.checked).map(i => i.value) }); f.close(); toast("Tavoli aggiornati.", "ok"); rifaiAss(); } catch (y) { b.disabled = false; toast(y.message, "warn"); } } }, "Salva"), el("button", { type: "button", class: "btn", onclick: () => f.close() }, "Annulla")));
  }
  async function chiudiAss(a) {
    if (!confirm("Chiudere il profilo di «" + a.nome + "»? L'associazione esce da Tavoli e progetti. Le tessere delle persone restano valide finché non le revochi.")) return;
    try { await api("ass_chiudi", { id: a.id }); toast("Profilo chiuso.", "ok"); rifaiAss(); } catch (e) { toast(e.message, "warn"); }
  }
  async function cambiaTavoli(x) {
    let T = []; try { T = (await apiC("tavoli_list")).tavoli.filter(t => t.stato !== "Chiuso"); } catch (e) { toast(e.message, "warn"); return; }
    const ck = T.map(t => el("label", { class: "opt single" }, el("input", { type: "checkbox", value: t.id, checked: (x.tavoli || []).includes(t.id) ? "checked" : null }), " " + t.nome + (t.referente ? " (Referente " + t.referente + ")" : "")));
    const f = foglio("Tavoli di " + x.nome, el("p", { class: "hint" }, "Entra nei Tavoli scelti ed esce dagli altri. Il Referente e i componenti lo vedono subito nell'elenco del Tavolo."), el("div", { class: "field" }, ...ck),
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "est-tav-ok", onclick: async (e) => { const b = e.currentTarget, N = ck.map(l => l.querySelector("input")).filter(i => i.checked).map(i => i.value);
        b.disabled = true;
        try { await api("esterno_tavoli", { id: x.id, tavoli: N }); f.close(); toast("Tavoli aggiornati.", "ok"); ricarica(); } catch (y) { b.disabled = false; toast(y.message, "warn"); } } }, "Salva"), el("button", { type: "button", class: "btn", onclick: () => f.close() }, "Annulla")));
  }
  /* ---------------- 2.14 aggiungere persone: da zero o riprendendo i dati da un altro elenco ---------------- */
  const AGG = { aderenti: "Aggiungi un aderente", albo: "Aggiungi un volontario", esterni: "Aggiungi un partecipante esterno" };
  const CARTACEO = "Cartaceo / punto di ascolto", nz = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
  const gia = (x, L) => (L || []).some(y => nz(y.nome) === nz(x.nome) && (!x.email || !y.email || x.email.toLowerCase() === y.email.toLowerCase()));
  async function vediFoglio(a) { const w = window.open("", "_blank"); try { const r = (await api("file", { fileId: a.file }, 90000)).file, b = atob(r.b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([u], { type: /^(image\/(png|jpeg|webp)|application\/pdf)$/.test(r.mime) ? r.mime : "application/octet-stream" })); if (w) w.location = url; else location.href = url; } catch (e) { if (w) w.close(); toast(e.message, "warn"); } }
  /* elenco con ricerca: serve a prendere una persona da aderenti o Albo */
  function persone(L, scegli, vuoto) {
    const inp = el("input", { type: "search", class: "agg-q", placeholder: "Cerca per nome, e-mail o zona", "aria-label": "Cerca una persona" }), out = el("div", { class: "agg-l" });
    const dis = () => { const t = inp.value.trim().toLowerCase(), F = L.filter(x => !t || [x.nome, x.email, x.zona, x.comune].join(" ").toLowerCase().includes(t)); out.innerHTML = "";
      F.slice(0, 40).forEach(x => out.append(el("button", { type: "button", class: "agg-p", "data-pers": x.id, onclick: () => scegli(x) }, el("span", {}, el("b", {}, x.nome), el("small", {}, [x.da, x.zona || x.comune, x.email].filter(Boolean).join(" · "))), ic("chevron_right"))));
      if (!F.length) out.append(el("p", { class: "hint" }, L.length ? "Nessuna persona trovata." : vuoto)); else if (F.length > 40) out.append(el("p", { class: "hint" }, "Altre " + (F.length - 40) + ": scrivi il nome per trovarle.")); };
    inp.oninput = dis; dis(); return el("div", { class: "agg" }, inp, out);
  }
  function aggiungi(k) {
    const alb = k === "albo", L = (alb ? D.aderenti : D.albo).filter(x => !gia(x, alb ? D.albo : D.aderenti) && (alb || !x.minorenne));
    const f = foglio(AGG[k], el("button", { type: "button", class: "btn primary", id: "agg-zero", onclick: () => { f.close(); G.openNew(alb ? "albo" : "adesione", CARTACEO); } }, svgI("pen", 16), "Compila da zero"),
      el("p", { class: "lab agg-t" }, alb ? "Oppure prendi i dati da un aderente" : "Oppure prendi i dati da un volontario dell'Albo"), persone(L, (x) => { f.close(); copia(x, alb ? "albo" : "adesione"); }, alb ? "Tutti gli aderenti sono già nell'Albo." : "Tutti i volontari maggiorenni sono già aderenti."),
      el("p", { class: "hint" }, (alb ? "Si apre l'iscrizione all'Albo" : "Si apre la dichiarazione di adesione") + " con nome e contatti già scritti: completa i campi che mancano e allega il modulo firmato. " + (alb ? "" : "L'adesione è una dichiarazione personale: serve la firma di chi aderisce. ") + "La tessera si rilascia dopo la conferma della pratica."));
  }
  async function copia(x, verso) {
    let v = {}; try { v = ((await api("get", { id: x.id })).record || {}).values || {}; } catch (e) { toast(e.message, "warn"); return; }
    const zone = typeof ZONE !== "undefined" ? ZONE : [], z = typeof v.zona === "string" ? v.zona : x.zona, p = { nome: v.nome || x.nome1 || "", cognome: v.cognome || x.cognome || "", nascita: v.nascita || "", email: v.email || x.email || "" };
    if (verso === "albo") { p.cellulare = v.telefono || x.telefono || ""; if (zone.includes(z)) p.zona = z; p.legame = { sel: ["Sono già aderente al Comitato"], other: "" }; }
    else p.telefono = v.cellulare || x.telefono || "";
    toast("Dati ripresi da " + x.id + ": completa e fai firmare il modulo.", "ok"); G.openNew(verso, CARTACEO, false, p, "da" + x.id);
  }
  /* partecipante esterno: stessi campi della richiesta dell'App Cittadino, anche da modulo cartaceo firmato */
  async function nuovoEsterno(opz) {
    opz = opz || {}; let T = [];
    try { if (!D) D = await apiC("tessere_elenco"); T = (await apiC("tavoli_list")).tavoli.filter(t => t.stato === "Attivo"); } catch (e) { toast(e.message, "warn"); return; }
    const ass = opz.ass || null; let PJ = []; if (!ass && D.puoi) try { PJ = (await api("prg_list", { tavolo: "" })).progetti.filter(p => !["Concluso", "Non approvato"].includes(p.fase)); } catch (e) { }
    const solo = el("select", { id: "ne-prg" }, el("option", { value: "" }, "Nessun progetto in particolare"), PJ.map(p => el("option", { value: p.id }, p.titolo + (p.tavoli[0] ? " (" + p.tavoli[0].nome + ")" : ""))));
    const coord = !!D.puoi, A = []; let rif = ""; const a = new Uint8Array(12); crypto.getRandomValues(a); const token = "E" + Array.from(a, b => b.toString(16).padStart(2, "0")).join("");
    const cp = (k, l, t, req, ph) => { const i = el("input", { type: t, id: "ne-" + k, maxlength: "120", placeholder: ph || "", autocomplete: "off" }); return el("div", { class: "field" }, el("label", { class: "lab", for: "ne-" + k }, l, req ? el("span", { class: "req" }, " *") : null), i); };
    const ck = T.map(t => el("label", { class: "opt single" }, el("input", { type: "checkbox", value: t.id }), " " + t.nome + (t.referente ? " (Referente " + t.referente + ")" : "")));
    const mot = el("textarea", { id: "ne-motivo", rows: 2, maxlength: 800 }), inf = el("input", { type: "checkbox", id: "ne-inf" }), sub = el("input", { type: "checkbox", id: "ne-sub", checked: coord ? "checked" : null });
    const fl = el("div", { class: "ne-f" }), fi = el("input", { type: "file", accept: "image/*,application/pdf", multiple: "multiple", id: "ne-file", style: "display:none", onchange: async () => { for (const x of fi.files) { if (x.size > 8 * 1048576) { toast(x.name + ": massimo 8 MB per file.", "warn"); continue; } if (A.length >= 6) break; A.push({ name: x.name, mime: x.type, title: "Modulo firmato " + (A.length + 1), b64: UI.bytesToB64(new Uint8Array(await x.arrayBuffer())) }); } fi.value = ""; disF(); } });
    const disF = () => { fl.innerHTML = ""; A.forEach((x, i) => fl.append(el("span", { class: "chipx" }, x.name + " ", el("button", { type: "button", class: "link small", "aria-label": "Togli " + x.name, onclick: () => { A.splice(i, 1); disF(); } }, "Togli")))); };
    const da = el("div", { class: "ne-da" }), V = (k) => document.querySelector("#ne-" + k);
    const leggiMod = async (r) => { if (!connected()) return; toast("Leggo il modulo…", "ok"); try { const t = (await api("ocr_testo", { mime: "application/pdf", b64: r.pdf(), nome: "modulo" }, 180000)).testo, v = SCANNER.leggi(t, ["nome", "cognome", "email", "telefono", "ente", "qualifica", "motivo"]).valori; let n = 0;
      Object.keys(v).forEach(k => { const i = V(k); if (i && !i.value.trim()) { i.value = v[k]; i.closest(".field").classList.add("scr-letto"); n++; } }); toast(n ? n + " voci lette: controllale con il foglio." : "Nessuna voce riconosciuta: scrivile a mano.", n ? "ok" : "warn"); } catch (e) { toast("Lettura non riuscita: " + e.message, "warn"); } };
    const scelto = (x) => { rif = x.id; const p = String(x.nome).trim().split(/\s+/); V("nome").value = x.nome1 || p.slice(0, -1).join(" "); V("cognome").value = x.cognome || p[p.length - 1]; V("email").value = x.email || ""; V("telefono").value = String(x.telefono || "").replace(/^'/, "");
      da.innerHTML = ""; da.append(el("p", { class: "box" }, "Dati ripresi da ", el("b", {}, x.nome), " (" + x.id + "). ", el("button", { type: "button", class: "link", onclick: () => { rif = ""; ["nome", "cognome", "email", "telefono"].forEach(k => { V(k).value = ""; }); daElenco(); } }, "Annulla"))); V("ente").focus(); };
    const L = D.albo.map(x => ({ ...x, da: "Albo" })).concat(D.aderenti.map(x => ({ ...x, da: "Aderente" }))).filter(x => !EST().some(e => e.stato !== "Non accettata" && nz(e.nome) === nz(x.nome))).filter((x, i, M) => M.findIndex(y => nz(y.nome) === nz(x.nome)) === i);
    const daElenco = () => { da.innerHTML = ""; da.append(el("button", { type: "button", class: "btn small", id: "ne-elenco", onclick: () => { da.innerHTML = ""; da.append(persone(L, scelto, "Nessuna persona negli elenchi."), el("button", { type: "button", class: "link", onclick: daElenco }, "Scrivi i dati a mano")); da.querySelector("input").focus(); } }, svgI("persone", 15), "Prendi i dati da Albo o aderenti")); };
    const manda = async (e) => {
      const g = (k) => V(k).value.trim(), ko = (m, k) => { toast(m, "warn"); if (k) V(k).focus(); }, tav = ck.map(l => l.querySelector("input")).filter(i => i.checked).map(i => i.value), subito = coord && sub.checked;
      if (g("nome").length < 2) return ko("Scrivi il nome.", "nome"); if (g("cognome").length < 2) return ko("Scrivi il cognome.", "cognome");
      if (g("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g("email"))) return ko("L'indirizzo e-mail non è valido.", "email"); if (!g("email") && !g("telefono")) return ko("Scrivi almeno un recapito: e-mail o telefono.", "email");
      if (!g("ente") && !g("qualifica")) return ko("Scrivi l'ente o l'associazione, oppure la competenza.", "ente"); if (subito && !tav.length && !ass && !solo.value) return ko("Scegli almeno un Tavolo oppure un progetto.");
      if (!coord && !A.length) return ko("Allega la foto o la scansione del modulo firmato."); if (!inf.checked) return ko("Conferma che la persona ha letto l'informativa.", "inf");
      const r0 = { nome: g("nome"), cognome: g("cognome"), email: g("email"), telefono: g("telefono"), ente: g("ente"), qualifica: g("qualifica"), motivo: mot.value.trim(), tavoli: tav, consenso: true, ass: ass ? ass.id : "" };
      const b = e.currentTarget; b.disabled = true; b.textContent = "Salvataggio…";
      try {
        const r = coord ? await api("esterno_nuovo", { richiesta: r0, accetta: subito, rif, atts: A, token, progetto: subito && !ass ? solo.value : "", al_posto: opz.da ? { tavolo: opz.da.tavolo, nome: opz.da.nome } : undefined }, 180000) : await api("create", { payload: { type: "esterno", values: r0, atts: A, token }, origine: CARTACEO }, 180000);
        f.close(); if (r.tessera) consegna(r, r0.email); else toast("Registrato: " + r.id + (coord ? ". Lo trovi tra i partecipanti esterni." : ". Decidono i Coordinatori."), "ok");
        if (box && box.isConnected) { tab = ass ? "associazioni" : "esterni"; ricarica(); } else D = null; if (opz.dopo) opz.dopo();
      } catch (x) { b.disabled = false; b.textContent = etich(); toast(x.message, "warn"); } };
    const etich = () => coord ? (sub.checked ? "Aggiungi e rilascia la tessera" : "Aggiungi tra le richieste") : "Invia ai Coordinatori", ok = el("button", { type: "button", class: "btn primary", id: "ne-ok", onclick: manda }, etich()); sub.onchange = () => { ok.textContent = etich(); };
    daElenco();
    const f = foglio(ass ? "Nuova persona di «" + ass.nome + "»" : opz.carta ? "Modulo cartaceo: partecipante esterno" : AGG.esterni, el("p", { class: "hint" }, "Esperti e rappresentanti di associazioni: partecipano solo ai Tavoli tematici, su invito del Referente e con funzione consultiva."), da,
      el("div", { class: "ne-g" }, cp("nome", "Nome", "text", true), cp("cognome", "Cognome", "text", true), cp("email", "E-mail", "email", false, "Serve per inviare il codice della tessera"), cp("telefono", "Telefono", "tel"), cp("ente", "Ente o associazione", "text"), cp("qualifica", "Competenza o professione", "text", false, "es. agronomo, insegnante, ingegnere")),
      ass ? el("p", { class: "box" }, ass.tavoli.length ? "Entra nei Tavoli dell'associazione: " + ass.tavoli.map(nomeTav).join(", ") + "." : "L'associazione non è ancora in un Tavolo: la persona vedrà i progetti in cui l'associazione è invitata.") : el("div", { class: "field" }, el("span", { class: "lab" }, "A quali Tavoli partecipa"), ...(ck.length ? ck : [el("p", { class: "hint" }, "Nessun Tavolo attivo.")])), !ass && PJ.length ? el("div", { class: "field" }, el("label", { class: "lab", for: "ne-prg" }, "Oppure solo in un progetto"), solo, el("p", { class: "hint" }, "Senza scegliere un Tavolo la persona vede solo questo progetto, le date delle riunioni e i resoconti.")) : null, el("div", { class: "field" }, el("label", { class: "lab", for: "ne-motivo" }, "Perché partecipa"), mot),
      el("div", { class: "field" }, el("span", { class: "lab" }, "Modulo firmato", coord ? " (consigliato)" : el("span", { class: "req" }, " *")), fl, el("div", { class: "inrow" }, el("button", { type: "button", class: "btn small", id: "ne-scan", onclick: () => SCANNER.apri({ titolo: "Scansiona il modulo", max: 6 - A.length, fatto: (r) => { r.pagine.forEach(p => A.push({ name: "modulo_" + (A.length + 1) + ".jpg", mime: "image/jpeg", title: "Modulo firmato " + (A.length + 1), b64: p.url.split(",")[1] })); disF(); leggiMod(r); } }) }, svgI("foto", 15), "Scansiona"), el("button", { type: "button", class: "btn small", onclick: () => fi.click() }, svgI("upload", 15), "Allega foto o PDF"), el("button", { type: "button", class: "link", onclick: () => G.stampaVuoto("esterno") }, "Stampa il modulo vuoto")), fi),
      el("label", { class: "opt single" }, inf, " La persona ha letto l'informativa sui dati personali e ha accettato di partecipare"), coord ? el("label", { class: "opt single" }, sub, " Accogli subito e rilascia la tessera (sentito il Referente)") : null, ok);
    if (opz.da) { const d = opz.da, p = String(d.nome || "").trim().split(/\s+/), c = String(d.contatto || "").trim(); da.innerHTML = ""; da.append(el("p", { class: "box" }, "Dati ripresi dal Tavolo: controllali e completa quelli che mancano."));
      V("nome").value = p.length > 1 ? p.slice(0, -1).join(" ") : p[0] || ""; V("cognome").value = p.length > 1 ? p[p.length - 1] : ""; V("ente").value = d.ente || ""; if (/@/.test(c)) V("email").value = c; else if (/\d{5}/.test(c.replace(/\D/g, ""))) V("telefono").value = c;
      ck.forEach(l => { const i = l.querySelector("input"); i.checked = i.value === d.tavolo; }); }
    if (ass) { V("ente").value = ass.nome; V("ente").readOnly = true; V("nome").focus(); }
  }
  function consegna(r, email) {
    const g = foglio("Tessera rilasciata", carta(r.tessera, false), el("div", { class: "tes-att" }, el("span", {}, "Codice di attivazione"), el("b", {}, r.attivazione), el("small", {}, "Si vede solo ora. Vale una volta e collega la tessera a un solo telefono.")),
      email ? el("button", { type: "button", class: "btn primary", onclick: () => { g.close(); invia(r.tessera, email); } }, svgI("mail", 16), "Invia per e-mail a " + email) : el("p", { class: "hint" }, "Manca l'e-mail: stampa la ricevuta e consegnala a mano."),
      el("button", { type: "button", class: "btn", onclick: () => stampa(r.tessera, r.attivazione) }, "Stampa la ricevuta da consegnare"), el("button", { type: "button", class: "link", onclick: () => g.close() }, "Chiudi"));
  }
  async function decidiEst(x) {
    let T = []; try { T = (await apiC("tavoli_list")).tavoli.filter(t => t.stato === "Attivo"); } catch (e) { toast(e.message, "warn"); return; }
    const ck = T.map(t => { const i = el("input", { type: "checkbox", value: t.id, checked: (x.tavoli || []).includes(t.id) ? "checked" : null }); return el("label", { class: "opt single" }, i, " " + t.nome + (t.referente ? " (Referente " + t.referente + ")" : "")); });
    const nota = el("textarea", { rows: 2, id: "est-nota", maxlength: 300, placeholder: "Facoltativa: se non accogli la richiesta la legge la persona" }), sc = () => ck.filter(l => l.querySelector("input").checked).map(l => l.querySelector("input").value);
    const manda = async (accetta, e) => { if (accetta && !sc().length) { toast("Scegli almeno un Tavolo.", "warn"); return; } if (!accetta && !confirm("Non accogliere la richiesta? " + x.nome + " riceve un'e-mail.")) return; e.target.disabled = true;
      try { const r = await api("esterno_esito", { id: x.id, accetta, tavoli: sc(), nota: nota.value.trim() }); f.close();
        if (!accetta) { toast("Richiesta non accolta: " + x.nome + " riceve un'e-mail.", "ok"); ricarica(); return; }
        consegna(r, x.email);
        ricarica(); } catch (y) { e.target.disabled = false; toast(y.message, "warn"); } };
    const f = foglio("Richiesta di " + x.nome, el("div", { class: "tes-dl" }, ...[["Ente o associazione", x.ente], ["Competenza", x.qualifica], ["E-mail", x.email], ["Telefono", x.telefono], ["Motivo", x.motivo]].filter(r => r[1]).map(([k, v]) => el("div", {}, el("span", {}, k), el("b", {}, v)))),
      el("div", { class: "field" }, el("label", { class: "lab" }, "A quali Tavoli partecipa"), ...(ck.length ? ck : [el("p", { class: "hint" }, "Nessun Tavolo attivo.")])), el("div", { class: "field" }, el("label", { class: "lab", for: "est-nota" }, "Nota"), nota),
      el("p", { class: "hint" }, "Gli esterni partecipano su invito del Referente: sentilo prima di accogliere. La tessera non dà diritto di voto e non apre il Gestionale né l'App Direttivo."),
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "est-si", onclick: e => manda(true, e) }, "Accogli e rilascia la tessera"), el("button", { type: "button", class: "btn", id: "est-no", onclick: e => manda(false, e) }, "Non accogliere")));
  }
  async function rilascia(tipo, rif, x) {
    if (!confirm("Rilasciare la " + TIPO[tipo].toLowerCase() + " a " + x.nome + "?" + (tipo === "direttivo" && x.tessera ? "\nLa tessera attuale " + x.tessera.codice + " verrà revocata." : ""))) return;
    try {
      const r = await api("tessera_rilascia", { tipo, rif });
      toast("Tessera " + r.tessera.codice + " rilasciata.", "ok");
      const f = foglio("Tessera rilasciata", carta(r.tessera, false),
        el("div", { class: "tes-att" }, el("span", {}, "Codice di attivazione"), el("b", {}, r.attivazione), el("small", {}, "Si vede solo ora. Vale una volta e collega la tessera a un solo telefono.")),
        el("button", { type: "button", class: "btn primary", onclick: () => { f.close(); invia(r.tessera, x.email); } }, svgI("mail", 16), "Invia per e-mail a " + (x.email || "…")),
        el("button", { type: "button", class: "btn", onclick: () => stampa(r.tessera, r.attivazione) }, "Stampa la ricevuta da consegnare"),
        el("button", { type: "button", class: "link", onclick: () => f.close() }, "Chiudi"));
      ricarica();
    } catch (e) { toast(e.message, "warn"); }
  }
  function invia(t, email) {
    const inp = el("input", { type: "email", value: email || "", placeholder: "indirizzo e-mail", autocomplete: "off" });
    const f = foglio("Invia il codice della tessera", el("p", {}, "Invio a ", el("b", {}, t.nome), " della ", el("b", {}, TIPO[t.tipo].toLowerCase()), " ", el("span", { class: "mono" }, t.codice), "."),
      el("div", { class: "field" }, el("label", { class: "lab" }, "E-mail"), inp),
      el("p", { class: "hint" }, "Con l'e-mail parte un nuovo codice di attivazione: quello precedente smette di valere e la tessera va riattivata sul telefono. Con l'account Gmail del Comitato si possono inviare 100 e-mail al giorno."),
      el("button", { type: "button", class: "btn primary", onclick: async (e) => { e.target.disabled = true; try { const r = await api("tessera_invia", { codice: t.codice, email: inp.value.trim() }); toast("Codice inviato a " + r.inviata_a + ".", "ok"); f.close(); ricarica(); } catch (x) { e.target.disabled = false; toast(x.message, "warn"); } } }, svgI("send", 16), "Invia"),
      el("button", { type: "button", class: "link", onclick: () => f.close() }, "Annulla"));
    inp.focus();
  }
  function mostra(t) {
    foglio(TIPO[t.tipo], carta(t, true), el("div", { class: "tes-dl" }, ...[["Rilasciata", (t.rilasciata || "") + (t.rilasciata_da ? " da " + t.rilasciata_da : "")], ["Codice inviato", t.inviata ? t.inviata + " a " + t.inviata_a : "No"], ["Attivata sul telefono", t.attivata || "No"], ["Stato", t.stato]].map(([k, v]) => el("div", {}, el("span", {}, k), el("b", {}, v)))),
      (t.storico || []).length ? el("div", { class: "tes-sto" }, el("b", {}, "Storico"), ...t.storico.slice().reverse().map(s => el("small", {}, s.quando + " · " + s.chi + " · " + s.cosa))) : null);
  }
  async function revoca(t) {
    const m = prompt("Revocare la tessera " + t.codice + " di " + t.nome + "?\nScrivi il motivo (per esempio: requisiti non più presenti, fine mandato, smarrimento):", "");
    if (m === null) return;
    try { await api("tessera_revoca", { codice: t.codice, motivo: m }); toast("Tessera revocata.", "ok"); ricarica(); } catch (e) { toast(e.message, "warn"); }
  }
  async function registra(t) {
    if (!confirm("Registrare la cancellazione di " + t.nome + "?\nRicordati di aggiornare l'elenco degli aderenti trasmesso al Comune (art. 9 del Regolamento).")) return;
    try { await api("tessera_revoca", { codice: t.codice, cancellazione: true, motivo: t.motivo }); toast("Cancellazione registrata.", "ok"); ricarica(); } catch (e) { toast(e.message, "warn"); }
  }
  function stampa(t, att) {
    const w = window.open("", "_blank"); if (!w) { toast("Consenti le finestre a comparsa per stampare.", "warn"); return; }
    const e = (s) => String(s || "").replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
    w.document.write(`<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Ricevuta ${e(t.codice)}</title><style>body{font:15px Arial,sans-serif;color:#101623;max-width:620px;margin:30px auto}h1{font-size:20px}.k{color:#6B7280;font-size:13px}.c{font-size:22px;letter-spacing:3px;font-weight:bold}.box{border:1px solid #ccc;border-radius:10px;padding:16px;margin:14px 0}</style></head><body>
      <h1>${e(TIPO[t.tipo])}</h1><p>${e([MARCHIO.breve, MARCHIO.citta].filter(Boolean).join(" · "))}</p>
      <div class="box"><div class="k">Intestatario</div><b>${e(t.nome)}</b><br><br><div class="k">Codice della tessera</div><div class="c">${e(t.codice)}</div>
      <div style="margin-top:10px">${QR.svg(t.qr, 3)}</div></div>
      <div class="box"><div class="k">Codice di attivazione (personale, vale una volta)</div><div class="c">${e(att)}</div>
      <p>${t.tipo === "direttivo" ? "La tessera compare nel Gestionale e nell'App Direttivo." : "Apri l'App Cittadino › Tessere › «Aggiungi una tessera» e scrivi questo codice."} Non mostrare questo codice: chi lo usa per primo collega la tessera al proprio telefono.</p></div>
      <p class="k">La tessera non scade: vale finché l'iscrizione resta attiva. Rilasciata il ${e(t.rilasciata)} da ${e(t.rilasciata_da)}.</p><script>window.print()</script></body></html>`);
    w.document.close();
  }

  /* ============================================================ 2.10 correzione dei dati (mai tessera né chiave) */
  const campoT = (l, x, h) => el("div", { class: "field" }, el("label", { class: "lab", for: x.id }, l), x, h ? el("p", { class: "hint" }, h) : null);
  const inT = (id, v, tipo, ph) => el("input", { type: tipo || "text", id, value: v || "", autocomplete: "off", placeholder: ph || "" });
  async function modificaAnag(x, tipo) {
    let rec = null;
    const f = foglio("Modifica i dati di " + x.nome, el("p", { class: "muted" }, "Carico la pratica " + x.id + "…"));
    try { rec = (await api("get", { id: x.id })).record; } catch (e) { f.close(); toast(e.message, "warn"); return; }
    const v = rec.values || {}, alb = tipo === "volontario";
    const F = { nome: inT("an_nome", v.nome), cognome: inT("an_cognome", v.cognome), email: inT("an_email", v.email, "email"), tel: inT("an_tel", alb ? v.cellulare : v.telefono, "tel") };
    if (!alb) { F.comune = inT("an_comune", v.comune_residenza); F.ind = inT("an_ind", v.indirizzo); }
    const err = el("p", { class: "box warnbox", hidden: true });
    const ok = el("button", { type: "button", class: "btn primary", id: "an_ok", onclick: async () => {
      err.hidden = true; ok.disabled = true;
      const values = { nome: F.nome.value, cognome: F.cognome.value, email: F.email.value };
      values[alb ? "cellulare" : "telefono"] = F.tel.value;
      if (!alb) { values.comune_residenza = F.comune.value; values.indirizzo = F.ind.value; }
      try { const r = await api("anag_modifica", { id: x.id, values }); f.close(); toast(r.cambiati ? "Dati aggiornati: " + r.cambiati + (r.cambiati === 1 ? " voce." : " voci.") : "Nessuna modifica.", "ok"); ricarica(); }
      catch (e) { err.textContent = e.message; err.hidden = false; ok.disabled = false; }
    } }, "Salva le correzioni");
    const corpo = f.sh.querySelector(".sheet"); corpo.querySelector(".muted")?.remove();
    corpo.append(el("p", { class: "hint" }, "Correggi errori di battitura, e-mail o telefono cambiati. La domanda firmata, la tessera e il suo codice non cambiano; la correzione resta nella cronologia della pratica " + x.id + "."),
      el("div", { class: "tv-2" }, campoT("Nome", F.nome), campoT("Cognome", F.cognome)),
      el("div", { class: "tv-2" }, campoT("E-mail", F.email), campoT(alb ? "Cellulare" : "Telefono", F.tel)),
      alb ? null : el("div", { class: "tv-2" }, campoT("Comune di residenza", F.comune), campoT("Indirizzo", F.ind)),
      err, el("div", { class: "inrow" }, ok, el("button", { type: "button", class: "btn", onclick: () => openRecord(x.id) }, "Apri la pratica")));
    setTimeout(() => F.nome.focus(), 40);
  }
  function modificaOp(o, dopo) {
    const ente = !!o.ente || /^Ente – /.test(o.ruolo || ""), com = !!o.comune || /^Comune – /.test(o.ruolo || "");
    const base = String(o.ruolo || "").split(" · ")[0], det = String(o.ruolo || "").split(" · ").slice(1).join(" · ");
    const F = { nome: inT("om_nome", o.nome), email: inT("om_email", o.email, "email"), tel: inT("om_tel", o.telefono, "tel", "es. 333 1234567") };
    F.ruolo = el("select", { id: "om_ruolo" }, RUOLI_OP.map(([r, l]) => el("option", { value: r, selected: r === base ? "selected" : null }, l)));
    F.det = inT("om_det", det, "text", "es. Verde pubblico (facoltativo)");
    F.ente = inT("om_ente", String(o.ruolo || "").replace(/^(Ente|Comune) – /, ""));
    const err = el("p", { class: "box warnbox", hidden: true });
    const f = foglio("Modifica i dati di " + o.nome,
      el("p", { class: "hint" }, "Si correggono nome, ruolo, e-mail e telefono. La chiave personale e la tessera non cambiano: se cambia il ruolo, dalla scheda «Consiglio Direttivo» puoi rilasciare la nuova tessera."),
      campoT("Nome e cognome", F.nome, "Il nome si aggiorna anche nei Tavoli tematici e negli incarichi."),
      ente || com ? campoT(ente ? "Ente" : "Ufficio comunale", F.ente) : el("div", { class: "tv-2" }, campoT("Ruolo nel Direttivo", F.ruolo), campoT("Referente per", F.det)),
      el("div", { class: "tv-2" }, campoT("E-mail", F.email), campoT("Telefono", F.tel)), err,
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "om_ok", onclick: async (e) => {
        err.hidden = true; e.target.disabled = true;
        const body = { riga: o.riga, nome: F.nome.value, email: F.email.value, telefono: F.tel.value };
        if (ente || com) body.ente = F.ente.value; else { body.ruolo = F.ruolo.value; body.dettaglio = F.det.value; }
        try { const r = await api("op_modifica", body); f.close(); toast(r.cambiati.length ? "Dati di " + r.operatore.nome + " aggiornati." : "Nessuna modifica.", "ok"); OPS = null; ricarica(); if (dopo) dopo(); }
        catch (x) { err.textContent = x.message; err.hidden = false; e.target.disabled = false; }
      } }, "Salva")));
    if (!o.riga) { toast("Operatore non trovato nel foglio.", "warn"); f.close(); }
    setTimeout(() => F.nome.focus(), 40);
  }
  /* ============================================================ 2.10 e-mail e cellulari per gli invii in blocco (solo Coordinatori) */
  function contatti(daTab) {
    let fonte = daTab === "albo" ? "albo" : daTab === "direttivo" ? "direttivo" : "aderenti";
    const opz = { conf: true, minori: false, gruppo: true };
    const out = el("div", { class: "ct-out" });
    const cel = (t) => { let n = String(t || "").replace(/[^\d+]/g, ""); if (!n) return ""; if (n.startsWith("00")) n = "+" + n.slice(2); if (!n.startsWith("+") && /^3\d{8,9}$/.test(n)) n = "+39" + n; return n; };
    const elenco = () => {
      const L = fonte === "direttivo" ? D.direttivo.map(x => ({ nome: x.nome, email: x.email, tel: x.telefono, tipo: "Direttivo", zona: "", ok: true, min: false, gruppo: true }))
        : (fonte === "albo" ? D.albo : fonte === "aderenti" ? D.aderenti : D.aderenti.concat(D.albo)).map(x => ({ nome: x.nome, nome1: x.nome1, cognome: x.cognome, email: x.email, tel: x.telefono,
          tipo: D.albo.includes(x) ? "Volontario" : "Aderente", zona: x.zona || x.comune || "", ok: x.confermata, min: x.minorenne, gruppo: D.albo.includes(x) ? !!x.gruppo : true }));
      return L.filter(x => (!opz.conf || x.ok) && (opz.minori || !x.min));
    };
    const ridisegna = () => {
      out.innerHTML = "";
      const L = elenco(), em = [...new Set(L.map(x => String(x.email || "").trim().toLowerCase()).filter(e => /@/.test(e)))];
      const LT = L.filter(x => cel(x.tel) && (!opz.gruppo || x.gruppo)), tel = [...new Set(LT.map(x => cel(x.tel)))];
      const senza = L.filter(x => !/@/.test(x.email || "") && !cel(x.tel)).length;
      out.append(el("div", { class: "ct-k" }, el("div", {}, el("b", {}, String(L.length)), el("span", {}, "persone")), el("div", {}, el("b", {}, String(em.length)), el("span", {}, "e-mail")),
        el("div", {}, el("b", {}, String(tel.length)), el("span", {}, "cellulari")), senza ? el("div", { class: "warn" }, el("b", {}, String(senza)), el("span", {}, "senza contatti")) : null));
      const traccia = (cosa) => api("contatti_estratti", { det: cosa + " · " + fonte + " · " + (cosa.includes("cellulari") ? tel.length : em.length) }).catch(() => {});
      const copia = async (txt, cosa, msg) => { try { await navigator.clipboard.writeText(txt); toast(msg, "ok"); traccia(cosa); } catch (e) { prompt("Copia il testo:", txt); } };
      const scarica = (nome, testo, mime) => { const a = el("a", { href: URL.createObjectURL(new Blob([testo], { type: mime })), download: nome }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); };
      const csvq = (x) => '"' + String(x ?? "").replace(/"/g, '""') + '"';
      const csv = "\ufeffTipo;Nome;Cognome;Nome completo;E-mail;Cellulare;Zona\n" + L.map(x => [x.tipo, x.nome1 || "", x.cognome || "", x.nome, x.email || "", cel(x.tel), x.zona].map(csvq).join(";")).join("\n");
      const vcf = LT.map(x => "BEGIN:VCARD\nVERSION:3.0\nFN:" + x.nome + " (Comitato)\nN:" + (x.cognome || x.nome) + ";" + (x.nome1 || "") + ";;;\nTEL;TYPE=CELL:" + cel(x.tel) + "\nCATEGORIES:Comitato " + x.tipo + "\nEND:VCARD").join("\n");
      const mailto = "mailto:?bcc=" + em.join(",");
      out.append(el("div", { class: "ct-az" },
        el("button", { type: "button", class: "btn primary", id: "ct-mail", disabled: em.length ? null : "disabled", onclick: () => copia(em.join("; "), "e-mail copiate", em.length + " indirizzi copiati: incollali nel campo «Ccn» della tua e-mail.") }, svgI("mail", 15), "Copia le e-mail (per il Ccn)"),
        el("button", { type: "button", class: "btn", id: "ct-tel", disabled: tel.length ? null : "disabled", onclick: () => copia(tel.join("\n"), "cellulari copiati", tel.length + " numeri copiati, uno per riga.") }, "Copia i cellulari"),
        el("button", { type: "button", class: "btn", id: "ct-csv", disabled: L.length ? null : "disabled", onclick: () => { scarica("contatti-" + fonte + ".csv", csv, "text/csv;charset=utf-8"); traccia("elenco CSV"); } }, svgI("file", 15), "Scarica l'elenco (Excel)"),
        el("button", { type: "button", class: "btn", id: "ct-vcf", disabled: LT.length ? null : "disabled", onclick: () => { scarica("contatti-" + fonte + ".vcf", vcf, "text/vcard"); traccia("rubrica cellulari"); } }, "Rubrica del telefono (.vcf)"),
        em.length && mailto.length < 1900 ? el("a", { class: "btn", href: mailto, onclick: () => traccia("e-mail aperte") }, "Apri un'e-mail in Ccn") : null));
      out.append(el("p", { class: "hint" }, "Per le e-mail usa sempre il campo «Ccn» (copia nascosta): così nessuno vede gli indirizzi degli altri. Per WhatsApp importa la rubrica .vcf nel telefono e usa una lista broadcast: ricevono i messaggi solo i contatti che hanno salvato il numero del Comitato." +
        (fonte !== "direttivo" ? " I cellulari dell'Albo sono solo di chi ha acconsentito al gruppo di messaggistica dei volontari." : "")));
    };
    const scelta = el("div", { class: "cards fchips ptabs", role: "tablist" }, [["aderenti", "Aderenti"], ["albo", "Albo dei Volontari"], ["tutti", "Aderenti e volontari"], ["direttivo", "Consiglio Direttivo"]].map(([k, l]) =>
      el("button", { type: "button", role: "tab", class: "fchip" + (k === fonte ? " on" : ""), "data-ct": k, onclick: (e) => { fonte = k; scelta.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === e.currentTarget)); ridisegna(); } }, l)));
    const ck = (k, t) => { const i = el("input", { type: "checkbox", checked: opz[k] ? "checked" : null, onchange: () => { opz[k] = i.checked; ridisegna(); } }); return el("label", { class: "opt single" }, i, " " + t); };
    foglio("E-mail e cellulari per gli invii in blocco", scelta,
      el("div", { class: "ct-f" }, ck("conf", "Solo pratiche confermate"), ck("minori", "Includi i minorenni (si scrive al genitore)"), ck("gruppo", "Cellulari dell'Albo: solo con consenso al gruppo")),
      out, el("p", { class: "hint" }, "I contatti servono solo per le attività del Comitato (informativa privacy). L'estrazione resta registrata nel Registro attività."));
    ridisegna();
  }

  /* ============================================================ 2.9.1 operatori creati e gestiti dal Gestionale */
  let OPS = null;
  async function operatori(ok) {
    const b = el("div", { class: "tes-ops" }, el("p", { class: "muted" }, "Carico gli operatori…")); box.append(b);
    box.append(el("p", { class: "hint" }, "Ogni operatore entra con la sua chiave personale (CT-…). La chiave si vede una sola volta quando la crei. Per i componenti del Direttivo resta conservata cifrata nell'archivio: con «Inoltra la chiave» la invii di nuovo alla sua e-mail, insieme al codice della tessera. Se finisce in mani sbagliate, crea una nuova chiave: quella vecchia smette di funzionare. Disattivando un componente del Direttivo la sua tessera viene revocata."));
    try { if (!OPS) OPS = (await apiC("ops")).operatori; } catch (e) { b.innerHTML = ""; b.append(el("p", { class: "box" }, e.message)); return; }
    b.innerHTML = "";
    const tipoOp = (o) => o.ente ? "Ente" : o.comune ? "Ufficio comunale" : "Direttivo";
    const righe = OPS.filter(ok).map(o => [el("div", {}, el("b", {}, o.nome), o.io ? [" ", chip("tu", "ok")] : null), el("div", {}, o.ruolo || "—", el("small", { class: "muted", style: "display:block" }, tipoOp(o))),
      el("div", { class: "small" }, o.email || el("span", { class: "muted" }, "nessuna e-mail"), o.telefono ? [el("br"), o.telefono] : null), el("small", {}, o.ultimo ? "ultimo accesso " + o.ultimo : "mai entrato"),
      el("div", { class: "tes-az" }, o.attivo ? chip("Attivo", "ok") : chip("Disattivato", "acc"),
        el("button", { type: "button", class: "btn small", "data-op-mod": o.nome, onclick: () => modificaOp(o) }, svgI("pen", 15), "Modifica dati"),
        o.attivo && !o.ente && !o.comune ? el("button", { type: "button", class: "btn small", "data-op-chiave": o.nome, onclick: () => inoltraChiave(o) }, svgI("send", 15), "Inoltra la chiave") : null,
        o.io ? null : el("button", { type: "button", class: o.attivo ? "link small" : "btn small", onclick: () => statoOp(o) }, o.attivo ? "Disattiva" : "Riattiva"))]);
    const vecchio = box; box = b; tabella(["Operatore", "Ruolo", "E-mail", "Accesso", ""], righe, "Nessun operatore."); box = vecchio;
  }
  async function statoOp(o) {
    if (!confirm(o.attivo ? "Disattivare " + o.nome + "?\nLa sua chiave smette subito di funzionare (Gestionale, App Direttivo, portali)" + (o.ente || o.comune ? "." : " e la tessera del Direttivo viene revocata.") : "Riattivare " + o.nome + "?\nLa sua chiave torna a funzionare.")) return;
    try { const r = await api("op_stato", { riga: o.riga, attivo: !o.attivo }); toast(o.nome + (r.attivo ? " riattivato." : " disattivato" + (r.revocate ? ": tessera revocata." : ".")), "ok"); OPS = null; ricarica(); } catch (e) { toast(e.message, "warn"); }
  }
  /* 2.10.1: l'operatore si può prendere dall'elenco degli aderenti (nome, e-mail e telefono già compilati);
     nuovo tipo «Consigliere comunale»: ospite in sola lettura, segnala come i cittadini e può ricevere in incarico le segnalazioni */
  function nuovoOperatore(dopo, pre) {
    pre = pre || {};
    let tipo = pre.tipo || "direttivo", rif = pre.rif || "";
    const f_nome = el("input", { type: "text", id: "op_nome", autocomplete: "off", placeholder: "Nome e cognome", value: pre.nome || "" });
    const f_ruolo = el("select", { id: "op_ruolo" }, RUOLI_OP.map(([r, l]) => el("option", { value: r, selected: r === pre.ruolo ? "selected" : null }, l)));
    const f_ref = el("input", { type: "text", id: "op_ref", placeholder: "es. Verde pubblico (facoltativo)" });
    const f_ente = el("input", { type: "text", id: "op_ente", placeholder: "es. Protezione civile – " + (MARCHIO.comune || "Comune") }), f_ap = el("input", { type: "checkbox", id: "op_ap" });
    const f_uff = el("input", { type: "text", id: "op_uff", placeholder: "es. Lavori pubblici" });
    const f_grp = el("input", { type: "text", id: "op_grp", placeholder: "es. Gruppo consiliare o lista (facoltativo)" });
    const f_mail = el("input", { type: "email", id: "op_mail", placeholder: "indirizzo e-mail (facoltativo)", autocomplete: "off", value: pre.email || "" }), f_inv = el("input", { type: "checkbox", id: "op_inv", checked: true });
    const f_tel = el("input", { type: "tel", id: "op_tel", placeholder: "es. 333 1234567 (facoltativo)", autocomplete: "off", value: pre.telefono || "" });
    const campo = (l, x, h) => el("div", { class: "field" }, el("label", { class: "lab", for: x.id }, l), x, h ? el("p", { class: "hint" }, h) : null);
    const gDir = el("div", {}, campo("Ruolo nel Direttivo", f_ruolo, "Coordinatori e Coordinatrici hanno tutte le funzioni del Gestionale. Gli invitati al Consiglio lavorano come i componenti ma non votano e non contano per il numero legale."), campo("Referente per", f_ref));
    const gEnte = el("div", { hidden: true }, campo("Ente", f_ente), el("label", { class: "opt single" }, f_ap, " Può aprire eventi ed esercitazioni"));
    const gCom = el("div", { hidden: true }, campo("Ufficio comunale", f_uff, "Vede solo le pratiche inoltrate al suo ufficio."));
    const gCc = el("div", { hidden: true }, campo("Gruppo o lista", f_grp),
      el("p", { class: "box" }, "Il consigliere comunale entra dall'App Direttivo come ospite: invia segnalazioni come un cittadino, legge pratiche e Tavoli senza i dati personali dei cittadini, e può ricevere in incarico le segnalazioni da portare al Comune. Non modifica nulla e non partecipa al Direttivo."));
    /* scelta dall'elenco degli aderenti */
    const qa = el("input", { type: "search", id: "op_qa", placeholder: "Cerca un aderente o un volontario per nome", autocomplete: "off" }), ra = el("div", { class: "tv-ris" });
    const nomeDa = (x) => x.nome;
    const scegli = (x, t) => { f_nome.value = nomeDa(x); f_mail.value = x.email || ""; f_tel.value = x.telefono || ""; rif = x.id; ra.innerHTML = ""; qa.value = ""; da.textContent = "Dati presi da " + (t === "albo" ? "Albo dei Volontari " : "adesione ") + x.id + ": controllali prima di creare l'operatore."; da.hidden = false; };
    const da = el("p", { class: "hint ok-t", hidden: !rif }, rif ? "Dati presi dall'adesione " + rif + "." : "");
    qa.oninput = () => { ra.innerHTML = ""; const v = qa.value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); if (v.length < 2 || !D) return;
      const L = D.aderenti.map(x => [x, "aderenti"]).concat(D.albo.map(x => [x, "albo"])).filter(([x]) => x.confermata && !x.minorenne && x.nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(v)).slice(0, 8);
      if (!L.length) ra.append(el("p", { class: "hint" }, "Nessun aderente confermato con questo nome."));
      L.forEach(([x, t]) => ra.append(el("button", { type: "button", class: "tv-ris-r", "data-ade": x.id, onclick: () => scegli(x, t) }, el("span", { class: "tv-mem-n" }, el("b", {}, x.nome), el("small", {}, [t === "albo" ? "Albo dei Volontari" : "Aderente", x.id, x.email, x.telefono].filter(Boolean).join(" · "))), el("span", { class: "chipx info" }, "Usa questi dati")))); };
    const gAde = el("div", { class: "tv-box" }, el("b", {}, "Prendi i dati da un aderente"), qa, ra, da);
    const mostra = () => { gDir.hidden = tipo !== "direttivo"; gEnte.hidden = tipo !== "ente"; gCom.hidden = tipo !== "comune"; gCc.hidden = tipo !== "consigliere"; gAde.hidden = tipo !== "direttivo" && tipo !== "consigliere"; };
    const seg = el("div", { class: "seg tes-seg", role: "group", "aria-label": "Tipo di operatore" }, [["direttivo", "Componente del Direttivo"], ["ente", "Operatore dell'ente"], ["comune", "Ufficio comunale"], ["consigliere", "Consigliere comunale"]].map(([k, l]) =>
      el("button", { type: "button", "data-tipo-op": k, "aria-pressed": k === tipo ? "true" : "false", onclick: (e) => { tipo = k; seg.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === e.currentTarget ? "true" : "false")); mostra(); } }, l)));
    const err = el("p", { class: "box warnbox", hidden: true });
    const btn = el("button", { type: "button", class: "btn primary", id: "op_ok", onclick: async () => {
      err.hidden = true; btn.disabled = true;
      try {
        const r = await api("op_aggiungi", { tipo, nome: f_nome.value.trim(), ruolo: f_ruolo.value, referente: f_ref.value.trim(), ente: f_ente.value.trim(), apertura: f_ap.checked, ufficio: f_uff.value.trim(), gruppo: f_grp.value.trim(),
          email: f_mail.value.trim(), telefono: f_tel.value.trim(), rif, invia: f_inv.checked && !!f_mail.value.trim() });
        f.close(); OPS = null; chiave(r, tipo, f_mail.value.trim()); ricarica(); if (dopo) dopo();
      } catch (e) { err.textContent = e.message; err.hidden = false; btn.disabled = false; }
    } }, "Crea l'operatore");
    const f = foglio("Aggiungi un operatore", seg, gAde, campo("Nome e cognome", f_nome), gDir, gEnte, gCom, gCc,
      el("div", { class: "tv-2" }, campo("E-mail", f_mail, "Serve per inviargli la chiave e, ai componenti del Direttivo, il codice della tessera."), campo("Telefono", f_tel)),
      el("label", { class: "opt single" }, f_inv, " Invia la chiave personale a questa e-mail"), err, btn, el("button", { type: "button", class: "link", onclick: () => f.close() }, "Annulla"));
    mostra(); (pre.nome ? f_ruolo : f_nome).focus();
  }
  /* 2.9.6 inoltro della chiave di accesso di un componente del Direttivo, insieme al codice della sua tessera */
  function inoltraChiave(x) {
    const inp = el("input", { type: "email", id: "ch_mail", value: x.email || "", placeholder: "indirizzo e-mail", autocomplete: "off" });
    const tes = x.tessera && x.tessera.stato === "Attiva" ? x.tessera : null;
    const manda = async (rigenera, btn) => {
      if (rigenera && !confirm("Creare una nuova chiave di accesso per " + x.nome + "?\nQuella attuale smette subito di funzionare: dovrà inserire la nuova nell'App Direttivo" + (/coordinat/i.test(x.ruolo || "") ? " e nel Gestionale" : "") + ".")) return;
      btn.disabled = true;
      try { const r = await api("op_chiave_invia", { riga: x.riga, email: inp.value.trim(), rigenera });
        f.close(); OPS = null; toast((r.nuova ? "Nuova chiave inviata a " : "Chiave inoltrata a ") + r.inviata_a + (r.tessera ? " con il codice " + r.tessera : "") + ".", "ok");
        if (r.chiave) chiave({ nome: x.nome, ruolo: x.ruolo, chiave: r.chiave, inviata: true }, "", r.inviata_a);
        ricarica(); }
      catch (e) { btn.disabled = false; toast(e.message, "warn"); } };
    const f = foglio("Inoltra la chiave di accesso",
      el("p", {}, "Invio a ", el("b", {}, x.nome), (x.ruolo ? " (" + x.ruolo + ")" : "") + ": la ", el("b", {}, "chiave di accesso"), tes ? [" e il ", el("b", {}, "codice della tessera"), " ", el("span", { class: "mono" }, tes.codice)] : " (nessuna tessera attiva: parte solo la chiave)", "."),
      el("div", { class: "field" }, el("label", { class: "lab", for: "ch_mail" }, "E-mail"), inp),
      x.chiave === false ? el("div", { class: "box warn" }, "La chiave di " + x.nome + " non è conservata nell'archivio: è stata creata prima della versione 2.9.6 e da allora non è stata usata. Viene conservata da sola al suo prossimo accesso; altrimenti puoi crearne una nuova e inviarla.") : null,
      el("p", { class: "hint" }, "La chiave è conservata cifrata nell'archivio, non nel foglio, e non viene mostrata: arriva solo all'interessato per e-mail. Nell'App Direttivo la rivede aprendo la sua tessera."),
      x.chiave !== false ? el("button", { type: "button", class: "btn primary", id: "ch_invia", onclick: (e) => manda(false, e.currentTarget) }, svgI("send", 16), "Invia chiave" + (tes ? " e codice tessera" : "")) : null,
      el("button", { type: "button", class: x.chiave === false ? "btn primary" : "btn", id: "ch_nuova", onclick: (e) => manda(true, e.currentTarget) }, "Crea una nuova chiave e inviala"),
      el("button", { type: "button", class: "link", onclick: () => f.close() }, "Annulla"));
  }
  function chiave(r, tipo, email) {
    const copia = el("button", { type: "button", class: "btn small", onclick: async () => { try { await navigator.clipboard.writeText(r.chiave); toast("Chiave copiata.", "ok"); } catch (e) { toast("Copia non riuscita: selezionala e copiala a mano.", "warn"); } } }, "Copia");
    const f = foglio("Operatore creato", el("p", {}, el("b", {}, r.nome), " · " + r.ruolo),
      el("div", { class: "tes-att" }, el("span", {}, "Chiave personale"), el("b", { id: "op_key" }, r.chiave), el("small", {}, r.inviata ? "Inviata a " + email + ". Si vede solo ora; nell'archivio è conservata cifrata e si può inoltrare di nuovo all'interessato." : "Si vede solo ora: consegnala all'interessato (di persona o a voce). Nell'archivio resta solo l'impronta."), copia),
      tipo === "direttivo" ? el("button", { type: "button", class: "btn primary", onclick: () => { f.close(); rilascia("direttivo", r.nome, { nome: r.nome, email }); } }, "Rilascia anche la tessera del Direttivo") : null,
      el("button", { type: "button", class: "link", onclick: () => f.close() }, "Chiudi"));
  }

  /* ============================================================ 2.9.1 importazione da Excel, CSV o PDF scansionato (OCR) */
  function importa(tipo0) {
    const ZONE_ = typeof ZONE !== "undefined" ? ZONE : null;
    const optAtt = (() => { try { for (const sc of FORMS.albo.sections) for (const x of sc.fields) if (x.id === "attivita") return x.opts; } catch (e) { } return []; })();
    let tipo = tipo0, file = null, fogli = null, fi = 0, h = -1, mappa = [], righe = [], testo = "", ocr = false;
    const corpo = el("div", { class: "imp" });
    const f = foglio("Importa un elenco", corpo); f.sh.querySelector(".tes-sheet").classList.add("imp-sheet");
    const nomi = new Set((tipo === "volontario" ? D.albo : D.aderenti).map(x => norm(x.nome)));
    function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, ""); }
    passo1();
    function passo1() {
      corpo.innerHTML = "";
      const seg = el("div", { class: "seg tes-seg", role: "group", "aria-label": "Dove importare" }, [["aderente", "Aderenti al Comitato"], ["volontario", "Albo dei Volontari"]].map(([k, l]) =>
        el("button", { type: "button", "aria-pressed": k === tipo ? "true" : "false", onclick: (e) => { tipo = k; seg.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === e.currentTarget ? "true" : "false")); } }, l)));
      const inp = el("input", { type: "file", id: "imp_file", accept: ".xlsx,.csv,.txt,.pdf,.jpg,.jpeg,.png,application/pdf,image/*", class: "vh", onchange: (e) => { const x = e.target.files[0]; e.target.value = ""; if (x) leggi(x); } });
      corpo.append(el("p", {}, "Importa in"), seg,
        el("label", { class: "imp-drop", for: "imp_file" }, svgI("upload", 28), el("b", {}, "Scegli il file"), el("span", {}, "Excel (.xlsx) o CSV · PDF scansionato o foto (letti con l'OCR)"), inp),
        el("div", { class: "imp-info" },
          el("div", {}, el("b", {}, "Excel e CSV"), el("p", {}, "Una riga per persona, con le intestazioni in alto (Cognome, Nome, Data di nascita, E-mail, Telefono…). Le colonne si riconoscono da sole e puoi correggerle.")),
          el("div", {}, el("b", {}, "PDF scansionato o foto"), el("p", {}, "Registri a righe o moduli compilati (un modulo per pagina). Il testo lo legge l'OCR di Google Drive, poi controlli e correggi ogni riga. Scrittura a mano: risultato incerto, controlla con cura."))),
        el("p", { class: "hint" }, "Le persone importate entrano come pratiche «Accettato» con origine «Importazione»: nessuna e-mail parte ai cittadini e nessuna tessera viene rilasciata in automatico. Chi è già presente (stessa e-mail, o stessi nome, cognome e data di nascita) viene saltato. Il file originale resta in Drive, cartella «Importazioni»."));
      corpo.ondragover = (e) => { e.preventDefault(); }; corpo.ondrop = (e) => { e.preventDefault(); const x = e.dataTransfer.files[0]; if (x) leggi(x); };
    }
    function attesa(t, sotto) { corpo.innerHTML = ""; corpo.append(el("div", { class: "imp-wait" }, el("span", { class: "spin" }), el("b", { id: "imp_wait" }, t), sotto ? el("small", {}, sotto) : null)); }
    async function leggi(x) {
      file = x; ocr = false; testo = ""; fogli = null;
      const nome = x.name.toLowerCase(), buf = new Uint8Array(await x.arrayBuffer());
      try {
        if (/\.xlsx$/.test(nome)) { attesa("Leggo il foglio Excel…"); fogli = await ELENCHI.xlsx(buf); }
        else if (/\.(csv|txt)$/.test(nome)) { let t = new TextDecoder("utf-8").decode(buf); if (t.includes("�")) t = new TextDecoder("windows-1252").decode(buf); fogli = ELENCHI.csv(t); }
        else if (/\.xls$/.test(nome)) throw new Error("I file .xls (Excel 97-2003) vanno prima salvati come .xlsx: in Excel «File › Salva con nome › Cartella di lavoro di Excel».");
        else if (/\.pdf$/.test(nome) || x.type === "application/pdf") await leggiPdf(buf);
        else if (/^image\//.test(x.type)) { attesa("Leggo la foto con l'OCR…", "Di solito 5–15 secondi"); testo = (await api("ocr_testo", { mime: x.type, b64: UI.bytesToB64(buf), nome: x.name }, 180000)).testo; ocr = true; }
        else throw new Error("Formato non riconosciuto: usa .xlsx, .csv, .pdf, .jpg o .png.");
      } catch (e) { passo1(); toast(e.message, "warn"); return; }
      if (fogli) { fi = Math.max(0, fogli.findIndex(s => s.righe.some(r => r.some(c => c)))); prepara(); }
      else { righe = ELENCHI.daTesto(testo, tipo, { ZONE: ZONE_ }).map(r => ({ ...r, si: true })); anteprima(); }
    }
    async function leggiPdf(buf) {
      attesa("Leggo il PDF…");
      let t = ""; try { t = await IMPORTA.pdfText(buf); } catch (e) { }
      const lettere = (t.match(/[A-Za-zÀ-ÿ]/g) || []).length;
      if (lettere > 60) { testo = t; return; }                      // PDF con testo vero (non scansionato): niente OCR
      const src = await PDFLib.PDFDocument.load(buf, { ignoreEncryption: true }), n = src.getPageCount();
      if (n > 40) throw new Error("Il PDF ha " + n + " pagine: per volta se ne leggono al massimo 40. Dividilo in più file.");
      const pag = [];
      for (let i = 0; i < n; i++) {
        attesa("Leggo con l'OCR la pagina " + (i + 1) + " di " + n + "…", "Di solito 5–15 secondi per pagina. Non chiudere la finestra.");
        const d = await PDFLib.PDFDocument.create(), [pg] = await d.copyPages(src, [i]); d.addPage(pg);
        const r = await api("ocr_testo", { mime: "application/pdf", b64: UI.bytesToB64(await d.save()), nome: file.name + " · pag. " + (i + 1) }, 180000);
        pag.push(r.testo || "");
      }
      testo = pag.join("\f"); ocr = true;
    }
    function prepara() {
      const sh = fogli[fi], H = ELENCHI.intestazione(sh.righe, tipo); h = H.riga; mappa = H.mappa;
      if (h < 0) { h = 0; mappa = (sh.righe[0] || []).map(() => ""); }
      ricalcola(); anteprima();
    }
    function ricalcola() { righe = ELENCHI.daTabella(fogli[fi].righe, h, mappa, tipo, { ZONE: ZONE_ }).map(r => ({ ...r, si: true })); }
    const COL = () => tipo === "aderente" ? ["cognome", "nome", "nascita", "luogo_nascita", "comune_residenza", "indirizzo", "email", "telefono", "dal"] : ["cognome", "nome", "nascita", "cellulare", "email", "zona", "attivita", "dal"];
    const LAB = () => Object.fromEntries(ELENCHI.CAMPI[tipo]);
    function esito(r) {
      const p = ELENCHI.controlla(r, tipo), gia = nomi.has(norm(r.nome + r.cognome)) || nomi.has(norm(r.cognome + r.nome));
      return { p, gia };
    }
    function anteprima() {
      corpo.innerHTML = "";
      const top = el("div", { class: "imp-top" }, el("div", {}, el("b", {}, file.name), el("small", { class: "muted" }, " · " + (tipo === "aderente" ? "Aderenti" : "Albo dei Volontari") + (ocr ? " · testo letto con l'OCR" : ""))),
        el("button", { type: "button", class: "link", onclick: passo1 }, "Cambia file"));
      corpo.append(top);
      if (fogli) {
        if (fogli.length > 1) corpo.append(el("div", { class: "field imp-f" }, el("label", { class: "lab" }, "Foglio"), el("select", { onchange: (e) => { fi = +e.target.value; prepara(); } }, fogli.map((s, i) => el("option", { value: i, selected: i === fi ? "selected" : null }, s.nome + " (" + s.righe.length + " righe)")))));
        const sh = fogli[fi], int = sh.righe[h] || [];
        const opz = [["", "— non importare —"], ["completo", "Nome e cognome insieme"]].concat(ELENCHI.CAMPI[tipo]);
        corpo.append(el("details", { class: "imp-det", open: isM() ? null : true }, el("summary", {}, "Colonne: " + mappa.filter(Boolean).length + " riconosciute (intestazioni nella riga " + (h + 1) + ") · controlla o cambia"),
          el("div", { class: "imp-map" }, int.map((c, j) => c || (sh.righe.slice(h + 1, h + 6).some(r => r[j])) ? el("label", {}, el("span", {}, c || "Colonna " + (j + 1)),
            el("select", { onchange: (e) => { mappa[j] = e.target.value; ricalcola(); griglia(); } }, opz.map(([k, l]) => el("option", { value: k, selected: (mappa[j] || "") === k ? "selected" : null }, l)))) : null))));
      } else {
        corpo.append(el("div", { class: "box warnbox" }, "Il testo è stato letto in automatico: controlla ogni riga, soprattutto lettere e numeri (0/O, 1/l, date, e-mail). Le righe vuote o non riconosciute si aggiungono a mano."),
          el("details", { class: "imp-txt" }, el("summary", {}, "Testo letto (" + testo.split("\f").length + " pagine)"), el("pre", {}, testo.replace(/\f/g, "\n——— pagina successiva ———\n"))));
      }
      corpo.append(el("div", { id: "imp_grid" }));
      griglia();
    }
    function griglia() {
      const g = corpo.querySelector("#imp_grid"); g.innerHTML = "";
      const C = COL(), L = LAB();
      const cella = (r, k) => {
        if (k === "zona" && ZONE_) return el("select", { onchange: (e) => { r.zona = e.target.value; stato(); } }, [""].concat(ZONE_).concat(r.zona && !ZONE_.includes(r.zona) ? [r.zona] : []).map(z => el("option", { value: z, selected: z === r.zona ? "selected" : null }, z || "—")));
        const v = k === "attivita" && r.attivita && typeof r.attivita === "object" ? [...r.attivita.sel, r.attivita.other].filter(Boolean).join(", ") : r[k] || "";
        return el("input", { type: k === "nascita" || k === "dal" ? "date" : k === "email" ? "email" : "text", value: v, "aria-label": L[k], class: k === "email" ? "w2" : "", oninput: (e) => { r[k] = e.target.value; stato(); } });
      };
      const tb = el("tbody");
      const rigaEl = (r) => {
        const es = el("td", { class: "imp-es", "data-l": "Controllo" }), cb = el("input", { type: "checkbox", checked: r.si, "aria-label": "Importa questa riga", onchange: (e) => { r.si = e.target.checked; conta(); } });
        const tr = el("tr", {}, el("td", {}, cb), el("td", { class: "muted small", title: r.grezza || "", "data-l": "Riga" }, String(r.n)), es, C.map(k => el("td", { "data-l": L[k] }, cella(r, k))),
          el("td", {}, el("button", { type: "button", class: "link small", title: "Togli la riga", onclick: () => { righe.splice(righe.indexOf(r), 1); tr.remove(); conta(); } }, "✕")));
        r._es = () => { const { p, gia } = esito(r); es.innerHTML = ""; if (gia) es.append(chip("già presente: verrà saltata", "warn")); p.forEach(x => es.append(chip(x, x.startsWith("mancano") ? "acc" : "warn"))); if (!gia && !p.length) es.append(chip("ok", "ok")); tr.classList.toggle("ko", p.some(x => x.startsWith("mancano"))); };
        r._es(); return tr;
      };
      righe.forEach(r => tb.append(rigaEl(r)));
      function stato() { righe.forEach(r => r._es && r._es()); conta(); }
      g.append(el("div", { class: "tbl-wrap imp-wrap" }, el("table", { class: "tbl imp-tbl" }, el("thead", {}, el("tr", {}, el("th", {}, ""), el("th", {}, "Riga"), el("th", {}, "Controllo"), C.map(k => el("th", {}, L[k])), el("th", {}, ""))), tb)));
      const piu = el("button", { type: "button", class: "btn small", onclick: () => { const r = { n: "nuova", si: true }; righe.push(r); tb.append(rigaEl(r)); conta(); } }, "+ Aggiungi una riga a mano");
      const vai = el("button", { type: "button", class: "btn primary", id: "imp_ok", onclick: invia });
      const n0 = el("span", { class: "muted small" });
      g.append(el("div", { class: "imp-foot" }, piu, n0, vai));
      function conta() { const v = righe.filter(r => r.si && r.nome && r.cognome); vai.textContent = "Importa " + v.length + (v.length === 1 ? " persona" : " persone"); vai.disabled = !v.length; n0.textContent = righe.length + " righe lette · " + righe.filter(r => !r.si).length + " escluse"; }
      conta();
    }
    async function invia() {
      const sel = righe.filter(r => r.si && r.nome && r.cognome);
      const out = sel.map(r => {
        const v = {}; COL().forEach(k => { if (k !== "dal" && r[k]) v[k] = typeof r[k] === "string" ? r[k].trim() : r[k]; });
        if (tipo === "volontario" && v.attivita) v.attivita = ELENCHI.attivitaDa(v.attivita, optAtt);
        if (v.nascita) v.nascita = ELENCHI.dataIso(v.nascita) || v.nascita;
        return { tipo, values: v, dal: ELENCHI.dataIso(r.dal), note: r.note || (ocr ? "Letta con l'OCR: riga «" + String(r.grezza || "").slice(0, 160) + "»" : "") };
      });
      let orig = null; try { if (file.size < 10 * 1024 * 1024) orig = { b64: UI.bytesToB64(new Uint8Array(await file.arrayBuffer())), mime: file.type || "application/octet-stream", nome: file.name }; } catch (e) { }
      const tot = { creati: [], saltati: [], errori: [], file: "" };
      try {
        for (let i = 0; i < out.length; i += 200) {
          attesa("Importo " + Math.min(out.length, i + 200) + " di " + out.length + "…");
          const r = await api("tessere_importa", { righe: out.slice(i, i + 200), fonte: file.name + (ocr ? " (OCR)" : ""), file: i === 0 ? orig : null }, 300000);
          tot.creati.push(...r.creati); tot.saltati.push(...r.saltati); tot.errori.push(...r.errori.map(x => ({ ...x, riga: x.riga + i }))); tot.file = tot.file || r.file;
        }
      } catch (e) { toast(e.message, "warn"); anteprima(); return; }
      corpo.innerHTML = "";
      corpo.append(el("div", { class: "imp-ris" },
        el("div", { class: "tes-kpi" }, kpi(tot.creati.length, "Importate", "pratiche «Accettato»"), kpi(tot.saltati.length, "Già presenti", "saltate", tot.saltati.length ? "warn" : ""), kpi(tot.errori.length, "Con errori", "non importate", tot.errori.length ? "warn" : "")),
        tot.creati.length ? el("details", { open: true }, el("summary", {}, "Importate"), el("ul", {}, tot.creati.map(c => el("li", {}, el("button", { type: "button", class: "link mono", onclick: () => { f.close(); openRecord(c.id); } }, c.id), " " + c.nome)))) : null,
        tot.saltati.length ? el("details", {}, el("summary", {}, "Già presenti"), el("ul", {}, tot.saltati.map(c => el("li", {}, c.nome + " · " + c.id)))) : null,
        tot.errori.length ? el("details", { open: true }, el("summary", {}, "Con errori"), el("ul", {}, tot.errori.map(c => el("li", {}, "Riga " + c.riga + ": " + c.motivo)))) : null,
        tot.file ? el("p", { class: "hint" }, "File originale salvato in Drive, cartella «Importazioni».") : null,
        el("p", { class: "hint" }, "Ora puoi rilasciare le tessere dalla scheda " + (tipo === "aderente" ? "Aderenti" : "Albo dei Volontari") + "."),
        el("button", { type: "button", class: "btn primary", onclick: () => f.close() }, "Fatto")));
      tab = tipo === "aderente" ? "aderenti" : "albo"; ricarica();
    }
  }
  return { nuovoEsterno, render, mia, importa, nuovoOperatore, modificaOp, carta };
}

;/* 2.26 – Scanner dei documenti, uguale nel Gestionale e nell'App Direttivo.
   Fotocamera dal vivo con i bordi del foglio riconosciuti e scatto automatico, raddrizzamento, correzione di ombre e luce,
   filtri, ritaglio a mano, più pagine. Tutto il lavoro sulle immagini avviene sul dispositivo (in un thread a parte);
   solo la lettura del testo, se richiesta, passa dall'OCR dell'archivio del Comitato. Nessuna libreria esterna. */
const SCANNER = (function () {
  /* ======================================================= calcolo (gira nel Worker) */
  function MOTORE() {
    /* bordi del foglio: gradiente → rette (Hough) → quadrilatero con il miglior riscontro */
    function trova(px, w, h) { return cerca(px, w, h, 1) || cerca(px, w, h, .4); }
    function cerca(px, w, h, sens) {
      const n = w * h, g = new Float32Array(n), b = new Float32Array(n);
      for (let i = 0, j = 0; i < n; i++, j += 4) g[i] = px[j] * .3 + px[j + 1] * .5 + px[j + 2] * .2;
      const K = [1, 4, 6, 4, 1], t = new Float32Array(n);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -2; k <= 2; k++) s += K[k + 2] * g[y * w + Math.min(w - 1, Math.max(0, x + k))]; t[y * w + x] = s / 16; }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -2; k <= 2; k++) s += K[k + 2] * t[Math.min(h - 1, Math.max(0, y + k)) * w + x]; b[y * w + x] = s / 16; }
      const m = new Float32Array(n), dir = new Float32Array(n), hist = new Uint32Array(512);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x;
        const gx = b[i - w + 1] + 2 * b[i + 1] + b[i + w + 1] - b[i - w - 1] - 2 * b[i - 1] - b[i + w - 1], gy = b[i + w - 1] + 2 * b[i + w] + b[i + w + 1] - b[i - w - 1] - 2 * b[i - w] - b[i - w + 1];
        m[i] = Math.hypot(gx, gy); dir[i] = Math.atan2(gy, gx); hist[Math.min(511, m[i] | 0)]++; }
      let c = 0, th = 511; for (; th > 0; th--) { c += hist[th]; if (c > n * .07) break; } th = Math.max(14, th) * sens;
      const ed = new Uint8Array(n), NT = 180, dg = Math.ceil(Math.hypot(w, h)), acc = new Float32Array(NT * 2 * dg);
      for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; if (m[i] < th) continue;
        const a = dir[i], dx = Math.round(Math.cos(a)), dy = Math.round(Math.sin(a)); if (m[i] < m[i + dy * w + dx] || m[i] < m[i - dy * w - dx]) continue; ed[i] = 1;
        const t0 = Math.round(a * 180 / Math.PI); for (let d = -6; d <= 6; d++) { const q = ((t0 + d) % 180 + 180) % 180, r = q * Math.PI / 180; acc[q * 2 * dg + Math.round(x * Math.cos(r) + y * Math.sin(r)) + dg] += Math.min(3, m[i] / th); } }
      const L = [], A = acc.slice(), minV = Math.min(w, h) * .18;
      for (let k = 0; k < 26; k++) { let bi = 0, bv = 0; for (let i = 0; i < A.length; i++) if (A[i] > bv) { bv = A[i]; bi = i; } if (bv < minV) break;
        const q = bi / (2 * dg) | 0, r = bi % (2 * dg) - dg; L.push({ q, r, v: bv });
        for (let d = -9; d <= 9; d++) { let q2 = q + d, s = 1; if (q2 < 0) { q2 += 180; s = -1; } else if (q2 >= 180) { q2 -= 180; s = -1; } for (let e = -7; e <= 7; e++) { const r2 = r * s + e + dg; if (r2 >= 0 && r2 < 2 * dg) A[q2 * 2 * dg + r2] = 0; } } }
      const inc = (a, c2) => { const p = a.q * Math.PI / 180, q = c2.q * Math.PI / 180, D = Math.sin(q - p); if (Math.abs(D) < .3) return null; return [(a.r * Math.sin(q) - c2.r * Math.sin(p)) / D, (c2.r * Math.cos(p) - a.r * Math.cos(q)) / D]; };
      const V = L.filter(l => l.q < 45 || l.q >= 135), O = L.filter(l => l.q >= 45 && l.q < 135), mg = 3, fu = .04 * Math.max(w, h);
      const lum = (x, y) => b[Math.min(h - 1, Math.max(0, y | 0)) * w + Math.min(w - 1, Math.max(0, x | 0))];
      let mig = null;
      for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) for (let k = 0; k < O.length; k++) for (let z = k + 1; z < O.length; z++) {
        let P = [inc(V[i], O[k]), inc(V[j], O[k]), inc(V[j], O[z]), inc(V[i], O[z])]; if (P.some(p => !p || p[0] < -fu || p[1] < -fu || p[0] > w + fu || p[1] > h + fu)) continue;
        P = ordina(P); const ar = area(P) / n; if (ar < .14) continue;
        let ok = true, tot = 0, mn = 1, con = 0; const cx = (P[0][0] + P[1][0] + P[2][0] + P[3][0]) / 4, cy = (P[0][1] + P[1][1] + P[2][1] + P[3][1]) / 4;
        for (let s = 0; s < 4 && ok; s++) { const p = P[s], q = P[(s + 1) % 4], o = P[(s + 3) % 4], ux = q[0] - p[0], uy = q[1] - p[1], vx = o[0] - p[0], vy = o[1] - p[1], lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
          if (lu < 24 || Math.abs((ux * vx + uy * vy) / (lu * lv)) > .55) { ok = false; break; }
          let nx = -uy / lu, ny = ux / lu; if ((cx - p[0]) * nx + (cy - p[1]) * ny < 0) { nx = -nx; ny = -ny; }
          const N = Math.max(12, lu / 4 | 0); let hit = 0, val = 0, co = 0;
          for (let e = 1; e < N; e++) { const x = p[0] + ux * e / N, y = p[1] + uy * e / N; if (x < mg || y < mg || x > w - mg || y > h - mg) { continue; } val++;
            let f = 0; for (let d = -2; d <= 2 && !f; d++) { const X = Math.round(x + nx * d), Y = Math.round(y + ny * d); if (X >= 0 && Y >= 0 && X < w && Y < h && ed[Y * w + X]) f = 1; } hit += f; co += lum(x + nx * 5, y + ny * 5) - lum(x - nx * 5, y - ny * 5); }
          const su = val > N * .3 ? hit / val : 0; tot += su; mn = Math.min(mn, su); con += val ? Math.max(-20, Math.min(40, co / val)) : 0; }
        if (!ok || mn < .3) continue;
        const pt = tot / 4 + .35 * mn + (sens < 1 ? 1.1 : .55) * Math.sqrt(ar) + con / 4 * .022; if (!mig || pt > mig.pt) mig = { pt, P, mn, con: con / 4, su: tot / 4 };
      }
      if (!mig || mig.su < (sens < 1 ? .62 : .5) || (mig.con < 3 && mig.su < .75)) return null;
      return { q: mig.P.map(p => [Math.max(0, Math.min(1, p[0] / w)), Math.max(0, Math.min(1, p[1] / h))]), punti: mig.pt };
    }
    function ordina(P) { const cx = P.reduce((s, p) => s + p[0], 0) / 4, cy = P.reduce((s, p) => s + p[1], 0) / 4; const A = P.slice().sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
      let k = 0, v = 1e9; A.forEach((p, i) => { if (p[0] + p[1] < v) { v = p[0] + p[1]; k = i; } }); return [0, 1, 2, 3].map(i => A[(i + k) % 4]); }
    const area = (P) => { let s = 0; for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
    /* raddrizza il quadrilatero; se le proporzioni sono quelle di un A4 il risultato è un A4 esatto */
    function omografia(W, H, P) {
      const A = [], S = [[0, 0], [W, 0], [W, H], [0, H]];
      for (let i = 0; i < 4; i++) { const [x, y] = S[i], [u, v] = P[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); }
      for (let c = 0; c < 8; c++) { let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; const d = A[c][c] || 1e-9; for (let k = c; k < 9; k++) A[c][k] /= d; for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c]; if (f) for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]; } }
      return A.map(r => r[8]).concat(1);
    }
    /* larghezza/altezza reali del foglio fotografato di sbieco (punto principale al centro della foto; Zhang e He, 2006) */
    function proporzione(P, w, h) {
      const v = (p) => [p[0] - w / 2, p[1] - h / 2, 1], X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], S = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const m1 = v(P[0]), m2 = v(P[1]), m3 = v(P[3]), m4 = v(P[2]), k2 = S(X(m1, m4), m3) / S(X(m2, m4), m3), k3 = S(X(m1, m4), m2) / S(X(m3, m4), m2), n2 = m2.map((a, i) => k2 * a - m1[i]), n3 = m3.map((a, i) => k3 * a - m1[i]);
      if (Math.abs(n2[2]) < .02 || Math.abs(n3[2]) < .02) { const z = Math.hypot(n2[0], n2[1]) / Math.hypot(n3[0], n3[1]); return z > .2 && z < 5 ? z : 0; }
      const f2 = -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2]), L = Math.max(w, h); if (!(f2 > L * L * .25 && f2 < L * L * 36)) { const z = Math.hypot(n2[0], n2[1]) / Math.hypot(n3[0], n3[1]); return z > .2 && z < 5 ? z : 0; }
      const z = Math.sqrt((n2[0] * n2[0] + n2[1] * n2[1]) / f2 + n2[2] * n2[2]) / Math.sqrt((n3[0] * n3[0] + n3[1] * n3[1]) / f2 + n3[2] * n3[2]); return z > .2 && z < 5 ? z : 0;
    }
    function raddrizza(px, w, h, q, lato) {
      const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4, st = q.every((p, i) => (p[0] === 0 || p[0] === 1) && (p[1] === 0 || p[1] === 1)) ? 0 : .006;      // un filo dentro il bordo: niente striscia del tavolo
      const P = q.map(p => [(p[0] + (cx - p[0]) * st) * w, (p[1] + (cy - p[1]) * st) * h]), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      let W = Math.max(d(P[0], P[1]), d(P[3], P[2])), H = Math.max(d(P[0], P[3]), d(P[1], P[2])); const A4 = Math.SQRT2, pr = proporzione(P, w, h); if (pr) { if (W / H < pr) W = H * pr; else H = W / pr; } const r = Math.max(W, H) / Math.min(W, H);
      if (r > 1.2 && r < 1.65) { if (W > H) H = W / A4; else W = H / A4; }
      const k = Math.min(1.25, lato / Math.max(W, H)); W = Math.max(8, Math.round(W * k)); H = Math.max(8, Math.round(H * k));
      const M = omografia(W, H, P), o = new Uint8ClampedArray(W * H * 4);
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const z = M[6] * x + M[7] * y + 1; let u = (M[0] * x + M[1] * y + M[2]) / z, v = (M[3] * x + M[4] * y + M[5]) / z;
        u = u < 0 ? 0 : u > w - 1.001 ? w - 1.001 : u; v = v < 0 ? 0 : v > h - 1.001 ? h - 1.001 : v; const a = u | 0, b = v | 0, fx = u - a, fy = v - b, j = (b * w + a) * 4, e = j + w * 4;
        for (let c = 0; c < 3; c++) o[i + c] = (px[j + c] * (1 - fx) + px[j + 4 + c] * fx) * (1 - fy) + (px[e + c] * (1 - fx) + px[e + 4 + c] * fx) * fy; o[i + 3] = 255; }
      return { px: o, w: W, h: H };
    }
    /* luce del foglio, stimata a riquadri: togliendola spariscono ombre e giallo della lampada */
    function sfondo(px, w, h) {
      const B = Math.max(8, Math.round(Math.max(w, h) / 90)), gw = Math.ceil(w / B), gh = Math.ceil(h / B), S = [new Float32Array(gw * gh), new Float32Array(gw * gh), new Float32Array(gw * gh)], L = new Float32Array(B * B), I = new Int32Array(B * B);
      for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { let n = 0; for (let y = gy * B; y < Math.min(h, gy * B + B); y += 2) for (let x = gx * B; x < Math.min(w, gx * B + B); x += 2) { const j = (y * w + x) * 4; I[n] = j; L[n++] = px[j] * .3 + px[j + 1] * .59 + px[j + 2] * .11; }
        const T = Float32Array.from(L.subarray(0, n)).sort(), s = T[Math.floor(n * .7)]; let r = 0, g = 0, b = 0, c = 0; for (let k = 0; k < n; k++) if (L[k] >= s) { r += px[I[k]]; g += px[I[k] + 1]; b += px[I[k] + 2]; c++; } const i = gy * gw + gx; S[0][i] = r / c; S[1][i] = g / c; S[2][i] = b / c; }
      /* chiusura (massimo e poi minimo dei dintorni): scritte, timbri e fasce scure non diventano «sfondo», i bordi delle ombre sì */
      const mm = (A, R, f) => { const t = new Float32Array(A.length), o = new Float32Array(A.length); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let m = A[y * gw + x]; for (let u = Math.max(0, x - R); u <= Math.min(gw - 1, x + R); u++) m = f(m, A[y * gw + u]); t[y * gw + x] = m; } for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let m = t[y * gw + x]; for (let v = Math.max(0, y - R); v <= Math.min(gh - 1, y + R); v++) m = f(m, t[v * gw + x]); o[y * gw + x] = m; } return o; };
      const D = S.map(A => mm(mm(A, 3, Math.max), 3, Math.min));
      const sf = (A) => { let a = A; for (let g = 0; g < 1; g++) { const o = new Float32Array(a.length); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let s = 0, n = 0; for (let v = Math.max(0, y - 1); v <= Math.min(gh - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(gw - 1, x + 1); u++) { s += a[v * gw + u]; n++; } o[y * gw + x] = s / n; } a = o; } return a; };
      return { B, gw, gh, C: D.map(sf) };
    }
    function filtra(px, w, h, modo) {
      if (modo === "orig") return px;
      const s = sfondo(px, w, h), o = new Uint8ClampedArray(px.length), { B, gw, gh, C } = s, tab = (f) => { const t = new Float32Array(1025); for (let i = 0; i < 1025; i++) t[i] = f(i / 800); return t; };
      const lisc = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
      const T = modo === "bn" ? tab(v => 255 * lisc((v - .52) / .34)) : modo === "grigi" ? tab(v => 255 * Math.pow(Math.max(0, Math.min(1, (v - .08) / .86)), 1.25)) : tab(v => 255 * Math.pow(Math.max(0, Math.min(1, (v - .16) / .74)), 1.35));
      for (let y = 0, i = 0; y < h; y++) { let gy = (y + .5) / B - .5; gy = gy < 0 ? 0 : gy > gh - 1 ? gh - 1 : gy; const y0 = Math.min(gh - 1, gy | 0), y1 = Math.min(gh - 1, y0 + 1), fy = gy - y0;
        for (let x = 0; x < w; x++, i += 4) { let gx = (x + .5) / B - .5; gx = gx < 0 ? 0 : gx > gw - 1 ? gw - 1 : gx; const x0 = gx | 0, x1 = Math.min(gw - 1, x0 + 1), fx = gx - x0, a = y0 * gw + x0, b = y0 * gw + x1, c = y1 * gw + x0, d = y1 * gw + x1, v = [0, 0, 0];
          for (let k = 0; k < 3; k++) { const F = C[k], z = (F[a] * (1 - fx) + F[b] * fx) * (1 - fy) + (F[c] * (1 - fx) + F[d] * fx) * fy; v[k] = Math.min(1.25, px[i + k] / Math.max(24, z)); }
          if (modo === "doc") { const l = v[0] * .3 + v[1] * .59 + v[2] * .11, q = T[Math.min(1024, l * 800) | 0], f = 1.25 * q / Math.max(1, l * 255); for (let k = 0; k < 3; k++) o[i + k] = q + (v[k] - l) * 255 * f; }
          else { const q = T[Math.min(1024, (v[0] * .3 + v[1] * .59 + v[2] * .11) * 800) | 0]; o[i] = o[i + 1] = o[i + 2] = q; } o[i + 3] = 255; } }
      return o;
    }
    return { trova, raddrizza, filtra };
  }
  /* ======================================================= Worker (con ripiego sul thread principale) */
  let W = null, SOLO = null, seq = 0; const att = new Map();
  function avvia() {
    if (W || SOLO) return;
    try { const src = "const E=(" + MOTORE.toString() + ")();onmessage=(e)=>{const m=e.data;try{let r,t=[];if(m.f==='trova')r=E.trova(m.px,m.w,m.h);else{let p=m.q?E.raddrizza(m.px,m.w,m.h,m.q,m.lato):{px:m.px,w:m.w,h:m.h};r={w:p.w,h:p.h,px:E.filtra(p.px,p.w,p.h,m.modo)};t=[r.px.buffer];}postMessage({n:m.n,r},t);}catch(x){postMessage({n:m.n,e:String(x&&x.message||x)});}};";
      const u = URL.createObjectURL(new Blob([src], { type: "text/javascript" })); W = new Worker(u); URL.revokeObjectURL(u);
      W.onmessage = (e) => { const a = att.get(e.data.n); if (!a) return; att.delete(e.data.n); e.data.e ? a[1](new Error(e.data.e)) : a[0](e.data.r); };
      W.onerror = () => { const A = [...att.values()]; att.clear(); W = null; SOLO = MOTORE(); A.forEach(a => a[1](new Error("Elaborazione non riuscita: riprova."))); };
    } catch (e) { SOLO = MOTORE(); }
  }
  function lavora(m, tr) { avvia(); if (SOLO) return Promise.resolve().then(() => { if (m.f === "trova") return SOLO.trova(m.px, m.w, m.h); const p = m.q ? SOLO.raddrizza(m.px, m.w, m.h, m.q, m.lato) : m; return { w: p.w, h: p.h, px: SOLO.filtra(p.px, p.w, p.h, m.modo) }; });
    return new Promise((ok, ko) => { m.n = ++seq; att.set(m.n, [ok, ko]); W.postMessage(m, tr || []); }); }
  /* ======================================================= immagini */
  const LATO = 2200, tela = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const dim = (s) => [s.videoWidth || s.naturalWidth || s.width, s.videoHeight || s.naturalHeight || s.height];
  function riduci(s, lato) { const [w, h] = dim(s), k = Math.min(1, lato / Math.max(w, h)), c = tela(Math.round(w * k), Math.round(h * k)), x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(s, 0, 0, c.width, c.height); return c; }
  const dati = (c) => c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
  async function bordi(s) { const c = riduci(s, 300), d = dati(c); return lavora({ f: "trova", px: d.data, w: c.width, h: c.height }, [d.data.buffer]); }
  function apriFile(f) { return new Promise((ok, ko) => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); ko(new Error("Non riesco a leggere «" + (f.name || "la foto") + "».")); }; im.src = u; }); }
  function gira(c) { const o = tela(c.height, c.width), x = o.getContext("2d"); x.translate(o.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0); return o; }
  const INTERO = [[0, 0], [1, 0], [1, 1], [0, 1]];
  async function sviluppa(p) {                                                        // dalla foto alla pagina: ritaglio, raddrizzamento, filtro, rotazione
    const d = dati(p.src), r = await lavora({ f: "pagina", px: d.data, w: p.src.width, h: p.src.height, q: p.q || INTERO, lato: LATO, modo: p.modo }, [d.data.buffer]);
    let c = tela(r.w, r.h); c.getContext("2d").putImageData(new ImageData(r.px, r.w, r.h), 0, 0); for (let i = 0; i < p.giri; i++) c = gira(c);
    p.w = c.width; p.h = c.height; p.url = c.toDataURL("image/jpeg", p.modo === "bn" ? .72 : .8); return p;
  }
  /* ======================================================= PDF: una pagina A4 per foglio, a tutta pagina */
  function pdf(pag) {
    const enc = new TextEncoder(), parti = [], off = []; let len = 0; const push = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; parti.push(b); len += b.length; }, ogg = (n, f) => { off[n] = len; push(n + " 0 obj\n"); f(); push("\nendobj\n"); };
    push("%PDF-1.4\n"); const N = pag.length; ogg(1, () => push("<< /Type /Catalog /Pages 2 0 R >>")); ogg(2, () => push("<< /Type /Pages /Kids [" + pag.map((_, i) => (3 + i * 3) + " 0 R").join(" ") + "] /Count " + N + " >>"));
    pag.forEach((p, i) => { const n = 3 + i * 3, or = p.w > p.h, PW = or ? 841.89 : 595.28, PH = or ? 595.28 : 841.89, k = Math.min(PW / p.w, PH / p.h), iw = p.w * k, ih = p.h * k, j = Uint8Array.from(atob(p.url.split(",")[1]), c => c.charCodeAt(0));
      const s = "q " + iw.toFixed(2) + " 0 0 " + ih.toFixed(2) + " " + ((PW - iw) / 2).toFixed(2) + " " + ((PH - ih) / 2).toFixed(2) + " cm /I Do Q";
      ogg(n, () => push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + PW + " " + PH + "] /Resources << /XObject << /I " + (n + 1) + " 0 R >> >> /Contents " + (n + 2) + " 0 R >>"));
      ogg(n + 1, () => { push("<< /Type /XObject /Subtype /Image /Width " + p.w + " /Height " + p.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + j.length + " >>\nstream\n"); push(j); push("\nendstream"); });
      ogg(n + 2, () => push("<< /Length " + s.length + " >>\nstream\n" + s + "\nendstream")); });
    const tot = 3 + N * 3, xr = len; let x = "xref\n0 " + tot + "\n0000000000 65535 f \n"; for (let i = 1; i < tot; i++) x += String(off[i]).padStart(10, "0") + " 00000 n \n"; push(x + "trailer\n<< /Size " + tot + " /Root 1 0 R >>\nstartxref\n" + xr + "\n%%EOF\n");
    const o = new Uint8Array(len); let q = 0; parti.forEach(b => { o.set(b, q); q += b.length; }); let s = ""; for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode.apply(null, o.subarray(i, i + 0x8000)); return btoa(s);
  }
  /* ======================================================= interfaccia */
  const I = { x: '<path d="M18 6 6 18M6 6l12 12"/>', luce: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', foto: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>', taglia: '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
    gira: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>', via: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>', piu: '<path d="M12 5v14M5 12h14"/>', ok: '<path d="M20 6 9 17l-5-5"/>', cam: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>', auto: '<path d="M7 3H5a2 2 0 0 0-2 2v2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="m9 12 2 2 4-4"/>' };
  const ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
  const FILTRI = [["doc", "Documento"], ["bn", "Bianco e nero"], ["grigi", "Grigi"], ["orig", "Originale"]];
  let aperto = null;
  function apri(o) {
    if (aperto) return; avvia(); o = Object.assign({ titolo: "Scansiona", max: 20, fatto() { } }, o);
    const box = document.createElement("div"); box.className = "scx"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", o.titolo);
    const S = { pag: [], k: 0, flusso: null, auto: true, luce: false, giro: 0, vivo: true }, $ = (s) => box.querySelector(s); aperto = S;
    const prima = document.activeElement, ov = document.body.style.overflow; document.body.style.overflow = "hidden"; document.body.append(box);
    const msg = (t) => { let m = $(".scx-m"); if (!m) { m = document.createElement("div"); m.className = "scx-m"; m.setAttribute("role", "status"); box.append(m); } m.textContent = t; clearTimeout(m.t); m.t = setTimeout(() => m.remove(), 3200); };
    const ferma = () => { S.giro++; if (S.flusso) S.flusso.getTracks().forEach(t => t.stop()); S.flusso = null; };
    const chiudi = () => { if (!S.vivo) return; S.vivo = false; ferma(); box.remove(); document.body.style.overflow = ov; document.removeEventListener("keydown", tasti, true); document.removeEventListener("visibilitychange", vista); aperto = null; if (prima && prima.isConnected) prima.focus(); };
    const esci = () => { if (S.pag.length && !confirm("Uscire senza usare " + (S.pag.length === 1 ? "la pagina scansionata" : "le " + S.pag.length + " pagine scansionate") + "?")) return; chiudi(); };
    const tasti = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); esci(); } }; document.addEventListener("keydown", tasti, true);
    const vista = () => { if (document.hidden) { if (S.flusso) { ferma(); S.sosp = true; } } else if (S.sosp) { S.sosp = false; if ($(".scx-v")) camera(); } }; document.addEventListener("visibilitychange", vista);
    const occupato = (t) => { let c = $(".scx-att"); if (!t) { if (c) c.remove(); return; } if (!c) { c = document.createElement("div"); c.className = "scx-att"; c.setAttribute("role", "status"); box.append(c); } c.innerHTML = "<i></i><span></span>"; c.lastChild.textContent = t; };
    async function nuova(src, q, foto) {
      if (S.pag.length >= o.max) { msg("Al massimo " + o.max + (o.max === 1 ? " pagina." : " pagine.")); return null; }
      const c = riduci(src, 3000); if (q === undefined) { const b = await bordi(c); q = b ? b.q : null; }
      const p = { src: c, q, modo: S.modo || "doc", giri: 0, senza: !q }; await sviluppa(p); if (!S.vivo) return null; S.pag.push(p); S.k = S.pag.length - 1; return p;
    }
    async function daFile(L) {
      occupato("Preparo le pagine…"); let n = 0; for (const f of L) { try { if (await nuova(await apriFile(f))) n++; else break; } catch (e) { msg(e.message); } } occupato(""); if (n) rivedi(); else if (!S.pag.length) camera(); }
    const scegli = (cam) => { const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; if (cam) i.setAttribute("capture", "environment"); else i.multiple = true; i.className = "scx-if"; i.onchange = () => { const L = [...i.files]; i.remove(); if (L.length) { ferma(); daFile(L); } }; box.append(i); i.click(); };

    /* ---------------- 1. fotocamera */
    async function camera() {
      ferma(); const mio = S.giro; box.innerHTML = `<div class="scx-t"><button type="button" class="scx-b" data-a="x" aria-label="Chiudi">${ic("x")}</button><b></b><button type="button" class="scx-b" data-a="luce" aria-label="Luce" aria-pressed="false" hidden>${ic("luce")}</button><button type="button" class="scx-b scx-au" data-a="auto" aria-pressed="${S.auto}">${ic("auto")}<span>Auto</span></button></div>
        <div class="scx-c"><video class="scx-v" playsinline muted autoplay></video><canvas class="scx-o"></canvas><p class="scx-s" role="status">Avvio la fotocamera…</p></div>
        <div class="scx-g"><button type="button" class="scx-l" data-a="file">${ic("foto")}<span>Dalle foto</span></button><button type="button" class="scx-sc" data-a="scatta" aria-label="Scatta" disabled><i></i></button><button type="button" class="scx-l" data-a="fine" ${S.pag.length ? "" : "disabled"}>${S.pag.length ? `<img alt="" src="${S.pag[S.pag.length - 1].url}">` : ic("ok")}<span>${S.pag.length ? S.pag.length + (S.pag.length === 1 ? " pagina" : " pagine") : "Pagine"}</span></button></div>`;
      $(".scx-t b").textContent = o.titolo; const v = $(".scx-v"), ov2 = $(".scx-o"), st = $(".scx-s"), sc = $('[data-a="scatta"]');
      $('[data-a="x"]').onclick = esci; $('[data-a="file"]').onclick = () => scegli(false); $('[data-a="fine"]').onclick = () => { ferma(); rivedi(); };
      const au = $('[data-a="auto"]'); au.onclick = () => { S.auto = !S.auto; au.setAttribute("aria-pressed", S.auto); st.textContent = S.auto ? "Scatto automatico attivo" : "Scatta quando il foglio è inquadrato"; };
      const senza = (t) => { st.textContent = t; sc.disabled = false; sc.onclick = () => scegli(true); $(".scx-c").classList.add("no"); };
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { senza("Tocca il pulsante per fotografare il foglio: bordi e luce li sistemo dopo lo scatto."); return; }
      let fl; try { fl = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 2560 }, height: { ideal: 1440 } } }); }
      catch (e) { if (S.giro === mio && S.vivo) senza(e.name === "NotAllowedError" ? "La fotocamera non è autorizzata per questa app. Tocca il pulsante per fotografare, oppure scegli una foto." : "Fotocamera dal vivo non disponibile. Tocca il pulsante per fotografare, oppure scegli una foto."); return; }
      if (S.giro !== mio || !S.vivo) { fl.getTracks().forEach(t => t.stop()); return; }
      S.flusso = fl; v.srcObject = fl; const tr = fl.getVideoTracks()[0]; try { await v.play(); } catch (e) { }
      let cap = {}; try { cap = tr.getCapabilities ? tr.getCapabilities() : {}; } catch (e) { }
      if (cap.torch) { const l = $('[data-a="luce"]'); l.hidden = false; l.onclick = async () => { S.luce = !S.luce; try { await tr.applyConstraints({ advanced: [{ torch: S.luce }] }); } catch (e) { S.luce = false; } l.setAttribute("aria-pressed", S.luce); }; }
      sc.disabled = false; let q = null, fermo = 0, persi = 0, scatto = false; st.textContent = "Inquadra il foglio";
      const disegna = () => { const r = v.getBoundingClientRect(), d = devicePixelRatio || 1; if (ov2.width !== Math.round(r.width * d)) { ov2.width = Math.round(r.width * d); ov2.height = Math.round(r.height * d); } const x = ov2.getContext("2d"); x.clearRect(0, 0, ov2.width, ov2.height); if (!q || !v.videoWidth) return;
        const k = Math.min(ov2.width / v.videoWidth, ov2.height / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k, X = (ov2.width - w) / 2, Y = (ov2.height - h) / 2; x.beginPath(); q.forEach((p, i) => x[i ? "lineTo" : "moveTo"](X + p[0] * w, Y + p[1] * h)); x.closePath(); x.fillStyle = "rgba(56,132,255,.22)"; x.fill(); x.lineWidth = 3 * d; x.strokeStyle = fermo > 2 ? "#34d399" : "#60a5fa"; x.lineJoin = "round"; x.stroke(); };
      const scatta = async () => { if (scatto) return; scatto = true; sc.disabled = true; box.classList.add("lampo"); setTimeout(() => box.classList.remove("lampo"), 160); try { navigator.vibrate && navigator.vibrate(30); } catch (e) { }
        try { let src = null, qv = q; if (window.ImageCapture && cap.width) { try { const b = await Promise.race([new ImageCapture(tr).takePhoto(), new Promise((_, ko) => setTimeout(() => ko(new Error("lento")), 3500))]); src = await apriFile(b); const [w, h] = dim(src); if (Math.max(w, h) < Math.max(v.videoWidth, v.videoHeight)) src = null; } catch (e) { src = null; } }
          if (src) { const b = await bordi(src); qv = b ? b.q : undefined; if (!b) { const [w, h] = dim(src), rf = w / h, rv = v.videoWidth / v.videoHeight; qv = Math.abs(rf - rv) < .02 ? q : null; } } else { src = riduci(v, 4000); }
          ferma(); occupato("Sistemo la pagina…"); await nuova(src, qv || null); occupato(""); if (S.vivo) rivedi(); }
        catch (e) { occupato(""); msg(e.message || "Scatto non riuscito: riprova."); if (S.vivo) camera(); } };
      sc.onclick = scatta;
      const passo = async () => { if (S.giro !== mio || !S.vivo || scatto) return; const t0 = performance.now();
        if (v.videoWidth) { try { const r = await bordi(v); if (S.giro !== mio || scatto) return;
          if (r) { persi = 0; const mv = q ? Math.max(...r.q.map((p, i) => Math.hypot(p[0] - q[i][0], p[1] - q[i][1]))) : 1; fermo = mv < .022 ? fermo + 1 : 0; q = q && mv < .06 ? r.q.map((p, i) => [q[i][0] * .4 + p[0] * .6, q[i][1] * .4 + p[1] * .6]) : r.q;
            const ar = Math.abs(q.reduce((s, p, i) => { const n = q[(i + 1) % 4]; return s + p[0] * n[1] - n[0] * p[1]; }, 0)) / 2; const bordo = q.some(p => p[0] < .004 || p[1] < .004 || p[0] > .996 || p[1] > .996);
            st.textContent = bordo ? "Allontana un po': il foglio esce dall'inquadratura" : ar < .28 ? "Avvicinati al foglio" : S.auto ? (fermo > 2 ? "Fermo così…" : "Tieni fermo il telefono") : "Foglio trovato: scatta";
            if (S.auto && fermo >= 7 && ar >= .28 && !bordo) { disegna(); scatta(); return; } }
          else if (++persi > 3) { q = null; fermo = 0; st.textContent = "Inquadra il foglio su un piano di colore diverso"; } disegna(); } catch (e) { } }
        setTimeout(passo, Math.max(40, 140 - (performance.now() - t0))); };
      passo();
    }
    /* ---------------- 2. revisione delle pagine */
    function rivedi() {
      if (!S.pag.length) { camera(); return; } S.k = Math.min(S.k, S.pag.length - 1); const p = S.pag[S.k];
      box.innerHTML = `<div class="scx-t"><button type="button" class="scx-b" data-a="x" aria-label="Chiudi">${ic("x")}</button><b>Pagina ${S.k + 1} di ${S.pag.length}</b><button type="button" class="scx-ok" data-a="ok">${ic("ok")}<span>${o.azione || "Usa"}</span></button></div>
        <div class="scx-p"><img alt="Pagina ${S.k + 1}"></div>
        <div class="scx-f" role="group" aria-label="Filtro">${FILTRI.map(([k, l]) => `<button type="button" data-f="${k}" aria-pressed="${k === p.modo}">${l}</button>`).join("")}</div>
        ${S.pag.length > 1 ? `<div class="scx-n">${S.pag.map((x, i) => `<button type="button" data-k="${i}" class="${i === S.k ? "on" : ""}" aria-label="Pagina ${i + 1}"><img alt="" src="${x.url}"><i>${i + 1}</i></button>`).join("")}</div>` : ""}
        <div class="scx-z"><button type="button" data-a="taglia">${ic("taglia")}<span>Ritaglia</span></button><button type="button" data-a="gira">${ic("gira")}<span>Ruota</span></button><button type="button" data-a="via">${ic("via")}<span>Elimina</span></button><button type="button" data-a="piu" ${S.pag.length >= o.max ? "disabled" : ""}>${ic("piu")}<span>Pagina</span></button></div>`;
      $(".scx-p img").src = p.url; if (p.senza) { p.senza = false; msg("Bordi non trovati: usa «Ritaglia» per sistemarli."); }
      const rifai = async (f) => { occupato("Sistemo la pagina…"); try { f(); await sviluppa(p); } catch (e) { msg(e.message); } occupato(""); if (S.vivo) rivedi(); };
      $('[data-a="x"]').onclick = esci; box.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { if (b.dataset.f !== p.modo) rifai(() => { p.modo = S.modo = b.dataset.f; }); }); box.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { S.k = +b.dataset.k; rivedi(); });
      $('[data-a="taglia"]').onclick = () => taglia(p); $('[data-a="gira"]').onclick = () => rifai(() => { p.giri = (p.giri + 1) % 4; }); $('[data-a="piu"]').onclick = camera;
      $('[data-a="via"]').onclick = () => { S.pag.splice(S.k, 1); S.k = Math.max(0, S.k - 1); rivedi(); };
      $('[data-a="ok"]').onclick = () => { const r = { pagine: S.pag.map(x => ({ url: x.url, w: x.w, h: x.h })) }; r.pdf = () => pdf(r.pagine); chiudi(); o.fatto(r); };
      $('[data-a="ok"]').focus();
    }
    /* ---------------- 3. ritaglio a mano, con lente */
    function taglia(p) {
      let q = (p.q || INTERO).map(x => x.slice());
      box.innerHTML = `<div class="scx-t"><button type="button" class="scx-b" data-a="no" aria-label="Annulla">${ic("x")}</button><b>Sposta gli angoli sul foglio</b><button type="button" class="scx-ok" data-a="si">${ic("ok")}<span>Applica</span></button></div><div class="scx-c scx-tg"><canvas class="scx-q"></canvas></div>
        <div class="scx-z"><button type="button" data-a="auto">${ic("auto")}<span>Trova i bordi</span></button><button type="button" data-a="tutto">${ic("foto")}<span>Foto intera</span></button></div>`;
      const c = $(".scx-q"), x = c.getContext("2d"), cont = $(".scx-tg"); let G = {}, sel = -1; const im = riduci(p.src, 1600);
      const misura = () => { const r = cont.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); c.width = r.width * d; c.height = r.height * d; c.style.width = r.width + "px"; c.style.height = r.height + "px"; const m = 26 * d, k = Math.min((c.width - 2 * m) / im.width, (c.height - 2 * m) / im.height); G = { d, k, w: im.width * k, h: im.height * k, X: (c.width - im.width * k) / 2, Y: (c.height - im.height * k) / 2 }; dis(); };
      const pt = (a) => [G.X + a[0] * G.w, G.Y + a[1] * G.h];
      const dis = () => { x.clearRect(0, 0, c.width, c.height); x.drawImage(im, G.X, G.Y, G.w, G.h); const P = q.map(pt); x.fillStyle = "rgba(8,12,22,.55)"; x.beginPath(); x.rect(G.X, G.Y, G.w, G.h); P.forEach((a, i) => x[i ? "lineTo" : "moveTo"](a[0], a[1])); x.closePath(); x.fill("evenodd"); x.beginPath(); P.forEach((a, i) => x[i ? "lineTo" : "moveTo"](a[0], a[1])); x.closePath(); x.lineWidth = 2.5 * G.d; x.strokeStyle = "#60a5fa"; x.stroke();
        P.forEach((a, i) => { x.beginPath(); x.arc(a[0], a[1], (i === sel ? 15 : 12) * G.d, 0, 7); x.fillStyle = "rgba(255,255,255,.92)"; x.fill(); x.lineWidth = 3 * G.d; x.stroke(); });
        if (sel >= 0) { const a = P[sel], R = 58 * G.d, sx = a[0] < c.width / 2 ? c.width - R - 10 * G.d : R + 10 * G.d, sy = R + 10 * G.d, z = 2.6; x.save(); x.beginPath(); x.arc(sx, sy, R, 0, 7); x.clip(); x.fillStyle = "#0b1020"; x.fillRect(sx - R, sy - R, 2 * R, 2 * R); x.drawImage(im, sx - q[sel][0] * G.w * z, sy - q[sel][1] * G.h * z, G.w * z, G.h * z); x.restore(); x.beginPath(); x.arc(sx, sy, R, 0, 7); x.lineWidth = 3 * G.d; x.strokeStyle = "#fff"; x.stroke(); x.beginPath(); x.moveTo(sx - 12 * G.d, sy); x.lineTo(sx + 12 * G.d, sy); x.moveTo(sx, sy - 12 * G.d); x.lineTo(sx, sy + 12 * G.d); x.lineWidth = 1.5 * G.d; x.strokeStyle = "#60a5fa"; x.stroke(); } };
      const qui = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * G.d, (e.clientY - r.top) * G.d]; }; let dx = 0, dy = 0;
      c.onpointerdown = (e) => { const a = qui(e); let v = 60 * G.d; sel = -1; q.map(pt).forEach((b, i) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < v) { v = d; sel = i; dx = b[0] - a[0]; dy = b[1] - a[1]; } }); if (sel >= 0) { c.setPointerCapture(e.pointerId); dis(); } };
      c.onpointermove = (e) => { if (sel < 0) return; const a = qui(e); q[sel] = [Math.max(0, Math.min(1, (a[0] + dx - G.X) / G.w)), Math.max(0, Math.min(1, (a[1] + dy - G.Y) / G.h))]; dis(); }; c.onpointerup = c.onpointercancel = () => { sel = -1; dis(); };
      const ro = new ResizeObserver(misura); ro.observe(cont); misura(); const fine = () => ro.disconnect();
      $('[data-a="no"]').onclick = () => { fine(); rivedi(); }; $('[data-a="tutto"]').onclick = () => { q = INTERO.map(a => a.slice()); dis(); };
      $('[data-a="auto"]').onclick = async () => { const r = await bordi(p.src); if (r) { q = r.q; dis(); } else msg("Non riconosco i bordi: sposta gli angoli con il dito."); };
      $('[data-a="si"]').onclick = async () => { const ar = Math.abs(q.reduce((s, a, i) => { const n = q[(i + 1) % 4]; return s + a[0] * n[1] - n[0] * a[1]; }, 0)) / 2; if (ar < .02) { msg("L'area scelta è troppo piccola."); return; } fine(); occupato("Sistemo la pagina…"); try { p.q = q; await sviluppa(p); } catch (e) { msg(e.message); } occupato(""); if (S.vivo) rivedi(); };
    }
    if (o.file && o.file.length) daFile(o.file); else camera();
  }
  /* ======================================================= lettura dei moduli: dal testo dell'OCR alle voci
     Prudente: riempie solo ciò che riconosce accanto all'etichetta stampata; la scrittura a mano va sempre controllata. */
  const NB = (s) => s.replace(/[|\[\]{}]+/g, " ").replace(/[_.…·•]{3,}/g, " ").replace(/[\s_]+/g, " ").replace(/^[\s:.,;*\-–—|]+|[\s:;,|*\-–—]+$/g, "").trim();
  const ET = { completo: /nome\s+e\s+cognome/, cognome: /cognome/, nome: /nome/, luogo_nascita: /nat[oa](?:\s*\/\s*a)?\s+a\b/, nascita: /data\s+di\s+nascita/, comune_residenza: /residente\s+in(?:\s*\(\s*comune\s*\))?/, indirizzo: /via\s+e\s+(?:numero\s+civico|n\.?\s*civico)/, email: /e\s*-?\s*mail/, cellulare: /cellulare/, telefono: /telefono/,
    ente: /associazione\s+o\s+ente|ente\s+o\s+associazione/, qualifica: /competenza\s+o\s+professione/, luogo: /indirizzo\s+o\s+luogo\s+preciso|luogo\s+preciso|via,?\s+civico\s+o\s+punto\s+di\s+raccolta/, titolo: /titolo(?:\s*\([^)]*\))?/, descrizione: /descrizione\s+del\s+problema|descrizione\s+dettagliata|descrizione/,
    da_quando: /da\s+quando\s+si\s+presenta/, benefici: /benefici\s+per\s+il\s+quartiere/, realizzazione: /come\s+si\s+potrebbe\s+realizzare/, soluzione: /proposta\s+di\s+soluzione/, competenze: /competenze\s+(?:o\s+abilitazioni\s+utili|che\s+metto\s+a\s+disposizione)/, limitazioni: /limitazioni\s+da\s+segnalare[^\n:]*/, motivo: /perch[eé]['’]?\s+(?:vuoi|vuole|vorrei|desider\w+)\s+partecipare|motivo\s+della\s+richiesta/ };
  const LUNGHI = ["luogo", "descrizione", "benefici", "realizzazione", "soluzione", "competenze", "motivo"];
  const FERMI = /^\s*(?:\d\.\s|zona\b|tema\b|ambito\b|argomento\b|tipo\b|gravit|gi[aà]\s+segnalat|se\s+s[iì]|punto\s+sulla|documento\s+di|numero\s+del\s+doc|chiede\b|dichiar|informativa|consenso|presa\s+visione|data\b|firma\b|il\/la\s|vuoi\s+part|rapporto\s+con|per\s+quali|giorni\b|fasce|frequenza|genitore|recapito|riservato|a\s+quali\s+tavoli|allegat|comitato\b|modulo\b)/i;
  const mesi = { gen: 1, feb: 2, mar: 3, apr: 4, mag: 5, giu: 6, lug: 7, ago: 8, set: 9, ott: 10, nov: 11, dic: 12 };
  function data(s) { s = String(s || "").replace(/[oO](?=\d)|(?<=\d)[oO]/g, "0").replace(/[lI](?=\d)|(?<=\d)[lI]/g, "1"); if (/\d\s*[\/.\-|]\s*\d/.test(s)) s = s.replace(/\s+/g, ""); let m = s.match(/(\d{1,2})\s*[\/.\-\s|]\s*(\d{1,2})\s*[\/.\-\s|]\s*(\d{4}|\d{2})\b/), g, k, a; if (m) { g = +m[1]; k = +m[2]; a = +m[3]; } else { m = s.toLowerCase().match(/(\d{1,2})\s+([a-z]{3})[a-z]*\s+(\d{4})/); if (!m || !mesi[m[2]]) return ""; g = +m[1]; k = mesi[m[2]]; a = +m[3]; }
    if (a < 100) a += a > (new Date().getFullYear() % 100) ? 1900 : 2000; const d = new Date(a, k - 1, g); return d.getFullYear() === a && d.getMonth() === k - 1 && d.getDate() === g && a > 1900 && d <= new Date() ? a + "-" + String(k).padStart(2, "0") + "-" + String(g).padStart(2, "0") : ""; }
  const maiu = (s) => s === s.toUpperCase() || s === s.toLowerCase() ? s.toLowerCase().replace(/(^|[\s'’\-])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase()) : s;
  function leggi(testo, campi) {
    const R = String(testo || "").replace(/\r/g, "").split("\n").map(r => r.replace(/[☐☑☒□■▢◻]/g, " ").trim()).filter(r => r !== ""), V = {}, K = Object.keys(ET).filter(k => !campi || campi.includes(k) || (k === "completo" && campi.includes("nome")));
    const trovaE = (r) => { const O = []; for (const k of Object.keys(ET)) { const re = new RegExp("(^|[\\s:_.…|])(" + ET[k].source + ")(?=\\s*[*:)_.…]|\\s|$)", "ig"); let m; while ((m = re.exec(r))) { O.push({ k, i: m.index + m[1].length, f: m.index + m[0].length }); if (re.lastIndex === m.index) re.lastIndex++; } }
      O.sort((a, b) => a.i - b.i || (b.f - b.i) - (a.f - a.i)); const U = []; O.forEach(e => { const u = U[U.length - 1]; if (!u || e.i >= u.f) U.push(e); }); return U.filter((e, i) => { const pr = r.slice(i ? U[i - 1].f : 0, e.i), dp = r.slice(e.f); return i && /^\s*\*?\s*$/.test(pr) ? true : i === 0 ? pr.trim().length < 3 || /^\s*[*]?\s*:/.test(dp) : /^\s*[*]?\s*[:_.…]/.test(dp) || /[_.…]{2,}\s*$|\s{2,}$/.test(pr); }); };
    /* etichette in fila («Cognome   Nome») e valori sotto, su una riga o su più righe: i valori si danno alle etichette in attesa */
    const SALTA = /^\s*(?:in stampatello|facoltativ|via e civico,|un riferimento|punto di riferimento|\(?(?:una sola|anche pi[uù])|scrivere in|le voci con|barrare|pagina \d|n\. pratica)|riferimento per trovare|modulo da compilare a mano|pagina\s+\d+\s+di\s+\d/i;
    let ult = null, coda = [], dato = false; const met = (k, t, segue) => { t = NB(t); if (!t || !k) return false; if (V[k] && !segue) return false; V[k] = V[k] ? V[k] + " " + t : t; return true; };
    const dai = (r) => { const togli = (k) => { coda = coda.filter(x => x !== k); };
      if (coda.includes("email") && /@/.test(r)) { met("email", r); togli("email"); return; }
      if (coda.includes("nascita")) { const m = r.match(/\d[\d\s\/.\-|oOlI]{5,}\d/); if (m && data(m[0])) { met("nascita", m[0]); togli("nascita"); r = r.replace(m[0], "  "); if (!NB(r) || !coda.length) return; } }
      const T = coda.filter(k => k === "telefono" || k === "cellulare"); if (T.length && /^[\d\s+.\/\-oO]{6,}$/.test(r)) { met(T[0], r); togli(T[0]); return; }
      const F = coda.filter(k => !/^(nascita|email|telefono|cellulare)$/.test(k)); if (!F.length) return;
      if (F.length > 1 && !LUNGHI.includes(F[0])) { let P = r.split(/\s{2,}|\t|[|\[\]{}]+/).map(NB).filter(Boolean); if (P.length === 1 && NB(r).split(" ").length === F.length) P = NB(r).split(" "); if (P.length === F.length) { F.forEach((k, i) => { met(k, P[i]); togli(k); }); return; } }
      met(F[0], r, LUNGHI.includes(F[0])); if (!LUNGHI.includes(F[0])) togli(F[0]); else { ult = F[0]; coda = [F[0]]; } };
    R.forEach((r) => { if (SALTA.test(r)) return; const E = trovaE(r);
      if (E.length) { if (dato) coda = []; dato = false; ult = null; E.forEach((e, i) => { if (!met(e.k, r.slice(e.f, i + 1 < E.length ? E[i + 1].i : undefined).replace(/^\s*\*?\s*\([^)]*\)/, "")) && !V[e.k]) coda.push(e.k); }); return; }
      if (FERMI.test(r)) { coda = []; ult = null; return; } if (coda.length) { dato = true; dai(r); } });
    const o = {}; const metti = (k, v) => { if (v && K.includes(k) && (!campi || campi.includes(k))) o[k] = v; };
    const soloN = (s) => { s = NB(String(s || "").replace(/[^A-Za-zÀ-ÿ'’\-\s]/g, " ")); return s.length > 1 && s.length < 60 ? maiu(s) : ""; };
    let n = soloN(V.nome), c = soloN(V.cognome); const cc = soloN(V.completo);
    if (campi && !campi.includes("cognome")) metti("nome", cc || NB(n + " " + c)); else { if (cc && !n && !c) { const p = cc.split(" "); n = p.slice(0, p.length > 2 ? -1 : 1).join(" "); c = p[p.length - 1]; } metti("nome", n); metti("cognome", c); }
    const tutto = R.join("\n"), em = (String(V.email || "").replace(/\s*([@.])\s*/g, "$1").match(/[\w.+-]+@[\w-]+\.[\w.-]*\w/) || [""])[0].toLowerCase(); metti("email", em);
    const tel = (s) => { const d = String(s || "").replace(/[oO]/g, "0").replace(/[^\d+]/g, ""); return /^(\+39)?\d{6,11}$/.test(d) ? d.replace(/^(\+39)?(\d{3})(\d+)$/, (m, a, b, e) => (a ? a + " " : "") + b + " " + e) : ""; };
    metti("telefono", tel(V.telefono) || tel(V.cellulare)); metti("cellulare", tel(V.cellulare) || tel(V.telefono)); metti("nascita", data(V.nascita));
    ["luogo_nascita", "comune_residenza"].forEach(k => metti(k, soloN(V[k]))); ["indirizzo", "ente", "qualifica", "titolo", "da_quando", "limitazioni", ...LUNGHI].forEach(k => { const t = NB(V[k] || ""); if (t.length > 2) metti(k, t.slice(0, 3000)); });
    return { valori: o, testo: tutto };
  }
  /* ======================================================= riquadro «Scansiona il modulo» in testa ai moduli cartacei
     o: pagine [{data,name}] (elenco vivo), max, titolo, b1/b2 (classi dei pulsanti), cambia(), vedi(a,i), toast(t), leggi(pdfB64) → testo, campi, riempi(valori, testo) → quante voci */
  function riquadro(o) {
    const box = document.createElement("div"); box.className = "scr-b"; let testo = o.letto || "", n = -1, corso = false;
    const jpg = (a) => new Promise((ok) => { const im = new Image(); im.onload = () => ok({ url: a.data, w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => ok(null); im.src = a.data; });
    async function leggiOra(b) {
      if (corso) return; corso = true; b.disabled = true; b.textContent = "Leggo il foglio… (5-15 secondi)";
      try { const P = (await Promise.all(o.pagine.map(jpg))).filter(Boolean); testo = await o.leggi(pdf(P)); n = o.riempi(leggi(testo, o.campi).valori, testo); o.toast(n ? n + (n === 1 ? " voce letta" : " voci lette") + ": controllale con il foglio." : "Nessuna voce riconosciuta: scrivile a mano guardando il foglio."); }
      catch (e) { o.toast("Lettura non riuscita: " + e.message); } corso = false; if (box.isConnected) dis();
    }
    function dis() {
      const P = o.pagine, pieno = P.length >= o.max;
      box.innerHTML = `<div class="scr-h"><span class="scr-i">${ic("auto")}</span><span><b></b><small>${P.length ? "Controlla che si legga bene. Puoi aggiungere " + (pieno ? "al massimo " + o.max + " pagine." : "il retro o altre pagine.") : "Inquadra il foglio: l'app trova i bordi, lo raddrizza e toglie le ombre. Fronte e retro, con la firma visibile."}</small></span></div>
        ${P.length ? `<div class="scr-pg">${P.map((a, i) => `<figure><img alt="Pagina ${i + 1} del modulo" data-v="${i}"><button type="button" data-x="${i}" aria-label="Togli la pagina ${i + 1}">×</button><figcaption>Pag. ${i + 1}</figcaption></figure>`).join("")}</div>` : ""}
        <div class="scr-az"><button type="button" class="${P.length ? o.b2 : o.b1}" data-a="scan" ${pieno ? "disabled" : ""}>${P.length ? "Aggiungi una pagina" : "Scansiona con la fotocamera"}</button>${P.length ? (o.leggi ? `<button type="button" class="${o.b1}" data-a="leggi">Leggi il testo e compila</button>` : "") : `<button type="button" class="${o.b2}" data-a="foto">Scegli una foto</button>`}</div>
        ${testo ? `<details class="scr-let"><summary>Testo letto dal foglio</summary><pre></pre></details>` : ""}${P.length && o.leggi ? `<small class="scr-let">La lettura è sicura sullo stampato, incerta sulla scrittura a mano: le voci riempite sono segnate, confrontale sempre con il foglio.</small>` : ""}`;
      box.querySelector(".scr-h b").textContent = o.titolo; if (o.obbligo) { const r = document.createElement("span"); r.className = "req"; r.textContent = " *"; box.querySelector(".scr-h b").append(r); } box.querySelectorAll("[data-v]").forEach(i => { i.src = o.pagine[+i.dataset.v].data; i.onclick = () => o.vedi && o.vedi(o.pagine[+i.dataset.v], +i.dataset.v); });
      if (testo) box.querySelector("pre").textContent = testo; box.querySelectorAll("[data-x]").forEach(b => b.onclick = () => { o.pagine.splice(+b.dataset.x, 1); o.cambia && o.cambia(); dis(); });
      const scan = (file) => apri({ titolo: o.titolo, azione: "Usa", max: o.max - o.pagine.length, file, fatto: (r) => { r.pagine.forEach(p => o.pagine.push(o.pagina ? o.pagina(p.url, o.pagine.length + 1) : { data: p.url, name: "modulo_" + (o.pagine.length + 1) + ".jpg" })); o.cambia && o.cambia(); dis(); } });
      box.querySelector('[data-a="scan"]').onclick = () => scan(null); const f = box.querySelector('[data-a="foto"]'); if (f) f.onclick = () => { const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.multiple = true; i.onchange = () => { if (i.files.length) scan([...i.files]); }; i.click(); };
      const l = box.querySelector('[data-a="leggi"]'); if (l) l.onclick = () => leggiOra(l);
    }
    dis(); box.ridisegna = dis; return box;
  }
  return { apri, riquadro, leggi, pdf, _prova: { MOTORE, sviluppa, bordi } };
})();

;/* Gestionale 2.9.5 – Tavoli tematici e Riunioni del Direttivo (regole di lavoro: Regolamento interno in bozza).
   Tavoli: li istituiscono i Coordinatori con la delibera del Direttivo; Referente e vice convocano e scrivono il resoconto (modulo VTA);
   le pratiche si assegnano al Tavolo; le proposte dei resoconti vanno al Direttivo, che le decide (lo registrano i Coordinatori).
   Riunioni del Direttivo: convocano i Coordinatori (preavviso 5 giorni, urgenza 48 ore con motivo), i componenti rispondono,
   in seduta si registrano presenze e numero legale e si prepara il verbale; un terzo dei componenti può chiedere la convocazione.
   Aderenti e volontari del nucleo non hanno accesso: tutto qui è riservato al Direttivo (i controlli veri sono nell'archivio). */
function creaTavoli(G) {
  const { el, toast, api, isCoord, isM, svgI, S, connected, openRecord, openNew, ic, relazioneModelli, registraEsterno } = G, apiC = G.apiC || api;
  /* 2.10 logo del Tavolo, ricerca senza accenti */
  const norm = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’'`.,;:_\-\/]+/g, " ").replace(/\s+/g, " ").trim();
  const iniziali = (n) => String(n || "").split(/[\s,]+/).filter(w => w.length > 2).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "T";
  const gen = () => (typeof MARCHIO !== "undefined" && MARCHIO.logoTavoli) || "";      // 2.16 senza un logo proprio il Tavolo mostra quello dei Tavoli tematici
  const logoT = (t, cls) => !t.logo && gen() ? el("img", { class: "tv-logo " + (cls || ""), src: gen(), alt: "" }) : t.logo ? el("img", { class: "tv-logo " + (cls || ""), src: t.logo, alt: "Logo del Tavolo " + t.nome }) : el("span", { class: "tv-logo vuoto " + (cls || ""), "aria-hidden": "true" }, iniziali(t.nome));
  let D = null, prgId = null, selT = null, tabT = "info", selS = null, inCarico = null;
  const io = () => S.settings.operatore?.nome || "";
  const chip = (t, tono) => el("span", { class: "chipx " + (tono || "") }, t);
  const ST_P = { "Da decidere": "warn", Approvata: "ok", Rinviata: "info", Respinta: "acc" };
  const ST_S = { Bozza: "", Convocata: "info", "In corso": "warn", Chiusa: "ok", "Richiesta in firma": "warn", "Richiesta completa": "acc", "Richiesta evasa": "ok" };
  const RISP = { "Ci sono": "ok", "In video": "info", "Non posso": "warn" };
  const PRES = ["Presente", "Collegato", "Assente giustificato", "Assente"];
  const dIt = (s) => { const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + "/" + m[2] + "/" + m[1] : String(s || ""); };
  const dObj = (s, h) => { const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return null; const [hh, mm] = String(h || "00:00").split(":"); return new Date(+m[1], +m[2] - 1, +m[3], +hh || 0, +mm || 0); };
  const quando = (s) => { const d = dObj(s.data, s.ora); return d ? d.toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" }).toUpperCase() + " · " + (s.ora || "") : "—"; };
  const quandoL = (s) => { const d = dObj(s.data, s.ora); return d ? d.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + (s.ora ? ", ore " + s.ora : "") : "—"; };

  async function carica(forza) {
    if (!connected()) { D = null; return null; }
    if (D && !forza) return D;
    try { D = await apiC("tavoli_list"); S.tavoli = D.tavoli; } catch (e) { toast(e.message, "warn"); D = null; }
    return D;
  }
  function foglio(titolo, ...corpo) {
    const close = () => { sh.remove(); document.removeEventListener("keydown", esc); };
    const esc = (e) => { if (e.key === "Escape") close(); };
    const sh = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sh) close(); } }, el("div", { class: "sheet msheet tv-sheet", role: "dialog", "aria-label": titolo },
      el("div", { class: "msheet-h" }, el("b", {}, titolo), el("button", { type: "button", class: "mic-btn", "aria-label": "Chiudi", onclick: close }, ic("close"))), ...corpo));
    document.body.append(sh); document.addEventListener("keydown", esc);
    const f = sh.querySelector("input,select,textarea"); if (f) setTimeout(() => f.focus(), 30);
    return { sh, close };
  }
  const campo = (lab, inp, help) => el("div", { class: "field" }, el("label", { class: "lab", for: inp && inp.id && /^(INPUT|SELECT|TEXTAREA)$/.test(inp.tagName) ? inp.id : null }, lab), inp, help ? el("p", { class: "hint" }, help) : null);
  const sel = (id, opts, val) => { const s = el("select", { id }); opts.forEach(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; s.append(el("option", { value: v }, l)); }); if (val != null) s.value = val; return s; };
  const bloccato = (msg) => el("div", { class: "box" }, msg);
  async function rifai(box, fn) { box.innerHTML = ""; box.append(el("p", { class: "hint" }, "Caricamento…")); await carica(true); box.innerHTML = ""; fn(box); }
  const semaforo = (r) => !r ? null : r.giorni == null ? chip("Nessuna relazione", "warn")
    : r.scaduta ? chip("Relazione scaduta da " + (r.giorni - r.scadenza) + (r.giorni - r.scadenza === 1 ? " giorno" : " giorni"), "acc")
    : chip("Relazione al Direttivo entro " + r.mancano + (r.mancano === 1 ? " giorno" : " giorni"), r.mancano <= 7 ? "warn" : "ok");

  /* ============================================================ TAVOLI TEMATICI */
  async function render(col) {
    const box = el("div", { class: "tv" }); col.append(box);
    if (isM()) col.prepend(el("div", { class: "mtitle" + (gen() ? " con-lg" : "") }, gen() ? el("img", { class: "ph-lg", src: gen(), alt: "" }) : null, el("h2", {}, "Tavoli tematici"), el("span", {}, "Studiano e propongono: decide il Direttivo")));
    if (!connected()) { box.append(bloccato("Collegati all'archivio per vedere i Tavoli tematici.")); return; }
    box.append(el("p", { class: "hint" }, "Caricamento…")); await carica(true); box.innerHTML = "";
    if (!D) { box.append(bloccato("Tavoli non disponibili in questo momento.")); return; }
    disegna(box);
  }
  function disegna(box) {
    box.innerHTML = "";
    const T = D.tavoli || [], attesa = (D.proposte || []).filter(p => p.stato === "Da decidere");
    if (!isM() || !selT || selT === "__proposte") box.append(el("div", { class: "tv-az" },
      D.coordinatore ? el("button", { type: "button", class: "btn primary", id: "tv-nuovo", onclick: () => formTavolo(null, box) }, "+ Istituisci un Tavolo") : null,
      el("button", { type: "button", class: "btn", id: "tv-proposte", onclick: () => { selT = "__proposte"; disegna(box); } }, "Proposte in attesa del Direttivo · " + attesa.length)));
    if (selT === "__proposte") { box.append(pannelloProposte(box)); return; }
    /* 2.10.1 richieste di istituire nuovi Tavoli (dall'App Direttivo o da resoconti e schede con un Tavolo «Altro») */
    if (D.coordinatore && (D.nuovi || []).length) box.append(el("div", { class: "tv-box tv-rich", id: "tv-nuovi" }, el("h3", {}, "Richieste di nuovi Tavoli · " + D.nuovi.length),
      ...D.nuovi.map(n => el("div", { class: "tv-row" }, el("span", { class: "tv-row-t" }, el("b", {}, n.nome), el("small", {}, "Chiesto da " + n.da + " il " + String(n.t || "").slice(0, 10) + (n.motivo ? " · " + n.motivo : ""))),
        ...(n.doc || []).map(d => el("button", { type: "button", class: "btn small", onclick: () => openRecord(d) }, "Apri " + d)),
        el("button", { type: "button", class: "btn small primary", "data-istituisci": n.id, onclick: () => formTavolo(null, box, n) }, "Istituisci"),
        el("button", { type: "button", class: "link small", onclick: async () => { if (!confirm("Archiviare la richiesta «" + n.nome + "»?")) return; try { await api("tavolo_proposta_chiudi", { id: n.id }); toast("Richiesta archiviata.", "ok"); rifai(box, disegna); } catch (e) { toast(e.message, "warn"); } } }, "Archivia"))),
      el("p", { class: "hint" }, "Il Tavolo si istituisce con la delibera del Direttivo: porta la richiesta in seduta, poi usa «Istituisci».")));
    if (!T.length) { box.append(el("div", { class: "tv-vuoto" }, el("b", {}, "Nessun Tavolo tematico."), el("p", {}, "Il Direttivo può istituire Tavoli su verde e beni comuni, strade e viabilità, ambiente e rifiuti, scuole e socialità. " + (D.coordinatore ? "Usa «Istituisci un Tavolo» indicando la delibera." : "Li istituiscono i Coordinatori.")))); return; }
    if (!selT || !T.some(t => t.id === selT)) selT = isM() ? null : (T.find(t => t.ruolo) || T.find(t => t.stato === "Attivo") || T[0]).id;
    const ord = T.slice().sort((x, y) => (x.stato !== "Attivo") - (y.stato !== "Attivo") || !x.ruolo - !y.ruolo), lista = el("div", { class: "tv-scelta" }, ...ord.map(x => cartaT(x, box))), t = T.find(x => x.id === selT);
    if (isM()) { if (!t) { box.append(lista); return; } box.append(el("button", { type: "button", class: "link tv-back", onclick: () => { selT = null; disegna(box); window.scrollTo(0, 0); } }, "← Tutti i Tavoli"), scheda(t, box)); return; }
    if (T.length > 1 || !t) box.append(lista); if (t) box.append(scheda(t, box));
  }
  /* 2.26 pagina rivista: in alto i Tavoli da scegliere, sotto la scheda a tutta larghezza (testata, numeri che portano alle sezioni, schede) */
  const persIn = (n) => String(n || "").trim().split(/\s+/).filter(Boolean).map(w => w[0]).filter((x, i, a) => i === 0 || i === a.length - 1).join("").toUpperCase();
  const prossima = (t) => { const o = Date.now() - 3 * 36e5; return (t.sedute || []).filter(s => /^(Convocata|In corso)$/.test(s.stato) && (dObj(s.data, s.ora) || 0) >= o).sort((a, b) => dObj(a.data, a.ora) - dObj(b.data, b.ora))[0] || null; };
  const daFare = (t) => (t.guida || D.coordinatore ? (t.richieste || []).filter(r => r.stato === "In attesa").length + (t.inoltri || []).length : 0);
  const apriTab = (k, t, box) => { const era = tabT; tabT = k; prgId = null; if (era === "schede" || k === "schede") disegna(box); else box.querySelector(".tv-det").replaceWith(scheda(t, box)); };
  function cartaT(t, box) {
    const n = daFare(t), r = t.relazione || {}, tono = t.stato !== "Attivo" ? "" : r.scaduta ? "acc" : r.giorni == null || r.mancano <= 7 ? "warn" : "ok", p = prossima(t), pl = (x, a, b) => x + " " + (x === 1 ? a : b);
    return el("button", { type: "button", class: "tv-card" + (t.id === selT ? " on" : "") + (t.stato !== "Attivo" ? " off" : ""), "data-id": t.id, "aria-pressed": t.id === selT ? "true" : "false", onclick: () => { selT = t.id; tabT = "info"; prgId = null; disegna(box); if (isM()) window.scrollTo(0, 0); } },
      logoT(t, "m"), el("span", { class: "tv-card-t" }, el("b", {}, t.nome), el("small", {}, t.ruolo ? "Sei " + t.ruolo : "Referente " + (t.referente || "da nominare")),
        el("small", { class: "tv-card-c" }, pl(t.pratiche.length, "pratica", "pratiche") + " · " + pl((t.schede || []).length, "progetto", "progetti") + (p ? " · riunione " + dIt(p.data).slice(0, 5) : ""))),
      n ? el("span", { class: "tv-num", title: n + " da valutare", "aria-label": n + " da valutare" }, String(n)) : t.stato !== "Attivo" ? chip(t.stato, "") : tono !== "ok" ? el("span", { class: "tv-dot " + tono, title: r.scaduta ? "Relazione al Direttivo scaduta" : "Relazione al Direttivo da fare" }) : null);
  }
  function scheda(t, box) {
    const att = t.proposte.filter(p => p.stato === "Da decidere").length, r = t.relazione || {}, pr = prossima(t), guida = t.guida || D.coordinatore;
    const tabs = [["info", "Panoramica", 0], ["pratiche", "Pratiche", (t.inoltri || []).length && guida ? t.inoltri.length : 0], ["schede", "Progetti", 0], ["riunioni", "Riunioni e resoconti", 0], ["proposte", "Proposte", 0]];
    const corpo = el("div", { class: "tv-corpo" }), vai = (k) => () => apriTab(k, t, box);
    const num = (k, v, l, tono) => el("button", { type: "button", class: "tv-k" + (tono ? " " + tono : ""), "data-vai": k, onclick: vai(k) }, el("b", {}, v), el("span", {}, l));
    const s = el("section", { class: "tv-det" },
      el("div", { class: "tv-det-h" }, logoT(t, "l"),
        el("div", { class: "tv-det-n" }, el("h2", {}, t.nome), t.materia ? el("p", {}, t.materia) : null,
          el("div", { class: "tv-gu" }, ...[[t.referente, "Referente"], [t.vice, "Vice"]].filter(x => x[0]).map(([n, l]) => el("span", {}, el("i", { "aria-hidden": "true" }, persIn(n)), el("span", {}, el("b", {}, n), el("small", {}, l)))))),
        el("div", { class: "tv-det-a" }, chip(t.stato, t.stato === "Attivo" ? "ok" : ""), guida && t.stato !== "Chiuso" ? el("button", { type: "button", class: "btn small", id: "tv-logo-b", onclick: () => cambiaLogo(t, box) }, svgI("foto", 15), t.logo ? "Cambia il logo" : "Aggiungi il logo") : null)),
      el("div", { class: "tv-ks" }, num("pratiche", String(t.pratiche.length), t.pratiche.length === 1 ? "pratica assegnata" : "pratiche assegnate"), num("schede", String((t.schede || []).length), (t.schede || []).length === 1 ? "progetto" : "progetti"),
        num("proposte", String(att), att === 1 ? "proposta da decidere" : "proposte da decidere", att ? "warn" : ""), num("riunioni", pr ? dIt(pr.data).slice(0, 5) + (pr.ora ? " · " + pr.ora : "") : "—", pr ? "prossima riunione" : "nessuna riunione convocata"),
        t.stato === "Attivo" ? num("riunioni", r.giorni == null ? "Da fare" : r.scaduta ? "Scaduta" : r.mancano + (r.mancano === 1 ? " giorno" : " giorni"), r.giorni != null && !r.scaduta ? "alla prossima relazione" : "relazione al Direttivo", r.scaduta ? "acc" : r.giorni == null || r.mancano <= 7 ? "warn" : "ok") : null),
      el("div", { class: "tv-nav", role: "tablist" }, ...tabs.map(([k, l, n]) => el("button", { type: "button", role: "tab", "aria-selected": tabT === k ? "true" : "false", class: tabT === k ? "on" : "", "data-tab": k, onclick: vai(k) }, l, n ? el("span", { class: "tv-num" }, String(n)) : null))),
      corpo);
    const parti = tabT === "pratiche" ? tabPratiche(t, box) : tabT === "schede" ? tabSchede(t, box) : tabT === "riunioni" ? tabRiunioni(t, box) : tabT === "proposte" ? [APPUNTI.perTavolo(t, guida && t.stato === "Attivo", () => rifai(box, disegna)), el("h3", { class: "tv-h3" }, "Proposte del Tavolo al Direttivo")].concat(tabProposte(t.proposte, box)) : tabInfo(t, box);
    corpo.append(...parti.filter(Boolean));
    if (tabT === "schede") requestAnimationFrame(() => { const b = s.querySelector("#tv-prj"); if (b && b.isConnected) PROGETTI.render(b, TP(t), prgId); });
    requestAnimationFrame(() => { const n = s.querySelector(".tv-nav"), o = n && n.querySelector(".on"); if (o && n.scrollWidth > n.clientWidth) n.scrollLeft = o.offsetLeft - 16; });
    return s;
  }
  const kv = (rows) => el("dl", { class: "tv-kv" }, ...rows.filter(r => r[1]).flatMap(([k, v]) => [el("dt", {}, k), el("dd", {}, v)]));
  /* componenti in gruppi: Direttivo, aderenti, volontari dell'Albo, partecipanti esterni (con lo stato della tessera) */
  function elencoMembri(t, box) {
    const M = t.membri || [], cap = [[t.referente, "Referente"], [t.vice, "Vice"]].filter(x => x[0]).map(([nome, ruolo]) => ({ tipo: "Direttivo", nome, ruolo })), out = [];
    const riga = (m) => el("li", { class: "tv-p", "data-membro": m.nome }, el("i", { class: "tv-av t-" + m.tipo.toLowerCase(), "aria-hidden": "true" }, persIn(m.nome)),
      el("span", { class: "tv-p-n" }, el("b", {}, m.nome), el("small", {}, [m.tipo === "Esterno" ? "" : m.ruolo, m.ente, m.contatto].filter(Boolean).join(" · ") || (m.tipo === "Esterno" ? "Esperto invitato" : "Componente"))),
      m.tipo === "Esterno" && !m.tessera ? chip("Senza tessera", "warn") : null,
      m.tipo === "Esterno" && !m.tessera && !m.registrato && D.coordinatore && t.stato === "Attivo" && registraEsterno ? el("button", { type: "button", class: "btn small", "data-registra": m.nome, onclick: () => registraEsterno({ da: { nome: m.nome, ente: m.ente, contatto: m.contatto, tavolo: t.id }, dopo: () => rifai(box, disegna) }) }, "Registra e dai la tessera") : null);
    [["Direttivo", "Direttivo"], ["Aderente", "Aderenti"], ["Volontario", "Volontari dell'Albo"], ["Esterno", "Partecipanti esterni"]].forEach(([k, l]) => { const G = (k === "Direttivo" ? cap : []).concat(M.filter(m => m.tipo === k)); if (G.length) out.push(el("div", { class: "tv-gr", id: k === "Esterno" ? "tv-esterni" : null }, el("h4", {}, l + " · " + G.length), el("ul", {}, ...G.map(riga)))); });
    if (!M.length && t.nucleo) out.push(kv([["Nucleo stabile", t.nucleo]]));
    if (M.some(m => m.tipo === "Esterno" && !m.tessera)) out.push(el("p", { class: "hint" }, "Senza tessera il nome resta solo in questo elenco: la persona non vede il Tavolo nell'App Cittadino." + (D.coordinatore ? "" : " La tessera la rilasciano i Coordinatori.")));
    return out;
  }
  function tabInfo(t, box) {
    const n = (t.referente ? 1 : 0) + (t.vice ? 1 : 0) + (t.membri || []).length, r = t.relazione || {}, pr = prossima(t), guida = t.guida || D.coordinatore, apri = t.pratiche.filter(p => !/Chius|Accett|Archiv/i.test(p.stato)).slice(0, 3);
    return [richiesteBox(t, box),
      (t.inoltri || []).length && guida ? el("div", { class: "tv-avv" }, el("span", {}, el("b", {}, t.inoltri.length + (t.inoltri.length === 1 ? " pratica inoltrata" : " pratiche inoltrate") + " da valutare"), " dai componenti del Direttivo."), el("button", { type: "button", class: "btn small", onclick: () => apriTab("pratiche", t, box) }, "Vedi")) : null,
      el("div", { class: "tv-grid" },
        el("div", { class: "tv-col" },
          el("div", { class: "tv-box" }, el("h3", {}, "Obiettivi e delibera"), t.obiettivi ? el("p", { class: "tv-ob" }, t.obiettivi) : null, kv([["Delibera", t.delibera], ["Durata", t.durata || "Fino a revoca"], ["Istituito", t.istituito ? dIt(t.istituito) + (t.istituito_da ? " da " + t.istituito_da : "") : ""]])),
          el("div", { class: "tv-box" }, el("h3", {}, "Prossima riunione"), pr ? el("p", { class: "tv-ob" }, el("b", {}, quandoL(pr)), pr.luogo ? " · " + pr.luogo : "") : el("p", { class: "hint" }, "Nessuna riunione convocata."), t.guida && t.stato === "Attivo" ? el("button", { type: "button", class: "btn small", id: "tv-convoca-i", onclick: () => formSeduta({ organo: "Tavolo " + t.id, tavolo: t }, () => rifai(box, disegna)) }, "Convoca una riunione") : null),
          el("div", { class: "tv-box" }, el("h3", {}, "Relazione al Direttivo"), semaforo(t.relazione), el("p", { class: "hint" }, r.ultima ? "Ultimo resoconto del " + dIt(r.ultima) + ". Il resoconto firmato e trasmesso al Segretario vale come aggiornamento: almeno ogni " + r.scadenza + " giorni." : "Il Tavolo non ha ancora un resoconto: il primo va consegnato entro " + r.scadenza + " giorni dall'istituzione.")),
          apri.length ? el("div", { class: "tv-box" }, el("h3", {}, "Pratiche aperte"), el("div", { class: "tv-rows" }, ...apri.map(p => el("button", { type: "button", class: "tv-row", onclick: () => openRecord(p.id) }, el("span", { class: "tv-row-t" }, el("b", {}, p.oggetto || "(senza oggetto)"), el("small", {}, p.id + (p.zona ? " · " + p.zona : ""))), chip(p.stato, /Nuovo/.test(p.stato) ? "acc" : /lavoraz/i.test(p.stato) ? "warn" : "info"))))) : null),
        el("div", { class: "tv-box", id: "tv-persone" }, el("div", { class: "tv-box-h" }, el("h3", {}, "Componenti del Tavolo · " + n), guida && t.stato !== "Chiuso" ? el("button", { type: "button", class: "btn small", id: "tv-membri", onclick: () => membri(t, box) }, "Gestisci i componenti") : null, guida && t.stato === "Attivo" ? el("button", { type: "button", class: "btn small", id: "tv-ass", onclick: () => associazioniT(t, box) }, "Associazioni") : null),
          ...elencoMembri(t, box), el("p", { class: "hint" }, "Aderenti, volontari ed esterni lavorano al Tavolo dall'App Cittadino, con la loro tessera."))),
      D.coordinatore ? el("div", { class: "tv-az tv-fine" }, el("button", { type: "button", class: "btn", onclick: () => formTavolo(t, box) }, "Modifica il Tavolo"),
        t.stato === "Attivo" ? el("button", { type: "button", class: "btn", onclick: () => statoTavolo(t, "Sospeso", box) }, "Sospendi") : el("button", { type: "button", class: "btn", onclick: () => statoTavolo(t, "Attivo", box) }, "Riattiva"),
        t.stato !== "Chiuso" ? el("button", { type: "button", class: "btn", onclick: () => statoTavolo(t, "Chiuso", box) }, "Chiudi il Tavolo") : null) : null];
  }
  /* 2.9.8 componenti del Tavolo: altri componenti del Direttivo, aderenti e volontari cercati nell'archivio, esterni a mano */
  /* 2.27 associazioni intere nel Tavolo: entrano tutte le loro persone con la tessera */
  async function associazioniT(t, box) {
    let A; try { A = (await api("ass_elenco")).associazioni.filter(a => a.stato === "Attiva"); } catch (e) { toast(e.message, "warn"); return; }
    const ck = A.map(a => el("label", { class: "opt single" }, el("input", { type: "checkbox", value: a.id, checked: a.tavoli.includes(t.id) ? "checked" : null }), " " + a.nome + " (" + (a.persone.filter(p => p.tessera).length || "nessuna") + (a.persone.filter(p => p.tessera).length === 1 ? " persona" : a.persone.filter(p => p.tessera).length ? " persone" : "") + " con la tessera)"));
    const f = foglio("Associazioni nel Tavolo «" + t.nome + "»", el("p", { class: "hint" }, "Scegli l'associazione intera: entrano tutte le sue persone con la tessera, anche quelle aggiunte dopo. Per farla lavorare a un solo progetto apri il progetto e usa «Esterni»."), el("div", { class: "field" }, ...(ck.length ? ck : [el("p", { class: "hint" }, "Nessuna associazione registrata: le aggiungono i Coordinatori in «Aderenti, Albo e Direttivo» › «Associazioni».")])),
      el("div", { class: "inrow" }, ck.length ? el("button", { type: "button", class: "btn primary", id: "tv-ass-ok", onclick: async (e) => { const b = e.currentTarget; b.disabled = true; try { for (const l of ck) { const i = l.querySelector("input"), a = A.find(x => x.id === i.value); if (i.checked !== a.tavoli.includes(t.id)) await api("ass_tavoli", { id: a.id, tavoli: i.checked ? a.tavoli.concat(t.id) : a.tavoli.filter(x => x !== t.id) }); } f.close(); toast("Associazioni aggiornate.", "ok"); rifai(box, disegna); } catch (y) { b.disabled = false; toast(y.message, "warn"); } } }, "Salva") : null, el("button", { type: "button", class: "btn", onclick: () => f.close() }, "Chiudi")));
  }
  function membri(t, box) {
    const L = (t.membri || []).map(m => Object.assign({}, m)), base = L.map(m => m.tipo + "|" + String(m.nome).trim().toLowerCase());
    const RU = { Direttivo: ["Nucleo stabile", "Partecipante"], Aderente: ["Nucleo stabile", "Partecipante"], Volontario: ["Partecipante"], Esterno: ["Esperto invitato"] };
    const elenco = el("div", { class: "tv-mem tv-mem-ed" });
    const ridisegna = () => { elenco.innerHTML = "";
      if (!L.length) elenco.append(el("p", { class: "hint" }, "Nessun componente oltre a Referente e vice."));
      L.forEach((m, i) => { const r = el("select", { "aria-label": "Ruolo di " + m.nome }); RU[m.tipo].forEach(x => r.append(el("option", { value: x }, x))); r.value = m.ruolo; r.onchange = () => m.ruolo = r.value;
        elenco.append(el("div", { class: "tv-mem-r" }, el("span", { class: "tv-mem-t t-" + m.tipo.toLowerCase() }, m.tipo === "Volontario" ? "Albo" : m.tipo),
          el("span", { class: "tv-mem-n" }, el("b", {}, m.nome), m.ente || m.contatto || m.zona ? el("small", {}, [m.ente, m.contatto, m.zona].filter(Boolean).join(" · ")) : null), r,
          el("button", { type: "button", class: "mic-btn", "aria-label": "Togli " + m.nome, onclick: () => { L.splice(i, 1); ridisegna(); } }, ic("close")))); });
      const nn = L.filter(m => m.ruolo === "Nucleo stabile").length + 1 + (t.vice ? 1 : 0);
      conta.textContent = "Nucleo stabile: " + nn + (nn === 1 ? " persona" : " persone") + " (con Referente e vice) · di norma da 2 a 5.";
      conta.className = "hint" + (nn > 5 ? " warn-t" : ""); };
    const conta = el("p", { class: "hint" });
    let tipo = "";
    const q = el("input", { type: "search", id: "tm-q", placeholder: "Cerca per nome e cognome nell'archivio", autocomplete: "off" });
    const ris = el("div", { class: "tv-ris" });
    const fl = el("div", { class: "tv-tabs" }, ...[["", "Tutti"], ["Direttivo", "Direttivo"], ["Aderente", "Aderenti"], ["Volontario", "Albo volontari"], ["Esterno", "Esterni"]].map(([k, l]) => el("button", { type: "button", class: "chipb" + (k === tipo ? " on" : ""), "data-tmt": k, onclick: (e) => { tipo = k; fl.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === e.currentTarget)); cerca(); } }, l)));
    let tm = null, seq = 0;
    const cerca = () => { clearTimeout(tm); tm = setTimeout(async () => { const v = q.value.trim(), my = ++seq; ris.innerHTML = "";
      if (v.length < 2) { ris.append(el("p", { class: "hint" }, "Scrivi almeno due lettere.")); return; }
      ris.append(el("p", { class: "hint" }, "Ricerca…"));
      try { const r = await api("tavolo_cerca", { q: v, tipo }); if (my !== seq) return; ris.innerHTML = "";
        const R = (r.risultati || []).filter(x => !(x.tipo === "Direttivo" && (x.nome === t.referente || x.nome === t.vice)));
        if ((r.totale || 0) > R.length + 2) ris.append(el("p", { class: "hint" }, "Ne mostro " + R.length + " su " + r.totale + ": scrivi anche il cognome per restringere."));
        if (!R.length) ris.append(el("p", { class: "hint" }, "Nessuno trovato. Se non è nell'archivio, scrivilo qui sotto come esterno."));
        R.forEach(x => { const gia = L.some(m => m.tipo === x.tipo && (m.nome.toLowerCase() === x.nome.toLowerCase() || (!!x.rif && m.rif === x.rif)));
          ris.append(el("button", { type: "button", class: "tv-ris-r", disabled: gia || !!x.decidere, "data-add": x.nome, onclick: () => { L.push({ tipo: x.tipo, nome: x.nome, rif: x.rif || "", ente: x.ente || "", zona: x.zona || "", tessera: !!x.tessera, registrato: x.tipo === "Esterno", ruolo: x.tipo === "Esterno" ? "Esperto invitato" : x.tipo === "Volontario" ? "Partecipante" : "Nucleo stabile" }); ridisegna(); cerca(); } },
            el("span", { class: "tv-mem-t t-" + x.tipo.toLowerCase() }, x.tipo === "Volontario" ? "Albo" : x.tipo), el("span", { class: "tv-mem-n" }, el("b", {}, x.nome), el("small", {}, [x.info, x.zona].filter(Boolean).join(" · "))), x.attesa && !gia ? chip("Da confermare", "warn") : null, el("span", { class: "chipx " + (gia || x.decidere ? "" : "info") }, gia ? "Già nel Tavolo" : x.decidere ? "Prima va accolto" : "+ Aggiungi"))); }); }
      catch (e) { ris.innerHTML = ""; ris.append(el("p", { class: "hint" }, e.message)); } }, 250); };
    q.oninput = cerca;
    const en = el("input", { type: "text", id: "tm-en", placeholder: "Nome e cognome" }), ee = el("input", { type: "text", id: "tm-ee", placeholder: "Ente, associazione o qualifica (es. agronomo)" }), ec = el("input", { type: "text", id: "tm-ec", placeholder: "Telefono o e-mail (facoltativo)" });
    const est = el("div", { class: "tv-est" }, el("div", { class: "tv-2" }, en, ee), ec,
      el("button", { type: "button", class: "btn", id: "tm-eadd", onclick: () => { if (!en.value.trim()) { toast("Scrivi nome e cognome dell'esterno.", "warn"); en.focus(); return; }
        const nm = en.value.trim().toLowerCase(); if (L.some(m => m.tipo === "Esterno" && m.nome.toLowerCase() === nm)) { toast(en.value.trim() + " è già nel Tavolo.", "warn"); return; }
        L.push({ tipo: "Esterno", nome: en.value.trim(), ente: ee.value.trim(), contatto: ec.value.trim(), ruolo: "Esperto invitato" }); en.value = ee.value = ec.value = ""; ridisegna(); } }, "+ Aggiungi l'esterno"));
    const f = foglio("Componenti del Tavolo «" + t.nome + "»",
      el("p", { class: "hint" }, "Referente " + (t.referente || "—") + (t.vice ? " e vice " + t.vice : "") + " ci sono già."),
      el("h3", { class: "tv-h3" }, "Componenti"), elenco, conta,
      el("h3", { class: "tv-h3" }, "Aggiungi dall'archivio"), fl, q, ris,
      el("h3", { class: "tv-h3" }, "Oppure scrivi un esterno non registrato"), el("p", { class: "hint" }, "Esperti o rappresentanti di enti e associazioni invitati dal Referente, con funzione consultiva. Scritto qui è solo un nome: per usare l'App Cittadino gli serve la tessera, che i Coordinatori rilasciano dalla scheda del Tavolo."), est,
      el("p", { class: "hint" }, "I contatti degli esterni li vedono solo Coordinatori, Referente e vice. I dati di aderenti e volontari restano nell'archivio."),
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "tm-ok", onclick: async (e) => { e.target.disabled = true;
        try { await api("tavolo_membri", { id: t.id, membri: L, base }); f.close(); toast("Componenti del Tavolo aggiornati.", "ok"); tabT = "info"; rifai(box, disegna); }
        catch (x) { e.target.disabled = false; toast(x.message, "warn"); } } }, "Salva i componenti")));
    ridisegna();
  }
  /* 2.10 richieste di entrare nel Tavolo (le inviano i componenti dall'App Direttivo; decidono Referente, vice o Coordinatori) */
  function richiesteBox(t, box) {
    const R = (t.richieste || []).filter(r => r.stato === "In attesa");
    if (!R.length || !(t.guida || D.coordinatore)) return null;
    return el("div", { class: "tv-box tv-rich", id: "tv-richieste" }, el("h3", {}, "Richieste di entrare nel Tavolo · " + R.length),
      ...R.map(r => {
        const ru = sel("tv-ru-" + r.nome.replace(/\W+/g, ""), r.tipo === "Esterno" ? ["Esperto invitato"] : r.tipo === "Volontario" ? ["Partecipante"] : ["Nucleo stabile", "Partecipante"], r.ruolo || "Nucleo stabile"); ru.setAttribute("aria-label", "Ruolo di " + r.nome);
        const decidi = async (e, accetta) => { e.target.disabled = true; const nota = accetta ? "" : (prompt("Motivo (facoltativo, lo riceve " + r.nome + "):") || "");
          try { await api("tavolo_richiesta_esito", { id: t.id, nome: r.nome, tipo: r.tipo || "Direttivo", accetta, ruolo: ru.value, nota }); toast(accetta ? r.nome + " è entrato nel Tavolo." : "Richiesta non accolta.", "ok"); rifai(box, disegna); }
          catch (x) { e.target.disabled = false; toast(x.message, "warn"); } };
        return el("div", { class: "tv-row" }, el("span", { class: "tv-row-t" }, el("b", {}, r.nome), el("small", {}, ({ Aderente: "Aderente · dall'App Cittadino", Volontario: "Volontario dell'Albo · dall'App Cittadino", Esterno: "Partecipante esterno" + (r.ente ? " (" + r.ente + ")" : "") }[r.tipo] || "Componente del Direttivo") + " · " + String(r.t || "").slice(0, 10) + (r.motivo ? " · «" + r.motivo + "»" : ""))), ru,
          el("button", { type: "button", class: "btn small primary", "data-accetta": r.nome, onclick: (e) => decidi(e, true) }, "Accogli"),
          el("button", { type: "button", class: "link small", onclick: (e) => decidi(e, false) }, "Non accogliere"));
      }));
  }
  /* 2.19 progetti del Tavolo (modulo comune progetti.js): ogni progetto è una scheda progetto, seguita dall'idea ai risultati */
  const dentroT = (t) => !!(t.guida || t.ruolo || D.coordinatore || String(t.nucleo || "").includes(io()) || (t.membri || []).some(m => m.tipo === "Direttivo" && m.nome === io()));
  const TP = (t) => ({ id: t.id, nome: t.nome, nuovo: t.stato === "Attivo" && dentroT(t) });
  PROGETTI.init({ appunto: (id) => G.apriAppunto(id), relazione: async (tav) => { const t = (D.tavoli || []).find(x => x.id === tav) || {}; return Object.assign(await relazioneModelli(), { logo: t.logo || gen() || "" }); }, toast, zone: () => ZONE_BREVI, modulo: (id) => openRecord(id),
    lista: async (tavolo) => (await api("prg_list", { tavolo })).progetti, leggi: async (id) => (await api("prg_leggi", { id })).progetto,
    arch: (d) => api("prg_arch", d, d.fa === "carica" ? 240000 : 60000), archFile: (d) => api("prg_arch_f", d, 120000), rel: (dati) => api("prg_rel", dati, 90000), fai: async (azione, dati) => { const r = await api("prg_fai", Object.assign({ azione }, dati), azione === "allegato" ? 180000 : undefined); if (azione === "nuovo") carica(true).then(() => { const t = D && (D.tavoli || []).find(x => x.id === dati.tavolo), b = document.querySelector("[data-tab=schede]"); if (t && b) b.textContent = "Progetti " + (t.schede || []).length; }); return r; }, file: async (id, file, tav, ante) => (await api("prg_file", { id, file, anteprima: !!ante })).file,
    vai: async (tav, id) => { prgId = id; const b = document.querySelector("#tv-prj"); if (!b) return; const t = (D.tavoli || []).find(x => x.id === tav); b.closest(".tv-det").classList.toggle("prj-su", !!id); await PROGETTI.render(b, TP(t), id); } });
  function tabSchede(t, box) {
    const guida = (t.guida || D.coordinatore) && t.stato === "Attivo", C = (t.schede || []).filter(x => x.collegata);
    return [el("div", { id: "tv-prj" }), guida ? el("details", { class: "tv-prj-c" }, el("summary", {}, "Schede già in archivio"), el("p", { class: "hint" }, "Le schede progetto che indicano questo Tavolo compaiono da sole. Le altre si collegano qui."),
      el("button", { type: "button", class: "btn small", id: "tv-scheda-c", onclick: () => collegaScheda(t, box) }, "Collega una scheda esistente"),
      ...C.map(x => el("div", { class: "tv-row" }, el("span", { class: "tv-row-t" }, el("small", {}, x.id), el("b", {}, x.titolo)), el("button", { type: "button", class: "link small", onclick: async () => { try { await api("tavolo_scheda", { tavolo: t.id, id: x.id, togli: true }); toast("Scheda scollegata.", "ok"); rifai(box, disegna); } catch (e) { toast(e.message, "warn"); } } }, "Scollega")))) : null];
  }
  function collegaScheda(t, box) {
    const gia = new Set((t.schede || []).map(x => x.id)), L = (D.schede || []).filter(x => !gia.has(x.id));
    if (!L.length) { toast("Non ci sono altre schede progetto nell'archivio.", "warn"); return; }
    const q = el("input", { type: "search", id: "tv-sch-q", placeholder: "Cerca per titolo, numero, zona o Tavolo", autocomplete: "off" }), ris = el("div", { class: "tv-ris" });
    const f = foglio("Collega una scheda al Tavolo «" + t.nome + "»", q, ris, el("p", { class: "hint" }, "Le schede che indicano questo Tavolo come proponente sono già collegate da sole."));
    const disegnaR = () => { ris.innerHTML = ""; const v = norm(q.value), R = L.filter(x => !v || norm([x.id, x.titolo, x.zona, (x.tavoli || []).join(" ")].join(" ")).includes(v)).slice(0, 30);
      if (!R.length) ris.append(el("p", { class: "hint" }, "Nessuna scheda trovata."));
      R.forEach(x => ris.append(el("button", { type: "button", class: "tv-ris-r", "data-sch": x.id, onclick: async (e) => { e.currentTarget.disabled = true;
        try { await api("tavolo_scheda", { tavolo: t.id, id: x.id }); f.close(); toast("Scheda " + x.id + " collegata.", "ok"); tabT = "schede"; rifai(box, disegna); } catch (y) { toast(y.message, "warn"); } } },
        el("span", { class: "tv-mem-n" }, el("b", {}, x.titolo), el("small", {}, [x.id, x.zona, (x.tavoli || []).join(", ")].filter(Boolean).join(" · "))), chip("Collega", "info")))); };
    q.oninput = disegnaR; disegnaR();
  }
  /* 2.10 logo del Tavolo: si ridimensiona sul dispositivo (max 192 px) e resta nell'archivio; si vede anche nell'App Direttivo */
  function cambiaLogo(t, box) {
    const inp = el("input", { type: "file", accept: "image/*", hidden: true }); document.body.append(inp);
    const salva = async (du) => { try { await api("tavolo_logo", { id: t.id, logo: du }); toast(du ? "Logo del Tavolo salvato." : "Logo tolto.", "ok"); rifai(box, disegna); } catch (e) { toast(e.message, "warn"); } };
    inp.onchange = async () => {
      const file = inp.files[0]; inp.remove(); if (!file) return;
      try {
        const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(file); });
        const L = 192, k = Math.min(1, L / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
        const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
        const png = /png|svg|webp/i.test(file.type); if (!png) { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); }
        g.drawImage(img, 0, 0, w, h);
        let du = png ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", .86);
        for (let q = .8; du.length > 44000 && q > .3; q -= .1) du = c.toDataURL("image/jpeg", q);
        if (du.length > 44000) { toast("Immagine troppo complessa: prova un logo più semplice.", "warn"); return; }
        const f = foglio("Logo del Tavolo «" + t.nome + "»", el("div", { class: "tv-logo-prev" }, el("img", { src: du, alt: "Anteprima del logo" }), el("img", { class: "tv-logo s", src: du, alt: "" })),
          el("p", { class: "hint" }, "Compare nella pagina dei Tavoli del Gestionale e nell'App Direttivo."),
          el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "tv-logo-ok", onclick: () => { f.close(); salva(du); } }, "Salva il logo"),
            t.logo ? el("button", { type: "button", class: "link", onclick: () => { f.close(); salva(""); } }, "Togli il logo attuale") : null));
      } catch (e) { toast("Immagine non leggibile.", "warn"); }
    };
    inp.click();
  }
  /* 2.10 ricerca del verbale del Direttivo (delibera istitutiva, seduta della decisione): per numero, data o argomento, senza accenti */
  function cercaVerbale(inp, V) {
    const lab = (v) => v.id + (v.oggetto ? " · " + v.oggetto : "");
    const dd = (s) => { const m = String(s || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/) || String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (m[1].length === 4 ? [m[3], m[2], m[1]] : [m[1], m[2], m[3]]).join("/") : ""; };
    const L = (V || []).map(v => ({ v, txt: norm([v.id, v.oggetto, dd(v.ricevuto), String(v.ricevuto || "").slice(0, 10)].join(" ")) }));
    const ris = el("div", { class: "tv-vris", role: "listbox", hidden: true });
    inp.removeAttribute("list"); inp.setAttribute("autocomplete", "off"); inp.setAttribute("role", "combobox");
    const mostra = () => {
      const q = norm(inp.value), parti = q.split(" ").filter(Boolean), R = L.filter(x => !parti.length || parti.every(p => x.txt.includes(p))).slice(0, 8);
      ris.innerHTML = "";
      if (!L.length) { ris.append(el("p", { class: "hint" }, "Nessun verbale del Direttivo nell'archivio: scrivi gli estremi a mano.")); ris.hidden = false; return; }
      if (!R.length) { ris.append(el("p", { class: "hint" }, "Nessun verbale trovato: puoi lasciare il testo scritto a mano.")); ris.hidden = false; return; }
      R.forEach(({ v }) => ris.append(el("button", { type: "button", class: "tv-vris-r", role: "option", onmousedown: (e) => e.preventDefault(), onclick: () => { inp.value = lab(v); ris.hidden = true; inp.dispatchEvent(new Event("change")); } },
        el("b", {}, v.id), el("span", {}, v.oggetto || "Verbale del Direttivo"), el("small", {}, dd(v.ricevuto) + (v.stato ? " · " + v.stato : "")))));
      ris.hidden = false;
    };
    inp.addEventListener("focus", mostra); inp.addEventListener("input", mostra);
    inp.addEventListener("blur", () => setTimeout(() => { ris.hidden = true; }, 150));
    inp.addEventListener("keydown", (e) => { if (e.key === "Escape") ris.hidden = true; });
    return el("span", { class: "tv-vwrap" }, inp, ris);
  }
  async function statoTavolo(t, stato, box) {
    if (!confirm((stato === "Chiuso" ? "Chiudere" : stato === "Sospeso" ? "Sospendere" : "Riattivare") + " il Tavolo «" + t.nome + "»? Serve la decisione del Direttivo.")) return;
    try { await api("tavolo_salva", { tavolo: { id: t.id, nome: t.nome, delibera: t.delibera, referente: t.referente, vice: t.vice, stato } }); toast("Tavolo " + stato.toLowerCase() + ".", "ok"); rifai(box, disegna); }
    catch (e) { toast(e.message, "warn"); }
  }
  function tabPratiche(t, box) {
    const out = [];
    if ((t.guida || D.coordinatore) && t.stato === "Attivo") out.push(el("div", { class: "tv-az" }, el("button", { type: "button", class: "btn", id: "tv-assegna", onclick: () => assegna(t, box) }, "+ Assegna una pratica")));
    if (!t.pratiche.length) out.push(el("p", { class: "tv-vuoto" }, "Nessuna pratica assegnata. Le pratiche si assegnano al Tavolo competente o al Referente di quartiere."));
    else out.push(el("div", { class: "tv-rows" }, ...t.pratiche.map(p => el("button", { type: "button", class: "tv-row", onclick: () => openRecord(p.id) },
      el("span", { class: "tv-row-t" }, el("small", {}, p.id + (p.zona ? " · " + p.zona : "")), el("b", {}, p.oggetto || "(senza oggetto)")), chip(p.stato, /Nuovo/.test(p.stato) ? "acc" : /lavoraz/i.test(p.stato) ? "warn" : /Chius|Accett/.test(p.stato) ? "ok" : "info")))));
    if ((t.inoltri || []).length) {
      out.push(el("h3", { class: "tv-h3" }, "Inoltrate dai componenti del Direttivo · da valutare"));
      out.push(el("div", { class: "tv-rows", id: "tv-inoltri" }, ...t.inoltri.map(x => el("div", { class: "tv-row" },
        el("span", { class: "tv-row-t" }, el("small", {}, x.id + (x.zona ? " · " + x.zona : "") + " · inoltrata da " + x.da + " il " + String(x.t || "").slice(0, 10)), el("b", {}, x.oggetto || "(senza oggetto)"), x.nota ? el("small", {}, x.nota) : null),
        x.stato ? chip(x.stato, /Nuovo/.test(x.stato) ? "acc" : "info") : null,
        el("button", { type: "button", class: "btn small", onclick: () => openRecord(x.id) }, "Apri"),
        (t.guida || D.coordinatore) && t.stato === "Attivo" ? el("button", { type: "button", class: "btn small primary", "data-prendi": x.id, onclick: async (e) => { e.target.disabled = true;
          try { await api("tavolo_assegna", { id: x.id, tavolo: t.id }); toast("Pratica " + x.id + " assegnata al " + t.assegna + ".", "ok"); rifai(box, disegna); } catch (y) { e.target.disabled = false; toast(y.message, "warn"); } } }, "Assegna al Tavolo") : null))));
    }
    out.push(el("p", { class: "hint" }, "Il Tavolo esamina le pratiche e scrive le sue note; i dati dei cittadini li vedono solo i componenti del Direttivo. La risposta al cittadino e l'inoltro al Comune restano ai Coordinatori."));
    return out;
  }
  function assegna(t, box) {
    const libere = (S.items || []).filter(i => ["segnalazione", "proposte", "rifiuti"].includes(i.type) && !/^(Chiuso|Respinto|Archiviato)/.test(i.stato) && !String(i.assegnato || "").includes(t.assegna))
      .sort((a, b) => String(b.ricevuto).localeCompare(String(a.ricevuto)));
    if (!libere.length) { toast("Nessuna pratica aperta da assegnare.", "warn"); return; }
    const s = sel("tv-ass-p", libere.map(i => [i.id, i.id + " · " + (i.oggetto || "").slice(0, 60) + (i.assegnato ? " (ora: " + i.assegnato + ")" : "")]));
    const f = foglio("Assegna una pratica al Tavolo", campo("Pratica", s), el("p", { class: "hint" }, "Nel campo «Assegnata a» comparirà «" + t.assegna + "»."),
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "tv-ass-ok", onclick: async (e) => { e.target.disabled = true;
        try { await api("tavolo_assegna", { id: s.value, tavolo: t.id }); const it = S.items.find(i => i.id === s.value); if (it) it.assegnato = t.assegna; f.close(); toast("Pratica " + s.value + " assegnata al " + t.assegna + ".", "ok"); rifai(box, disegna); }
        catch (x) { e.target.disabled = false; toast(x.message, "warn"); } } }, "Assegna al Tavolo")));
  }
  function tabRiunioni(t, box) {
    const out = [], ord = [...t.sedute].sort((a, b) => (dObj(b.data, b.ora) || 0) - (dObj(a.data, a.ora) || 0));
    if (t.guida && t.stato === "Attivo") out.push(el("div", { class: "tv-az" },
      el("button", { type: "button", class: "btn primary", id: "tv-convoca", onclick: () => formSeduta({ organo: "Tavolo " + t.id, tavolo: t }, () => rifai(box, disegna)) }, "+ Convoca una riunione"),
      el("button", { type: "button", class: "btn", id: "tv-resoconto", onclick: () => nuovoResoconto(t, ord[0]) }, "Scrivi il resoconto")));
    out.push(el("h3", { class: "tv-h3" }, "Riunioni del Tavolo"));
    if (!ord.length) out.push(el("p", { class: "tv-vuoto" }, "Nessuna riunione convocata."));
    else out.push(el("div", { class: "tv-rows" }, ...ord.map(s => el("div", { class: "tv-row" }, el("span", { class: "tv-row-t" }, el("small", {}, quando(s)), el("b", {}, "Riunione n. " + s.numero + (s.luogo ? " · " + s.luogo : "")),
      el("small", {}, s.odg.slice(0, 3).join(" · "))), chip(s.stato, ST_S[s.stato])))));
    out.push(el("h3", { class: "tv-h3" }, "Resoconti (modulo VTA)"));
    if (!t.resoconti.length) out.push(el("p", { class: "tv-vuoto" }, "Nessun resoconto."));
    else out.push(el("div", { class: "tv-rows" }, ...t.resoconti.map(r => el("button", { type: "button", class: "tv-row", onclick: () => openRecord(r.id) },
      el("span", { class: "tv-row-t" }, el("small", {}, r.id + " · " + dIt(r.data)), el("b", {}, "Riunione" + (r.numero ? " n. " + r.numero : "")), el("small", {}, (r.proposte ? r.proposte + (r.proposte === 1 ? " proposta al Direttivo" : " proposte al Direttivo") : "Nessuna proposta") + (r.trasmesso ? " · trasmesso il " + dIt(r.trasmesso) : ""))),
      chip(r.firmato ? "Firmato" : "Da firmare", r.firmato ? "ok" : "warn")))));
    return out;
  }
  async function nuovoResoconto(t, s) {
    const OPZ = ["Verde e beni comuni", "Strade e viabilità", "Ambiente e rifiuti", "Scuole, giovani e socialità"];
    const pre = { tavolo: t.nome };   // 2.10.1: il menu del resoconto elenca i Tavoli istituiti
    Object.assign(pre, { referente: t.referente || "", componenti: [t.referente, t.vice].filter(Boolean).join(", "), aderenti: t.nucleo || "" });
    if (s) Object.assign(pre, { numero: s.numero, data: s.data, orario: s.ora, luogo: s.luogo, argomenti: (s.odg || []).map(x => ({ titolo: x, riferimento: (String(x).match(/\b[A-Z]{3}-\d{4}-\d{4}\b/) || [""])[0], sintesi: "", proposta: "" })) });
    openNew("verbale_tavolo", undefined, true, pre, undefined, s && G.attSeduta ? await G.attSeduta(s) : undefined);
  }
  function tabProposte(P, box) {
    if (!P.length) return [el("p", { class: "tv-vuoto" }, "Nessuna proposta. Le proposte si scrivono nel resoconto del Tavolo (campo «Proposta da sottoporre al Direttivo») e arrivano qui da sole.")];
    return [el("div", { class: "tv-rows" }, ...P.map(p => cartaProposta(p, box))),
      el("p", { class: "hint" }, "Il Tavolo non decide e non scrive al Comune: decide il Direttivo; se approvata, la comunicazione ufficiale la firma un Coordinatore.")];
  }
  function cartaProposta(p, box) {
    return el("div", { class: "tv-prop", "data-id": p.id },
      el("div", { class: "tv-prop-h" }, chip("Tavolo " + p.tavolo, "info"), el("small", {}, "dal resoconto " + p.resoconto), chip(p.stato, ST_P[p.stato])),
      el("b", {}, p.titolo), el("p", {}, p.testo), p.rif ? el("small", {}, "Riferimento: " + p.rif) : null,
      p.stato !== "Da decidere" ? el("small", { class: "tv-esito" }, p.stato + (p.verbale ? " nella seduta: " + p.verbale : "") + (p.decisa ? " · " + p.decisa.slice(0, 10) : "") + (p.motivo ? " · " + p.motivo : "") + (p.comunicazione ? " · comunicazione " + p.comunicazione : "")) : null,
      el("div", { class: "tv-az" },
        p.rif && /^[A-Z]{3}-\d{4}-\d{4}$/.test(p.rif) ? el("button", { type: "button", class: "btn", onclick: () => openRecord(p.rif) }, "Apri " + p.rif) : null,
        el("button", { type: "button", class: "btn", onclick: () => openRecord(p.resoconto) }, "Apri il resoconto"),
        D.coordinatore && p.stato === "Da decidere" ? el("button", { type: "button", class: "btn primary", "data-decidi": p.id, onclick: () => decidi(p, box) }, "Registra la decisione") : null,
        D.coordinatore && p.stato === "Approvata" && !p.comunicazione ? el("button", { type: "button", class: "btn primary", onclick: () => comunicazione(p) }, "Prepara la comunicazione ufficiale") : null));
  }
  function pannelloProposte(box) {
    const P = D.proposte || [], filtri = ["Da decidere", "Approvata", "Rinviata", "Respinta"];
    let f = "Da decidere";
    const lista = el("div", { class: "tv-rows" });
    const disegnaL = () => { lista.innerHTML = ""; const x = P.filter(p => p.stato === f); if (!x.length) lista.append(el("p", { class: "tv-vuoto" }, "Nessuna proposta «" + f.toLowerCase() + "».")); x.forEach(p => lista.append(cartaProposta(p, box))); bar.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.f === f)); };
    const bar = el("div", { class: "tv-tabs" }, ...filtri.map(k => el("button", { type: "button", class: "chipb", "data-f": k, onclick: () => { f = k; disegnaL(); } }, k + " · " + P.filter(p => p.stato === k).length)));
    const w = el("section", { class: "tv-det tv-full" }, el("div", { class: "tv-det-h" }, el("h2", {}, "Proposte dei Tavoli al Direttivo"), el("button", { type: "button", class: "link", onclick: () => { selT = null; disegna(box); } }, "← Torna ai Tavoli")),
      el("p", { class: "hint" }, "Nascono dai resoconti dei Tavoli. Le decide il Direttivo in seduta; i Coordinatori registrano l'esito indicando il verbale."), bar, lista);
    disegnaL(); return w;
  }
  function verbaliDirettivo() { return (S.items || []).filter(i => i.type === "verbale_direttivo").sort((a, b) => String(b.ricevuto).localeCompare(String(a.ricevuto))); }
  function decidi(p, box) {
    let esito = "Approvata";
    const V = verbaliDirettivo(), vs = el("input", { type: "text", id: "tv-dec-verb", list: "tv-dec-vl", placeholder: "es. Verbale del Direttivo n. 4/2026", value: V[0] ? V[0].id + (V[0].oggetto ? " · " + V[0].oggetto : "") : "" });
    const dl = el("datalist", { id: "tv-dec-vl" }, ...V.map(v => el("option", { value: v.id + (v.oggetto ? " · " + v.oggetto : "") })));
    const mot = el("textarea", { id: "tv-dec-mot", rows: 2, placeholder: "Per rinvio o respingimento: il Tavolo riceve il motivo" });
    const es = el("div", { class: "tv-tabs" }, ...["Approvata", "Rinviata", "Respinta"].map(k => el("button", { type: "button", class: "chipb" + (k === esito ? " on" : ""), "data-esito": k, onclick: (e) => { esito = k; es.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === e.currentTarget)); } }, k)));
    const f = foglio("Decisione del Direttivo", el("p", {}, el("b", {}, p.titolo), el("br"), el("small", { class: "muted" }, "Tavolo " + p.tavolo + " · " + p.resoconto)),
      campo("Seduta in cui si decide", cercaVerbale(vs, V), "Cerca il verbale per numero o data della seduta, oppure scrivilo a mano."), campo("Esito", es), campo("Motivo", mot),
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "tv-dec-ok", onclick: async (e) => { e.target.disabled = true;
        try { await api("proposta_decidi", { id: p.id, esito, verbale: vs.value.trim(), motivo: mot.value.trim() }); f.close(); toast("Decisione registrata.", "ok");
          if (esito === "Approvata" && confirm("Preparare ora la comunicazione ufficiale già compilata?")) { comunicazione(p); return; }
          rifai(box, disegna); }
        catch (x) { e.target.disabled = false; toast(x.message, "warn"); } } }, "Registra")));
  }
  function comunicazione(p) {
    openNew("comunicazione", undefined, true, { luogo: MARCHIO.citta || "", modo: "E-mail dal Gestionale", oggetto: p.titolo, pratica: /^[A-Z]{3}-\d{4}-\d{4}$/.test(p.rif) ? p.rif : "",
      testo: p.testo + "\n\n(Proposta del Tavolo tematico «" + p.tavolo + "», resoconto " + p.resoconto + ", approvata dal Direttivo" + (p.verbale ? " – " + p.verbale : "") + ".)" });
  }
  function formTavolo(t, box, pre) {
    pre = pre || {};
    const dir = D.direttivo.map(o => o.nome), V = verbaliDirettivo();
    const nome = el("input", { type: "text", id: "tv-f-nome", value: t ? t.nome : pre.nome || "", list: "tv-f-nl", placeholder: "es. Verde e beni comuni" });
    const nl = el("datalist", { id: "tv-f-nl" }, ...["Verde e beni comuni", "Strade e viabilità", "Ambiente e rifiuti", "Scuole, giovani e socialità", "Comunicazione e partecipazione"].map(x => el("option", { value: x })));
    const mat = el("input", { type: "text", id: "tv-f-mat", value: t ? t.materia || "" : pre.materia || "", placeholder: "es. Verde pubblico, beni comuni e decoro" });
    const del = el("input", { type: "text", id: "tv-f-del", list: "tv-f-dl", value: t ? t.delibera || "" : "", placeholder: "es. Verbale del Direttivo n. 3/2026 del 12/11/2026" });
    const dl = el("datalist", { id: "tv-f-dl" }, ...V.map(v => el("option", { value: v.id + (v.oggetto ? " · " + v.oggetto : "") })));
    const ref = sel("tv-f-ref", [["", "Scegli…"], ...dir], t ? t.referente : ""), vic = sel("tv-f-vic", [["", "Nessuno"], ...dir], t ? t.vice : "");
    const nuc = el("input", { type: "text", id: "tv-f-nuc", value: t ? t.nucleo || "" : "", placeholder: "2–5 persone: componenti e aderenti disponibili" });
    const obi = el("textarea", { id: "tv-f-obi", rows: 2, placeholder: "Che cosa deve studiare e proporre" }); obi.value = t ? t.obiettivi || "" : pre.motivo || "";
    const dur = el("input", { type: "text", id: "tv-f-dur", value: t ? t.durata || "" : "Fino a revoca", placeholder: "es. Fino a fine mandato" });
    const f = foglio(t ? "Modifica il Tavolo" : "Istituisci un Tavolo tematico",
      el("div", { class: "box warn" }, "Il Tavolo si attiva solo con la delibera del Direttivo che indica materia, Referente e vice, obiettivi e durata."),
      campo("Nome del Tavolo", el("span", {}, nome, nl)), campo("Materia", mat), campo("Delibera istitutiva", cercaVerbale(del, V), "Cerca il verbale per numero o data della seduta (es. «3/2026» o «12/11»), oppure scrivilo a mano."),
      el("div", { class: "tv-2" }, campo("Referente (componente del Direttivo)", ref), campo("Vice", vic)),
      campo("Nucleo stabile", nuc, "Aderenti e volontari del nucleo non ricevono accesso al Gestionale."), campo("Obiettivi", obi), campo("Durata", dur),
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "tv-f-ok", onclick: async (e) => { e.target.disabled = true;
        try { const r = await api("tavolo_salva", { tavolo: { id: t ? t.id : "", nome: nome.value, materia: mat.value, delibera: del.value, referente: ref.value, vice: vic.value, nucleo: nuc.value, obiettivi: obi.value, durata: dur.value } });
          if (pre.id) { try { await api("tavolo_proposta_chiudi", { id: pre.id, istituito: true }); } catch (y) { } }
          f.close(); toast(t ? "Tavolo aggiornato." : "Tavolo istituito: " + r.id + ".", "ok"); selT = r.id; tabT = "info"; rifai(box, disegna); }
        catch (x) { e.target.disabled = false; toast(x.message, "warn"); } } }, t ? "Salva" : "Istituisci il Tavolo")));
  }

  /* ============================================================ RIUNIONI DEL DIRETTIVO */
  async function renderRiunioni(col) {
    const box = el("div", { class: "tv" }); col.append(box);
    // 2.9.8: il titolo lo mette la pagina «Consiglio Direttivo» (scheda Riunioni)
    if (!connected()) { box.append(bloccato("Collegati all'archivio per vedere le riunioni del Direttivo.")); return; }
    box.append(el("p", { class: "hint" }, "Caricamento…")); await carica(true); box.innerHTML = "";
    if (!D) { box.append(bloccato("Riunioni non disponibili in questo momento.")); return; }
    disegnaR(box);
  }
  function disegnaR(box) {
    box.innerHTML = "";
    const Sd = D.sedute || [], R = D.richieste || [], aperte = R.filter(r => r.stato !== "Richiesta evasa");
    box.append(el("div", { class: "tv-az" },
      D.coordinatore ? el("button", { type: "button", class: "btn primary", id: "rd-convoca", onclick: () => formSeduta({ organo: "Direttivo" }, () => rifai(box, disegnaR)) }, "+ Convoca il Direttivo") : null,
      el("button", { type: "button", class: "btn", id: "rd-chiedi", onclick: () => chiedi(box) }, "Chiedi la convocazione (un terzo)")));
    if (aperte.length) box.append(el("div", { class: "tv-rich" }, el("h3", { class: "tv-h3" }, "Richieste di convocazione"), ...aperte.map(r => {
      const firmata = (r.rich_firme || []).some(f => f.nome === io());
      return el("div", { class: "tv-prop" }, el("div", { class: "tv-prop-h" }, chip(r.stato, ST_S[r.stato]), el("small", {}, (r.rich_firme || []).length + " firme su " + r.soglia + " necessarie" + (r.entro ? " · convocare entro il " + r.entro : ""))),
        el("b", {}, r.rich_arg), r.motivo ? el("p", {}, r.motivo) : null, el("small", {}, "Firmata da " + (r.rich_firme || []).map(f => f.nome).join(", ")),
        el("div", { class: "tv-az" }, r.stato === "Richiesta in firma" && !firmata ? el("button", { type: "button", class: "btn primary", onclick: async () => { try { await api("seduta_richiesta", { id: r.id }); toast("Richiesta firmata.", "ok"); rifai(box, disegnaR); } catch (e) { toast(e.message, "warn"); } } }, "Firma la richiesta") : null,
          D.coordinatore && r.stato === "Richiesta completa" ? el("button", { type: "button", class: "btn primary", onclick: () => formSeduta({ organo: "Direttivo", odg: [r.rich_arg], richiesta: r.id }, () => rifai(box, disegnaR)) }, "Convoca il Direttivo") : null));
    })));
    if (!Sd.length) { box.append(el("div", { class: "tv-vuoto" }, el("b", {}, "Nessuna seduta registrata qui."), el("p", {}, "Il Direttivo si riunisce di norma una volta al mese e comunque almeno ogni due mesi."))); return; }
    if (!selS || !Sd.some(s => s.id === selS)) selS = isM() ? null : (Sd.find(s => ["Convocata", "In corso", "Bozza"].includes(s.stato)) || Sd[0]).id;
    const lista = el("div", { class: "tv-list" }, ...Sd.map(s => { const r = conta(s);
      return el("button", { type: "button", class: "tv-card" + (s.id === selS ? " on" : ""), "data-id": s.id, onclick: () => { selS = s.id; disegnaR(box); } },
        el("span", { class: "tv-card-h" }, el("small", { class: "tv-acc" }, quando(s)), chip(s.stato, ST_S[s.stato])),
        el("b", {}, "Seduta n. " + s.numero + (s.tipo === "Urgente" ? " · urgente" : "")),
        el("small", {}, s.stato === "Convocata" ? r.risposte + (r.risposte === 1 ? " risposta su " : " risposte su ") + D.direttivo.length + (s.mia ? " · tu: " + s.mia.r : " · non hai risposto") : s.stato === "Chiusa" ? (Object.values(s.presenze || {}).filter(x => x === "Presente" || x === "Collegato").length) + " presenti" : s.convocata ? "Convocata il " + s.convocata.slice(0, 10) : "Bozza non inviata"));
    }));
    const s = Sd.find(x => x.id === selS);
    if (isM()) { if (!s) { box.append(lista); return; } box.append(el("button", { type: "button", class: "link tv-back", onclick: () => { selS = null; disegnaR(box); } }, "← Tutte le sedute"), dettaglioSeduta(s, box)); return; }
    box.append(el("div", { class: "tv-lay" }, lista, s ? dettaglioSeduta(s, box) : null));
  }
  function conta(s) { const R = Object.values(s.risposte || {}); return { risposte: R.length, si: R.filter(r => r.r === "Ci sono").length, video: R.filter(r => r.r === "In video").length, no: R.filter(r => r.r === "Non posso").length }; }
  function dettaglioSeduta(s, box) {
    const c = conta(s), d = el("section", { class: "tv-det" });
    d.append(el("div", { class: "tv-det-h" }, el("h2", {}, "Seduta n. " + s.numero), chip(s.stato, ST_S[s.stato])),
      el("p", { class: "tv-quando" }, el("b", {}, quandoL(s)), el("br"), [s.luogo, s.modalita].filter(Boolean).join(" · "), s.link ? el("span", {}, " · ", el("a", { href: s.link, target: "_blank", rel: "noopener" }, "collegamento")) : null,
        s.tipo === "Urgente" ? el("span", { class: "tv-urg" }, " · Urgente: " + (s.motivo || "")) : null),
      el("h3", { class: "tv-h3" }, "Ordine del giorno"), el("ol", { class: "tv-odg" }, ...s.odg.map(p => el("li", {}, p))));
    const as = APPUNTI.allegatiSeduta(s); if (as) d.append(as);
    if (s.stato === "Convocata") {
      d.append(el("h3", { class: "tv-h3" }, "La tua risposta"), rispondi(s, () => rifai(box, disegnaR)));
      d.append(el("h3", { class: "tv-h3" }, "Risposte dei componenti · " + c.si + " ci sono · " + c.video + " in video · " + c.no + (c.no === 1 ? " non può" : " non possono")),
        el("div", { class: "tv-rows" }, ...D.direttivo.map(o => { const r = (s.risposte || {})[o.nome]; return el("div", { class: "tv-row" }, el("span", { class: "tv-row-t" }, el("b", {}, o.nome), el("small", {}, o.ruolo + (r && r.motivo ? " · " + r.motivo : ""))), r ? chip(r.r, RISP[r.r]) : chip("Nessuna risposta", "")); })));
    }
    if (s.stato === "Chiusa") {
      const P = s.presenze || {};
      d.append(el("h3", { class: "tv-h3" }, "Presenze"), el("div", { class: "tv-rows" }, ...D.direttivo.map(o => el("div", { class: "tv-row" }, el("span", { class: "tv-row-t" }, el("b", {}, o.nome), el("small", {}, o.ruolo)), chip(P[o.nome] || "—", /Presente|Collegato/.test(P[o.nome]) ? "ok" : P[o.nome] === "Assente" ? "acc" : "warn")))));
    }
    if (D.coordinatore) d.append(el("div", { class: "tv-az" },
      s.stato === "Bozza" ? el("button", { type: "button", class: "btn primary", onclick: () => formSeduta(s, () => rifai(box, disegnaR)) }, "Completa e invia la convocazione") : null,
      ["Convocata", "In corso"].includes(s.stato) ? el("button", { type: "button", class: "btn primary", id: "rd-presenze", onclick: () => presenze(s, box) }, "Registra le presenze (seduta in corso)") : null,
      s.stato === "Chiusa" ? el("button", { type: "button", class: "btn primary", onclick: () => verbale(s) }, "Prepara il verbale") : null));
    return d;
  }
  /* risposta del componente: Ci sono · In video · Non posso (con motivo) */
  function rispondi(s, dopo) {
    const w = el("div", { class: "tv-risp" }), mot = el("input", { type: "text", id: "rd-mot", placeholder: "Motivo dell'assenza (arriva al Segretario)", value: s.mia && s.mia.r === "Non posso" ? s.mia.motivo || "" : "", hidden: true });
    const manda = async (r) => { if (r === "Non posso" && mot.hidden) { mot.hidden = false; mot.focus(); return; }
      try { await api("seduta_risposta", { id: s.id, risposta: r, motivo: mot.value.trim() }); toast("Risposta inviata: " + r + ".", "ok"); dopo && dopo(); } catch (e) { toast(e.message, "warn"); } };
    w.append(el("div", { class: "tv-tabs" }, ...["Ci sono", "In video", "Non posso"].map(r => el("button", { type: "button", class: "chipb" + (s.mia && s.mia.r === r ? " on" : ""), "data-r": r, onclick: () => manda(r) }, r))), mot,
      s.mia ? el("small", { class: "muted" }, "Hai risposto «" + s.mia.r + "» il " + String(s.mia.t || "").slice(0, 16)) : "");
    mot.addEventListener("keydown", e => { if (e.key === "Enter") manda("Non posso"); });
    return w;
  }
  async function presenze(s0, box) {
    await carica(true); const s = (D.sedute || []).find(x => x.id === s0.id) || s0;
    const P = Object.assign({}, s.presenze || {});
    D.direttivo.forEach(o => { if (!P[o.nome]) { const r = (s.risposte || {})[o.nome]; P[o.nome] = r ? ({ "Ci sono": "Presente", "In video": "Collegato", "Non posso": "Assente giustificato" })[r.r] : "Assente"; } });
    const stato = el("div", { class: "tv-legale" });
    const VOT = D.direttivo.filter(o => !o.invitato);                 // 2.10.2 gli invitati non contano per il numero legale
    const calc = () => { const pres = VOT.filter(o => /Presente|Collegato/.test(P[o.nome])), co = pres.filter(o => o.coord).length, mag = Math.floor(VOT.length / 2) + 1, ok = pres.length >= mag && co > 0;
      stato.className = "tv-legale " + (ok ? "ok" : "no"); stato.innerHTML = "";
      stato.append(el("b", {}, ok ? "Numero legale raggiunto" : "Numero legale non raggiunto"), el("span", {}, pres.length + " componenti presenti su " + VOT.length + " (maggioranza: " + mag + ") · " + (co ? co + (co === 1 ? " Coordinatore presente" : " Coordinatori presenti") : "nessun Coordinatore presente")));
      return ok; };
    const righe = el("div", { class: "tv-rows" }, ...D.direttivo.map(o => el("div", { class: "tv-row" }, el("span", { class: "tv-row-t" }, el("b", {}, o.nome), el("small", {}, o.ruolo + (o.invitato ? " · invitato, non vota" : ""))),
      (() => { const x = sel("rd-p-" + o.nome.replace(/\W+/g, "_"), PRES, P[o.nome]); x.onchange = () => { P[o.nome] = x.value; calc(); }; return x; })())));
    calc();
    const salva = async (chiudi, btn) => { btn.disabled = true;
      try { const r = await api("seduta_presenze", { id: s.id, presenze: P, chiudi }); f.close(); toast(chiudi ? "Seduta chiusa." : "Presenze salvate.", "ok");
        if (chiudi) { await carica(true); const nuova = (D.sedute || []).find(x => x.id === s.id) || r.seduta; verbale(nuova, r.legale); } else rifai(box, disegnaR); }
      catch (e) { btn.disabled = false; toast(e.message, "warn"); } };
    const f = foglio("Seduta n. " + s.numero + " – presenze", stato, righe,
      el("p", { class: "hint" }, "Valida con la maggioranza dei componenti e almeno un Coordinatore, che la presiede; i collegati in audio-video sono presenti (art. 9 del Regolamento comunale)."),
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn", id: "rd-p-salva", onclick: (e) => salva(false, e.target) }, "Salva le presenze"),
        el("button", { type: "button", class: "btn primary", id: "rd-p-chiudi", onclick: (e) => salva(true, e.target) }, "Chiudi la seduta e prepara il verbale")));
  }
  async function verbale(s, legale) {
    const alle = G.attSeduta ? await G.attSeduta(s) : undefined;
    const presente = x => /Presente|Collegato/.test(x), VOT = D.direttivo.filter(o => !o.invitato), INV = D.direttivo.filter(o => o.invitato && presente((s.presenze || {})[o.nome]));
    const P = s.presenze || {}, nomi = (k) => VOT.filter(o => k(P[o.nome])).map(o => o.nome + " (" + o.ruolo + ")").join(", ") + (k === presente && INV.length ? "; invitati senza diritto di voto: " + INV.map(o => o.nome).join(", ") : "");
    const pres = VOT.filter(o => presente(P[o.nome]));
    openNew("verbale_direttivo", undefined, true, {
      numero: s.numero, data: s.data, ora_inizio: s.ora, luogo: s.luogo, modalita: /video|mista/i.test(s.modalita) ? (/mista/i.test(s.modalita) ? "Mista" : "In collegamento audio-video") : "In presenza",
      convocata_da: "Coordinatori", convocazione: (s.convocata ? s.convocata.slice(0, 10) : "") + ", e-mail e chat del Direttivo" + (s.tipo === "Urgente" ? " (urgente: " + (s.motivo || "") + ")" : ""),
      presidente: (pres.find(o => o.coord) || {}).nome || io(), n_componenti: String(VOT.length), n_presenti: String(pres.length),
      presenti: nomi(presente), assenti_giust: nomi(x => x === "Assente giustificato"), assenti_ingiust: nomi(x => x === "Assente"),
      numero_legale: !!(legale ? legale.valida : pres.length), odg: (s.odg || []).map(t => ({ titolo: t, discussione: "", decisione: "", esito: "" })) }, undefined, alle);
  }
  function chiedi(box) {
    const arg = el("input", { type: "text", id: "rd-ch-arg", placeholder: "es. Situazione della strada comunale" }), mot = el("textarea", { id: "rd-ch-mot", rows: 2, placeholder: "Perché serve una seduta" });
    const f = foglio("Chiedi la convocazione del Direttivo",
      el("div", { class: "box" }, "Se lo chiede almeno un terzo dei componenti (" + D.soglia + " su " + D.direttivo.filter(o => !o.invitato).length + "; gli invitati non firmano), i Coordinatori convocano entro " + D.regole.richiesta + " giorni con l'argomento all'ordine del giorno (art. 9 del Regolamento comunale)."),
      campo("Argomento da trattare", arg), campo("Motivo", mot),
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "rd-ch-ok", onclick: async (e) => { e.target.disabled = true;
        try { const r = await api("seduta_richiesta", { argomento: arg.value, motivo: mot.value }); f.close(); toast(r.completa ? "Richiesta completa: i Coordinatori sono avvisati." : "Richiesta firmata: " + r.firme + " su " + r.soglia + ".", "ok"); rifai(box, disegnaR); }
        catch (x) { e.target.disabled = false; toast(x.message, "warn"); } } }, "Firma e invia la richiesta")));
  }
  /* convocazione: del Direttivo (Coordinatori) o di un Tavolo (Referente e vice) */
  function formSeduta(base, dopo) {
    const dir = base.organo === "Direttivo", t = base.tavolo || null;
    const domani = new Date(Date.now() + (dir ? 7 : 3) * 864e5), iso = (d) => d.toISOString().slice(0, 10);
    let tipo = base.tipo || "Ordinaria";
    const data = el("input", { type: "date", id: "sd-data", value: base.data || iso(domani) }), ora = el("input", { type: "time", id: "sd-ora", value: base.ora || (dir ? "20:45" : "18:00") });
    const luogo = el("input", { type: "text", id: "sd-luogo", value: base.luogo || MARCHIO.luogoSedute || "" }), link = el("input", { type: "text", id: "sd-link", value: base.link || "", placeholder: "Collegamento video (facoltativo)" });
    const mod = sel("sd-mod", ["In presenza", "Mista", "In collegamento audio-video"], base.modalita || (dir ? "Mista" : "In presenza"));
    const mot = el("input", { type: "text", id: "sd-mot", value: base.motivo || "", placeholder: "Motivo dell'urgenza" });
    const aperta = el("input", { type: "checkbox", id: "sd-aperta", checked: base.aperta != null ? !!base.aperta : dir });
    const pre = el("div", { class: "tv-pre" });
    /* ordine del giorno: punti suggeriti + liberi */
    const sugg = [];
    if (dir) {
      const ult = (D.sedute || []).find(x => x.stato === "Chiusa"); sugg.push(["Approvazione del verbale della seduta " + (ult ? "n. " + ult.numero : "precedente"), "Automatico"]);
      (D.proposte || []).filter(p => p.stato === "Da decidere").forEach(p => sugg.push(["Proposta del Tavolo «" + p.tavolo + "»: " + p.titolo, "Tavoli"]));
      (D.tavoli || []).filter(x => x.stato === "Attivo" && x.relazione && x.relazione.scaduta).forEach(x => sugg.push(["Relazione del Tavolo «" + x.nome + "» (scaduta)", "Promemoria"]));
      (D.richieste || []).filter(r => r.stato === "Richiesta completa").forEach(r => sugg.push([r.rich_arg, "Richiesta di un terzo"]));
    } else (t.pratiche || []).filter(p => !/^(Chiuso|Respinto)/.test(p.stato)).forEach(p => sugg.push([p.id + " · " + (p.oggetto || ""), "Pratica del Tavolo"]));
    if (dir) (D.prg_attesa || []).forEach(p => sugg.push([p.che + " «" + p.titolo + "» [" + p.id + "]", "Progetti"]));      // 2.19 schede da approvare e risultati di cui prendere atto
    /* 2.15 appunti inoltrati: entrano da soli, chi convoca può togliere la spunta e rimandarli alla volta dopo */
    const attesa = dir ? D.appunti_dir || [] : (t.appunti || []).filter(p => p.attesa);
    attesa.forEach(p => { if (!(base.odg || []).some(x => x.includes(p.id))) sugg.push([p.punto, "Appunto inoltrato"]); });
    const scelti = new Set(base.odg || (dir ? sugg.filter(s => s[1] !== "Pratica del Tavolo").map(s => s[0]) : sugg.map(s => s[0])));
    if (base.odg && base.odg !== null) attesa.forEach(p => scelti.add(p.punto));
    (base.odg || []).forEach(x => { if (!sugg.some(s => s[0] === x)) sugg.push([x, ""]); });
    if (!sugg.some(s => /^Varie/.test(s[0]))) { sugg.push(["Varie ed eventuali", ""]); scelti.add("Varie ed eventuali"); }
    sugg.sort((a, b) => /^Varie/.test(a[0]) - /^Varie/.test(b[0]));
    const odgBox = el("div", { class: "tv-odgsel" });
    const disegnaOdg = () => { odgBox.innerHTML = ""; sugg.forEach(([txt, src], i) => { const cb = el("input", { type: "checkbox", id: "sd-o-" + i, checked: scelti.has(txt), onchange: () => { cb.checked ? scelti.add(txt) : scelti.delete(txt); } });
      odgBox.append(el("label", { class: "tv-odgr", for: "sd-o-" + i }, cb, el("span", {}, txt), src ? chip(src, "") : null)); }); };
    const nuovo = el("input", { type: "text", id: "sd-nuovo", placeholder: "Aggiungi un punto e premi Invio" });
    nuovo.addEventListener("keydown", e => { if (e.key === "Enter" && nuovo.value.trim()) { e.preventDefault(); sugg.splice(sugg.length - (sugg.length && /^Varie/.test(sugg[sugg.length - 1][0]) ? 1 : 0), 0, [nuovo.value.trim(), ""]); scelti.add(nuovo.value.trim()); nuovo.value = ""; disegnaOdg(); } });
    disegnaOdg();
    const tipi = el("div", { class: "tv-tabs" }, ...["Ordinaria", "Urgente"].map(k => el("button", { type: "button", class: "chipb" + (k === tipo ? " on" : ""), "data-tipo": k, onclick: (e) => { tipo = k; tipi.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === e.currentTarget)); mot.parentNode.hidden = k !== "Urgente"; aggPre(); } },
      k === "Ordinaria" ? "Ordinaria · preavviso " + D.regole.preavviso + " giorni" : "Urgente · " + D.regole.urgenza + " ore, con motivo")));
    const aggPre = () => { if (!dir) { pre.hidden = true; return; } const d = dObj(data.value, ora.value), ore = d ? (d - Date.now()) / 36e5 : -1, min = tipo === "Urgente" ? D.regole.urgenza : D.regole.preavviso * 24;
      pre.className = "tv-pre " + (ore >= min ? "ok" : "no"); pre.textContent = ore < 0 ? "Scegli una data futura." : ore >= min ? "✓ Preavviso rispettato: " + (ore >= 48 ? Math.floor(ore / 24) + " giorni" : Math.floor(ore) + " ore") + " (minimo " + (tipo === "Urgente" ? D.regole.urgenza + " ore" : D.regole.preavviso + " giorni") + ")"
        : "Preavviso troppo breve: servono almeno " + (tipo === "Urgente" ? D.regole.urgenza + " ore" : D.regole.preavviso + " giorni. Per i casi urgenti scegli «Urgente»."); };
    data.oninput = ora.oninput = aggPre;
    const motF = campo("Motivo dell'urgenza", mot); motF.hidden = tipo !== "Urgente";
    const manda = async (invia, btn) => { btn.disabled = true;
      try { const r = await api("seduta_salva", { invia, seduta: { id: base.id || "", organo: base.organo, tipo, data: data.value, ora: ora.value, luogo: luogo.value, modalita: mod.value, link: link.value, motivo: mot.value, aperta: aperta.checked, odg: sugg.map(s => s[0]).filter(x => scelti.has(x)), appunti_no: attesa.filter(p => !sugg.some(z => scelti.has(z[0]) && z[0].includes(p.id))).map(p => p.id), richiesta: base.richiesta || "" } });
        f.close(); toast(invia ? "Convocazione inviata" + (r.email ? " per e-mail a " + r.email + (r.email === 1 ? " componente" : " componenti") : "") + ": seduta n. " + r.numero + (r.appunti ? ", con " + r.appunti + (r.appunti === 1 ? " appunto allegato" : " appunti allegati") : "") + "." : "Bozza salvata.", "ok"); dopo && dopo(); }
      catch (e) { btn.disabled = false; toast(e.message, "warn"); } };
    const f = foglio(dir ? "Convoca il Consiglio Direttivo" : "Convoca il Tavolo «" + t.nome + "»",
      dir ? tipi : null, motF, el("div", { class: "tv-2" }, campo("Giorno", data), campo("Ora", ora)), pre,
      el("div", { class: "tv-2" }, campo("Luogo", luogo), campo("Modalità", mod)), campo("Collegamento", link),
      campo("Ordine del giorno", el("div", {}, odgBox, nuovo), attesa.length ? "Gli appunti inoltrati partono allegati in PDF. Se togli la spunta restano in attesa per la prossima convocazione." : null),
      dir ? el("label", { class: "tv-odgr", for: "sd-aperta" }, aperta, el("span", {}, "Seduta aperta agli aderenti, che assistono senza voto")) : null,
      el("p", { class: "hint" }, dir ? "La convocazione arriva per e-mail ai componenti con l'indirizzo nel foglio Operatori e compare nell'App Direttivo; inoltrala anche sulla chat del Direttivo." : "La convocazione arriva per e-mail a Referente, vice e componenti del Direttivo nel nucleo; aderenti e volontari del nucleo vanno avvisati a voce o per e-mail."),
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn", id: "sd-bozza", onclick: (e) => manda(false, e.target) }, "Salva in bozza"),
        el("button", { type: "button", class: "btn primary", id: "sd-invia", onclick: (e) => manda(true, e.target) }, "Invia la convocazione")));
    aggPre();
  }
  /* nomi dei Tavoli per il campo «Assegnata a» della scheda */
  function nomi() { return (S.tavoli || []).filter(t => t.stato === "Attivo").map(t => t.assegna); }
  /* 2.19 apre un progetto dalla campanella o da un collegamento: trova da sé il suo Tavolo */
  async function apriProgetto(id) { await carica(true); const t = D && (D.tavoli || []).find(x => (x.schede || []).some(y => y.id === id)); if (!t) return false; selT = t.id; tabT = "schede"; prgId = id; return true; }
  const inizio = () => { prgId = null; tabT = "info"; };      // dal menu si torna alla pagina dei Tavoli, non all'ultimo progetto aperto
  return { inizio, apriProgetto, render, renderRiunioni, carica, nomi, rispondi, conta };
}

;/* Gestionale 2.9.8 – voce unica «Consiglio Direttivo» (schede: comunicazioni ufficiali, comunicazioni dei Coordinatori al
   Direttivo, riunioni, componenti e zone). Le comunicazioni ufficiali e le riunioni restano nelle loro funzioni; qui ci sono
   le comunicazioni interne dei Coordinatori al Direttivo (riunioni, segnalazioni, promemoria) e la scheda dei componenti con
   le zone di cui ciascuno è referente e gli incarichi, letti anche dall'App Direttivo. */
function creaConsiglio(G) {
  const { el, toast, api, isCoord, isM, svgI, S, connected, openRecord, ic } = G;
  const TIPI = [["Riunione", "info"], ["Segnalazione", "warn"], ["Comunicazione", ""], ["Promemoria", "ok"]];
  const TABS = [["uff", "Comunicazioni ufficiali", "send", "Ufficiali"], ["mdir", "Dai Coordinatori al Direttivo", "megafono", "Al Direttivo"], ["riunioni", "Riunioni", "firma", "Riunioni"], ["componenti", "Componenti e ruoli", "persone", "Componenti"]];
  let DC = null;
  /* 2.9.10: nome breve della zona nelle schede dei componenti (il nome intero resta nel suggerimento e nel quadro delle zone) */
  const zBreve = (x) => String(x || "").replace(/\s*\([^)]*\)\s*/g, " ").split(" – ")[0].trim();
  const chip = (t, tono) => el("span", { class: "chipx " + (tono || "") }, t);
  const iniz = (n) => String(n || "").split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join("").toUpperCase();
  function foglio(titolo, ...corpo) {
    const close = () => { sh.remove(); document.removeEventListener("keydown", esc); };
    const esc = (e) => { if (e.key === "Escape") close(); };
    const sh = el("div", { class: "sheet-bg", onclick: e => { if (e.target === sh) close(); } }, el("div", { class: "sheet msheet tv-sheet", role: "dialog", "aria-label": titolo },
      el("div", { class: "msheet-h" }, el("b", {}, titolo), el("button", { type: "button", class: "mic-btn", "aria-label": "Chiudi", onclick: close }, ic("close"))), ...corpo));
    document.body.append(sh); document.addEventListener("keydown", esc);
    const f = sh.querySelector("input,select,textarea"); if (f) setTimeout(() => f.focus(), 30);
    return { sh, close };
  }
  const campo = (lab, inp, help) => el("div", { class: "field" }, el("label", { class: "lab", for: inp && inp.id && /^(INPUT|SELECT|TEXTAREA)$/.test(inp.tagName) ? inp.id : null }, lab), inp, help ? el("p", { class: "hint" }, help) : null);
  async function componenti(forza) { if (!DC || forza) { try { DC = await (G.apiC || api)("dir_componenti"); } catch (e) { toast(e.message, "warn"); DC = null; } } return DC; }

  /* barra delle schede in testa alla pagina */
  function schede(tab, vai) {
    return el("div", { class: "cons-tabs", role: "tablist", "aria-label": "Consiglio Direttivo" }, ...TABS.map(([k, l, i, b]) =>
      el("button", { type: "button", role: "tab", class: "cons-tab" + (k === tab ? " on" : ""), "aria-selected": String(k === tab), "data-ctab": k, onclick: () => vai(k) }, svgI(i, 17), el("span", {}, isM() ? b : l))));
  }

  /* ---------------------------------------------------------------- comunicazioni dei Coordinatori al Direttivo */
  async function renderMdir(col) {
    const box = el("div", { class: "tv" }); col.append(box);
    if (!connected()) { box.append(el("div", { class: "box" }, "Collegati all'archivio per vedere le comunicazioni al Direttivo.")); return; }
    box.append(el("p", { class: "hint" }, "Caricamento…"));
    let L; try { L = await (G.apiC || api)("mdir_list"); } catch (e) { box.innerHTML = ""; box.append(el("div", { class: "box" }, e.message)); return; }
    await componenti(); box.innerHTML = "";
    box.append(el("p", { class: "lead" }, "Messaggi interni dei Coordinatori a tutto il Direttivo o a singoli componenti: convocazioni informali, segnalazioni da verificare, promemoria. Arrivano nell'App Direttivo come notifica importante e, se vuoi, anche per e-mail. Non sono comunicazioni ufficiali verso l'esterno."));
    if (L.coordinatore) box.append(el("div", { class: "tv-az" }, el("button", { type: "button", class: "btn primary", id: "mdir-nuova", onclick: () => scrivi(col) }, "+ Scrivi al Direttivo")));
    const M = L.messaggi || [];
    if (!M.length) { box.append(el("div", { class: "tv-vuoto" }, el("b", {}, "Nessuna comunicazione."), el("p", {}, L.coordinatore ? "Usa «Scrivi al Direttivo» per avvisare i componenti di una riunione, di una segnalazione da verificare o di un promemoria." : "Qui trovi i messaggi dei Coordinatori al Direttivo."))); return; }
    const n = (DC && DC.componenti || []).length;
    box.append(el("div", { class: "tv-rows" }, ...M.map(m => el("div", { class: "tv-prop mdir" + (m.letto ? "" : " nuovo"), "data-mdir": m.id },
      el("div", { class: "tv-prop-h" }, chip(m.tipo, (TIPI.find(t => t[0] === m.tipo) || [])[1]), el("small", {}, m.id + " · " + String(m.data || "").slice(0, 16) + " · da " + m.da),
        el("small", {}, m.dest && m.dest.length ? "a " + m.dest.join(", ") : "a tutto il Direttivo"), m.letto ? null : chip("Da leggere", "acc")),
      el("b", {}, m.oggetto), el("p", { class: "mdir-t" }, m.testo),
      el("div", { class: "tv-az" },
        m.rif ? el("button", { type: "button", class: "btn", onclick: () => openRecord(m.rif) }, "Apri " + m.rif) : null,
        el("small", { class: "muted" }, "Letto da " + m.nletti + (m.dest && m.dest.length ? " su " + (m.dest.length + 1) : n ? " su " + n : "") + (m.letti ? ": " + Object.keys(m.letti).join(", ") : "")),
        !m.letto ? el("button", { type: "button", class: "link", onclick: async () => { try { await api("mdir_letto", { id: m.id }); col.innerHTML = ""; render(col, "mdir"); } catch (e) { toast(e.message, "warn"); } } }, "Segna come letta") : null)))));
  }
  function scrivi(col) {
    let tipo = "Comunicazione";
    const og = el("input", { type: "text", id: "md-ogg", maxlength: "200", placeholder: "es. Sopralluogo in via Roma sabato alle 10" });
    const tx = el("textarea", { id: "md-txt", rows: 6, maxlength: "4000", placeholder: "Il messaggio per i componenti del Direttivo" });
    const rif = el("input", { type: "text", id: "md-rif", list: "md-rifl", placeholder: "es. SEG-2026-0142 (facoltativo)" });
    const rl = el("datalist", { id: "md-rifl" }, ...(S.items || []).slice(0, 200).map(i => el("option", { value: i.id }, (i.oggetto || "").slice(0, 60))));
    const tb = el("div", { class: "tv-tabs" }, ...TIPI.map(([k]) => el("button", { type: "button", class: "chipb" + (k === tipo ? " on" : ""), "data-mtipo": k, onclick: (e) => { tipo = k; tb.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === e.currentTarget)); } }, k)));
    const comps = (DC && DC.componenti || []).filter(c => c.nome !== S.settings.operatore?.nome);
    const tutti = el("input", { type: "checkbox", id: "md-tutti", checked: true });
    const lista = el("div", { class: "tv-odgsel", hidden: true }, ...comps.map((c, i) => el("label", { class: "tv-odgr", for: "md-d" + i }, el("input", { type: "checkbox", id: "md-d" + i, value: c.nome }), el("span", {}, c.nome), chip(c.ruolo, ""))));
    tutti.onchange = () => { lista.hidden = tutti.checked; };
    const mail = el("input", { type: "checkbox", id: "md-mail" });
    const f = foglio("Scrivi al Direttivo", campo("Tipo", tb), campo("Oggetto", og), campo("Testo", tx), campo("Pratica o documento collegato", el("span", {}, rif, rl)),
      el("label", { class: "tv-odgr", for: "md-tutti" }, tutti, el("span", {}, "A tutto il Direttivo")), lista,
      el("label", { class: "tv-odgr", for: "md-mail" }, mail, el("span", {}, "Invia anche per e-mail ai componenti (indirizzi del foglio Operatori)")),
      el("p", { class: "hint" }, "Arriva nell'App Direttivo come notifica importante. Uso interno: per scrivere a Comune ed enti usa le comunicazioni ufficiali."),
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "md-ok", onclick: async (e) => { e.target.disabled = true;
        const dest = tutti.checked ? [] : [...lista.querySelectorAll("input:checked")].map(x => x.value);
        if (!tutti.checked && !dest.length) { e.target.disabled = false; toast("Scegli almeno un componente.", "warn"); return; }
        try { const r = await api("mdir_invia", { messaggio: { tipo, oggetto: og.value, testo: tx.value, rif: rif.value.trim(), dest }, email: mail.checked });
          f.close(); toast("Inviata a " + r.destinatari + (r.destinatari === 1 ? " componente" : " componenti") + (r.email ? " (anche per e-mail a " + r.email + ")" : "") + ".", "ok"); col.innerHTML = ""; render(col, "mdir"); }
        catch (x) { e.target.disabled = false; toast(x.message, "warn"); } } }, "Invia al Direttivo")));
  }

  /* ---------------------------------------------------------------- componenti, zone e incarichi */
  async function renderComponenti(col) {
    const box = el("div", { class: "tv" }); col.append(box);
    if (!connected()) { box.append(el("div", { class: "box" }, "Collegati all'archivio per vedere i componenti del Direttivo.")); return; }
    box.append(el("p", { class: "hint" }, "Caricamento…")); await componenti(true); box.innerHTML = "";
    if (!DC) return;
    box.append(el("p", { class: "lead" }, "Per ogni componente: le zone di cui è referente (le segnalazioni di quella zona gli si possono assegnare), gli incarichi e i Tavoli tematici. Si leggono anche nell'App Direttivo." + (DC.coordinatore ? " Zone e incarichi li modificano i Coordinatori." : "")));
    const z = {}; (DC.componenti || []).forEach(c => (c.zone || []).forEach(x => (z[x] = z[x] || []).push(c.nome)));
    const ZL = typeof ZONE !== "undefined" ? ZONE : Object.keys(z);
    box.append(el("div", { class: "tv-box" }, el("h3", {}, "Referenti di zona"), el("div", { class: "cons-zone" }, ...ZL.map(x => el("div", { class: "cons-z" }, el("span", {}, x), z[x] ? el("b", {}, z[x].join(", ")) : el("em", {}, "nessun referente"))))));
    /* 2.10.2 stessi dati di «Aderenti, Albo e Direttivo»: aggiunta di componenti e invitati, modifica dei dati, contatti */
    const T = G.tes && G.tes(), rifai = () => { DC = null; col.innerHTML = ""; render(col, "componenti"); };
    const V = (DC.componenti || []).filter(c => !c.invitato), INV = (DC.componenti || []).filter(c => c.invitato);
    box.append(el("div", { class: "tv-az" },
      DC.coordinatore && T ? el("button", { type: "button", class: "btn primary", id: "cons-agg", onclick: () => T.nuovoOperatore(rifai) }, "+ Aggiungi un componente o un invitato") : null,
      DC.coordinatore && T ? el("button", { type: "button", class: "btn", id: "cons-agg-inv", onclick: () => T.nuovoOperatore(rifai, { ruolo: "Invitato" }) }, "+ Invitato al Consiglio") : null,
      el("button", { type: "button", class: "btn", id: "cons-tessere", onclick: () => { S.view = "tessere"; S.lastTab = "tessere"; G.renderHome(); } }, "Tessere e contatti in «Aderenti, Albo e Direttivo»"),
      DC.coordinatore ? el("button", { type: "button", class: "btn", id: "cons-citt", onclick: () => contattiCitt(rifai) }, "Contatti visibili ai cittadini") : null));
    box.append(el("div", { class: "cons-sum" }, el("b", {}, V.length + (V.length === 1 ? " componente" : " componenti") + " con diritto di voto"), el("span", {}, " · numero legale: " + (Math.floor(V.length / 2) + 1) + " presenti e almeno un Coordinatore" + (INV.length ? " · " + INV.length + (INV.length === 1 ? " invitato" : " invitati") + " (partecipano, non votano)" : ""))));
    const card = (c) => el("div", { class: "cons-c" + (c.invitato ? " inv" : ""), "data-comp": c.nome },
      el("div", { class: "cons-c-h" }, el("span", { class: "cons-av" + (c.coord ? " co" : "") }, iniz(c.nome)), el("span", {}, el("b", {}, c.nome), el("small", {}, c.ruolo)), c.invitato ? chip("Non vota", "") : c.coord && !/coordinat/i.test(c.ruolo || "") ? chip("Coordinatore", "info") : null),
      DC.coordinatore && (c.email || c.telefono) ? el("div", { class: "cons-k" }, el("span", {}, "Contatti"), el("p", {}, [c.email, c.telefono].filter(Boolean).join(" · ")), c.citt ? el("small", { class: "hint" }, "App Cittadino: " + ([c.citt.email && c.email ? "e-mail" : "", c.citt.telefono && c.telefono ? "telefono" : ""].filter(Boolean).join(" e ") || "solo l'e-mail del Comitato")) : null) : null,
      el("div", { class: "cons-k" }, el("span", {}, "Referente di zona"), (c.zone || []).length ? el("div", { class: "cons-chips" }, ...c.zone.map(x => { const k = chip(zBreve(x), "ok"); k.title = x; return k; })) : el("em", {}, "—")),
      el("div", { class: "cons-k" }, el("span", {}, "Incarichi"), c.incarichi ? el("p", {}, c.incarichi) : el("em", {}, "—")),
      el("div", { class: "cons-k" }, el("span", {}, "Tavoli tematici"), (c.tavoli || []).length ? el("p", {}, c.tavoli.map(t => t.nome + " (" + t.ruolo + ")").join(" · ")) : el("em", {}, "—")),
      DC.coordinatore ? el("div", { class: "tv-az" }, el("button", { type: "button", class: "btn small", "data-zmod": c.nome, onclick: () => modifica(c, col) }, "Zone e incarichi"),
        T && c.riga ? el("button", { type: "button", class: "btn small", "data-cmod": c.nome, onclick: () => T.modificaOp(c, rifai) }, "Nome, ruolo e contatti") : null) : null);
    box.append(el("h3", { class: "tv-h3" }, "Componenti del Consiglio Direttivo"), el("div", { class: "cons-grid" }, ...V.map(card)));
    if (INV.length) box.append(el("h3", { class: "tv-h3" }, "Invitati al Consiglio"), el("p", { class: "hint" }, "Partecipano ai lavori del Comitato (sedute, Tavoli, pratiche) ma non votano e non contano per il numero legale né per la richiesta di convocazione."), el("div", { class: "cons-grid" }, ...INV.map(card)));
  }
  /* 2.14 App Cittadino › Attività Comitato › Consiglio Direttivo: quali contatti personali vede chi ha una tessera */
  function contattiCitt(fatto) {
    const L = DC.componenti || [], R = L.map(c => { const k = (tipo, v) => el("input", { type: "checkbox", "data-cc": tipo, disabled: v ? null : "disabled", checked: v && c.citt && c.citt[tipo] ? "checked" : null, "aria-label": (tipo === "email" ? "Mostra l'e-mail di " : "Mostra il telefono di ") + c.nome }); return { c, e: k("email", c.email), t: k("telefono", c.telefono) }; });
    const f = foglio("Contatti visibili ai cittadini", el("p", { class: "hint" }, "Chi ha una tessera del Comitato vede nell'App Cittadino i nomi, i ruoli e le zone dei componenti. Qui scegli chi mostra anche la propria e-mail o il telefono: chiedi prima il consenso all'interessato. Ognuno può sceglierlo anche da sé nell'App Direttivo, in «Messaggi dai cittadini». Per gli altri compare l'e-mail del Comitato."),
      el("div", { class: "tbl-wrap" }, el("table", { class: "tbl cc-t" }, el("thead", {}, el("tr", {}, ["Componente", "E-mail", "Telefono"].map(x => el("th", {}, x)))), el("tbody", {}, R.map(r => el("tr", {}, el("td", {}, el("b", {}, r.c.nome), el("small", { class: "muted", style: "display:block" }, r.c.ruolo)),
        el("td", {}, el("label", { class: "cc-l" }, r.e, el("span", {}, r.c.email || "manca"))), el("td", {}, el("label", { class: "cc-l" }, r.t, el("span", {}, r.c.telefono || "manca")))))))),
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "cc-ok", onclick: async (e) => { e.target.disabled = true;
        try { await api("dir_contatti_citt", { contatti: R.map(r => ({ nome: r.c.nome, email: r.e.checked, telefono: r.t.checked })) }); f.close(); toast("Contatti per l'App Cittadino aggiornati.", "ok"); fatto(); } catch (x) { e.target.disabled = false; toast(x.message, "warn"); } } }, "Salva"), el("button", { type: "button", class: "btn", onclick: () => f.close() }, "Annulla")));
  }
  function modifica(c, col) {
    const ZL = typeof ZONE !== "undefined" ? ZONE : [];
    const sel = new Set(c.zone || []);
    const zb = el("div", { class: "tv-odgsel" }, ...ZL.map((z, i) => { const cb = el("input", { type: "checkbox", id: "zz" + i, checked: sel.has(z) }); cb.onchange = () => cb.checked ? sel.add(z) : sel.delete(z);
      return el("label", { class: "tv-odgr", for: "zz" + i }, cb, el("span", {}, z)); }));
    const inc = el("textarea", { id: "zz-inc", rows: 3, maxlength: "500", placeholder: "es. Rapporti con le scuole; verbali delle sedute; gestione della bacheca" }); inc.value = c.incarichi || "";
    const f = foglio(c.nome + " – zone e incarichi", el("p", { class: "hint" }, c.ruolo + (c.coord && !/coordinat/i.test(c.ruolo || "") ? " · Coordinatore" : "")),
      campo("Referente di zona", zb, "Le zone del territorio del Comitato di cui è riferimento per i cittadini e per le segnalazioni."), campo("Incarichi", inc),
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "zz-ok", onclick: async (e) => { e.target.disabled = true;
        try { await api("dir_componente_salva", { nome: c.nome, zone: [...sel], incarichi: inc.value }); f.close(); toast("Zone e incarichi di " + c.nome + " aggiornati.", "ok"); col.innerHTML = ""; render(col, "componenti"); }
        catch (x) { e.target.disabled = false; toast(x.message, "warn"); } } }, "Salva")));
  }

  /* pagina «Consiglio Direttivo»: le schede chiamano le funzioni del Gestionale passate da G */
  async function render(col, tab) {
    const vai = (k) => { S.dirTab = k; G.renderHome(); };
    const lg = typeof MARCHIO !== "undefined" && MARCHIO.logoDirettivo;
    if (isM()) col.append(el("div", { class: "mtitle" + (lg ? " con-lg" : "") }, lg ? el("img", { class: "ph-lg", src: lg, alt: "" }) : null, el("h2", {}, "Consiglio Direttivo"), el("span", {}, "Comunicazioni, riunioni, componenti e zone")));
    col.append(schede(tab, vai));
    if (tab === "mdir") await renderMdir(col);
    else if (tab === "componenti") await renderComponenti(col);
    else if (tab === "riunioni") await G.riunioni(col);
    else await G.ufficiali(col);
  }
  return { render, componenti, schede };
}

;/* 2.10.1 – confini dei Comitati territoriali, confine comunale e sede (dalle mappe Google My Maps del Comitato, via marchio).
   Si disegnano sulle mappe come strato attivabile: il nostro Comitato in rosso, gli altri in grigio tratteggiato, con il nome. */
let CONFINI = null;                              // 2.11: arrivano dall'archivio con il marchio del Comitato
function CONFINI_SET(g) { CONFINI = g && g.features ? g : null; }
function confiniSu(map, opz) {
  if (!window.L || !CONFINI || !map) return null;
  opz = opz || {};
  const g = L.layerGroup();
  CONFINI.features.forEach(f => {
    const tp = f.properties.tipo;
    if (tp === "sede") { const c = f.geometry.coordinates; g.addLayer(L.circleMarker([c[1], c[0]], { radius: 7, color: "#fff", weight: 2, fillColor: "#B91C1C", fillOpacity: 1 }).bindTooltip(f.properties.nome + (f.properties.testo ? "<br>" + f.properties.testo : ""))); return; }
    if (tp === "comune") { g.addLayer(L.polyline(f.geometry.coordinates.map(c => [c[1], c[0]]), { color: "#1F2937", weight: 2.2, opacity: .7, interactive: false })); return; }
    const ll = f.geometry.coordinates.map(c => [c[1], c[0]]), n = f.properties.nostro;
    const st = n ? { color: "#B91C1C", weight: 3, opacity: .95, fillColor: "#B91C1C", fillOpacity: .05 } : { color: "#475569", weight: 1.6, opacity: .8, dashArray: "6 5", fillColor: "#64748B", fillOpacity: .03 };
    const sh = f.properties.chiuso ? L.polygon(ll, Object.assign({ bubblingMouseEvents: true }, st)) : L.polyline(ll, st);
    if (!window.matchMedia || matchMedia("(hover:hover)").matches) sh.bindTooltip("Comitato " + f.properties.nome, { sticky: true, className: "confini-tt" });
    g.addLayer(sh);
  });
  const KEY = "confiniVisibili"; let vis = true; try { vis = localStorage.getItem(KEY) !== "0"; } catch (e) { }
  if (vis) g.addTo(map);
  if (opz.pulsante !== false && L.Control) {
    const C = L.Control.extend({ options: { position: "topright" }, onAdd() {
      const b = L.DomUtil.create("button", "confini-btn" + (vis ? " on" : "")); b.type = "button"; b.title = "Mostra o nascondi i confini dei Comitati";
      b.innerHTML = "Confini dei comitati"; L.DomEvent.disableClickPropagation(b);
      b.onclick = () => { vis = !vis; vis ? g.addTo(map) : map.removeLayer(g); b.classList.toggle("on", vis); try { localStorage.setItem(KEY, vis ? "1" : "0"); } catch (e) { } };
      return b; } });
    map.addControl(new C());
  }
  return g;
}
function confineNostro() { if (!CONFINI) return null; const f = CONFINI.features.find(x => x.properties.nostro); return f ? f.geometry.coordinates.map(c => [c[1], c[0]]) : null; }

;/* 2.9.8 – moduli cartacei VUOTI da stampare e compilare a mano (Gestionale e App Direttivo).
   Stessi contenuti dei moduli digitali (src/moduli-carta.json, generato da schema.js con tools/moduli_carta.js), ma impaginati per
   la penna: riquadri ben visibili, righe per scrivere nei testi lunghi, caselle per scelte e date, spazio per la firma e
   «spazio riservato al Comitato». Si stampano dal browser (o si salvano in PDF). */
const CARTA = (function () {
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const BREVI = ["nome", "cognome", "luogo_nascita", "comune_residenza", "da_quando", "gen_nome", "gen_recapito", "doc_numero", "ente", "qualifica", "competenze_x"];
  const righe = (n, cl) => `<div class="righe ${cl || ""}">${Array.from({ length: n }, () => `<div class="r"></div>`).join("")}</div>`;
  const quadri = (n) => `<span class="cm">${Array.from({ length: n }, () => "<i></i>").join("")}</span>`;
  const lab = (f, extra) => `<div class="lb">${esc(f.label || "")}${f.req ? ` <b class="ob">*</b>` : ""}${extra ? ` <span class="nt">${esc(extra)}</span>` : ""}</div>`;
  const hint = (f) => f.hint ? `<div class="hi">${esc(f.hint)}</div>` : "";
  const se = (f) => f.showIf ? "Solo se «" + f.showIf[1] + "»" : "";
  function campo(f) {
    const t = f.t;
    if (t === "importato") return "";
    if (t === "info") return `<div class="fl full info"><b>${esc(f.label || "")}</b><p>${esc(f.text || "")}</p></div>`;
    if (t === "check1") return `<div class="fl full c1"><span class="bx"></span><span>${esc(f.text || f.label)}${f.req ? ` <b class="ob">*</b>` : ""}</span></div>`;
    if (t === "date") return `<div class="fl"><div class="lb">${esc(f.label)}${f.req ? ` <b class="ob">*</b>` : ""}</div><div class="dt">${quadri(2)}<em>/</em>${quadri(2)}<em>/</em>${quadri(4)}</div></div>`;
    if (t === "sign") return `<div class="fl full sg">${lab(f)}<div class="sgl"></div></div>`;
    if (t === "geo") return `<div class="fl full">${lab({ label: "Punto di riferimento (facoltativo)" })}<div class="hi">Un riferimento per trovare il punto: vicino al civico…, al palo della luce n.…, all'incrocio con…</div><div class="box">${righe(2)}</div></div>`;
    if (t === "area") { const n = Math.max(3, Math.round((f.rows || 3) * 2)); return `<div class="fl full">${lab(f, se(f))}${hint(f)}<div class="box">${righe(n)}</div></div>`; }
    if (t === "radio" || t === "check") {
      const o = (f.opts || []).slice(), molti = o.length > 6 || f.vertical, uno = t === "radio";
      return `<div class="fl full">${lab(f, uno ? "(una sola risposta)" : "(anche più di una)")}${hint(f)}<div class="op${molti ? " op2" : ""}">${o.map(x => `<div class="o"><span class="${uno ? "ci" : "bx"}"></span>${esc(x)}</div>`).join("")}${f.other ? `<div class="o altro"><span class="${uno ? "ci" : "bx"}"></span>Altro:<span class="ln"></span></div>` : ""}</div></div>`;
    }
    if (t === "items" || t === "grid") { const cols = (f.fields || f.cols || []).map(x => typeof x === "string" ? x : x.label || ""); const n = 6;
      return `<div class="fl full">${lab(f)}<table class="tb"><tr>${cols.map(c => `<th>${esc(c)}</th>`).join("")}</tr>${Array.from({ length: n }, () => `<tr>${cols.map(() => "<td></td>").join("")}</tr>`).join("")}</table></div>`; }
    const breve = t === "tel" || BREVI.includes(f.id);
    return `<div class="fl${breve ? "" : " full"}">${lab(f, se(f))}${hint(f)}<div class="box ln1${t === "email" ? " em" : ""}"></div>${t === "email" ? `<div class="hi">In stampatello, lettera per lettera</div>` : ""}</div>`;
  }
  const CSS = `@page{size:A4;margin:12mm 13mm 16mm;@bottom-left{content:"__NOME__ · __TIT__ – modulo da compilare a mano";font:7.5pt Arial;color:#555}@bottom-right{content:"Pagina " counter(page) " di " counter(pages);font:7.5pt Arial;color:#555}}*{box-sizing:border-box}
    body{margin:0;font:10.5pt/1.35 Arial,Helvetica,sans-serif;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .bar{display:none}@media screen{body{background:#e5e7eb}.pg{background:#fff;width:210mm;margin:12px auto;padding:12mm 13mm 16mm;box-shadow:0 2px 12px rgba(0,0,0,.15)}
      .bar{display:flex;gap:10px;justify-content:center;position:sticky;top:0;background:#14295a;padding:10px;z-index:2}.bar button{font:600 14px Arial;border:0;border-radius:8px;padding:10px 18px;cursor:pointer}.bar .p{background:#fff;color:#14295a}.bar span{color:#c7d2fe;font:13px Arial;align-self:center}}
    .hd{display:flex;gap:12px;align-items:center;border-bottom:2.5pt solid #14295a;padding-bottom:6px}.hd img{height:27mm}
    .hd .org{flex:1;font-size:9pt;color:#333;letter-spacing:.02em}.hd .org b{display:block;font-size:11pt;letter-spacing:.08em;color:#14295a}
    .nr{border:1.2pt solid #333;border-radius:4px;padding:4px 8px;font-size:8.5pt;color:#555;min-width:44mm}.nr b{display:block;height:7mm}
    h1{font-size:17pt;margin:8px 0 2px;letter-spacing:.02em}.sub{margin:0 0 8px;color:#333;font-size:10pt}
    .av{border:1pt solid #9ca3af;background:#f3f4f6;border-radius:4px;padding:6px 10px;margin:6px 0 8px;font-size:9pt}.av b{display:block;font-size:9.5pt;margin-bottom:2px}.av ul{margin:0;padding-left:16px}
    .come{display:flex;gap:16px;font-size:9.5pt;font-weight:bold;margin:4px 0 6px}.come span{border-left:3pt solid #14295a;padding-left:6px}
    h2{font-size:11.5pt;margin:12px 0 6px;padding:3px 8px;background:#14295a;color:#fff;border-radius:3px;break-after:avoid}
    .sez{break-inside:auto}.gr{display:grid;grid-template-columns:1fr 1fr;gap:7px 14px}
    .fl{break-inside:avoid}.fl.full{grid-column:1 / -1}
    .lb{font-weight:bold;font-size:10pt;margin-bottom:2px}.ob{color:#b91c1c}.nt{font-weight:normal;font-size:8.5pt;color:#555}.hi{font-size:8.5pt;color:#444;margin:-1px 0 3px}
    .box{border:1.3pt solid #222;border-radius:3px;background:#fff}.ln1{height:10mm}.box.em{height:11mm}
    .righe{padding:0 3mm}.righe .r{height:8.5mm;border-bottom:0.8pt solid #9ca3af}.righe .r:last-child{border-bottom:0}
    .dt{display:flex;align-items:center;gap:3px}.dt em{font-style:normal;font-weight:bold;font-size:13pt}.cm{display:inline-flex}.cm i{width:7mm;height:9mm;border:1.2pt solid #222;margin-left:-1.2pt;display:block;background:#fff}
    .op{display:flex;flex-wrap:wrap;gap:5px 16px;padding:2px 0}.op2{display:grid;grid-template-columns:1fr 1fr;gap:5px 14px}
    .o{display:flex;align-items:center;gap:7px;font-size:10pt;break-inside:avoid}.o.altro{grid-column:1 / -1}.ln{flex:1;border-bottom:1pt solid #222;height:6mm;min-width:60mm}
    .bx,.ci{width:5mm;height:5mm;border:1.3pt solid #222;display:inline-block;flex:none;background:#fff}.ci{border-radius:50%}
    .c1{display:flex;gap:8px;align-items:flex-start;font-size:10pt}.c1 .bx{margin-top:1px}
    .info{border:0.8pt solid #9ca3af;border-radius:3px;padding:5px 8px;font-size:8.3pt;color:#333;background:#f9fafb}.info p{margin:2px 0 0}
    .sg .sgl{height:16mm;border-bottom:1.3pt solid #222;width:85mm}
    .tb{width:100%;border-collapse:collapse}.tb th,.tb td{border:1pt solid #222;padding:3px;font-size:9pt;text-align:left}.tb td{height:9mm}
    .ris{margin-top:12px;border:1.5pt dashed #555;border-radius:4px;padding:6px 10px;background:#f3f4f6;break-inside:avoid}
    .ris h3{margin:0 0 6px;font-size:9.5pt;letter-spacing:.05em}.ris .gr{grid-template-columns:1fr 1fr 1fr;gap:5px 10px}.ris .lb{font-size:8.5pt}.ris .ln1{height:7mm}.ris .righe .r{height:7mm}.ris .cm i{width:5.5mm;height:7mm}.ris .o{font-size:8.5pt}
    .ft{display:none}@media screen{.ft{display:flex;justify-content:space-between;margin-top:10mm;font-size:7.5pt;color:#555;border-top:0.6pt solid #999;padding-top:2px}}`;
  function html(tipo, M, logo) {
    const m = M.moduli[tipo]; if (!m) throw new Error("Modulo non disponibile: " + tipo);
    const sez = m.sections.map(s => `<section class="sez"><h2>${esc(s.title)}</h2>${s.text ? `<p class="hi">${esc(s.text)}</p>` : ""}<div class="gr">${s.fields.map(campo).join("")}</div></section>`).join("");
    const ris = m.riservato.length ? `<div class="ris"><h3>SPAZIO RISERVATO AL COMITATO – non compilare</h3><div class="gr">${m.riservato.map(f => campo(Object.assign({}, f, { req: false, hint: "", rows: f.t === "area" ? 1 : f.rows }))).join("").replace(/ full/g, "")}</div></div>` : "";
    return `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>${esc(m.title)} – modulo da compilare a mano</title><style>${CSS.replace("__NOME__", String(M.nome || "Comitato").replace(/"/g, "")).replace("__TIT__", m.title.charAt(0) + m.title.slice(1).toLowerCase().replace(/"/g, ""))}</style></head><body>
      <div class="bar"><button type="button" class="p" onclick="print()">Stampa o salva in PDF</button><button type="button" onclick="close()">Chiudi</button><span>Formato A4 · in stampa scegli «Dimensioni effettive» (100%)</span></div>
      <div class="pg"><div class="hd">${logo || M.logo ? `<img src="${esc(M.logo || logo)}" alt="${esc(M.nomeEsteso || M.nome || "")}">` : ""}<div class="org">${logo || M.logo ? "" : "<b>" + esc(String(M.etichetta || "Comitato").toUpperCase()) + "</b>" + esc(M.territorioEsteso || M.territorio || "")}</div><div class="nr">N. pratica (a cura del Comitato)<b></b></div></div>
      <h1>${esc(m.title)}</h1>${m.subtitle ? `<p class="sub">${esc(m.subtitle)}</p>` : ""}
      ${m.box ? `<div class="av"><b>${esc(m.box.title)}</b><ul>${m.box.lines.map(l => `<li>${esc(l)}</li>`).join("")}</ul></div>` : ""}
      <div class="come"><span>Scrivere in STAMPATELLO con penna nera o blu</span><span>Le voci con <b class="ob">*</b> sono obbligatorie</span><span>Barrare le caselle con una X</span></div>
      ${sez}${ris}
      <div class="ft"><span>${esc(M.nome || "")}${M.email ? " · " + esc(M.email) : ""}</span><span>${esc(m.title.charAt(0) + m.title.slice(1).toLowerCase())} – modulo da compilare a mano</span></div></div>
      <script>window.onload=function(){if(location.hash==="#stampa")setTimeout(function(){print()},300)}</script></body></html>`;
  }
  function stampa(tipo, M, logo) {
    const w = window.open("", "_blank");
    if (!w) return false;
    w.document.open(); w.document.write(html(tipo, M, logo)); w.document.close(); return true;
  }
  /* 2.14 partecipante esterno ai Tavoli tematici: non è una pratica, quindi il modulo sta qui e non in schema.js. Stessi campi della richiesta nell'App Cittadino. */
const ESTERNO = { tipo: "esterno", title: "PARTECIPANTE ESTERNO AI TAVOLI TEMATICI", subtitle: "Per esperti e rappresentanti di associazioni che chiedono di partecipare ai Tavoli del Comitato", prefix: "EST",
  box: { title: "Prima di compilare", lines: ["I Tavoli tematici studiano un tema del quartiere e preparano proposte per il Consiglio Direttivo.", "I partecipanti esterni intervengono su invito del Referente del Tavolo, con funzione consultiva e senza diritto di voto.",
    "Se la richiesta è accolta si riceve una tessera che vale solo per i Tavoli tematici.", "Il modulo si consegna presso «PUNTO» o si invia a «EMAIL». La richiesta si può fare anche dall'App Cittadino."] }, intro: "",
  sections: [
    { title: "1. Chi sei", text: "", fields: [{ id: "nome", t: "text", label: "Nome", req: true }, { id: "cognome", t: "text", label: "Cognome", req: true }, { id: "email", t: "email", label: "E-mail", req: true }, { id: "telefono", t: "tel", label: "Telefono" }] },
    { title: "2. Chi rappresenti o cosa sai fare", text: "Compilare almeno una delle due voci.", fields: [{ id: "ente", t: "text", label: "Ente o associazione" }, { id: "qualifica", t: "text", label: "Competenza o professione" }] },
    { title: "3. Tavoli tematici", text: "", fields: [{ id: "tavoli", t: "area", rows: 1.5, label: "A quali Tavoli vuoi partecipare", req: true }, { id: "motivo", t: "area", rows: 2, label: "Perché vuoi partecipare" }] },
    { title: "Informativa sui dati personali", text: "", fields: [{ t: "info", label: "Informativa", text: "I dati sono raccolti dal Comitato per gestire la partecipazione ai Tavoli tematici e rilasciare la tessera. Sono trattati solo dagli incaricati del Comitato, non sono diffusi né usati per altri scopi (art. 18 del Regolamento comunale dei Comitati Territoriali; Regolamento UE 2016/679). Si possono chiedere in ogni momento accesso, rettifica o cancellazione scrivendo a «EMAIL»." },
      { id: "consenso_dati", t: "check1", label: "Informativa", text: "Ho letto l'informativa sui dati personali e chiedo di partecipare ai Tavoli indicati", req: true }, { id: "data_firma", t: "date", label: "Data", req: true }, { id: "firma", t: "sign", label: "Firma" }] }],
  riservato: [{ id: "r_numero", t: "text", label: "Richiesta n." }, { id: "r_esito", t: "radio", label: "Esito", opts: ["Accolta", "Non accolta"] }, { id: "r_data", t: "date", label: "Decisa il" }, { id: "r_ref", t: "text", label: "Sentito il Referente" }, { id: "r_tes", t: "text", label: "Tessera n." }] };
  /* 2.9.9 nomi brevi e uguali in Gestionale e App Direttivo */
  const NOMI = { segnalazione: ["Segnalazione problema", "Problemi del quartiere: strade, luci, verde, sicurezza"], proposte: ["Proposta", "Idee per migliorare il quartiere"],
    rifiuti: ["Rifiuti e igiene urbana", "Cassonetti, abbandoni, pulizia"], adesione: ["Adesione al Comitato", "Dichiarazione di adesione (art. 6 Regolamento)"], albo: ["Albo dei Volontari", "Iscrizione per dare una mano nel quartiere"], esterno: ["Partecipante esterno ai Tavoli", "Esperti e associazioni: richiesta della tessera"] };
  const elenco = (M) => Object.values(M.moduli).map(m => ({ tipo: m.tipo, titolo: (NOMI[m.tipo] || [])[0] || m.title.charAt(0) + m.title.slice(1).toLowerCase(), sotto: (NOMI[m.tipo] || [])[1] || m.subtitle, pagine: m.pagine }));
  return { html, stampa, elenco, ESTERNO };
})();
