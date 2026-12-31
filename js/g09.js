/*! ver-app:202612311400 */
/* 2.13 – Appunti: database personale in stile Notion, uguale nel Gestionale e nell'App Direttivo (stesso file, stile in appunti.css).
   Elenco a colonne (Status, Data inizio, Data fine, Priorità, Categoria) e pagina aperta con le proprietà in alto e il testo libero sotto.
   Una pagina resta personale finché non si pubblica al Direttivo o si inoltra a un Tavolo tematico come «Proposta Direttivo».
   Il programma ospite passa: call(azione, dati), toast(testo), vai(id|null), fissa(id), riduci(file) facoltativo. */
"use strict";
const APPUNTI = (function () {
  let H = {}, D = null, vista = "miei", cat = "", stato = "", q = "", ord = { k: "", v: 1 }, P = null, box = null;
  const STATI = [["Nuovo", "gr"], ["In progress", "bl"], ["Fatto", "vd"]], PRIO = [["Alto", "ro"], ["Medio", "gi"], ["Basso", "vd"]], CAT = [["Idee/Proposte", "vi"], ["Problemi", "ar"], ["Altro", "gr"]];
  const TONO = { stato: Object.fromEntries(STATI), priorita: Object.fromEntries(PRIO), categoria: Object.fromEntries(CAT), esito: { "Da valutare": "gi", "Presa in carico": "bl", "Conclusa": "vd", "Non accolta": "ro" } };
  const h = (tag, a, ...k) => { const e = document.createElement(tag); for (const [n, v] of Object.entries(a || {})) { if (v == null || v === false) continue; if (n.startsWith("on")) e[n] = v; else if (n === "class") e.className = v; else if (n === "html") e.innerHTML = v; else e.setAttribute(n, v === true ? "" : v); }
    k.flat(Infinity).forEach(x => { if (x != null && x !== false) e.append(x.nodeType ? x : document.createTextNode(String(x))); }); return e; };
  const IC = { pag: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>', piu: '<path d="M12 5v14M5 12h14"/>', cerca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', back: '<path d="m15 6-6 6 6 6"/>',
    stato: '<circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/><circle cx="12" cy="12" r="3"/>', data: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', prio: '<path d="M5 21V4h13l-3 4.5L18 13H5"/>', cat: '<path d="M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v4H4zM14 15h6v4h-6z"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    pub: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M5 14v5h14v-5"/>', inoltra: '<path d="m21 3-9.5 9.5M21 3l-6 18-3.5-8.5L3 9z"/>', cest: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>', foto: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="m4 17 5-4 4 3 3-2 4 3"/>', file: '<path d="M20 11.5 12 19.5a5 5 0 0 1-7-7l8-8a3.5 3.5 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7-7"/>',
    punti: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>', ck: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', agg: '<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>', next: '<path d="m9 6 6 6-6 6"/>', num: '<path d="M10 6h10M10 12h10M10 18h10M4 5l1.5-1v5M4 14h2.5L4 18h2.5"/>' };
  const ic = (n, s) => { const e = document.createElement("span"); e.className = "apn-i"; e.setAttribute("aria-hidden", "true"); e.innerHTML = `<svg viewBox="0 0 24 24" width="${s || 18}" height="${s || 18}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[n] || ""}</svg>`; return e; };
  const tag = (v, tono) => v ? h("span", { class: "apn-t " + (tono || "gr") }, v) : h("span", { class: "apn-vuoto" }, "Vuoto");
  const dIt = (d) => { const m = String(d || "").match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? `${+m[3]} ${["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"][+m[2] - 1]} ${m[1]}` : ""; };
  const oggi = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const err = (e) => H.toast(e && e.message || String(e), "warn");
  const bz = { get(id) { try { return JSON.parse(localStorage.getItem("apn_" + id) || "null"); } catch (e) { return null; } }, set(id, v) { try { v ? localStorage.setItem("apn_" + id, JSON.stringify(v)) : localStorage.removeItem("apn_" + id); } catch (e) { } } };

  /* ---------------- testo della pagina: HTML semplice, sempre ricostruito da un elenco chiuso di elementi (niente codice da altri) */
  const OKT = { P: "p", DIV: "p", BR: "br", H1: "h2", H2: "h2", H3: "h3", B: "b", STRONG: "b", I: "i", EM: "i", U: "u", S: "s", UL: "ul", OL: "ol", LI: "li", BLOCKQUOTE: "blockquote", A: "a", FIGURE: "figure" };
  function pulisci(html) {
    const src = new DOMParser().parseFromString("<body>" + String(html || "") + "</body>", "text/html").body, out = document.createElement("div");
    const giro = (da, a) => da.childNodes.forEach(n => {
      if (n.nodeType === 3) { a.append(document.createTextNode(n.nodeValue)); return; }
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT|SVG|MATH)$/i.test(n.nodeName)) return;
      const t = OKT[n.nodeName]; if (!t) { giro(n, a); return; }
      const e = document.createElement(t);
      if (t === "figure") { const id = n.getAttribute("data-f") || ""; if (!/^[\w-]{4,80}$/.test(id)) return; e.setAttribute("data-f", id); a.append(e); return; }
      if (t === "ul" && n.classList.contains("apn-ck")) e.className = "apn-ck";
      if (t === "li" && n.getAttribute("data-c") === "1") e.setAttribute("data-c", "1");
      if (t === "a") { const u = n.getAttribute("href") || ""; if (/^(https?:|mailto:|tel:)/i.test(u)) { e.href = u; e.target = "_blank"; e.rel = "noopener noreferrer"; } }
      a.append(e); giro(n, e);
    });
    giro(src, out);
    for (let x; (x = out.querySelector("p ul,p ol,p p,p h2,p h3,p figure,p blockquote"));) { const g = x.closest("p") === x ? x.parentNode.closest("p") : x.closest("p"); g.replaceWith(...g.childNodes); }   // il browser a volte annida elenchi e paragrafi
    while (out.lastChild && out.lastChild.nodeName === "P" && !out.lastChild.textContent && out.childNodes.length > 1 && !out.lastChild.querySelector("br")) out.lastChild.remove();
    return out;
  }
  const serie = (ed) => { const c = pulisci(ed.innerHTML), t = c.textContent.trim(); return t || c.querySelector("figure") ? c.innerHTML : ""; };
  const FC = new Map();
  async function fileDi(id) { if (!FC.has(id)) FC.set(id, H.call("file", { fileId: id }).then(r => { const b = atob(r.file.b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return { nome: r.file.name, mime: r.file.mime, url: URL.createObjectURL(new Blob([u], { type: r.file.mime })) }; }).catch(e => { FC.delete(id); throw e; })); return FC.get(id); }
  const peso = (n) => n > 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(n / 1024)) + " kB";
  async function scarica(a) { try { H.toast("Apro «" + a.nome + "»…"); const f = await fileDi(a.id), l = h("a", { href: f.url, target: "_blank", rel: "noopener" }); if (!/^(image|application\/pdf|text\/plain)/.test(f.mime)) l.download = a.nome; document.body.append(l); l.click(); l.remove(); } catch (e) { err(e); } }
  function figure(ed) {                                     // foto e file dentro il testo
    ed.querySelectorAll("figure[data-f]").forEach(f => {
      if (f.dataset.ok) return; const a = (P.a.allegati || []).find(x => x.id === f.dataset.f);
      f.contentEditable = "false"; f.dataset.ok = "1"; f.innerHTML = "";
      if (!a) { f.remove(); return; }
      if (/^image\//.test(a.mime)) { const im = h("img", { alt: a.nome }); f.className = "apn-fo"; f.append(h("span", { class: "apn-sp" }), im); fileDi(a.id).then(x => { im.src = x.url; f.querySelector(".apn-sp")?.remove(); }).catch(() => { f.textContent = "Foto non disponibile senza connessione"; }); im.onclick = () => scarica(a); }
      else { f.className = "apn-fi"; f.append(ic("file"), h("b", {}, a.nome), h("small", {}, peso(a.dim))); f.onclick = () => scarica(a); }
    });
  }

  /* ---------------- finestra */
  function finestra(titolo, ...k) { const o = h("div", { class: "apn-ov", role: "dialog", "aria-modal": "true", "aria-label": titolo, onclick: e => { if (e.target === o) o.remove(); } }, h("div", { class: "apn-dl" }, h("div", { class: "apn-dh" }, h("h2", {}, titolo), h("button", { type: "button", class: "apn-x", "aria-label": "Chiudi", onclick: () => o.remove() }, ic("x"))), ...k)); o.classList.add("apn"); document.body.append(o); const f = o.querySelector(".apn-dl input,.apn-dl .apn-b"); if (f) f.focus(); return o; }
  function chiedi(titolo, testo, si, rosso) { return new Promise(ok => { let r = false; const o = finestra(titolo, h("p", {}, testo), h("div", { class: "apn-az" }, h("button", { type: "button", class: "apn-b " + (rosso ? "ros" : "pri"), onclick: () => { r = true; o.remove(); } }, si), h("button", { type: "button", class: "apn-b", onclick: () => o.remove() }, "Annulla")));
    const ob = new MutationObserver(() => { if (!o.isConnected) { ob.disconnect(); ok(r); } }); ob.observe(document.body, { childList: true }); }); }
  /* menu a scelta come le proprietà di Notion */
  function scegli(anc, voci, val, fn, vuoto) {
    document.querySelectorAll(".apn-mn").forEach(x => x.remove());
    const m = h("div", { class: "apn apn-mn", role: "menu" }, voci.map(([v, t]) => h("button", { type: "button", role: "menuitemradio", "aria-checked": v === val ? "true" : "false", onclick: () => { via(); fn(v); } }, tag(v, t))), vuoto && val ? h("button", { type: "button", class: "apn-mv", onclick: () => { via(); fn(""); } }, "Togli il valore") : null);
    document.body.append(m); const r = anc.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + "px"; m.style.top = (r.bottom + m.offsetHeight + 8 > innerHeight ? Math.max(8, r.top - m.offsetHeight - 4) : r.bottom + 4) + "px";
    const fuori = (e) => { if (!m.contains(e.target)) via(); }, tasto = (e) => { if (e.key === "Escape") { via(); anc.focus(); } }, via = () => { m.remove(); document.removeEventListener("pointerdown", fuori, true); document.removeEventListener("keydown", tasto); };
    setTimeout(() => document.addEventListener("pointerdown", fuori, true), 0); document.addEventListener("keydown", tasto); m.querySelector("button")?.focus();
  }

  /* ================= elenco ================= */
  async function carica(forza) { if (!D || forza) D = await H.call("appunti_list"); return D; }
  async function render(b, id) {
    box = b; await chiudiPagina();
    b.innerHTML = ""; b.classList.add("apn");
    if (id) { apri(id); return; }
    if (D) elenco(); else b.append(h("p", { class: "apn-att" }, h("span", { class: "apn-sp" }), "Apro gli appunti…"));
    try { const prima = JSON.stringify(D); await carica(true); if (box === b && !P && b.isConnected && JSON.stringify(D) !== prima) elenco(); } catch (e) { if (!D) { b.innerHTML = ""; b.append(h("p", { class: "apn-att" }, e.message)); } }
  }
  const lista = () => { const v = q.toLowerCase(); let L = (vista === "miei" ? D.miei : D.direttivo).filter(x => (!cat || x.categoria === cat) && (!stato || x.stato === stato) && (!v || (x.titolo + " " + x.estratto + " " + x.autore).toLowerCase().includes(v)));
    if (ord.k) { const pr = { Alto: 1, Medio: 2, Basso: 3, "": 4 }, st = { Nuovo: 1, "In progress": 2, Fatto: 3 }, val = (x) => ord.k === "priorita" ? pr[x.priorita] : ord.k === "stato" ? st[x.stato] : String(x[ord.k] || (ord.v > 0 ? "￿" : "")).toLowerCase(); L = L.slice().sort((a, c) => (val(a) > val(c) ? 1 : val(a) < val(c) ? -1 : 0) * ord.v); } return L; };
  function elenco() {
    const b = box; b.innerHTML = "";
    const cerca = h("input", { type: "search", class: "apn-q", placeholder: "Cerca", value: q, "aria-label": "Cerca negli appunti" }); cerca.oninput = () => { q = cerca.value.trim(); corpo(); };
    const tb = h("div", { class: "apn-lista" }), conta = (k) => (vista === "miei" ? D.miei : D.direttivo).filter(x => !k || x.categoria === k).length;
    const st = h("button", { type: "button", class: "apn-f" + (stato ? " on" : ""), onclick: () => scegli(st, STATI, stato, v => { stato = v; elenco(); }, true) }, ic("stato", 15), stato || "Status");
    b.append(h("div", { class: "apn-testa" },
        h("div", { class: "apn-seg", role: "tablist" }, [["miei", "I miei appunti", D.miei.length], ["direttivo", "Direttivo", D.direttivo.length]].map(([k, l, n]) => h("button", { type: "button", role: "tab", "aria-selected": vista === k ? "true" : "false", "data-v": k, onclick: () => { vista = k; elenco(); } }, l, h("em", {}, n)))),
        h("button", { type: "button", class: "apn-b pri", id: "apn-nuovo", onclick: () => vaiA("nuovo") }, ic("piu"), "Nuovo appunto")),
      h("div", { class: "apn-filtri" }, h("div", { class: "apn-ch", role: "group", "aria-label": "Categoria" }, [["", "Tutti"], ...CAT.map(c => [c[0], c[0]])].map(([k, l]) => h("button", { type: "button", class: "apn-c", "aria-pressed": cat === k ? "true" : "false", "data-c": k, onclick: () => { cat = k; elenco(); } }, l, h("em", {}, conta(k))))),
        st, h("label", { class: "apn-ql" }, ic("cerca", 16), cerca)), tb);
    const corpo = () => {
      tb.innerHTML = ""; const L = lista(), dir = vista === "direttivo";
      if (!L.length) { tb.append(h("div", { class: "apn-nulla" }, ic("pag", 30), h("b", {}, q || cat || stato ? "Nessun appunto con questi filtri" : dir ? "Nessun appunto pubblicato" : "Il tuo spazio è vuoto"), h("p", {}, q || cat || stato ? "Cambia i filtri o la ricerca." : dir ? "Qui compaiono le pagine che i componenti pubblicano al Direttivo." : "Segna idee, problemi e cose da fare. Le pagine le vedi solo tu finché non le pubblichi."))); return; }
      const cl = [["titolo", "Nome", "pag"], ["stato", "Status", "stato"], ["inizio", "Data inizio", "data"], ["fine", "Data fine", "data"], ["priorita", "Priorità", "prio"], ["categoria", "Categoria", "cat"]].concat(dir ? [["autore", "Autore", "user"]] : []);
      tb.append(h("div", { class: "apn-tw" }, h("table", { class: "apn-tb" + (dir ? " dir" : "") }, h("thead", {}, h("tr", {}, cl.map(([k, l, i]) => h("th", { "aria-sort": ord.k === k ? (ord.v > 0 ? "ascending" : "descending") : null }, h("button", { type: "button", onclick: () => { ord = ord.k === k ? (ord.v > 0 ? { k, v: -1 } : { k: "", v: 1 }) : { k, v: 1 }; corpo(); } }, ic(i, 15), l, ord.k === k ? h("i", {}, ord.v > 0 ? "↑" : "↓") : null))))),
        h("tbody", {}, L.map(x => {
          const cel = (k, voci, vuoto) => { const td = h("td", { class: "c-" + k, "data-l": { stato: "Status", priorita: "Priorità", categoria: "Categoria" }[k] }), p = () => { td.innerHTML = ""; const t = x[k] ? tag(x[k], TONO[k][x[k]]) : h("span", { class: "apn-vuoto" }, "—");
              td.append(x.mio ? h("button", { type: "button", class: "apn-ce", "aria-label": td.dataset.l + ": " + (x[k] || "vuoto") + ". Cambia", onclick: e => { e.stopPropagation(); scegli(e.currentTarget, voci, x[k], async v => { const old = x[k]; x[k] = v; p(); try { const r = await H.call("appunto_salva", { id: x.id, campi: { [k]: v } }); x.ver = r.appunto.ver; } catch (e2) { x[k] = old; p(); err(e2); } }, vuoto); } }, t) : t); }; p(); return td; };
          const scad = x.fine && x.stato !== "Fatto" && x.fine < oggi();
          return h("tr", { "data-id": x.id, onclick: () => vaiA(x.id) }, h("td", { class: "c-nome" }, h("button", { type: "button", class: "apn-nm" }, ic("pag", 17), h("span", {}, h("b", {}, x.titolo || "Senza titolo"), x.pubblicato && !dir ? h("em", { class: "apn-se" }, "Direttivo") : null, (x.inoltri || []).length ? h("em", { class: "apn-se" }, x.inoltri.length === 1 ? (x.inoltri[0].tavolo === "Direttivo" ? "Inoltrato al Direttivo" : "Tavolo " + x.inoltri[0].nome) : "Inoltrato a " + x.inoltri.length) : null))),
            cel("stato", STATI), h("td", { class: "c-inizio", "data-l": "Inizio" }, dIt(x.inizio) || "—"), h("td", { class: "c-fine" + (scad ? " scad" : ""), "data-l": "Fine" }, dIt(x.fine) || "—"), cel("priorita", PRIO, true), cel("categoria", CAT), dir ? h("td", { class: "c-autore", "data-l": "Autore" }, x.mio ? "Tu" : x.autore) : null); })))));
      if (!dir) tb.append(h("button", { type: "button", class: "apn-agg", onclick: () => vaiA("nuovo") }, ic("piu", 16), "Nuova pagina"));
    };
    corpo();
    b.append(h("p", { class: "apn-nota" }, vista === "miei" ? "Le pagine sono personali. Nelle app le vedi solo tu finché non le pubblichi al Direttivo o le inoltri al Direttivo o a un Tavolo; restano nell'archivio Google del Comitato, quindi non scriverci dati riservati." : "Pagine pubblicate dai componenti. Le modifica solo chi le ha scritte."));
  }
  function vaiA(id) { if (H.vai) H.vai(id); else render(box, id); }

  /* ================= pagina ================= */
  async function apri(id) {
    const b = box, nuovo = id === "nuovo"; b.innerHTML = "";
    let a;
    if (nuovo) a = { id: "", mio: true, titolo: "", stato: "Nuovo", inizio: oggi(), fine: "", priorita: "", categoria: cat || "Idee/Proposte", testo: "", allegati: [], inoltri: [], pubblicato: "", ver: 0 };
    else { b.append(h("p", { class: "apn-att" }, h("span", { class: "apn-sp" }), "Apro la pagina…")); try { a = (await H.call("appunto_leggi", { id })).appunto; } catch (e) { b.innerHTML = ""; b.append(torna(), h("p", { class: "apn-att" }, e.message)); return; } if (box !== b || !b.isConnected) return; }
    P = { a, camp: {}, t: 0, corso: null, token: Math.random().toString(36).slice(2) + Date.now().toString(36), stato: "" };
    const z = !nuovo && bz.get(id); if (z && a.mio) { if (z.ver === a.ver) { Object.assign(a, z.campi); P.camp = z.campi; } else H.toast("C'era una modifica non inviata, ma la pagina è cambiata nel frattempo: vedi l'ultima versione salvata.", "warn"); bz.set(id, null); }
    pagina(); if (Object.keys(P.camp).length) salvaTra(300);
  }
  const torna = () => h("button", { type: "button", class: "apn-b tr", id: "apn-torna", onclick: () => vaiA(null) }, ic("back"), "Appunti");
  function segna(k, v) { P.a[k] = v; P.camp[k] = v; salvaTra(900); }
  function salvaTra(ms) { clearTimeout(P.t); indica("Modifiche da salvare…"); const p = P; P.t = setTimeout(() => salva(p), ms); }
  function indica(t, ko) { const s = box && box.querySelector(".apn-sv"); if (s) { s.textContent = t; s.classList.toggle("ko", !!ko); } }
  async function salva(p) {
    clearTimeout(p.t); if (p.corso) { await p.corso; }
    if (!Object.keys(p.camp).length) return true;
    const campi = p.camp; p.camp = {};
    if (!p.a.id) Object.assign(campi, { stato: p.a.stato, inizio: p.a.inizio, categoria: p.a.categoria }, campi);
    if (P === p) indica("Salvataggio…");
    let ok = false;
    p.corso = (async () => { try {
      const r = await H.call("appunto_salva", p.a.id ? { id: p.a.id, ver: p.a.ver, campi } : { campi, token: p.token }); const nuovo = !p.a.id;
      p.a.ver = r.appunto.ver; p.a.id = r.appunto.id; p.a.aggiornato = r.appunto.aggiornato; p.err = null; bz.set(p.a.id, null); ok = true; if (nuovo && P === p && H.fissa) H.fissa(p.a.id);
      if (P === p) indica(Object.keys(p.camp).length ? "Modifiche da salvare…" : "Salvato");
    } catch (e) { p.camp = Object.assign(campi, p.camp); p.err = e; if (p.a.id) bz.set(p.a.id, { ver: p.a.ver, campi: p.camp }); if (P === p) { indica("Non salvato: " + e.message, true); if (!/modificato da un altro|dopo|troppo lungo|prima della data|non valid/.test(e.message)) { p.t = setTimeout(() => salva(p), 15000); } } } })();
    await p.corso; p.corso = null; return ok;
  }
  async function chiudiPagina() { const p = P; if (!p) return; P = null; clearTimeout(p.t); document.querySelectorAll(".apn-mn,.apn-ov").forEach(x => x.remove()); if (Object.keys(p.camp).length || p.corso) { const ok = await salva(p); if (!ok && p.err) err(p.err); D = null; } else D = null; }
  async function conId() { if (!P.a.id && !Object.keys(P.camp).length) P.camp.titolo = P.a.titolo; const ok = await salva(P); if (!ok || !P.a.id) throw P.err || new Error("Pagina non ancora salvata: controlla la connessione."); return P.a.id; }
  function pagina() {
    const a = P.a, b = box, mio = a.mio; b.innerHTML = "";
    const tit = h("textarea", { class: "apn-tit", rows: "1", placeholder: "Senza titolo", maxlength: "200", "aria-label": "Titolo", readonly: !mio }); tit.value = a.titolo;
    const alt = () => { tit.style.height = "auto"; tit.style.height = tit.scrollHeight + "px"; };
    tit.oninput = () => { tit.value = tit.value.replace(/\n/g, " "); alt(); segna("titolo", tit.value); }; tit.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); ed.focus(); } };
    const prop = (i, l, v) => h("div", { class: "apn-pr" }, h("span", { class: "apn-pl" }, ic(i, 16), l), h("div", { class: "apn-pv" }, v));
    const sel = (k, voci, vuoto) => { const s = h("div", {}), p = () => { s.innerHTML = ""; s.append(mio ? h("button", { type: "button", class: "apn-ce", "data-p": k, onclick: e => scegli(e.currentTarget, voci, a[k], v => { segna(k, v); p(); }, vuoto) }, tag(a[k], TONO[k][a[k]])) : tag(a[k], TONO[k][a[k]])); }; p(); return s; };
    const dt = (k) => mio ? h("input", { type: "date", class: "apn-da", value: a[k] || "", "data-p": k, "aria-label": k === "inizio" ? "Data inizio" : "Data fine", onchange: e => { const v = e.target.value; if (k === "fine" && v && a.inizio && v < a.inizio || k === "inizio" && v && a.fine && v > a.fine) { H.toast("La data di fine non può essere prima dell'inizio.", "warn"); e.target.value = a[k] || ""; return; } segna(k, v); } }) : h("span", {}, dIt(a[k]) || h("span", { class: "apn-vuoto" }, "Vuoto"));
    const ed = h("div", { class: "apn-ed", id: "apn-testo", contenteditable: mio ? "true" : "false", role: "textbox", "aria-multiline": "true", "aria-label": "Testo della pagina", "data-ph": mio ? "Scrivi qui. Con «#» fai un titolo, con «-» un elenco, con «[]» una lista di cose da fare." : "Pagina senza testo" });
    ed.append(...pulisci(a.testo).childNodes);
    const input = h("input", { type: "file", multiple: true, hidden: true }), carica = (acc) => { input.accept = acc; input.value = ""; ricordaPunto(); input.click(); };
    input.onchange = () => aggiungi([...input.files], ed);
    let punto = null; const ricordaPunto = () => { const s = getSelection(); punto = s.rangeCount && ed.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null; };
    ed.addEventListener("blur", ricordaPunto); P.punto = () => punto;
    const cmd = (c, v) => { ed.focus(); document.execCommand(c, false, v); cambia(); };
    const barra = mio ? h("div", { class: "apn-ba", role: "toolbar", "aria-label": "Formato del testo" }, [["T", "Titolo", () => blocco("h2")], ["t", "Sottotitolo", () => blocco("h3")], ["B", "Grassetto", () => cmd("bold")], ["I", "Corsivo", () => cmd("italic")]].map(([l, t, f]) => h("button", { type: "button", title: t, "aria-label": t, class: "f-" + l, onmousedown: e => e.preventDefault(), onclick: f }, l)),
      [["punti", "Elenco", () => cmd("insertUnorderedList")], ["num", "Elenco numerato", () => cmd("insertOrderedList")], ["ck", "Cose da fare", () => { cmd("insertUnorderedList"); const u = suSel("ul"); if (u) { u.classList.toggle("apn-ck"); cambia(); } }]].map(([i, t, f]) => h("button", { type: "button", title: t, "aria-label": t, onmousedown: e => e.preventDefault(), onclick: f }, ic(i, 17))),
      h("i"), h("button", { type: "button", class: "l", id: "apn-foto", onmousedown: e => e.preventDefault(), onclick: () => carica("image/*") }, ic("foto", 17), "Foto"), h("button", { type: "button", class: "l", id: "apn-file", onmousedown: e => e.preventDefault(), onclick: () => carica("") }, ic("file", 17), "File o documento")) : null;
    const suSel = (s) => { let n = getSelection().anchorNode; if (n && n.nodeType === 3) n = n.parentNode; const x = n && n.closest && n.closest(s); return x && ed.contains(x) ? x : null; };
    const blocco = (t) => { ed.focus(); const x = suSel(t); document.execCommand("formatBlock", false, x ? "p" : t); cambia(); };
    const cambia = () => { P.a.testo = P.camp.testo = serie(ed); ed.classList.toggle("vuoto", !P.a.testo); salvaTra(1000); };
    if (mio) {
      try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) { }
      ed.onfocus = () => { if (!ed.firstChild) { const v = h("p", {}, h("br")); ed.append(v); const g = document.createRange(); g.setStart(v, 0); const z = getSelection(); z.removeAllRanges(); z.addRange(g); } };
      ed.oninput = (e) => {
        if (e.inputType === "insertText" && e.data === " ") {           // scorciatoie come Notion, all'inizio della riga
          const s = getSelection(), n = s.anchorNode; if (n && n.nodeType === 3 && !suSel("li")) { const pre = n.nodeValue.slice(0, s.anchorOffset).replace(/\u00a0/g, " "), m = { "# ": "h2", "## ": "h3", "### ": "h3", "- ": "ul", "* ": "ul", "1. ": "ol", "[] ": "ck", "[ ] ": "ck", "> ": "blockquote" }[pre];
            if (m && !n.previousSibling) { n.nodeValue = n.nodeValue.slice(pre.length); if (!n.nodeValue && n.parentNode !== ed && !n.parentNode.querySelector("br")) n.parentNode.append(document.createElement("br")); if (m === "ul" || m === "ck") { document.execCommand("insertUnorderedList"); if (m === "ck") { const u = suSel("ul"); if (u) u.className = "apn-ck"; } } else if (m === "ol") document.execCommand("insertOrderedList"); else document.execCommand("formatBlock", false, m); } } }
        if (e.inputType === "insertParagraph") { const li = suSel("ul.apn-ck > li"); if (li && li.dataset.c && !li.textContent.trim()) li.removeAttribute("data-c"); if (!suSel("li") && suSel("h2,h3,blockquote") && !suSel("h2,h3,blockquote").textContent.trim()) document.execCommand("formatBlock", false, "p"); }
        cambia(); };
      ed.onpaste = (e) => { const f = [...(e.clipboardData.files || [])]; e.preventDefault(); if (f.length) { ricordaPunto(); aggiungi(f, ed); return; } const ht = e.clipboardData.getData("text/html"), tx = e.clipboardData.getData("text/plain"); if (ht) { const c = pulisci(ht); c.querySelectorAll("figure").forEach(x => x.remove()); document.execCommand("insertHTML", false, c.innerHTML); } else document.execCommand("insertText", false, tx); };
      ed.ondragover = (e) => { if ([...e.dataTransfer.types].includes("Files")) e.preventDefault(); }; ed.ondrop = (e) => { if (e.dataTransfer.files.length) { e.preventDefault(); punto = null; aggiungi([...e.dataTransfer.files], ed); } };
    }
    ed.addEventListener("click", (e) => { const li = e.target.closest("ul.apn-ck > li"); if (mio && li && e.clientX < li.getBoundingClientRect().left + 24) { if (li.dataset.c) li.removeAttribute("data-c"); else li.dataset.c = "1"; cambia(); return; } const l = e.target.closest("a[href]"); if (l) { e.preventDefault(); window.open(l.href, "_blank", "noopener"); } });
    ed.classList.toggle("vuoto", !a.testo); P.ed = ed; P.cambia = cambia;
    const coord = H.puoInoltrare && H.puoInoltrare(), inol = h("div", { class: "apn-in" }); (a.inoltri || []).forEach(i => inol.append(h("div", {}, ic("inoltra", 15), h("span", {}, i.tavolo === "Direttivo" ? "" : "Tavolo ", h("b", {}, i.nome), " · ", String(i.t || "").slice(0, 10)), i.tavolo === "Direttivo" && i.stato === "Da valutare" ? null : tag(i.stato, TONO.esito[i.stato]), h("em", { class: "apn-od" }, riunione(i)), i.risposta ? h("p", {}, i.risposta) : null)));
    const sch = h("div", { class: "apn-al" });
    P.allegati = () => { sch.innerHTML = ""; const L = P.a.allegati || []; if (!L.length) return; sch.append(h("h3", {}, "Allegati · " + L.length), h("div", { class: "apn-all" }, L.map(x => h("div", {}, h("button", { type: "button", class: "apn-an", onclick: () => scarica(x) }, ic(/^image/.test(x.mime) ? "foto" : "file"), h("span", {}, h("b", {}, x.nome), h("small", {}, peso(x.dim)))), mio ? h("button", { type: "button", class: "apn-x", "aria-label": "Togli " + x.nome, onclick: async () => { if (!await chiedi("Togliere l'allegato?", "«" + x.nome + "» si elimina dalla pagina e dall'archivio.", "Togli", true)) return; try { const r = await H.call("appunto_togli", { id: a.id, file: x.id }); P.a.allegati = r.appunto.allegati; ed.querySelectorAll('figure[data-f="' + x.id + '"]').forEach(f => f.remove()); P.allegati(); cambia(); } catch (e) { err(e); } } }, ic("x", 16)) : null)))); };
    b.append(h("div", { class: "apn-pt" }, torna(), h("span", { class: "apn-sv", role: "status" }, a.id ? (mio ? "Salvato" : "Sola lettura") : ""), h("span", { class: "apn-sx" }),
        mio ? h("button", { type: "button", class: "apn-b" + (a.pubblicato ? " att" : ""), id: "apn-pub", onclick: pubblica }, ic("pub"), h("span", {}, a.pubblicato ? "Pubblicato al Direttivo" : "Pubblica al Direttivo")) : null,
        mio || coord ? h("button", { type: "button", class: "apn-b pri", id: "apn-ino", onclick: inoltra }, ic("inoltra"), h("span", {}, "Inoltra")) : null,
        mio ? h("button", { type: "button", class: "apn-b q", id: "apn-del", "aria-label": "Elimina la pagina", title: "Elimina la pagina", onclick: elimina }, ic("cest")) : null),
      h("article", { class: "apn-pg" }, tit, h("div", { class: "apn-prs" }, mio ? null : prop("user", "Autore", a.autore), prop("stato", "Status", sel("stato", STATI)), prop("data", "Data inizio", dt("inizio")), prop("data", "Data fine", dt("fine")), prop("prio", "Priorità", sel("priorita", PRIO, true)), prop("cat", "Categoria", sel("categoria", CAT))),
        (a.inoltri || []).length ? inol : null, barra, ed, sch, input));
    figure(ed); P.allegati(); requestAnimationFrame(alt); if (!a.id) tit.focus();
  }
  /* foto (ridotte) e file: vanno nell'archivio e compaiono nel punto del testo in cui si stava scrivendo */
  async function aggiungi(files, ed) {
    if (!files.length) return; const p = P, att = h("div", { class: "apn-up", role: "status" }, h("span", { class: "apn-sp" }), h("span", {}, "")); ed.after(att);
    try { for (let i = 0; i < files.length; i++) {
      let f = files[i]; att.lastChild.textContent = "Carico «" + f.name + "»" + (files.length > 1 ? " (" + (i + 1) + " di " + files.length + ")" : "") + "…";
      const id = await conId(); if (P !== p) return;
      let x = { name: f.name, mime: f.type || "application/octet-stream", blob: f };
      if (/^image\/(jpeg|png|webp|heic|heif)/.test(f.type)) { try { x = await riduci(f); } catch (e) { } }
      if (x.blob.size > 15 * 1048576) { H.toast("«" + f.name + "» supera i 15 MB.", "warn"); continue; }
      const b64 = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = ko; r.readAsDataURL(x.blob); });
      const r = await H.call("appunto_allega", { id, file: { name: x.name, mime: x.mime, b64 } }, 240000); p.a.allegati = r.appunto.allegati; if (P !== p) return;
      const fg = h("figure", { "data-f": r.allegato.id }), dopo = h("p", {}, h("br")), pt = p.punto && p.punto(); let blk = null;
      if (pt && ed.contains(pt.startContainer)) { blk = pt.startContainer; while (blk && blk.parentNode !== ed) blk = blk.parentNode; }
      if (blk) blk.after(fg, dopo); else ed.append(fg, dopo);
      figure(ed); p.cambia(); p.allegati();
    } } catch (e) { err(e); } finally { att.remove(); }
  }
  async function riduci(f) { const u = URL.createObjectURL(f); try { const im = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = u; }), k = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight)); if (k === 1 && f.size < 700000) return { name: f.name, mime: f.type, blob: f };
    const c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); const bl = await new Promise(ok => c.toBlob(ok, "image/jpeg", .85)); return { name: f.name.replace(/\.\w+$/, "") + ".jpg", mime: "image/jpeg", blob: bl }; } finally { URL.revokeObjectURL(u); } }
  async function pubblica() {
    const p = P, a = p.a, si = !a.pubblicato;
    if (!a.titolo.trim()) { H.toast("Scrivi il titolo prima di pubblicare.", "warn"); return; }
    if (!await chiedi(si ? "Pubblicare al Direttivo?" : "Togliere dal Direttivo?", si ? "La pagina, con testo e allegati, diventa visibile a tutti i componenti nella scheda «Direttivo» degli Appunti. La modifichi solo tu." : "La pagina torna visibile solo a te.", si ? "Pubblica" : "Rendi personale")) return;
    try { const id = await conId(), r = await H.call("appunto_pubblica", { id, pubblica: si }); if (P !== p) return; a.pubblicato = r.appunto.pubblicato; H.toast(si ? "Pubblicato al Direttivo." : "La pagina è di nuovo personale.", "ok"); pagina(); } catch (e) { err(e); }
  }
  async function inoltra() {
    const p = P, a = p.a; if (!a.titolo.trim()) { H.toast("Scrivi il titolo prima di inoltrare.", "warn"); return; }
    let T; try { T = (await carica(true)).tavoli; } catch (e) { err(e); return; } if (P !== p) return;
    /* 2.15 si può inoltrare di nuovo dopo la riunione che l'ha discusso, o se il Tavolo l'ha già chiuso */
    const gia = new Map((a.inoltri || []).filter(i => i.seduta ? i.seduta.data >= oggi() : ["Da valutare", "Presa in carico"].includes(i.stato)).map(i => [i.tavolo, i]));
    const nota = h("textarea", { rows: "2", maxlength: "300", id: "apn-nota", placeholder: "Cosa chiedi (facoltativo)" }), ok = h("button", { type: "button", class: "apn-b pri", id: "apn-inv", disabled: true }, "Inoltra");
    const dove = [{ id: "Direttivo", nome: "Consiglio Direttivo", materia: "Lo leggono tutti i componenti", logo: lgM("logoDirettivo") }, ...T];
    const L = h("div", { class: "apn-tv" }, dove.map(t => { const g = gia.get(t.id), c = h("input", { type: "checkbox", value: t.id, disabled: !!g, onchange: () => { ok.disabled = !L.querySelector("input:checked"); } }); return h("label", { class: g ? "gia" : "" }, c, t.logo || (t.id !== "Direttivo" && lgM("logoTavoli")) ? h("img", { src: t.logo || lgM("logoTavoli"), alt: "" }) : h("span", { class: "apn-lg" }, t.id === "Direttivo" ? "CD" : t.nome.slice(0, 1)), h("span", {}, h("b", {}, t.nome), h("small", {}, g ? "Già inoltrato. " + riunione(g) : t.materia))); }));
    const o = finestra("Inoltra l'appunto", h("p", {}, "Chi lo riceve lo legge subito, con i suoi allegati. Entra da solo nell'ordine del giorno della prossima convocazione, che lo allega in PDF."), L,
      h("p", { class: "apn-nota" }, "Se lo inoltri a un Tavolo lo leggono anche aderenti, volontari ed esterni che vi partecipano, dall'App Cittadino. L'appunto diventa visibile a tutto il Direttivo: togli prima i dati personali dei cittadini."), h("label", { class: "apn-lb" }, "Messaggio", nota), h("div", { class: "apn-az" }, ok, h("button", { type: "button", class: "apn-b", onclick: () => o.remove() }, "Annulla")));
    ok.onclick = async () => { ok.disabled = true; ok.textContent = "Inoltro…"; try { const id = await conId(), r = await H.call("appunto_inoltra", { id, tavoli: [...L.querySelectorAll("input:checked")].map(x => x.value), nota: nota.value.trim() }); o.remove(); H.toast("Inoltrato: " + r.tavoli.join(", ") + ".", "ok"); if (H.inoltrato) H.inoltrato(); if (P !== p) return; a.inoltri = r.appunto.inoltri; a.pubblicato = r.appunto.pubblicato; pagina(); } catch (e) { ok.disabled = false; ok.textContent = "Inoltra"; err(e); } };
  }
  async function elimina() {
    const p = P, a = p.a; if (!await chiedi("Eliminare la pagina?", "Si eliminano anche gli allegati" + ((a.inoltri || []).length ? " e la proposta sparisce dai Tavoli che l'hanno ricevuta" : "") + ". Non si può annullare.", "Elimina", true)) return;
    try { clearTimeout(p.t); p.camp = {}; if (p.corso) await p.corso; p.camp = {}; if (a.id) await H.call("appunto_elimina", { id: a.id }); bz.set(a.id, null); P = null; D = null; H.toast("Pagina eliminata.", "ok"); vaiA(null); } catch (e) { err(e); }
  }

  const lgM = (k) => { try { return (typeof MARCHIO !== "undefined" ? MARCHIO : M)[k] || ""; } catch (e) { return ""; } };      // 2.16 loghi dal marchio dell'archivio
  /* 2.15 dove si discute l'appunto: riunione già convocata o prossima convocazione */
  const riunione = (i) => i.seduta ? (i.seduta.data < oggi() ? "Discusso nella riunione n. " : "All'ordine del giorno della riunione n. ") + i.seduta.numero + " del " + dIt(i.seduta.data) + "." : ["Da valutare", "Presa in carico"].includes(i.stato) ? "Entra nella prossima convocazione." : "";
  /* appunti allegati a una convocazione: copia PDF e file, come sono stati inviati. Usato nelle pagine delle riunioni delle due app. */
  function allegatiSeduta(s) {
    const L = s.appunti || []; if (!L.length) return null;
    return h("section", { class: "apn apn-sed" }, h("h3", {}, "Allegati alla convocazione · " + L.length), L.map(x => h("div", { class: "apn-sd", "data-sa": x.id }, h("div", { class: "apn-sh" }, ic("pag"), h("span", {}, h("b", {}, x.titolo), h("small", {}, "Appunto di " + x.autore + " · " + x.id))),
      h("div", { class: "apn-sf" }, x.pdf ? h("button", { type: "button", class: "apn-b s pri", onclick: () => scarica({ id: x.pdf, nome: x.nome || x.titolo + ".pdf" }) }, "Leggi il PDF") : h("button", { type: "button", class: "apn-b s pri", onclick: () => vaiA(x.id) }, "Apri l'appunto"), (x.files || []).map(a => h("button", { type: "button", class: "apn-b s", onclick: () => scarica(a) }, ic("file", 14), a.nome))))));
  }

  /* ================= «Proposte Direttivo» nella pagina del Tavolo ================= */
  function perTavolo(t, guida, dopo) {
    const L = t.appunti || [], S = h("section", { class: "apn apn-tvs", id: "tv-appunti" }, h("h3", {}, "Proposte Direttivo · " + L.length));
    if (!L.length) S.append(h("p", { class: "apn-nota" }, "Nessuna proposta. I componenti le inoltrano dagli Appunti con «Inoltra»."));
    const esito = async (x, stato) => { let nota = ""; if (stato === "Non accolta") { nota = prompt("Motivo (lo riceve " + x.autore + "):", ""); if (nota === null) return; } try { await H.call("appunto_esito", { tavolo: t.id, id: x.id, stato, nota }); H.toast("Proposta: " + stato.toLowerCase() + ".", "ok"); dopo(); } catch (e) { err(e); } };
    L.forEach(x => S.append(h("div", { class: "apn-prp" }, h("button", { type: "button", class: "apn-po", "data-app": x.id, onclick: () => vaiA(x.id) }, ic("pag"), h("span", {}, h("b", {}, x.titolo), h("small", {}, x.autore + (x.da !== x.autore ? ", inoltrata da " + x.da : "") + " · " + String(x.t || "").slice(0, 10)), riunione(x) ? h("small", { class: "apn-od" }, riunione(x)) : null, x.nota ? h("small", { class: "n" }, "«" + x.nota + "»") : null, x.risposta ? h("small", { class: "n" }, "Risposta: " + x.risposta) : null)),
      h("div", { class: "apn-pa" }, tag(x.categoria, TONO.categoria[x.categoria]), tag(x.stato, TONO.esito[x.stato]), guida && x.stato === "Da valutare" ? [h("button", { type: "button", class: "apn-b pri s", "data-prendi-app": x.id, onclick: () => esito(x, "Presa in carico") }, "Prendi in carico"), h("button", { type: "button", class: "apn-b s", onclick: () => esito(x, "Non accolta") }, "Non accogliere")] : guida && x.stato === "Presa in carico" ? h("button", { type: "button", class: "apn-b s", onclick: () => esito(x, "Conclusa") }, "Segna conclusa") : null))));
    return S;
  }
  window.addEventListener("pagehide", () => { if (P && P.a.id && Object.keys(P.camp).length) bz.set(P.a.id, { ver: P.a.ver, campi: P.camp }); });
  return { init: (o) => { H = o; }, render, perTavolo, allegatiSeduta, chiudi: chiudiPagina, aperta: () => !!(P && box && box.isConnected), mostra: () => !!(box && box.isConnected), scorda: () => { D = null; } };
})();

;/* 2.20 – Relazione di progetto: dalla pagina scritta dal Tavolo (relpagina.js) a Word e PDF, sul modello «Relazione» del Comitato.
   2.21: daPagina() legge titoli, sottotitoli, testo, elenchi, tabelle, note e foto; htmlScheda() prepara la pagina dai testi della scheda.
   Modello, caratteri e loghi arrivano dall'archivio (marchio): qui non c'è nessun dato del Comitato.
   Usa pdf-lib (PDFLib) e LETTERA (caratteri incorporati nel modello della lettera). Stesso file per Gestionale e App Direttivo.
   Non si inventa nulla: entrano solo le voci compilate. Restano fuori recapiti, elenco dei volontari e conflitti di interessi;
   chi non è del Direttivo è indicato con il ruolo («Volontario»), non con il nome. */
"use strict";
const RELPROG = (function () {
  const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  const iso = (s) => { s = String(s || ""); let m = s.match(/^(\d{4})-(\d\d)-(\d\d)/); if (m) return m[0]; m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : ""; };
  const dl = (s) => { const m = iso(s).match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? `${+m[3]} ${MESI[+m[2] - 1]} ${m[1]}` : String(s || ""); };
  const txt = (v) => (v && typeof v === "object" ? [].concat(v.sel || [], v.other ? [v.other] : []).join(", ") : String(v == null ? "" : v)).replace(/^'(?=[=+@-])/, "").replace(/\r/g, "").trim();
  const uno = (v) => v && typeof v === "object" ? String((v.sel || [])[0] || "") : String(v || "");
  const b64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const oggi = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const chi = (c) => c && c.tipo === "Direttivo" ? c.nome : (c && c.tipo) || "";

  /* ---------------- contenuto: capitoli con paragrafi, elenchi, tabelle e foto */
  function dati(p, o) {
    o = o || {}; const C = capitoli(p, o); return copertina(p, o, C);
  }
  function capitoli(p, o) {
    const v = p.valori || {}, C = [], cap = (t, ...b) => { b = b.flat().filter(Boolean); if (b.length) C.push({ t, b }); };
    const T = (t, k) => { const x = txt(v[k]); return x ? [{ h: t }, ...x.split(/\n+/).map(s => s.trim()).filter(Boolean).map(s => /^[-•–*]\s+/.test(s) ? { li: s.replace(/^[-•–*]\s+/, "") } : { p: s })] : []; };
    const R = (l, x) => (x = typeof x === "string" ? x : txt(x)) ? [l, x] : null, tab = (...r) => { r = r.filter(Boolean); return r.length ? { tab: r, w: [32, 68] } : null; };
    const tav = (p.tavoli || []).map(t => t.nome).join(", "), Q = p.decisioni && p.decisioni.length ? p.decisioni : uno(v.esito) ? [{ esito: uno(v.esito), data: v.appr_data, verbale: v.appr_verbale, motivo: txt(v.appr_modifiche) }] : [];
    cap("Premessa e obiettivi", T("Il problema", "problema"), T("L'obiettivo", "obiettivo"), T("Chi ne ha vantaggio", "beneficiari"));
    const luogo = [txt(v.luogo), p.zona ? "Zona: " + p.zona : ""].filter(Boolean);
    cap("L'intervento", luogo.length ? [{ h: "Dove" }, ...luogo.map(x => ({ p: x }))] : null, T("Che cosa si fa", "interventi"), T("Risultati attesi", "risultato_atteso"));
    cap("Persone e tempi", tab(R("Tavolo tematico", tav), R("Responsabile", p.resp), R("Vice responsabile", p.vice), R("Soggetti coinvolti", [txt(v.soggetti), txt(v.soggetti_det)].filter(Boolean).join(" – ")), R("Inizio previsto", v.data_inizio ? dl(v.data_inizio) : ""), R("Durata", v.durata)));
    const st = uno(v.strumento).replace(/\s*\(art\.[^)]*\)/g, "").replace(/\s*\(([^)]*)\)$/, ": $1");
    cap("Strumento e risorse", tab(R("Come si realizza", st), R("Ente", /^Tramite ente/.test(st) ? v.strumento_ente : ""), R("Richieste al Comune", v.beni), R("Spese da far autorizzare al Comune", v.spese_descr), R("Importo indicativo", txt(v.spese_importo) ? (/€|euro/i.test(txt(v.spese_importo)) ? "" : "€ ") + txt(v.spese_importo) : ""), R("Lettere ufficiali", v.lettere)));
    const L = uno(v.sic_lavori), as = uno(v.sic_ass);
    cap("Sicurezza", tab(R("Lavori pratici sul posto", L), L === "Sì" ? R("Assicurazione", as ? (as === "Sì" ? "Sì" + (txt(v.sic_ass_estremi) ? ": " + txt(v.sic_ass_estremi) : "") : "Non ancora: i lavori pratici non possono partire") : "") : null, L === "Sì" ? R("Elenco dei partecipanti al Comune", v.sic_elenco ? "Inviato il " + dl(v.sic_elenco) : "") : null, L === "Sì" ? R("Rischi", v.sic_rischi) : null, L === "Sì" ? R("Protezioni", v.dpi) : null, R("Partecipano minorenni", uno(v.minori))));
    const K = p.lista || []; cap("Attività", K.length ? { cap: ["Che cosa", "Chi", "Entro", "Stato"], tab: K.map(c => [c.testo, chi(c.chi), c.entro ? iso(c.entro).split("-").reverse().join("/") : "", c.fatto ? "Fatto il " + iso(c.fatto).split("-").reverse().join("/") : "Da fare"]), w: [40, 21, 17, 22] } : null);
    cap("Comunicazione e mantenimento", tab(R("Come si avvisano i cittadini", v.com), R("Prossimo aggiornamento al Direttivo", v.prossimo_aggiornamento ? dl(v.prossimo_aggiornamento) : "")), T("Chi se ne prende cura dopo", "mantenimento"));
    cap("Decisioni del Consiglio Direttivo", Q.length ? { cap: ["Seduta", "Verbale", "Decisione", "Indicazioni"], tab: Q.map(d => [dl(d.data), d.verbale ? "n. " + d.verbale : "", d.esito, d.motivo || ""]), w: [22, 14, 24, 40] } : null);
    cap("Risultati", T("Che cosa è stato fatto", "risultati"), tab(R("Volontari", v.n_volontari), R("Ore in tutto", v.ore), R("Consegnati il", v.chiusura_data ? dl(v.chiusura_data) : ""), R("Presa d'atto del Direttivo", v.presa_data ? dl(v.presa_data) + (v.presa_verbale ? ", verbale n. " + txt(v.presa_verbale) : "") : "")), T("Risposte del Comune o degli enti", "risposte"), T("Difficoltà e suggerimenti", "criticita"));
    if (o.diario) cap("Diario del progetto", (p.diario || []).filter(n => n.testo).slice().reverse().map(n => ({ rif: dl(n.quando) + ", " + (/^(Aderente|Volontario|Esterno)$/.test(n.come) ? n.come.toLowerCase() : n.autore), p: txt(n.testo) })));
    if ((o.foto || []).length) cap("Documentazione fotografica", o.foto.map((f, i) => ({ img: f, dida: `Foto ${i + 1}` + (f.data ? " – " + dl(f.data) : "") + (f.testo ? ". " + f.testo : "") })));
    return C;
  }
  /* i numeri li mette il documento; un capitolo senza titolo (testo prima del primo titolo) resta senza numero */
  function copertina(p, o, C) {
    let nc = 0; C.forEach(c => { let n = 0; c.n = c.t ? ++nc : 0; c.b.forEach(x => { if (x.h) x.n = c.n ? `${c.n}.${++n}` : ""; }); });
    const tav = (p.tavoli || []).map(t => t.nome).join(", "), d = oggi(), M = o.marchio || {}; return { titolo: txt(p.titolo), sotto: tav ? "Tavolo tematico " + tav : "", genere: "Relazione di progetto", nota: `(Scheda progetto ${p.id} – fase: ${p.fase})`, anno: d.slice(0, 4), rev: rev(p), data: dl(d), luogo: M.citta || "", cap: C, firma: p.resp || "", ruolo: p.resp ? "Responsabile del progetto" : "", id: p.id };
  }
  /* ---------------- 2.21 dalla pagina al documento: paragrafi con grassetto, corsivo e sottolineato */
  const pezzi = (e) => { const R = []; const giro = (n, f) => n.childNodes.forEach(c => { if (c.nodeType === 3) { const s = c.nodeValue.replace(/[\u00a0\s]+/g, " "); if (s) R.push(Object.assign({ s }, f)); } else if (c.nodeName === "BR") R.push(Object.assign({}, f, { s: "\n" })); else if (!/^(UL|OL)$/.test(c.nodeName)) giro(c, Object.assign({}, f, c.nodeName === "B" ? { b: 1 } : c.nodeName === "I" ? { i: 1 } : c.nodeName === "U" ? { u: 1 } : {})); }); giro(e, {});
    while (R.length && !R[R.length - 1].s.trim()) R.pop(); while (R.length && !R[0].s.trim()) R.shift(); return R; };
  const soloTesto = (e) => pezzi(e).map(r => r.s).join("").replace(/ *\n */g, "\n").trim();
  function daPagina(html, p, o) {
    o = o || {}; const C = [], F = o.foto || {}; let c = null, nf = 0; const metti = (x) => { if (!c) C.push(c = { t: "", b: [] }); c.b.push(x); };
    const senzaN = (s) => s.replace(/^\s*\d+(\.\d+)*[.)]?\s+(?=\S)/, "").replace(/\n/g, " ").trim();
    [...RELPAG.pulisci(html).children].forEach(e => { const t = e.nodeName;
      if (t === "H2") { const s = senzaN(soloTesto(e)); if (s) C.push(c = { t: s, b: [] }); } else if (t === "H3") { const s = senzaN(soloTesto(e)); if (s) metti({ h: s }); }
      else if (t === "UL" || t === "OL") { let k = 0; const giro = (l, liv) => [...l.children].forEach(li => { if (/^(UL|OL)$/.test(li.nodeName)) { giro(li, liv + 1); return; } const r = pezzi(li); if (r.length) metti({ li: r, seg: l.nodeName === "OL" ? ++k + "." : "–", liv }); [...li.children].filter(x => /^(UL|OL)$/.test(x.nodeName)).forEach(x => giro(x, liv + 1)); }); giro(e, 0); }
      else if (t === "TABLE") { const R = [...e.rows].map(r => [...r.cells].map(soloTesto)).filter(r => r.some(Boolean)); if (!R.length) return; const n = Math.max(...R.map(r => r.length)), testa = e.rows[0].cells[0].nodeName === "TH"; R.forEach(r => { while (r.length < n) r.push(""); });
        const w = Array.from({ length: n }, (x, i) => Math.min(60, Math.max(9, ...R.map(r => Math.max(...r[i].split("\n").map(s => s.length)), 0)))), tot = w.reduce((a, b) => a + b, 0), kv = e.classList.contains("kv") && n === 2, mi = Array.from({ length: n }, (x, i) => Math.min(100 / n, 3 + 1.4 * Math.max(...R.map(r => Math.max(...r[i].split(/\s+/).map(q => q.length)))))), pc = w.map(x => x / tot * 100), su = pc.reduce((a, x, i) => a + Math.max(0, x - mi[i]), 0), gi = pc.reduce((a, x, i) => a + Math.max(0, mi[i] - x), 0); w.forEach((x, i) => { w[i] = (pc[i] < mi[i] ? mi[i] : pc[i] - (pc[i] - mi[i]) / (su || 1) * gi) * tot / 100; });      // 2.23 ogni colonna contiene almeno la sua parola più lunga
        metti({ cap: testa ? R[0] : null, tab: testa ? R.slice(1) : R, w: kv ? [32, 68] : w.map(x => x / tot * 100), piano: !kv }); }
      else if (t === "FIGURE") { const f = F[e.getAttribute("data-f")]; if (f) metti({ img: f, dida: `Foto ${++nf}` + (e.getAttribute("data-d") ? ". " + e.getAttribute("data-d") : "") }); }
      else { const r = pezzi(e); if (r.length) metti(t === "BLOCKQUOTE" ? { nota: r } : e.className === "rif" ? { p: /^riferiment/i.test(r[0].s) ? r.map(x => Object.assign({}, x, { i: 1 })) : [{ s: "Riferimento normativo: ", i: 1 }, ...r.map(x => Object.assign({}, x, { i: 1 }))] } : { p: r }); } });
    return copertina(p, o, C);
  }
  const fotoIn = (html) => [...RELPAG.pulisci(html).querySelectorAll("figure[data-f]")].map(f => f.getAttribute("data-f"));
  /* un capitolo della scheda come pagina da correggere */
  const hx = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
  function htmlCap(c) {
    let o = `<h2>${hx(c.t)}</h2>`, ul = false; const chiudi = () => { if (ul) { o += "</ul>"; ul = false; } };
    c.b.forEach(b => { if (b.li) { if (!ul) { o += "<ul>"; ul = true; } o += `<li>${hx(b.li)}</li>`; return; } chiudi(); if (b.h) o += `<h3>${hx(b.h)}</h3>`; else if (b.tab) o += `<table${b.cap ? "" : ' class="kv"'}>${b.cap ? "<tr>" + b.cap.map(x => `<th>${hx(x)}</th>`).join("") + "</tr>" : ""}${b.tab.map(r => "<tr>" + r.map(x => `<td>${hx(x)}</td>`).join("") + "</tr>").join("")}</table>`; else if (b.p) o += `<p>${b.rif ? "<b>" + hx(b.rif) + "</b><br>" : ""}${hx(b.p)}</p>`; });
    chiudi(); return o;
  }
  const htmlScheda = (p) => capitoli(p, {}).map(htmlCap).join("");
  const rev = (p) => (p.relazioni || []).reduce((a, r) => Math.max(a, Number(r.rev || 0) + 1), 0);
  const nome = (d, est) => ("Relazione di progetto " + d.id + " " + d.titolo).normalize("NFC").replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 90).trim() + " rev" + d.rev + "." + est;

  /* ---------------- zip senza compressione */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function zip(P) {
    const enc = new TextEncoder(), K = Object.keys(P).sort((a, b) => a === "[Content_Types].xml" ? -1 : b === "[Content_Types].xml" ? 1 : 0), pz = [], cd = []; let off = 0;
    for (const k of K) { const n = enc.encode(k), d = P[k]; let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8); c = (c ^ 0xFFFFFFFF) >>> 0;
      const h = (sig, l, extra) => { const b = new Uint8Array(l + n.length), v = new DataView(b.buffer); v.setUint32(0, sig, true); extra(v); b.set(n, l); return b; };
      const com = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 4, 0, true); v.setUint16(o + 6, 0, true); v.setUint16(o + 8, 0x21, true); v.setUint32(o + 10, c, true); v.setUint32(o + 14, d.length, true); v.setUint32(o + 18, d.length, true); v.setUint16(o + 22, n.length, true); };
      pz.push(h(0x04034b50, 30, v => com(v, 4)), d); const o0 = off; cd.push(h(0x02014b50, 46, v => { v.setUint16(4, 20, true); com(v, 6); v.setUint32(42, o0, true); })); off += 30 + n.length + d.length; }
    const lc = cd.reduce((a, b) => a + b.length, 0), f = new Uint8Array(22), v = new DataView(f.buffer); v.setUint32(0, 0x06054b50, true); v.setUint16(8, K.length, true); v.setUint16(10, K.length, true); v.setUint32(12, lc, true); v.setUint32(16, off, true);
    const out = new Uint8Array(off + lc + 22); let q = 0; for (const x of [...pz, ...cd, f]) { out.set(x, q); q += x.length; } return out;
  }

  /* ---------------- Word: copertina, intestazioni e piè di pagina del modello; dentro, gli stessi formati del modello */
  const x = (s) => String(s == null ? "" : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  function docx(d, modello) {
    if (!modello || !modello["word/document.xml"]) throw new Error("Nell'archivio manca il modello Word della relazione (file Marchio_docRelazione.html).");
    const dec = new TextDecoder(), enc = new TextEncoder(), P = {}; for (const [k, v] of Object.entries(modello)) P[k] = b64(v);
    let dx = dec.decode(P["word/document.xml"]), rel = dec.decode(P["word/_rels/document.xml.rels"]), ct = dec.decode(P["[Content_Types].xml"]), ni = 0;
    const AM = "Amasis MT Pro Light", F = (f) => `<w:rFonts w:ascii="${f}" w:eastAsia="${f === "Batang" ? f : "Georgia"}" w:hAnsi="${f}" w:cs="${f === "Batang" ? "Times New Roman" : "Georgia"}"/>`;
    const par = (t, o) => { o = o || {}; const car = (q) => F(o.f || AM) + (o.b || q.b ? "<w:b/>" : "") + (o.i || q.i ? "<w:i/>" : "") + (o.c ? `<w:color w:val="${o.c}"/>` : "") + `<w:sz w:val="${o.sz || 21}"/>` + (q.u ? '<w:u w:val="single"/>' : ""), rp = car({}), run = (s, q) => String(s == null ? "" : s).split("\n").map((z, i) => `<w:r><w:rPr>${car(q)}</w:rPr>${i ? "<w:br/>" : ""}<w:t xml:space="preserve">${x(z)}</w:t></w:r>`).join("");
      return `<w:p><w:pPr>${o.kn ? "<w:keepNext/>" : ""}${o.pb ? "<w:pageBreakBefore/>" : ""}${o.bd || ""}${o.sp || '<w:spacing w:after="140" w:line="264" w:lineRule="auto"/>'}${o.ind || ""}${o.jc ? `<w:jc w:val="${o.jc}"/>` : ""}${o.lv != null ? `<w:outlineLvl w:val="${o.lv}"/>` : ""}<w:rPr>${rp}</w:rPr></w:pPr>${o.raw || (Array.isArray(t) ? t.map(q => run(q.s, q)).join("") : run(t, {}))}</w:p>`; };
    const immagine = (bytes, est, wPt, hPt, desc) => { const n = ++ni, id = "rIdRP" + n, f = `rp_${n}.${est}`; P["word/media/" + f] = bytes; const cx = Math.round(wPt * 12700), cy = Math.round(hPt * 12700);
      rel = rel.replace("</Relationships>", `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${f}"/></Relationships>`);
      if (!new RegExp(`Extension="${est}"`, "i").test(ct)) ct = ct.replace(/(<Types\b[^>]*>)/, `$1<Default Extension="${est}" ContentType="image/${est === "png" ? "png" : "jpeg"}"/>`);
      return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${900 + n}" name="Immagine ${n}" descr="${x(desc)}"/><wp:cNvGraphicFramePr/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${900 + n}" name="${f}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`; };
    const H1 = (t, pb) => par(t, { f: "Batang", b: 1, sz: 36, kn: 1, pb, lv: 0, sp: '<w:spacing w:before="360" w:after="120"/>' }), H2 = (t) => par(t, { f: "Batang", b: 1, sz: 28, kn: 1, lv: 1, sp: '<w:spacing w:before="240" w:after="100"/>' });
    const TW = 8788, tabella = (b) => { const w = b.w.map(q => Math.round(TW * q / 100)), S = '<w:spacing w:before="50" w:after="50"/>', cella = (t, i, bg, o) => `<w:tc><w:tcPr><w:tcW w:w="${w[i]}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="${bg}"/></w:tcPr>${par(t, Object.assign({ sp: S }, o))}</w:tc>`;
      const lato = (n) => `<w:${n} w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/>`;
      return `<w:tbl><w:tblPr><w:tblW w:w="${TW}" w:type="dxa"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(lato).join("")}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${w.map(q => `<w:gridCol w:w="${q}"/>`).join("")}</w:tblGrid>` +
        (b.cap ? `<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>${b.cap.map((t, i) => cella(t, i, "1A2A4A", { b: 1, c: "FFFFFF" })).join("")}</w:tr>` : "") +
        b.tab.map((r, k) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map((t, i) => cella(t, i, k % 2 ? "FFFFFF" : "EAF3FB", !b.cap && !i && !b.piano ? { b: 1 } : {})).join("")}</w:tr>`).join("") + "</w:tbl>" + par("", { sp: '<w:spacing w:after="80"/>', sz: 12 }); };
    let c = "";
    d.cap.filter(k => k.t).forEach((k) => { c += par(`${k.n}.  ${k.t}`, { b: 1, sp: '<w:spacing w:before="120" w:after="60"/>' }); k.b.filter(b => b.h).forEach(b => { c += par((b.n ? b.n + "  " : "") + b.h, { sz: 19, sp: '<w:spacing w:after="0"/>', ind: '<w:ind w:firstLine="284"/>' }); }); });
    d.cap.forEach((k, i) => { c += k.t ? H1(`${k.n}. ${k.t}`, i === 0) : par("", { pb: 1, sz: 4, sp: '<w:spacing w:after="0"/>' });
      k.b.forEach(b => { if (b.h) c += H2((b.n ? b.n + "  " : "") + b.h); else if (b.nota) c += par([{ s: "Nota: ", b: 1 }, ...b.nota.map(q => Object.assign({}, q, { i: 1 }))], { ind: '<w:ind w:left="200" w:right="200"/>', bd: '<w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="1A2A4A"/></w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="EAF3FB"/>' }); else if (b.li) c += par(Array.isArray(b.li) ? [{ s: b.seg + "  " }, ...b.li] : "–  " + b.li, { ind: `<w:ind w:left="${426 + 340 * (b.liv || 0)}" w:hanging="284"/>`, sp: '<w:spacing w:after="60" w:line="264" w:lineRule="auto"/>' }); else if (b.tab) c += tabella(b); else if (b.img) { const s = misura(b.img, 439, 300); c += par("", { kn: 1, jc: "center", sp: '<w:spacing w:before="120" w:after="60"/>', raw: immagine(b.img.bytes, b.img.est, s.w, s.h, b.dida) }) + par(b.dida, { i: 1, jc: "center", sz: 19 }); } else { if (b.rif) c += par(b.rif, { b: 1, sz: 19, kn: 1, sp: '<w:spacing w:before="80" w:after="0"/>' }); c += par(b.p); } }); });
    c += par(`${d.luogo ? d.luogo + ", addì " : ""}${d.data}`, { kn: !!d.firma, sp: '<w:spacing w:before="480" w:after="300"/>' });
    if (d.firma) c += par(d.firma, { f: "Amasis MT Pro", b: 1, sz: 22, jc: "center", kn: 1, ind: '<w:ind w:left="4600"/>', sp: '<w:spacing w:after="0"/>' }) + par(d.ruolo, { f: "Amasis MT Pro", i: 1, sz: 22, jc: "center", ind: '<w:ind w:left="4600"/>' });
    /* la copertina e il titolo «Indice» con il suo filetto restano quelli del modello */
    const ini = dx.indexOf("<w:body>") + 8, sect = dx.lastIndexOf("<w:sectPr"), PR = dx.slice(ini, sect).match(/<w:p\b[^>]*\/>|<w:p\b(?:(?!<w:p\b)[\s\S])*?<\/w:p>|<w:tbl>[\s\S]*?<\/w:tbl>/g) || [], ti = (q) => (q.match(/<w:t\b[^>]*>[^<]*/g) || []).map(t => t.replace(/<[^>]+>/, "")).join("").trim();
    const k0 = PR.findIndex(q => ti(q) === "Indice"); if (k0 < 0) throw new Error("Il modello Word della relazione non è quello previsto: manca la pagina «Indice».");
    let cov = PR.slice(0, k0); const kn = cov.findIndex(q => q.includes("{{NOTA}}"));
    if (d.logo && kn >= 0) { const s = misura(d.logo, 104, 104); let z = 0; cov = cov.filter((q, i) => !(i > kn && !ti(q) && !/<w:drawing|<w:pict/.test(q) && z++ < 3)); cov.splice(kn + 1, 0, par("", { jc: "center", sp: '<w:spacing w:before="280" w:after="60"/>', raw: immagine(d.logo.bytes, d.logo.est, s.w, s.h, "Logo del Tavolo tematico") })); }
    const righe = Math.ceil(d.titolo.length / 42);                      // titolo su più righe: il filetto del modello scende sotto l'ultima
    if (righe > 1) cov = cov.map(q => q.includes("{{TITOLO}}") ? q.replace(/(<wp:positionV relativeFrom="paragraph"><wp:posOffset>)(\d+)/, (m, a, n) => a + (Number(n) + (righe - 1) * 335000)) : q);
    const V = { TITOLO: d.titolo, SOTTOTITOLO: d.sotto, GENERE: d.genere, NOTA: d.nota, ANNO: d.anno, REV: d.rev };
    P["word/document.xml"] = enc.encode(dx.slice(0, ini) + cov.join("").replace(/\{\{([A-Z]+)\}\}/g, (m, q) => x(V[q])) + PR.slice(k0, k0 + 2).join("") + c + dx.slice(sect));
    P["word/_rels/document.xml.rels"] = enc.encode(rel); P["[Content_Types].xml"] = enc.encode(ct);
    if (P["docProps/core.xml"]) P["docProps/core.xml"] = enc.encode(dec.decode(P["docProps/core.xml"]).replace(/<dc:title>[^<]*<\/dc:title>|<dc:title\/>/, `<dc:title>${x(d.genere + " – " + d.titolo)}</dc:title>`));
    return zip(P);
  }
  const misura = (im, W, H) => { const k = Math.min(W / im.w, H / im.h); return { w: im.w * k, h: im.h * k }; };

  /* ---------------- PDF: stessa impaginazione del modello, con i caratteri incorporati nel modello della lettera */
  async function pdf(d, A) {
    const { PDFDocument, StandardFonts, rgb } = PDFLib, doc = await PDFDocument.create(), M = A.marchio || {}, ente = M.nomeEsteso || M.nome || "";
    doc.setTitle(d.genere + " – " + d.titolo); if (ente) doc.setAuthor(ente); doc.setLanguage("it-IT");
    const S = async (n) => LETTERA.std(await doc.embedFont(StandardFonts[n])), prova = (fn) => { try { return fn(); } catch (e) { return null; } }, FM = A.font ? LETTERA.fonti(A.font) : {}, am = FM["Amasis MT Pro Light"] || {}, be = FM["Bell MT"] || {};
    const R = am.regular && prova(() => LETTERA.caratteri(doc, am.regular, "AmasisMTPro-Light")) || await S("TimesRoman"), I = am.italic && prova(() => LETTERA.caratteri(doc, am.italic, "AmasisMTPro-LightItalic")) || await S("TimesRomanItalic");
    const B = am.regular && prova(() => LETTERA.caratteri(doc, am.regular, "AmasisMTPro-Light", { bold: true })) || await S("TimesRomanBold"), H = be.regular && prova(() => LETTERA.caratteri(doc, be.regular, "BellMT")) || await S("TimesRoman"), HB = be.bold && prova(() => LETTERA.caratteri(doc, be.bold, "BellMT-Bold")) || await S("TimesRomanBold"), HI = be.italic && prova(() => LETTERA.caratteri(doc, be.italic, "BellMT-Italic")) || await S("TimesRomanItalic");
    const img = async (u) => { if (!u) return null; const [t, q] = String(u).split(","); try { return /png/.test(t) ? await doc.embedPng(b64(q)) : await doc.embedJpg(b64(q)); } catch (e) { return null; } }, IM = A.img || {}, logo = await img(IM.logo), piede = await img(IM.piede2 || IM.piede1);
    const PW = 595.28, PH = 841.89, ML = 78, W = PW - 2 * ML, NERO = rgb(0, 0, 0), GR = rgb(.35, .35, .35), LN = rgb(.45, .45, .45), GRI = rgb(.75, .75, .75), BLU = rgb(26 / 255, 42 / 255, 74 / 255), AZ = rgb(234 / 255, 243 / 255, 251 / 255), BIA = rgb(1, 1, 1);
    const ca = new Map(), safe = (s, f) => { let o = ""; for (const ch of String(s == null ? "" : s).replace(/[\t\u00a0]/g, " ").replace(/≥/g, ">=").replace(/≤/g, "<=")) { const k = f.name + ch; if (!ca.has(k)) { try { f.widthOfTextAtSize(ch, 10); ca.set(k, ch); } catch (e) { ca.set(k, ""); } } o += ca.get(k); } return o; };       // simboli che il carattere non ha (emoji): si tolgono
    const wrap = (t, f, z, w) => String(t == null ? "" : t).split("\n").flatMap(r => { const out = []; let l = ""; for (let q of safe(r, f).split(/ +/)) { while (f.widthOfTextAtSize(q, z) > w) { let c = q.length; while (c > 1 && f.widthOfTextAtSize(q.slice(0, c), z) > w) c--; if (l) { out.push(l); l = ""; } out.push(q.slice(0, c)); q = q.slice(c); } const n = l ? l + " " + q : q; if (f.widthOfTextAtSize(n, z) <= w) l = n; else { out.push(l); l = q; } } out.push(l); return out; });
    let pg, t; const PP = [], LIM = 748, nuova = () => { pg = doc.addPage([PW, PH]); PP.push(pg); t = 88; }, serve = (h) => { if (t + h > LIM) nuova(); };
    const w_ = (s, X, tt, f, z, c) => f.draw(pg, s, X, PH - tt, z, c || NERO), centro = (s, cx, tt, f, z, c) => { s = safe(s, f); w_(s, cx - f.widthOfTextAtSize(s, z) / 2, tt, f, z, c); }, linea = (a, b, tt, sp, c) => pg.drawLine({ start: { x: a, y: PH - tt }, end: { x: b, y: PH - tt }, thickness: sp || .6, color: c || LN });
    /* copertina */
    nuova(); if (logo) pg.drawImage(logo, { x: 77.7, y: PH - 41.6 - 90.35, width: 114.25, height: 90.35 });
    const CX = 368.5; { const s = safe(String(M.etichetta || "Comitato").toUpperCase(), H), tw = [...s].reduce((a, c) => a + H.widthOfTextAtSize(c, 18) + 1.5, -1.5); let X = CX - tw / 2; for (const c of s) { w_(c, X, 69.9, H, 18); X += H.widthOfTextAtSize(c, 18) + 1.5; } }
    (M.intestazione || [M.territorio || ""]).slice(0, 2).forEach((r, i) => centro(r, CX, 94.6 + i * 13.4, H, 12)); linea(234, 503, 114.25, .75);
    t = 262; wrap(d.titolo, HB, 20, W + 20).forEach(l => { centro(l, PW / 2, t, HB, 20); t += 25; }); t -= 9; linea(ML - 26.6, ML + 462.4, t, .5, rgb(.65, .65, .65)); t += 32;
    for (const s of [d.sotto, d.genere]) if (s) { wrap(s, HB, 22, W + 20).forEach(l => { centro(l, PW / 2, t, HB, 22); t += 27; }); t += 8; } centro(d.nota, PW / 2, t, HI, 12); t += 34;
    if (d.logo) { const s = misura(d.logo, 118, 118), g = d.logo.est === "png" ? await doc.embedPng(d.logo.bytes) : await doc.embedJpg(d.logo.bytes); pg.drawImage(g, { x: (PW - s.w) / 2, y: PH - t - s.h, width: s.w, height: s.h }); }
    centro("ANNO:", PW / 2, 612, H, 12); centro(d.anno, PW / 2, 640, HB, 18); centro("Revisione " + d.rev, PW / 2, 668, HI, 14);
    /* indice, con il numero di pagina scritto alla fine */
    nuova(); w_("Indice", ML + 28, t, HB, 14); t += 8; linea(ML, ML + W, t, .6, NERO); t += 28; const IN = [];
    d.cap.filter(k => k.t).forEach(k => { serve(20); IN.push([pg, t, `${k.n}.  ${k.t}`, k, B, 10.5, 0]); t += 17; k.b.filter(b => b.h).forEach(b => { serve(14); IN.push([pg, t, (b.n ? b.n + "  " : "") + b.h, b, R, 9.5, 14]); t += 12.5; }); t += 6; });
    /* capitoli */
    const par = (s, o) => { o = o || {}; const f = o.f || R, z = o.z || 10.5, lh = o.lh || 14.2, X = ML + (o.in || 0), ls = wrap(s, f, z, W - (o.in || 0)); if (ls.length > 1 && t + 2 * lh > LIM) nuova(); ls.forEach((l, i) => { serve(lh); if (o.punto && !i) w_("–", X - 13, t, R, z); w_(l, X, t, f, z, o.c); t += lh; }); t += o.dopo == null ? 6 : o.dopo; };
    /* paragrafo con stili misti: parole → righe */
    const ricco = (R0, o) => { o = o || {}; const z = 10.5, lh = 14.2, X = ML + (o.in || 0), mx = W - (o.in || 0) - (o.dx || 0), P = [[]]; let att = null; const fnt = (r) => r.b ? B : r.i ? I : R;
      R0.forEach(r => safe(String(r.s).replace(/\n/g, "\u0001"), { name: "x", widthOfTextAtSize: () => 0 }).split(/(\u0001| +)/).forEach(q => { if (q === "") return; if (q === "\u0001") { P.push([]); att = null; return; } if (/^ +$/.test(q)) { att = null; return; } const f = fnt(r); let s = safe(q, f); while (s) { let c = s.length; while (c > 1 && f.widthOfTextAtSize(s.slice(0, c), z) > mx) c--; const g = { s: s.slice(0, c), f, u: r.u, w: f.widthOfTextAtSize(s.slice(0, c), z) }; s = s.slice(c); if (att && !s && c === g.s.length && att.w + g.w <= mx) { att.g.push(g); att.w += g.w; } else { att = { g: [g], w: g.w }; P[P.length - 1].push(att); } } }));
      const sp = R.widthOfTextAtSize(" ", z), L = []; P.forEach(ws => { let l = [], w = 0; ws.forEach(q => { if (l.length && w + sp + q.w > mx) { L.push(l); l = []; w = 0; } w += (l.length ? sp : 0) + q.w; l.push(q); }); L.push(l); });
      if (L.length > 1 && t + 2 * lh > LIM) nuova(); L.forEach((l, i) => { serve(lh); if (o.sotto) o.sotto(i, L.length); if (o.punto && !i) w_(o.punto, X - 5 - R.widthOfTextAtSize(o.punto, z), t, R, z); let xx = X; l.forEach((q, j) => { if (j) { const a = l[j - 1].g, u = a[a.length - 1].u && q.g[0].u; if (u) linea(xx, xx + sp, t + 1.6, .5, NERO); xx += sp; } q.g.forEach(g => { w_(g.s, xx, t, g.f, z); if (g.u) linea(xx, xx + g.w, t + 1.6, .5, NERO); xx += g.w; }); }); t += lh; }); t += o.dopo == null ? 6 : o.dopo; };
    const tabella = (b) => { const cw = b.w.map(q => W * q / 100), z = 10, lh = 12.8, PD = 5; const riga = (r, bg, f0, col) => { const cs = r.map((s, i) => wrap(s, f0 && (f0 === "t" || !i) ? B : R, z, cw[i] - 2 * PD)); let da = 0; const n = Math.max(...cs.map(q => q.length));
        while (da < n) { let k = Math.min(n - da, Math.floor((LIM - t - 2 * PD) / lh)); if (k < n - da && (k < 3 || n - da <= 14) && t > 130) { nuova(); if (b.cap && f0 !== "t") riga(b.cap, BLU, "t", BIA); continue; } k = Math.max(k, 1); const h = k * lh + 2 * PD - 2; let X = ML; cs.forEach((q, i) => { pg.drawRectangle({ x: X, y: PH - t - h, width: cw[i], height: h, color: bg, borderColor: GRI, borderWidth: .5 }); q.slice(da, da + k).forEach((l, j) => w_(l, X + PD, t + PD + 8 + j * lh, f0 && (f0 === "t" || !i) ? B : R, z, col)); X += cw[i]; }); t += h; da += k; } };
      if (b.cap) { serve(60); riga(b.cap, BLU, "t", BIA); } b.tab.forEach((r, i) => riga(r, i % 2 ? BIA : AZ, b.cap || b.piano ? "" : "p")); t += 14; };
    let primo = true;
    for (const k of d.cap) { if (primo) nuova(); else { t += 14; serve(k.b[0] && k.b[0].img ? 50 + misura(k.b[0].img, W, 300).h + 40 : 90); } primo = false; if (k.t) { t += 8; k.pag = PP.length; wrap(`${k.n}. ${k.t}`, HB, 18, W).forEach(l => { w_(l, ML, t, HB, 18); t += 22; }); t += 4; }
      for (const b of k.b) {
        if (b.h) { serve(54); t += 6; b.pag = PP.length; wrap((b.n ? b.n + "  " : "") + b.h, HB, 14, W).forEach(l => { w_(l, ML, t, HB, 14); t += 17; }); t += 2; }
        else if (b.nota) { t += 4; ricco([{ s: "Nota: ", b: 1 }, ...b.nota.map(q => Object.assign({}, q, { i: 1 }))], { in: 14, dx: 10, dopo: 12, sotto: (i, n) => { const su = i ? 10.5 : 15, giu = i === n - 1 ? 8.5 : 4; pg.drawRectangle({ x: ML, y: PH - t - giu, width: W, height: su + giu, color: AZ }); pg.drawRectangle({ x: ML, y: PH - t - giu, width: 3, height: su + giu, color: BLU }); } }); }
        else if (Array.isArray(b.li)) ricco(b.li, { in: 20 + 16 * (b.liv || 0), punto: b.seg, dopo: 2 }); else if (Array.isArray(b.p)) ricco(b.p);
        else if (b.li) par(b.li, { in: 20, punto: 1, dopo: 2 }); else if (b.tab) tabella(b);
        else if (b.img) { const s = misura(b.img, W, 300); let g; try { g = b.img.est === "png" ? await doc.embedPng(b.img.bytes) : await doc.embedJpg(b.img.bytes); } catch (e) { continue; } const ld = wrap(b.dida, I, 9.5, W); serve(s.h + 14 + ld.length * 12); pg.drawImage(g, { x: ML + (W - s.w) / 2, y: PH - t - s.h + 8, width: s.w, height: s.h }); t += s.h + 6; ld.forEach(l => { centro(l, PW / 2, t, I, 9.5, GR); t += 12; }); t += 16; }
        else { if (b.rif) { serve(40); w_(safe(b.rif, B), ML, t, B, 9.5); t += 13; } par(b.p); } } }
    if (primo) nuova();
    t += 26; serve(90); w_(safe(`${d.luogo ? d.luogo + ", addì " : ""}${d.data}`, R), ML, t, R, 10.5); if (d.firma) { t += 34; centro(d.firma, ML + W * .74, t, B, 11); centro(d.ruolo, ML + W * .74, t + 15, I, 11); }
    IN.forEach(([q, tt, s, k, f, z, dx]) => { pg = q; const l = wrap(s, f, z, W - 40 - dx)[0], n = String(k.pag || ""), a = ML + dx; w_(l, a, tt, f, z); w_(n, ML + W - f.widthOfTextAtSize(n, z), tt, f, z); });
    const sede = (M.sede || []).concat(M.email ? ["Email: " + M.email] : []);
    PP.forEach((q, i) => { if (!i) return; pg = q; let z = 10; const hs = safe(ente, H); while (H.widthOfTextAtSize(hs, z) > 500 && z > 7.5) z -= .25; centro(hs, PW / 2, 50, H, z); linea(31.6, 565.1, 55.7); linea(28.75, 562.5, 765.5); if (piede) q.drawImage(piede, { x: 52.8, y: PH - 782 - 36.8, width: 66.55, height: 36.8 }); sede.forEach((s, k) => w_(safe(s, H), 134.7, 787.6 + k * 10.2, H, 8)); const n = String(i + 1); w_(n, PW - ML - H.widthOfTextAtSize(n, 10), 809, H, 10); });
    return await doc.save();
  }
  return { dati, daPagina, fotoIn, htmlCap, htmlScheda, docx, pdf, nome, rev, zip };
})();

/* 2.23 – Importa una relazione già scritta in Word (.docx) nella pagina della relazione. Stesso file nelle tre app; legge il file sul dispositivo, senza librerie.
   leggi(buffer) → { html, foto: [{ k, name, mime, bytes }], saltate, tolti }: HTML semplice della pagina (relpagina.js), con le foto segnate <figure data-f="importa-N">.
   Copertina, indice e firma non si importano: li rimette il modello Relazione. I numeri scritti a mano nei titoli si tolgono, perché i capitoli si numerano da soli. */
const RELIMP = (function () {
  const td = new TextDecoder(), esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"), escA = (t) => esc(t).replace(/"/g, "&quot;");
  const NO = "Questo file non è un documento Word (.docx) leggibile. Se è un vecchio .doc o ha una password, aprilo in Word e salvalo come .docx.";
  async function zip(buf) {
    const u = new Uint8Array(buf), v = new DataView(buf), F = {}; if (u.length < 22 || v.getUint32(0, true) !== 0x04034b50) throw new Error(NO);
    let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error(NO);
    for (let i = 0, n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true); i < n && v.getUint32(p, true) === 0x02014b50; i++) { const l = v.getUint16(p + 28, true); F[td.decode(u.subarray(p + 46, p + 46 + l)).replace(/\\/g, "/")] = { m: v.getUint16(p + 10, true), c: v.getUint32(p + 20, true), d: v.getUint32(p + 24, true), o: v.getUint32(p + 42, true) }; p += 46 + l + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
    const dai = async (nome) => { const f = F[nome]; if (!f) return null; if (f.d > 80 * 1048576) throw new Error("Il documento è troppo grande."); const a = f.o + 30 + v.getUint16(f.o + 26, true) + v.getUint16(f.o + 28, true), b = u.subarray(a, a + f.c); if (!f.m) return b; if (f.m !== 8) throw new Error(NO); if (typeof DecompressionStream === "undefined") throw new Error("Questo browser è troppo vecchio per leggere i file Word: aggiornalo."); return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()); };
    return { dai, xml: async (n) => { const b = await dai(n); if (!b) return null; const d = new DOMParser().parseFromString(td.decode(b), "application/xml"); if (d.getElementsByTagName("parsererror").length) throw new Error(NO); return d; } };
  }
  const figli = (n, nome) => n ? [...n.childNodes].filter(x => x.nodeType === 1 && (!nome || x.localName === nome)) : [], figlio = (n, ...p) => p.reduce((a, b) => a && figli(a, b)[0], n) || null;
  const att = (n, nome) => { if (!n) return null; for (const a of n.attributes) if (a.localName === nome) return a.value; return null; }, val = (n) => att(n, "val"), acceso = (n) => n ? !/^(0|false|off|none)$/i.test(val(n) || "1") : null;
  const norma = (t) => String(t).toLowerCase().replace(/^\s*\d{1,2}([.)]\d{0,2})*\s*/, "").replace(/[\s.…]*\d*\s*$/, "").replace(/[^a-z0-9àèéìòù]+/g, " ").trim();
  const NUM = /^\s*(\d{1,2}(?:\.\d{1,2})+[.)]?|\d{1,2}[.)])\s*(?=\S)/, INDICE = /^\s*(indice|sommario|indice generale)\s*:?\s*$/i, COLONNE = 6;

  async function leggi(buf, tutto) {      // tutto: per leggerlo soltanto (archivio del progetto), con copertina, indice, firma e numeri dei titoli
    const z = await zip(buf), doc = await z.xml("word/document.xml"); if (!doc) throw new Error(NO); const corpo = doc.getElementsByTagNameNS("*", "body")[0]; if (!corpo) throw new Error(NO);
    const [sx, nx, rx, fx] = await Promise.all(["word/styles.xml", "word/numbering.xml", "word/_rels/document.xml.rels", "word/footnotes.xml"].map(n => z.xml(n).catch(() => null)));
    const REL = {}; if (rx) [...rx.getElementsByTagNameNS("*", "Relationship")].forEach(r => { REL[r.getAttribute("Id")] = r.getAttribute("Target"); });
    /* stili, con quelli da cui derivano */
    const ST = {}; let base = "", dimB = 20; if (sx) { [...sx.getElementsByTagNameNS("*", "style")].forEach(s => { const id = att(s, "styleId"); ST[id] = { n: s, su: val(figlio(s, "basedOn")), nome: String(val(figlio(s, "name")) || "").toLowerCase() }; if (att(s, "type") === "paragraph" && att(s, "default") === "1") base = id; }); dimB = Number(val(figlio(sx.documentElement, "docDefaults", "rPrDefault", "rPr", "sz"))) || 20; }
    const sale = (id, fn) => { for (let g = 0; id && ST[id] && g++ < 20; id = ST[id].su) { const v = fn(ST[id]); if (v != null) return v; } return null; };
    const rPr = (id, nome) => sale(id, s => figlio(s.n, "rPr", nome)), pPr = (id, nome) => sale(id, s => figlio(s.n, "pPr", nome));
    /* elenchi: puntati o numerati */
    const AN = {}, NU = {}; if (nx) { [...nx.getElementsByTagNameNS("*", "abstractNum")].forEach(a => { AN[att(a, "abstractNumId")] = Object.fromEntries(figli(a, "lvl").map(l => [att(l, "ilvl"), val(figlio(l, "numFmt"))])); }); figli(nx.documentElement, "num").forEach(n => { NU[att(n, "numId")] = AN[val(figlio(n, "abstractNumId"))] || {}; }); }
    const NOTE = {}; if (fx) figli(fx.documentElement, "footnote").forEach(n => { NOTE[att(n, "id")] = [...n.getElementsByTagNameNS("*", "t")].map(t => t.textContent).join("").trim(); });
    const foto = [], gia = {}; let saltate = 0;
    async function immagine(rid, piccola) {
      const t = REL[rid]; if (!t || piccola) return null; const est = (t.match(/\.(\w+)$/) || [])[1], mime = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", jfif: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp" }[String(est).toLowerCase()];
      if (gia[t]) return gia[t]; const b = mime ? await z.dai(t[0] === "/" ? t.slice(1) : "word/" + t.replace(/^\.\//, "").replace(/^(\.\.\/)+/, "../")).catch(() => null) || await z.dai(t.replace(/^(\.\.\/)+/, "")).catch(() => null) : null; if (!b) { saltate++; return null; }
      const k = "importa-" + (foto.length + 1); foto.push({ k, name: "Foto " + (foto.length + 1) + "." + est, mime, bytes: b }); return gia[t] = k;
    }
    /* un paragrafo: testo con grassetto, corsivo e sottolineato; foto a parte */
    async function paragrafo(p) {
      const pp = figlio(p, "pPr"), st = val(figlio(pp, "pStyle")) || base, o = { tipo: "p", pezzi: [], foto: [], st, nome: (ST[st] || {}).nome || "", salto: false, icona: false, dim: 0 }; let campo = 0;
      async function giro(n, link) {
        for (const x of figli(n)) {
          const t = x.localName;
          if (t === "r") await corsa(x); else if (t === "AlternateContent") { const c = figlio(x, "Choice") || figlio(x, "Fallback"); if (c) await giro(c); }
          else if (/^(ins|hyperlink|smartTag|sdt|sdtContent|fldSimple|bdo|dir|moveTo|customXml)$/.test(t)) await giro(x); else if (t === "oMath" || t === "oMathPara") o.pezzi.push({ t: [...x.getElementsByTagNameNS("*", "t")].map(y => y.textContent).join("") });
        }
      }
      async function disegno(x) {
        for (const b of x.getElementsByTagNameNS("*", "txbxContent")) { if (b.closest && [...x.getElementsByTagNameNS("*", "txbxContent")].some(y => y !== b && y.contains(b))) continue; const L = []; for (const q of figli(b, "p")) { const r = await paragrafo(q); if (r.pezzi.some(y => y.t.trim())) L.push(...(L.length ? [{ t: "\n" }] : []), ...r.pezzi); o.foto.push(...r.foto); } if (L.length) o.dopo = (o.dopo || []).concat([L]); }
        const e = [...x.getElementsByTagNameNS("*", "extent")][0], sm = e && Math.max(Number(att(e, "cx")), Number(att(e, "cy"))) < 430000;
        for (const b of [...x.getElementsByTagNameNS("*", "blip"), ...x.getElementsByTagNameNS("*", "imagedata")]) { const rid = att(b, "embed") || att(b, "id"); if (sm) { o.icona = true; continue; } const k = await immagine(rid); if (k && !o.foto.includes(k)) o.foto.push(k); }
      }
      async function corsa(r) {
        const q = figlio(r, "rPr"), rs = val(figlio(q, "rStyle")), pr = (n) => { const a = figlio(q, n); return a || (rs && rPr(rs, n)) || rPr(st, n); }, f = { b: acceso(pr("b")) || false, i: acceso(pr("i")) || false, u: !!pr("u") && val(pr("u")) !== "none" }, dim = Number(val(pr("sz"))) || dimB, v = acceso(pr("vanish"));
        for (const x of figli(r)) { const t = x.localName;
          if (t === "fldChar") { const c = att(x, "fldCharType"); campo = c === "begin" ? campo + 1 : c === "separate" ? campo : Math.max(0, campo - 1); }
          else if (t === "t" && !v) o.pezzi.push(Object.assign({ t: x.textContent, dim }, f)); else if (t === "tab") o.pezzi.push(Object.assign({ t: "\t", dim }, f)); else if (t === "noBreakHyphen") o.pezzi.push(Object.assign({ t: "-", dim }, f)); else if (t === "sym") o.pezzi.push(Object.assign({ t: "•", dim }, f));
          else if (t === "br" || t === "cr") { if (att(x, "type") === "page") { if (o.pezzi.some(y => y.t.trim())) o.saltoDopo = true; else o.salto = true; } else o.pezzi.push({ t: "\n", dim }); } else if (t === "footnoteReference") { const n = NOTE[att(x, "id")]; if (n) o.pezzi.push({ t: " (nota: " + n + ")", dim }); }
          else if (t === "drawing" || t === "pict" || t === "object") await disegno(x); else if (t === "AlternateContent") { const c = figlio(x, "Choice") || figlio(x, "Fallback"); for (const y of figli(c)) if (/^(drawing|pict)$/.test(y.localName)) await disegno(y); } }
      }
      await giro(p); if (figlio(pp, "pageBreakBefore") && acceso(figlio(pp, "pageBreakBefore"))) o.salto = true; if (figlio(pp, "sectPr")) o.saltoDopo = true;
      o.testo = o.pezzi.map(x => x.t).join("").replace(/[ \t\u00a0]+/g, " ").trim(); const V = o.pezzi.filter(x => x.t.trim()); o.b = !!V.length && V.every(x => x.b); o.i = !!V.length && V.every(x => x.i); o.dim = V.reduce((m, x) => Math.max(m, x.dim || 0), 0); o.centro = val(figlio(pp, "jc") || pPr(st, "jc")) === "center";
      const ol = figlio(pp, "outlineLvl") || pPr(st, "outlineLvl"), nm = sale(st, s => { const m = s.nome.match(/^(?:heading|titolo|intestazione) (\d)$/); return m ? Number(m[1]) : null; }); o.liv = nm || (ol && Number(val(ol)) < 9 ? Number(val(ol)) + 1 : 0);
      const np = figlio(pp, "numPr") || pPr(st, "numPr"), ni = val(figlio(np, "numId")), il = val(figlio(np, "ilvl")) || "0"; if (np && ni && ni !== "0") o.el = { l: Number(il), t: /^(bullet|none)$/.test((NU[ni] || {})[il] || "bullet") ? "ul" : "ol", id: ni };
      const sh = figlio(pp, "shd") || pPr(st, "shd"), bo = figlio(pp, "pBdr") || pPr(st, "pBdr"), fl = sh && att(sh, "fill"); o.riq = (fl && !/^(auto|ffffff)$/i.test(fl)) || (!!bo && figli(bo).filter(x => !/^(nil|none)$/.test(val(x) || "")).length >= 2) || /quote|citazione/.test(o.nome) || (o.icona && o.testo.length > 20);
      o.indice = /^(toc|sommario|indice) ?\d/.test(o.nome); return o;
    }
    const inline = (P, no) => { let h = ""; const q = []; P.forEach(x => { const u = q[q.length - 1], f = no ? {} : x; if (u && !!u.b === !!f.b && !!u.i === !!f.i && !!u.u === !!f.u) u.t += x.t; else q.push({ t: x.t, b: f.b, i: f.i, u: f.u }); }); q.forEach(x => { if (!x.t) return; let a = esc(x.t.replace(/[\t\u00a0]+/g, " ").replace(/ {2,}/g, " ")).replace(/\n/g, "<br>"); if (x.t.trim()) { if (x.u) a = "<u>" + a + "</u>"; if (x.i) a = "<i>" + a + "</i>"; if (x.b) a = "<b>" + a + "</b>"; } h += a; }); return h.replace(/^(\s|<br>)+|(\s|<br>)+$/g, ""); };
    async function tabella(t) {
      const R = [], ff = []; for (const r of figli(t, "tr").concat(...figli(t, "sdt").map(s => figli(figlio(s, "sdtContent"), "tr")))) { const C = []; for (const c of figli(r).flatMap(x => x.localName === "tc" ? [x] : x.localName === "sdt" ? figli(figlio(x, "sdtContent"), "tc") : [])) { const q = figlio(c, "tcPr"), vm = figlio(q, "vMerge"), sp = Number(val(figlio(q, "gridSpan"))) || 1, L = []; for (const n of [...c.getElementsByTagNameNS("*", "p")]) { const p = await paragrafo(n); ff.push(...p.foto); const h = inline(p.pezzi); if (h) L.push((p.el ? "• " : "") + h); } C.push(vm && val(vm) !== "restart" ? "" : L.join("<br>")); for (let i = 1; i < sp; i++) C.push(""); } R.push(C); }
      return { tipo: "t", R: R.filter(r => r.some(Boolean)), foto: ff, testo: "" };
    }
    const B = []; async function blocchi(n) { for (const x of figli(n)) { const t = x.localName; if (t === "p") B.push(await paragrafo(x)); else if (t === "tbl") B.push(await tabella(x)); else if (t === "sdt") { const g = x.getElementsByTagNameNS("*", "docPartGallery")[0], da = B.length; await blocchi(figlio(x, "sdtContent")); if (g && /table of contents|sommario/i.test(val(g) || "")) B.slice(da).forEach(y => { y.indice = true; }); } else if (/^(ins|customXml|moveTo)$/.test(t)) await blocchi(x); } } await blocchi(corpo);

    /* corpo del testo: la dimensione usata di più */
    const D = {}; B.forEach(x => x.tipo === "p" && x.pezzi.forEach(y => { D[y.dim] = (D[y.dim] || 0) + y.t.length; })); const corpoDim = Number(Object.keys(D).sort((a, b) => D[b] - D[a])[0]) || 21;
    B.forEach(x => {
      if (x.tipo !== "p" || !x.testo || x.indice) return; const m = x.testo.match(NUM), lungo = x.testo.length > 140 || /[;:,.]$/.test(x.testo.replace(/\b(ecc|art|n)\.$/, "")) && !m; if (x.liv) { x.h = x.liv; return; } if (/^(title|titolo)$/.test(x.nome)) { x.h = 1; return; }
      if (!x.b || lungo || x.testo.length > 140 || /\n/.test(x.pezzi.map(y => y.t).join("").trim()) && x.testo.length > 90) return; if (x.dim >= corpoDim + 3 || (m && x.dim > corpoDim) || (m && !x.el && x.dim >= corpoDim && /^\s*\d/.test(x.testo))) x.h = m ? Math.min(3, (m[1].match(/\d+/g) || []).length) : x.dim >= corpoDim + 10 ? 1 : 2;
    });
    /* indice e copertina */
    const tolti = []; let da = 0, k = tutto ? -1 : B.findIndex((x, i) => i < 150 && (x.indice || (x.tipo === "p" && INDICE.test(x.testo))));
    if (k >= 0) {
      let f = k + 1; const auto = B.slice(k, k + 3).some(x => x.indice);
      if (auto) { while (f < B.length && (B[f].indice || !B[f].testo && B[f].tipo === "p" && !B[f].foto.length)) f++; }
      else { const v = B.findIndex((x, i) => i > k && x.testo), pr = v >= 0 ? norma(B[v].testo) : "", j = pr ? B.findIndex((x, i) => i > v && x.tipo === "p" && norma(x.testo) === pr) : -1; if (j > 0) f = j; else { const s = B.findIndex((x, i) => i > k && (x.salto || x.saltoDopo)); f = s > 0 ? s + (B[s].salto ? 0 : 1) : k + 1; } }
      if (B.slice(0, k).some(x => x.testo || x.foto && x.foto.length)) tolti.push("copertina"); tolti.push("indice"); da = f;
    } else if (!tutto) { const h = B.findIndex(x => x.h && !/^(title|titolo)$/.test(x.nome || "")), s = B.findIndex((x, i) => i < 40 && (x.saltoDopo || (x.salto && i > 0))); if (s >= 0 && h >= 0) { const f = s + (B[s].salto && !B[s].saltoDopo ? 0 : 1), pr = B.slice(0, f); if (pr.reduce((n, x) => n + x.testo.length, 0) < 700 && !pr.some(x => x.tipo === "t") && (h >= f || pr.some(x => x.foto && x.foto.length) || pr.every(x => !x.testo || x.centro || x.h))) { da = f; if (pr.some(x => x.testo || x.foto.length)) tolti.push("copertina"); } } }
    /* firma in fondo */
    let a = B.length; for (let i = B.length - 1; !tutto && i > da && i > B.length - 14; i--) if (B[i].tipo === "p" && /^\D{2,40},\s*(addì|lì|li|il)?\s*\d{1,2}[\s\/.°]|\baddì\b/i.test(B[i].testo) && B[i].testo.length < 70) { if (!B.slice(i + 1).some(x => x.h || x.tipo === "t") && B.slice(i).reduce((n, x) => n + x.testo.length, 0) < 320) { a = i; tolti.push("firma"); } break; }
    const L = B.slice(da, a), H = L.filter(x => x.h).map(x => x.h), min = H.length ? Math.min(...H) : 1;
    /* HTML della pagina */
    const out = []; let li = null; const chiudi = () => { li = null; }, fig = (id, d) => '<figure data-f="' + id + '"' + (d ? ' data-d="' + escA(d.slice(0, 200)) + '"' : "") + "></figure>";
    const didascalia = (x) => x && x.tipo === "p" && x.testo && !x.h && x.testo.length < 200 && (/caption|didascalia/.test(x.nome) || (x.centro && x.i) || /^(fig(ura|\.)?|foto|immagine|tavola)\s*\d*\s*[.:–-]/i.test(x.testo)) ? x.testo : "";
    for (let i = 0; i < L.length; i++) { const x = L[i];
      if (x.tipo === "t") { chiudi(); if (x.R.length) { const n = Math.max(...x.R.map(r => r.length)); if (n === 1 && x.R.length === 1) out.push("<blockquote>" + x.R[0][0] + "</blockquote>"); else if (n === 1) x.R.forEach(r => out.push("<p>" + r[0] + "</p>")); else out.push("<table><tbody>" + x.R.map((r, j) => "<tr>" + Array.from({ length: n }, (y, c) => { const g = !j ? "th" : "td", w = r[c] || ""; return "<" + g + ">" + (j ? w : w.replace(/<\/?b>/g, "")) + "</" + g + ">"; }).join("") + "</tr>").join("") + "</tbody></table>"); } for (const f of x.foto) out.push(fig(f)); continue; }
      if (x.testo) {
        if (x.h) { chiudi(); const t = x.h <= min ? "h2" : "h3", h = inline(x.pezzi, true).replace(/<br>/g, " ").replace(tutto ? /^$/ : NUM, ""); if (h) out.push("<" + t + ">" + h + "</" + t + ">"); }
        else { const m = x.testo.match(/^[-–•*·▪►✓]\s*(?=\S)/), el = x.el || (m && !/^-\d/.test(x.testo) ? { l: 0, t: "ul", id: "m" } : null); let h = inline(x.pezzi);
          if (el) { if (!x.el) h = h.replace(/^((?:<[biu]>)*)\s*[-–•*·▪►✓]\s*/, "$1"); if (!li || (li.t !== el.t && !el.l)) { li = { t: el.t, v: [] }; out.push(li); } li.v.push({ l: li.v.length ? el.l : 0, t: el.t, h }); }
          else { chiudi(); if (/^riferiment[oi] normativ[oi]\s*:/i.test(x.testo)) out.push('<p class="rif">' + inline(x.pezzi, true).replace(/^riferiment[oi] normativ[oi]\s*:\s*/i, "") + "</p>"); else if (x.riq) { const u = out[out.length - 1]; if (typeof u === "string" && /^<blockquote>/.test(u) && L[i - 1] && L[i - 1].riq) out[out.length - 1] = u.replace(/<\/blockquote>$/, "<br>" + h + "</blockquote>"); else out.push("<blockquote>" + h + "</blockquote>"); } else out.push("<p>" + h + "</p>"); } }
      } else if (!x.foto.length) chiudi();
      for (const f of x.foto) { chiudi(); const d = f === x.foto[x.foto.length - 1] && !x.testo ? didascalia(L[i + 1]) : ""; out.push(fig(f, d)); if (d) i++; }
      for (const b of x.dopo || []) { chiudi(); out.push("<blockquote>" + inline(b) + "</blockquote>"); }
    }
    const lista = (o) => { const giro = (i, l) => { let h = ""; const t = o.v[i].l > l || !l ? o.v[i].t : o.t; while (i < o.v.length && o.v[i].l >= l) { h += "<li>" + o.v[i].h; i++; if (i < o.v.length && o.v[i].l > l) { const r = giro(i, o.v[i].l); h += r[0]; i = r[1]; } h += "</li>"; } return ["<" + t + ">" + h + "</" + t + ">", i]; }; let h = "", i = 0; while (i < o.v.length) { const r = giro(i, 0); h += r[0]; i = r[1]; } return h; };
    const html = out.map(x => typeof x === "string" ? x : lista(x)).join(""), usate = foto.filter(f => html.includes('"' + f.k + '"')); if (!html.replace(/<[^>]*>/g, "").trim() && !usate.length) throw new Error("In questo documento non ho trovato testo.");
    return { html, foto: usate, saltate, tolti, larghe: L.filter(x => x.tipo === "t" && x.R.some(r => r.length > COLONNE)).length };
  }
  return { leggi };
})();

/* 2.21 – Relazione di progetto scritta come una pagina: titoli, sottotitoli, testo, elenchi, tabelle, note e foto. Stesso file nelle tre app.
   Il testo è HTML semplice, sempre ricostruito da un elenco chiuso di elementi (pulisci). I numeri di capitolo li mette da sé il documento.
   Scrive una persona alla volta: chi apre la pagina la «prende» per due minuti, rinnovati a ogni salvataggio.
   apri(box, o): o = { id, progetto, rel(dati) → archivio, file(id) → { b64, mime }, prepara(file) → foto ridotta, toast, torna(), esporta(),
   2.23: appunti() → appunti del progetto, subito = { file, dove } oppure { appunto }: lavoro da fare appena aperta } */
const RELPAG = (function () {
  let S = null;
  const h = (tag, a, ...k) => { const e = document.createElement(tag); for (const [n, v] of Object.entries(a || {})) { if (v == null || v === false) continue; if (n.startsWith("on")) e[n] = v; else if (n === "class") e.className = v; else e.setAttribute(n, v === true ? "" : v); } k.flat(Infinity).forEach(x => { if (x != null && x !== false && x !== "") e.append(x.nodeType ? x : document.createTextNode(String(x))); }); return e; };
  const TAG = { P: "p", DIV: "p", BR: "br", H1: "h2", H2: "h2", H3: "h3", H4: "h3", B: "b", STRONG: "b", I: "i", EM: "i", U: "u", UL: "ul", OL: "ol", LI: "li", BLOCKQUOTE: "blockquote", TABLE: "table", TBODY: "tbody", THEAD: "tbody", TR: "tr", TD: "td", TH: "th", FIGURE: "figure" };
  const BLK = "p,h2,h3,ul,ol,blockquote,table,figure";
  function pulisci(html) {
    const src = new DOMParser().parseFromString("<body>" + String(html || "") + "</body>", "text/html").body, out = document.createElement("div");
    const giro = (da, a) => da.childNodes.forEach(n => {
      if (n.nodeType === 3) { a.append(document.createTextNode(n.nodeValue)); return; }
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT|SVG|MATH|HEAD|TITLE)$/i.test(n.nodeName)) return;
      let t = TAG[n.nodeName]; if (!t) { giro(n, a); return; }
      if (/^(b|i|u)$/.test(t) && n.closest && n.parentNode.closest("h2,h3")) { giro(n, a); return; }
      const e = document.createElement(t);
      if (t === "figure") { const id = n.getAttribute("data-f") || ""; if (!/^[\w-]{4,80}$/.test(id)) return; e.setAttribute("data-f", id); const d = n.getAttribute("data-d") || ""; if (d) e.setAttribute("data-d", d.slice(0, 200)); a.append(e); return; }
      if (t === "p" && n.classList.contains("rif")) e.className = "rif"; if (t === "table" && n.classList.contains("kv")) e.className = "kv";
      a.append(e); giro(n, e);
    });
    giro(src, out);
    for (let x, g = 0; g++ < 500 && (x = out.querySelector("p ul,p ol,p p,p h2,p h3,p blockquote,p table,p figure,h2 p,h3 p,blockquote p,blockquote ul"));) { const q = x.parentNode.closest("p,h2,h3,blockquote"); q.nodeName === "BLOCKQUOTE" || /^H/.test(q.nodeName) ? x.replaceWith(...x.childNodes, document.createElement("br")) : q.replaceWith(...q.childNodes); }
    const tw = document.createTreeWalker(out, NodeFilter.SHOW_TEXT); while (tw.nextNode()) if (/\u00a0/.test(tw.currentNode.nodeValue)) tw.currentNode.nodeValue = tw.currentNode.nodeValue.replace(/\u00a0/g, " ");
    out.querySelectorAll("td p,th p,td h2,td h3,td ul,td ol,td li,td blockquote").forEach(x => x.replaceWith(...x.childNodes, " ")); out.querySelectorAll("tbody").forEach(x => { if (!x.closest("table")) x.replaceWith(...x.childNodes); });
    let s = null; [...out.childNodes].forEach(n => { if (n.nodeType === 1 && n.matches(BLK)) { s = null; return; } if (n.nodeType === 3 && !n.nodeValue.trim() && !s) { n.remove(); return; } if (!s) { s = document.createElement("p"); n.before(s); } s.append(n); });       // testo sciolto: in un paragrafo
    return out;
  }
  const vuoto = (html) => { const d = pulisci(html); return !d.textContent.trim() && !d.querySelector("figure"); };
  const serie = (ed) => { const c = pulisci(ed.innerHTML); while (c.lastChild && c.lastChild.nodeName === "P" && !c.lastChild.textContent.trim()) c.lastChild.remove(); return c.innerHTML; };
  const IC = { back: '<path d="m15 6-6 6 6 6"/>', punti: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>', num: '<path d="M10 6h10M10 12h10M10 18h10M4 5l1.5-1v5M4 14h2.5L4 18h2.5"/>', tab: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M3.5 10h17M3.5 14.5h17M10 5v14"/>', foto: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="m4 17 5-4 4 3 3-2 4 3"/>', nota: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.01"/>', legge: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.5 6h5zM19 7l-2.5 6h5z"/>', scheda: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>', piu: '<path d="M12 5v14M5 12h14"/>', bl: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>', su: '<path d="M12 19V5M6 11l6-6 6 6"/>', giu: '<path d="M12 5v14M6 13l6 6 6-6"/>', cest: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', exp: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>' };
  const ic = (n, s) => { const e = document.createElement("span"); e.className = "prj-i"; e.setAttribute("aria-hidden", "true"); e.innerHTML = `<svg viewBox="0 0 24 24" width="${s || 18}" height="${s || 18}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[n] || ""}</svg>`; return e; };
  const LS = { k: (id) => "rlp_" + id, get(id) { try { return JSON.parse(localStorage.getItem(this.k(id)) || "null"); } catch (e) { return null; } }, set(id, v) { try { v ? localStorage.setItem(this.k(id), JSON.stringify(v)) : localStorage.removeItem(this.k(id)); } catch (e) { } } };
  const btn = (t, cls, fn, a) => h("button", Object.assign({ type: "button", class: "prj-b " + (cls || ""), onclick: fn }, a || {}), t);
  const dt = (t) => String(t || "").slice(0, 16);

  async function apri(box, o) {
    const s = S = { box, o, id: o.id, dev: Math.random().toString(36).slice(2, 12), ver: 0, t: 0, corso: null, sporco: false, mio: false, urls: new Map() };
    box.innerHTML = ""; box.append(h("p", { class: "prj-att" }, h("span", { class: "prj-sp" }), "Apro la relazione…"));
    let r; try { r = await o.rel({ id: s.id, fa: "apri", dev: s.dev }); } catch (e) { if (S !== s) return; box.innerHTML = ""; box.append(btn([ic("back"), "Progetto"], "tr", o.torna), h("p", { class: "prj-att" }, o.dire ? o.dire(e) : e.message)); return; }
    if (S !== s || !box.isConnected) return; s.r = r; s.ver = r.ver; s.mio = r.scrivo; s.testo = r.testo || "";
    const z = s.mio && LS.get(s.id); if (z && z.testo !== s.testo) { if (z.ver === s.ver) { s.testo = z.testo; s.sporco = true; } else s.bozza = z.testo; } else if (z) LS.set(s.id, null);
    disegna(s); if (s.sporco) dopo(s, 300);
    const w = o.subito; if (w) { if (!s.mio) o.toast(r.occupata ? "In questo momento scrive " + r.occupata + ": riprova tra due minuti." : "Puoi solo leggere questa relazione.", "warn"); else if (s.bozza) o.toast("Prima scegli che cosa fare della versione non salvata, poi riprova.", "warn"); else if (w.file) await importa(s, w.file, w.dove); else if (w.appunto) await daAppunto(s, w.appunto, true); }
  }
  function disegna(s) {
    const { box, o, r } = s, p = o.progetto; box.innerHTML = ""; const zero = vuoto(s.testo);
    const st = s.st = h("span", { class: "rlp-st", role: "status" }, s.mio ? (s.sporco ? "Modifiche da salvare…" : s.ver ? "Salvata" : "") : "Sola lettura");
    box.append(h("div", { class: "rlp-t" }, btn([ic("back"), "Progetto"], "tr", o.torna, { id: "rlp-torna" }), st, o.anteprima ? btn(["Anteprima PDF"], "", e => fuoriDi(e, o.anteprima), { id: "rlp-ant", disabled: zero }) : null, o.esporta ? btn([ic("exp", 16), "Crea Word e PDF"], "", e => fuoriDi(e, o.esporta), { id: "rlp-exp", disabled: zero }) : null));
    async function fuoriDi(e, fa) { const b = e.currentTarget; b.disabled = true; try { if (await salva(s)) await fa(s.ed ? serie(s.ed) : s.testo); } catch (x) { o.toast(x.message, "warn"); } finally { b.disabled = false; } }
    if (r.occupata) box.append(h("div", { class: "prj-call sc" }, h("span", { class: "prj-e", "aria-hidden": "true" }, "✍️"), h("div", {}, h("small", {}, "In questo momento scrive " + r.occupata), h("b", {}, "Puoi leggere la relazione"), h("span", {}, "Si libera due minuti dopo l'ultima modifica.")), btn("Riprova", "", () => apri(box, o))));
    if (s.bozza) box.append(h("div", { class: "prj-call de" }, h("span", { class: "prj-e", "aria-hidden": "true" }, "📄"), h("div", {}, h("small", {}, "Su questo dispositivo c'è una versione non salvata"), h("b", {}, "Nel frattempo la relazione è cambiata"), h("span", {}, "Puoi aggiungere il tuo testo in fondo e poi sistemarlo.")), btn("Aggiungi in fondo", "pri", () => { s.testo += "<h2>Testo da rivedere</h2>" + s.bozza; s.bozza = null; s.sporco = true; disegna(s); dopo(s, 100); }), btn("Scarta", "", () => { s.bozza = null; LS.set(s.id, null); disegna(s); })));
    if (zero && s.mio && !s.iniziata) { box.append(inizio(s)); return; }
    const ed = s.ed = h("div", { class: "rlp-ed", id: "rlp-ed", contenteditable: s.mio ? "true" : "false", role: "textbox", "aria-multiline": "true", "aria-label": "Testo della relazione", "data-ph": s.mio ? "Scrivi qui, oppure premi «/» per scegliere che cosa aggiungere" : "Relazione ancora vuota", spellcheck: "true" });
    ed.append(...pulisci(s.testo).childNodes); if (s.mio && !ed.firstChild) ed.append(h("p", {}, h("br")));
    const fi = s.fi = h("input", { type: "file", accept: "image/*", multiple: true, hidden: true, onchange: () => { foto(s, [...fi.files]); fi.value = ""; } });
    const man = s.man = h("div", { class: "rlp-m", hidden: true }, h("button", { type: "button", "aria-label": "Aggiungi qui sotto", title: "Aggiungi", onmousedown: e => e.preventDefault(), onclick: e => { const b = s.cor; if (!b) return; const q = b.nodeName === "P" && !b.textContent.trim() && !b.querySelector("img") ? b : nuovoDopo(b); cur(q); menu(s, e.currentTarget); } }, ic("piu", 17)), h("button", { type: "button", "aria-label": "Sposta, trasforma o elimina", title: "Sposta, trasforma o elimina", onmousedown: e => e.preventDefault(), onclick: e => menuBlocco(s, e.currentTarget) }, ic("bl", 17)));
    if (s.mio) box.append(barra(s));
    box.append(h("article", { class: "prj-pg rlp-pg" }, h("p", { class: "rlp-so" }, "Relazione di progetto · " + p.id), h("h1", {}, p.titolo), r.da ? h("p", { class: "prj-so" }, "Ultima modifica: " + r.da + ", " + dt(r.t)) : null, h("div", { class: "rlp-w" }, man, ed), fi));
    figure(s); if (s.mio) { eventi(s); if (s.iniziata) { cur(ed.lastElementChild); s.iniziata = 0; } }
  }
  /* ---------------- pagina vuota: quattro modi per cominciare */
  function inizio(s) {
    const via = (html) => { s.testo = html; s.iniziata = 1; if (html) s.sporco = true; disegna(s); if (html) dopo(s, 200); };
    const v = (e, t, x, fn, id) => h("button", { type: "button", class: "rlp-c", id, onclick: fn }, h("span", { class: "prj-e", "aria-hidden": "true" }, e), h("b", {}, t), h("small", {}, x));
    const imp = h("input", { type: "file", id: "rlp-if", accept: ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document", hidden: true, onchange: () => { const f = imp.files[0]; imp.value = ""; if (f) importa(s, f, "sostituisci"); } });
    return h("article", { class: "prj-pg rlp-pg" }, h("h1", {}, "Relazione di progetto"), h("p", { class: "prj-so" }, "Si scrive come una pagina: titoli, sottotitoli, testo, tabelle e foto. Poi diventa un documento Word e PDF sul modello Relazione."),
      h("div", { class: "rlp-cc" }, v("📋", "Parti dalla scheda", "Titoli e testi già scritti nella scheda, da completare e correggere", () => via(RELPROG.htmlScheda(s.o.progetto)), "rlp-i1"), v("🧭", "Parti dalla traccia", "I capitoli del modello Relazione, vuoti", () => via(TRACCIA), "rlp-i2"), v("📄", "Pagina bianca", "Decidi tu i titoli", () => via(""), "rlp-i3"), v("📥", "Importa un documento Word", "Una relazione già scritta: titoli, testo, tabelle e foto", () => imp.click(), "rlp-i4")), imp);
  }
  const TRACCIA = ["<h2>Premessa e obiettivi</h2><p><br></p>", "<h2>Quadro di riferimento</h2><h3>Stato attuale</h3><p><br></p><h3>Normativa applicabile</h3><p><br></p>", "<h2>Proposta operativa</h2><p><br></p>", "<h2>Riferimenti normativi</h2><p class=\"rif\"><br></p>"].join("");

  /* ---------------- blocchi */
  const cur = (e, fine) => { if (!e) return; const ed = e.closest("[contenteditable=true]"); if (ed) ed.focus({ preventScroll: true }); const q = e.nodeName === "TABLE" ? e.querySelector("td,th") : e, g = document.createRange(); g.selectNodeContents(q); g.collapse(!fine); const z = getSelection(); z.removeAllRanges(); z.addRange(g); };
  const nodo = (s) => { let n = getSelection().anchorNode; if (n && n.nodeType === 3) n = n.parentNode; return n && s.ed.contains(n) ? n : null; };
  const blocco = (s) => { let n = nodo(s); if (!n) return null; if (n === s.ed) return s.ed.childNodes[Math.min(getSelection().anchorOffset, s.ed.childNodes.length - 1)] || null; while (n.parentNode !== s.ed) n = n.parentNode; return n; };
  const nuovoDopo = (b) => { const p = h("p", {}, h("br")); b.after(p); return p; };
  /* cambia il tipo del blocco senza execCommand: i browser annidano gli elenchi dentro i paragrafi */
  const tieni = (fn) => { const g = getSelection(), a = g.anchorNode, o = g.anchorOffset; const alt = fn(); if (a && a.isConnected && (a.nodeType === 3 || a.childNodes.length)) g.collapse(a, Math.min(o, a.nodeType === 3 ? a.length : a.childNodes.length)); else if (alt) cur(alt, true); };
  const cambiaTag = (e, t) => { const n = document.createElement(t); n.append(...e.childNodes); e.replaceWith(n); return n; };
  /* una voce esce dal suo elenco e diventa un paragrafo */
  function fuori(s, li) { let l = li.parentNode; while (l.parentNode !== s.ed) { const su = l.parentNode; if (su.nodeName === "LI") { su.after(li); if (!l.children.length) l.remove(); l = su.parentNode; } else break; } const dopo = document.createElement(l.nodeName), p = document.createElement("p"); while (li.nextSibling) dopo.append(li.nextSibling); l.after(p); p.append(...[...li.childNodes].filter(x => !/^(UL|OL)$/.test(x.nodeName))); [...li.children].filter(x => /^(UL|OL)$/.test(x.nodeName)).reverse().forEach(x => p.after(x)); li.remove(); if (dopo.childNodes.length) p.after(dopo); if (!l.children.length) l.remove(); if (!p.childNodes.length) p.append(document.createElement("br")); return p; }
  function trasforma(s, t) {
    s.ed.focus({ preventScroll: true }); let b = blocco(s) || s.ed.lastElementChild; if (!b) { b = h("p", {}, h("br")); s.ed.append(b); cur(b); } if (/^(TABLE|FIGURE)$/.test(b.nodeName)) { b = nuovoDopo(b); cur(b); }
    const n = nodo(s), li = n && n.closest("li"), L = t === "ul" || t === "ol";
    tieni(() => {
      if (li) { const l = li.parentNode; if (L && l.nodeName !== t.toUpperCase()) return cambiaTag(l, t); b = fuori(s, li); if (L) return b; }
      if (L) { const u = document.createElement(t), v = cambiaTag(b, "li"); v.before(u); u.append(v); for (const [q, f] of [[u.previousElementSibling, 1], [u.nextElementSibling, 0]]) if (q && q.nodeName === u.nodeName) { f ? u.prepend(...q.childNodes) : u.append(...q.childNodes); q.remove(); } return v; }
      const v = cambiaTag(b, t === "rif" ? "p" : t); if (t === "rif") v.className = "rif"; if (/^h/.test(t)) v.querySelectorAll("b,i,u").forEach(x => x.replaceWith(...x.childNodes)); return v; });
    cambia(s);
  }
  function inserisci(s, nodi) { let b = blocco(s) || s.ed.lastElementChild; nodi.forEach(n => { b.after(n); b = n; }); const z = b.nextElementSibling || nuovoDopo(b), a = nodi[0].previousElementSibling; if (a && a.nodeName === "P" && !a.textContent.trim()) a.remove(); cambia(s); return z; }
  function tabella(s) { const t = h("table", {}, h("tbody", {}, h("tr", {}, ["Voce", "Descrizione", "Note"].map(x => h("th", {}, x))), [0, 1].map(() => h("tr", {}, [0, 1, 2].map(() => h("td", {}, h("br"))))))); inserisci(s, [t]); cur(t.querySelector("td")); posiz(s); }
  function tabAz(s, c) {
    const n = nodo(s), td = n && n.closest("td,th"), t = td && td.closest("table"); if (!t) return; const R = [...t.rows], ri = td.parentNode.rowIndex, ci = td.cellIndex, vuota = (th) => h(th ? "th" : "td", {}, h("br"));
    if (c === "r+") { const r = h("tr", {}, [...R[ri].cells].map(() => vuota(false))); R[ri].after(r); cur(r.cells[0]); } else if (c === "c+") { if (R[0].cells.length >= 6) { s.o.toast("Al massimo 6 colonne: di più non si leggono sul foglio.", "warn"); return; } R.forEach(r => r.cells[ci].after(vuota(r.cells[ci].nodeName === "TH"))); }
    else if (c === "r-") { if (R.length < 2) t.replaceWith(h("p", {}, h("br"))); else { R[ri].remove(); cur((R[ri + 1] || R[ri - 1]).cells[0]); } } else if (c === "c-") { if (R[0].cells.length < 2) t.replaceWith(h("p", {}, h("br"))); else R.forEach(r => r.cells[ci] && r.cells[ci].remove()); }
    cambia(s);
  }
  function sposta(s, v) { const b = s.cor || blocco(s); if (!b) return; const a = v < 0 ? b.previousElementSibling : b.nextElementSibling; if (!a) return; v < 0 ? a.before(b) : a.after(b); cambia(s); posiz(s); b.scrollIntoView({ block: "nearest" }); }
  function togli(s) { const b = s.cor || blocco(s); if (!b) return; const z = b.nextElementSibling || b.previousElementSibling; b.remove(); if (!s.ed.firstChild) s.ed.append(h("p", {}, h("br"))); cur(z && z.isConnected ? z : s.ed.firstChild); s.cor = null; cambia(s); posiz(s); }

  /* ---------------- menu: «/», «+» e blocco */
  const VOCI = [["h2", "T", "Titolo", "Capitolo numerato"], ["h3", "t", "Sottotitolo", "Paragrafo numerato"], ["p", "¶", "Testo", ""], ["ul", "punti", "Elenco", ""], ["ol", "num", "Elenco numerato", ""], ["tab", "tab", "Tabella", ""], ["foto", "foto", "Foto", "Con la didascalia"], ["blockquote", "nota", "Nota in evidenza", ""], ["rif", "legge", "Riferimento normativo", "In corsivo, con gli estremi"], ["scheda", "scheda", "Dalla scheda", "Testi, attività, decisioni e foto del diario"], ["appunti", "nota", "Dagli appunti", "Quelli collegati al progetto"]];
  const seg = (i) => i.length < 2 ? h("span", { class: "rlp-l", "aria-hidden": "true" }, i) : ic(i, 18);
  const chiudiMenu = () => document.querySelectorAll(".rlp-mn").forEach(x => x.via ? x.via() : x.remove());
  function apriMenu(s, anc, voci) {
    chiudiMenu(); const g = getSelection(), punto = g.rangeCount ? g.getRangeAt(0).cloneRange() : null;
    const m = h("div", { class: "prj rlp-mn", role: "menu" }, voci.map(v => h("button", { type: "button", role: "menuitem", "data-m": v.k, onmousedown: e => e.preventDefault(), onclick: () => { via(); if (punto && s.ed.contains(punto.startContainer)) { s.ed.focus({ preventScroll: true }); g.removeAllRanges(); g.addRange(punto); } v.fn(); } }, seg(v.i), h("span", {}, h("b", {}, v.t), v.s ? h("small", {}, v.s) : null)))); document.body.append(m);
    const r = anc.getBoundingClientRect(), H = m.offsetHeight; m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + "px"; m.style.top = (r.bottom + H + 8 > innerHeight ? Math.max(8, r.top - H - 4) : r.bottom + 4) + "px";
    const B = [...m.children]; let i = 0; const acc = () => B.forEach((b, k) => b.classList.toggle("on", k === i)); acc();
    const tasto = (e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); i = (i + (e.key === "ArrowDown" ? 1 : B.length - 1)) % B.length; acc(); B[i].scrollIntoView({ block: "nearest" }); } else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); B[i].click(); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); via(); } else if (e.key.length === 1 || e.key === "Backspace") via(); };
    const fuori = (e) => { if (!m.contains(e.target)) via(); }, via = m.via = () => { m.remove(); document.removeEventListener("keydown", tasto, true); document.removeEventListener("pointerdown", fuori, true); }; document.addEventListener("keydown", tasto, true); setTimeout(() => document.addEventListener("pointerdown", fuori, true), 0);
  }
  const fai = (s, k) => k === "tab" ? tabella(s) : k === "foto" ? (s.pf = blocco(s), s.fi.click()) : k === "scheda" ? dallaScheda(s) : k === "appunti" ? dagliAppunti(s) : trasforma(s, k);
  const menu = (s, anc, prima) => apriMenu(s, anc, VOCI.map(([k, i, t, x]) => ({ k, i, t, s: x, fn: () => { if (prima) prima(); fai(s, k); } })));
  function menuBlocco(s, anc) { const b = s.cor || blocco(s); if (!b) return; s.cor = b; const X = /^(TABLE|FIGURE)$/.test(b.nodeName); apriMenu(s, anc, [{ k: "su", i: "su", t: "Sposta su", fn: () => sposta(s, -1) }, { k: "giu", i: "giu", t: "Sposta giù", fn: () => sposta(s, 1) }, ...(X ? [] : VOCI.filter(v => ["h2", "h3", "p", "ul", "blockquote"].includes(v[0])).map(([k, i, t]) => ({ k, i, t: "Trasforma in " + t.toLowerCase(), fn: () => { if (blocco(s) !== b) cur(b); trasforma(s, k); } }))), { k: "togli", i: "cest", t: "Elimina", fn: () => togli(s) }]); }
  function dallaScheda(s) {
    const C = RELPROG.dati(s.o.progetto, { diario: true }).cap, b = blocco(s), F = s.o.progetto.diario.filter(n => n.file && /^image\//.test(n.file.mime)).reverse(), usate = new Set([...s.ed.querySelectorAll("figure[data-f]")].map(f => f.dataset.f)), V = C.map(c => ({ k: "c" + c.n, i: "scheda", t: c.t, fn: () => { if (b && b.isConnected) cur(b); const d = document.createElement("div"); d.innerHTML = RELPROG.htmlCap(c); inserisci(s, [...pulisci(d.innerHTML).childNodes]); } }));
    const L = F.filter(n => !usate.has(n.file.id)); if (L.length) V.push({ k: "foto", i: "foto", t: L.length === 1 ? "Foto del diario" : "Foto del diario (" + L.length + ")", fn: () => { if (b && b.isConnected) cur(b); inserisci(s, L.map(n => h("figure", { "data-f": n.file.id, "data-d": String(n.testo || "").replace(/\s+/g, " ").slice(0, 160) }))); figure(s); } });
    if (!V.length) { s.o.toast("La scheda è ancora vuota.", "warn"); return; } apriMenu(s, s.ba, V);
  }
  /* 2.23 – appunti del progetto: titolo come sottotitolo, testo e foto. Le foto le copia l'archivio, così restano anche se l'appunto cambia */
  function dagliAppunti(s) {
    const L = s.o.appunti ? s.o.appunti() : [], b = blocco(s); if (!L.length) { s.o.toast("Nel progetto non ci sono ancora appunti: si aggiungono dalla pagina del progetto.", "warn"); return; }
    apriMenu(s, s.ba, L.map(a => ({ k: a.id, i: "nota", t: a.titolo, s: a.autore + (a.usato || s.messi && s.messi.has(a.id) ? " · già nella relazione" : ""), fn: () => { if (b && b.isConnected) cur(b); daAppunto(s, a.id); } })));
  }
  async function daAppunto(s, id, fondo) {
    stato(s, "Aggiungo l'appunto…");
    try {
      const a = (await s.o.rel({ id: s.id, fa: "appunto", dev: s.dev, appunto: id })).appunto; if (S !== s) return;
      const c = pulisci(a.testo), messe = new Set(); c.querySelectorAll("h2,h3").forEach(x => { const p = document.createElement("p"), g = document.createElement("b"); g.append(...x.childNodes); p.append(g); x.replaceWith(p); });
      c.querySelectorAll("figure").forEach(f => { const n = a.mappa[f.getAttribute("data-f")]; if (n) { f.setAttribute("data-f", n); messe.add(n); } else f.remove(); }); Object.values(a.mappa).filter(n => !messe.has(n)).forEach(n => c.append(h("figure", { "data-f": n })));
      metti(s, [h("h3", {}, a.titolo), ...c.childNodes], fondo); (s.messi = s.messi || new Set()).add(id);
      s.o.toast(a.altri.length ? "Appunto aggiunto. " + (a.altri.length === 1 ? "Il file «" + a.altri[0] + "» resta" : "I file " + a.altri.map(x => "«" + x + "»").join(", ") + " restano") + " nell'appunto." : "Appunto aggiunto alla relazione.", "ok");
    } catch (e) { stato(s, s.ver ? "Salvata" : ""); s.o.toast(e.message, "warn"); }
  }
  /* mette i blocchi nel punto in cui si scrive o in fondo; se la pagina è vuota la comincia */
  function metti(s, nodi, fondo) {
    if (!s.ed || !s.ed.isConnected) { const d = document.createElement("div"); d.append(...nodi); s.testo = d.innerHTML; s.iniziata = 1; s.sporco = true; disegna(s); dopo(s, 200); return; }
    if (fondo) { const u = s.ed.lastElementChild; if (u && u.nodeName === "P" && !u.textContent.trim() && !u.querySelector("img")) u.remove(); s.ed.append(...nodi, h("p", {}, h("br"))); cambia(s); } else inserisci(s, nodi);
    figure(s); if (nodi[0].isConnected) { cur(nodi[0], true); nodi[0].scrollIntoView({ block: "center" }); }
  }
  /* 2.23 – importa un documento Word: prima si caricano tutte le foto, poi il testo entra nella pagina. Se qualcosa va storto la relazione resta com'era */
  async function importa(s, file, dove) {
    if (s.imp) return; s.imp = true; const box = s.box, velo = h("div", { class: "rlp-im", role: "status" }, h("span", { class: "prj-sp" }), h("span", {}, "Leggo il documento…")), dire = (t) => { velo.lastChild.textContent = t; }; box.prepend(velo); if (s.ed) s.ed.contentEditable = "false";
    try {
      if (!/\.docx$/i.test(file.name)) throw new Error(/\.pdf$/i.test(file.name) ? "Un PDF non si può trasformare in testo da modificare: importa il documento Word." : "Scegli un documento Word (.docx)."); if (file.size > 40 * 1048576) throw new Error("Il documento è troppo grande: massimo 40 MB.");
      const r = await RELIMP.leggi(await file.arrayBuffer()), M = {}; let ko = r.saltate, perche = ""; if (r.html.length > 262000) throw new Error("La relazione è troppo lunga per la pagina: dividila in due documenti."); if (r.foto.length > 100) throw new Error("Nel documento ci sono " + r.foto.length + " foto: il massimo è 100.");
      for (let i = 0; i < r.foto.length; i++) { const f = r.foto[i]; dire("Carico le foto: " + (i + 1) + " di " + r.foto.length); try { const x = await s.o.prepara(new File([f.bytes], f.name, { type: f.mime })), q = await s.o.rel({ id: s.id, fa: "foto", dev: s.dev, file: x }); M[f.k] = q.foto.id; if (S !== s) return; s.urls.set(q.foto.id, Promise.resolve(URL.createObjectURL(new Blob([Uint8Array.from(atob(x.b64), c => c.charCodeAt(0))], { type: x.mime })))); } catch (e) { if (S !== s) return; ko++; perche = e.message; if (/scrive|chiuso|delegato|limite/i.test(perche)) throw e; } }
      const c = pulisci(r.html); c.querySelectorAll("figure").forEach(f => { const n = M[f.getAttribute("data-f")]; if (n) f.setAttribute("data-f", n); else f.remove(); });
      if (dove === "fondo" && s.ed && s.ed.isConnected) { s.ed.contentEditable = "true"; metti(s, [...c.childNodes], true); } else { clearTimeout(s.t); if (s.corso) await s.corso; if (S !== s) return; s.testo = c.innerHTML; s.sporco = true; s.iniziata = 0; disegna(s); LS.set(s.id, { ver: s.ver, testo: s.testo }); dopo(s, 200); window.scrollTo(0, 0); }
      const t = r.tolti, no = [t.length ? "Non ho importato " + (t.length > 1 ? t.slice(0, -1).join(", ") + " e " + t[t.length - 1] : t[0]) + ": nel documento finale li mette il modello." : "", ko ? (ko === 1 ? "Una foto non si è potuta importare" : ko + " foto non si sono potute importare") + ": aggiungile a mano." : "", r.larghe ? "Ci sono tabelle con più di 6 colonne: controllale nell'anteprima." : ""].filter(Boolean);
      s.o.toast("Relazione importata: rileggila.", "ok"); if (no.length) { const n = h("div", { class: "prj-call sc", id: "rlp-nota" }, h("span", { class: "prj-e", "aria-hidden": "true" }, "📥"), h("div", {}, h("small", {}, "Importata da «" + file.name + "»"), h("span", {}, no.join(" "))), btn("Ho capito", "", () => n.remove())); s.box.querySelector(".rlp-t").after(n); }
    } catch (e) { s.o.toast(e.message, "warn"); } finally { s.imp = false; velo.remove(); if (S === s && s.ed && s.mio) s.ed.contentEditable = "true"; }
  }
  function barra(s) {
    const B = (i, t, fn, cls) => h("button", { type: "button", class: cls || "", title: t, "aria-label": t, onmousedown: e => e.preventDefault(), onclick: fn }, i), cmd = (c) => () => { s.ed.focus({ preventScroll: true }); document.execCommand(c); cambia(s); };
    const b = s.ba = h("div", { class: "rlp-ba", role: "toolbar", "aria-label": "Formato del testo" }, B([ic("piu", 17), "Aggiungi"], "Aggiungi", e => { if (!blocco(s)) cur(s.ed.lastElementChild, true); menu(s, e.currentTarget); }, "l"), h("i"), B("Titolo", "Titolo", () => trasforma(s, "h2"), "l f-h2"), B("Sottotitolo", "Sottotitolo", () => trasforma(s, "h3"), "l f-h3"), B("Testo", "Testo", () => trasforma(s, "p"), "l f-p"), h("i"), B("G", "Grassetto", cmd("bold"), "f-b"), B("C", "Corsivo", cmd("italic"), "f-i"), B("S", "Sottolineato", cmd("underline"), "f-u"), h("i"), B(ic("punti"), "Elenco", () => trasforma(s, "ul")), B(ic("num"), "Elenco numerato", () => trasforma(s, "ol")), B(ic("tab"), "Tabella", () => tabella(s)), B(ic("foto"), "Foto", () => fai(s, "foto")), B([ic("scheda"), "Dalla scheda"], "Dalla scheda", () => dallaScheda(s), "l"), B([ic("nota"), "Dagli appunti"], "Dagli appunti", () => dagliAppunti(s), "l"), h("i"), B(ic("bl"), "Sposta, trasforma o elimina", e => menuBlocco(s, e.currentTarget)));
    s.bt = h("div", { class: "rlp-bt", hidden: true, role: "toolbar", "aria-label": "Tabella" }, [["r+", "+ Riga"], ["c+", "+ Colonna"], ["r-", "Togli riga"], ["c-", "Togli colonna"]].map(([c, t]) => B(t, t, () => tabAz(s, c), "l")));
    return h("div", { class: "rlp-bb" }, b, s.bt);
  }
  /* quale formato è attivo e dove stanno i comandi del blocco */
  function posiz(s) {
    if (!s.ed || !s.ed.isConnected) return; const n = nodo(s), b = n && blocco(s); if (!b || b.nodeType !== 1) { return; } s.cor = b; s.man.hidden = false; s.man.style.top = b.offsetTop + (b.nodeName === "H2" ? 5 : 0) + "px";
    s.bt.hidden = !n.closest("table"); const on = (q, v) => { const x = s.ba.querySelector(q); if (x) x.classList.toggle("on", !!v); }; on(".f-h2", b.nodeName === "H2"); on(".f-h3", b.nodeName === "H3"); on(".f-p", b.nodeName === "P"); try { on(".f-b", b.nodeName[0] !== "H" && document.queryCommandState("bold")); on(".f-i", document.queryCommandState("italic")); on(".f-u", document.queryCommandState("underline")); } catch (e) { }
  }
  function eventi(s) {
    const ed = s.ed; try { document.execCommand("defaultParagraphSeparator", false, "p"); document.execCommand("styleWithCSS", false, false); } catch (e) { }
    s.sel = () => { if (S === s) posiz(s); }; document.addEventListener("selectionchange", s.sel);
    ed.addEventListener("input", (e) => {
      const fg = e.target.closest("figure"); if (fg) { fg.setAttribute("data-d", e.target.value); cambia(s); return; }
      const g = getSelection(), n = g.anchorNode, b = blocco(s);
      if (e.inputType === "insertText" && b && n && n.nodeType === 3) { const pre = b.textContent.slice(0, 4).replace(/\u00a0/g, " ");
        if (e.data === "/" && b.nodeName === "P" && b.textContent === "/") { menu(s, b, () => { b.textContent = ""; b.append(h("br")); cur(b); }); }
        else if (e.data === " " && b.nodeName === "P") { const m = { "# ": "h2", "## ": "h3", "- ": "ul", "* ": "ul", "1. ": "ol", "> ": "blockquote" }[["## ", "1. ", "# ", "- ", "* ", "> "].find(x => pre.startsWith(x) && g.anchorOffset === x.length) || ""]; if (m && !n.previousSibling) { n.nodeValue = n.nodeValue.slice(g.anchorOffset); if (!b.textContent) b.append(h("br")); cur(b); trasforma(s, m); } } }
      if (e.inputType === "insertParagraph") { const q = blocco(s); if (q && /^(H2|H3|BLOCKQUOTE|DIV)$/.test(q.nodeName) && !q.textContent.trim()) tieni(() => { const v = cambiaTag(q, "p"); if (!v.firstChild) v.append(h("br")); return v; }); if (q && q.className === "rif" && !q.textContent.trim()) q.className = ""; }
      cambia(s); });
    ed.addEventListener("keydown", (e) => {
      if (e.target.closest("figure")) return; const n = nodo(s), td = n && n.closest("td,th");
      if (td && e.key === "Tab") { e.preventDefault(); const C = [...td.closest("table").querySelectorAll("td,th")], k = C.indexOf(td) + (e.shiftKey ? -1 : 1); if (k >= C.length) tabAz(s, "r+"); else if (k >= 0) cur(C[k], true); return; }
      if (td && e.key === "Enter") { e.preventDefault(); document.execCommand("insertLineBreak"); return; }
      const b = blocco(s); const li = n && n.closest("li"); if (li && !li.textContent.trim() && !li.querySelector("ul,ol") && (e.key === "Enter" || e.key === "Backspace")) { e.preventDefault(); cur(fuori(s, li)); cambia(s); return; }      // voce vuota: si esce dall'elenco
      if (e.key === "Backspace" && b && /^(H2|H3|BLOCKQUOTE)$/.test(b.nodeName) && !b.textContent.trim()) { e.preventDefault(); trasforma(s, "p"); return; }
      if (e.key === "Enter" && b && b.nodeName === "BLOCKQUOTE" && !e.shiftKey) { e.preventDefault(); cur(nuovoDopo(b)); cambia(s); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); salva(s); } });
    ed.addEventListener("paste", (e) => { if (e.target.closest("figure")) return; const f = [...(e.clipboardData.files || [])].filter(x => /^image\//.test(x.type)); e.preventDefault(); if (f.length) { s.pf = blocco(s); foto(s, f); return; }
      const ht = e.clipboardData.getData("text/html"), tx = e.clipboardData.getData("text/plain"), n = nodo(s); if (ht && !(n && n.closest("td,th,h2,h3,li"))) { const c = pulisci(ht); c.querySelectorAll("figure").forEach(x => x.remove()); document.execCommand("insertHTML", false, c.innerHTML); } else document.execCommand("insertText", false, n && n.closest("td,th,h2,h3") ? tx.replace(/\s+/g, " ") : tx); });
    ed.addEventListener("dragover", e => { if ([...e.dataTransfer.types].includes("Files")) e.preventDefault(); }); ed.addEventListener("drop", e => { e.preventDefault(); const f = [...e.dataTransfer.files].filter(x => /^image\//.test(x.type)); if (f.length) { s.pf = null; foto(s, f); } });
  }

  /* ---------------- foto */
  const url = (s, id) => { if (!s.urls.has(id)) s.urls.set(id, s.o.file(id).then(f => { const b = atob(f.b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return URL.createObjectURL(new Blob([u], { type: f.mime })); }).catch(e => { s.urls.delete(id); throw e; })); return s.urls.get(id); };
  function figure(s) {
    s.ed.querySelectorAll("figure[data-f]").forEach(f => { if (f.dataset.ok) return; f.dataset.ok = "1"; f.contentEditable = "false"; const d = f.getAttribute("data-d") || "", im = h("img", { alt: d || "Foto della relazione" }), at = h("span", { class: "prj-sp" }); f.replaceChildren(at, im, s.mio ? h("input", { type: "text", maxlength: 200, value: d, placeholder: "Didascalia", "aria-label": "Didascalia della foto" }) : d ? h("figcaption", {}, d) : "", s.mio ? h("button", { type: "button", class: "prj-x", "aria-label": "Togli la foto", onclick: () => { f.remove(); if (!s.ed.firstChild) s.ed.append(h("p", {}, h("br"))); cambia(s); } }, "×") : "");
      url(s, f.dataset.f).then(u => { im.src = u; at.remove(); }).catch(() => { at.replaceWith("Foto non disponibile"); }); });
  }
  async function foto(s, L) {
    for (const x of L.slice(0, 10)) { stato(s, "Carico la foto…"); try { const f = await s.o.prepara(x); if (!/^image\//.test(f.mime)) throw new Error("Scegli una foto."); const r = await s.o.rel({ id: s.id, fa: "foto", dev: s.dev, file: f }); if (S !== s) return; s.urls.set(r.foto.id, Promise.resolve(URL.createObjectURL(x))); const g = h("figure", { "data-f": r.foto.id }); if (s.pf && s.pf.isConnected) cur(s.pf); inserisci(s, [g]); s.pf = g; figure(s); } catch (e) { s.o.toast(e.message, "warn"); stato(s, "Salvata"); return; } }
    s.pf = null;
  }

  /* ---------------- salvataggio automatico */
  const stato = (s, t, ko) => { if (s.st) { s.st.textContent = t; s.st.classList.toggle("ko", !!ko); } };
  function cambia(s) { s.sporco = true; s.ed.classList.toggle("vuoto", !s.ed.textContent.trim() && !s.ed.querySelector("figure,table")); LS.set(s.id, { ver: s.ver, testo: serie(s.ed) }); stato(s, "Modifiche da salvare…"); s.box.querySelectorAll("#rlp-exp,#rlp-ant").forEach(x => { x.disabled = false; }); dopo(s, 1500); posiz(s); }
  function dopo(s, ms) { clearTimeout(s.t); s.t = setTimeout(() => salva(s), ms); }
  async function salva(s) {
    clearTimeout(s.t); if (s.corso) await s.corso; if (!s.sporco || !s.mio) return true;
    const testo = s.ed ? serie(s.ed) : s.testo; s.sporco = false; stato(s, "Salvataggio…"); let ok = false;
    s.corso = (async () => { try { const r = await s.o.rel({ id: s.id, fa: "salva", dev: s.dev, ver: s.ver, testo }); s.ver = r.ver; s.testo = testo; ok = true; if (s.sporco) LS.set(s.id, { ver: s.ver, testo: s.ed ? serie(s.ed) : testo }); else LS.set(s.id, null); stato(s, s.sporco ? "Modifiche da salvare…" : "Salvata"); }
      catch (e) { s.sporco = true; LS.set(s.id, { ver: s.ver, testo }); stato(s, "Non salvata: " + e.message, true); if (/cambiata|troppo lunga|chiuso|scrive/.test(e.message)) s.o.toast(e.message, "warn"); else if (S === s) s.t = setTimeout(() => salva(s), 15000); } })();
    await s.corso; s.corso = null; return ok;
  }
  /* si esce dalla pagina: si salva quello che manca e la si lascia libera */
  function chiudi() { const s = S; if (!s) return; S = null; clearTimeout(s.t); chiudiMenu(); if (s.sel) document.removeEventListener("selectionchange", s.sel); if (s.mio) salva(s).then(() => s.o.rel({ id: s.id, fa: "lascia", dev: s.dev })).catch(() => { }); }
  return { apri, chiudi, pulisci, vuoto, aperta: () => !!S };
})();

/* 2.24 – Archivio del progetto: cartelle e file di Google Drive collegati, da sfogliare in una finestra. Stesso file nelle tre app.
   Per essere veloce: l'elenco completo si chiede quando si apre il progetto (prepara), così la finestra si apre già piena e si passa da una cartella
   all'altra senza attese; le miniature arrivano a gruppi, solo quelle in vista; foto e PDF vicini si caricano in anticipo. Tutto resta in memoria, niente sul dispositivo.
   Il programma ospite passa o = { id, archivio, arch(dati) → archivio con chi legge, allega(voce) facoltativo (2.28: usa il file come allegato del progetto), scegli facoltativo (testo: si apre per scegliere un file), file(dati) → archivio con il lasciapassare, toast, dire, pdf(elemento, byte) } */
const PRGARCH = (function () {
  const h = (tag, a, ...k) => { const e = document.createElement(tag); for (const [n, v] of Object.entries(a || {})) { if (v == null || v === false) continue; if (n.startsWith("on")) e[n] = v; else if (n === "class") e.className = v; else e.setAttribute(n, v === true ? "" : v); } k.flat(Infinity).forEach(x => { if (x != null && x !== false && x !== "") e.append(x.nodeType ? x : document.createTextNode(String(x))); }); return e; };
  const G = "application/vnd.google-apps.", CART = G + "folder", DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const IC = { cart: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.500h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', back: '<path d="m15 6-6 6 6 6"/>', next: '<path d="m9 6 6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', cerca: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>', griglia: '<rect x="4" y="4" width="6.500" height="6.500" rx="1"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1"/>', lista: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.500" cy="6" r="1"/><circle cx="4.500" cy="12" r="1"/><circle cx="4.500" cy="18" r="1"/>', agg: '<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>', su: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>', graf: '<path d="M20 11.500 12 19.500a5 5 0 0 1-7-7l8-8a3.500 3.500 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7-7"/>', giu: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', fuori: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>' };
  const ic = (n, s) => { const e = document.createElement("span"); e.className = "prj-i"; e.setAttribute("aria-hidden", "true"); e.innerHTML = `<svg viewBox="0 0 24 24" width="${s || 18}" height="${s || 18}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`; return e; };
  const TIPI = [[/^image\//, "FOTO", "#1f7a4d"], [/pdf$/, "PDF", "#b3261e"], [/wordprocessing|msword|google-apps\.document/, "DOC", "#1d4f8c"], [/spreadsheet|ms-excel|csv/, "XLS", "#256241"], [/presentation|powerpoint/, "PPT", "#a15c00"], [/^video\//, "VIDEO", "#4b2a7b"], [/^audio\//, "AUDIO", "#4b2a7b"], [/shortcut$/, "LINK", "#6a6862"], [/zip|rar|7z/, "ZIP", "#6a6862"], [/^text\//, "TXT", "#45433e"]];
  const tipo = (v) => TIPI.find(t => t[0].test(v.m)) || [0, (v.n.match(/\.(\w{2,4})$/) || [0, "FILE"])[1].toUpperCase(), "#6a6862"], segno = (v) => { const t = tipo(v), e = h("span", { class: "arc-tp", "aria-hidden": "true" }, t[1]); e.style.background = t[2]; return e; };
  const foto = (v) => /^image\//.test(v.m), siVede = (v) => foto(v) || v.m === "application/pdf" || v.m === DOCX || /^text\/(plain|csv|markdown)$/.test(v.m) || new RegExp("^" + G.replace(/\./g, "\\.") + "(document|spreadsheet|presentation|drawing)$").test(v.m);
  const peso = (n) => !n ? "" : n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " KB" : (n / 1048576).toFixed(n < 10485760 ? 1 : 0).replace(".", ",") + " MB", quando = (t) => { const d = new Date(t); return isNaN(d) ? "" : d.toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" }); };
  const byte = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const M = new Map(); let W = null;                                             // M: archivio di ogni progetto aperto in questa sessione; W: finestra aperta

  const stato = (o) => { let s = M.get(o.id); if (!s || s.ver !== o.archivio.ver) { if (s) svuota(s); s = { ver: o.archivio.ver, L: null, mini: new Map(), F: new Map(), corso: null, t: 0 }; M.set(o.id, s); if (M.size > 6) { const k = M.keys().next().value; if (k !== o.id) { svuota(M.get(k)); M.delete(k); } } } s.o = o; return s; };
  const svuota = (s) => s.F.forEach(f => f.then(x => x.url && URL.revokeObjectURL(x.url)).catch(() => { }));
  /* elenco completo: subito la copia dell'archivio, poi quella aggiornata se è più vecchia di un minuto */
  function elenco(s, forza) {
    if (s.corso && !forza) return s.corso;
    const mia = s.corso = (async () => {
      const r = await s.o.arch({ id: s.o.id, fa: "elenco", forza: !!forza }), L = r.voci.map(([i, n, m, d, t, p, l], k) => ({ i, n, m, d, t, p, l, k })), prima = s.L && JSON.stringify(s.L); s.g = r.g; s.tg = Date.now(); s.t = Date.now() - r.eta; s.tagliato = r.tagliato; s.persi = r.persi || []; s.lento = r.lento;
      if (JSON.stringify(L) !== prima) { const v = s.L; s.L = L; if (W && W.s === s) riporta(v); } else if (W && W.s === s) W.piede(); if (!forza && r.eta > 60000) setTimeout(() => elenco(s, true).catch(() => { }), 50); return s; })().finally(() => { if (s.corso === mia) s.corso = null; }); return mia;
  }
  /* chiede un file; se il lasciapassare è scaduto ne prende un altro e riprova una volta */
  async function chiedi(s, d) {
    if (!s.g || Date.now() - s.tg > 28 * 60000) await elenco(s); let r; try { r = await s.o.file(Object.assign({ g: s.g }, d)); } catch (e) { if (!/va aggiornato/.test(e.message)) throw e; await elenco(s, true); r = await s.o.file(Object.assign({ g: s.g }, d)); } return r;
  }
  function prepara(o) { if (!o.archivio || !o.archivio.v.length) return; const s = stato(o); if (!s.L) elenco(s).then(() => { const P = s.L.filter(v => v.p === -1), qui = P.length === 1 && P[0].m === CART ? P[0].k : -1; minia(s, s.L.filter(v => v.p === qui && v.l).slice(0, 18).map(v => v.i)); }).catch(() => { }); }
  const figli = (s, k) => s.L.filter(v => v.p === k).sort((a, b) => (b.m === CART) - (a.m === CART) || a.n.localeCompare(b.n, "it", { numeric: true, sensitivity: "base" }));

  /* miniature: a gruppi, solo quelle che si vedono */
  let coda = new Set(), tm = 0;
  async function minia(s, ids) { ids = ids.filter(i => !s.mini.has(i)); if (!ids.length) return; ids.forEach(i => s.mini.set(i, "")); for (let k = 0; k < ids.length; k += 24) { const q = ids.slice(k, k + 24); chiedi(s, { fa: "mini", ids: q }).then(r => { for (const [i, u] of Object.entries(r.mini)) if (/^data:image\/[\w.+-]+;base64,/.test(u)) { s.mini.set(i, u); if (W && W.s === s) W.box.querySelectorAll('[data-mini="' + i + '"]').forEach(e => metti(e, u)); } }).catch(() => { q.forEach(i => s.mini.delete(i)); }); } }
  const metti = (e, u) => { const im = h("img", { alt: "", src: u }); e.replaceChildren(im); };
  const osserva = (s, radice) => { const oss = new IntersectionObserver(E => { E.forEach(x => { if (x.isIntersecting) { oss.unobserve(x.target); coda.add(x.target.dataset.mini); } }); if (coda.size) { clearTimeout(tm); tm = setTimeout(() => { const q = [...coda]; coda = new Set(); minia(s, q); }, 60); } }, { root: radice, rootMargin: "250px" }); return oss; };

  /* file intero, tenuto in memoria (massimo 14) */
  function intero(s, v) {
    if (s.F.has(v.i)) return s.F.get(v.i); const p = chiedi(s, { fa: "vedi", file: v.i }).then(r => { const b = byte(r.b64); return { b, mime: r.mime, url: /^image\//.test(r.mime) ? URL.createObjectURL(new Blob([b], { type: r.mime })) : "" }; }); s.F.set(v.i, p); p.catch(() => s.F.delete(v.i));
    if (s.F.size > 14) { const k = s.F.keys().next().value; s.F.get(k).then(x => x.url && setTimeout(() => URL.revokeObjectURL(x.url), 5000)).catch(() => { }); s.F.delete(k); } return p;
  }

  /* ---------------- finestra */
  function apri(o) {
    chiudi(); const s = stato(o), prima = document.activeElement; let qui = -1, cerca = "", oss = null, vista = window.innerWidth < 640 ? "lista" : "griglia", aperto = null, giro = 0; try { vista = localStorage.getItem("prj_arc_vista") || vista; } catch (e) { }
    const corpo = h("div", { class: "arc-co", tabindex: "-1" }), br = h("nav", { class: "arc-br", "aria-label": "Cartelle" }), pie = h("p", { class: "arc-pi", role: "status" }), q = h("input", { type: "search", id: "arc-q", placeholder: "Cerca un file", "aria-label": "Cerca un file nell'archivio", oninput: () => { cerca = q.value.trim(); disegna(); } });
    const bv = h("button", { type: "button", class: "prj-x", id: "arc-v", onclick: () => { vista = vista === "lista" ? "griglia" : "lista"; try { localStorage.setItem("prj_arc_vista", vista); } catch (e) { } disegna(); } }), ba = h("button", { type: "button", class: "prj-x", id: "arc-agg", "aria-label": "Aggiorna l'elenco", title: "Aggiorna l'elenco", onclick: async () => { ba.disabled = true; pie.textContent = "Aggiorno…"; try { await elenco(s, true); piede(); } catch (e) { o.toast(o.dire(e), "warn"); piede(); } ba.disabled = false; } }, ic("agg"));
    const fi = h("input", { type: "file", id: "arc-fi", multiple: true, hidden: true, onchange: () => { const F = [...fi.files]; fi.value = ""; carica(F); } }), bc = h("button", { type: "button", class: "prj-b pri arc-up", id: "arc-up", onclick: () => fi.click() }, ic("su", 17), h("span", {}, "Aggiungi file")), ag = () => !!(o.archivio.ag && !o.scegli);
    const barra = h("div", { class: "arc-ba" }, br, h("div", { class: "arc-st" }, h("label", { class: "arc-q" }, ic("cerca", 16), q), bv, ba, ag() ? bc : null, fi)), box = h("div", { class: "prj-dl arc-dl" }, h("div", { class: "prj-dh" }, h("h2", {}, o.scegli || "Archivio del progetto"), h("button", { type: "button", class: "prj-x", "aria-label": "Chiudi", onclick: () => via() }, ic("x", 20))), barra, corpo, pie);
    if (ag()) { box.addEventListener("dragover", e => { if (![...e.dataTransfer.types].includes("Files")) return; e.preventDefault(); corpo.classList.toggle("arc-dr", dove() >= 0); }); box.addEventListener("dragleave", e => { if (!box.contains(e.relatedTarget)) corpo.classList.remove("arc-dr"); }); box.addEventListener("drop", e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); corpo.classList.remove("arc-dr"); carica([...e.dataTransfer.files]); }); }
    const ov = h("div", { class: "prj prj-ov arc-ov", role: "dialog", "aria-modal": "true", "aria-label": "Archivio del progetto", onclick: e => { if (e.target === ov) via(); } }, box);
    const tasto = (e) => { if (e.key === "Escape") { e.stopPropagation(); aperto ? torna() : via(); } else if (aperto && (e.key === "ArrowRight" || e.key === "ArrowLeft") && e.target.nodeName !== "INPUT") { e.preventDefault(); scorri(e.key === "ArrowRight" ? 1 : -1); } };
    const via = ov.via = () => { if (oss) oss.disconnect(); giro++; ov.remove(); document.removeEventListener("keydown", tasto, true); if (W && W.ov === ov) W = null; if (prima && prima.isConnected) prima.focus({ preventScroll: true }); };
    const piede = () => { const F = (s.L || []).filter(v => v.m !== CART).length, m = Math.max(0, Math.round((Date.now() - s.t) / 60000)); pie.textContent = !s.L ? "" : F + (F === 1 ? " file" : " file") + " · aggiornato " + (m < 1 ? "adesso" : m === 1 ? "un minuto fa" : m + " minuti fa") + (s.tagliato ? " · sono troppi: qui se ne vede solo una parte" : ""); };
    const radici = () => figli(s, -1), sola = () => { const R = radici(); return R.length === 1 && R[0].m === CART ? R[0] : null; }, vai = (k) => { qui = k; cerca = q.value = ""; aperto = null; disegna(); corpo.scrollTop = 0; };
    const percorso = (k) => { const P = []; for (let v = s.L[k]; v; v = s.L[v.p]) P.unshift(v); return P; };
    /* 2.28 file nuovi: vanno nella cartella aperta, uno alla volta; un doppione prende «(2)», non si sovrascrive nulla */
    const dove = () => !aperto && !cerca && s.L && qui >= 0 && s.L[qui] && s.L[qui].m === CART ? qui : -1;
    let inCorso = false;
    async function carica(F) {
      if (!F.length || inCorso) return; const k = dove(); if (k < 0) { o.toast(s.L ? "Apri prima la cartella dove metterli." : "Aspetta che si apra l'elenco.", "warn"); return; }
      const cart = s.L[k], no = []; let ok = 0; inCorso = true; bc.disabled = true; bc.classList.add("occ");
      for (let i = 0; i < F.length; i++) { const f = F[i]; pie.textContent = "Aggiungo " + (F.length > 1 ? (i + 1) + " di " + F.length + ": " : "") + f.name + "…";
        try { if (f.size > 15 * 1048576) throw new Error("«" + f.name + "» supera i 15 MB: mettilo da Google Drive."); if (!f.size) throw new Error("«" + f.name + "» è vuoto.");
          const b64 = await new Promise((si, ko) => { const r = new FileReader(); r.onload = () => si(String(r.result).split(",")[1]); r.onerror = () => ko(new Error("«" + f.name + "» non si legge.")); r.readAsDataURL(f); }), d = { id: o.id, fa: "carica", cartella: cart.i, token: (crypto.randomUUID ? crypto.randomUUID() : Date.now() + "x" + Math.random()), file: { name: f.name, b64 } };
          try { await o.arch(d); } catch (e) { if (!/rete|connessione|tempo|risponde/i.test(e.message)) throw e; await new Promise(r => setTimeout(r, 1500)); await o.arch(d); } ok++; }
        catch (e) { no.push(o.dire(e)); } }
      inCorso = false; bc.disabled = false; bc.classList.remove("occ"); if (ok) try { await elenco(s, true); } catch (e) { } piede();
      if (ok) o.toast(ok === 1 ? "File aggiunto in «" + cart.n + "»." : ok + " file aggiunti in «" + cart.n + "».", "ok"); if (no.length) { const L = h("p", { class: "prj-al arc-er", role: "alert" }, no.join(" ")); corpo.querySelectorAll(".arc-er").forEach(e => e.remove()); corpo.prepend(L); corpo.scrollTop = 0; }
    }
    function disegna() {
      if (oss) oss.disconnect(); giro++; box.classList.remove("arc-vd"); bv.replaceChildren(ic(vista === "lista" ? "griglia" : "lista")); bv.title = vista === "lista" ? "Vedi le miniature grandi" : "Vedi come elenco"; bv.setAttribute("aria-label", bv.title);
      if (!s.L) { corpo.replaceChildren(h("div", { class: "arc-gr" }, Array.from({ length: 8 }, () => h("div", { class: "arc-sk" })))); return; }
      const rad = sola(); if (qui === -1 && rad) qui = rad.k; const P = qui >= 0 ? percorso(qui) : []; br.replaceChildren(...(rad ? [] : [passo("Tutto", -1, qui === -1)]), ...P.flatMap((v, i) => [i || !rad ? ic("next", 13) : "", passo(v.n, v.k, i === P.length - 1)]).filter(Boolean));
      const Q = cerca ? cerca.toLowerCase().split(/\s+/) : null, V = Q ? s.L.filter(v => v.p !== -1 || v.m !== CART).filter(v => Q.every(x => v.n.toLowerCase().includes(x))).sort((a, b) => a.n.localeCompare(b.n, "it", { numeric: true })).slice(0, 300) : figli(s, qui); s.V = V.filter(v => v.m !== CART);
      oss = osserva(s, corpo); const giu = vista === "lista", el = V.map(v => voce(v, giu, Q));
      corpo.replaceChildren(...(s.persi.length && qui === (rad ? rad.k : -1) ? [h("p", { class: "prj-al" }, "Non si apre più: " + s.persi.join(", ") + ". Il collegamento va controllato.")] : []), V.length ? h("div", { class: giu ? "arc-li" : "arc-gr", role: "list" }, el) : h("p", { class: "prj-no arc-vu" }, Q ? "Nessun file con questo nome." : s.persi.length && !s.L.length ? "" : ag() ? "Questa cartella è vuota: aggiungi il primo file." : "Questa cartella è vuota.")); bc.disabled = inCorso || dove() < 0; bc.title = dove() < 0 ? "Apri prima la cartella dove metterli" : "Aggiungi file in «" + s.L[qui].n + "»"; el.forEach(e => { const m = e.querySelector("[data-mini]"); if (m && !m.querySelector("img")) oss.observe(m); }); piede();
    }
    const passo = (n, k, ult) => h("button", { type: "button", "aria-current": ult ? "page" : null, onclick: () => vai(k) }, n);
    function voce(v, giu, Q) {
      const c = v.m === CART, u = s.mini.get(v.i), m = h("span", { class: "arc-mi", "data-mini": !c && v.l ? v.i : null }, c ? ic("cart", giu ? 24 : 46) : segno(v)); if (u) metti(m, u); const n = c ? s.L.filter(x => x.p === v.k).length : 0, dove = Q && v.p >= 0 ? s.L[v.p].n : "";
      return h("button", { type: "button", role: "listitem", class: "arc-vo" + (c ? " c" : ""), title: v.n, "data-f": v.i, onclick: () => c ? vai(v.k) : vedi(v) }, m, h("span", { class: "arc-tx" }, h("b", {}, v.n), h("small", {}, c ? (n ? n + (n === 1 ? " elemento" : " elementi") : "Vuota") : [dove, peso(v.d), quando(v.t)].filter(Boolean).join(" · "))), giu && !c ? segno(v) : null);
    }
    /* ---------------- un file */
    const torna = () => { const f = aperto; aperto = null; disegna(); const e = f && corpo.querySelector('[data-f="' + f.i + '"]'); if (e) { e.scrollIntoView({ block: "nearest" }); e.focus({ preventScroll: true }); } }, scorri = (d) => { const i = s.V.findIndex(x => x.i === aperto.i), n = s.V[i + d]; if (n) vedi(n); };
    function vedi(v) {
      aperto = v; const g = ++giro; if (oss) oss.disconnect(); box.classList.add("arc-vd"); const i = s.V.findIndex(x => x.i === v.i), u = s.mini.get(v.i), sc = s.o.archivio.sc, zona = h("div", { class: "arc-zo" + (foto(v) ? " f" : "") }), P = (d, t) => h("button", { type: "button", class: "prj-x", "aria-label": t, title: t, disabled: !s.V[i + d], onclick: () => scorri(d) }, ic(d < 0 ? "back" : "next", 20));
      const lk = v.m.indexOf(G) === 0 ? "https://drive.google.com/open?id=" : "https://drive.google.com/file/d/", sg = h("button", { type: "button", class: "prj-b", id: "arc-sc", onclick: () => scarica(v, sg) }, ic("giu", 16), h("span", {}, v.m.indexOf(G) === 0 ? "Scarica PDF" : "Scarica"));
      corpo.replaceChildren(h("div", { class: "arc-te" }, h("button", { type: "button", class: "prj-b tr", id: "arc-torna", onclick: torna }, ic("back"), "File"), h("b", { title: v.n }, v.n), h("span", {}, P(-1, "File precedente"), P(1, "File successivo"))), zona, sc || o.allega ? h("div", { class: "arc-az" }, o.allega && !/shortcut$/.test(v.m) ? h("button", { type: "button", class: "prj-b pri", id: "arc-al", onclick: () => { via(); o.allega(v); } }, ic("graf", 16), h("span", {}, o.scegli ? "Usa questo file" : "Allega al progetto")) : null, !sc ? null : /shortcut$/.test(v.m) ? null : sg, !sc ? null : h("a", { class: "prj-b", href: lk + v.i + (v.m.indexOf(G) === 0 ? "" : "/view"), target: "_blank", rel: "noopener" }, ic("fuori", 16), h("span", {}, "Apri in Drive"))) : "");
      if (u) zona.append(h("img", { class: "arc-pr", src: u, alt: "" })); pie.textContent = [peso(v.d), quando(v.t)].filter(Boolean).join(" · ");
      if (!siVede(v)) { zona.classList.add("no"); if (!u) zona.append(segno(v)); zona.append(h("p", {}, /shortcut$/.test(v.m) ? "È una scorciatoia: si apre solo da Google Drive." : "Questo tipo di file non si può vedere qui." + (sc ? " Scaricalo o aprilo in Drive." : " Chiedi al Referente del Tavolo."))); return; }
      const at = h("span", { class: "arc-at", role: "status" }, h("span", { class: "prj-sp" }), foto(v) ? "" : "Apro il documento…"); zona.append(at);
      intero(s, v).then(async x => {
        if (g !== giro) return; if (x.url) { const im = h("img", { alt: v.n, src: x.url }); await im.decode().catch(() => { }); if (g === giro) zona.replaceChildren(im); }
        else if (x.mime === "application/pdf") { const d = h("div", { class: "prj-pv arc-pv", tabindex: "0", "aria-label": v.n }); await o.pdf(d, x.b.slice(), () => { if (g === giro) { zona.classList.remove("f"); zona.replaceChildren(d); } }); }
        else if (x.mime === DOCX) { const r = await RELIMP.leggi(x.b.slice().buffer, true), c = RELPAG.pulisci(r.html), I = Object.fromEntries(r.foto.map(f => [f.k, f])); c.querySelectorAll("figure").forEach(f => { const y = I[f.getAttribute("data-f")]; if (y) { const im = h("img", { alt: "" }); im.src = URL.createObjectURL(new Blob([y.bytes], { type: y.mime })); im.onload = () => URL.revokeObjectURL(im.src); f.replaceChildren(im); } else f.remove(); }); if (g === giro) zona.replaceChildren(h("div", { class: "prj-lg arc-tt", tabindex: "0" }, h("p", { class: "prj-so" }, "Solo il testo e le foto: l'impaginazione si vede aprendo il file."), [...c.childNodes])); }
        else zona.replaceChildren(h("pre", { class: "arc-tt", tabindex: "0" }, new TextDecoder().decode(x.b).slice(0, 400000)));
      }).catch(e => { if (g === giro) { at.remove(); zona.classList.add("no"); zona.append(h("p", {}, o.dire(e))); } });
      [s.V[i + 1], s.V[i - 1]].filter(x => x && siVede(x) && (foto(x) || x.d && x.d < 3 * 1048576)).forEach((x, k) => setTimeout(() => { if (g === giro && !s.F.has(x.i)) intero(s, x).catch(() => { }); }, 500 + k * 400));      // quelli accanto, in anticipo
    }
    async function scarica(v, b) { b.disabled = true; b.classList.add("occ"); try { const r = await chiedi(s, { fa: "scarica", file: v.i }), u = URL.createObjectURL(new Blob([byte(r.b64)], { type: r.mime })), a = h("a", { href: u, download: r.nome }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); } catch (e) { o.toast(o.dire(e), "warn"); } finally { b.disabled = false; b.classList.remove("occ"); } }
    /* l'elenco aggiornato arriva mentre si guarda: si resta nella stessa cartella */
    W = { ov, s, box, piede, riporta: (v) => { const id = v && qui >= 0 && v[qui] ? v[qui].i : ""; if (id) { const n = s.L.find(x => x.i === id); qui = n ? n.k : -1; } if (!aperto) { const y = corpo.scrollTop; disegna(); corpo.scrollTop = y; } } };
    document.body.append(ov); document.addEventListener("keydown", tasto, true); disegna(); corpo.focus({ preventScroll: true });
    if (!s.L) elenco(s).catch(e => { corpo.replaceChildren(h("p", { class: "prj-no arc-vu" }, o.dire(e))); }); else if (Date.now() - s.t > 60000) elenco(s, true).catch(() => { });
  }
  const riporta = (v) => W && W.riporta(v), chiudi = () => { if (W) W.ov.via(); };
  return { apri, prepara, chiudi, scorda: () => { M.forEach(svuota); M.clear(); } };
})();

/* 2.19 – Progetti dei Tavoli: stesso file per Gestionale, App Direttivo e App Cittadino (stile in progetti.css, grafica Figma «Progetti dei Tavoli»).
   Il progetto è la scheda progetto (SCH): cinque fasi ricavate dall'archivio, un solo «Prossimo passo», cose da fare e diario.
   Il programma ospite passa: lista(tavolo), leggi(id, tavolo), fai(azione, dati, tavolo), rel(dati, tavolo) (pagina della relazione), file(id, file, tavolo), toast(testo), vai(tavolo, id|null), fissa(tavolo, id),
   zone() elenco delle zone, modulo(id) facoltativo (apre il modulo completo), arch(dati, tavolo) e archFile(dati) (2.24, archivio del progetto), appunto(id) facoltativo (2.23, solo Direttivo: apre un proprio appunto), relazione(tavolo) facoltativo → { modello, font, img, marchio, logo } (2.20, relazione di progetto). Permessi: li decide l'archivio (campo «puo»). */
const PROGETTI = (function () {
  let H = {}, box = null, T = null, L = null, P = null, vista = "", miei = false, mese = null, subito = null, aperte = new Set(), prima1 = true, giro = 0;
  const CH = {};                                                             // elenco già letto, per Tavolo
  const FASI = ["Idea", "Scheda", "Decisione", "In corso", "Concluso"], TONO = { Idea: "id", Scheda: "sc", Decisione: "de", "In corso": "co", Concluso: "fi", "Non approvato": "no" };
  const AIUTO = { Idea: "Titolo e perché", Scheda: "Si prepara la scheda", Decisione: "Tocca al Direttivo", "In corso": "Le cose da fare", Concluso: "Risultati consegnati" };
  const ICONE = ["🌳", "🌼", "🧹", "♻️", "💡", "🚸", "🚶", "🚲", "🚌", "🛣️", "🚧", "🪑", "🛝", "⚽", "🏫", "📚", "🎭", "🎉", "🤝", "👵", "🐕", "💧", "⚠️", "📌", "📷", "📋"];
  const ASS_NO = "No: il lavoro pratico non si può svolgere";
  /* domande semplici: le chiavi e i valori sono quelli della scheda progetto (schema.js) */
  const PARTI = [null,
    { t: "Dati generali", c: [["titolo", "testo", "Come si chiama il progetto?"], ["zona", "zone", "In quale zona?"], ["luogo", "area", "Dove, di preciso?", "Via, piazza, giardino, edificio"]] },
    { t: "Descrizione", c: [["problema", "area", "Quale problema o bisogno c'è?"], ["obiettivo", "area", "Che cosa cambia quando il progetto è finito?"], ["interventi", "area", "Che cosa si fa?"], ["beneficiari", "area", "Chi ne ha vantaggio?", "Facoltativo"], ["risultato_atteso", "area", "Come si capisce se è riuscito?", "Facoltativo. Per esempio: 4 panchine sistemate"]] },
    { t: "Persone coinvolte", c: [["resp_nome", "dir", "Chi è il responsabile?", "Un componente del Direttivo"], ["vice_nome", "dir", "Chi lo sostituisce?", "Un altro componente del Direttivo"], ["soggetti", "lista", "Chi altro è coinvolto?", "Facoltativo", ["Comune", "Scuole", "Parrocchie", "Associazioni", "Altri Comitati"]], ["soggetti_det", "testo", "Quale ufficio, scuola o associazione?", "Facoltativo"]] },
    { t: "Tempi", c: [["data_inizio", "data", "Quando si comincia?"], ["durata", "testo", "Quanto dura?", "Per esempio: 3 mesi"]] },
    { t: "Strumento e risorse", c: [["strumento", "uno", "Come si realizza?", "", [["Solo attività del Comitato (proposte, incontri, comunicazione: nessuna spesa né lavoro pratico)", "Solo attività del Comitato: proposte, incontri, comunicazione"], ["Patto di collaborazione ordinario con il Comune", "Patto di collaborazione ordinario con il Comune"], ["Patto di collaborazione complesso con il Comune", "Patto di collaborazione complesso con il Comune"], ["Iniziativa organizzata dal Comune", "Iniziativa organizzata dal Comune"], ["Tramite ente (associazione, parrocchia)", "Tramite un'associazione, una parrocchia o un altro ente"]]], ["strumento_ente", "testo", "Quale ente?", "", null, ["strumento", "Tramite ente (associazione, parrocchia)"]],
      ["beni", "lista", "Che cosa si chiede al Comune?", "Facoltativo", ["Materiali di consumo", "Attrezzi in comodato", "Dispositivi di protezione", "Uso di spazi comunali", "Affiancamento di personale comunale"]], ["spese_descr", "area", "Ci sono spese da far autorizzare al Comune?", "Facoltativo. Il Comitato non gestisce denaro"], ["spese_importo", "testo", "Quanto, circa? (€)", "Facoltativo"], ["lettere", "area", "Servono lettere ufficiali?", "Facoltativo. Le decide il Direttivo"]] },
    { t: "Sicurezza", c: [["sic_lavori", "scelta", "Ci sono lavori pratici da fare sul posto?", "", [["Sì", "Sì"], ["No", "No"]]], ["sic_ass", "scelta", "C'è un patto o un'iniziativa del Comune con l'assicurazione?", "", [["Sì", "Sì"], [ASS_NO, "Non ancora"]], ["sic_lavori", "Sì"]], ["sic_ass_estremi", "testo", "Quale patto o iniziativa?", "Numero o data", null, ["sic_ass", "Sì"]], ["sic_elenco", "data", "Quando è stato mandato al Comune l'elenco dei partecipanti?", "", null, ["sic_ass", "Sì"]],
      ["sic_rischi", "area", "Quali rischi vedi?", "Attrezzi, traffico, caldo, scivolate, bambini vicini", null, ["sic_lavori", "Sì"]], ["dpi", "lista", "Quali protezioni servono?", "Facoltativo", ["Guanti", "Scarpe antinfortunistiche", "Gilet alta visibilità", "Occhiali"], ["sic_lavori", "Sì"]], ["sic_info", "testo", "Chi spiega i rischi ai partecipanti, e quando?", "Facoltativo", null, ["sic_lavori", "Sì"]], ["minori", "scelta", "Partecipano minorenni?", "", [["Sì", "Sì"], ["No", "No"]]]] },
    { t: "Comunicazione e mantenimento", c: [["com", "lista", "Come si avvisano i cittadini?", "Facoltativo", ["Sito", "Social", "Chat", "Bacheche e locandine", "Punto di ascolto", "Incontro pubblico"]], ["prossimo_aggiornamento", "data", "Quando il Tavolo riferisce al Direttivo?", "Almeno ogni due mesi"], ["mantenimento", "area", "Chi se ne prende cura dopo?", "Chi, ogni quanto, con quali mezzi"]] }];
  const DOPO = ["sic_ass", "sic_ass_estremi", "sic_elenco", "sic_info", "prossimo_aggiornamento"];
  const h = (tag, a, ...k) => { const e = document.createElement(tag); for (const [n, v] of Object.entries(a || {})) { if (v == null || v === false) continue; if (n.startsWith("on")) e[n] = v; else if (n === "class") e.className = v; else e.setAttribute(n, v === true ? "" : v); }
    k.flat(Infinity).forEach(x => { if (x != null && x !== false && x !== "") e.append(x.nodeType ? x : document.createTextNode(String(x))); }); return e; };
  const IC = { fase: '<circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/><circle cx="12" cy="12" r="3"/>', persone: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.9c2.2.7 3.5 2.5 3.5 5.1"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>', luogo: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>', data: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', ok: '<path d="m5 12 4.5 4.5L19 7"/>', dir: '<path d="M4 20h16M5 20V9l7-5 7 5v11M9 20v-6h6v6"/>', pag: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    board: '<rect x="4" y="4" width="4.5" height="16" rx="1"/><rect x="10" y="4" width="4.5" height="11" rx="1"/><rect x="16" y="4" width="4" height="7" rx="1"/>', lista: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>', back: '<path d="m15 6-6 6 6 6"/>', next: '<path d="m9 6 6 6-6 6"/>', piu: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', foto: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="m4 17 5-4 4 3 3-2 4 3"/>', penna: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', idea: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.700 1-2.500A6 6 0 0 0 12 3z"/>', file: '<path d="M20 11.500 12 19.500a5 5 0 0 1-7-7l8-8a3.500 3.500 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7-7"/>' };
  const ic = (n, s) => { const e = document.createElement("span"); e.className = "prj-i"; e.setAttribute("aria-hidden", "true"); e.innerHTML = `<svg viewBox="0 0 24 24" width="${s || 17}" height="${s || 17}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[n] || ""}</svg>`; return e; };
  const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  const oggi = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const isoDi = (s) => { let m = String(s || "").match(/^(\d{4})-(\d\d)-(\d\d)/); if (m) return m[0]; m = String(s || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0") : ""; };
  const dIt = (s, breve) => { const m = isoDi(s).match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? +m[3] + " " + (breve ? MESI[+m[2] - 1].slice(0, 3) : MESI[+m[2] - 1]) + (breve && m[1] === oggi().slice(0, 4) ? "" : " " + m[1]) : ""; };
  const dire = (e) => /azione sconosciuta|non prevista|unknown/i.test(e && e.message) ? "I progetti funzionano dopo l'aggiornamento dell'archivio alla versione 2.19 (file Code.gs)." : (e && e.message) || String(e);
  const err = (e) => H.toast(dire(e), "warn");
  const fase = (f) => h("span", { class: "prj-f " + (TONO[f] || "id") }, f);
  const COL = ["#24457f", "#1f7a4d", "#8b1e1e", "#4b2a7b", "#8a5200", "#0f6674"], av = (n, g) => { const p = String(n || "?").trim().split(/\s+/), s = [...String(n || "")].reduce((a, c) => a + c.charCodeAt(0), 0); return h("span", { class: "prj-av" + (g ? " g" : ""), "aria-hidden": "true", style: "background:" + COL[s % COL.length] }, (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase()); };
  const chi = (n) => h("span", { class: "prj-chi" }, av(n), h("span", {}, n));
  const barra = (a, b, testo) => h("span", { class: "prj-br" }, h("span", { class: "prj-bt", role: "img", "aria-label": testo }, h("i", { style: "width:" + (b ? Math.round(a / b * 100) : 0) + "%" })), h("span", {}, testo));
  const btn = (t, cls, fn, o) => h("button", Object.assign({ type: "button", class: "prj-b " + (cls || ""), onclick: fn }, o || {}), t);
  const attesa = (t) => h("p", { class: "prj-att" }, h("span", { class: "prj-sp" }), t);
  const val = (v) => v && typeof v === "object" ? [].concat(v.sel || [], v.other ? [v.other] : []).join(", ") : String(v || "").replace(/^'(?=[=+@-])/, "");
  const uno = (v) => v && typeof v === "object" ? (v.sel || [])[0] || "" : v || "";
  /* bozze di ciò che si sta scrivendo: restano sul dispositivo se cade la rete o si chiude l'app */
  const bz = { k: (id, n) => "prj_" + id + "_" + n, get(id, n) { try { return JSON.parse(localStorage.getItem(this.k(id, n)) || "null"); } catch (e) { return null; } }, set(id, n, v) { try { v ? localStorage.setItem(this.k(id, n), JSON.stringify(v)) : localStorage.removeItem(this.k(id, n)); } catch (e) { } } };

  function finestra(titolo, ...k) {
    const prima = document.activeElement, via = () => { o.remove(); document.removeEventListener("keydown", tasto, true); if (prima && prima.isConnected) prima.focus(); }, tasto = (e) => { if (e.key === "Escape") { e.stopPropagation(); via(); } };
    const o = h("div", { class: "prj prj-ov", role: "dialog", "aria-modal": "true", "aria-label": titolo, onclick: e => { if (e.target === o) via(); } }, h("div", { class: "prj-dl" }, h("div", { class: "prj-dh" }, h("h2", {}, titolo), h("button", { type: "button", class: "prj-x", "aria-label": "Chiudi", onclick: via }, ic("x", 20))), ...k));
    document.body.append(o); document.addEventListener("keydown", tasto, true); const f = o.querySelector("textarea,input,select,.prj-b"); if (f) f.focus(); o.via = via; return o;
  }
  const chiedi = (titolo, testo, si) => new Promise(ok => { const o = finestra(titolo, h("p", {}, testo), h("div", { class: "prj-az" }, btn(si, "pri", () => { ok(true); o.via(); }), btn("Annulla", "", () => { ok(false); o.via(); }))); });
  async function occupa(b, fn) { if (b) { if (b.disabled) return; b.disabled = true; b.classList.add("occ"); } try { return await fn(); } catch (e) { err(e); } finally { if (b) { b.disabled = false; b.classList.remove("occ"); } } }

  /* ================= elenco dei progetti ================= */
  const stretto = () => !box || box.clientWidth < 720;
  async function render(b, tav, id) {
    RELPAG.chiudi(); const sotto = /\/relazione$/.test(id || ""); if (sotto) id = id.replace(/\/relazione$/, "");
    box = b; T = tav; P = null; const g = ++giro; b.innerHTML = ""; b.classList.add("prj"); chiudiFinestre();
    if (id === "nuovo") { nuovo(); return; }
    if (id) { b.append(attesa("Apro il progetto…")); aperte = new Set(); prima1 = true; try { const p = await H.leggi(id, tav.id); if (g !== giro || !b.isConnected) return; P = p; if (sotto) paginaRel(); else { subito = null; pagina(); } } catch (e) { if (g !== giro) return; b.innerHTML = ""; b.append(torna(), h("p", { class: "prj-att" }, dire(e))); } return; }
    L = CH[tav.id] || null; if (L) elenco(); else b.append(attesa("Apro i progetti…"));
    try { const n = await H.lista(tav.id); if (g !== giro || !b.isConnected) return; const uguale = JSON.stringify(n) === JSON.stringify(L); CH[tav.id] = L = n; if (!uguale || !b.querySelector(".prj-vs")) elenco(); }
    catch (e) { if (g === giro && !L) { b.innerHTML = ""; b.append(h("p", { class: "prj-att" }, dire(e))); } }
  }
  const chiudiFinestre = () => document.querySelectorAll(".prj-ov").forEach(x => x.via ? x.via() : x.remove());
  const vaiA = (id) => { if (H.vai) H.vai(T.id, id); else render(box, T, id); };
  const puoNuovo = () => T.nuovo !== false;
  /* dall'elenco di tutti i Tavoli si sceglie prima il Tavolo */
  function creaNuovo() { if (!T.tutti) { vaiA("nuovo"); return; } const V = T.tutti; if (V.length === 1) { H.vai(V[0].id, "nuovo"); return; } const o = finestra("Per quale Tavolo?", h("div", { class: "prj-es" }, V.map(t => h("button", { type: "button", onclick: () => { o.via(); H.vai(t.id, "nuovo"); } }, h("span", {}, h("b", {}, t.nome)))))); }
  const seguo = (x) => x.mie.length || x.puo.gestisci && x.fase !== "Concluso";
  function elenco() {
    const b = box, st = stretto(), V = st ? ["Elenco", "Calendario"] : ["Per fase", "Elenco", "Calendario"]; if (!V.includes(vista)) vista = V[0]; b.innerHTML = "";
    const mie = L.flatMap(x => x.mie.map(c => ({ x, c }))).sort((a, c) => String(a.c.entro || "9").localeCompare(String(c.c.entro || "9")));
    mie.slice(0, 3).forEach(({ x, c }) => b.append(h("div", { class: "prj-call co" }, h("span", { class: "prj-e", "aria-hidden": "true" }, "👉"), h("div", {}, h("small", {}, "Tocca a te"), h("b", {}, c.testo), h("span", {}, x.titolo + (c.entro ? ", entro il " + dIt(c.entro) : ""))), btn("Apri", "ver", () => vaiA(x.id)))));
    b.append(h("div", { class: "prj-vs" }, h("div", { class: "prj-vt", role: "tablist", "aria-label": "Come vedere i progetti" }, V.map(v => h("button", { type: "button", role: "tab", "aria-selected": v === vista ? "true" : "false", onclick: () => { vista = v; elenco(); } }, ic({ "Per fase": "board", Elenco: "lista", Calendario: "data" }[v], 16), v))),
      L.some(seguo) && L.some(x => !seguo(x)) ? h("label", { class: "prj-mi" }, h("input", { type: "checkbox", checked: miei, onchange: e => { miei = e.target.checked; elenco(); } }), "Solo i miei") : null,
      puoNuovo() ? btn([ic("piu", 16), "Nuovo progetto"], "pri", creaNuovo, { id: "prj-nuovo" }) : null));
    const S = L.filter(x => !miei || seguo(x)), corpo = h("div", { class: "prj-corpo" }); b.append(corpo);
    if (!L.length) { corpo.append(h("div", { class: "prj-nulla" }, h("span", { class: "prj-e", "aria-hidden": "true" }, "🌱"), h("b", {}, "Nessun progetto, per ora"), h("p", {}, puoNuovo() ? "Si comincia da un'idea: che cosa vorresti migliorare, dove e perché." : "Quando il Tavolo ne propone uno, lo trovi qui."), puoNuovo() ? btn("Scrivi la prima idea", "pri", creaNuovo) : null)); }
    else if (vista === "Per fase") bacheca(corpo, S); else if (vista === "Calendario") calendario(corpo, S); else tabella(corpo, S);
    b.append(h("button", { type: "button", class: "prj-lk", onclick: comeFunziona }, "Come funziona"));
  }
  const dove = (x) => T.tutti ? h("small", { class: "prj-dv" }, x.tavoli.map(t => t.nome).join(", ")) : null;      // elenco di tutti i Tavoli: sotto il titolo c'è il Tavolo
  const manca = (x) => x.fase === "Idea" ? h("em", { class: "prj-ro" }, "Manca il responsabile") : null;
  const riga2 = (x) => x.fase === "Scheda" ? barra(x.parti, 7, x.parti + (x.parti === 1 ? " parte su 7" : " parti su 7")) : x.fase === "In corso" ? (x.relazione ? h("span", {}, "Risultati consegnati") : x.cose ? barra(x.fatte, x.cose, x.fatte + " su " + x.cose) : h("span", {}, "Cose da fare da scrivere")) : null;
  const quando = (x) => x.prossimo && x.prossimo.entro ? h("span", { class: "prj-q" + (x.prossimo.entro < oggi() ? " scad" : "") }, ic("data", 14), dIt(x.prossimo.entro)) : x.concluso ? h("span", { class: "prj-q" }, ic("data", 14), dIt(x.concluso)) : null;
  function bacheca(c, S) {
    const F = S.some(x => x.fase === "Non approvato") ? FASI.concat("Non approvato") : FASI;
    c.append(h("div", { class: "prj-bo" + (F.length > 5 ? " sei" : "") }, F.map(f => { const Q = S.filter(x => x.fase === f); return h("section", { class: "prj-co " + TONO[f], "aria-label": f }, h("header", {}, fase(f), h("span", {}, Q.length)), h("p", {}, AIUTO[f] || "Restano in archivio"),
      Q.map(x => h("button", { type: "button", class: "prj-ca", "data-id": x.id, onclick: () => vaiA(x.id) }, h("span", { class: "prj-e", "aria-hidden": "true" }, x.icona), h("b", {}, x.titolo, dove(x)), x.resp ? chi(x.resp) : x.autore ? chi(x.autore) : null, manca(x), x.rinviato && f === "Scheda" ? h("em", { class: "prj-ro" }, "Rinviato dal Direttivo") : null, riga2(x), quando(x))),
      f === "Idea" && puoNuovo() ? h("button", { type: "button", class: "prj-ag", onclick: creaNuovo }, ic("piu", 15), "Nuova idea") : null); })));
  }
  function tabella(c, S) {
    const O = { Decisione: 1, "In corso": 0, Scheda: 2, Idea: 3, Concluso: 4, "Non approvato": 5 }, Q = S.slice().sort((a, b) => O[a.fase] - O[b.fase]);
    c.append(h("div", { class: "prj-tb", role: "list" }, h("div", { class: "prj-tr th", "aria-hidden": "true" }, [["Progetto", "pag"], ["Fase", "fase"], ["Responsabile", "user"], ["Prossimo passo", "ok"], ["Entro", "data"]].map(([t, i]) => h("span", {}, ic(i, 15), t))),
      Q.map(x => h("button", { type: "button", role: "listitem", class: "prj-tr", "data-id": x.id, onclick: () => vaiA(x.id) }, h("span", { class: "c1" }, h("i", { class: "prj-e", "aria-hidden": "true" }, x.icona), h("b", {}, x.titolo, dove(x))), h("span", { class: "c2" }, fase(x.fase), h("small", {}, x.fase === "Scheda" ? x.parti + " su 7" : x.fase === "In corso" && x.cose ? x.fatte + " su " + x.cose : x.fase === "Idea" ? "Manca il responsabile" : "")),
        h("span", { class: "c3" }, x.resp ? chi(x.resp) : h("em", { class: "prj-ro" }, "Da scegliere")), h("span", { class: "c4" }, x.prossimo ? x.prossimo.testo : "Nessuno"), h("span", { class: "c5" }, x.prossimo && x.prossimo.entro ? dIt(x.prossimo.entro) : x.concluso ? "Finito" : "Da fissare"), h("span", { class: "c6" }, ic("next", 17))))));
    if (!Q.length) c.append(h("p", { class: "prj-no" }, "Nessun progetto tra quelli che segui."));
  }
  function calendario(c, S) {
    const E = S.flatMap(x => x.scadenze.map(s => ({ d: isoDi(s.data), t: s.testo, x }))).filter(e => e.d).sort((a, b) => a.d.localeCompare(b.d));
    if (!mese) mese = oggi().slice(0, 7); const [y, m] = mese.split("-").map(Number), sposta = (n) => { const d = new Date(y, m - 1 + n, 1); mese = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); c.innerHTML = ""; calendario(c, S); };
    c.append(h("div", { class: "prj-cm" }, h("b", { "aria-live": "polite" }, MESI[m - 1][0].toUpperCase() + MESI[m - 1].slice(1) + " " + y), h("span", {}, h("button", { type: "button", class: "prj-b q", "aria-label": "Mese precedente", onclick: () => sposta(-1) }, ic("back")), btn("Oggi", "q", () => { mese = null; c.innerHTML = ""; calendario(c, S); }), h("button", { type: "button", class: "prj-b q", "aria-label": "Mese successivo", onclick: () => sposta(1) }, ic("next")))));
    const ev = (e) => h("button", { type: "button", class: "prj-ev " + TONO[e.x.fase], title: e.x.titolo, onclick: () => vaiA(e.x.id) }, h("span", { "aria-hidden": "true" }, e.x.icona + " "), e.t);
    if (stretto()) { const Q = E.filter(e => e.d.slice(0, 7) === mese); c.append(Q.length ? h("div", { class: "prj-cl" }, Q.map(e => h("div", {}, h("b", {}, dIt(e.d, true)), ev(e)))) : h("p", { class: "prj-no" }, "Nessuna scadenza in questo mese.")); return; }
    const primo = new Date(y, m - 1, 1), via = (primo.getDay() + 6) % 7, n = new Date(y, m, 0).getDate(), g = h("div", { class: "prj-cg" }, ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"].map(d => h("span", { class: "gg" }, d)));
    for (let i = 0; i < Math.ceil((via + n) / 7) * 7; i++) { const d = new Date(y, m - 1, 1 - via + i), k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); g.append(h("div", { class: (d.getMonth() !== m - 1 ? "fuori" : "") + (k === oggi() ? " oggi" : "") + (i % 7 > 4 ? " we" : "") }, h("span", {}, d.getDate()), E.filter(e => e.d === k).map(ev))); }
    c.append(g);
  }
  function comeFunziona() {
    const o = finestra("Come funziona", h("ol", { class: "prj-cf" }, [["Idea", "Si parte da un'idea", "Scrivi che cosa vorresti migliorare, dove e perché."], ["Scheda", "Il Tavolo prepara la scheda", "La compilano il Referente e chi ha delegato. Tutti possono aggiungere appunti. L'app dice che cosa manca."], ["Decisione", "Il Direttivo decide", "Finché non approva, il progetto non parte."], ["In corso", "Si fanno le cose da fare", "Ognuna ha una persona e una data. Quando hai finito tocchi «È fatto»."], ["Concluso", "Si chiude con i risultati", "Che cosa è stato fatto e chi se ne prende cura."]].map(([f, t, s], i) => h("li", { class: TONO[f] }, h("span", { "aria-hidden": "true" }, i + 1), h("div", {}, h("b", {}, t), h("p", {}, s))))), h("div", { class: "prj-az" }, btn("Ho capito", "pri", () => o.via())));
  }
  const torna = (t) => h("button", { type: "button", class: "prj-b tr", id: "prj-torna", onclick: () => vaiA(null) }, ic("back"), t || "Progetti");

  /* ================= nuovo progetto: tre domande ================= */
  function nuovo() {
    const b = box, B = bz.get("nuovo", T.id) || {}, tok = B.tok || "prg" + Date.now().toString(36) + Math.random().toString(36).slice(2, 14); let icona = B.icona || "📋";
    const salva = () => bz.set("nuovo", T.id, { titolo: t.value, luogo: lu.value, problema: pr.value, zona: z.leggi(), icona, tok });
    const t = h("input", { type: "text", id: "prj-n-t", maxlength: 160, oninput: () => salva() }), lu = h("input", { type: "text", id: "prj-n-l", maxlength: 300, oninput: () => salva() }), pr = h("textarea", { id: "prj-n-p", rows: 4, maxlength: 4000, oninput: () => salva() }), z = scegliLista(H.zone(), B.zona, () => salva());
    t.value = B.titolo || ""; lu.value = B.luogo || ""; pr.value = B.problema || "";
    const ii = h("div", { class: "prj-ii", role: "group", "aria-label": "Icona" }, ICONE.map(x => h("button", { type: "button", "aria-pressed": x === icona ? "true" : "false", "aria-label": "Icona " + x, onclick: e => { icona = x; ii.querySelectorAll("button").forEach(y => y.setAttribute("aria-pressed", y === e.currentTarget)); salva(); } }, x)));
    const camp = (id, l, c, a) => h("div", { class: "prj-cp" }, h("label", { for: id }, l), a ? h("small", {}, a) : null, c);
    b.append(torna(), h("div", { class: "prj-pg prj-nv" }, h("h1", {}, "Nuovo progetto"), h("p", { class: "prj-so" }, "Tavolo " + T.nome + ". Bastano tre risposte."),
      camp("prj-n-t", "Che cosa vorresti migliorare?", t, "Diventa il titolo del progetto"), camp("prj-n-l", "Dove?", lu, "Via, piazza, giardino"), h("div", { class: "prj-cp" }, h("b", { class: "lb" }, "In quale zona?"), h("small", {}, "Facoltativo"), z), camp("prj-n-p", "Perché serve?", pr), h("div", { class: "prj-cp" }, h("b", { class: "lb" }, "Scegli un'icona"), ii),
      h("p", { class: "prj-nt" }, "Il resto della scheda si compila dopo, insieme al Tavolo."),
      h("div", { class: "prj-az" }, btn("Crea il progetto", "pri", e => occupa(e.currentTarget, async () => {
        const v = { titolo: t.value.trim(), luogo: lu.value.trim(), problema: pr.value.trim(), zona: z.leggi() }; const m = !v.titolo ? t : !v.luogo ? lu : !v.problema ? pr : null; if (m) { m.focus(); throw new Error("Rispondi alle tre domande: che cosa, dove e perché."); }
        const r = await H.fai("nuovo", { tavolo: T.id, valori: v, icona, token: tok }, T.id); bz.set("nuovo", T.id, null); delete CH[T.id]; H.toast("Progetto creato.", "ok"); vaiA(r.progetto.id); }), { id: "prj-crea" }))));
    if (!B.titolo) t.focus();
  }

  /* ================= pagina del progetto ================= */
  async function fai(azione, dati, ok) {
    const id = P.id, r = await H.fai(azione, Object.assign({ id }, dati), T.id); delete CH[T.id];
    if (r.progetto && P && P.id === id) { P = r.progetto; pagina(true); } if (ok) H.toast(ok, "ok"); return r;
  }
  const sezione = (id, t, ...k) => h("section", { class: "prj-se", id }, h("h2", {}, t), ...k);
  function pagina(resta) {
    const b = box, p = P, y = window.scrollY, pu = p.puo; b.innerHTML = "";
    const chiuso = ["Concluso", "Non approvato"].includes(p.fase), idx = FASI.indexOf(p.fase);
    const prop = (i, l, ...v) => h("div", { class: "prj-pr" }, h("span", {}, ic(i, 16), l), h("div", {}, ...v));
    const appr = (p.decisioni || []).filter(d => /^Approvat/.test(d.esito)).slice(-1)[0] || (/^Approvat/.test(uno(p.valori.esito)) ? { esito: uno(p.valori.esito), data: p.valori.appr_data, verbale: p.valori.appr_verbale } : null);
    const ico = pu.gestisci && !chiuso ? h("button", { type: "button", class: "prj-ico", "aria-label": "Cambia l'icona del progetto", title: "Cambia icona", onclick: cambiaIcona }, p.icona) : h("span", { class: "prj-ico", "aria-hidden": "true" }, p.icona);
    b.append(h("div", { class: "prj-tt" }, torna(), H.modulo ? h("button", { type: "button", class: "prj-b tr", id: "prj-modulo", onclick: () => H.modulo(p.id) }, ic("pag"), "Modulo completo e stampa") : null),
      h("article", { class: "prj-pg" }, h("div", { class: "prj-fa " + (TONO[p.fase] || "") }), ico, h("h1", {}, p.titolo),
        h("div", { class: "prj-ps" },
          prop("fase", "Fase", idx < 0 ? fase(p.fase) : h("ol", { class: "prj-pf", "aria-label": "Percorso del progetto" }, FASI.map((f, i) => h("li", { class: i < idx ? "ok" : i === idx ? "qui" : "", "aria-current": i === idx ? "step" : null }, i === idx ? fase(f) : [i < idx ? ic("ok", 14) : null, f]))), idx < 0 ? null : h("small", { class: "prj-di" }, (idx + 1) + " di 5")),
          prop("user", "Responsabile", p.resp ? chi(p.resp) : h("em", { class: "prj-ro" }, "Da scegliere"), p.vice ? [h("span", { class: "prj-m" }, "con"), chi(p.vice)] : null, pu.nomina && !chiuso ? btn(p.resp ? "Cambia" : "Scegli", "q", nomina, { id: "prj-resp" }) : null),
          p.autore ? prop("idea", "Proposto da", p.autore) : null, p.scrivono && !chiuso ? prop("penna", "Scrivono", h("span", { class: "prj-sv" }, p.scrivono.length ? p.scrivono.map((x, i) => [i ? ", " : "", x.nome, x.come === "Delega" ? h("small", {}, " (delega)") : ""]) : h("em", { class: "prj-ro" }, "Il Tavolo non ha un Referente")), (pu.delega === undefined ? pu.rel : pu.delega) ? btn("Scegli chi scrive", "q", delega, { id: "prj-delega" }) : null) : null,
          p.ospiti && (p.ospiti.length || pu.gestisci && !chiuso) ? prop("persone", "Esterni", h("span", { class: "prj-sv" }, p.ospiti.length ? p.ospiti.map((x, i) => [i ? ", " : "", x.nome, x.tipo === "Associazione" ? h("small", {}, " (associazione)") : ""]) : h("em", { class: "prj-ro" }, "Nessuno invitato solo qui")), pu.gestisci && !chiuso ? btn(p.ospiti.length ? "Gestisci" : "Invita", "q", ospiti, { id: "prj-ospiti" }) : null) : null, prop("luogo", "Dove", [val(p.valori.luogo), p.zona].filter(Boolean).join(" · ") || "—"),
          appr ? prop("dir", "Approvato", dIt(appr.data) + (appr.verbale ? ", verbale n. " + appr.verbale : "") + (appr.esito === "Approvato con modifiche" ? ", con modifiche" : "")) : null,
          idx < 2 && idx >= 0 ? prop("ok", "Scheda", barra(p.parti, 7, p.parti + (p.parti === 1 ? " parte pronta su 7" : " parti pronte su 7"))) : p.cose ? prop("ok", "Avanzamento", barra(p.fatte, p.cose, p.fatte + (p.fatte === 1 ? " cosa fatta su " : " cose fatte su ") + p.cose)) : null,
          prop("pag", "Numero", p.id)),
        avvisi(), passo(), archivio(), cose(), schedaP(), relazione(), allegati(), appunti(), diario()));
    if (resta) window.scrollTo(0, y); else window.scrollTo(0, 0);
    if (p.archivio && H.arch) PRGARCH.prepara(arcO());
  }
  function avvisi() {
    const u = (P.decisioni || []).slice(-1)[0], out = [];
    if (u && u.motivo && (u.esito === "Rinviato" && P.fase === "Scheda" || u.esito === "Approvato con modifiche" && P.fase === "In corso" || u.esito === "Non approvato")) out.push(h("div", { class: "prj-call de" }, h("span", { class: "prj-e", "aria-hidden": "true" }, u.esito === "Non approvato" ? "🚫" : u.esito === "Rinviato" ? "⏳" : "✏️"), h("div", {}, h("small", {}, u.esito + " dal Direttivo il " + dIt(u.data) + ", verbale n. " + u.verbale), h("span", { class: "gr" }, u.motivo))));
    return out;
  }
  const chiamata = (tono, emo, sopra, titolo, sotto, ...az) => h("div", { class: "prj-call " + tono, "data-passo": "1" }, h("span", { class: "prj-e", "aria-hidden": "true" }, emo), h("div", {}, h("small", {}, sopra), h("b", {}, titolo), sotto ? h("span", {}, sotto) : null), az.flat().filter(Boolean).length ? h("div", { class: "prj-ca2" }, az) : null);
  function azioniCosa(c) {
    const pu = P.puo; if (c.fatto || !(c.mia || pu.gestisci)) return [];
    const bl = c.genere === "pratico" && (P.fase !== "In corso" || !P.sicuro);
    return c.genere === "parere" ? [c.mia ? btn("Rispondi", "vio", () => testoCosa(c, "parere")) : null] : [c.mia && c.risposta !== "Non posso" ? btn(c.risposta === "Ci sono" ? "Non posso più" : "Non posso", "", () => testoCosa(c, "Non posso")) : null, c.mia && c.genere === "pratico" && !c.risposta ? btn("Ci sono", "ver", e => occupa(e.currentTarget, () => fai("cosa", { fa: "Ci sono", cosa: { id: c.id } }, "Grazie: il Tavolo lo sa."))) : null,
      c.mia ? btn("Serve aiuto", "", () => testoCosa(c, "aiuto")) : null, bl ? null : btn("È fatto", "ver", e => occupa(e.currentTarget, () => fai("cosa", { fa: "fatto", cosa: { id: c.id } }, "Segnato come fatto.")))];
  }
  const blocco = (c) => c.genere === "pratico" && !c.fatto ? (P.fase !== "In corso" ? "Si potrà fare solo dopo l'approvazione del Direttivo." : !P.sicuro ? "Manca l'assicurazione: il lavoro non può partire (scheda, parte 6)." : "") : "";
  function passo() {
    const n = P.prossimo, pu = P.puo, out = []; if (!n) return out;
    const apri = (k) => () => { aperte.add(k); pagina(true); const e = box.querySelector("#prj-p" + k); if (e) { e.scrollIntoView({ block: "start" }); const f = e.querySelector("input,textarea,select"); if (f) f.focus({ preventScroll: true }); } };
    const cs = n.tipo === "cosa" && P.lista.find(c => c.id === n.cosa), mie = P.lista.filter(c => c.mia && !c.fatto && c !== cs), K = "Prossimo passo";
    if (n.tipo === "responsabile") out.push(chiamata("id", "👉", K, n.testo, pu.nomina ? "Sono due componenti del Direttivo: seguono il progetto fino alla fine." : "Li scelgono i Coordinatori, il Referente o il vice del Tavolo.", pu.nomina ? btn("Scegli", "pri", nomina) : null));
    else if (n.tipo === "parte") out.push(chiamata("sc", "👉", K, n.testo, pu.scheda ? "La compilano il Referente e chi ha delegato." : "La compilano il Referente e chi ha delegato: tu puoi aggiungere appunti.", pu.scheda ? btn("Compila", "pri", apri(n.parte)) : null));
    else if (n.tipo === "manda") out.push(chiamata("sc", "👉", K, n.testo, "La scheda è completa.", pu.gestisci ? btn("Manda al Direttivo", "pri", async e => { const b = e.currentTarget; if (await chiedi("Mandare la scheda al Direttivo?", mancanoAll() + "La scheda e gli allegati si bloccano finché il Direttivo non decide. Coordinatori e Segretario ricevono un avviso.", "Manda")) occupa(b, () => fai("manda", {}, "Scheda mandata al Direttivo.")); }, { id: "prj-manda" }) : null));
    else if (n.tipo === "decisione") out.push(chiamata("de", "🗳️", K, n.testo, "Mandata il " + dIt(P.mandata) + (P.mandata_da ? " da " + P.mandata_da : "") + ". Per ora la scheda è bloccata.", pu.gestisci ? btn("Riprendi la scheda", "", async e => { const b = e.currentTarget; if (await chiedi("Riprendere la scheda?", "Torna al Tavolo per modificarla. Poi va mandata di nuovo.", "Riprendi")) occupa(b, () => fai("ritira", {}, "La scheda è di nuovo del Tavolo.")); }) : null, pu.decidi ? btn("Registra la decisione", "pri", decidi, { id: "prj-decidi" }) : null));
    else if (n.tipo === "aggiungi") out.push(chiamata("co", "👉", K, n.testo, pu.gestisci ? "Per ognuna indica chi se ne occupa ed entro quando." : "Le scrive il responsabile.", pu.gestisci ? btn("Aggiungi", "ver", () => formCosa()) : null));
    else if (n.tipo === "chiudi") out.push(chiamata("co", "🎉", "Tutte le cose da fare sono fatte", n.testo, "Tre domande, poi la relazione va al Direttivo.", pu.gestisci ? btn("Scrivi i risultati", "ver", chiudi, { id: "prj-chiudi" }) : null));
    else if (n.tipo === "presa") out.push(chiamata("de", "🗳️", K, n.testo, "I risultati sono stati consegnati il " + dIt(P.valori.chiusura_data) + ".", pu.decidi ? btn("Registra la presa d'atto", "pri", presa, { id: "prj-presa" }) : null));
    else if (cs) out.push(chiamata(cs.genere === "parere" ? "pa" : "co", cs.genere === "parere" ? "💬" : "👉", cs.mia ? (cs.genere === "parere" ? "Ti chiedono un parere" : "Tocca a te") : K, cs.testo, [cs.mia ? "" : cs.chi.nome, cs.entro ? "entro il " + dIt(cs.entro) : "", blocco(cs)].filter(Boolean).join(". ").replace(/\. entro/, ", entro"), azioniCosa(cs), blocco(cs) && P.fase === "In corso" && pu.gestisci ? btn("Completa l'assicurazione", "", apri(6)) : null));
    mie.forEach(c => out.push(chiamata(c.genere === "parere" ? "pa" : "co", c.genere === "parere" ? "💬" : "👉", c.genere === "parere" ? "Ti chiedono un parere" : "Tocca a te", c.testo, [c.entro ? "Entro il " + dIt(c.entro) : "", blocco(c)].filter(Boolean).join(". "), azioniCosa(c))));
    return out;
  }
  /* ---------------- cose da fare */
  function cose() {
    const p = P, pu = p.puo, ap = !["Concluso", "Non approvato"].includes(p.fase) && !p.relazione; if (!p.lista.length && !(pu.gestisci && ap)) return null;
    const O = p.lista.slice().sort((a, b) => (a.fatto ? 0 : 1) - (b.fatto ? 0 : 1) || String(a.fatto || a.entro || "9").localeCompare(String(b.fatto || b.entro || "9")));
    return sezione("prj-cose", "Cose da fare", h("ul", { class: "prj-cd" }, O.map(c => { const puo = ap && (c.mia || pu.gestisci), bl = blocco(c), sc = !c.fatto && c.entro && c.entro < oggi();
      const ck = h("button", { type: "button", class: "prj-ck", role: "checkbox", "aria-checked": c.fatto ? "true" : "false", "aria-label": c.testo, disabled: !puo || (!c.fatto && !!bl) || (c.genere === "parere" && !c.fatto && !c.mia), title: bl || null, onclick: e => c.genere === "parere" && !c.fatto ? testoCosa(c, "parere") : occupa(e.currentTarget, () => fai("cosa", { fa: c.fatto ? "riapri" : "fatto", cosa: { id: c.id } })) }, c.fatto ? ic("ok", 15) : null);
      return h("li", { class: c.fatto ? "ok" : "", "data-c": c.id }, ck, h("div", { class: "t" }, pu.gestisci && ap ? h("button", { type: "button", class: "prj-tx", title: "Modifica", onclick: () => formCosa(c) }, c.testo) : h("span", {}, c.testo),
        h("small", {}, [c.chi.nome, c.genere === "pratico" ? "lavoro pratico" : c.genere === "parere" ? "parere" : "", c.risposta && !c.fatto ? (c.risposta === "Ci sono" ? "ha confermato" : "non può") : ""].filter(Boolean).join(" · "))), av(c.chi.nome), h("time", { class: sc ? "scad" : "" }, c.fatto ? dIt(c.fatto, true) : c.entro ? dIt(c.entro, true) : "")); })),
      pu.gestisci && ap ? h("button", { type: "button", class: "prj-ag", id: "prj-cosa", onclick: () => formCosa() }, ic("piu", 16), "Aggiungi una cosa da fare") : null);
  }
  function formCosa(c) {
    c = c || { testo: "", entro: "", genere: "fare", chi: {} };
    const te = h("input", { type: "text", id: "prj-ct", maxlength: 200, value: c.testo }), en = h("input", { type: "date", id: "prj-ce", value: c.entro }); let ge = c.genere;
    const kp = (x) => x.tipo + "|" + (x.rif || x.nome), sc = kp(c.chi), pe = h("div", { class: "prj-pe", role: "radiogroup", "aria-label": "Chi se ne occupa" }, P.persone.map((x, i) => h("label", {}, av(x.nome, true), h("span", {}, h("b", {}, x.nome), h("small", {}, x.nota)), h("input", { type: "radio", name: "prj-chi", value: i, checked: kp(x) === sc || (c.id && x.nome === c.chi.nome && x.tipo === c.chi.tipo) }))));
    const gg = gruppo([["fare", "Una cosa da fare"], ["pratico", "Un lavoro pratico sul posto"], ["parere", "Un parere da dare"]], ge, v => { ge = v; av2.hidden = v !== "pratico"; }), av2 = h("p", { class: "prj-nt", hidden: ge !== "pratico" }, "I lavori pratici partono solo dopo l'approvazione del Direttivo e con l'assicurazione.");
    const o = finestra(c.id ? "Modifica" : "Che cosa c'è da fare?", h("div", { class: "prj-cp" }, h("label", { for: "prj-ct" }, "Scrivilo in poche parole"), te), h("div", { class: "prj-cp" }, h("b", { class: "lb" }, "Che cos'è?"), gg, av2), h("div", { class: "prj-cp" }, h("b", { class: "lb" }, "Chi se ne occupa?"), pe), h("div", { class: "prj-cp" }, h("label", { for: "prj-ce" }, "Entro quando?"), h("small", {}, "Facoltativo"), en),
      h("div", { class: "prj-az" }, btn(c.id ? "Salva" : "Aggiungi e avvisa", "pri", e => occupa(e.currentTarget, async () => { const i = pe.querySelector("input:checked"); if (!te.value.trim()) { te.focus(); throw new Error("Scrivi che cosa c'è da fare."); } if (!i) throw new Error("Scegli chi se ne occupa."); const x = P.persone[+i.value];
        const r = await fai("cosa", { fa: "salva", cosa: { id: c.id, testo: te.value.trim(), entro: en.value, genere: ge, chi: { nome: x.nome, tipo: x.tipo, rif: x.rif } } }); o.via(); H.toast(r.email === false ? "Salvato. Avvisa tu " + x.nome + ": non abbiamo un indirizzo e-mail." : r.email ? "Salvato: " + x.nome + " riceve un'e-mail." : "Salvato.", "ok"); }), { id: "prj-cok" }),
        c.id ? btn("Elimina", "ros", async e => { const b = e.currentTarget; o.via(); if (await chiedi("Eliminare questa cosa da fare?", "«" + c.testo + "»", "Elimina")) occupa(b, () => fai("cosa", { fa: "togli", cosa: { id: c.id } }, "Eliminata.")); }) : null));
  }
  function testoCosa(c, fa) {
    const X = { parere: ["Il tuo parere", c.testo, "Invia il parere"], aiuto: ["Che aiuto ti serve?", "Lo leggono il responsabile e il Referente del Tavolo. Resta nel diario.", "Chiedi aiuto"], "Non posso": ["Non puoi occupartene?", "Avvisiamo il responsabile, che la affida a un'altra persona.", "Avvisa"] }[fa], t = h("textarea", { rows: 4, maxlength: 2000, "aria-label": X[0], placeholder: fa === "Non posso" ? "Motivo (facoltativo)" : "" });
    const o = finestra(X[0], h("p", {}, X[1]), t, h("div", { class: "prj-az" }, btn(X[2], "pri", e => occupa(e.currentTarget, async () => { if (fa === "parere" && !t.value.trim()) throw new Error("Scrivi il tuo parere."); await fai("cosa", { fa, cosa: { id: c.id }, testo: t.value.trim() }, "Inviato."); o.via(); })), btn("Annulla", "", () => o.via())));
  }
  /* ---------------- scheda: le parti si aprono una alla volta */
  function gruppo(opz, sel, fn, vert) { const g = h("div", { class: "prj-gr" + (vert ? " v" : ""), role: "radiogroup" }, opz.map(([v, l]) => h("button", { type: "button", role: "radio", "aria-checked": v === sel ? "true" : "false", onclick: e => { g.querySelectorAll("button").forEach(x => x.setAttribute("aria-checked", x === e.currentTarget)); fn(v); } }, l))); return g; }
  function scegliLista(opz, v0, fn) {
    const o0 = v0 && typeof v0 === "object" ? v0 : { sel: v0 ? [v0] : [], other: "" }, S = new Set(o0.sel || []), O = [...new Set([...opz, ...S])], al = h("input", { type: "text", class: "alt", "aria-label": "Altro", placeholder: "Altro", maxlength: 200, value: o0.other || "", oninput: () => fn() });
    const g = h("div", { class: "prj-gr m" }, O.map(x => h("button", { type: "button", "aria-pressed": S.has(x) ? "true" : "false", onclick: e => { S.has(x) ? S.delete(x) : S.add(x); e.currentTarget.setAttribute("aria-pressed", S.has(x)); fn(); } }, x)), al); g.leggi = () => ({ sel: O.filter(x => S.has(x)), other: al.value.trim() }); return g;
  }
  function schedaP() {
    const p = P, pu = p.puo, ap = p.aperto, corso = p.fase === "In corso" && !p.relazione && pu.gestisci;
    if (p.prossimo && p.prossimo.tipo === "parte" && pu.scheda && prima1 && p.fase === "Scheda") aperte.add(p.prossimo.parte); prima1 = false;
    const riga = (n, t, stato, tono, corpo) => { const k = String(n), on = aperte.has(n), id = "prj-c" + n; return h("div", { class: "prj-pt" + (on ? " on" : ""), id: "prj-p" + n }, h("button", { type: "button", class: "prj-ph", "aria-expanded": on ? "true" : "false", "aria-controls": id, onclick: () => { on ? aperte.delete(n) : aperte.add(n); pagina(true); } }, ic("next", 16), h("b", {}, k + ". " + t), h("small", { class: tono || "" }, tono === "ok" ? ic("ok", 14) : null, stato)), on ? h("div", { class: "prj-pc", id }, corpo()) : null); };
    const S = h("div", { class: "prj-sc" }, p.elenco.map(x => riga(x.n, x.titolo, bz.get(p.id, x.n) && (ap ? pu.scheda : corso) ? "Da salvare" : x.ok ? "Fatta" : "Da compilare", x.ok ? "ok" : ap ? "da" : "", () => parte(x, ap && pu.scheda, corso))));
    const D = p.decisioni.length ? p.decisioni : uno(p.valori.esito) ? [{ esito: uno(p.valori.esito), data: p.valori.appr_data, verbale: p.valori.appr_verbale, motivo: p.valori.appr_modifiche }] : [];
    S.append(riga(8, "Approvazione del Direttivo", D.length ? D[D.length - 1].esito : "Nella fase 3", /^Approvat/.test(D.length ? D[D.length - 1].esito : "") ? "ok" : "", () => D.length ? h("dl", { class: "prj-dl2" }, D.map(d => [h("dt", {}, dIt(d.data) + (d.verbale ? ", verbale n. " + d.verbale : "")), h("dd", {}, d.esito + (d.motivo ? ": " + d.motivo : ""))])) : h("p", { class: "prj-no" }, "La registrano i Coordinatori e il Segretario quando il Direttivo ha deciso.")));
    const R = [["risultati", "Che cosa è stato fatto"], ["n_volontari", "Volontari"], ["ore", "Ore in tutto"], ["risposte", "Risposte del Comune o degli enti"], ["criticita", "Difficoltà e suggerimenti"], ["mantenimento", "Chi se ne prende cura"]].filter(([k]) => val(p.valori[k]));
    S.append(riga(9, "Chiusura e risultati", p.relazione ? "Consegnati" : "A fine progetto", p.relazione ? "ok" : "", () => p.relazione ? h("dl", { class: "prj-dl2" }, R.map(([k, l]) => [h("dt", {}, l), h("dd", {}, val(p.valori[k]))]), p.concluso ? [h("dt", {}, "Presa d'atto del Direttivo"), h("dd", {}, dIt(p.concluso) + (p.valori.presa_verbale ? ", verbale n. " + p.valori.presa_verbale : ""))] : null) : h("p", { class: "prj-no" }, "Si compila quando le cose da fare sono finite.")));
    return sezione("prj-scheda", "Scheda del progetto", h("p", { class: "prj-so" }, ap ? (pu.scheda ? "Si compila un pezzo alla volta, anche in più persone." : "La scrivono il Referente e chi ha delegato. Tu puoi leggerla, aggiungere appunti e scrivere nel diario.") : p.fase === "Decisione" ? "Bloccata: il Direttivo decide su questo testo." : "In sola lettura" + (corso ? ", tranne assicurazione e aggiornamenti." : ".")), S);
  }
  function parte(x, scrivi, corso) {
    const n = x.n, C = PARTI[n].c, W = C.filter(c => c[1] !== "dir" && (scrivi || (corso && DOPO.includes(c[0])))), v0 = P.valori, dz = W.length ? bz.get(P.id, n) : null, out = h("div", {}), V = {}, prima = dz ? dz.prima : {};
    W.forEach(([k]) => { V[k] = dz && k in dz.v ? dz.v[k] : v0[k]; if (!dz) prima[k] = v0[k] == null ? "" : v0[k]; });
    const tocca = () => { bz.set(P.id, n, { v: V, prima }); vedi(); }, F = [];
    const leggi = (c) => { const k = c[0], w = val(v0[k]); if (!w) return null; const o = Array.isArray(c[4]) && Array.isArray(c[4][0]) ? c[4].find(z => z[0] === uno(v0[k])) : null; return h("div", { class: "prj-lt" }, h("small", {}, c[2]), h("p", {}, c[1] === "data" ? dIt(w) : o ? o[1] : w)); };
    C.forEach(c => { const [k, tipo, dom, aiuto, opz, se] = c, id = "prj-f-" + k;
      if (!W.includes(c) || (tipo === "dir" && !P.puo.gestisci)) { const l = leggi(c); if (l) out.append(l); else if (tipo === "dir") out.append(h("div", { class: "prj-lt" }, h("small", {}, dom), h("p", { class: "prj-ro" }, "Da scegliere: lo fanno i Coordinatori, il Referente o il vice del Tavolo"))); return; }
      let i, gr = false; const cur = V[k];
      if (tipo === "area") { i = h("textarea", { id, rows: 3, maxlength: 4000, oninput: e => { V[k] = e.target.value; tocca(); } }); i.value = val(cur); }
      else if (tipo === "testo" || tipo === "data") i = h("input", { id, type: tipo === "data" ? "date" : "text", maxlength: tipo === "data" ? null : 300, value: tipo === "data" ? isoDi(cur) : val(cur), oninput: e => { V[k] = e.target.value; tocca(); } });
      else if (tipo === "dir") i = h("select", { id, onchange: e => { V[k] = e.target.value; tocca(); } }, h("option", { value: "" }, "Scegli…"), [...new Set([...P.direttivo, ...(val(cur) ? [val(cur)] : [])])].map(d => h("option", { value: d, selected: d === val(cur) }, d)));
      else if (tipo === "scelta" || tipo === "uno") { gr = true; i = gruppo(opz, uno(cur), v => { V[k] = v; tocca(); }, tipo === "uno"); }
      else { gr = true; i = scegliLista(tipo === "zone" ? H.zone() : opz, cur, () => { V[k] = i.leggi(); tocca(); }); }
      if (gr) i.setAttribute("aria-label", dom);
      const w = h("div", { class: "prj-cp" }, gr ? h("b", { class: "lb" }, dom) : h("label", { for: id }, dom), aiuto ? h("small", {}, aiuto) : null, i); F.push([w, se]); out.append(w); });
    if (n === 3 && P.puo.nomina && !["Concluso", "Non approvato"].includes(P.fase)) out.prepend(h("div", { class: "prj-az", style: "margin-bottom:14px" }, btn(P.resp ? "Cambia responsabile o vice" : "Scegli responsabile e vice", "", nomina)));
    const ck = (k) => uno(k in V ? V[k] : v0[k]), al = n === 6 ? h("p", { class: "prj-al" }, h("span", { "aria-hidden": "true" }, "⚠️ "), "Senza assicurazione i lavori non possono partire. Puoi comunque finire la scheda.") : null;
    const vedi = () => { F.forEach(([w, se]) => { w.hidden = !!se && (ck(se[0]) !== se[1] || (se[0] === "sic_ass" && ck("sic_lavori") !== "Sì")); }); if (al) al.hidden = !(ck("sic_lavori") === "Sì" && ck("sic_ass") === ASS_NO); };
    if (al && W.length) out.append(al); vedi();
    if (!out.childNodes.length) out.append(h("p", { class: "prj-no" }, "Ancora niente."));
    if (W.length) { const succ = P.elenco.find(y => y.n > n && !y.ok) || P.elenco.find(y => y.n !== n && !y.ok);
      out.append(h("div", { class: "prj-az" }, btn("Salva questa parte", "pri", e => occupa(e.currentTarget, async () => { const m = {}, pr = {}; W.forEach(([k, tp]) => { if (tp === "dir" && !P.puo.gestisci) return; m[k] = V[k] == null ? "" : V[k]; pr[k] = prima[k]; }); const t = P.id; await H.fai("scheda", { id: t, parte: n, valori: m, prima: pr }, T.id).then(r => { bz.set(t, n, null); delete CH[T.id]; if (!P || P.id !== t) return; P = r.progetto; const ok = P.elenco.find(y => y.n === n).ok; if (ok) { aperte.delete(n); if (scrivi && succ) aperte.add(succ.n); } pagina(true); H.toast(ok || !scrivi ? "Salvato." : "Salvato. In questa parte manca ancora qualcosa.", "ok"); const y = box.querySelector("#prj-p" + (ok && scrivi && succ ? succ.n : n)); if (y && y.getBoundingClientRect().top < 60) y.scrollIntoView({ block: "start" }); }); }), { "data-salva": n }),
        dz ? btn("Scarta le modifiche", "tr", () => { bz.set(P.id, n, null); pagina(true); }) : null, x.da ? h("small", { class: "prj-m" }, "Ultima modifica: " + x.da + ", " + dIt(x.t, true)) : null)); }
    else if (x.da) out.append(h("small", { class: "prj-m" }, "Scritta da " + x.da + ", " + dIt(x.t, true)));
    return out;
  }
  /* ---------------- 2.20 relazione di progetto: Word e PDF, da scaricare o allegare alla scheda (contenuto e impaginazione in relprog.js) */
  const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const scarica = (nome, bytes, mime) => { const u = URL.createObjectURL(new Blob([bytes], { type: mime })), a = h("a", { href: u, download: nome }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
  const inB64 = (u) => { let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const daB64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  /* immagine pronta per il documento: JPEG ridotto (i loghi restano PNG) */
  async function perDoc(src, lato, png) { const im = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error("Immagine non leggibile.")); i.src = src; }), k = Math.min(1, lato / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); const g = c.getContext("2d"); if (!png) { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); } g.drawImage(im, 0, 0, c.width, c.height); return { bytes: daB64(c.toDataURL(png ? "image/png" : "image/jpeg", .8).split(",")[1]), est: png ? "png" : "jpg", w: c.width, h: c.height }; }
  /* 2.23: la pagina la scrivono Referente, vice e delegati (p.relScrivi); tutto il Tavolo vede l'anteprima; Word e PDF li crea, scarica e allega solo il Referente o il vice (p.puo.rel) */
  const testoRel = async (p) => (await H.rel({ id: p.id, fa: "apri", sola: true }, T.id)).testo;
  function relazione() {
    const p = P, L = p.relazioni || [], pg = p.pagina || { ver: 0 }, crea = !!H.relazione && pg.ver > 0, sc = !!p.puo.rel, ap = () => vaiA(p.id + "/relazione"); if (!L.length && !pg.ver && !p.relScrivi) return null;
    return sezione("prj-rel", "Relazione di progetto",
      h("button", { type: "button", class: "prj-rc", id: "prj-rela", onclick: ap }, h("span", { class: "prj-e", "aria-hidden": "true" }, "📝"), h("span", {}, h("b", {}, pg.ver ? (p.relScrivi ? "Apri e continua a scrivere" : "Leggi la relazione") : p.relScrivi ? "Scrivi la relazione" : "Relazione non ancora scritta"), h("small", {}, pg.ver ? "Ultima modifica: " + pg.da + ", " + dIt(pg.t, true) : "Una pagina con titoli, testo, tabelle e foto. Si può partire dalla scheda.")), ic("next", 17)),
      p.relScrivi ? importaF() : null,
      L.length ? h("p", { class: "prj-so rl" }, "Documenti allegati alla scheda") : null,
      L.length ? h("ul", { class: "prj-cd" }, L.map(r => { const w = r.mime !== "application/pdf", tit = "Revisione " + r.rev + (w ? ", Word" : ", PDF"), so = h("small", {}, [r.fase ? "Fase " + r.fase : "", r.da, dIt(r.quando, true)].filter(Boolean).join(" · ")); return h("li", {}, ic("pag", 19), h("div", { class: "t" },
          !sc && w ? h("span", {}, tit) : h("button", { type: "button", class: "prj-tx", title: sc ? "Scarica " + r.nome : "Vedi l'anteprima", onclick: e => occupa(e.currentTarget, async () => { const f = await H.file(p.id, r.id, T.id, !sc); if (sc) scarica(r.nome, daB64(f.b64), r.mime); else await mostraPdf("Relazione, revisione " + r.rev, daB64(f.b64)); }) }, tit), so),
        sc ? h("button", { type: "button", class: "prj-x s", "aria-label": "Togli dalla scheda la revisione " + r.rev + (w ? " in Word" : " in PDF"), onclick: async e => { const b = e.currentTarget; if (await chiedi("Togliere questo file dalla scheda?", "«" + r.nome + "». Resta 30 giorni nel cestino di Drive.", "Togli")) occupa(b, () => fai("relazione_togli", { file: r.id }, "File tolto dalla scheda.")); } }, ic("x", 15)) : null); })) : null,
      crea ? h("div", { class: "prj-az" }, btn("Anteprima PDF", "", e => occupa(e.currentTarget, async () => anteprima(await testoRel(p))), { id: "prj-relv" }), sc ? btn("Crea Word e PDF", "", e => occupa(e.currentTarget, async () => formRel(await testoRel(p))), { id: "prj-relb" }) : null) : null,
      (crea || L.length) && !sc ? h("p", { class: "prj-so" }, "Word e PDF li crea e li scarica il Referente del Tavolo o il vice.") : null);
  }
  /* 2.23 – importa una relazione già fatta: il Word diventa la pagina da modificare; il PDF resta un documento allegato alla scheda (solo Referente e vice) */
  function importaF() {
    const p = P, sc = !!p.puo.rel, fi = h("input", { type: "file", id: "prj-if", hidden: true, accept: ".docx," + DOCX + (sc ? ",.pdf,application/pdf" : ""), onchange: () => { const f = fi.files[0]; fi.value = ""; if (!f) return; if (/\.pdf$/i.test(f.name)) { if (sc) pdfGia(f); else H.toast("Un PDF lo allega il Referente del Tavolo. Per scriverci dentro importa il documento Word.", "warn"); return; } if (!/\.docx$/i.test(f.name)) { H.toast(/\.doc$/i.test(f.name) ? "È un vecchio file .doc: aprilo in Word e salvalo come .docx." : "Scegli un documento Word (.docx)" + (sc ? " o PDF." : "."), "warn"); return; } scegliDove(f); } });
    return [h("button", { type: "button", class: "prj-ag", id: "prj-imp", onclick: () => fi.click() }, ic("file", 16), "Importa una relazione già fatta " + (sc ? "(Word o PDF)" : "(Word)")), fi];
  }
  const vaiRel = (x) => { subito = x; vaiA(P.id + "/relazione"); };
  function scegliDove(f) {
    if (!(P.pagina && P.pagina.ver)) { vaiRel({ file: f, dove: "sostituisci" }); return; }
    const o = finestra("La relazione è già iniziata", h("p", {}, "Dove metto il testo di «" + f.name + "»?"), h("div", { class: "prj-es" }, [["fondo", "➕", "In fondo", "Il testo di adesso resta"], ["sostituisci", "🔁", "Al posto del testo di adesso", "Il testo che c'è ora si perde"]].map(([k, e, t, x]) => h("button", { type: "button", "data-dove": k, onclick: () => { o.via(); vaiRel({ file: f, dove: k }); } }, h("span", { "aria-hidden": "true" }, e), h("span", {}, h("b", {}, t), h("small", {}, x))))), h("div", { class: "prj-az" }, btn("Annulla", "", () => o.via())));
  }
  async function pdfGia(f) {
    if (f.size > 8 * 1048576) { H.toast("File troppo grande: massimo 8 MB.", "warn"); return; } const L = (P.relazioni || []).length;
    if (!await chiedi("Allegare questo PDF alla scheda?", "«" + f.name + "» diventa la relazione allegata al progetto. Il testo di un PDF non si modifica nella pagina: per quello importa il documento Word." + (L ? " Se il Direttivo non ha ancora deciso, prende il posto di quella allegata adesso." : ""), "Allega")) return;
    occupa(box.querySelector("#prj-imp"), async () => fai("relazione", { files: [{ name: f.name, mime: "application/pdf", b64: inB64(new Uint8Array(await f.arrayBuffer())) }] }, "PDF allegato alla scheda."));
  }
  /* ---------------- 2.23.1 responsabile e vice del progetto: li scelgono e li cambiano i Coordinatori, il Referente o il vice del Tavolo */
  function nomina() {
    const p = P, S = (id, v) => h("select", { id }, h("option", { value: "" }, "Scegli…"), [...new Set([...(p.direttivo || []), ...(v ? [v] : [])])].map(d => h("option", { value: d, selected: d === v }, d))), a = S("prj-rs", p.resp), b = S("prj-vs2", p.vice);
    const o = finestra("Chi segue il progetto?", h("p", {}, "Sono due componenti del Direttivo. Si possono cambiare finché il progetto è aperto."), campoV("prj-rs", "Responsabile", a), campoV("prj-vs2", "Vice, che lo sostituisce", b), h("p", { class: "prj-so" }, "Chi entra e chi esce riceve un avviso. Per scrivere scheda e relazione serve la delega."),
      h("div", { class: "prj-az" }, btn("Salva", "pri", e => occupa(e.currentTarget, async () => { if (!a.value) { a.focus(); throw new Error("Scegli il responsabile."); } if (a.value === b.value) { b.focus(); throw new Error("Responsabile e vice devono essere due persone diverse."); } await fai("responsabili", { resp: a.value, vice: b.value }, "Salvato."); o.via(); }), { id: "prj-rsok" }), btn("Annulla", "", () => o.via())));
  }
  /* ---------------- 2.23 deleghe: chi altro scrive scheda e relazione di questo progetto */
  /* 2.27 esterni e associazioni invitati in questo progetto; che cosa vedono in più lo decide chi guida il Tavolo */
  const OV = [["file", "File del progetto", "L'archivio su Google Drive"], ["odg", "Ordine del giorno", "Punti, allegati e collegamento video delle riunioni"], ["appunti", "Appunti del Tavolo", "Li legge e ne propone di nuovi"], ["progetti", "Altri progetti del Tavolo", "In sola lettura"]];
  async function ospiti() {
    const p = P; let r; try { r = await H.fai("ospiti_elenco", { id: p.id }, T.id); } catch (e) { err(e); return; } if (P !== p) return;
    const k = (x) => x.tipo + "|" + x.rif, S = new Map(p.ospiti.map(x => [k(x), { tipo: x.tipo, rif: x.rif, nome: x.nome, vede: { ...(x.vede || {}) } }])), L = r.ospitabili.slice(); p.ospiti.forEach(x => { if (!L.some(y => k(y) === k(x))) L.unshift({ ...x, nota: "Già nel Tavolo o senza tessera" }); });
    const q = h("input", { type: "search", id: "prj-oq", placeholder: "Cerca una persona o un'associazione", "aria-label": "Cerca una persona o un'associazione", oninput: () => dis() }), li = h("div", { class: "prj-pe prj-osl" });
    const dis = () => { const t = q.value.trim().toLowerCase(), V = L.filter(x => !t || (x.nome + " " + (x.nota || "")).toLowerCase().includes(t)).sort((a, b) => (S.has(k(b)) - S.has(k(a)))); li.replaceChildren(...V.slice(0, 60).map(x => { const o = S.get(k(x));
      return h("div", { class: "prj-os" }, h("label", {}, av(x.nome, true), h("span", {}, h("b", {}, x.nome), h("small", {}, [x.tipo === "Associazione" ? "Associazione" : "", x.nota].filter(Boolean).join(" · "))), h("input", { type: "checkbox", "data-osp": x.rif, checked: !!o, onchange: e => { if (e.target.checked) S.set(k(x), { tipo: x.tipo, rif: x.rif, nome: x.nome, vede: {} }); else S.delete(k(x)); const f = x.rif; dis(); const n = li.querySelector('[data-osp="' + f + '"]'); if (n) n.focus(); } })),
        o && r.visibilita ? h("div", { class: "prj-ov2", role: "group", "aria-label": "Che cosa vede in più " + x.nome }, h("small", {}, "Può vedere anche:"), OV.map(([c, l, d]) => h("label", { title: d }, h("input", { type: "checkbox", "data-vede": c, checked: !!o.vede[c], onchange: e => { if (e.target.checked) o.vede[c] = 1; else delete o.vede[c]; } }), l))) : null); }), V.length ? "" : h("p", { class: "prj-no" }, L.length ? "Nessun risultato." : "Nessun esterno registrato: li aggiungono i Coordinatori nel Gestionale, in «Partecipanti esterni» e «Associazioni».")); };
    dis();
    const o = finestra("Esterni del progetto", h("p", {}, "Chi inviti qui vede solo questo progetto con i suoi appunti, le date delle riunioni e i resoconti del Tavolo. Chi fa già parte del Tavolo non va invitato."), h("div", { class: "prj-cp" }, q), li,
      h("p", { class: "prj-so" }, r.visibilita ? "Per far scrivere scheda e relazione a una persona usa poi «Scegli chi scrive»." : "Che cosa vedono in più lo decidono il Referente e il vice del Tavolo o i Coordinatori."),
      h("div", { class: "prj-az" }, btn("Salva", "pri", e => occupa(e.currentTarget, async () => { const z = await fai("ospiti", { ospiti: [...S.values()].map(x => ({ tipo: x.tipo, rif: x.rif, vede: x.vede })) }); o.via(); H.toast((z.senza || []).length ? "Salvato. Avvisa tu " + z.senza.join(", ") + ": manca un indirizzo e-mail." : "Salvato.", "ok"); }), { id: "prj-osok" }), btn("Annulla", "", () => o.via())));
  }
  function delega() {
    const L = P.delegabili || [], k = (x) => x.tipo + "|" + (x.rif || x.nome), D = new Set((P.delegati || []).map(k)), pe = h("div", { class: "prj-pe" }, L.map((x, i) => h("label", {}, av(x.nome, true), h("span", {}, h("b", {}, x.nome), h("small", {}, x.nota)), h("input", { type: "checkbox", value: i, checked: D.has(k(x)) }))));
    const o = finestra("Chi scrive in questo progetto?", h("p", {}, P.puo.rel ? "Scegli chi può compilare la scheda e scrivere la relazione insieme al Referente e al vice. Vale solo per questo progetto." : "Scegli quali esterni possono compilare la scheda e scrivere la relazione. Aderenti, volontari e Direttivo li sceglie il Referente del Tavolo."), L.length ? pe : h("p", { class: "prj-no" }, P.puo.rel ? "Nel Tavolo non ci sono altre persone da scegliere." : "Nessun esterno partecipa al progetto: prima invitalo."), h("p", { class: "prj-so" }, "Per le associazioni si scelgono le singole persone. Word e PDF restano al Referente e al vice."),
      h("div", { class: "prj-az" }, L.length ? btn("Salva", "pri", e => occupa(e.currentTarget, async () => { const r = await fai("delega", { persone: [...pe.querySelectorAll("input:checked")].map(i => { const x = L[+i.value]; return { nome: x.nome, tipo: x.tipo, rif: x.rif }; }) }); o.via(); H.toast((r.senza || []).length ? "Salvato. Avvisa tu " + r.senza.join(", ") + ": non abbiamo un indirizzo e-mail." : "Salvato.", "ok"); }), { id: "prj-dlok" }) : null, btn("Annulla", "", () => o.via())));
  }
  /* ---------------- 2.23 appunti del progetto */
  const accorcia = (t, n) => t.length > n ? t.slice(0, n).replace(/\s+\S*$/, "") + "…" : t;
  function appunti() {
    const p = P, L = p.appunti, vivo = !["Concluso", "Non approvato"].includes(p.fase); if (!L || (!L.length && !(p.puo.note && vivo))) return null; const puoi = p.puo.note && vivo;
    return sezione("prj-app", "Appunti del progetto", h("p", { class: "prj-so" }, p.relScrivi ? "Li aggiunge chiunque nel Tavolo. Da qui si mettono nella relazione." : "Li aggiunge chiunque nel Tavolo. Chi scrive la relazione può usarli."),
      puoi ? h("div", { class: "prj-az" }, btn([ic("piu", 16), "Nuovo appunto"], "", nuovoAppunto, { id: "prj-an" }), H.appunto ? btn("Collega un mio appunto", "", collega, { id: "prj-ac" }) : null) : null,
      L.length ? h("div", { class: "prj-apl" }, L.map(a => h("article", { class: "prj-ap", "data-ap": a.id }, h("header", {}, h("b", {}, a.titolo), a.togli && vivo ? h("button", { type: "button", class: "prj-x s", "data-togli": a.id, "aria-label": "Togli dal progetto l'appunto " + a.titolo, onclick: async e => { const b = e.currentTarget; if (await chiedi("Togliere questo appunto dal progetto?", "«" + a.titolo + "». " + (a.app ? "Resta nei tuoi Appunti." : a.come === "Aderente" || a.come === "Volontario" || a.come === "Esterno" ? "Si elimina con le sue foto." : "Resta negli Appunti di " + a.autore + ".") + (a.usato ? " Quello che è già nella relazione non cambia." : ""), "Togli")) occupa(b, () => fai("appunto", { fa: "togli", appunto: a.id }, "Appunto tolto dal progetto.")); } }, ic("x", 15)) : null),
          h("small", {}, [a.autore, dIt(a.quando, true), a.files.length ? a.files.length + " file" : ""].filter(Boolean).join(" · "), a.usato ? h("span", { class: "prj-us" }, ic("ok", 13), "Già usato") : null), a.estratto ? h("p", {}, accorcia(a.estratto, 220)) : null,
          h("div", { class: "prj-apz" }, a.lungo || a.files.length ? btn("Leggi tutto", "q", e => occupa(e.currentTarget, () => leggiAppunto(a)), { "data-leggi": a.id }) : null, p.relScrivi ? btn(a.usato ? "Aggiungi di nuovo" : "Aggiungi alla relazione", "q", () => vaiRel({ appunto: a.id }), { "data-usa": a.id }) : null, a.app && H.appunto ? btn("Modifica negli Appunti", "q", () => H.appunto(a.app)) : null)))) : h("p", { class: "prj-no" }, "Ancora nessun appunto."));
  }
  const apriUrl = (u) => { const a = h("a", { href: u, target: "_blank", rel: "noopener" }); document.body.append(a); a.click(); a.remove(); };
  async function leggiAppunto(a) {
    const r = (await H.rel({ id: P.id, fa: "appunto_leggi", appunto: a.id }, T.id)).appunto, F = Object.fromEntries(r.files.map(f => [f.id, f])), c = h("div", { class: "prj-lg" }), im = (f) => /^image\//.test(f.mime), foto = (f) => { const b = h("button", { type: "button", class: "prj-ft", "aria-label": "Apri la foto " + f.nome }, h("span", { class: "prj-sp" })); blobDi({ file: f }).then(u => { b.replaceChildren(h("img", { src: u, alt: f.nome })); b.onclick = () => apriUrl(u); }).catch(() => { b.textContent = "Foto non disponibile"; }); return b; };
    c.append(...RELPAG.pulisci(r.testo).childNodes); const viste = new Set(); c.querySelectorAll("figure").forEach(g => { const f = F[g.getAttribute("data-f")]; if (f && im(f)) { viste.add(f.id); g.replaceWith(foto(f)); } else g.remove(); });
    r.files.filter(f => !viste.has(f.id)).forEach(f => c.append(im(f) ? foto(f) : btn([ic("file", 16), f.nome], "", e => occupa(e.currentTarget, async () => apriUrl(await blobDi({ file: f }))))));
    finestra(r.titolo, h("p", { class: "prj-m" }, r.autore + ", " + dIt(r.quando)), c.childNodes.length ? c : h("p", { class: "prj-no" }, "Senza testo."));
  }
  function nuovoAppunto() {
    const p = P, B = bz.get(p.id, "app") || {}, tok = B.tok || "pap" + Date.now().toString(36) + Math.random().toString(36).slice(2, 14); let F = [];
    const salva = () => bz.set(p.id, "app", t.value || x.value ? { t: t.value, x: x.value, tok } : null), t = h("input", { type: "text", id: "prj-at", maxlength: 160, oninput: salva }), x = h("textarea", { id: "prj-ax", rows: 6, maxlength: 10000, oninput: salva }); t.value = B.t || ""; x.value = B.x || "";
    const li = h("div", { class: "prj-af2" }), mostra = () => li.replaceChildren(...F.map(f => h("span", {}, f.name, h("button", { type: "button", "aria-label": "Togli " + f.name, onclick: () => { F = F.filter(y => y !== f); mostra(); } }, ic("x", 13)))));
    const inp = h("input", { type: "file", id: "prj-af", accept: "image/*,application/pdf", multiple: true, hidden: true, onchange: async () => { const L = [...inp.files]; inp.value = ""; bf.disabled = true; for (const f of L) { if (F.length >= 6) { H.toast("Massimo 6 file per appunto.", "warn"); break; } try { F.push(await prepara(f)); } catch (e) { err(e); } } bf.disabled = false; mostra(); } }), bf = btn([ic("foto", 17), "Foto o PDF"], "", () => inp.click());
    const o = finestra("Nuovo appunto", h("div", { class: "prj-cp" }, h("label", { for: "prj-at" }, "Titolo"), t), h("div", { class: "prj-cp" }, h("label", { for: "prj-ax" }, "Testo"), h("small", {}, "Per un elenco comincia le righe con «-»"), x), bf, inp, li, h("p", { class: "prj-so" }, "Lo leggono le persone del Tavolo, il Direttivo e gli esterni del progetto" + (H.appunto ? "; lo ritrovi anche nei tuoi Appunti" : "") + ". Non scrivere dati di altri cittadini né dati sulla salute; nelle foto evita volti e targhe."),
      h("div", { class: "prj-az" }, btn("Aggiungi al progetto", "pri", e => occupa(e.currentTarget, async () => { if (!t.value.trim()) { t.focus(); throw new Error("Scrivi un titolo per l'appunto."); } if (!x.value.trim() && !F.length) { x.focus(); throw new Error("Scrivi il testo dell'appunto o aggiungi una foto."); } if (bf.disabled) throw new Error("Aspetta che i file siano pronti."); await fai("appunto", { fa: "crea", titolo: t.value.trim(), testo: x.value.trim(), files: F, token: tok }); bz.set(p.id, "app", null); o.via(); H.toast("Appunto aggiunto al progetto.", "ok"); }), { id: "prj-aok" }), btn("Annulla", "", () => o.via()))); if (!B.t) t.focus();
  }
  async function collega() {
    const b = box.querySelector("#prj-ac"); await occupa(b, async () => {
      const L = (await H.rel({ id: P.id, fa: "appunti" }, T.id)).appunti; if (!L.length) { H.toast("Non hai altri appunti da collegare: scrivine uno nuovo.", "warn"); return; }
      const al = h("p", { class: "prj-al", hidden: true }, "Un appunto personale collegato si può leggere, con i suoi allegati: lo vedono il Tavolo, aderenti ed esterni compresi, e il Direttivo."), pe = h("div", { class: "prj-pe", onchange: () => { al.hidden = ![...pe.querySelectorAll("input:checked")].some(i => !L[+i.dataset.i].pubblicato); } }, L.map((a, i) => h("label", {}, h("span", { class: "prj-e", "aria-hidden": "true" }, "🗒️"), h("span", {}, h("b", {}, a.titolo || "Senza titolo"), h("small", {}, (a.pubblicato ? "Pubblicato al Direttivo" : "Personale") + " · " + dIt(a.quando, true))), h("input", { type: "checkbox", value: a.id, "data-i": i }))));
      const o = finestra("Collega i tuoi appunti", h("p", {}, "Il testo resta uno solo: se lo cambi negli Appunti, cambia anche qui."), pe, al, h("div", { class: "prj-az" }, btn("Collega", "pri", e => occupa(e.currentTarget, async () => { const S = [...pe.querySelectorAll("input:checked")].map(i => i.value); if (!S.length) throw new Error("Scegli almeno un appunto."); await fai("appunto", { fa: "collega", appunti: S }, S.length === 1 ? "Appunto collegato." : "Appunti collegati."); o.via(); }), { id: "prj-acok" }), btn("Annulla", "", () => o.via())));
    });
  }
  /* pagina della relazione (relpagina.js) */
  function paginaRel() {
    const p = P, t = T, w = subito; subito = null; RELPAG.apri(box, { subito: w, appunti: () => p.appunti || [], id: p.id, progetto: p, toast: H.toast, dire, torna: () => vaiA(p.id), prepara, rel: (d) => H.rel(d, t.id), file: (id) => H.file(p.id, id, t.id), anteprima: H.relazione ? anteprima : null, esporta: H.relazione && p.puo.rel ? formRel : null });
  }
  async function documento(p, testo) {
    const A = await H.relazione(T.id, p.id), foto = {}; let no = 0;
    for (const id of RELPROG.fotoIn(testo)) if (!foto[id]) try { const f = await H.file(p.id, id, T.id); foto[id] = await perDoc("data:" + f.mime + ";base64," + f.b64, 1100); } catch (e) { no++; }
    if (no) H.toast(no === 1 ? "Una foto non si apre: nel documento manca." : no + " foto non si aprono: nel documento mancano.", "warn");
    const d = RELPROG.daPagina(testo + tabAll(p, testo), p, { foto, marchio: A.marchio }); if (A.logo) try { d.logo = await perDoc(A.logo, 500, true); } catch (e) { }
    return { d, A };
  }
  async function anteprima(testo) {
    if (RELPAG.vuoto(testo)) { H.toast("La relazione è ancora vuota.", "warn"); return; }
    const x = await documento(P, testo); await mostraPdf("Anteprima della relazione", await RELPROG.pdf(x.d, x.A));
  }
  /* le pagine del PDF disegnate a schermo, con la scritta «ANTEPRIMA»: nessun file da scaricare o stampare. Il lettore (pdf.js, Apache-2.0) sta nella cartella «anteprima» e si carica solo qui */
  let lettore = null;
  async function apriPdf(bytes) {
    const base = new URL("anteprima/", document.baseURI).href;
    try { lettore = lettore || await import(base + "pdf.min.mjs"); } catch (e) { throw new Error(location.protocol === "file:" ? "L'anteprima si vede nell'app installata, non nel file aperto dal computer." : "Per la prima anteprima serve la rete: riprova."); }
    lettore.GlobalWorkerOptions.workerSrc = base + "pdf.worker.min.mjs"; return lettore.getDocument({ data: bytes, isEvalSupported: false, enableXfa: false }).promise;
  }
  /* pagine del PDF dentro un elemento già a schermo; marca = scritta di traverso. Restituisce la funzione dello zoom */
  async function paginePdf(el, doc, marca) {
    let zoom = 1, oss = null; const p1 = await doc.getPage(1), v1 = p1.getViewport({ scale: 1 });
    async function pagina1(c) {
      const n = +c.dataset.n, pg = await doc.getPage(n), dpr = Math.min(2, window.devicePixelRatio || 1), v = pg.getViewport({ scale: c.clientWidth / pg.getViewport({ scale: 1 }).width * dpr }); if (!c.isConnected || !c.clientWidth) return; c.width = Math.round(v.width); c.height = Math.round(v.height); c.style.aspectRatio = v.width + "/" + v.height;
      const g = c.getContext("2d"); await pg.render({ canvasContext: g, viewport: v }).promise; if (marca) { g.save(); g.translate(c.width / 2, c.height / 2); g.rotate(-Math.PI / 4); g.textAlign = "center"; g.font = "700 " + Math.round(c.width / 7) + "px sans-serif"; g.fillStyle = "rgba(140,30,30,.10)"; g.fillText(marca, 0, 0); g.restore(); } c.dataset.ok = "1";
    }
    function disegna() { if (oss) oss.disconnect(); const su = el.scrollHeight ? el.scrollTop / el.scrollHeight : 0; el.replaceChildren(...Array.from({ length: doc.numPages }, (x, i) => h("canvas", { "data-n": i + 1, role: "img", "aria-label": "Pagina " + (i + 1), style: "width:" + Math.round(zoom * 100) + "%;aspect-ratio:" + v1.width + "/" + v1.height })));
      oss = new IntersectionObserver(L => L.forEach(x => { if (x.isIntersecting) { oss.unobserve(x.target); pagina1(x.target).catch(() => { }); } }), { root: el, rootMargin: "600px" }); el.querySelectorAll("canvas").forEach(c => oss.observe(c)); el.scrollTop = su * el.scrollHeight; }
    disegna(); el.focus({ preventScroll: true }); return (d) => { const z = Math.min(2.5, Math.max(.5, zoom + d)); if (z !== zoom) { zoom = z; disegna(); } };
  }
  const tastiZoom = (fn) => [h("button", { type: "button", class: "prj-x", "aria-label": "Rimpicciolisci", onclick: () => fn(-.25) }, "−"), h("button", { type: "button", class: "prj-x", "aria-label": "Ingrandisci", onclick: () => fn(.25) }, "+")];
  async function mostraPdf(titolo, bytes) {
    const doc = await apriPdf(bytes); let scala = () => { };
    const el = h("div", { class: "prj-pv", tabindex: "0", "aria-label": titolo + ", " + doc.numPages + " pagine", oncontextmenu: e => e.preventDefault() }), o = finestra(titolo, h("div", { class: "prj-pz" }, h("small", {}, doc.numPages + (doc.numPages === 1 ? " pagina" : " pagine") + " · solo da leggere"), tastiZoom(d => scala(d))), el);
    o.classList.add("prj-pvo"); scala = await paginePdf(el, doc, "ANTEPRIMA");
  }
  /* ---------------- 2.28 allegati del progetto da presentare: elenco numerato, un file per voce; una voce senza file è «da preparare» */
  const VEDE = /^(image\/(jpeg|png|webp)|application\/pdf)$/, pesoA = (n) => !n ? "" : n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " KB" : (n / 1048576).toFixed(1).replace(".", ",") + " MB";
  const xh = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const mancanoAll = () => { const L = (P.allegati || []).filter(x => !x.file); return L.length ? (L.length === 1 ? "Manca ancora un allegato: " : "Mancano ancora " + L.length + " allegati: ") + L.map(x => "«" + x.titolo + "»").join(", ") + ". " : ""; };
  /* nella relazione in Word e PDF l'elenco si aggiunge da solo, se chi scrive non ha già fatto un capitolo «Allegati» */
  const tabAll = (p, testo) => { const L = (p.allegati || []).filter(x => x.file); return !L.length || /<h2>\s*(\d+(\.\d+)*[.)]?\s*)?allegati\s*<\/h2>/i.test(testo) ? "" : "<h2>Allegati</h2><table><tr><th>N.</th><th>Documento</th><th>Note</th></tr>" + L.map((x) => "<tr><td>" + (p.allegati.indexOf(x) + 1) + "</td><td>" + xh(x.titolo) + "</td><td>" + xh(x.nota) + "</td></tr>").join("") + "</table>"; };
  function allegati() {
    const p = P, L = p.allegati, sc = p.allScrivi; if (!L || (!L.length && !sc)) return null; const con = L.filter(x => x.file).length;
    const apriA = (x) => async (e) => occupa(e.currentTarget, async () => { const im = /^image\//.test(x.file.mime), ve = VEDE.test(x.file.mime), f = await H.file(p.id, x.file.id, T.id, ve); if (!ve) { scarica(x.file.nome, daB64(f.b64), x.file.mime); return; } if (im) { const o = finestra(x.titolo, h("img", { class: "prj-alf", alt: x.titolo, src: "data:" + x.file.mime + ";base64," + f.b64 })); o.classList.add("prj-pvo"); } else { const by = daB64(f.b64), doc = await apriPdf(by.slice()); let z = () => { }; const el = h("div", { class: "prj-pv", tabindex: "0", "aria-label": x.titolo }), o = finestra(x.titolo, h("div", { class: "prj-pz" }, h("small", {}, doc.numPages + (doc.numPages === 1 ? " pagina" : " pagine")), tastiZoom(d => z(d))), el); o.classList.add("prj-pvo"); z = await paginePdf(el, doc); } });
    return sezione("prj-all", "Allegati da presentare",
      h("p", { class: "prj-so" }, sc ? "I documenti che accompagnano il progetto quando si presenta: planimetrie, foto, preventivi, autorizzazioni. I file di lavoro restano nell'archivio Drive." : p.fase === "Decisione" ? "Bloccati: il Direttivo decide su questi documenti." : "I documenti che accompagnano il progetto quando si presenta."),
      L.length ? h("ol", { class: "prj-cd prj-aa" }, L.map((x, i) => h("li", { "data-a": x.id, class: x.file ? "" : "man" }, h("span", { class: "prj-an", "aria-label": "Allegato " + (i + 1) }, i + 1), h("div", { class: "t" }, x.file && (VEDE.test(x.file.mime) || p.allScarica) ? h("button", { type: "button", class: "prj-tx", title: VEDE.test(x.file.mime) ? "Apri" : "Scarica", onclick: apriA(x) }, x.titolo) : h("span", {}, x.titolo),
        h("small", {}, x.nota ? h("span", { class: "nt" }, x.nota) : null, x.file ? [x.file.nome, pesoA(x.file.dim), x.visto ? "visto dal Direttivo" : ""].filter(Boolean).join(" · ") : null)), x.file ? null : h("em", { class: "prj-dp" }, "Da preparare"), sc && !(x.visto && p.fase === "In corso") ? h("button", { type: "button", class: "prj-x s", "aria-label": "Modifica l'allegato " + (i + 1) + ", " + x.titolo, title: "Modifica", onclick: () => formAll(x) }, ic("penna", 16)) : null))) : null,
      sc ? h("button", { type: "button", class: "prj-ag", id: "prj-alln", onclick: () => formAll() }, ic("piu", 16), "Aggiungi un allegato") : null,
      con && p.allScarica && typeof RELPROG !== "undefined" && RELPROG.zip ? h("div", { class: "prj-az" }, btn("Scarica tutto insieme", "", e => occupa(e.currentTarget, () => fascicolo(p)), { id: "prj-allz" })) : null);
  }
  /* fascicolo: la relazione allegata alla scheda (ultima revisione, PDF) e gli allegati numerati, in un solo file ZIP */
  async function fascicolo(p) {
    const Z = {}, no = [], pul = (s) => s.replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, "_").trim().slice(0, 90), r = p.puo.rel ? (p.relazioni || []).filter(x => x.mime === "application/pdf").sort((a, b) => b.rev - a.rev)[0] : null; let i = 0;
    if (r) try { Z["00 - Relazione di progetto.pdf"] = daB64((await H.file(p.id, r.id, T.id)).b64); } catch (e) { no.push("Relazione"); }
    for (const x of p.allegati) { i++; if (!x.file) continue; const est = (x.file.nome.match(/\.[a-z0-9]{2,5}$/i) || [""])[0]; try { Z[String(i).padStart(2, "0") + " - " + pul(x.titolo) + est] = daB64((await H.file(p.id, x.file.id, T.id)).b64); } catch (e) { no.push(x.titolo); } }
    if (!Object.keys(Z).length) throw new Error("Nessun file da scaricare."); scarica(pul(p.id + " - " + p.titolo) + ".zip", RELPROG.zip(Z), "application/zip"); if (no.length) H.toast("Non si aprono e mancano nel file: " + no.join(", ") + ".", "warn");
  }
  const senzaEst = (n) => n.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[_]+/g, " ").trim();
  function formAll(x, da) {
    x = x || {}; let nuovo = da || null; const p = P, i = (p.allegati || []).findIndex(y => y.id === x.id), tok = "a" + Date.now() + Math.random().toString(36).slice(2), ti = h("input", { type: "text", id: "prj-alt", maxlength: 160, value: x.titolo || (da && da.drive ? senzaEst(da.drive.n) : ""), placeholder: "Per esempio: Planimetria della piazza" }), no = h("textarea", { id: "prj-alnt", rows: 2, maxlength: 600 }); no.value = (da && da.nota) || x.nota || ""; if (da && da.titolo) ti.value = da.titolo;
    const st = h("div", { class: "prj-als", role: "status" }), vedi = () => { const f = nuovo ? (nuovo.drive ? { nome: nuovo.drive.n, come: "Dall'archivio Drive: si allega una copia" } : { nome: nuovo.file.name, come: "Dal dispositivo · " + pesoA(nuovo.file.dim) }) : x.file ? { nome: x.file.nome, come: pesoA(x.file.dim) } : null; st.replaceChildren(f ? h("div", {}, h("b", {}, f.nome), h("small", {}, f.come)) : h("small", {}, "Nessun file: resta «Da preparare».")); };
    const inp = h("input", { type: "file", id: "prj-alf", hidden: true, onchange: async () => { const f = inp.files[0]; inp.value = ""; if (!f) return; await occupa(bd, async () => { if (/^image\/(?!vnd)/.test(f.type)) { const q = await prepara(f); nuovo = { file: Object.assign(q, { dim: Math.round(q.b64.length * 3 / 4) }) }; } else { if (f.size > 10 * 1048576) throw new Error("File troppo grande: massimo 10 MB."); nuovo = { file: { name: f.name, dim: f.size, b64: inB64(new Uint8Array(await f.arrayBuffer())) } }; } if (!ti.value.trim()) ti.value = senzaEst(f.name); vedi(); }); } });
    const bd = btn([ic("file", 17), "Dal dispositivo"], "", () => inp.click(), { id: "prj-ald" }), dr = p.archivio && p.archivio.v.length && H.arch && (p.archivio.sc || p.puo.nomina) ? btn([h("span", { "aria-hidden": "true" }, "🗂️"), "Dall'archivio Drive"], "", () => { const t = ti.value.trim(), n = no.value.trim(); o.via(); PRGARCH.apri(Object.assign(arcO(), { scegli: "Scegli il file da allegare", allega: (v) => formAll(x, { drive: v, titolo: t || "", nota: n }) })); }, { id: "prj-alr" }) : null;
    const sposta = (d) => btn(d < 0 ? "Sposta su" : "Sposta giù", "", e => occupa(e.currentTarget, async () => { await fai("allegato", { fa: "sposta", voce: x.id, di: d }); o.via(); }));
    const o = finestra(x.id ? "Allegato " + (i + 1) : "Nuovo allegato", h("div", { class: "prj-cp" }, h("label", { for: "prj-alt" }, "Che documento è?"), ti), h("div", { class: "prj-cp" }, h("b", { class: "lb" }, "File"), h("small", {}, "PDF, foto, Word, Excel, disegni DWG o DXF. Massimo 10 MB."), st, h("div", { class: "prj-gr" }, bd, dr), inp), h("div", { class: "prj-cp" }, h("label", { for: "prj-alnt" }, "Nota"), h("small", {}, "Facoltativa: compare nell'elenco degli allegati"), no),
      h("p", { class: "prj-so" }, "Gli allegati li vede chi vede il progetto, esterni invitati compresi. Controlla che non ci siano dati di altri cittadini, volti o targhe."),
      h("div", { class: "prj-az" }, btn(x.id ? "Salva" : "Aggiungi", "pri", e => occupa(e.currentTarget, async () => { if (!ti.value.trim()) { ti.focus(); throw new Error("Scrivi che documento è."); } await fai("allegato", { fa: "salva", voce: x.id, titolo: ti.value.trim(), nota: no.value.trim(), token: tok + (nuovo ? "f" : ""), drive: nuovo && nuovo.drive ? nuovo.drive.i : undefined, file: nuovo && nuovo.file ? { name: nuovo.file.name, b64: nuovo.file.b64 } : undefined }, x.id ? "Allegato salvato." : "Allegato aggiunto."); o.via(); }), { id: "prj-alo" }), x.id && i > 0 ? sposta(-1) : null, x.id && i < p.allegati.length - 1 ? sposta(1) : null,
        x.id ? btn("Togli", "ros", async e => { const b = e.currentTarget; o.via(); if (await chiedi("Togliere questo allegato?", "«" + x.titolo + "»" + (x.file ? ". La copia resta 30 giorni nel cestino di Drive; l'eventuale originale nell'archivio non cambia." : ""), "Togli")) occupa(b, () => fai("allegato", { fa: "togli", voce: x.id }, "Allegato tolto.")); }, { id: "prj-alx" }) : null)); vedi();
  }
  /* ---------------- 2.24 archivio del progetto: file di Google Drive (finestra in archivio.js) */
  const arcO = () => { const p = P, t = T; return { id: p.id, archivio: p.archivio, arch: (d) => H.arch(d, t.id), file: (d) => H.archFile(d), allega: p.allScrivi && (p.archivio && p.archivio.sc || p.puo.nomina) ? (v) => formAll(null, { drive: v }) : null, toast: H.toast, dire, pdf: async (el, bytes, pronto) => { const doc = await apriPdf(bytes); let scala = () => { }; pronto(); el.before(h("div", { class: "prj-pz arc-pz" }, h("small", {}, doc.numPages + (doc.numPages === 1 ? " pagina" : " pagine")), tastiZoom(d => scala(d)))); scala = await paginePdf(el, doc); } }; };
  function archivio() {
    const p = P, a = p.archivio; if (!a || !H.arch) return null; const no = p.puo.nomina, chiuso = ["Concluso", "Non approvato"].includes(p.fase); if (!a.v.length && !no) return null;
    if (!a.v.length) return chiuso ? null : h("button", { type: "button", class: "prj-rc prj-arn", id: "prj-arcc", onclick: gestisciArc }, h("span", { class: "prj-e", "aria-hidden": "true" }, "🗂️"), h("span", {}, h("b", {}, "Collega una cartella di Google Drive"), h("small", {}, "Da qui il Tavolo consulta i file e ne aggiunge, senza account Google.")), ic("next", 17));
    return h("div", { class: "prj-arr" }, h("button", { type: "button", class: "prj-rc", id: "prj-arc", onclick: () => PRGARCH.apri(arcO()) }, h("span", { class: "prj-e", "aria-hidden": "true" }, "🗂️"), h("span", {}, h("b", {}, "Archivio del progetto"), h("small", {}, (a.ag ? "Consulta e aggiungi file · " : "Consulta i file · ") + a.v.map(x => x.nome).join(", "))), ic("next", 17)), no ? btn("Gestisci", "", gestisciArc, { id: "prj-arcg" }) : null);
  }
  function gestisciArc() {
    const p = P, a = p.archivio, li = h("ul", { class: "prj-cd" }, a.v.map(x => h("li", {}, h("span", { class: "prj-e", "aria-hidden": "true" }, x.tipo === "file" ? "📄" : "📁"), h("div", { class: "t" }, h("span", {}, x.nome)), h("button", { type: "button", class: "prj-x s", "aria-label": "Scollega " + x.nome, onclick: async e => { const b = e.currentTarget; if (await chiedi("Scollegare «" + x.nome + "»?", "Il Tavolo non la vede più da qui. In Google Drive non cambia niente.", "Scollega")) occupa(b, async () => { await fai("archivio", { fa: "togli", voce: x.id }, "Scollegata."); o.via(); }); } }, ic("x", 15)))));
    const lk = h("input", { type: "text", id: "prj-al", inputmode: "url", autocomplete: "off", spellcheck: "false", placeholder: "https://drive.google.com/drive/folders/…", oninput: () => { es.replaceChildren(); bc.hidden = false; } }), es = h("div", { role: "status" }), sc = h("input", { type: "checkbox", id: "prj-asc", checked: a.sc, onchange: () => { if (a.v.length) occupa(null, async () => { await fai("archivio", { fa: "scarica", si: sc.checked }, sc.checked ? "Il Tavolo può scaricare i file." : "Il Tavolo può solo vedere i file."); }); } }), ag = h("input", { type: "checkbox", id: "prj-aag", checked: a.agOn !== false, onchange: () => { if (a.v.length) occupa(null, async () => { await fai("archivio", { fa: "aggiungi", si: ag.checked }, ag.checked ? "Il Tavolo può aggiungere file." : "Il Tavolo può solo consultare i file."); }); } });
    const bc = btn("Controlla", "pri", e => occupa(e.currentTarget, async () => {
      if (!lk.value.trim()) { lk.focus(); throw new Error("Incolla il link della cartella."); } const l = lk.value.trim(), r = await H.arch({ id: p.id, fa: "verifica", link: l }, T.id), n = r.persone.length; bc.hidden = true;
      es.replaceChildren(h("div", { class: "prj-call sc arc-ve" }, h("span", { class: "prj-e", "aria-hidden": "true" }, r.tipo === "file" ? "📄" : "📁"), h("div", {}, h("small", {}, r.tipo === "file" ? "File" : r.file + " file" + (r.cartelle ? ", " + r.cartelle + (r.cartelle === 1 ? " sottocartella" : " sottocartelle") : "") + (r.tagliato ? " (o più)" : "")), h("b", {}, r.nome), r.esempi.length && r.tipo !== "file" ? h("span", {}, r.esempi.join(", ") + (r.file > r.esempi.length ? "…" : "")) : null)),
        h("p", { class: "prj-al" }, "Potranno aprire tutti questi file: " + r.persone.join(", ") + (n ? ", " : "") + "i Coordinatori e il Segretario. Controlla che non ci siano dati personali di cittadini."),
        r.scrive === false ? h("p", { class: "prj-al" }, "Per ora questa cartella si può solo consultare: per aggiungere file dall'app va condivisa come «Editor» con " + (a.conto || "l'account del Comitato") + ".") : null,
        h("div", { class: "prj-az" }, btn("Collega", "pri", x => occupa(x.currentTarget, async () => { await fai("archivio", { fa: "collega", link: l, scarica: sc.checked, aggiungi: ag.checked }, "Collegata: il Tavolo la trova nel progetto."); o.via(); }), { id: "prj-aok" }), btn("Annulla", "", () => o.via()))); es.querySelector("#prj-aok").focus();
    }), { id: "prj-ack" });
    const o = finestra("Archivio del progetto", a.v.length ? li : null, h("div", { class: "prj-cp" }, h("label", { for: "prj-al" }, a.v.length ? "Aggiungi un'altra cartella o un file" : "Link della cartella o del file"), h("small", {}, "In Google Drive: tasto destro sulla cartella › Condividi › Copia link"), lk), a.conto ? h("p", { class: "prj-so" }, "Se la cartella non è di ", h("b", {}, a.conto), ", condividila con quell'account: «Editor» per aggiungere file dall'app, «Visualizzatore» solo per consultarli.") : null, h("label", { class: "prj-op" }, sc, h("span", {}, h("b", {}, "Il Tavolo può anche scaricare i file"), h("small", {}, "Se lo togli, i file si vedono soltanto nell'app"))), h("label", { class: "prj-op" }, ag, h("span", {}, h("b", {}, "Il Tavolo può anche aggiungere file"), h("small", {}, "Dall'app non si elimina e non si sostituisce nulla: quello si fa in Google Drive"))), h("div", { class: "prj-az" }, bc), es); lk.focus();
  }
  function formRel(testo) {
    const p = P; let pronta = null; if (RELPAG.vuoto(testo)) { H.toast("La relazione è ancora vuota.", "warn"); return; }
    const st = h("p", { class: "prj-m", role: "status" }), prepara2 = async () => { if (pronta) return pronta; st.textContent = "Preparo il documento…"; try { return pronta = await documento(p, testo); } finally { st.textContent = ""; } };
    const word = async () => { const x = await prepara2(); return x.w = x.w || RELPROG.docx(x.d, x.A.modello); }, pdf = async () => { const x = await prepara2(); return x.p = x.p || await RELPROG.pdf(x.d, x.A); };
    const allega = async (files) => { const r = await H.fai("relazione", { id: p.id, files }, T.id); o.via(); H.toast("Relazione allegata alla scheda.", "ok"); if (P && P.id === p.id) { P = r.progetto; if (box.querySelector("#prj-rel")) pagina(true); } };
    const fi = h("input", { type: "file", id: "prj-rfile", hidden: true, accept: ".docx,.pdf,application/pdf," + DOCX, onchange: () => { const f = fi.files[0]; fi.value = ""; if (!f) return; occupa(bm, async () => { const w = /\.docx$/i.test(f.name); if (!w && !/\.pdf$/i.test(f.name)) throw new Error("Scegli un file Word (.docx) o PDF."); if (f.size > 8 * 1048576) throw new Error("File troppo grande: massimo 8 MB."); await allega([{ name: f.name, mime: w ? DOCX : "application/pdf", b64: inB64(new Uint8Array(await f.arrayBuffer())) }]); }); } });
    const bm = btn("Allega un file modificato", "tr", () => fi.click(), { id: "prj-rm" });
    const o = finestra("Crea Word e PDF", h("p", {}, "La relazione prende copertina, indice, intestazioni e piè di pagina del modello Relazione. I capitoli si numerano da soli."), h("p", { class: "prj-so" }, "Rileggi prima il testo: controlla che non ci siano nomi o dati di altri cittadini."),
      h("div", { class: "prj-az" }, btn("Scarica Word", "", e => occupa(e.currentTarget, async () => { const b = await word(); scarica(RELPROG.nome(pronta.d, "docx"), b, DOCX); }), { id: "prj-rw" }), btn("Scarica PDF", "", e => occupa(e.currentTarget, async () => { const b = await pdf(); scarica(RELPROG.nome(pronta.d, "pdf"), b, "application/pdf"); }), { id: "prj-rp" }),
        p.puo.rel ? btn("Allega alla scheda", "pri", e => occupa(e.currentTarget, async () => { const w = await word(), f = await pdf(); await allega([{ name: RELPROG.nome(pronta.d, "docx"), mime: DOCX, b64: inB64(w) }, { name: RELPROG.nome(pronta.d, "pdf"), mime: "application/pdf", b64: inB64(f) }]); }), { id: "prj-ra" }) : null), st,
      p.puo.rel ? h("div", { class: "prj-rm" }, h("small", {}, "Hai corretto il Word scaricato? Allega la tua versione."), bm, fi) : null);
  }
  /* foto ridotte sul dispositivo (via anche posizione e altri dati nascosti nella foto); i PDF restano come sono */
  async function prepara(f) {
    if (f.type === "application/pdf") { if (f.size > 5.5 * 1048576) throw new Error("Il PDF è troppo grande: massimo 5 MB."); return { name: f.name, mime: f.type, b64: await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = () => ko(new Error("File non leggibile.")); r.readAsDataURL(f); }) }; }
    const u = URL.createObjectURL(f);
    try { const im = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error("Questo file non si può aggiungere: scegli una foto o un PDF.")); i.src = u; }), k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); return { name: f.name.replace(/\.[^.]*$/, "") + ".jpg", mime: "image/jpeg", b64: c.toDataURL("image/jpeg", .8).split(",")[1] }; } finally { URL.revokeObjectURL(u); }
  }
  /* ---------------- diario */
  const FC = new Map(), blobDi = async (n) => { if (!FC.has(n.file.id)) FC.set(n.file.id, H.file(P.id, n.file.id, T.id).then(f => { const b = atob(f.b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return URL.createObjectURL(new Blob([u], { type: n.file.mime })); }).catch(e => { FC.delete(n.file.id); throw e; })); return FC.get(n.file.id); };
  function diario() {
    const p = P, vivo = !["Concluso", "Non approvato"].includes(p.fase), out = h("div", { class: "prj-dr" }); let f = null;
    if (p.puo.note && vivo) { const t = h("textarea", { id: "prj-nota", rows: 2, maxlength: 3000, placeholder: "Scrivi una nota al Tavolo", "aria-label": "Scrivi una nota al Tavolo", oninput: () => bz.set(p.id, "nota", t.value || null) }), nf = h("span", { class: "prj-m" }), inp = h("input", { type: "file", accept: "image/*,application/pdf", hidden: true, onchange: async () => { const x = inp.files[0]; if (!x) return; try { nf.textContent = "Preparo il file…"; f = await prepara(x); nf.textContent = f.name; } catch (e) { f = null; nf.textContent = ""; err(e); } inp.value = ""; } });
      t.value = bz.get(p.id, "nota") || "";
      out.append(h("div", { class: "prj-sn" }, t, h("div", {}, btn([ic("foto", 17), "Foto o PDF"], "", () => inp.click()), inp, nf, btn("Pubblica", "pri", e => occupa(e.currentTarget, async () => { if (!t.value.trim() && !f) { t.focus(); throw new Error("Scrivi una nota o aggiungi una foto."); } const tx = t.value.trim(), ff = f; await H.fai("nota", { id: p.id, testo: tx, file: ff }, T.id).then(r => { bz.set(p.id, "nota", null); if (P && P.id === p.id) { P = r.progetto; pagina(true); } H.toast("Pubblicato nel diario.", "ok"); }); }), { id: "prj-pub" }))),
        h("p", { class: "prj-so" }, "Lo leggono le persone del Tavolo, il Direttivo e gli esterni del progetto. Non scrivere dati di altri cittadini né dati sulla salute; nelle foto evita volti e targhe.")); }
    if (!p.diario.length) out.append(h("p", { class: "prj-no" }, "Nessuna nota."));
    p.diario.forEach(n => { const im = n.file && /^image\//.test(n.file.mime), fo = n.file ? (im ? h("button", { type: "button", class: "prj-ft", "aria-label": "Apri la foto " + n.file.nome }, h("span", { class: "prj-sp" })) : h("button", { type: "button", class: "prj-b" }, ic("file", 16), n.file.nome)) : null;
      if (fo) { fo.onclick = async () => { try { const u = await blobDi(n), a = h("a", { href: u, target: "_blank", rel: "noopener" }); document.body.append(a); a.click(); a.remove(); } catch (e) { err(e); } }; if (im) blobDi(n).then(u => { fo.replaceChildren(h("img", { src: u, alt: "Foto di " + n.autore })); }).catch(() => { fo.textContent = "Foto non disponibile"; }); }
      out.append(h("article", { class: "prj-no2" + (n.tipo === "aiuto" ? " ai" : n.tipo === "parere" ? " pa" : "") }, av(n.autore, true), h("div", {}, h("header", {}, h("b", {}, n.autore), h("small", {}, [/^(Aderente|Volontario|Esterno)$/.test(n.come) ? n.come : "", dIt(n.quando, true)].filter(Boolean).join(" · ")), (n.mia || p.puo.gestisci) && vivo ? h("button", { type: "button", class: "prj-x s", "aria-label": "Togli questa nota", onclick: async e => { const b = e.currentTarget; if (await chiedi("Togliere questa nota?", "Si toglie anche l'eventuale foto.", "Togli")) occupa(b, () => fai("nota_togli", { nota: n.id }, "Nota tolta.")); } }, ic("x", 15)) : null), n.testo ? h("p", {}, n.testo.replace(/^'(?=[=+@-])/, "")) : null, fo))); });
    return sezione("prj-diario", "Diario", out);
  }
  /* ---------------- decisione, chiusura, icona */
  const campoV = (id, l, i, a) => h("div", { class: "prj-cp" }, h("label", { for: id }, l), a ? h("small", {}, a) : null, i);
  function decidi() {
    let es = ""; const d = h("input", { type: "date", id: "prj-dd", max: oggi(), value: oggi() }), v = h("input", { type: "text", id: "prj-dv", maxlength: 60, placeholder: "Per esempio 7/2026" }), m = h("textarea", { id: "prj-dm", rows: 3, maxlength: 2000 }), lm = h("label", { for: "prj-dm" }, "Motivo"), w = h("div", { class: "prj-cp", hidden: true }, lm, m);
    const g = h("div", { class: "prj-es", role: "radiogroup", "aria-label": "Decisione" }, [["✅", "Approvato", "Il progetto passa a «In corso»"], ["✏️", "Approvato con modifiche", "Scrivi quali: il Tavolo le vede"], ["⏳", "Rinviato", "Torna al Tavolo con il motivo"], ["🚫", "Non approvato", "Resta in archivio con il motivo"]].map(([e, t, s]) => h("button", { type: "button", role: "radio", "aria-checked": "false", "data-es": t, onclick: x => { es = t; g.querySelectorAll("button").forEach(y => y.setAttribute("aria-checked", y === x.currentTarget)); w.hidden = t === "Approvato"; lm.textContent = t === "Approvato con modifiche" ? "Quali modifiche?" : "Motivo"; } }, h("span", { "aria-hidden": "true" }, e), h("span", {}, h("b", {}, t), h("small", {}, s)))));
    const o = finestra("Che cosa ha deciso il Direttivo?", h("p", {}, P.titolo), g, w, h("div", { class: "prj-du" }, campoV("prj-dd", "Seduta del", d), campoV("prj-dv", "Verbale n.", v)), h("div", { class: "prj-az" }, btn("Registra la decisione", "pri", e => occupa(e.currentTarget, async () => { if (!es) throw new Error("Scegli che cosa ha deciso il Direttivo."); await fai("decidi", { esito: es, data: d.value, verbale: v.value.trim(), motivo: es === "Approvato" ? "" : m.value.trim() }, "Decisione registrata."); o.via(); }), { id: "prj-dok" }), btn("Annulla", "", () => o.via())));
  }
  function presa() {
    const d = h("input", { type: "date", id: "prj-dd", max: oggi(), value: oggi() }), v = h("input", { type: "text", id: "prj-dv", maxlength: 60, placeholder: "Per esempio 8/2026" });
    const o = finestra("Presa d'atto del Direttivo", h("p", {}, "Il Direttivo ha visto i risultati: il progetto si chiude e resta in archivio."), h("div", { class: "prj-du" }, campoV("prj-dd", "Seduta del", d), campoV("prj-dv", "Verbale n.", v)), h("div", { class: "prj-az" }, btn("Concludi il progetto", "pri", e => occupa(e.currentTarget, async () => { await fai("presa", { data: d.value, verbale: v.value.trim() }, "Progetto concluso."); o.via(); }), { id: "prj-dok" }), btn("Annulla", "", () => o.via())));
  }
  function chiudi() {
    const V = P.valori, A = (id, k, r) => { const e = h("textarea", { id, rows: r || 3, maxlength: 4000 }); e.value = val(V[k]); return e; }, ri = A("prj-r1", "risultati"), ma = A("prj-r2", "mantenimento", 2), cr = A("prj-r3", "criticita", 2), rs = A("prj-r4", "risposte", 2), nv = h("input", { type: "text", inputmode: "numeric", id: "prj-r5", maxlength: 20, value: val(V.n_volontari) }), or = h("input", { type: "text", id: "prj-r6", maxlength: 20, value: val(V.ore) });
    const o = finestra("Concludi il progetto", h("p", {}, "È l'ultima parte della scheda. Il progetto si chiude quando il Direttivo ne prende atto."), campoV("prj-r1", "Che cosa è stato fatto?", ri), campoV("prj-r2", "Chi se ne prende cura da adesso?", ma), h("div", { class: "prj-du" }, campoV("prj-r5", "Quanti volontari?", nv, "Facoltativo"), campoV("prj-r6", "Quante ore in tutto?", or, "Facoltativo")), campoV("prj-r4", "Che cosa hanno risposto Comune o enti?", rs, "Facoltativo"), campoV("prj-r3", "Difficoltà e suggerimenti", cr, "Facoltativo"),
      h("p", { class: "prj-nt" }, "Le foto del dopo si aggiungono nel diario."), h("div", { class: "prj-az" }, btn("Invia al Direttivo", "pri", e => occupa(e.currentTarget, async () => { const d = { valori: { risultati: ri.value, mantenimento: ma.value, n_volontari: nv.value, ore: or.value, risposte: rs.value, criticita: cr.value } }; await fai("chiudi", d, "Risultati mandati al Direttivo."); o.via(); }), { id: "prj-dok" }), btn("Annulla", "", () => o.via())));
  }
  function cambiaIcona() { const o = finestra("Scegli un'icona", h("div", { class: "prj-ii" }, ICONE.map(x => h("button", { type: "button", "aria-label": "Icona " + x, "aria-pressed": x === P.icona ? "true" : "false", onclick: e => occupa(e.currentTarget, async () => { await fai("icona", { icona: x }); o.via(); }) }, x)))); }
  /* 2.25 finestre e lettore usati anche dai Regolamenti: PDF a pagine, Word con solo testo e foto */
  async function vedi(titolo, bytes, mime) {
    if (mime === "application/pdf") { const doc = await apriPdf(bytes); let scala = () => { }; const el = h("div", { class: "prj-pv", tabindex: "0", "aria-label": titolo + ", " + doc.numPages + " pagine" }), o = finestra(titolo, h("div", { class: "prj-pz" }, h("small", {}, doc.numPages + (doc.numPages === 1 ? " pagina" : " pagine")), tastiZoom(d => scala(d))), el); o.classList.add("prj-pvo"); scala = await paginePdf(el, doc); return; }
    const r = await RELIMP.leggi(bytes.slice().buffer, true), c = RELPAG.pulisci(r.html), I = Object.fromEntries(r.foto.map(f => [f.k, f]));
    c.querySelectorAll("figure").forEach(f => { const y = I[f.getAttribute("data-f")]; if (!y) { f.remove(); return; } const im = h("img", { alt: "" }); im.src = URL.createObjectURL(new Blob([y.bytes], { type: y.mime })); im.onload = () => URL.revokeObjectURL(im.src); f.replaceChildren(im); });
    const o = finestra(titolo, h("div", { class: "prj-lg arc-tt", tabindex: "0" }, h("p", { class: "prj-so" }, "Solo il testo e le foto: l'impaginazione si vede scaricando il file."), [...c.childNodes])); o.classList.add("prj-pvo");
  }
  return { strumenti: { h, btn, ic, finestra, chiedi, occupa, vedi }, init: (o) => { H = o; }, render, chiudi: () => { RELPAG.chiudi(); PRGARCH.chiudi(); giro++; P = null; box = null; chiudiFinestre(); }, scorda: () => { PRGARCH.scorda(); for (const k in CH) delete CH[k]; }, comeFunziona };
})();
/* 2.25 – Regolamenti nei Documenti interni. Stesso file in Gestionale e App Direttivo.
   Regolamenti del Comune: si leggono. Regolamento interno: bozza → Direttivo → Assemblea → in vigore. Si scrive e si carica solo dal Gestionale (H.gest).
   H = { gest, scrive() → true se c'è l'editor (Gestionale su PC), api(azione, dati, ms), toast, editor(reg, b64, salva, dopo), verbali(organo) → [[id, testo]] } */
const REGOL = (function () {
  const { h, btn, ic, finestra, chiedi, occupa, vedi } = PROGETTI.strumenti;
  let H = {}, D = null, giro = 0;
  const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document", TONO = { "In vigore": "ok", Approvato: "ok", Bozza: "bz", "Al Direttivo": "vo", "All'Assemblea": "vo", Superato: "su" };
  const it = (d) => String(d || "").slice(0, 10).split("-").reverse().join("/"), oggi = () => new Date().toLocaleDateString("sv-SE"), domani = (d) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + 1); return x.toLocaleDateString("sv-SE"); };
  const byte = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const b64 = (f) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => ko(new Error("Il file non si legge.")); r.readAsDataURL(f); });
  const chip = (t) => h("span", { class: "rgl-ch " + (TONO[t] || "") }, t === "Approvato" ? "Approvato, non ancora in vigore" : t);
  const interno = (x) => x.tipo === "interno", aperta = () => D.regolamenti.find(x => interno(x) && ["Bozza", "Al Direttivo", "All'Assemblea"].includes(x.stato)), vigente = () => D.regolamenti.find(x => interno(x) && x.stato === "In vigore");
  const prendi = (x, n) => H.api("reg_file", n == null ? { id: x.id } : { id: x.id, n }, 180000);
  const leggi = (x, b, n) => occupa(b, async () => { const f = await prendi(x, n); await vedi(x.titolo, byte(f.b64), f.mime); });
  const scarica = (x, b, n) => occupa(b, async () => { const f = await prendi(x, n), a = h("a", { href: URL.createObjectURL(new Blob([byte(f.b64)], { type: f.mime })), download: f.nome }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); });
  const leg = (t, fn, id) => btn(t, "", (e) => fn(e.currentTarget), id ? { id } : {});
  const campo = (l, x, n) => h("label", { class: "rgl-f" }, h("b", {}, l), x, n ? h("small", {}, n) : null);
  const voto = (v) => v ? h("p", { class: "rgl-v" }, h("b", {}, v.esito === "approvato" ? "Approvato" : "Non approvato"), " il " + it(v.data) + (v.prima ? "" : ": " + v.favorevoli + " favorevoli, " + v.contrari + " contrari, " + v.astenuti + " astenuti; " + v.presenti + " presenti su " + v.totale) + ". Verbale: " + v.verbale + ".") : null;

  async function render(box) {
    const g = ++giro; box.classList.add("prj", "rgl"); box.replaceChildren(h("h3", { class: "rgl-h" }, "Regolamenti"), h("p", { class: "rgl-n" }, "Caricamento…"));
    try { D = await H.api("reg_elenco"); } catch (e) { if (g === giro) box.replaceChildren(h("h3", { class: "rgl-h" }, "Regolamenti"), h("p", { class: "rgl-n" }, e.message)); return; }
    if (g === giro) disegna(box);
  }
  function disegna(box) {
    const R = D.regolamenti, com = R.filter(x => !interno(x) && x.stato !== "Superato"), ap = aperta(), vg = vigente(), fut = R.filter(x => interno(x) && x.stato === "Approvato"), ve = R.filter(x => x.stato === "Superato"), rif = () => render(box), guida = D.puo.guida && H.gest;
    box.replaceChildren(h("div", { class: "rgl-t" }, h("h3", { class: "rgl-h" }, "Regolamenti"), guida ? btn("Carica un regolamento", "pri", () => carica(rif), { id: "rgl-carica" }) : null),
      h("h4", {}, "Regolamento interno"),
      vg ? scheda(vg, rif, h("div", { class: "rgl-az" }, leg("Leggi", b => leggi(vg, b)), leg("Scarica", b => scarica(vg, b)), H.gest && D.puo.testo && !ap && !fut.length ? leg("Proponi una modifica", b => proponi(vg, b, rif), "rgl-proponi") : null, copiaB(vg, guida, rif), eliB(vg, rif))) : null, ...fut.map(x => scheda(x, rif, h("div", { class: "rgl-az" }, leg("Leggi", b => leggi(x, b)), leg("Scarica", b => scarica(x, b)), copiaB(x, guida, rif)))),
      ap ? lavoro(ap, rif) : !vg && !fut.length ? h("p", { class: "rgl-n" }, guida ? "Non c'è ancora. Carica la bozza: poi la votano il Direttivo e l'Assemblea." : "Non c'è ancora un Regolamento interno approvato.") : null,
      h("h4", {}, "Regolamenti del Comune"), h("p", { class: "rgl-n" }, "Sono atti del Comune: il Comitato li legge, non li modifica."),
      ...(com.length ? com.map(x => scheda(x, rif, h("div", { class: "rgl-az" }, leg("Leggi", b => leggi(x, b)), leg("Scarica", b => scarica(x, b)), guida ? leg("Carica il testo aggiornato", () => carica(rif, x)) : null, eliB(x, rif)))) : [h("p", { class: "rgl-n" }, guida ? "Nessuno. Carica il Regolamento dei Comitati Territoriali." : "Nessuno.")]),
      ve.length ? h("details", { class: "rgl-ve" }, h("summary", {}, "Testi non più in vigore (" + ve.length + ")"), ...ve.map(x => h("div", { class: "rgl-r" }, h("span", {}, x.titolo, h("small", {}, "in vigore dal " + it(x.dal) + (x.estremi ? " · " + x.estremi : ""))), leg("Leggi", b => leggi(x, b)), leg("Scarica", b => scarica(x, b))))) : null);
    [...box.childNodes].forEach(n => { if (n.nodeType === 3) n.remove(); });
  }
  const scheda = (x, rif, az) => h("article", { class: "rgl-c", "data-reg": x.id }, h("div", { class: "rgl-ct" }, h("b", {}, x.titolo), chip(x.stato)), h("p", { class: "rgl-m" }, [x.estremi, (x.stato === "Approvato" ? "In vigore dal " : "Dal ") + it(x.dal), interno(x) && x.rev > 1 ? "revisione " + x.rev : ""].filter(Boolean).join(" · ")), interno(x) && x.assemblea ? voto(x.assemblea) : null, x.copia ? h("p", { class: "rgl-v" }, "Copia inviata all'Assessorato il " + it(x.copia.data) + (x.copia.nota ? " (" + x.copia.nota + ")" : "") + ".") : null, interno(x) && !x.copia && H.gest && D.puo.guida ? h("p", { class: "rgl-av" }, "Manca la copia all'Assessorato competente (art. 15 del Regolamento comunale).") : null, az, interno(x) ? storia(x) : null);
  const copiaB = (x, guida, rif) => guida && !x.copia ? leg("Registra la copia inviata", () => copia(x, rif), "rgl-copia") : null;
  const eliB = (x, rif) => H.gest && D.puo.elimina && (!interno(x) || (x.stato === "Bozza" ? !x.passati.length : x.assemblea && x.assemblea.prima)) ? h("button", { type: "button", class: "rgl-el", onclick: async e => { const b = e.currentTarget; if (await chiedi("Eliminare «" + x.titolo + "»?", "Il file resta 30 giorni nel cestino di Google Drive.", "Elimina")) occupa(b, async () => { await H.api("reg_elimina", { id: x.id }); H.toast("Eliminato."); rif(); }); } }, "Elimina") : null;
  const storia = (x) => x.storico.length ? h("details", { class: "rgl-ve" }, h("summary", {}, "Passaggi"), h("ul", { class: "rgl-s" }, x.storico.slice().reverse().map(s => h("li", {}, s.cosa, h("small", {}, s.t + " · " + s.da)))), ...x.passati.map(p => h("div", { class: "rgl-r" }, h("span", {}, "Testo versione " + p.ver, h("small", {}, p.perche)), leg("Leggi", b => leggi(x, b, p.n)), leg("Scarica", b => scarica(x, b, p.n))))) : null;

  /* modifica aperta: a che punto è e che cosa si può fare adesso */
  function lavoro(x, rif) {
    const P = ["Bozza", "Al Direttivo", "All'Assemblea"], k = P.indexOf(x.stato), guida = H.gest && D.puo.guida, word = x.mime === DOCX;
    const passi = h("ol", { class: "rgl-p" }, ["Bozza", "Direttivo", "Assemblea", "In vigore"].map((t, i) => h("li", { class: i < k ? "si" : i === k ? "ora" : "", "aria-current": i === k ? "step" : null }, h("i", { "aria-hidden": "true" }, i < k ? "✓" : String(i + 1)), t)));
    const az = h("div", { class: "rgl-az" }), agg = (...b) => az.append(...b.filter(Boolean));
    if (!k && H.gest && D.puo.testo) {
      if (word && H.scrive()) agg(btn("Modifica il documento", "pri", e => occupa(e.currentTarget, async () => { const f = await prendi(x); await H.editor(x, f.b64, async (d) => { const r = await H.api("reg_salva", { id: x.id, ver: d.ver, b64: d.b64 }, 240000); return r.regolamento; }, rif); }), { id: "rgl-scrivi" }));
      agg(leg(word ? "Sostituisci con un file Word" : "Carica la versione Word", b => sostituisci(x, b, rif), "rgl-sost"), guida ? btn("Porta al Direttivo", word && H.scrive() ? "" : "pri", () => presenta(x, rif), { id: "rgl-presenta" }) : null);
    }
    if (k > 0 && guida) agg(btn(k === 1 ? "Registra il voto del Direttivo" : "Registra il voto dell'Assemblea", "pri", () => esito(x, k === 2, rif), { id: "rgl-esito" }), leg("Riporta in bozza", () => indietro(x, rif), "rgl-bozza"));
    agg(leg("Leggi", b => leggi(x, b)), leg("Scarica", b => scarica(x, b)), eliB(x, rif));
    const nota = !k ? (H.gest ? D.puo.testo && word && !H.scrive() ? "Il testo si scrive dal Gestionale aperto sul computer." : D.puo.testo && !word ? "È un PDF: per modificarlo serve la versione Word." : "" : "Il testo si modifica dal Gestionale.") : k === 1 ? "Il testo è fermo in attesa del voto del Direttivo. Se approva, passa all'Assemblea." : "Il Direttivo ha approvato. Ora vota l'Assemblea, con almeno il 30% degli aderenti presenti (art. 8 del Regolamento comunale).";
    return h("article", { class: "rgl-c ap", "data-reg": x.id }, h("div", { class: "rgl-ct" }, h("b", {}, vigente() ? "Modifica in corso" : "Nuovo Regolamento interno"), chip(x.stato)), h("p", { class: "rgl-m" }, "Revisione " + x.rev + " · testo versione " + x.ver + " · aggiornato il " + x.aggiornato + " da " + x.agg_da), passi, x.riepilogo ? h("div", { class: "rgl-ri" }, h("b", {}, "Che cosa cambia"), h("p", {}, x.riepilogo)) : null, k > 0 ? voto(x.direttivo) : null, nota ? h("p", { class: "rgl-n" }, nota) : null, az, storia(x));
  }

  /* ---------------- finestre (solo Gestionale) */
  const data = (id, v, max) => h("input", { type: "date", id, value: v || "", max: max || null }), num = (id, v) => h("input", { type: "number", id, min: "0", step: "1", inputmode: "numeric", value: v == null ? "" : v }), txt = (id, v, ph) => h("input", { type: "text", id, maxlength: "200", value: v || "", placeholder: ph || "" });
  const verbale = (id, organo) => { const L = (H.verbali && H.verbali(organo)) || [], i = txt(id, "", "es. verbale n. 4 del 12/01/2027"); if (!L.length) return i; i.setAttribute("list", id + "-l"); return h("span", { class: "rgl-dl" }, i, h("datalist", { id: id + "-l" }, L.map(([k, t]) => h("option", { value: k + " – " + t })))); };
  const V = (id) => { const e = document.getElementById(id); return e ? e.value : ""; };
  const invia = (o, b, azione, dati, fatto, rif, ms) => occupa(b, async () => { const d = await dati(); if (!d) return; await H.api(azione, d, ms || 90000); o.via(); H.toast(fatto); rif(); });
  function carica(rif, vecchio) {
    let tipo = vecchio ? "comunale" : "interno", gia = false; const ap = aperta(), corpo = h("div", { class: "rgl-g" }), fi = h("input", { type: "file", id: "rgl-file", accept: ".docx,.pdf,application/pdf," + DOCX });
    const scelta = (n, L, v, fn) => h("div", { class: "rgl-sc", role: "radiogroup", "aria-label": n }, L.map(([k, t, s]) => h("label", {}, h("input", { type: "radio", name: "rgl-" + n, value: k, checked: k === v, onchange: () => fn(k) }), h("span", {}, h("b", {}, t), h("small", {}, s)))));
    const dis = () => { const c = tipo === "comunale"; corpo.replaceChildren(...[
      c ? campo("Titolo", txt("rgl-tit", vecchio ? vecchio.titolo : D.regolamenti.some(x => !interno(x)) ? "" : "Regolamento per l'articolazione dei Comitati Territoriali"), "Con lo stesso titolo, il testo con la data più recente prende il posto di quello prima.") : scelta("stato", [["no", "È da approvare", "Una bozza o una proposta: la votano il Direttivo e poi l'Assemblea"], ["si", "È già approvato", "L'Assemblea l'ha già votato: diventa il testo in vigore"]], gia ? "si" : "no", k => { gia = k === "si"; dis(); }),
      c ? campo("Delibera", txt("rgl-est", "", "es. Delibera C.C. n. 7 del 6 marzo 2025")) : null, !c && gia ? campo("Approvato dall'Assemblea il", data("rgl-ass", "", oggi())) : null, !c && gia ? campo("Verbale dell'Assemblea", verbale("rgl-vb", "assemblea")) : null, c || gia ? campo("In vigore dal", data("rgl-dal")) : null,
      !c && !gia && ap ? h("p", { class: "rgl-av" }, "C'è già una modifica aperta (" + ap.id + "): per cambiare il testo usa «Sostituisci con un file Word» nella sua scheda.") : null, !c && !gia ? campo("Che cosa cambia", h("textarea", { id: "rgl-rie", rows: "3", maxlength: "3000", placeholder: "Facoltativo adesso, serve per portarlo al Direttivo" })) : null].filter(Boolean)); };
    const o = finestra(vecchio ? "Carica il testo aggiornato" : "Carica un regolamento", vecchio ? "" : scelta("tipo", [["interno", "Regolamento interno", "Lo scrive il Direttivo e lo approva l'Assemblea"], ["comunale", "Regolamento del Comune", "Per esempio quello dei Comitati Territoriali. Solo da leggere"]], tipo, k => { tipo = k; dis(); }), corpo, campo("File", fi, "Word (.docx) o PDF, massimo 20 MB. Per modificare il testo qui serve il Word."),
      h("div", { class: "prj-az" }, btn("Carica", "pri", e => invia(o, e.currentTarget, "reg_carica", async () => { const f = fi.files[0]; if (!f) throw new Error("Scegli il file."); if (f.size > 20 * 1048576) throw new Error("File troppo grande: massimo 20 MB."); return { tipo, approvato: tipo === "interno" && gia, titolo: V("rgl-tit"), estremi: V("rgl-est"), dal: V("rgl-dal"), data: V("rgl-ass"), verbale: V("rgl-vb"), riepilogo: V("rgl-rie"), file: { name: f.name, b64: await b64(f) } }; }, "Regolamento caricato.", rif, 240000), { id: "rgl-ok" }), btn("Annulla", "", () => o.via())));
    dis();
  }
  const proponi = async (x, b, rif) => { if (await chiedi("Proporre una modifica?", "Si apre una copia da modificare. Il testo in vigore resta valido finché la modifica non è approvata dal Direttivo e poi dall'Assemblea.", "Apri la modifica")) occupa(b, async () => { await H.api("reg_proponi", { id: x.id }, 120000); H.toast("Modifica aperta."); rif(); }); };
  function sostituisci(x, b, rif) { const i = h("input", { type: "file", accept: ".docx," + DOCX, onchange: () => { const f = i.files[0]; if (!f) return; occupa(b, async () => { if (!/\.docx$/i.test(f.name)) throw new Error("Serve un file Word (.docx)."); if (f.size > 20 * 1048576) throw new Error("File troppo grande: massimo 20 MB."); await H.api("reg_salva", { id: x.id, ver: x.ver, nome: f.name, b64: await b64(f) }, 240000); H.toast("Testo sostituito."); rif(); }); } }); i.click(); }
  function presenta(x, rif) {
    const t = h("textarea", { id: "rgl-rie", rows: "5", maxlength: "3000", placeholder: "Per esempio: art. 14, il responsabile del progetto lo sceglie il Referente del Tavolo" }, x.riepilogo), o = finestra("Porta al Direttivo", campo("Che cosa cambia", t, "Lo leggono il Direttivo e l'Assemblea prima di votare."), h("p", { class: "rgl-n" }, "Da qui il testo non si modifica più, salvo riportarlo in bozza. I componenti del Direttivo ricevono un avviso. Ricorda di mettere il punto all'ordine del giorno."),
      h("div", { class: "prj-az" }, btn("Porta al Direttivo", "pri", e => invia(o, e.currentTarget, "reg_presenta", () => ({ id: x.id, ver: x.ver, riepilogo: t.value }), "Portato al Direttivo.", rif), { id: "rgl-ok" }), btn("Annulla", "", () => o.via())));
  }
  function esito(x, ass, rif) {
    const N = D.numeri || {}, no = h("div", { role: "status", class: "rgl-n" }), dal = data("rgl-dal"), gd = data("rgl-dt", "", oggi()); let si = true;
    const regola = () => { const tot = +V("rgl-tot") || 0, pr = +V("rgl-pr") || 0; no.textContent = !tot ? "" : ass ? "Numero legale: " + Math.ceil(tot * 30 / 100) + " aderenti, il 30%." + (pr ? " Per approvare: almeno " + (Math.floor(pr / 2) + 1) + " favorevoli, la maggioranza dei presenti." : "") : "Seduta valida con almeno " + (Math.floor(tot / 2) + 1) + " componenti e un Coordinatore. Per approvare: più favorevoli che contrari."; };
    gd.onchange = () => { if (ass && gd.value && !dal.value) dal.value = domani(gd.value); };
    const rDal = campo("In vigore dal", dal, "Proposto il giorno dopo l'Assemblea: cambialo se il testo prevede altro."), sc = h("div", { class: "rgl-sc", role: "radiogroup", "aria-label": "Esito" }, [[true, "Approvato"], [false, "Non approvato"]].map(([k, t]) => h("label", {}, h("input", { type: "radio", name: "rgl-es", value: k ? "si" : "no", checked: k, onchange: () => { si = k; if (ass) rDal.hidden = !k; } }), h("span", {}, h("b", {}, t), h("small", {}, k ? (ass ? "Diventa il testo in vigore" : "Passa all'Assemblea") : "Il testo torna in bozza")))));
    const o = finestra(ass ? "Voto dell'Assemblea" : "Voto del Direttivo", sc, h("div", { class: "rgl-2" }, campo("Data della seduta", gd), campo("Verbale", verbale("rgl-vb", ass ? "assemblea" : "direttivo"))), h("div", { class: "rgl-2" }, campo(ass ? "Aderenti al Comitato" : "Componenti del Direttivo", num("rgl-tot", (ass ? N.aderenti : N.direttivo) || ""), ass ? "Contati dalle adesioni in archivio: controlla il numero." : "Con diritto di voto"), campo("Presenti con diritto di voto", num("rgl-pr"))), h("div", { class: "rgl-2 tre" }, campo("Favorevoli", num("rgl-fa")), campo("Contrari", num("rgl-co", 0)), campo("Astenuti", num("rgl-as", 0))), no, ass ? rDal : "",
      h("div", { class: "prj-az" }, btn("Registra il voto", "pri", e => invia(o, e.currentTarget, "reg_esito", () => ({ id: x.id, organo: ass ? "assemblea" : "direttivo", esito: si ? "approvato" : "respinto", data: gd.value, verbale: V("rgl-vb"), totale: V("rgl-tot"), presenti: V("rgl-pr"), favorevoli: V("rgl-fa"), contrari: V("rgl-co"), astenuti: V("rgl-as"), dal: dal.value }), "Voto registrato.", rif), { id: "rgl-ok" }), btn("Annulla", "", () => o.via())));
    o.addEventListener("input", regola); regola();
  }
  function indietro(x, rif) { const t = txt("rgl-mo", "", "es. il Direttivo chiede di riscrivere l'art. 9"), o = finestra("Riportare in bozza?", h("p", {}, "Il testo torna modificabile. Dopo le correzioni serve di nuovo il voto del Direttivo e poi quello dell'Assemblea. La versione attuale resta tra i passaggi."), campo("Perché", t), h("div", { class: "prj-az" }, btn("Riporta in bozza", "pri", e => invia(o, e.currentTarget, "reg_bozza", () => ({ id: x.id, motivo: t.value }), "Il testo è di nuovo in bozza.", rif), { id: "rgl-ok" }), btn("Annulla", "", () => o.via()))); }
  function copia(x, rif) { const d = data("rgl-dt", oggi(), oggi()), t = txt("rgl-no", "", "es. PEC del 20/01/2027, protocollo 1234"), o = finestra("Copia all'Assessorato", h("p", {}, "Una copia del Regolamento interno approvato va all'Assessorato competente (art. 15 del Regolamento comunale). Qui registri l'invio già fatto: il Gestionale non spedisce niente."), campo("Inviata il", d), campo("Riferimento", t, "Facoltativo"), h("div", { class: "prj-az" }, btn("Registra", "pri", e => invia(o, e.currentTarget, "reg_copia", () => ({ id: x.id, data: d.value, nota: t.value }), "Invio registrato.", rif), { id: "rgl-ok" }), btn("Annulla", "", () => o.via()))); }
  return { init: (o) => { H = o; }, render };
})();

;/* 2.21 – Messaggi dai cittadini nel Gestionale: le stesse conversazioni dell'App Direttivo (azioni msg_citt_*).
   Ognuno vede solo i messaggi indirizzati a sé: lo decide l'archivio. */
"use strict";
function creaMessaggi(G) {
  const { el, toast, api, svgI, S, connected } = G;
  let D = null, sel = "", box = null;
  const nuovi = () => ((D && D.conversazioni) || []).reduce((n, c) => n + (c.nuovi ? 1 : 0), 0);
  const quando = (t) => { const m = String(t || "").match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}:\d{2})/); if (!m) return ""; const o = new Date(); return +m[1] === o.getDate() && +m[2] === o.getMonth() + 1 && +m[3] === o.getFullYear() ? "oggi, " + m[4] : m[1] + "/" + m[2] + (+m[3] === o.getFullYear() ? "" : "/" + m[3]) + ", " + m[4]; };
  const inz = (n) => String(n || "?").trim().split(/\s+/).map(x => x[0]).slice(0, 2).join("").toUpperCase();
  async function carica() { const r = await api("msg_citt_list"); D = r; G.conta(); return D; }
  async function render(b, id) {
    box = b; if (id !== undefined) sel = id || ""; b.innerHTML = "";
    if (!connected()) { b.append(el("p", { class: "box" }, "I messaggi stanno nell'archivio: per leggerli serve il collegamento.")); return; }
    if (D) disegna(); else b.append(el("p", { class: "muted" }, "Carico i messaggi…"));
    const prima = JSON.stringify(D); try { await carica(); } catch (e) { if (!D) { b.innerHTML = ""; b.append(el("p", { class: "box warnbox" }, "Messaggi non disponibili: " + e.message)); } return; }
    const x = b.querySelector("#mct-x"); if (box === b && b.isConnected && JSON.stringify(D) !== prima && !(x && x.value)) disegna();
  }
  function disegna() {
    const b = box, C = D.conversazioni || [], c = C.find(x => x.id === sel); b.innerHTML = "";
    const lista = el("div", { class: "mct-l", role: "list" }, ...C.map(x => { const u = x.scambi[x.scambi.length - 1] || {}; return el("button", { type: "button", role: "listitem", class: "mct-v" + (x.id === sel ? " on" : ""), "data-c": x.id, onclick: () => { sel = x.id; disegna(); } }, el("span", { class: "mct-av", "aria-hidden": "true" }, inz(x.nome)),
      el("span", { class: "mct-r" }, el("b", {}, x.nome), el("em", {}, (u.da === "d" ? "Tu: " : "") + (u.x || "")), el("small", {}, x.tipo + " · " + quando(u.t))), x.nuovi ? el("span", { class: "badge new", "aria-label": x.nuovi + " da leggere" }, String(x.nuovi)) : null); }));
    if (!C.length) lista.append(el("p", { class: "muted" }, "Nessun messaggio. Chi ha una tessera del Comitato può scriverti dall'App Cittadino, nella pagina «Consiglio Direttivo»."));
    b.append(el("div", { class: "mct" + (c ? " aperta" : "") }, el("div", { class: "mct-s" }, lista, contatti()), el("div", { class: "mct-d" }, c ? conversazione(c) : el("p", { class: "muted mct-vu" }, C.length ? "Scegli una conversazione." : ""))));
    if (c && c.nuovi) { const n = c.scambi.length; api("msg_citt_letto", { id: c.id, n }).then(() => { const y = D.conversazioni.find(z => z.id === c.id); if (y && y.scambi.length === n) { y.nuovi = 0; const g = b.querySelector('.mct-v[data-c="' + c.id + '"] .badge'); if (g) g.remove(); G.conta(); } }).catch(() => { }); }
    const f = b.querySelector(".mct-f"); if (f) f.scrollTop = f.scrollHeight;
  }
  function conversazione(c) {
    const t = el("textarea", { id: "mct-x", rows: 3, maxlength: 1000 }), ult = c.scambi[c.scambi.length - 1];
    const ok = el("button", { type: "button", class: "btn primary", id: "mct-ok", onclick: async () => { const x = t.value.trim(); if (x.length < 2) { toast("Scrivi la risposta.", "warn"); t.focus(); return; } ok.disabled = true;
      try { const r = await api("msg_citt_rispondi", { id: c.id, testo: x }); D.conversazioni = [r.conversazione, ...D.conversazioni.filter(y => y.id !== c.id)]; toast("Risposta inviata.", "ok"); disegna(); } catch (e) { ok.disabled = false; toast(e.message, "warn"); } } }, "Rispondi");
    return el("section", { class: "mct-c" }, el("header", {}, el("button", { type: "button", class: "link mct-b0", onclick: () => { sel = ""; disegna(); } }, "← Messaggi"), el("div", {}, el("h3", {}, c.nome), el("small", { class: "muted" }, c.tipo + " · messaggio personale")),
        el("button", { type: "button", class: "btn small", id: "mct-del", onclick: async () => { if (!confirm("Eliminare la conversazione con " + c.nome + "?\nSi cancella dall'archivio, anche per il cittadino. Non si può recuperare.")) return; try { await api("msg_citt_elimina", { id: c.id }); D.conversazioni = D.conversazioni.filter(y => y.id !== c.id); sel = ""; G.conta(); disegna(); toast("Conversazione eliminata.", "ok"); } catch (e) { toast(e.message, "warn"); } } }, "Elimina")),
      el("div", { class: "mct-f" }, ...c.scambi.map(m => el("div", { class: "mct-b" + (m.da === "d" ? " io" : "") }, el("p", {}, m.x), el("small", {}, (m.da === "d" ? "Tu" : c.nome) + " · " + quando(m.t)))), ult && ult.da === "d" ? el("small", { class: "mct-le" }, c.letto ? "Letto" : "Inviato") : null),
      el("label", { class: "lab", for: "mct-x" }, "La tua risposta"), t, el("div", { class: "inrow" }, ok, el("button", { type: "button", class: "btn", id: "mct-seg", onclick: () => G.segnala() }, "Crea una segnalazione")),
      el("p", { class: "hint" }, "Rispondi a titolo di referente: non è una comunicazione ufficiale del Comitato. Se è un problema da seguire, inseriscilo come segnalazione."));
  }
  function contatti() {
    const k = D.contatti || {}, ck = (id, on, t, v, vuoto) => el("label", { class: "opt single" }, el("input", { type: "checkbox", id, checked: !!(on && v), disabled: !v }), el("span", {}, " " + t, el("small", {}, v || vuoto)));
    const b = el("button", { type: "button", class: "btn small", id: "mk-ok", onclick: async () => { b.disabled = true; try { const t = box.querySelector("#mk-t").checked, m = box.querySelector("#mk-e").checked; await api("dir_contatti_miei", { telefono: t, email: m }); k.mostraTel = t; k.mostraEmail = m; toast("Scelta salvata.", "ok"); } catch (e) { toast(e.message, "warn"); } b.disabled = false; } }, "Salva la scelta");
    return el("details", { class: "mct-k" }, el("summary", {}, "I miei contatti nell'App Cittadino"), el("p", { class: "hint" }, "Scegli se chi ha una tessera del Comitato può anche chiamarti o scriverti un'e-mail."), ck("mk-t", k.mostraTel, "Mostra il telefono", k.telefono, "Numero mancante: si aggiunge in Consiglio Direttivo › Componenti"), ck("mk-e", k.mostraEmail, "Mostra l'e-mail", k.email, "E-mail mancante"), b);
  }
  return { render, carica, nuovi, apri: (id) => { sel = id || ""; }, azzera: () => { D = null; sel = ""; } };
}

;/* 2.13 – Documenti su carta intestata: WordCraft (github.com/storytold/wordcraft, licenza MIT/Apache-2.0) dentro il Gestionale, solo su PC.
   WordCraft sta nella cartella «wordcraft» accanto all'app e parla con questa pagina con postMessage (?host=parent).
   CARTAINT: la carta intestata viene dal modello Word della lettera, che arriva dall'archivio (marchio), mai dal codice. */
"use strict";
const CARTAINT = (function () {
  const dec = new TextDecoder(), enc = new TextEncoder(), tutto = { includes: () => true };
  const b64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
/* 2.14 due modelli Word: lettera e relazione. Se quello della lettera non è ancora nell'archivio si usa il modello delle comunicazioni ufficiali. */
  const DOC = {}, pieno = (m) => !!(m && m["word/document.xml"]);
  const modello = (tipo) => { const m = tipo === "relazione" ? DOC.relazione : pieno(DOC.lettera) ? DOC.lettera : typeof LETTERA_DOCX !== "undefined" ? LETTERA_DOCX : null; if (pieno(m)) return m;
    throw new Error(tipo === "relazione" ? "Il modello Word della relazione non è nell'archivio: va aggiunto il file Marchio_docRelazione.html nel progetto Apps Script." : "La carta intestata non è disponibile: nell'archivio manca il modello Word della lettera (dati del Comitato)."); };
  const zip = (P) => XLSX.zip(Object.keys(P).sort((a, b) => (a === "[Content_Types].xml" ? -1 : b === "[Content_Types].xml" ? 1 : 0)).map(k => ({ name: k, data: P[k] })));
  const testo = (x) => norm((x.match(/<w:t\b[^>]*>[^<]*<\/w:t>/g) || []).map(t => t.replace(/<[^>]+>/g, "")).join("")), SECT = /<w:sectPr\b[^>]*?(?:\/>|>[\s\S]*?<\/w:sectPr>)/g;
  const M_ = (tipo) => { const D = modello(tipo), dx = dec.decode(b64(D["word/document.xml"])), rel = dec.decode(b64(D["word/_rels/document.xml.rels"])), sect = (dx.match(SECT) || []).pop() || ""; return { D, dx, rel, sect }; };
  /* intestazioni e piè di pagina del modello: tipo (default/first/even) → parte */
  const parti = (sect, rel) => [...sect.matchAll(/<w:(header|footer)Reference\b[^>]*>/g)].map(m => { const id = (m[0].match(/r:id="([^"]+)"/) || [])[1], r = (rel.match(new RegExp("<Relationship\\b[^>]*\\bId=\"" + id + "\"[^>]*>")) || [""])[0]; return { q: m[1], tipo: (m[0].match(/w:type="([^"]+)"/) || [])[1] || "default", f: (r.match(/Target="([^"]+)"/) || [])[1] || "" }; }).filter(x => x.f);
  /* documento nuovo dal modello: i segnaposto {{…}} prendono i dati scritti nella finestra «Nuovo documento» */
  function nuovo(tipo, dati) {
    const { D, dx, sect } = M_(tipo), P = {}; for (const [k, v] of Object.entries(D)) P[k] = b64(v);
    if (dx.includes("{{BODY}}")) {                                                    // modello delle comunicazioni ufficiali: solo la carta intestata
      const testa = dx.slice(0, dx.indexOf("<w:body>") + 8), c = dx.indexOf("{{BODY}}"), r = dx.slice(Math.max(dx.lastIndexOf("<w:r>", c), dx.lastIndexOf("<w:r ", c)), c), car = (r.match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [""])[0];
      P["word/document.xml"] = enc.encode(testa + `<w:p><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/>${car}</w:pPr></w:p>` + sect + "</w:body></w:document>"); return zip(P); }
    const x = (t) => String(t == null ? "" : t).replace(/[\u0000-\u001f]/g, " ").replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
    P["word/document.xml"] = enc.encode(dx.replace(/\{\{([A-Z]+)\}\}/g, (m, k) => x((dati || {})[k])));
    return zip(P);
  }
  /* true se la prima pagina o le altre hanno già l'intestazione del modello */
  function ce(P) { return ["lettera", "relazione"].some(t => { try { return ceCon(P, t); } catch (e) { return false; } }) || (typeof LETTERA_DOCX !== "undefined" && pieno(LETTERA_DOCX) && ceCon(P, "", LETTERA_DOCX)); }
  function ceCon(P, tipo, mod) {
    const x = dec.decode(P["word/document.xml"]), rel = P["word/_rels/document.xml.rels"] ? dec.decode(P["word/_rels/document.xml.rels"]) : "", D = mod || modello(tipo), mdx = dec.decode(b64(D["word/document.xml"])), mr = dec.decode(b64(D["word/_rels/document.xml.rels"])), sect = (mdx.match(SECT) || []).pop() || "";
    const att = parti(sect, mr).filter(p => p.q === "header" && p.tipo !== "even").map(p => testo(dec.decode(b64(D["word/" + p.f] || "")))).filter(t => t.length > 8);
    const ss = x.match(SECT) || []; if (!ss.length) return false;
    const pr = parti(ss[0], rel).filter(p => p.q === "header").map(p => testo(dec.decode(P["word/" + p.f.replace(/^\/?word\//, "")] || new Uint8Array())));
    return att.length > 0 && att.every(t => pr.some(y => y.includes(t.slice(0, 40))));
  }
  /* mette la carta intestata a un documento Word qualsiasi (o la rimette se è stata tolta) */
  async function applica(bytes, tipo) {
    const P = await IMPORTA.unzip(bytes, tutto); for (const k of Object.keys(P)) if (/\/$/.test(k)) delete P[k];
    if (!P["word/document.xml"] || !P["[Content_Types].xml"]) throw new Error("Il file non è un documento Word (.docx).");
    if (ce(P)) return { bytes, aggiunta: false };
    const { D, sect, rel: mr } = M_(tipo); let x = dec.decode(P["word/document.xml"]), ct = dec.decode(P["[Content_Types].xml"]), n = 0;
    let rel = P["word/_rels/document.xml.rels"] ? dec.decode(P["word/_rels/document.xml.rels"]) : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
    const sigla = "ci" + Math.random().toString(36).slice(2, 7), img = {}, stili = new Set(); let refs = "";
    for (const p of parti(sect, mr)) {
      const file = sigla + "_" + p.f.replace(/^.*\//, ""), rid = "rId" + sigla + (++n), r0 = D["word/_rels/" + p.f + ".rels"];
      P["word/" + file] = enc.encode(dec.decode(b64(D["word/" + p.f])).replace(/<w:pStyle w:val="([^"]+)"/g, (m, id) => { stili.add(id); return `<w:pStyle w:val="${sigla}-${id}"`; }));
      if (r0) P["word/_rels/" + file + ".rels"] = enc.encode(dec.decode(b64(r0)).replace(/Target="(media\/)([^"]+)"/g, (m, a, f) => { const nf = sigla + "_" + f; if (!img[nf]) { img[nf] = 1; P["word/media/" + nf] = b64(D["word/media/" + f]); } return `Target="media/${nf}"`; }));
      rel = rel.replace("</Relationships>", `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${p.q}" Target="${file}"/></Relationships>`);
      ct = ct.replace("</Types>", `<Override PartName="/word/${file}" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${p.q}+xml"/></Types>`);
      refs += `<w:${p.q}Reference w:type="${p.tipo}" r:id="${rid}"/>`;
    }
    for (const [e, t] of [["png", "image/png"], ["jpg", "image/jpeg"], ["jpeg", "image/jpeg"]]) if (Object.keys(img).some(f => f.toLowerCase().endsWith("." + e)) && !new RegExp('Extension="' + e + '"', "i").test(ct)) ct = ct.replace(/(<Types\b[^>]*>)/, `$1<Default Extension="${e}" ContentType="${t}"/>`);
    /* stili di intestazione e piè di pagina, copiati con un nome proprio: gli stili del documento non cambiano */
    const ms = dec.decode(b64(D["word/styles.xml"] || "")), rd = (ms.match(/<w:rPrDefault>\s*<w:rPr>([\s\S]*?)<\/w:rPr>/) || [])[1] || "";
    if (P["word/styles.xml"] && stili.size) { let st = dec.decode(P["word/styles.xml"]), nuovi = "";
      for (const id of stili) { const o = (ms.match(new RegExp('<w:style\\b[^>]*w:styleId="' + id + '"[^>]*>([\\s\\S]*?)</w:style>')) || [])[1] || ""; const pp = (o.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || ['<w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>'])[0], rp = (o.match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || ["<w:rPr>" + rd + "</w:rPr>"])[0];
        nuovi += `<w:style w:type="paragraph" w:customStyle="1" w:styleId="${sigla}-${id}"><w:name w:val="${sigla} ${id}"/><w:semiHidden/>${pp}${rp}</w:style>`; }
      P["word/styles.xml"] = enc.encode(st.replace("</w:styles>", () => nuovi + "</w:styles>")); }
    /* caratteri incorporati nel modello, usati dall'intestazione */
    const mf = D["word/fontTable.xml"] ? dec.decode(b64(D["word/fontTable.xml"])) : "", mfr = D["word/_rels/fontTable.xml.rels"] ? dec.decode(b64(D["word/_rels/fontTable.xml.rels"])) : "", usati = Object.keys(P).filter(k => k.startsWith("word/" + sigla + "_")).map(k => dec.decode(P[k])).join("");
    if (P["word/fontTable.xml"] && mf) { let ft = dec.decode(P["word/fontTable.xml"]), fr = P["word/_rels/fontTable.xml.rels"] ? dec.decode(P["word/_rels/fontTable.xml.rels"]) : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
      for (const m of mf.matchAll(/<w:font w:name="([^"]+)">[\s\S]*?<\/w:font>/g)) { if (!/<w:embed/.test(m[0]) || !usati.includes('"' + m[1] + '"') || ft.includes(`<w:font w:name="${m[1]}"`)) continue;
        const f = m[0].replace(/r:id="([^"]+)"/g, (z, id) => { const t = ((mfr.match(new RegExp('<Relationship\\b[^>]*\\bId="' + id + '"[^>]*>')) || [""])[0].match(/Target="([^"]+)"/) || [])[1]; if (!t) return z; const nf = "fonts/" + sigla + "_" + t.replace(/^.*\//, ""), ri = "r" + sigla + id; P["word/" + nf] = b64(D["word/" + t]);
          if (!fr.includes('"' + ri + '"')) fr = fr.replace("</Relationships>", `<Relationship Id="${ri}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="${nf}"/></Relationships>`); return `r:id="${ri}"`; });
        ft = ft.replace("</w:fonts>", () => f + "</w:fonts>"); }
      if (!/<w:fonts\b[^>]*xmlns:r=/.test(ft)) ft = ft.replace(/<w:fonts\b/, '<w:fonts xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"');
      P["word/fontTable.xml"] = enc.encode(ft); P["word/_rels/fontTable.xml.rels"] = enc.encode(fr); if (!/Extension="odttf"/i.test(ct)) ct = ct.replace(/(<Types\b[^>]*>)/, '$1<Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/>'); }
    if (!/<w:document\b[^>]*xmlns:r=/.test(x)) x = x.replace(/<w:document\b/, '<w:document xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"');
    if (!SECT.test(x)) x = x.replace("</w:body>", "<w:sectPr></w:sectPr></w:body>"); SECT.lastIndex = 0;
    const mar = (sect.match(/<w:pgMar\b[^>]*\/>/) || [""])[0], pag = (sect.match(/<w:pgSz\b[^>]*\/>/) || [""])[0]; let i = 0;
    x = x.replace(SECT, (s) => { const prima = i++ === 0, ap = s.replace(/\/>$/, ">").match(/^<w:sectPr\b[^>]*>/)[0]; let c = s.endsWith("/>") && !s.includes("</w:sectPr>") ? "" : s.slice(ap.length, -"</w:sectPr>".length);
      c = c.replace(/<w:(header|footer)Reference\b[^>]*\/>/g, "").replace(/<w:titlePg\b[^>]*\/>/g, "");
      const oriz = /w:orient="landscape"/.test(c); if (!oriz) { c = c.replace(/<w:pgSz\b[^>]*\/>/, pag); c = c.includes("<w:pgMar") ? c.replace(/<w:pgMar\b[^>]*\/>/, mar) : c.includes("<w:pgSz") ? c.replace(/(<w:pgSz\b[^>]*\/>)/, "$1" + mar) : pag + mar + c; }
      if (prima) { const m = c.match(/<w:(textDirection|bidi|rtlGutter|docGrid|printerSettings|sectPrChange)\b/); c = m ? c.slice(0, m.index) + "<w:titlePg/>" + c.slice(m.index) : c + "<w:titlePg/>"; }
      return ap + refs + c + "</w:sectPr>"; });
    P["word/document.xml"] = enc.encode(x); P["word/_rels/document.xml.rels"] = enc.encode(rel); P["[Content_Types].xml"] = enc.encode(ct);
    return { bytes: zip(P), aggiunta: true };
  }
  return { nuovo, applica, relazione: () => DOC.relazione, carica: (l, r) => { DOC.lettera = l; DOC.relazione = r; }, pronto: (tipo) => { try { modello(tipo); return true; } catch (e) { return false; } } };
})();

function creaDocumenti(G) {
  const { el, toast, api, apiC, isM, svgI, S, connected, modelli } = G;
  let D = null, box = null, ED = null, q = "", ft = "";
  const TIPI = { lettera: ["Lettera", "Numero, data, saluti e firme dei Coordinatori"], relazione: ["Relazione", "Copertina, indice, capitoli, tabella e riferimenti normativi"] };
  const oggi = () => new Date().toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" });
  const web = () => /^https?:$/.test(location.protocol) && !!window.APP_PWA;
  const peso = (n) => n > 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(n / 1024)) + " kB";
  const b64B = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const scarica = (nome, bytes, mime) => { const a = el("a", { href: URL.createObjectURL(new Blob([bytes], { type: mime || "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })), download: nome }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); };
  async function render(col) {
    box = el("div", { class: "dcw" }, el("p", { class: "muted" }, "Caricamento…")); col.append(box);
    if (!connected()) { box.innerHTML = ""; box.append(el("p", { class: "box" }, "Collegati all'archivio per aprire i documenti.")); return; }
    try { D = await apiC("doc_elenco"); disegna(); } catch (e) { box.innerHTML = ""; box.append(el("p", { class: "box" }, e.message)); }
  }
  async function ricarica() { try { D = await apiC("doc_elenco", {}, { forza: true }); if (box && box.isConnected) disegna(); } catch (e) { toast(e.message, "warn"); } }
  function disegna() {
    box.innerHTML = "";
    if (!web()) box.append(el("p", { class: "box warn" }, "L'editor dei documenti funziona nel Gestionale aperto dal suo indirizzo web (o installato da lì), non nel file aperto dal computer. Da qui puoi solo scaricare i documenti."));
    const imp = el("input", { type: "file", id: "dcw-file", hidden: true, accept: ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document", onchange: async e => { const f = e.target.files[0]; e.target.value = ""; if (f) daFile(f); } });
    const cerca = el("input", { type: "search", class: "tes-q", placeholder: "Cerca un documento", value: q, "aria-label": "Cerca un documento", oninput: () => { q = cerca.value.trim().toLowerCase(); righe(); } });
    box.append(el("div", { class: "dcw-top" }, D.puoi && web() ? el("button", { type: "button", class: "btn primary", id: "dcw-nuovo", onclick: () => nuovo() }, svgI("piu", 17), "Nuovo documento") : null,
      D.puoi && web() ? el("button", { type: "button", class: "btn", id: "dcw-apri", onclick: () => imp.click() }, svgI("upload", 17), "Apri un file Word dal computer") : null, imp, cerca));
    const T = el("div", { class: "dcw-l" }), fl = el("div", { class: "cards fchips" }, ...[["", "Tutti"], ["lettera", "Lettere"], ["relazione", "Relazioni"]].map(([k, l]) => el("button", { type: "button", class: "fchip" + (ft === k ? " on" : ""), "data-ft": k, onclick: (e) => { ft = k; fl.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === e.currentTarget)); righe(); } }, l)));
    box.append(fl, T);
    const righe = () => { T.innerHTML = ""; const L = D.documenti.filter(d => !ft || d.tipo === ft).filter(d => !q || (d.nome + " " + d.id + " " + d.autore).toLowerCase().includes(q));
      if (!L.length) { T.append(el("div", { class: "dcw-v" }, svgI("file", 34), el("b", {}, q ? "Nessun documento trovato" : "Nessun documento"), el("p", {}, q ? "Prova con un'altra parola." : D.puoi ? "Crea il primo documento: si apre già con l'intestazione e il piè di pagina del Comitato." : "Qui compaiono i documenti scritti dai Coordinatori e dal Segretario."))); return; }
      T.append(el("div", { class: "tbl-wrap" }, el("table", { class: "tbl dcw-t" }, el("thead", {}, el("tr", {}, ["Documento", "Ultima modifica", "Versione", ""].map(x => el("th", {}, x)))), el("tbody", {}, L.map(d => el("tr", { "data-doc": d.id },
        el("td", {}, el("button", { type: "button", class: "dcw-n", onclick: () => web() ? apriDoc(d) : giu(d) }, el("span", { class: "dcw-i" }, "W"), el("span", {}, el("b", {}, d.nome), el("small", {}, el("em", { class: "dcw-tg " + d.tipo }, (TIPI[d.tipo] || TIPI.lettera)[0]), " " + d.id + " · creato da " + d.autore)))),
        el("td", {}, d.aggiornato, el("small", { class: "muted", style: "display:block" }, d.agg_da)), el("td", {}, String(d.ver), el("small", { class: "muted", style: "display:block" }, peso(d.dim))),
        el("td", {}, el("div", { class: "tes-az" }, web() ? el("button", { type: "button", class: "btn small primary", onclick: () => apriDoc(d) }, D.puoi ? "Apri e modifica" : "Apri") : null, el("button", { type: "button", class: "btn small", onclick: () => giu(d) }, "Scarica"),
          D.puoi ? el("button", { type: "button", class: "btn small", onclick: () => rinomina(d) }, "Rinomina") : null, D.elimina ? el("button", { type: "button", class: "link small", onclick: () => elimina(d) }, "Elimina") : null)))))))); };
    righe();
    box.append(el("p", { class: "hint" }, "Il Regolamento interno si modifica da «Documenti interni». Ogni documento ha sempre la carta intestata del Comitato: se manca, il Gestionale la aggiunge all'apertura e al salvataggio. Per le lettere con numero di protocollo e firma dei Coordinatori usa «Comunicazioni ufficiali». Editor: WordCraft (licenza MIT/Apache-2.0)."));
  }
  async function giu(d) { try { toast("Scarico «" + d.nome + "»…"); const r = await api("doc_apri", { id: d.id }, 180000); scarica(d.nome + ".docx", b64B(r.b64)); } catch (e) { toast(e.message, "warn"); } }
  async function rinomina(d) { const n = prompt("Nome del documento:", d.nome); if (!n || n.trim() === d.nome) return; try { await api("doc_rinomina", { id: d.id, nome: n }); toast("Documento rinominato.", "ok"); ricarica(); } catch (e) { toast(e.message, "warn"); } }
  async function elimina(d) { if (!confirm("Eliminare «" + d.nome + "»?\nIl file resta 30 giorni nel cestino di Google Drive.")) return; try { await api("doc_elimina", { id: d.id }); toast("Documento eliminato.", "ok"); ricarica(); } catch (e) { toast(e.message, "warn"); } }
  /* 2.14 scelta del modello: lettera o relazione, come nei modelli Word del Comitato */
  function sceltaTipo(scelto, cambia) {
    const g = el("div", { class: "dcw-tipi", role: "radiogroup", "aria-label": "Modello" });
    Object.entries(TIPI).forEach(([k, [t, s]]) => g.append(el("button", { type: "button", role: "radio", class: "dcw-tp", "data-tipo": k, "aria-checked": k === scelto ? "true" : "false", onclick: (e) => { g.querySelectorAll("button").forEach(b => b.setAttribute("aria-checked", b === e.currentTarget ? "true" : "false")); cambia(k); } },
      el("span", { class: "dcw-an " + k, "aria-hidden": "true" }, el("i"), el("i"), el("i"), el("i"), el("i")), el("span", {}, el("b", {}, t), el("small", {}, s)))));
    return g;
  }
  const finestra = (tit, ...corpo) => { const f = el("div", { class: "sheet-bg", onclick: e => { if (e.target === f) f.remove(); } }, el("div", { class: "sheet dcw-n2", role: "dialog", "aria-modal": "true", "aria-label": tit }, el("h2", {}, tit), ...corpo)); document.body.append(f); return f; };
  function nuovo() {
    let tipo = "lettera"; const an = String(new Date().getFullYear()), V = { lettera: {}, relazione: {} };
    const campi = { lettera: [["num", "Comunicazione n°", "es. 12/" + an, "Lascia vuoto se la lettera non ha numero"], ["data", "Data", "", "", oggi()]],
      relazione: [["tit", "Titolo in copertina *", "es. Sicurezza dei percorsi pedonali"], ["sot", "Sottotitolo", "es. Analisi e proposte"], ["gen", "Tipo di documento", "", "", "Relazione"], ["nota", "Nota in copertina", "es. con aggiornamento di dicembre"], ["rev", "Revisione", "", "", "1"], ["data", "Data", "", "", oggi()]] };
    const nome = el("input", { type: "text", id: "dn-nome", maxlength: "120", placeholder: "es. Richiesta illuminazione via Turati" }), box2 = el("div", { class: "dcw-cg" });
    const disegnaC = () => { box2.innerHTML = ""; campi[tipo].forEach(([k, l, ph, h, v]) => { const i = el("input", { type: "text", id: "dn-" + k, maxlength: "160", placeholder: ph, value: V[tipo][k] ?? v ?? "" }); i.oninput = () => { V[tipo][k] = i.value; }; box2.append(el("div", { class: "field" }, el("label", { class: "lab", for: "dn-" + k }, l), i, h ? el("p", { class: "hint" }, h) : null)); }); };
    const crea = async (e) => {
      const g = (k) => String(document.querySelector("#dn-" + k)?.value || "").trim(), n = nome.value.trim() || (tipo === "relazione" ? g("tit") : "");
      if (!n) { toast("Scrivi il nome del documento.", "warn"); nome.focus(); return; } if (tipo === "relazione" && !g("tit")) { toast("Scrivi il titolo in copertina.", "warn"); document.querySelector("#dn-tit").focus(); return; }
      const luogo = (typeof MARCHIO !== "undefined" && MARCHIO.citta) || "", dati = { NUMERO: g("num") ? "Comunicazione n° " + g("num") : "", DATA: g("data") || oggi(), LUOGO: luogo, TITOLO: g("tit").toUpperCase(), SOTTOTITOLO: g("sot"), GENERE: g("gen"), NOTA: g("nota") ? "(" + g("nota").replace(/^\(|\)$/g, "") + ")" : "", ANNO: (g("data").match(/\d{4}/) || [an])[0], REV: g("rev") || "1" };
      const btn = e.currentTarget; btn.disabled = true;
      try { await modelli(); const b = CARTAINT.nuovo(tipo, dati); f.remove(); editor({ nome: n, tipo }, b, false, true); } catch (x) { btn.disabled = false; toast(x.message, "warn"); } };
    const f = finestra("Nuovo documento su carta intestata", el("p", { class: "lab" }, "Che documento scrivi?"), sceltaTipo(tipo, (k) => { tipo = k; disegnaC(); }), el("div", { class: "field" }, el("label", { class: "lab", for: "dn-nome" }, "Nome del documento"), nome), box2,
      el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "dn-ok", onclick: crea }, "Crea e apri"), el("button", { type: "button", class: "btn", onclick: () => f.remove() }, "Annulla")));
    disegnaC(); nome.focus();
  }
  function chiediTipo(nome) { return new Promise(ok => { let t = "lettera"; const f = finestra("Che carta intestata serve?", el("p", { class: "hint" }, "«" + nome + "»: scegli l'intestazione da mettere se il file non ce l'ha. Il testo non cambia."), sceltaTipo(t, (k) => { t = k; }),
    el("div", { class: "inrow" }, el("button", { type: "button", class: "btn primary", id: "ct-ok", onclick: () => { f.remove(); ok(t); } }, "Apri"), el("button", { type: "button", class: "btn", onclick: () => { f.remove(); ok(null); } }, "Annulla"))); f.onclick = null; }); }
  async function daFile(f) { try { if (!/\.docx$/i.test(f.name)) throw new Error("Si aprono i file Word .docx. Un .doc va prima salvato come .docx."); if (f.size > 20 * 1048576) throw new Error("Documento troppo grande: massimo 20 MB."); await modelli(); const tipo = await chiediTipo(f.name); if (!tipo) return; const r = await CARTAINT.applica(new Uint8Array(await f.arrayBuffer()), tipo); editor({ nome: f.name.replace(/\.docx$/i, ""), tipo }, r.bytes, r.aggiunta, true); } catch (e) { toast(e.message, "warn"); } }
  async function apriDoc(d) { if (ED) return; const w = attesa("Apro «" + d.nome + "»…"); try { const [r] = await Promise.all([api("doc_apri", { id: d.id }, 180000), modelli()]); const c = await CARTAINT.applica(b64B(r.b64), d.tipo); w.remove(); editor(r.documento, c.bytes, c.aggiunta, false); } catch (e) { w.remove(); toast(e.message, "warn"); } }
  const attesa = (t) => { const w = el("div", { class: "dcw-att", role: "status" }, el("span", { class: "spin" }), t); document.body.append(w); return w; };

  /* ================= editor a tutta pagina */
  function editor(doc, bytes, aggiunta, daSalvare) {
    if (ED) return; const puoi = doc.esterno || (D ? D.puoi : false);
    const st = el("span", { class: "dcw-st", role: "status" }, "Avvio dell'editor…"), sal = el("button", { type: "button", class: "btn primary", id: "dcw-salva", disabled: true, onclick: () => chiediSalva() }, "Salva nell'archivio");
    const nome = el("input", { type: "text", class: "dcw-nome", id: "dcw-nome", value: doc.nome, maxlength: "120", "aria-label": "Nome del documento", readonly: !puoi || !!doc.esterno, oninput: () => segna() });
    const fr = el("iframe", { class: "dcw-f", id: "dcw-f", title: "WordCraft, editor del documento", src: "wordcraft/index.html?host=parent&author=" + encodeURIComponent(S.settings.operatore?.nome || ""), allow: "clipboard-read; clipboard-write; fullscreen" });
    const o = el("div", { class: "dcw-ed", role: "dialog", "aria-modal": "true", "aria-label": "Documento " + doc.nome }, el("div", { class: "dcw-b" }, el("button", { type: "button", class: "btn", id: "dcw-chiudi", onclick: () => chiudi() }, doc.esterno ? "← Regolamenti" : "← Documenti"), nome,
      doc.esterno ? el("span", { class: "dcw-ci", title: "Intestazioni, caratteri e margini restano quelli del file caricato" }, "✓ Impaginazione del file") : el("span", { class: "dcw-ci", title: "Intestazione e piè di pagina del Comitato" }, "✓ Carta intestata"), st, el("span", { style: "flex:1" }), puoi ? null : el("span", { class: "dcw-st" }, "Sola lettura"), el("button", { type: "button", class: "btn", id: "dcw-giu", disabled: true, onclick: () => scarica(nomeFile(), ED.bytes) }, "Scarica .docx"), puoi ? sal : null), fr);
    ED = { o, fr, doc, bytes, daSalvare, sporco: false, salvando: false, chiudere: false, pronto: false }; document.body.append(o); document.body.classList.add("dcw-on");
    const nomeFile = () => (nome.value.trim() || "Documento") + ".docx";
    const segna = () => { if (!ED || !ED.pronto) return; const da = ED.daSalvare || ED.sporco || nome.value.trim() !== doc.nome; sal.disabled = ED.salvando || !da; if (!ED.salvando) { st.textContent = !puoi ? "" : da ? "Modifiche da salvare" : "Salvato"; st.classList.toggle("ko", false); } };
    ED.segna = segna; ED.st = st;
    const apriIn = (b) => { const c = b.slice(); fr.contentWindow.postMessage({ type: "wordcraft:open", name: nomeFile(), bytes: c }, location.origin, [c.buffer]); };
    ED.msg = async (e) => {
      if (!ED || e.source !== fr.contentWindow || e.origin !== location.origin) return; const m = e.data || {};
      if (m.type === "wordcraft:ready") { ED.pronto = true; clearTimeout(ED.t); apriIn(ED.bytes); document.querySelector("#dcw-giu").disabled = false; segna(); if (aggiunta) toast("Il file non aveva la carta intestata: l'ho aggiunta.", "ok"); }
      else if (m.type === "wordcraft:dirty") { ED.sporco = !!m.dirty; segna(); }
      else if (m.type === "wordcraft:failed") { st.textContent = "L'editor non si avvia su questo computer: serve un browser aggiornato con la grafica WebGL2 o WebGPU (Chrome o Edge)."; st.classList.add("ko"); }
      else if (m.type === "wordcraft:save") { const b = new Uint8Array(m.bytes instanceof ArrayBuffer ? m.bytes : m.bytes.buffer ? m.bytes.buffer.slice(m.bytes.byteOffset, m.bytes.byteOffset + m.bytes.byteLength) : m.bytes), n = String(m.name || "");
        if (!/\.docx$/i.test(n)) { scarica(n, b, /\.pdf$/i.test(n) ? "application/pdf" : "application/octet-stream"); toast("Esportato: " + n, "ok"); return; }
        if (!puoi) { scarica(nomeFile(), b); toast("I documenti li modificano i Coordinatori e il Segretario: ho scaricato una copia sul computer.", "warn"); return; }
        await salva(b); }
    };
    window.addEventListener("message", ED.msg); window.addEventListener("beforeunload", ED.via = (e) => { if (ED && puoi && (ED.sporco || ED.daSalvare)) { e.preventDefault(); e.returnValue = ""; } });
    ED.t = setTimeout(() => { if (ED && !ED.pronto && !st.classList.contains("ko")) st.textContent = "Il primo avvio scarica l'editor (circa 25 MB)…"; }, 6000);
    async function chiediSalva() {
      if (!ED || ED.salvando) return;
      if (!ED.sporco) { await salva(ED.bytes); return; }             // documento nuovo non ancora toccato, o solo il nome cambiato
      ED.attesa = true; st.classList.remove("ko"); st.textContent = "Salvataggio…";
      try { await fr.contentWindow.wordcraft.execute("file.save", {}); } catch (e) { }                 // il file arriva con il messaggio «wordcraft:save»
      setTimeout(() => { if (ED && ED.attesa) { ED.attesa = false; st.textContent = "Premi Ctrl+S dentro il documento per salvare."; st.classList.add("ko"); } }, 6000);
    }
    async function salva(b) {
      ED.attesa = false; ED.salvando = true; sal.disabled = true; st.classList.remove("ko"); st.textContent = "Salvataggio nell'archivio…"; const me = ED;
      try {
        const c = doc.esterno ? { bytes: b, aggiunta: false } : await CARTAINT.applica(b, doc.tipo), dati = { id: doc.id, tipo: doc.tipo, ver: doc.ver, nome: nome.value.trim() || doc.nome, b64: UI.bytesToB64(c.bytes) }, r = await (doc.salva ? doc.salva(dati) : api("doc_salva", dati, 240000));
        Object.assign(doc, r.documento); if (ED !== me) return; ED.bytes = c.bytes; ED.daSalvare = false; ED.salvato = true;
        if (c.aggiunta) { toast("Ho rimesso la carta intestata che era stata tolta.", "ok"); apriIn(c.bytes); ED.sporco = false; }
        ED.salvando = false; segna(); toast("Salvato nell'archivio: " + doc.id + ".", "ok"); if (ED.chiudere) fine();
      } catch (e) { if (ED !== me) return; ED.salvando = false; ED.chiudere = false; sal.disabled = false; ED.bytes = b; ED.daSalvare = true; st.textContent = "Non salvato: " + e.message; st.classList.add("ko"); toast(e.message, "warn"); }
    }
    function fine() { window.removeEventListener("message", ED.msg); window.removeEventListener("beforeunload", ED.via); clearTimeout(ED.t); const s = ED.salvato; o.remove(); document.body.classList.remove("dcw-on"); ED = null; if (s) (doc.dopo || ricarica)(); }
    function chiudi() {
      if (ED.salvando || ED.attesa) { ED.chiudere = true; st.textContent = "Salvo e poi chiudo…"; return; }
      if (!puoi || !(ED.sporco || ED.daSalvare || nome.value.trim() !== doc.nome) || ED.st.textContent.startsWith("L'editor non")) return fine();
      const f = el("div", { class: "sheet-bg" }, el("div", { class: "sheet dcw-q" }, el("h2", {}, "Salvare le modifiche?"), el("p", {}, "Il documento «" + (nome.value.trim() || doc.nome) + "» ha modifiche non salvate nell'archivio."), el("div", { class: "inrow" },
        el("button", { type: "button", class: "btn primary", id: "dcw-q-si", onclick: () => { f.remove(); ED.chiudere = true; chiediSalva(); } }, "Salva e chiudi"), el("button", { type: "button", class: "btn", id: "dcw-q-no", onclick: () => { f.remove(); fine(); } }, "Chiudi senza salvare"), el("button", { type: "button", class: "link", onclick: () => f.remove() }, "Resta nel documento"))));
      f.style.zIndex = 5200; document.body.append(f);
    }
    ED.chiudiDoc = chiudi;
  }
  /* 2.15 copia PDF di un documento, fatta dall'editor senza aprirlo a video: serve per allegarlo a verbali e comunicazioni */
  const puoPdf = () => web() && !isM();
  async function pdf(d, bytes) {
    await modelli(); const c = await CARTAINT.applica(bytes, d.tipo), w = attesa("Preparo il PDF di «" + d.nome + "»… La prima volta l'editor scarica circa 25 MB.");
    const fr = el("iframe", { title: "Conversione in PDF", "aria-hidden": "true", tabindex: "-1", style: "position:fixed;left:0;top:0;width:1100px;height:800px;opacity:.01;pointer-events:none;border:0;z-index:4990", src: "wordcraft/index.html?host=parent&author=" });
    try {
      return await new Promise((ok, ko) => {
        let t = setTimeout(() => ko(new Error("il PDF non è pronto dopo 3 minuti")), 180000), giri = 0, iv = 0;
        const fine = (f, v) => { clearTimeout(t); clearInterval(iv); window.removeEventListener("message", msg); f(v); };
        const msg = (e) => { if (e.source !== fr.contentWindow || e.origin !== location.origin) return; const m = e.data || {};
          if (m.type === "wordcraft:failed") fine(ko, new Error("l'editor non si avvia su questo computer"));
          else if (m.type === "wordcraft:ready") { const b = c.bytes.slice(); fr.contentWindow.postMessage({ type: "wordcraft:open", name: d.nome + ".docx", bytes: b }, location.origin, [b.buffer]);
            iv = setInterval(() => { if (++giri > 20) { clearInterval(iv); return; } try { const r = fr.contentWindow.wordcraft.execute("file.exportPdf", {}); if (r && r.catch) r.catch(() => { }); } catch (x) { } }, 4000); }
          else if (m.type === "wordcraft:save") { const b = new Uint8Array(m.bytes instanceof ArrayBuffer ? m.bytes : m.bytes.buffer.slice(m.bytes.byteOffset, m.bytes.byteOffset + m.bytes.byteLength)); if (b[0] === 0x25 && b[1] === 0x50) fine(ok, b); } };
        window.addEventListener("message", msg); document.body.append(fr);
      });
    } catch (e) { throw new Error("PDF non creato: " + e.message + ". Aprilo in Word, salvalo in PDF e usa «+ Documento»."); }
    finally { fr.remove(); w.remove(); }
  }
  /* 2.25 regolamento interno: stesso editor, ma si salva tra i regolamenti */
  async function esterno(x, b64, salvaIn, dopo) {
    if (ED) return; const w = attesa("Apro «" + x.titolo + "»…"); let c, tipo = x.carta;
    try { c = { bytes: b64B(b64), aggiunta: false }; tipo = ""; } finally { w.remove(); }      // 2.26 il Regolamento interno resta come nel Word caricato: niente carta intestata
    editor({ nome: x.titolo, tipo, ver: x.ver, esterno: true, dopo, salva: async (d) => { const r = await salvaIn(d); return { documento: { id: r.id, ver: r.ver } }; } }, c.bytes, c.aggiunta, false);
  }
  return { render, aperto: () => !!ED, puoPdf, pdf, esterno };
}
