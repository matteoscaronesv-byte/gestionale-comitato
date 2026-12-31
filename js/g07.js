/*! ver-app:202612311200 */
/* Gestionale 2.9.1 – lettura di elenchi di aderenti e volontari per l'importazione.
   - Excel (.xlsx) e CSV letti nel browser, senza librerie esterne (gli .xls vecchi vanno salvati come .xlsx);
   - testo di PDF scansionati e foto letto dall'OCR di Google Drive (azione «ocr_testo» dell'archivio) e
     riconosciuto qui: moduli compilati («Nome: …», un modulo per pagina) oppure registri a righe.
   Il riconoscimento è prudente: ogni riga si controlla e si corregge nell'anteprima prima di importarla. */
"use strict";
const ELENCHI = (function () {
  const utf8 = new TextDecoder("utf-8");
  /* ---------------------------------------------------------------- campi */
  const CAMPI = {
    aderente: [["cognome", "Cognome"], ["nome", "Nome"], ["nascita", "Data di nascita"], ["luogo_nascita", "Luogo di nascita"], ["comune_residenza", "Comune di residenza"],
      ["indirizzo", "Indirizzo"], ["email", "E-mail"], ["telefono", "Telefono"], ["dal", "Aderente dal"], ["note", "Note"]],
    volontario: [["cognome", "Cognome"], ["nome", "Nome"], ["nascita", "Data di nascita"], ["cellulare", "Cellulare"], ["email", "E-mail"], ["zona", "Zona"],
      ["attivita", "Attività"], ["competenze", "Competenze"], ["dal", "Nell'Albo dal"], ["note", "Note"]] };
  const n0 = (s) => String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9@]+/g, " ").trim();
  /* intestazioni riconosciute (parole intere, senza accenti) */
  const SINONIMI = [
    ["completo", /^(nome e cognome|cognome e nome|nominativo|intestatari[oa]|nome cognome|cognome nome|socio|aderente|volontari[oa])$/],
    ["cognome", /^cognome$/], ["nome", /^nome$/],
    ["nascita", /(data (di )?nascita|nat[oa] il|nascita|data nasc|d nascita)/],
    ["luogo_nascita", /(luogo (di )?nascita|nat[oa] a|comune (di )?nascita)/],
    ["comune_residenza", /(comune( di)? residenza|residente a|residenza|comune|citta)/],
    ["indirizzo", /(indirizzo|via|domicilio|recapito postale)/],
    ["email", /(e ?mail|posta elettronica|mail)/],
    ["cellulare", /(cellulare|cell|telefono|tel|recapito telefonico|numero)/],
    ["telefono", /(telefono|tel|cellulare|cell|recapito telefonico)/],
    ["zona", /(zona|quartiere|frazione|localita)/],
    ["attivita", /(attivita|disponibilita|ambiti|ambito)/],
    ["competenze", /(competenze|abilitazioni|mestiere|professione)/],
    ["dal", /(data (di )?(adesione|iscrizione|firma)|aderente dal|iscritt[oa] dal|dal|data)$/],
    ["note", /(note|osservazioni)/]];
  function campoDa(intest, tipo) {
    const h = n0(intest); if (!h) return "";
    const ok = new Set(CAMPI[tipo].map(c => c[0]).concat("completo"));
    for (const [k, re] of SINONIMI) if (ok.has(k) && re.test(h)) {
      if (k === "nascita" && /luogo|nat[oa] a|comune/.test(h)) continue;
      if (k === "comune_residenza" && /nascita/.test(h)) continue;
      return k;
    }
    return "";
  }
  /* ---------------------------------------------------------------- valori */
  function dataIso(v) {
    if (v == null || v === "") return "";
    if (v instanceof Date && !isNaN(v)) return v.getFullYear() + "-" + String(v.getMonth() + 1).padStart(2, "0") + "-" + String(v.getDate()).padStart(2, "0");
    if (typeof v === "number" && v > 1000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return d.toISOString().slice(0, 10); }  // numero di serie di Excel
    const s = String(v).trim().replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, "0");
    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/); if (m) return ok(+m[1], +m[2], +m[3]);
    m = s.match(/^(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{2,4})$/) || s.match(/(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{4})/);
    if (m) { let y = +m[3]; if (y < 100) y += y > (new Date().getFullYear() % 100) ? 1900 : 2000; return ok(y, +m[2], +m[1]); }
    m = s.match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/i);
    if (m) { const mesi = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"], k = mesi.indexOf(n0(m[2]).slice(0, 3)); if (k >= 0) return ok(+m[3], k + 1, +m[1]); }
    return "";
    function ok(y, mo, d) { const x = new Date(y, mo - 1, d); return x.getFullYear() === y && x.getMonth() === mo - 1 && x.getDate() === d && y > 1900 && y <= new Date().getFullYear() ? y + "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0") : ""; }
  }
  const tel = (v) => { const s = String(v == null ? "" : v).replace(/[^\d+ ]/g, " ").replace(/\s+/g, " ").trim(); return s.replace(/\D/g, "").length >= 6 ? s : ""; };
  const mail = (v) => { const m = String(v || "").replace(/\s*(@|\(at\)|\[at\])\s*/gi, "@").match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/); return m ? m[0].toLowerCase() : ""; };
  const parolaMaiuscola = (s) => String(s || "").trim().replace(/\s+/g, " ").toLowerCase().replace(/(^|[\s'’-])([a-zà-ÿ])/g, (a, b, c) => b + c.toUpperCase());
  function zonaDa(v, ZONE) {
    const s = n0(v); if (!s || !ZONE) return v ? String(v).trim() : "";
    const z = ZONE.find(x => n0(x) === s) || ZONE.find(x => n0(x).includes(s) || s.includes(n0(x).split(" ")[0])) || ZONE.find(x => n0(x).split(/[ (),–-]+/).some(p => p.length > 3 && s.includes(p)));
    return z || String(v).trim();
  }
  function attivitaDa(v, OPZ) {
    if (v && typeof v === "object") return v;
    const parti = String(v || "").split(/[,;\n/]+/).map(x => x.trim()).filter(Boolean), sel = [], altro = [];
    parti.forEach(p => { const o = (OPZ || []).find(x => n0(x) === n0(p) || n0(x).includes(n0(p)) || n0(p).includes(n0(x).split(" ")[0])); if (o && !sel.includes(o)) sel.push(o); else if (!o) altro.push(p); });
    return { sel, other: altro.join(", ") };
  }
  /* «Rossi Mario» o «Mario Rossi»: con «ordine» = "cn" il primo è il cognome */
  function divNome(s, ordine) {
    const p = String(s || "").replace(/[^A-Za-zÀ-ÿ'’ -]/g, " ").trim().split(/\s+/).filter(Boolean);
    if (p.length < 2) return { nome: parolaMaiuscola(p[0] || ""), cognome: "" };
    const part = /^(de|di|da|del|della|dal|lo|la|le|van|von|d'|dell')$/i;
    if (ordine === "cn") { let k = 1; while (k < p.length - 1 && part.test(p[k - 1])) k++; return { cognome: parolaMaiuscola(p.slice(0, k).join(" ")), nome: parolaMaiuscola(p.slice(k).join(" ")) }; }
    let k = p.length - 1; while (k > 1 && part.test(p[k - 1])) k--;
    return { nome: parolaMaiuscola(p.slice(0, k).join(" ")), cognome: parolaMaiuscola(p.slice(k).join(" ")) };
  }
  /* una riga «grezza» (campo → testo) diventa una riga da importare, con i controlli */
  function pulisci(r, tipo, opz) {
    const o = {};
    if (r.completo && !(r.nome && r.cognome)) Object.assign(o, divNome(r.completo, opz && opz.ordine));
    ["nome", "cognome"].forEach(k => { if (r[k]) o[k] = parolaMaiuscola(r[k]); });
    o.nascita = dataIso(r.nascita); o.dal = dataIso(r.dal);
    o.email = mail(r.email);
    if (tipo === "aderente") { o.telefono = tel(r.telefono || r.cellulare); ["luogo_nascita", "comune_residenza"].forEach(k => o[k] = r[k] ? parolaMaiuscola(r[k]) : ""); o.indirizzo = String(r.indirizzo || "").trim(); }
    else { o.cellulare = tel(r.cellulare || r.telefono); o.zona = zonaDa(r.zona, opz && opz.ZONE); o.attivita = r.attivita ? (typeof r.attivita === "object" ? r.attivita : String(r.attivita).trim()) : ""; o.competenze = String(r.competenze || "").trim(); }
    o.note = String(r.note || "").trim();
    return o;
  }
  function controlla(o, tipo) {
    const p = [];
    if (!o.nome || !o.cognome) p.push("mancano nome o cognome");
    if (o.nascita) { const a = (Date.now() - new Date(o.nascita + "T12:00")) / 31557600000; if (a < 14) p.push("età inferiore a 14 anni: controlla la data"); else if (a < 18 && tipo === "aderente") p.push("minorenne: per l'adesione servono 16 anni (art. 6 del Regolamento comunale)"); }
    return p;
  }
  /* ---------------------------------------------------------------- Excel (.xlsx) */
  async function xlsx(buf) {
    const nomi = ["xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/sharedStrings.xml", "xl/styles.xml"];
    for (let i = 1; i <= 30; i++) nomi.push("xl/worksheets/sheet" + i + ".xml");
    const z = await IMPORTA.unzip(buf, nomi), X = (n) => z[n] ? new DOMParser().parseFromString(utf8.decode(z[n]), "application/xml") : null;
    const wb = X("xl/workbook.xml"); if (!wb) throw new Error("Il file non è un foglio Excel (.xlsx) valido. Un vecchio .xls va prima salvato come .xlsx.");
    const tag = (d, t) => d ? [...d.getElementsByTagNameNS("*", t)] : [];
    const ss = tag(X("xl/sharedStrings.xml"), "si").map(si => tag(si, "t").map(t => t.textContent).join(""));
    /* stili con formato data */
    const st = X("xl/styles.xml"), fmt = {}; tag(st, "numFmt").forEach(f => fmt[f.getAttribute("numFmtId")] = f.getAttribute("formatCode") || "");
    const xfs = st ? tag(tag(st, "cellXfs")[0], "xf").map(x => { const id = +x.getAttribute("numFmtId"); return (id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (fmt[id] && /[dmy]/i.test(fmt[id].replace(/\[[^\]]*\]|"[^"]*"/g, ""))); }) : [];
    const rels = {}; tag(X("xl/_rels/workbook.xml.rels"), "Relationship").forEach(r => rels[r.getAttribute("Id")] = r.getAttribute("Target"));
    const fogli = [];
    tag(wb, "sheet").forEach((s, i) => {
      const rid = s.getAttribute("r:id") || s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
      let t = rels[rid] || ("worksheets/sheet" + (i + 1) + ".xml"); t = t.replace(/^\/?xl\//, ""); const d = X("xl/" + t.replace(/^\//, ""));
      if (!d) return;
      const righe = [];
      tag(d, "row").forEach(r => {
        const y = (+r.getAttribute("r") || righe.length + 1) - 1, riga = [];
        tag(r, "c").forEach((c, j) => {
          const ref = c.getAttribute("r") || "", lett = ref.replace(/\d+/g, ""); let x = j;
          if (lett) { x = 0; for (const ch of lett) x = x * 26 + ch.charCodeAt(0) - 64; x--; }
          const tipoC = c.getAttribute("t"), v = tag(c, "v")[0], s0 = +c.getAttribute("s") || 0;
          let val = "";
          if (tipoC === "s") val = ss[+(v && v.textContent)] || "";
          else if (tipoC === "inlineStr") val = tag(c, "t").map(t => t.textContent).join("");
          else if (tipoC === "b") val = v && v.textContent === "1" ? "Sì" : "No";
          else if (v) { const num = Number(v.textContent); val = isNaN(num) ? v.textContent : xfs[s0] ? { data: dataIso(num) } : num; }
          riga[x] = val && val.data !== undefined ? val.data : val;
        });
        righe[y] = riga;
      });
      fogli.push({ nome: s.getAttribute("name") || "Foglio " + (i + 1), righe: [...righe].map(r => (r || []).map(c => c == null ? "" : String(c))) });
    });
    return fogli;
  }
  /* ---------------------------------------------------------------- CSV */
  function csv(testo) {
    testo = testo.replace(/^﻿/, "");
    const prima = testo.split(/\r?\n/)[0] || "", sep = [";", "\t", ","].sort((a, b) => prima.split(b).length - prima.split(a).length)[0];
    const out = []; let riga = [], cell = "", q = false;
    for (let i = 0; i < testo.length; i++) {
      const ch = testo[i];
      if (q) { if (ch === '"') { if (testo[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { riga.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && testo[i + 1] === "\n") i++; riga.push(cell); out.push(riga); riga = []; cell = ""; }
      else cell += ch;
    }
    if (cell || riga.length) { riga.push(cell); out.push(riga); }
    return [{ nome: "CSV", righe: out.map(r => r.map(c => c.trim())) }];
  }
  /* riga delle intestazioni: la prima (tra le prime 15) con almeno due campi riconosciuti */
  function intestazione(righe, tipo) {
    for (let i = 0; i < Math.min(15, righe.length); i++) {
      const m = (righe[i] || []).map(c => campoDa(c, tipo)); if (m.filter(Boolean).length >= 2) return { riga: i, mappa: m };
    }
    return { riga: -1, mappa: (righe[0] || []).map(() => "") };
  }
  function daTabella(righe, h, mappa, tipo, opz) {
    const ordine = (righe[h] || []).some(c => /^cognome\s+(e\s+)?nome$/i.test(String(c).trim())) ? "cn" : "nc";
    return righe.slice(h + 1).filter(r => r && r.some(c => String(c).trim())).map((r, k) => {
      const g = {}; mappa.forEach((m, j) => { if (m && r[j] != null && String(r[j]).trim()) g[m] = g[m] ? g[m] + ", " + r[j] : r[j]; });
      return { n: h + 2 + k, grezza: r.join(" · "), ...pulisci(g, tipo, Object.assign({ ordine }, opz)) };
    });
  }
  /* ---------------------------------------------------------------- testo dell'OCR */
  const ETICHETTE = [["cognome", /^cognome\b/], ["nome", /^nome\b(?!\s*e\s*cognome)/], ["completo", /^(nome e cognome|il\/la sottoscritt[oa]|sottoscritt[oa])\b/],
    ["nascita", /^(data di nascita|nat[oa] il|data nascita)\b/], ["luogo_nascita", /^(luogo di nascita|nat[oa] a)\b/], ["comune_residenza", /^(comune di residenza|residente a|residente nel comune di)\b/],
    ["indirizzo", /^(indirizzo|via|residente in via)\b/], ["email", /^(e-?mail|posta elettronica)\b/], ["cellulare", /^(cellulare|cell\.?|telefono|tel\.?)\b/], ["telefono", /^(telefono|tel\.?|cellulare|cell\.?)\b/],
    ["zona", /^(zona( di riferimento)?|quartiere)\b/], ["attivita", /^(attivit[aà]|per quali attivit[aà])\b/], ["competenze", /^competenze\b/], ["dal", /^(data|data di adesione|data della firma|(?:[a-zà-ù]+),? l[iì]?)\b/]];
  function moduli(pagina, tipo, opz) {
    const g = {}; let trovati = 0;
    pagina.split(/\n/).map(l => l.trim()).filter(Boolean).forEach(l => {
      const ln = l.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      for (const [k, re] of ETICHETTE) {
        if (!re.test(ln) || g[k]) continue;
        const val = l.replace(/^[^:]*[:.]\s*/, "").replace(/_{2,}/g, "").trim();
        if (val && val !== l) { g[k] = val; trovati++; }
        break;
      }
    });
    return trovati >= 2 && (g.nome || g.cognome || g.completo) ? pulisci(g, tipo, opz) : null;
  }
  const PAROLE_TITOLO = /(comitato|registro|elenco|cognome|nome|pagina|totale|firma|data|telefono|e-?mail|nato|territoriale|comune)/i;
  function righeOcr(pagina, tipo, opz) {
    const linee = pagina.split(/\n/).map(l => l.replace(/[|_]+/g, " ").replace(/\s+/g, " ").trim()).filter(l => l.length > 3);
    const intest = linee.find(l => /cognome/i.test(l) && /nome/i.test(l));
    const il = (intest || "").toLowerCase(), ordine = intest && il.indexOf("cognome") >= 0 && il.indexOf("cognome") < il.search(/\bnome\b/) ? "cn" : "nc";
    const out = [];
    linee.forEach((l, k) => {
      if (l === intest) return;
      const em = mail(l), dt = (l.match(/\b\d{1,2}\s*[/.-]\s*\d{1,2}\s*[/.-]\s*\d{2,4}\b/g) || []).map(dataIso).filter(Boolean);
      const resto0 = l.replace(/[A-Za-z0-9._%+-]+\s*@\s*[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, " ").replace(/\b\d{1,2}\s*[/.-]\s*\d{1,2}\s*[/.-]\s*\d{2,4}\b/g, " ");
      const tl = (resto0.match(/(\+?\d[\d ]{7,14}\d)/) || [])[1] || "";
      const parole = resto0.replace(tl, " ").replace(/[^A-Za-zÀ-ÿ'’ -]/g, " ").replace(/\s+/g, " ").trim();
      if (!em && !dt.length && !tl) return;                           // una riga di elenco ha almeno e-mail, data o telefono
      if (parole.split(" ").length < 2 || (PAROLE_TITOLO.test(parole) && !em && !tl)) return;
      const w = parole.split(" ");
      const g = Object.assign({ email: em, nascita: dt[0] || "", dal: dt[1] || "" }, tipo === "aderente" ? { telefono: tl } : { cellulare: tl });
      if (ordine === "cn") Object.assign(g, { cognome: w[0], nome: w[1] }); else Object.assign(g, { nome: w[0], cognome: w[1] });
      if (w.length > 2) g.note = "Altro testo letto: " + w.slice(2).join(" ");
      out.push({ n: k + 1, grezza: l, ...pulisci(g, tipo, Object.assign({ ordine }, opz)) });
    });
    return out;
  }
  /* testo di tutte le pagine (separate da \f) → righe */
  function daTesto(testo, tipo, opz) {
    const pagine = String(testo || "").split(/\f/), out = [];
    pagine.forEach((p, i) => {
      const m = moduli(p, tipo, opz);
      if (m) out.push({ n: "pag. " + (i + 1), grezza: p.trim().split(/\n/).slice(0, 12).join(" · "), modulo: true, ...m });
      else righeOcr(p, tipo, opz).forEach(r => out.push({ ...r, n: (pagine.length > 1 ? "pag. " + (i + 1) + " · " : "riga ") + r.n }));
    });
    return out;
  }
  return { CAMPI, campoDa, xlsx, csv, intestazione, daTabella, daTesto, dataIso, controlla, attivitaDa, zonaDa, pulisci };
})();
if (typeof module !== "undefined") module.exports = ELENCHI;
