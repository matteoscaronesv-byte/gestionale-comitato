/*! ver-app:202612291800 */
/* Comunicazioni ufficiali del Direttivo: lettera in PDF e in Word sul modello del Comitato, messaggio .eml per la PEC,
   lettura delle ricevute PEC (daticert.xml). Usa pdf-lib (PDFLib) e lo zip di XLSX. */
"use strict";
const LETTERA = (function () {
  const NOME_ = () => MARCHIO.nomeEsteso || MARCHIO.nome || "Comitato";
  const SEDE_ = () => (MARCHIO.sede || []).concat(MARCHIO.email ? ["Email: " + MARCHIO.email] : []);
  const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  const dataLunga = (iso) => { const m = String(iso || "").match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? `${+m[3]} ${MESI[+m[2] - 1]} ${m[1]}` : String(iso || ""); };
  const b64ToBytes = (b64) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const duBytes = (du) => b64ToBytes(String(du).split(",")[1]);
  const righe = (s) => String(s || "").replace(/\r/g, "").split("\n").map(x => x.trim()).filter(Boolean);
  const MAIL = /[^\s<>"',;:()]+@[^\s<>"',;:()]+\.[A-Za-z]{2,}/;

  /* righe della tabella riassuntiva della pratica inoltrata */
  function tabella(it, values, inoltro) {
    if (!it) return null;
    const v = values || {}, G = UI.GEO, pp = (v.posizione && G.punti(v.posizione).length) ? G.punti(v.posizione) : (Array.isArray(it.punti) && it.punti.length ? it.punti : (it.pos && isFinite(it.pos.lat) ? [it.pos] : [])), p = pp[0];
    const posTxt = pp.length > 1 ? pp.map((q, i) => `${i + 1}) ${(+q.lat).toFixed(6)}, ${(+q.lng).toFixed(6)}`).join(" · ") : p ? `${(+p.lat).toFixed(6)}, ${(+p.lng).toFixed(6)} – openstreetmap.org/?mlat=${(+p.lat).toFixed(6)}&mlon=${(+p.lng).toFixed(6)}` : "non indicata";
    return [["Numero della segnalazione", it.id], ["Tipo", it.tipo || ""], ["Ricevuta dal Comitato il", String(it.ricevuto || "").slice(0, 10)], ["Inoltrata il", inoltro || ""],
      ["Zona", it.zona || ""], ...(v.luogo ? [["Luogo", String(v.luogo).replace(/\s+/g, " ")]] : []),
      [pp.length > 1 ? "Posizioni (" + pp.length + " punti)" : "Posizione", posTxt],
      ["Oggetto", String(it.oggetto || "").slice(0, 400)]];
  }

  /* righe dei destinatari: le righe vuote restano (separano un destinatario dall'altro) */
  const blocco = (s) => { const r = String(s || "").replace(/\r/g, "").split("\n").map(x => x.trim()); while (r.length && !r[0]) r.shift(); while (r.length && !r[r.length - 1]) r.pop(); return r; };
  const soloMail = (l) => MAIL.test(l) && l.replace(MAIL, "").replace(/[<>()\s]/g, "") === "";
  const CHIUSURA = "In attesa di un cortese riscontro, si porgono distinti saluti.";
  /* separa dal testo la formula di chiusura (il modello la mette in un paragrafo a sé, sopra la data) */
  function corpo(testo) {
    const par = String(testo || "").replace(/\r/g, "").split("\n").map(x => x.trim()).filter(Boolean);
    let ch = CHIUSURA;
    if (par.length && /^(in attesa|restando in attesa|si porgono|distinti saluti|cordiali saluti|con osservanza)/i.test(par[par.length - 1])) ch = par.pop();
    return { par, chiusura: ch };
  }

  /* ------------------------------------------------------------ caratteri del modello Word nel PDF
     Il modello è salvato con «Incorpora i caratteri nel file» (Amasis MT Pro, Bell MT): Word li conserva offuscati in
     word/fonts/*.odttf. Qui si tolgono dall'offuscamento (chiave GUID di fontTable.xml, come fa Word) e si incorporano
     nel PDF come TrueType con codifica WinAnsi. Il permesso di incorporazione dei caratteri (fsType) lo consente. */
  const WIN = (() => { const m = new Map(); for (let c = 32; c < 127; c++) m.set(c, c); for (let c = 160; c < 256; c++) m.set(c, c);
    [0x20AC, 0, 0x201A, 0x192, 0x201E, 0x2026, 0x2020, 0x2021, 0x2C6, 0x2030, 0x160, 0x2039, 0x152, 0, 0x17D, 0, 0, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014, 0x2DC, 0x2122, 0x161, 0x203A, 0x153, 0, 0x17E, 0x178]
      .forEach((u, i) => { if (u) m.set(u, 128 + i); }); return m; })();
  function ttf(b) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), n = dv.getUint16(4), T = {};
    for (let i = 0; i < n; i++) { const o = 12 + i * 16; T[String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3])] = dv.getUint32(o + 8); }
    const upm = dv.getUint16(T.head + 18), s16 = (o) => dv.getInt16(o), u16 = (o) => dv.getUint16(o);
    const bbox = [s16(T.head + 36), s16(T.head + 38), s16(T.head + 40), s16(T.head + 42)];
    const nhm = u16(T.hhea + 34), asc = s16(T.hhea + 4), desc = s16(T.hhea + 6);
    const adv = (g) => u16(T.hmtx + 4 * Math.min(g, nhm - 1));
    let cap = asc * 0.7; try { if (u16(T["OS/2"]) >= 2) cap = s16(T["OS/2"] + 88); } catch (e) { }
    let ital = 0; try { ital = dv.getInt32(T.post + 4) / 65536; } catch (e) { }
    // cmap: tabella Windows Unicode (3,1) in formato 4
    let sub = -1; const nt = u16(T.cmap + 2);
    for (let i = 0; i < nt; i++) { const pl = u16(T.cmap + 4 + i * 8), en = u16(T.cmap + 6 + i * 8), off = dv.getUint32(T.cmap + 8 + i * 8); if (pl === 3 && (en === 1 || en === 0) && u16(T.cmap + off) === 4) { sub = T.cmap + off; if (en === 1) break; } }
    const glyph = (u) => { if (sub < 0) return 0; const sc = u16(sub + 6) / 2, ends = sub + 14, starts = ends + sc * 2 + 2, deltas = starts + sc * 2, ros = deltas + sc * 2;
      for (let i = 0; i < sc; i++) { const e = u16(ends + i * 2); if (u > e) continue; const st = u16(starts + i * 2); if (u < st) return 0;
        const ro = u16(ros + i * 2), d = s16(deltas + i * 2); if (!ro) return (u + d) & 0xffff; const g = u16(ros + i * 2 + ro + (u - st) * 2); return g ? (g + d) & 0xffff : 0; } return 0; };
    return { upm, bbox, asc, desc, cap, ital, adv, glyph };
  }
  function fontiModello(D) {
    const LETTERA_DOCX = D; if (!LETTERA_DOCX || !LETTERA_DOCX["word/fontTable.xml"]) return {};
    const dec = new TextDecoder(), ft = dec.decode(b64ToBytes(LETTERA_DOCX["word/fontTable.xml"])), rels = dec.decode(b64ToBytes(LETTERA_DOCX["word/_rels/fontTable.xml.rels"] || ""));
    const out = {};
    for (const m of ft.matchAll(/<w:font w:name="([^"]+)"[^>]*>([\s\S]*?)<\/w:font>/g)) {
      for (const e of m[2].matchAll(/<w:embed(\w+) r:id="(\w+)" w:fontKey="\{([0-9A-Fa-f-]+)\}"/g)) {
        const t = (rels.match(new RegExp('Id="' + e[2] + '"[^>]*Target="([^"]+)"')) || [])[1]; if (!t || !LETTERA_DOCX["word/" + t]) continue;
        const b = b64ToBytes(LETTERA_DOCX["word/" + t]), hex = e[3].replace(/-/g, ""), key = [];
        for (let i = 15; i >= 0; i--) key.push(parseInt(hex.substr(i * 2, 2), 16));
        for (let i = 0; i < 32; i++) b[i] ^= key[i % 16];
        (out[m[1]] = out[m[1]] || {})[e[1].toLowerCase()] = b;
      }
    }
    return out;
  }
  /* carattere con la stessa interfaccia di pdf-lib (widthOfTextAtSize) più draw(); grassetto simulato come fa Word */
  function caratteri(doc, bytes, nome, opz = {}) {
    const { PDFHexString, pushGraphicsState, popGraphicsState, beginText, endText, setFontAndSize, setTextMatrix, showText, setFillingRgbColor, setStrokingRgbColor, setTextRenderingMode, setLineWidth, TextRenderingMode } = PDFLib;
    const t = ttf(bytes), k = 1000 / t.upm, ctx = doc.context, ps = nome.replace(/[^A-Za-z0-9-]/g, "");
    const widths = [], ok = new Set();
    for (let c = 32; c <= 255; c++) { let u = null; for (const [uu, cc] of WIN) if (cc === c) { u = uu; break; }
      const g = u == null ? 0 : t.glyph(u); widths.push(Math.round(t.adv(g) * k)); if (g || c === 32) ok.add(c); }
    const fc = doc.__ttf || (doc.__ttf = new Map());                    // lo stesso file di carattere si incorpora una sola volta
    let file = fc.get(bytes); if (!file) { file = ctx.register(ctx.flateStream(bytes, { Length1: bytes.length })); fc.set(bytes, file); }
    const desc = ctx.register(ctx.obj({ Type: "FontDescriptor", FontName: ps, Flags: 34 + (t.ital ? 64 : 0), FontBBox: t.bbox.map(v => Math.round(v * k)), ItalicAngle: t.ital,
      Ascent: Math.round(t.asc * k), Descent: Math.round(t.desc * k), CapHeight: Math.round(t.cap * k), StemV: opz.bold ? 120 : 80, FontFile2: file }));
    const ref = ctx.register(ctx.obj({ Type: "Font", Subtype: "TrueType", BaseFont: ps, FirstChar: 32, LastChar: 255, Widths: widths, Encoding: "WinAnsiEncoding", FontDescriptor: desc }));
    const code = (ch) => { const c = WIN.get(ch.codePointAt(0)); if (c == null || !ok.has(c)) throw new Error("carattere non disponibile"); return c; };
    const chiavi = new WeakMap();
    return { name: ps + (opz.bold ? "-Bold" : ""),
      widthOfTextAtSize(s, sz) { let w = 0; for (const ch of String(s)) w += widths[code(ch) - 32]; return w * sz / 1000 * (opz.bold ? 1.02 : 1); },
      heightAtSize(sz) { return (t.asc - t.desc) * sz / t.upm; },
      draw(page, s, x, y, sz, col) {
        let key = chiavi.get(page.node); if (!key) { key = page.node.newFontDictionary(ps, ref); chiavi.set(page.node, key); }
        let hex = ""; for (const ch of String(s)) hex += code(ch).toString(16).padStart(2, "0");
        const c = col || { red: 0, green: 0, blue: 0 };
        const ops = [pushGraphicsState(), beginText(), setFontAndSize(key, sz), setFillingRgbColor(c.red, c.green, c.blue)];
        if (opz.bold) ops.push(setStrokingRgbColor(c.red, c.green, c.blue), setLineWidth(sz * 0.032), setTextRenderingMode(TextRenderingMode.FillAndOutline));
        ops.push(setTextMatrix(1, 0, 0, 1, x, y), showText(PDFHexString.of(hex)), endText(), popGraphicsState());
        page.pushOperators(...ops);
      } };
  }
  /* caratteri standard di pdf-lib con la stessa interfaccia (se il modello non ha caratteri incorporati) */
  const std = (f) => ({ name: f.name, widthOfTextAtSize: (s, sz) => f.widthOfTextAtSize(s, sz), heightAtSize: (sz) => f.heightAtSize(sz),
    draw: (page, s, x, y, sz, col) => page.drawText(s, { x, y, font: f, size: sz, color: col || PDFLib.rgb(0, 0, 0) }) });

  /* ------------------------------------------------------------ PDF della lettera
     Riproduce il modello Word «Modello_lettera_Comitato_Territoriale»: stesse immagini, margini, posizioni e spaziature
     (misurate sul modello). I caratteri del modello (Amasis MT Pro, Bell MT) non si possono incorporare nel browser:
     si usa il Times, che ha lo stesso aspetto «con grazie». */
  async function pdf(d) {
    const { PDFDocument, StandardFonts, rgb } = PDFLib;
    const doc = await PDFDocument.create();
    doc.setTitle(`Comunicazione ${d.numero || ""} – ${NOME_()}`); doc.setAuthor(NOME_()); doc.setCreator("Gestionale del Comitato"); doc.setLanguage("it-IT");
    // caratteri: quelli incorporati nel modello Word (Amasis MT Pro Light per il testo, Bell MT per intestazione e oggetto);
    // se mancano, Times
    const TR = std(await doc.embedFont(StandardFonts.TimesRoman)), TB = std(await doc.embedFont(StandardFonts.TimesRomanBold)), TI = std(await doc.embedFont(StandardFonts.TimesRomanItalic));
    const FM = fontiModello(typeof LETTERA_DOCX !== "undefined" ? LETTERA_DOCX : null), am = FM["Amasis MT Pro Light"] || {}, bell = FM["Bell MT"] || {};
    const prova = (fn) => { try { return fn(); } catch (e) { console.warn("Carattere del modello non utilizzabile:", e); return null; } };
    const R = (am.regular && prova(() => caratteri(doc, am.regular, "AmasisMTPro-Light"))) || TR;
    const ugualeB = am.bold && am.regular && am.bold.length === am.regular.length && am.bold.every((v, i) => v === am.regular[i]);
    const B = (am.regular && prova(() => caratteri(doc, ugualeB || !am.bold ? am.regular : am.bold, "AmasisMTPro-Light", { bold: ugualeB || !am.bold }))) || TB;
    const I = (am.italic && prova(() => caratteri(doc, am.italic, "AmasisMTPro-LightItalic"))) || TI;
    const H = (bell.regular && prova(() => caratteri(doc, bell.regular, "BellMT"))) || TR;
    const HB = (bell.bold && prova(() => caratteri(doc, bell.bold, "BellMT-Bold"))) || TB;
    const IMG = (typeof LETTERA_IMG !== "undefined" && LETTERA_IMG) || {};
    const png = async (du) => du ? await doc.embedPng(duBytes(du)) : null;
    const logo = await png(IMG.logo), piede1 = await png(IMG.piede1), piede2 = await png(IMG.piede2);
    const PW = 595.28, PH = 841.89, ML = 56.7, MR = 56.7, W = PW - ML - MR;
    const NERO = rgb(0, 0, 0), BLU = rgb(0.02, 0.39, 0.76), GRIGIO = rgb(0.3, 0.3, 0.3), LINEA = rgb(0.45, 0.45, 0.45), OMBRA = rgb(0.95, 0.95, 0.95);
    const cache = new Map();
    const safe = (s, f) => { s = String(s ?? "").replace(/\t/g, " ").replace(/\r/g, "").replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/ /g, " "); let o = "";
      for (const ch of s) { const k = f.name + ch; if (!cache.has(k)) { try { f.widthOfTextAtSize(ch, 10); cache.set(k, ch); } catch (e) { cache.set(k, ch === "\n" ? "\n" : "?"); } } o += cache.get(k); } return o; };
    const wrap = (t, f, sz, w, w1) => { const out = []; let line = "", lim = w1 || w;
      for (let wd of safe(t, f).split(/ +/)) { while (f.widthOfTextAtSize(wd, sz) > lim) { let c = wd.length; while (c > 1 && f.widthOfTextAtSize(wd.slice(0, c), sz) > lim) c--; if (line) { out.push(line); line = ""; lim = w; } out.push(wd.slice(0, c)); wd = wd.slice(c); lim = w; }
        const tt = line ? line + " " + wd : wd; if (f.widthOfTextAtSize(tt, sz) <= lim) line = tt; else { out.push(line); line = wd; lim = w; } }
      out.push(line); return out; };
    // posizioni dall'alto della pagina (t) come nel modello Word
    let page, t; const pages = [];
    const LIM = () => pages.length === 1 ? 752 : 756;                 // sopra la linea del piè di pagina
    const nuova = () => { page = doc.addPage([PW, PH]); pages.push(page); t = pages.length === 1 ? 0 : 87; };
    const serve = (h) => { if (t + h > LIM()) nuova(); };
    const txt = (s, x, tt, f, sz, c) => f.draw(page, s, x, PH - tt, sz, c || NERO);
    const spaziato = (s, cx, tt, f, sz, sp) => { const w = [...s].reduce((a, ch) => a + f.widthOfTextAtSize(ch, sz) + sp, -sp); let x = cx - w / 2; for (const ch of s) { txt(ch, x, tt, f, sz); x += f.widthOfTextAtSize(ch, sz) + sp; } };
    const centro = (s, cx, tt, f, sz, c) => { s = safe(s, f); txt(s, cx - f.widthOfTextAtSize(s, sz) / 2, tt, f, sz, c); };
    const giust = (s, x, tt, f, sz, w) => { const p = s.split(" "); if (p.length < 2) return txt(s, x, tt, f, sz);
      const lw = p.reduce((a, b) => a + f.widthOfTextAtSize(b, sz), 0), gap = (w - lw) / (p.length - 1);
      if (gap > sz * 1.4) return txt(s, x, tt, f, sz);
      let xx = x; for (const wd of p) { txt(wd, xx, tt, f, sz); xx += f.widthOfTextAtSize(wd, sz) + gap; } };
    const linea = (x0, x1, tt, sp) => page.drawLine({ start: { x: x0, y: PH - tt }, end: { x: x1, y: PH - tt }, thickness: sp || 0.6, color: LINEA });

    // ---- prima pagina: intestazione del modello (logo a sinistra, titolo centrato accanto, filetto, Consiglio Direttivo)
    nuova();
    if (logo) page.drawImage(logo, { x: 56.4, y: PH - 41.6 - 90.35, width: 114.25, height: 90.35 });
    const CX = 359.2;
    // posizioni misurate sul modello Word (con i suoi caratteri); titolo, località e «Consiglio Direttivo» centrati sullo stesso asse
    spaziato(String(MARCHIO.etichetta || "Comitato").toUpperCase(), CX, 69.9, H, 18, 1.5);
    (MARCHIO.intestazione || [MARCHIO.territorio || ""]).slice(0, 2).forEach((r, i) => centro(safe(r, H), CX, 94.6 + i * 13.4, H, 12));
    linea(227.5, 497, 114.25, 0.75);
    centro("CONSIGLIO DIRETTIVO", CX, 134.7, HB, 12);
    // ---- numero e data
    const SZ = R === TR ? 11 : 10.5, LH = 14.2, DOPO = 8, DL = 14.4, SZD = 11;
    t = 184.6;
    if (d.numero) { txt(safe("Comunicazione n. " + d.numero, B), ML, t, B, SZ); t += DL; }
    txt(safe(`${d.luogo || MARCHIO.citta || ""}, lì ${dataLunga(d.data)}`, R), ML, t, R, SZ);
    // ---- destinatari (colonna a destra, rientro del modello) ed «e p.c.»
    const DX = ML + 297.7, DW = PW - MR - DX;
    t += 36.4;
    const riga = (l) => { if (!l) { t += DL; return; } const m = soloMail(l);
      for (const s of wrap(l, R, SZD, DW)) { serve(DL); txt(s, DX, t, R, SZD, m ? BLU : NERO);
        if (m) page.drawLine({ start: { x: DX, y: PH - t - 1.4 }, end: { x: DX + R.widthOfTextAtSize(s, SZD), y: PH - t - 1.4 }, thickness: 0.5, color: BLU }); t += DL; } };
    blocco(d.dest).forEach(riga);
    const epc = blocco(d.epc);
    if (epc.length) { t += DL; riga("e p.c."); epc.forEach(riga); }
    // ---- oggetto (etichetta 15 pt, testo 12 pt in grassetto, rientro sporgente come nel modello)
    t += 86 - DL;
    const OX = ML - 14.2, lab = "Oggetto: ", lw = HB.widthOfTextAtSize(lab, 15), TX = ML + 49.65;
    const ogg = wrap(d.oggetto || "", HB, 12, PW - MR - TX, PW - MR - OX - lw);
    serve(ogg.length * 14.5 + 6);
    txt("Oggetto:", OX, t, HB, 15);
    ogg.forEach((l, i) => txt(l, i ? TX : OX + lw, t + i * 14.5, HB, 12)); t += (ogg.length - 1) * 14.5 + 48.8;
    // ---- testo: paragrafi giustificati; le righe che iniziano con «-» come elenco
    const { par, chiusura } = corpo(d.testo);
    for (const p0 of par) {
      const el = /^[-•–]\s+/.test(p0), s = p0.replace(/^[-•–]\s+/, ""), x0 = el ? ML + 21 : ML, w0 = el ? W - 21 : W, ls = wrap(s, R, SZ, w0);
      const ci = Math.floor((LIM() - t) / LH) + 1;                       // righe che stanno ancora nella pagina
      if (ls.length > ci && (ci < 2 || ls.length - ci < 2) && ls.length <= 8) nuova();   // niente righe isolate a fine o inizio pagina
      ls.forEach((l, i) => { if (t > LIM() || (i === ls.length - 2 && t + LH > LIM() && i > 0)) nuova(); if (el && i === 0) txt("–", ML + 6, t, R, SZ);
        if (i < ls.length - 1) giust(l, x0, t, R, SZ, w0); else txt(l, x0, t, R, SZ); t += LH; });
      t += DOPO;
    }
    // ---- tabella riassuntiva della pratica
    if (d.tabella && d.tabella.length) {
      t += 4; serve(40); txt("Riepilogo della segnalazione", ML, t, B, SZ); t += 6;
      const KW = 150, P = 4, s2 = 10, lh2 = 12.2;
      for (const [k, v] of d.tabella) {
        const kl = wrap(k, B, s2, KW - 2 * P), vl = wrap(v || "", R, s2, W - KW - 2 * P), h = Math.max(kl.length, vl.length) * lh2 + 2 * P;
        serve(h);
        page.drawRectangle({ x: ML, y: PH - t - h, width: KW, height: h, color: OMBRA, borderColor: LINEA, borderWidth: 0.5 });
        page.drawRectangle({ x: ML + KW, y: PH - t - h, width: W - KW, height: h, borderColor: LINEA, borderWidth: 0.5 });
        kl.forEach((l, i) => txt(l, ML + P, t + P + 8.5 + i * lh2, B, s2)); vl.forEach((l, i) => txt(l, ML + KW + P, t + P + 8.5 + i * lh2, R, s2));
        t += h;
      }
      t += 14;
    }
    // ---- chiusura, data e firme: restano insieme sulla stessa pagina
    const fir = (d.firme || []).slice(0, 4), chl = wrap(chiusura, R, SZ, W);
    t += 2 * (LH + DOPO) - LH;
    // firme: nome e ruolo come nel modello, la firma grafica sotto il nominativo (spazio FH riservato anche se manca, per firmare a mano)
    const FH = 42, FG = 6;
    serve(chl.length * LH + 55 + 62 + 30 + FH + FG);
    chl.forEach(l => { txt(l, ML, t, R, SZ); t += LH; }); t += 47.2 - LH;
    txt(safe(`${d.luogo || MARCHIO.citta || ""}, lì ${dataLunga(d.data)}`, R), ML, t, R, SZ);
    const nb = t + 61.7, rb = nb + 21.7, cw = fir.length > 2 ? W / fir.length : 221.1;
    for (const [i, f] of fir.entries()) {
      const cx = ML + cw * i + cw / 2;
      centro(f.nome, cx, nb, B, SZ); centro(f.ruolo || "Coordinatore", cx, rb, I, SZ);
      if (f.img) { try { const im = await doc.embedPng(duBytes(f.img)); let h = FH, w = im.width * h / im.height; if (w > cw - 20) { w = cw - 20; h = w * im.height / im.width; }
        page.drawImage(im, { x: cx - w / 2, y: PH - (rb + FG + h), width: w, height: h }); } catch (e) { } }
      else if (d.bozza) centro("(firma in attesa)", cx, rb + FG + FH / 2 + 3, I, 8, rgb(0.6, 0.6, 0.6));
    }
    t = rb + FG + FH + LH + DOPO;
    // ---- allegati
    const all = String(d.allegati || "").split("\n").map(x => x.trim()).filter(Boolean);
    if (all.length) { t += 6; serve(LH * 2); txt("Allegati:", ML, t, B, SZ); t += LH;
      all.forEach((a, i) => wrap(`${i + 1}. ${a}`, R, SZ, W - 14).forEach((l, k) => { serve(LH); txt(l, ML + (k ? 14 : 0), t, R, SZ); t += LH; })); }
    if (d.bozza) { const s = "BOZZA – non ancora firmata da tutti i Coordinatori"; pages.forEach(p => B.draw(p, s, PW / 2 - B.widthOfTextAtSize(s, 8.5) / 2, PH - 22, 8.5, rgb(0.75, 0.1, 0.1))); }
    // ---- documenti uniti in coda (scheda della pratica, foto, PDF)
    const nLett = pages.length;
    for (const a of d.unisci || []) {
      if (a.img) { try { let im; try { im = await doc.embedJpg(a.img); } catch (e) { im = await doc.embedPng(a.img); }
        nuova(); const cap = wrap(a.titolo + (a.desc ? " – " + a.desc : ""), I, 10, W), maxH = LIM() - t - 20 - cap.length * 12, k = Math.min(W / im.width, maxH / im.height);
        page.drawImage(im, { x: ML + (W - im.width * k) / 2, y: PH - t - im.height * k, width: im.width * k, height: im.height * k }); t += im.height * k + 14;
        cap.forEach(l => { txt(l, ML, t, I, 10, GRIGIO); t += 12; }); } catch (e) { } continue; }
      try { const src = await PDFDocument.load(a.bytes, { ignoreEncryption: true }); const cp = await doc.copyPages(src, src.getPageIndices());
        cp.forEach((p, i) => { doc.addPage(p); const { height } = p.getSize(); const lab = safe(`Comunicazione ${d.numero || ""} – ${a.titolo} (pag. ${i + 1}/${cp.length})`, I);
          p.drawRectangle({ x: 14, y: height - 19, width: I.widthOfTextAtSize(lab, 7.5) + 12, height: 13, color: rgb(1, 1, 1), opacity: 0.88 }); I.draw(p, lab, 20, height - 15, 7.5, GRIGIO); });
      } catch (e) { }
    }
    // ---- intestazione delle pagine successive e piè di pagina, come nel modello
    pages.forEach((p, i) => {
      page = p;
      if (i === 0) {
        linea(25.25, 558.75, 761.5, 0.6);
        if (piede1) p.drawImage(piede1, { x: 32.02, y: PH - 777.65 - 36.8, width: 66.55, height: 36.8 });
        SEDE_().forEach((s, k) => txt(safe(s, H), 113.5, 787.6 + k * 10.2, H, 8));
      } else {
        let hs = safe(NOME_(), H), sz = 10; while (H.widthOfTextAtSize(hs, sz) > 500 && sz > 8) sz -= 0.25;
        centro(hs, PW / 2, 50, H, sz); linea(31.6, 565.1, 55.7, 0.6);
        linea(28.75, 562.5, 765.5, 0.6);
        if (piede2) p.drawImage(piede2, { x: 34.85, y: PH - 782.03 - 36.8, width: 66.55, height: 36.8 });
        const n = String(i + 1); txt(n, 538.6 - H.widthOfTextAtSize(n, 10), 809, H, 10);
      }
    });
    return await doc.save();
  }

  /* ------------------------------------------------------------ lettera in Word dal modello del Comitato (.dotx) */
  const xesc = (s) => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const paraRe = (tok) => new RegExp("<w:p\\b(?:(?!<w:p\\b)[\\s\\S])*?\\{\\{" + tok + "\\}\\}[\\s\\S]*?<\\/w:p>");
  const proto = (x, tok) => (x.match(paraRe(tok)) || [""])[0];
  const fill = (pr, tok, val) => pr.replace("{{" + tok + "}}", xesc(val));
  const conRientro = (pr) => pr.replace(/<w:ind\b[^>]*\/>/, "").replace(/<w:pPr>/, '<w:pPr><w:ind w:left="425" w:hanging="283"/>');
  function docx(d) {
    if (typeof LETTERA_DOCX === "undefined" || !LETTERA_DOCX) throw new Error("Modello Word non disponibile: va importato il marchio del Comitato.");
    const dec = new TextDecoder(), parts = {};
    for (const [k, v] of Object.entries(LETTERA_DOCX)) parts[k] = b64ToBytes(v);
    let x = dec.decode(parts["word/document.xml"]);
    const P = {}; ["NUM", "DATA", "DEST", "DMAIL", "DVUOTA", "EPC_H", "EPC", "EMAIL_EPC", "EVUOTA", "OGG", "BODY", "TAB", "CHIUSURA", "DATA2", "ALL_H", "ALL"].forEach(k => P[k] = proto(x, k));
    const sost = (k, xml) => { x = x.replace(P[k], () => xml); };
    const data = `${d.luogo || MARCHIO.citta || ""}, lì ${dataLunga(d.data)}`;
    sost("NUM", d.numero ? fill(P.NUM, "NUM", "Comunicazione n. " + d.numero) : "");
    sost("DATA", fill(P.DATA, "DATA", data));
    const righe2 = (lines, pt, pm, pv, tt, tm) => lines.map(l => !l ? pv.replace(/<w:r\b[\s\S]*?<\/w:r>/g, "") : soloMail(l) ? fill(pm, tm, l) : fill(pt, tt, l)).join("");
    sost("DEST", righe2(blocco(d.dest), P.DEST, P.DMAIL, P.DVUOTA, "DEST", "DMAIL")); sost("DMAIL", "");
    const epc = blocco(d.epc);
    sost("DVUOTA", epc.length ? P.DVUOTA.replace(/<w:r\b[\s\S]*?<\/w:r>/g, "") : "");
    sost("EPC_H", epc.length ? fill(P.EPC_H, "EPC_H", "e p.c.") : "");
    sost("EPC", righe2(epc, P.EPC, P.EMAIL_EPC, P.EVUOTA, "EPC", "EMAIL_EPC")); sost("EMAIL_EPC", ""); sost("EVUOTA", "");
    sost("OGG", fill(P.OGG, "OGG", String(d.oggetto || "").replace(/\s+/g, " ").trim()));
    const { par, chiusura } = corpo(d.testo);
    sost("BODY", par.map(s => /^[-•–]\s+/.test(s) ? conRientro(fill(P.BODY, "BODY", "–  " + s.replace(/^[-•–]\s+/, ""))) : fill(P.BODY, "BODY", s)).join(""));
    if (d.tabella && d.tabella.length) {
      const b = '<w:top w:val="single" w:sz="4" w:color="808080"/><w:left w:val="single" w:sz="4" w:color="808080"/><w:bottom w:val="single" w:sz="4" w:color="808080"/><w:right w:val="single" w:sz="4" w:color="808080"/><w:insideH w:val="single" w:sz="4" w:color="808080"/><w:insideV w:val="single" w:sz="4" w:color="808080"/>';
      const f = '<w:rFonts w:ascii="Amasis MT Pro Light" w:hAnsi="Amasis MT Pro Light" w:cs="Amasis MT Pro Light"/>';
      const cell = (tt, w, bold, sh) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${sh ? '<w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/>' : ""}</w:tcPr><w:p><w:pPr><w:spacing w:before="20" w:after="20" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:rPr>${f}${bold ? "<w:b/>" : ""}<w:sz w:val="19"/></w:rPr><w:t xml:space="preserve">${xesc(tt)}</w:t></w:r></w:p></w:tc>`;
      sost("TAB", `<w:p><w:pPr><w:keepNext/><w:spacing w:before="120" w:after="60"/></w:pPr><w:r><w:rPr>${f}<w:b/><w:sz w:val="21"/></w:rPr><w:t>Riepilogo della segnalazione</w:t></w:r></w:p><w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblBorders>${b}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="2835"/><w:gridCol w:w="6803"/></w:tblGrid>` +
        d.tabella.map(([k, v]) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(k, 2835, true, true)}${cell(v, 6803, false, false)}</w:tr>`).join("") + "</w:tbl>");
    } else sost("TAB", "");
    sost("CHIUSURA", fill(P.CHIUSURA, "CHIUSURA", chiusura));
    sost("DATA2", fill(P.DATA2, "DATA2", data));
    // firme grafiche dei Coordinatori che hanno firmato nel Gestionale: immagine sopra il nome, nello spazio previsto dal modello
    const f = d.firme || [];
    let rels = dec.decode(parts["word/_rels/document.xml.rels"]);
    [["F1", "R1", f[0]], ["F2", "R2", f[1]]].forEach(([k, kr, fi], i) => {
      const pf = proto(x, k); if (!pf) return;
      x = x.replace(pf, () => fill(pf, k, fi ? fi.nome : ""));
      const pr = proto(x, kr); if (!pr) return;
      let out = pr;
      if (fi && fi.img) {
        const b = duBytes(fi.img), dv = new DataView(b.buffer, b.byteOffset), w = dv.getUint32(16), h = dv.getUint32(20);
        let cy = 40 * 12700, cx = Math.round(cy * w / h); if (cx > 170 * 12700) { cx = 170 * 12700; cy = Math.round(cx * h / w); }
        const nome = `media/firma_${i + 1}.png`, rid = `rIdFirma${i + 1}`;
        parts["word/" + nome] = b;
        rels = rels.replace("</Relationships>", `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${nome}"/></Relationships>`);
        const img = `<w:p><w:pPr><w:spacing w:before="120" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${9100 + i}" name="Firma ${xesc(fi.nome)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${9100 + i}" name="firma_${i + 1}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
        out = pr + img;
      }
      x = x.replace(pr, () => out);
    });
    parts["word/_rels/document.xml.rels"] = new TextEncoder().encode(rels);
    x = x.replace("{{R1}}", xesc(f[0] ? f[0].ruolo || "Coordinatore" : "")).replace("{{R2}}", xesc(f[1] ? f[1].ruolo || "Coordinatore" : ""));
    const all = String(d.allegati || "").split("\n").map(s => s.trim()).filter(Boolean);
    sost("ALL_H", all.length ? fill(P.ALL_H, "ALL_H", "Allegati:") : "");
    sost("ALL", all.map((a, i) => fill(P.ALL, "ALL", `${i + 1}. ${a}`)).join(""));
    parts["word/document.xml"] = new TextEncoder().encode(x);
    return XLSX.zip(Object.keys(parts).sort((a, b) => (a === "[Content_Types].xml" ? -1 : b === "[Content_Types].xml" ? 1 : 0)).map(k => ({ name: k, data: parts[k] })));
  }

  /* ------------------------------------------------------------ messaggio .eml da aprire nel programma della PEC */
  const b64u = (s) => { const b = new TextEncoder().encode(s); let o = ""; for (let i = 0; i < b.length; i += 0x8000) o += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(o); };
  const b64b = (u8) => { let o = ""; for (let i = 0; i < u8.length; i += 0x8000) o += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(o); };
  const enc = (s) => /^[\x20-\x7e]*$/.test(s) ? s : "=?UTF-8?B?" + b64u(s) + "?=";
  const indir = (o) => o.nome ? `"${enc(o.nome.replace(/"/g, "'"))}" <${o.email}>` : o.email;
  const lines76 = (s) => s.replace(/.{1,76}/g, "$&\r\n");
  function eml(m) {
    const bd = "=_CT_" + Math.random().toString(36).slice(2), ba = "=_CTa_" + Math.random().toString(36).slice(2);
    const h = [`From: ${indir(m.from)}`, `To: ${m.to.map(indir).join(",\r\n ")}`, ...(m.cc && m.cc.length ? [`Cc: ${m.cc.map(indir).join(",\r\n ")}`] : []),
      `Subject: ${enc(m.subject)}`, `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`, "MIME-Version: 1.0", "X-Unsent: 1", "X-Mailer: Gestionale del Comitato",
      `Content-Type: multipart/mixed; boundary="${bd}"`, "", "Messaggio in formato MIME.", ""];
    const out = [h.join("\r\n"), `--${bd}`, `Content-Type: multipart/alternative; boundary="${ba}"`, "", `--${ba}`, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", lines76(b64u(m.text || "")),
      `--${ba}`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", lines76(b64u(m.html || "")), `--${ba}--`, ""];
    for (const a of m.attachments || []) out.push(`--${bd}`, `Content-Type: ${a.mime || "application/octet-stream"}; name="${enc(a.name)}"`, "Content-Transfer-Encoding: base64",
      `Content-Disposition: attachment; filename="${enc(a.name)}"`, "", lines76(b64b(a.bytes)));
    out.push(`--${bd}--`, "");
    return new TextEncoder().encode(out.join("\r\n"));
  }

  /* ------------------------------------------------------------ ricevute PEC: legge il daticert.xml (anche dentro il file .eml) */
  const latin = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return s; };
  const utf8 = (bin) => { try { return new TextDecoder("utf-8").decode(Uint8Array.from(bin, c => c.charCodeAt(0) & 255)); } catch (e) { return bin; } };
  const qp = (s) => s.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
  function daticertDa(bin) {
    if (/^\s*<\?xml|^\s*<postacert/.test(bin)) return utf8(bin);
    const re = /(?:^|\n)Content-Type:[^\n]*(?:\n[ \t][^\n]*)*(?:\n[^\n]+)*?(?:name|filename)="?daticert\.xml"?[^\n]*(?:\n[^\r\n][^\n]*)*\r?\n\r?\n/gi;
    let m;
    while ((m = re.exec(bin))) {
      const head = m[0], start = m.index + m[0].length, end = bin.indexOf("\n--", start), body = bin.slice(start, end < 0 ? undefined : end);
      const te = (head.match(/Content-Transfer-Encoding:\s*([\w-]+)/i) || [])[1] || "";
      let x = /base64/i.test(te) ? (() => { try { return atob(body.replace(/\s+/g, "")); } catch (e) { return ""; } })() : /quoted/i.test(te) ? qp(body) : body;
      x = utf8(x); if (/<postacert/.test(x)) return x;
    }
    return null;
  }
  function pec(u8) {
    const bin = latin(u8), xml = daticertDa(bin); if (!xml) return null;
    let d; try { d = new DOMParser().parseFromString(xml.slice(xml.indexOf("<")), "application/xml"); } catch (e) { return null; }
    const pc = d.querySelector("postacert"); if (!pc) return null;
    const t = (sel) => (d.querySelector(sel)?.textContent || "").trim();
    return { tipo: pc.getAttribute("tipo") || "", errore: pc.getAttribute("errore") || "", mittente: t("intestazione > mittente"),
      destinatari: [...d.querySelectorAll("intestazione > destinatari")].map(x => x.textContent.trim()), oggetto: t("intestazione > oggetto"),
      gestore: t("dati > gestore-emittente"), data: t("dati > data > giorno"), ora: t("dati > data > ora"), identificativo: t("dati > identificativo"),
      msgid: t("dati > msgid"), consegna: t("dati > consegna"), erroreEsteso: t("dati > errore-esteso") };
  }
  return { fonti: fontiModello, caratteri, std, pdf, docx, eml, pec, tabella, dataLunga, corpo };
})();

/* Patto di collaborazione: proposta in Word sul modello del patto inviato al Comune (modello nel marchio del Comitato).
   Il modello (PATTO_DOCX, da tools/prep_patto.py) ha un paragrafo-prototipo per ogni voce: qui si ripete per ogni riga. */
"use strict";
const PATTO = (function () {
  const b64ToBytes = (b64) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const xesc = (s) => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const paraRe = (tok) => new RegExp("<w:p\\b(?:(?!<w:p\\b)[\\s\\S])*?\\{\\{" + tok + "\\}\\}[\\s\\S]*?<\\/w:p>");
  const dataIt = (iso) => { const m = String(iso || "").match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || ""); };
  const sel = (v) => typeof v === "string" ? (v ? [v] : []) : Array.isArray(v) ? v : ((v && v.sel) || []);

  /* una riga di testo -> paragrafo: «…:» in grassetto, «- …» voce di elenco rientrata, riga vuota -> paragrafo vuoto */
  function para(pr, tok, riga) {
    const r = String(riga || "").replace(/\s+$/, "");
    if (!r.trim()) return pr.replace(/<w:r\b[\s\S]*?<\/w:r>/g, "");
    let p = pr, t = r.trim();
    if (/^[-•–]\s+/.test(t)) {
      t = "–  " + t.replace(/^[-•–]\s+/, "");
      p = p.replace(/<w:pPr>/, '<w:pPr><w:ind w:left="425" w:hanging="283"/>');
      if (!/<w:pPr>/.test(p)) p = p.replace(/<w:p\b([^>]*)>/, '<w:p$1><w:pPr><w:ind w:left="425" w:hanging="283"/></w:pPr>');
    } else if (/:$/.test(t) && t.length <= 80) {
      p = /<w:rPr>/.test(p.slice(p.indexOf("<w:r>"))) ? p.replace(/(<w:r>\s*<w:rPr>)/, "$1<w:b/><w:bCs/>") : p.replace(/<w:r>/, "<w:r><w:rPr><w:b/><w:bCs/></w:rPr>");
    }
    return p.replace("{{" + tok + "}}", xesc(t));
  }
  const righe = (s) => { const r = String(s || "").replace(/\r/g, "").split("\n"); while (r.length && !r[0].trim()) r.shift(); while (r.length && !r[r.length - 1].trim()) r.pop(); return r.length ? r : [""]; };

  const CF0 = typeof CF_DEF !== "undefined" ? CF_DEF : "";
  const SEDE0_ = () => MARCHIO.pattoSede || "", MAIL0_ = () => MARCHIO.email || "";
  function testi(v) {
    const d = (k, def) => v[k] === undefined || v[k] === null ? def : String(v[k]).trim();
    const f = v.prop_formula || "Il sottoscritto", nata = /sottoscritta/i.test(f) ? "nata" : "nato";
    const dich = [f + " " + String(v.prop_nome || "").toUpperCase()];
    if (v.prop_nascita_luogo || v.prop_nascita_data) dich.push(nata + (v.prop_nascita_luogo ? " a " + v.prop_nascita_luogo : "") + (v.prop_nascita_data ? " il " + dataIt(v.prop_nascita_data) : ""));
    if (v.prop_residenza) dich.push("residente a " + v.prop_residenza);
    let s = dich.join(", ");
    if (v.prop_email) s += ", indirizzo di posta elettronica " + v.prop_email;
    if (v.prop_tel) s += " – Cell. " + v.prop_tel;
    const scelti = sel(v.sostegno);
    return {
      CF: "codice fiscale/Partita IVA (" + String(v.cf || CF0).trim() + ")",
      SEDE: ["con sede a " + d("sede_comune", MARCHIO.citta || "") + (d("sede_cap", MARCHIO.cap || "") ? " cap " + d("sede_cap", MARCHIO.cap || "") : ""), d("sede_indirizzo", SEDE0_()) ? "in " + d("sede_indirizzo", SEDE0_()) : "", d("sede_email", MAIL0_()) ? "Indirizzo di posta elettronica " + d("sede_email", MAIL0_()) : ""].filter(Boolean).join("\n"),
      DICH: s, QUALITA: "In qualità di " + String(v.prop_qualita || (typeof QUALITA_DEF !== "undefined" ? QUALITA_DEF : "")).trim(), PREMESSA: v.premessa, FINALITA: v.finalita || (typeof FINALITA_DEF !== "undefined" ? FINALITA_DEF : ""),
      DATA: (v.luogo_firma || MARCHIO.citta || "") + ", li " + dataIt(v.data_proposta), BENI: v.beni, LOC: v.localizzazione, OBIETTIVI: v.obiettivi, ATTIVITA: v.attivita,
      CITTADINI: v.cittadini, DURATA: v.durata, RISORSE: v.risorse,
      SOSTEGNO: (typeof SOSTEGNI !== "undefined" ? SOSTEGNI : []).map(o => (scelti.includes(o) ? "X  " : "□  ") + o).join("\n"),
      SPECIFICA: v.sostegno_det, FIRMA: v.firma_da ? String(v.firma_da) : v.prop_nome ? String(v.prop_nome) : "" };
  }

  function docx(v, firma) {
    if (typeof PATTO_DOCX === "undefined" || !PATTO_DOCX) throw new Error("Modello Word del patto non disponibile.");
    const parts = {};
    for (const [k, b] of Object.entries(PATTO_DOCX)) parts[k] = b64ToBytes(b);
    let x = new TextDecoder().decode(parts["word/document.xml"]);
    const T = testi(v || {});
    for (const [tok, val] of Object.entries(T)) {
      const pr = (x.match(paraRe(tok)) || [""])[0]; if (!pr) continue;
      const lines = tok === "DICH" || tok === "QUALITA" || tok === "DATA" || tok === "FIRMA" ? [String(val || "")] : righe(val);
      x = x.replace(pr, () => lines.map(l => para(pr, tok, l)).join(""));
    }
    // firma grafica (del proponente o del Coordinatore) sopra la riga «……… (Firma del proponente)»
    if (firma && /^data:image\/png;base64,/.test(firma)) {
      const b = b64ToBytes(firma.split(",")[1]), dv = new DataView(b.buffer, b.byteOffset), w = dv.getUint32(16), h = dv.getUint32(20);
      let cy = 45 * 12700, cx = Math.round(cy * w / h); if (cx > 200 * 12700) { cx = 200 * 12700; cy = Math.round(cx * h / w); }
      parts["word/media/firma_proponente.png"] = b;
      const dec = new TextDecoder(); let rels = dec.decode(parts["word/_rels/document.xml.rels"]);
      rels = rels.replace("</Relationships>", '<Relationship Id="rIdFirmaPatto" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/firma_proponente.png"/></Relationships>');
      parts["word/_rels/document.xml.rels"] = new TextEncoder().encode(rels);
      const img = `<w:p><w:pPr><w:spacing w:before="120" w:after="0"/><w:ind w:left="1134"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="9301" name="Firma"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="9301" name="firma_proponente.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdFirmaPatto"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
      const riga = (x.match(/<w:p\b(?:(?!<w:p\b)[\s\S])*?Firma del proponente[\s\S]*?<\/w:p>/) || [""])[0];
      if (riga) x = x.replace(riga, () => img + riga);
    }
    parts["word/document.xml"] = new TextEncoder().encode(x);
    return XLSX.zip(Object.keys(parts).sort((a, b) => (a === "[Content_Types].xml" ? -1 : b === "[Content_Types].xml" ? 1 : 0)).map(k => ({ name: k, data: parts[k] })));
  }
  const nome = (v) => "Patto_di_collaborazione_" + String(v.numero || "bozza").replace(/\W+/g, "-") + (v.titolo ? "_" + String(v.titolo).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) : "") + ".docx";
  return { docx, testi, nome };
})();
if (typeof module !== "undefined") module.exports = { PATTO };

;/* Importazione di verbali già scritti: legge il testo di PDF, Word (.docx), LibreOffice (.odt) e testo semplice
   direttamente nel browser (niente servizi esterni) e riconosce le voci principali del verbale.
   Il risultato va sempre ricontrollato: il riconoscimento è automatico e prudente (lascia vuoto quando non è sicuro). */
"use strict";
const IMPORTA = (function () {
  const utf8 = new TextDecoder("utf-8");
  const latin = (u) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return s; };

  /* ------------------------------------------------------------ archivi ZIP (docx, odt) */
  async function inflate(u8) {
    const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  async function unzip(buf, want) {
    const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
    let e = u.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error("Il file non è un documento Word/LibreOffice valido.");
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = {};
    for (let i = 0; i < n && dv.getUint32(p, true) === 0x02014b50; i++) {
      const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const name = utf8.decode(u.subarray(p + 46, p + 46 + nl));
      if (want.includes(name)) {
        const st = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = u.subarray(st, st + csz);
        out[name] = meth === 0 ? data : await inflate(data);
      }
      p += 46 + nl + xl + cl;
    }
    return out;
  }

  /* ------------------------------------------------------------ Word (.docx) */
  function docxText(xml) {
    const d = new DOMParser().parseFromString(xml, "application/xml"), W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const body = d.getElementsByTagNameNS(W, "body")[0]; if (!body) return "";
    const lines = [];
    const para = (p) => { let s = "";
      const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType !== 1) continue; const ln = c.localName;
        if (ln === "t") s += c.textContent; else if (ln === "tab") s += "\t"; else if (ln === "br" || ln === "cr") s += "\n";
        else if (ln === "del" || ln === "delText" || ln === "instrText" || ln === "rPr" || ln === "pPr") { } else walk(c); } };
      walk(p); return s; };
    const block = (n) => { for (const c of n.childNodes) { if (c.nodeType !== 1) continue;
      if (c.localName === "p") lines.push(para(c));
      else if (c.localName === "tbl") {
        for (const tr of [...c.childNodes].filter(x => x.localName === "tr")) {
          const cells = [...tr.childNodes].filter(x => x.localName === "tc").map(tc => [...tc.getElementsByTagNameNS(W, "p")].map(para).join(" ").trim());
          lines.push(cells.filter(Boolean).join(" – "));
        }
        lines.push("");
      } else if (["sdt", "sdtContent", "customXml", "ins", "smartTag"].includes(c.localName)) block(c); } };
    block(body);
    return lines.join("\n");
  }

  /* righe delle tabelle Word: per ogni riga le celle, ognuna con i suoi paragrafi separati da a capo */
  function docxCelle(xml) {
    const d = new DOMParser().parseFromString(xml, "application/xml"), W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const pt = (p) => { let s = ""; const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType !== 1) continue; const ln = c.localName;
      if (ln === "t") s += c.textContent; else if (ln === "tab") s += " "; else if (ln === "br" || ln === "cr") s += "\n"; else if (!["del", "delText", "instrText", "rPr", "pPr"].includes(ln)) walk(c); } }; walk(p); return s; };
    return [...d.getElementsByTagNameNS(W, "tr")].map(tr => [...tr.childNodes].filter(x => x.localName === "tc").map(tc => [...tc.getElementsByTagNameNS(W, "p")].map(pt).join("\n")));
  }

  /* ------------------------------------------------------------ LibreOffice (.odt) */
  function odtText(xml) {
    const d = new DOMParser().parseFromString(xml, "application/xml"), lines = [];
    const inl = (n) => { let s = ""; for (const c of n.childNodes) {
      if (c.nodeType === 3) s += c.nodeValue;
      else if (c.nodeType === 1) { const ln = c.localName;
        if (ln === "s") s += " ".repeat(+c.getAttribute("text:c") || 1); else if (ln === "tab") s += "\t"; else if (ln === "line-break") s += "\n";
        else if (ln === "note" || ln === "annotation") { } else s += inl(c); } } return s; };
    const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType !== 1) continue; const ln = c.localName;
      if (ln === "p" || ln === "h") lines.push(inl(c));
      else if (ln === "table-row") { const cells = [...c.childNodes].filter(x => x.localName === "table-cell").map(tc => inl(tc).trim()); lines.push(cells.filter(Boolean).join(" – ")); }
      else walk(c); } };
    const body = d.getElementsByTagName("office:text")[0] || d.documentElement; walk(body);
    return lines.join("\n");
  }

  /* ------------------------------------------------------------ PDF (con testo; le scansioni non hanno testo) */
  const WIN = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ";
  const winAnsi = (c) => c >= 0x80 && c <= 0x9f ? WIN[c - 0x80] : String.fromCharCode(c);
  function cmap(txt, map) {
    const u16 = (h) => { if (h.length <= 2) return String.fromCharCode(parseInt(h, 16)); let s = ""; for (let i = 0; i + 4 <= h.length; i += 4) s += String.fromCharCode(parseInt(h.substr(i, 4), 16)); return s; };
    for (const sec of txt.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
      for (const m of sec[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]*)>/g)) map.set(parseInt(m[1], 16), u16(m[2]));
    for (const sec of txt.matchAll(/beginbfrange([\s\S]*?)endbfrange/g))
      for (const m of sec[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(<[0-9A-Fa-f]*>|\[[^\]]*\])/g)) {
        const a = parseInt(m[1], 16), b = parseInt(m[2], 16);
        if (b - a > 65535) continue;
        if (m[3][0] === "[") { const l = [...m[3].matchAll(/<([0-9A-Fa-f]*)>/g)].map(x => u16(x[1])); for (let c = a; c <= b && c - a < l.length; c++) map.set(c, l[c - a]); }
        else { const base = u16(m[3].slice(1, -1)); for (let c = a; c <= b; c++) map.set(c, base.slice(0, -1) + String.fromCharCode(base.charCodeAt(base.length - 1) + (c - a))); }
      }
  }
  function lexer(s) {
    let i = 0; const n = s.length;
    const isWs = (c) => c === 32 || c === 10 || c === 13 || c === 9 || c === 12 || c === 0;
    const isDel = (c) => isWs(c) || c === 40 || c === 41 || c === 60 || c === 62 || c === 91 || c === 93 || c === 123 || c === 125 || c === 47 || c === 37;
    return function next() {
      while (i < n) { const c = s.charCodeAt(i); if (isWs(c)) i++; else if (c === 37) { while (i < n && s[i] !== "\n" && s[i] !== "\r") i++; } else break; }
      if (i >= n) return null;
      const c = s[i];
      if (c === "(") { let d = 1, out = ""; i++;
        while (i < n && d > 0) { const ch = s[i++];
          if (ch === "\\") { const e = s[i++];
            if (e === "n") out += "\n"; else if (e === "r") out += "\r"; else if (e === "t") out += "\t"; else if (e === "b") out += "\b"; else if (e === "f") out += "\f";
            else if (e >= "0" && e <= "7") { let o = e; while (o.length < 3 && s[i] >= "0" && s[i] <= "7") o += s[i++]; out += String.fromCharCode(parseInt(o, 8) & 255); }
            else if (e === "\r") { if (s[i] === "\n") i++; } else if (e === "\n") { } else out += e; }
          else if (ch === "(") { d++; out += ch; } else if (ch === ")") { d--; if (d) out += ch; } else out += ch; }
        return { t: "s", v: out }; }
      if (c === "<") { if (s[i + 1] === "<") { i += 2; return { t: "op", v: "<<" }; }
        const j = s.indexOf(">", i); let h = s.slice(i + 1, j).replace(/\s+/g, ""); i = j + 1; if (h.length % 2) h += "0";
        let out = ""; for (let k = 0; k < h.length; k += 2) out += String.fromCharCode(parseInt(h.substr(k, 2), 16)); return { t: "s", v: out }; }
      if (c === ">" && s[i + 1] === ">") { i += 2; return { t: "op", v: ">>" }; }
      if (c === "[" || c === "]" || c === "{" || c === "}") { i++; return { t: c }; }
      if (c === "/") { let j = i + 1; while (j < n && !isDel(s.charCodeAt(j))) j++; const v = s.slice(i + 1, j); i = j; return { t: "n", v }; }
      let j = i; while (j < n && !isDel(s.charCodeAt(j))) j++; if (j === i) j++;
      const w = s.slice(i, j); i = j;
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) return { t: "num", v: parseFloat(w) };
      if (w === "BI") { const k = s.indexOf("EI", i); i = k < 0 ? n : k + 2; return { t: "op", v: "BI" }; }
      return { t: "op", v: w };
    };
  }
  const mul = (m, k) => [m[0] * k[0] + m[1] * k[2], m[0] * k[1] + m[1] * k[3], m[2] * k[0] + m[3] * k[2], m[2] * k[1] + m[3] * k[3], m[4] * k[0] + m[5] * k[2] + k[4], m[4] * k[1] + m[5] * k[3] + k[5]];

  async function pdfText(bytes) {
    const { PDFDocument, PDFName, PDFRef, PDFArray, PDFDict, PDFNumber, PDFRawStream, decodePDFRawStream } = PDFLib;
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    const ctx = doc.context, L = (o) => o instanceof PDFRef ? ctx.lookup(o) : o, N = (k) => PDFName.of(k);
    const num = (o) => { o = L(o); return o instanceof PDFNumber ? o.asNumber() : (o && o.asNumber ? o.asNumber() : 0); };
    const bytesOf = (st) => { st = L(st); if (!st) return new Uint8Array(0); try { return st instanceof PDFRawStream ? decodePDFRawStream(st).decode() : st.getContents(); } catch (e) { return new Uint8Array(0); } };
    const fonts = new Map();
    function fontOf(ref) {
      const key = ref instanceof PDFRef ? ref.toString() : ref; if (fonts.has(key)) return fonts.get(key);
      const f = L(ref), sub = String(f && f.get(N("Subtype")) || ""), two = sub === "/Type0", map = new Map();
      const tu = f && f.get(N("ToUnicode")); if (tu) { try { cmap(latin(bytesOf(tu)), map); } catch (e) { } }
      let wd = (c) => 500;
      try {
        if (two) { const ds = L(L(f.get(N("DescendantFonts"))).get(0)), dw = num(ds.get(N("DW"))) || 1000, W = L(ds.get(N("W"))), wm = new Map();
          if (W instanceof PDFArray) for (let k = 0; k < W.size();) { const a = num(W.get(k)), b = L(W.get(k + 1));
            if (b instanceof PDFArray) { for (let q = 0; q < b.size(); q++) wm.set(a + q, num(b.get(q))); k += 2; } else { const e = num(b), w = num(W.get(k + 2)); for (let q = a; q <= e; q++) wm.set(q, w); k += 3; } }
          wd = (c) => wm.has(c) ? wm.get(c) : dw; }
        else { const fc = num(f.get(N("FirstChar"))), W = L(f.get(N("Widths"))); if (W instanceof PDFArray) { const arr = []; for (let k = 0; k < W.size(); k++) arr.push(num(W.get(k))); wd = (c) => arr[c - fc] || 0; } }
      } catch (e) { }
      const o = { two, dec(s) { const out = []; if (two) { for (let k = 0; k + 1 < s.length; k += 2) { const c = (s.charCodeAt(k) << 8) | s.charCodeAt(k + 1); out.push([map.has(c) ? map.get(c) : "", c]); } }
        else for (let k = 0; k < s.length; k++) { const c = s.charCodeAt(k); out.push([map.has(c) ? map.get(c) : winAnsi(c), c]); } return out; }, w: wd };
      fonts.set(key, o); return o;
    }
    const pages = [];
    for (const page of doc.getPages()) {
      const runs = [];
      const run = (content, res, ctm0) => {
        const fontsD = res && L(res.get(N("Font"))), xo = res && L(res.get(N("XObject")));
        const next = lexer(latin(content)); let st = [], arr = null;
        let ctm = ctm0.slice(), stack = [], tm = [1, 0, 0, 1, 0, 0], tlm = tm.slice(), font = null, fs = 10, tl = 0, tc = 0, tw = 0, th = 1, rise = 0;
        const show = (s) => { if (!font) return; const g = font.dec(s); let txt = "";
          const m = mul([fs * th, 0, 0, fs, 0, rise], mul(tm, ctm)); const x0 = m[4], y0 = m[5], size = Math.hypot(m[2], m[3]) || fs;
          for (const [u, c] of g) { txt += u; const adv = ((font.w(c) / 1000) * fs + tc + (!font.two && c === 32 ? tw : 0)) * th; tm = mul([1, 0, 0, 1, adv, 0], tm); }
          const e = mul([1, 0, 0, 1, 0, 0], mul(tm, ctm)); runs.push({ x: x0, y: y0, x1: e[4], s: txt, size }); };
        let t;
        while ((t = next())) {
          if (t.t === "[") { arr = []; continue; }
          if (t.t === "]") { st.push({ t: "arr", v: arr }); arr = null; continue; }
          if (arr) { arr.push(t); continue; }
          if (t.t !== "op") { st.push(t); continue; }
          const a = st.map(x => x.v); st = [];
          switch (t.v) {
            case "q": stack.push(ctm.slice()); break;
            case "Q": ctm = stack.pop() || ctm; break;
            case "cm": if (a.length >= 6) ctm = mul(a.slice(-6), ctm); break;
            case "BT": tm = [1, 0, 0, 1, 0, 0]; tlm = tm.slice(); break;
            case "Tf": { const nm = a[a.length - 2]; fs = a[a.length - 1] || fs; const r = fontsD && fontsD.get(N(String(nm))); font = r ? fontOf(r) : null; break; }
            case "TL": tl = a[0]; break; case "Tc": tc = a[0]; break; case "Tw": tw = a[0]; break; case "Tz": th = a[0] / 100; break; case "Ts": rise = a[0]; break;
            case "Td": tlm = mul([1, 0, 0, 1, a[0], a[1]], tlm); tm = tlm.slice(); break;
            case "TD": tl = -a[1]; tlm = mul([1, 0, 0, 1, a[0], a[1]], tlm); tm = tlm.slice(); break;
            case "Tm": tlm = a.slice(-6); tm = tlm.slice(); break;
            case "T*": tlm = mul([1, 0, 0, 1, 0, -tl], tlm); tm = tlm.slice(); break;
            case "Tj": show(a[0] || ""); break;
            case "'": tlm = mul([1, 0, 0, 1, 0, -tl], tlm); tm = tlm.slice(); show(a[0] || ""); break;
            case "\"": tw = a[0]; tc = a[1]; tlm = mul([1, 0, 0, 1, 0, -tl], tlm); tm = tlm.slice(); show(a[2] || ""); break;
            case "TJ": for (const it of (a[0] || [])) { if (it.t === "s") show(it.v); else if (it.t === "num") { const d = -it.v / 1000 * fs * th; tm = mul([1, 0, 0, 1, d, 0], tm); if (it.v < -250 && runs.length) runs.push({ x: NaN, s: " " }); } } break;
            case "Do": { const x = xo && L(xo.get(N(String(a[0])))); if (x && x.dict && String(x.dict.get(N("Subtype"))) === "/Form") {
              const mx = L(x.dict.get(N("Matrix"))), mm = mx instanceof PDFArray ? [0, 1, 2, 3, 4, 5].map(k => num(mx.get(k))) : [1, 0, 0, 1, 0, 0];
              run(bytesOf(x), L(x.dict.get(N("Resources"))) || res, mul(mm, ctm)); } break; }
          }
        }
      };
      const cont = page.node.Contents(), parts = !cont ? [] : cont instanceof PDFArray ? [...Array(cont.size()).keys()].map(k => bytesOf(cont.get(k))) : [bytesOf(cont)];
      const all = new Uint8Array(parts.reduce((s, p) => s + p.length + 1, 0)); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; all[o++] = 10; }
      run(all, page.node.Resources(), [1, 0, 0, 1, 0, 0]);
      pages.push(righe(runs));
    }
    return pages.join("\n\n");
  }
  /* compone le righe: ordina per riga (y) e poi per x, inserisce gli spazi dove c'è uno stacco e le righe vuote tra i paragrafi */
  function righe(runs) {
    const R = []; for (const r of runs) { if (isNaN(r.x)) { if (R.length) R[R.length - 1].sp = true; continue; } if (r.s) R.push(r); }
    if (!R.length) return "";
    const lines = [];
    for (const r of R) {
      const l = lines.find(z => Math.abs(z.y - r.y) < Math.max(2, r.size * 0.45));
      if (l) l.r.push(r); else lines.push({ y: r.y, r: [r], size: r.size });
    }
    lines.sort((a, b) => b.y - a.y);
    const out = []; let prev = null;
    for (const l of lines) {
      l.r.sort((a, b) => a.x - b.x);
      let s = "", end = null;
      for (const r of l.r) { if (end !== null && (r.x - end > r.size * 0.18) && !/\s$/.test(s) && !/^\s/.test(r.s)) s += " "; s += r.s; if (r.sp && !/\s$/.test(s)) s += " "; end = r.x1; }
      if (prev && prev.y - l.y > Math.max(prev.size, l.size) * 1.75) out.push("");
      out.push(s.replace(/\s+$/, "")); prev = l;
    }
    return out.join("\n");
  }

  /* ------------------------------------------------------------ lettura del file */
  async function testo(file) {
    const name = (file.name || "").toLowerCase(), buf = new Uint8Array(await file.arrayBuffer());
    const head = latin(buf.subarray(0, 8));
    if (head.startsWith("%PDF") || name.endsWith(".pdf")) return { tipo: "pdf", testo: pulisci(await pdfText(buf)) };
    if (head.startsWith("PK")) {
      const z = await unzip(buf, ["word/document.xml", "content.xml"]);
      if (z["word/document.xml"]) { const x = utf8.decode(z["word/document.xml"]); return { tipo: "docx", testo: pulisci(docxText(x)), celle: docxCelle(x) }; }
      if (z["content.xml"]) return { tipo: "odt", testo: pulisci(odtText(utf8.decode(z["content.xml"]))) };
      throw new Error("Formato non riconosciuto: usa un file PDF, Word (.docx) o LibreOffice (.odt).");
    }
    if (head.startsWith("\xD0\xCF\x11\xE0")) throw new Error("È un documento Word del vecchio formato (.doc): aprilo con Word e salvalo come .docx o PDF, poi importalo.");
    if (/\.(txt|md)$/.test(name)) return { tipo: "txt", testo: pulisci(utf8.decode(buf)) };
    throw new Error("Formato non riconosciuto: usa un file PDF, Word (.docx) o LibreOffice (.odt).");
  }
  const pulisci = (t) => String(t || "").replace(/\r\n?/g, "\n").replace(/[   ]/g, " ").replace(/­/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

  /* ------------------------------------------------------------ riconoscimento delle voci */
  const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  const iso = (y, m, d) => { y = +y; m = +m; d = +d; if (y < 100) y += 2000; if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31 && y > 1990 && y < 2100)) return ""; return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`; };
  function dataDa(s, anno) {
    const c = [], M = "(" + MESI.join("|") + ")";
    const a = s.match(new RegExp("\\b(\\d{1,2})\\s*(?:°|º)?\\s+" + M + "\\s+(\\d{4})\\b", "i")); if (a) c.push([a.index, iso(a[3], MESI.indexOf(a[2].toLowerCase()) + 1, a[1])]);
    const b = s.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})\b/); if (b) c.push([b.index, iso(b[3], b[2], b[1])]);
    if (anno) { const d = s.match(new RegExp("\\b(\\d{1,2})\\s*(?:°|º)?\\s+" + M + "\\b(?!\\s+\\d{4})", "i")); if (d) c.push([d.index + 0.5, iso(anno, MESI.indexOf(d[2].toLowerCase()) + 1, d[1])]); }
    c.sort((x, y) => x[0] - y[0]); return (c.find(x => x[1]) || [])[1] || "";
  }
  /* testo a capo riga per riga (come nei PDF): riunisce le righe dello stesso paragrafo */
  const rifluisci = (s) => String(s || "").split(/\n\s*\n/).map(p => {
    const L = p.split("\n"), max = Math.max(...L.map(x => x.trim().length)); let out = L[0] || "";
    for (let k = 1; k < L.length; k++) { const prev = L[k - 1].trim(), cur = L[k].trim();
      const a_capo = /[.:;!?]$/.test(prev) || /^(?:\d+[.)]|[-•–])\s/.test(cur) || (prev.length < max * 0.7 && /^[A-ZÀ-Ý]/.test(cur));
      out += (a_capo ? "\n" : " ") + cur; }
    return out; }).join("\n\n");
  /* punti numerati del corpo («1. Argomento: discussione…») */
  function punti(s) {
    const parts = ("\n" + s).split(/\n\s*(\d{1,2})[.)]\s+/); const out = [];
    for (let k = 1; k + 1 < parts.length; k += 2) { if (+parts[k] !== out.length + 1) break;
      let body = rifluisci(parts[k + 1].split(/\n(?=\s*(?:prossim[oa]\s+(?:incontro|seduta|riunione)|terminat|esaurit|non essendovi|letto[,.]|la riunione (?:si chiude|termina|è chiusa)|la seduta (?:è tolta|si chiude|termina)|il segretari|la segretari|il president|la president|il coordinat\w+\s*$))/i)[0]).trim();
      const m = body.match(/^([^:\n]{3,110}):\s*([\s\S]*)$/);
      out.push(m ? { titolo: m[1].trim(), discussione: m[2].trim() } : { titolo: body.length > 110 ? body.slice(0, 100).replace(/\s+\S*$/, "") + "…" : body, discussione: body.length > 110 ? body : "" }); }
    return out;
  }
  const ora = (h, m) => `${String(+h).padStart(2, "0")}:${m}`;
  const NOME = "[A-ZÀ-Ý][a-zà-ÿA-ZÀ-Ý'’]+(?:[ ]+(?:de |di |del |della |dal |lo |la )?[A-ZÀ-Ý][a-zà-ÿA-ZÀ-Ý'’]+){1,3}";
  function nomeDopo(t, kw) {
    const m = t.match(kw); if (!m) return "";
    const rest = t.slice(m.index + m[0].length, m.index + m[0].length + 90).replace(/^[\s:–\-,]*(?:(?:il|la|lo|l'|dal|dalla|sig\.?(?:ra)?|dott\.?(?:ssa)?|geom\.?|arch\.?|ing\.?|avv\.?|coordinat(?:ore|rice)|consigliere|consigliera|segretari[oa])\s+)*/i, "");
    const n = rest.match(new RegExp("^" + NOME)); return n ? n[0].trim() : "";
  }
  const nomeRuolo = (t, ruolo) => { const m = t.match(new RegExp("(" + NOME + ")\\s*\\(\\s*" + ruolo, "i")); return m ? m[1].trim() : ""; };
  const blocco = (t, re) => { const m = t.match(re); return m ? m[1].replace(/\s*\n\s*/g, " ").replace(/\s{2,}/g, " ").replace(/[\s.;,]+$/, "").trim() : ""; };
  const conta = (s) => s ? s.split(/[,;\n]|\s+e\s+/).map(x => x.replace(/\([^)]*\)/g, "").trim()).filter(x => /[A-Za-zÀ-ÿ]{2}/.test(x)).length : 0;
  const elenco = (s) => {
    if (!s) return [];
    let v = /\n\s*(?:\d+[.)]|[a-z][.)]|[-•–])\s+/.test("\n" + s) ? ("\n" + s).split(/\n\s*(?:\d+[.)]|[a-z][.)]|[-•–])\s+/) : s.split(/;|\n/);
    v = v.map(x => x.replace(/\s*\n\s*/g, " ").replace(/^\s*(?:\d+[.)°]|[a-z][.)]|[-•–])\s*/, "").replace(/[\s.;,]+$/, "").trim()).filter(x => x.length > 2);
    return v.slice(0, 20);
  };
  const STOP = "(?:\\n\\s*\\n|\\n\\s*(?:sono\\s+)?(?:presenti|assenti|risultano|partecipano|presiede|alle ore|l['’]assemblea|la seduta|la riunione|il direttivo|il consiglio|i coordinatori|il coordinatore|si apre|apertura|ordine del giorno|luogo)\\b)";

  function riconosci(text, nomeFile, tipo, celle) {
    const t = String(text || ""), testa = t.slice(0, 1500), low = testa.toLowerCase();
    const inizio = low.slice(0, 600) + " " + String(nomeFile || "").toLowerCase().replace(/[_-]+/g, " ");
    if (!tipo && /scheda progetto/.test(inizio)) tipo = "scheda";
    if (!tipo && /patto di collaborazione|proposta di collaborazione|beni comuni|\bpatto\b/.test(inizio)) tipo = "patto";
    if (!tipo && /comunicazione\s*(?:n\.?|n°|nr)|\bprot(?:ocollo)?\.?\s*(?:n\.?|n°)|spett\.?\s*le|\boggetto\s*[:\-–]/.test(inizio) && !/verbale|resoconto/.test(low.slice(0, 300))) tipo = "comunicazione";
    if (tipo === "comunicazione") return riconosciCom(t, nomeFile);
    if (tipo === "patto") return riconosciPatto(t, nomeFile, celle);
    if (tipo === "scheda" || (tipo && typeof FORMS !== "undefined" && FORMS[tipo] && !/^verbale_/.test(tipo))) return riconosciEtichette(t, tipo);
    if (!tipo) { const pos = [["verbale_assemblea", /assemblea/], ["verbale_tavolo", /tavolo|gruppo di lavoro/], ["verbale_direttivo", /direttivo|consiglio direttivo/]].map(([k, re]) => [k, low.search(re)]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1]);
      tipo = pos.length ? pos[0][0] : "verbale_direttivo"; }
    const v = {}, ok = [];
    const put = (k, x, lab) => { if (x === undefined || x === null || x === "" || (Array.isArray(x) && !x.length)) return; v[k] = x; if (lab) ok.push(lab); };
    // numero, data, ore
    let n = testa.match(/verbale\s*(?:n\.?|nr\.?|numero|n°)\s*[:.]?\s*(\d{1,3})\s*[\/\-_]\s*(\d{2,4})/i) || testa.match(/\b(?:n\.|n°)\s*(\d{1,3})\s*\/\s*(\d{4})\b/i) || String(nomeFile || "").match(/(?:^|[^\d])(\d{1,2})[\s\-_\/](20\d{2})(?:[^\d]|$)/);
    if (n) put("numero", `${+n[1]}/${n[2].length === 2 ? "20" + n[2] : n[2]}`, "numero");
    const anno = v.numero ? v.numero.split("/")[1] : ((String(nomeFile || "").match(/20\d{2}/) || [])[0] || "");
    put("data", dataDa(testa) || dataDa(t) || dataDa(testa, anno), "data");
    const ini = testa.slice(0, 400).match(/(?:\bore|\bh\.)\s*(\d{1,2})[:.,](\d{2})/i) || t.match(/(?:inizi[ao]|ha inizio|si apre|apert[ao]|apertura|riunisce|riunito|riunita|convocat[oa])[^\n]{0,60}?(?:alle\s+)?ore\s*(\d{1,2})[:.,](\d{2})/i) || t.match(/(?:inizi[ao]|ha inizio|si apre)[^\n]{0,40}?(\d{1,2})[:.,](\d{2})/i) || testa.match(/\balle\s+ore\s*(\d{1,2})[:.,](\d{2})/i);
    const fin = [...t.matchAll(/(?:chiud\w*|chius[ao]|termin\w*|conclu\w*|tolta|sciolta)[^\n]{0,60}?(?:ore\s*)?(\d{1,2})[:.,](\d{2})/gi)].pop();
    if (ini) put("ora_inizio", ora(ini[1], ini[2]), "ora di inizio");
    if (fin && (!ini || fin.index > ini.index)) put("ora_fine", ora(fin[1], fin[2]), "ora di chiusura");
    // luogo e modalità
    const lu = blocco(testa, /\bluogo\s*[:\-–]\s*([^\n]+)/i) || blocco(testa, /(?:\bpresso|\bc\/o|nei locali (?:di|della|del)|nella sede (?:di|della|del))\s+((?:[^\n,.;()]|\([^)\n]{0,60}\)){3,90})/i);
    put("luogo", lu.replace(/^(?:la|il|lo|l')\s+/i, ""), "luogo");
    const remoto = /videoconferenza|video-conferenza|collegamento (?:audio|video|telematico|da remoto)|da remoto|google meet|zoom|teams|on ?line/i.test(testa);
    if (remoto) put("modalita", /presenza|presso|sede/i.test(testa) ? "Mista" : "In collegamento audio-video", "modalità"); else if (lu) put("modalita", "In presenza");
    // ordine del giorno
    const odg = elenco((t.match(new RegExp("ordine del giorno\\s*(?:è il seguente|:|-|–)?\\s*:?\\s*([\\s\\S]{3,1500}?)(?=" + STOP + "|$)", "i")) || [])[1]);
    // presenze
    const pres = blocco(t, /(?:^|\n)\s*(?:sono\s+|risultano\s+)?(?:presenti|partecipano)\b(?:\s+(?:i consiglieri|i componenti|i signori|alla seduta|alla riunione))?\s*[:\-–]?\s*([\s\S]{3,1500}?)(?=\n\s*\n|\n(?=[A-ZÀ-Ý][^\n–:]{2,40}\s[–:])|\n?\s*assent[ie]\b|\n\s*(?:l['’]assemblea|la seduta|la riunione|alle ore|presiede|il coordinatore|i coordinatori|ordine del giorno))/i);
    const giust = blocco(t, /assent[ie]\s+giustificat[ie]\s*[:\-–]?\s*([\s\S]{3,600}?)(?=\n\s*\n|\.\s*\n|\n\s*assent|\n(?=[A-ZÀ-Ý][^\n–:]{2,40}\s[–:])|\n\s*(?:l['’]assemblea|la seduta|la riunione|alle ore|presiede|il coordinatore|i coordinatori))/i);
    const ingiu = blocco(t, /assent[ie](?:\s+(?:non giustificat[ie]|ingiustificat[ie]))\s*[:\-–]?\s*([^\n]{3,400})/i) || (!giust ? blocco(t, /\bassent[ie]\s*[:\-–]\s*([^\n]{3,400})/i) : "");
    let pres2 = pres, altri = ""; const cut = pres.match(/\.\s+(?=[A-ZÀ-Ý][^:.]{0,60}:)/); if (cut) { pres2 = pres.slice(0, cut.index).trim(); altri = pres.slice(cut.index + 1).trim(); }
    const prox = [...t.matchAll(/prossim[oa]\s+(?:incontro|seduta|riunione|direttivo|assemblea)[^\n]{0,120}/gi)].map(m => m[0]).find(x => /\d/.test(x)) || "";
    const pts = punti(t);
    const items = (pts.length >= 2 ? pts.map((p, k) => odg.length === pts.length ? { titolo: odg[k], discussione: p.discussione || p.titolo } : p) : odg.map(x => ({ titolo: x }))).map(it => {
      const d = it.discussione || ""; if (!d) return it;
      const vt = d.match(/(\d+)\s+(?:voti\s+)?favorevoli[^\d]{0,20}(\d+)\s+contrari(?:[^\d]{0,20}(\d+)\s+astenut)?/i); if (vt) it.voti = `${vt[1]} / ${vt[2]} / ${vt[3] || 0}`;
      if (/all['’]unanimità/i.test(d) && !it.voti) it.voti = "all'unanimità";
      const dc = (d.match(/(?:[^.]|\.(?=\d))*\b(?:approva\w*|delibera\w*|decide\w*|respint\w*|rinvia\w*|all['’]unanimità|a maggioranza)\b(?:[^.]|\.(?=\d))*(?:\.(?!\d)|$)/gi) || []).map(x => x.trim()); if (dc.length && dc.join(" ") !== d.trim()) it.decisione = dc.join(" ");
      it.esito = /respint/i.test(d) ? "Respinto" : /rinvia/i.test(d) ? "Rinviato" : /approvat|all['’]unanimità|a maggioranza|ha votato|delibera|decide/i.test(d) ? "Approvato" : /informa|illustra|comunica|relazione/i.test(d) ? "Solo informativa" : "";
      if (!it.esito) delete it.esito; return it; });
    // chi presiede e chi verbalizza
    const pr = nomeDopo(t, /(?:presiede(?:\s+la\s+(?:seduta|riunione|assemblea))?|presieduta\s+da|presidente(?:\s+della\s+(?:seduta|riunione))?\s*:|(?:^|\n)[ \t]*(?:il\s+|la\s+)?president[ea][ \t]*(?=\n))/i) || nomeRuolo(pres || t, "coordinat");
    const se = nomeDopo(t, /(?:segretari[oa]\s+verbalizzante|verbalizzante|redatt(?:ore|rice)\s+del\s+verbale|redige\s+il\s+(?:presente\s+)?verbale|verbalizza|funge\s+da\s+segretari[oa]|svolge\s+le\s+funzioni\s+di\s+segretari[oa]|(?:^|\n)[ \t]*(?:il\s+|la\s+)?segretari[oa](?:\s+verbalizzante)?[ \t]*(?=\n))/i) || nomeRuolo(pres || t, "segretari");
    // validità
    const nonLegale = /(?:non\s+(?:è\s+|viene\s+|risulta\s+)?(?:stato\s+)?raggiunt[oa]\s+il\s+numero\s+legale|mancanza\s+del\s+numero\s+legale|numero\s+legale\s+non\s+(?:è\s+)?raggiunto)/i.test(t);
    const legale = !nonLegale && /(?:numero\s+legale|validamente\s+costituit[ao]|regolarmente\s+costituit[ao]|seduta\s+(?:è\s+)?valida|quorum\s+(?:è\s+)?raggiunto)/i.test(t);
    // svolgimento: il testo dopo l'intestazione (presenze, ordine del giorno), senza le righe delle firme
    const marks = [/ordine del giorno/i, /(?:^|\n)\s*(?:sono\s+)?presenti/i, /assent[ie]\s+giustificat/i, /\bluogo\s*:/i].map(re => { const m = t.match(re); if (!m) return -1; const k = t.indexOf("\n\n", m.index + m[0].length); const k2 = t.indexOf("\n", m.index + m[0].length + 40); return Math.max(k, k2); });
    let start = Math.max(0, ...marks.filter(x => x > 0)); if (start > t.length * 0.6) start = 0;
    let corpo = rifluisci(t.slice(start)).replace(/\n\s*(?:il|la)\s+(?:segretari[oa]|coordinat(?:ore|rice)|president[ea]|verbalizzante|redatt(?:ore|rice))[^\n]{0,80}$/gim, "").trim();
    if (corpo.length > 20000) corpo = corpo.slice(0, 20000) + "…";
    const dec = (t.replace(/\n/g, " ").match(/(?:[^.]|\.(?=\d))*?\b(?:approva(?:to|ta|no)?|delibera(?:to|ta|no)?|all['’]unanimità|a maggioranza|messo ai voti|messa ai voti)\b(?:[^.]|\.(?=\d))*\.(?!\d)/gi) || []).map(x => x.trim()).filter(x => x.length > 15).slice(0, 15);

    if (tipo === "verbale_assemblea") {
      put("presidente", pr, "presidenza"); put("verbalizzante", se, "segretario");
      put("direttivo_presenti", pres2, "presenti"); put("ospiti", altri);
      const ad = t.match(/(\d{1,4})\s+(?:aderenti\s+)?su\s+(\d{1,4})(?=[^\n]{0,30}aderent|\s*$|\s*[.,;\n])/i) || t.match(/aderenti presenti[^\d\n]{0,15}(\d{1,4})(?:\s+su\s+(\d{1,4}))?/i);
      if (ad) { put("n_aderenti_presenti", ad[1], "aderenti presenti"); if (ad[2]) put("n_aderenti", ad[2]); } put("direttivo_assenti", [giust, ingiu].filter(Boolean).join("; "), "assenti");
      if (nonLegale) put("numero_legale", "Non raggiunto: solo incontro informativo, senza votazioni", "numero legale"); else if (legale) put("numero_legale", "Raggiunto: presente almeno il 30% degli aderenti, l'Assemblea può deliberare", "numero legale");
      if (/assemblea\s+pubblica|incontro\s+(?:pubblico|informativo)/i.test(testa) || nonLegale) put("tipo", "Assemblea pubblica / incontro informativo");
      else if (/programma\s+annuale|relazione\s+(?:annuale|del direttivo)/i.test(t)) put("tipo", "Ordinaria annuale (programma e relazione del Direttivo)");
      else if (/su\s+richiesta|25\s*%|straordinaria/i.test(testa)) put("tipo", "Su richiesta del Sindaco o del 25% degli aderenti");
      put("odg", items, "ordine del giorno");
      put("svolgimento", corpo, "svolgimento"); put("decisioni", dec.join("\n"), dec.length ? "deliberazioni" : "");
    } else if (tipo === "verbale_direttivo") {
      put("presidente", pr, "presidenza"); put("verbalizzante", se, "segretario");
      put("presenti", pres2, "presenti"); if (pres2) put("n_presenti", String(conta(pres2))); put("altri", altri);
      put("assenti_giust", giust, giust ? "assenti giustificati" : ""); put("assenti_ingiust", ingiu);
      if (legale) put("numero_legale", true, "numero legale");
      const ci = /terzo dei componenti|un terzo/i.test(testa) ? "Un terzo dei componenti" : /convocat[oa] dai coordinatori|su convocazione dei coordinatori/i.test(t) ? "Coordinatori" : ""; put("convocata_da", ci);
      put("odg", items, "ordine del giorno"); put("prossima", dataDa(prox, (v.data || "").slice(0, 4) || anno));
      put("svolgimento", corpo, "svolgimento");
    } else if (tipo === "verbale_tavolo") {
      put("referente", pr || se, "referente"); put("componenti", pres, "partecipanti");
      if (v.ora_inizio) { put("orario", v.ora_inizio + (v.ora_fine ? " – " + v.ora_fine : "")); delete v.ora_inizio; delete v.ora_fine; }
      put("argomenti", items.map(x => ({ titolo: x.titolo, sintesi: x.discussione || "" })), "argomenti"); put("prossima", dataDa(prox, (v.data || "").slice(0, 4) || anno));
      put("svolgimento", corpo, "svolgimento");
    }
    return { tipo, values: v, trovati: ok.filter(Boolean) };
  }


  /* ------------------------------------------------------------ patto di collaborazione (modulo del Comune) */
  const righePulite = (s) => { const r = String(s || "").replace(/\r/g, "").split("\n").map(x => x.replace(/[ \t\u00a0]+/g, " ").trim()); const o = [];
    for (const x of r) { if (!x && (!o.length || !o[o.length - 1])) continue; o.push(x); } while (o.length && !o[o.length - 1]) o.pop(); return o.join("\n"); };
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
  const VOCI_PATTO = [["beni", "bene materiale o bene immateriale"], ["localizzazione", "localizzazione dell'area"], ["obiettivi", "obiettivi della proposta"],
    ["attivita", "attivita che si intendono realizzare"], ["cittadini", "cittadini attivi coinvolti"], ["durata", "durata del patto"],
    ["risorse", "risorse che il proponente intende mettere a disposizione"], ["sostegno", "forme di sostegno richieste al comune"], ["sostegno_det", "specificare"]];
  const titolo1 = (s) => String(s || "").toLowerCase().replace(/(^|[\s'’(-])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase());
  /* 2.10.1 comunicazione ufficiale già inviata (lettera del Comitato a Comune, enti o altri Comitati di quartiere) */
  function riconosciCom(t, nomeFile) {
    const v = {}, ok = [], put = (k, x, lab) => { if (x === undefined || x === null || x === "" || (Array.isArray(x) && !x.length)) return; v[k] = x; if (lab) ok.push(lab); };
    const testa = t.slice(0, 2500);
    const n = testa.match(/(?:comunicazione|prot(?:ocollo)?\.?|lettera)\s*(?:n\.?|n°|nr\.?|numero)?\s*[:.]?\s*(\d{1,4})\s*[\/\-]\s*(20\d{2})/i) || String(nomeFile || "").match(/(\d{1,3})[\s_\-\/](20\d{2})/);
    if (n) put("numero", +n[1] + "/" + n[2], "numero");
    put("data", dataDa(testa) || dataDa(t), "data");
    const lu = testa.match(/^\s*([A-ZÀ-Ü][a-zà-ù']+(?:\s+[A-ZÀ-Üa-zà-ù']+){0,2})\s*,\s*(?:l[iì]|addì)\b/m); put("luogo", lu ? lu[1] : (MARCHIO.citta || ""));
    const ogg = t.match(/\boggetto\s*[:\-–]\s*([\s\S]{3,600}?)(?=\n\s*\n|\n\s*(?:gentil|egreg|spett|con la presente|in riferimento|si (?:segnala|comunica|chiede)|facendo seguito|il comitato|premesso))/i);
    if (ogg) put("oggetto", ogg[1].replace(/\s*\n\s*/g, " ").trim(), "oggetto");
    const io = ogg ? t.indexOf(ogg[0]) : -1, prima = io > 0 ? t.slice(0, io) : testa.slice(0, 1200);
    const ie = prima.search(/\n\s*e\s*p\.?\s*c\.?\s*[:\-]?/i), dest0 = prima.search(/\n\s*(?:spett\.?\s*le|alla?\s|agli?\s|ai\s|al\s|egr\.?|gent\.?(?:mo|ma|mi)?|sig\.)/i);
    const righe = (s) => s.split("\n").map(x => x.trim()).filter(x => x && !/^(?:e\s*p\.?\s*c\.?|comitato territoriale\s*$|email:|tel\.?)/i.test(x) && !/^\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4}$/.test(x) && !/^[A-ZÀ-Üa-zà-ù']+\s*,\s*l[iì]\b/i.test(x));
    if (dest0 >= 0) { const fine = ie > dest0 ? ie : prima.length; put("dest_lettera", righe(prima.slice(dest0, fine)).slice(0, 12).join("\n"), "destinatari"); }
    if (ie >= 0) put("epc_lettera", righe(prima.slice(ie).replace(/^\s*e\s*p\.?\s*c\.?\s*[:\-]?/i, "")).slice(0, 10).join("\n"), "per conoscenza");
    const mails = (s) => [...new Set((String(s || "").match(/[\w.+\-]+@[\w\-]+(?:\.[\w\-]+)+/g) || []).map(x => x.toLowerCase()))].filter(x => !MARCHIO.email || x !== String(MARCHIO.email).toLowerCase());
    put("dest_email", mails(dest0 >= 0 ? prima.slice(dest0, ie > dest0 ? ie : prima.length) : "").join("\n"));
    put("epc_email", mails(ie >= 0 ? prima.slice(ie) : "").join("\n"));
    if (io >= 0) { let corpo = t.slice(io + ogg[0].length); const f = corpo.search(/\n[^\n]*(?:cordiali saluti|distinti saluti|si porgono|porgiamo|in attesa di (?:un )?(?:cortese )?riscontro)[^\n]*\n?/i);
      if (f >= 0) corpo = corpo.slice(0, f + (corpo.slice(f).match(/^\n?[^\n]*\n?/) || [""])[0].length);
      put("testo", corpo.replace(/\n{3,}/g, "\n\n").trim().slice(0, 7900), "testo"); }
    const all = t.match(/\ballegat[io]\s*[:\-]\s*([\s\S]{3,500}?)(?:\n\s*\n|$)/i); if (all) put("allegati_elenco", all[1].trim(), "allegati");
    put("modo", /\bPEC\b|posta elettronica certificata/i.test(t) ? "PEC (esportazione .eml)" : "E-mail dal Gestionale");
    const pr = t.match(/\b(SEG|PRO|RIF)-20\d{2}-\d{4}\b/); if (pr) put("pratica", pr[0], "pratica collegata");
    return { tipo: "comunicazione", values: v, trovati: ok, avviso: "Comunicazione già inviata: il numero originale resta quello della lettera; dopo il salvataggio imposta lo stato «Inviata» (o «Consegnata»)." };
  }
  function riconosciPatto(t, nomeFile, celle) {
    const v = {}, ok = [];
    const put = (k, x, lab) => { if (x === undefined || x === null || x === "" || (Array.isArray(x) && !x.length)) return; v[k] = x; if (lab) ok.push(lab); };
    const tab = {};
    if (celle && celle.length) {                       // Word: le voci sono nelle tabelle (etichetta a sinistra, testo a destra)
      for (const row of celle) { if (row.length < 2) continue;
        const lab = norm(row[0]).replace(/\(specificare\)/, "").trim(), voce = VOCI_PATTO.find(([, l]) => lab.startsWith(l) || (l === "specificare" && norm(row[1]).startsWith("specificare")));
        if (!voce) continue;
        let val = row.slice(1).join("\n"); if (voce[0] === "sostegno_det") val = val.replace(/^\s*specificare\s*:?/i, "");
        tab[voce[0]] = righePulite(val); }
    }
    /* nei PDF le etichette delle tabelle stanno a metà riga, mescolate al testo: le voci delle tabelle non si separano in modo sicuro */
    const avviso = celle && celle.length ? "" : "Da un PDF le voci delle tabelle (beni, localizzazione, obiettivi, attività, cittadini, durata, risorse, sostegno) non si separano in modo sicuro: le trovi nel testo originale, in fondo al modulo. Con il file Word si compilano tutte.";
    // dichiarante
    const dich = (t.match(/(Il sottoscritto|La sottoscritta)\s+([\s\S]{0,500}?)(?:\n\s*\n|In qualit)/i) || []);
    if (dich[0]) {
      const p = dich[0].replace(/\s+/g, " ");
      put("prop_formula", /sottoscritta/i.test(dich[1]) ? "La sottoscritta" : "Il sottoscritto");
      const n = p.match(/sottoscritt[oa]\s+([^,]+?)\s*,/i); if (n) put("prop_nome", /^[^a-zà-ÿ]+$/.test(n[1]) ? titolo1(n[1]) : n[1].trim(), "proponente");
      const nn = p.match(/nat[oa]\s+a\s+(.+?)\s+il\s+(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})/i); if (nn) { put("prop_nascita_luogo", nn[1].trim()); put("prop_nascita_data", dataDa(nn[2]), "luogo e data di nascita"); }
      const r = p.match(/residente\s+a\s+(.+?)(?:,\s*(?:indirizzo|e-?mail|pec)|\s+[–-]\s*cell|$)/i); if (r) put("prop_residenza", r[1].replace(/[\s,]+$/, ""), "residenza");
      const e = p.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/); if (e) put("prop_email", e[0], "e-mail");
      const c = p.match(/cell(?:ulare)?\.?\s*[:.]?\s*(\+?[\d][\d \-\/.]{5,}\d)/i); if (c) put("prop_tel", c[1].trim(), "cellulare");
    }
    const q = t.match(/In qualità di\s+([^\n]+)/i); if (q) put("prop_qualita", q[1].replace(/\s+/g, " ").replace(/\s+,/g, ",").trim(), "in qualità di");
    const cf = t.match(/codice fiscale\s*\/?\s*(?:partita iva)?\s*\(([^)]+)\)/i); if (cf) put("cf", cf[1].replace(/\s+/g, " ").trim()); else { const cf2 = t.match(/codice fiscale[^\n:]*[:\s]\s*([A-Z0-9]{11,16})\b/i); if (cf2) put("cf", cf2[1]); }
    const sd = t.match(/con sede a\s+(.+?)\s+cap\s+(\d{5})/i); if (sd) { put("sede_comune", sd[1].trim()); put("sede_cap", sd[2], "sede"); }
    const vi = t.match(/(?:^|\n)\s*in\s+((?:via|viale|piazza|corso|largo|strada|località)\b[^\n]+)/i); if (vi) put("sede_indirizzo", vi[1].trim());
    const se = t.slice(sd ? sd.index : 0).match(/indirizzo di posta elettronica\s+([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/i); if (sd && se) put("sede_email", se[1]);
    // propone, voci delle tabelle, chiusura
    const pi = t.search(/(?:^|\n)\s*PROPONE\s*(?:\n|$)/), pf0 = t.search(/bene\s+materiale/i), pf = pi >= 0 && pf0 > pi ? (t.lastIndexOf("\n\n", pf0) > pi ? t.lastIndexOf("\n\n", pf0) : pf0) : pf0;
    if (pi >= 0) put("premessa", righePulite(rifluisci(t.slice(t.indexOf("PROPONE", pi) + 7, pf > pi ? pf : undefined).trim())), "proposta");
    VOCI_PATTO.forEach(([k]) => { if (k !== "sostegno" && tab[k]) put(k, tab[k], k === "beni" ? "beni" : k === "attivita" ? "attività" : k === "sostegno_det" ? "" : k); });
    if (tab.sostegno) {
      const opz = typeof SOSTEGNI !== "undefined" ? SOSTEGNI : [];
      const sel = tab.sostegno.split("\n").filter(l => /^\s*(?:\[\s*[xX]\s*\]|X|x(?=\s)|☒|■|✓|✔)/.test(l)).map(l => norm(l.replace(/^\s*(?:\[\s*[xX]\s*\]|X|x(?=\s)|☒|■|✓|✔)\s*/, "")).replace(/[,.;]+$/, ""))
        .map(l => opz.find(o => norm(o).startsWith(l.slice(0, 18)) || l.startsWith(norm(o).slice(0, 18)))).filter(Boolean);
      put("sostegno", { sel: [...new Set(sel)], other: "" }, sel.length ? "forme di sostegno" : "");
    }
    const fi = t.match(/(La presente proposta di Patto[\s\S]+?\.)(?=\s*(?:\n|$))/i); if (fi) put("finalita", fi[1].replace(/\s+/g, " ").trim(), "avviso di riferimento");
    const dt = [...t.matchAll(/(?:^|\n)\s*([A-ZÀ-Ý][A-Za-zà-ÿ' ]{1,30}),\s*l[iì]['’]?\s*(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{1,2}\s+[a-z]+\s+\d{4})/g)].pop();
    if (dt) { put("luogo_firma", dt[1].trim()); put("data_proposta", dataDa(dt[2]), "data"); }
    // dati per l'archivio
    const rel = (v.premessa || "").replace(/\s+/g, " ").match(/relativ[oa]\s+(?:all['’]\s*|alla\s+|al\s+|ai\s+|agli\s+|a\s+)?(.+?)(?:,|\.|$)/i);
    put("titolo", rel ? rel[1].charAt(0).toUpperCase() + rel[1].slice(1, 90).replace(/\s+\S*$/, rel[1].length > 90 ? "…" : rel[1].slice(90)) : String(nomeFile || "").replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "), "titolo");
    const testoZ = (v.beni || "") + " " + (v.localizzazione || "") + " " + (v.premessa || "");
    const zz = ZONE_BREVI.filter(z => String(z).split(/\s+e\s+|[,/]/).map(w => w.trim()).filter(w => w.length > 3).some(w => new RegExp("\\b" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").test(testoZ)));
    put("zona", zz.length ? { sel: zz, other: "" } : undefined);
    const nr = String(nomeFile || "").match(/(?:patto|n)[\s_\-.]*(\d{1,2})[\s_\-\/]+(20\d{2})/i); if (nr) put("numero", `${+nr[1]}/${nr[2]}`);
    return { tipo: "patto", values: v, trovati: ok.filter(Boolean), avviso };
  }

  /* ------------------------------------------------------------ altri documenti (scheda progetto…): voci cercate per etichetta,
     come le stampa il PDF del Gestionale («Etichetta  valore»). Lascia vuoto quando non trova l'etichetta. */
  function riconosciEtichette(t, tipo) {
    const F = typeof FORMS !== "undefined" ? FORMS[tipo] : null, v = {}, ok = [];
    if (!F) return { tipo, values: v, trovati: ok };
    const tutti = F.sections.flatMap(s => s.fields).filter(f => f.label && !f.ifSet);
    const usa = (f) => f.id && ["text", "area", "date", "email", "tel", "radio"].includes(f.t);
    const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    const hits = [];                                   // ogni etichetta (anche delle voci a scelta) e ogni titolo di sezione chiude la voce precedente
    tutti.forEach(f => { const re = new RegExp("(?:^|\\n)[ \\t]*" + esc(f.label.replace(/\s*\(.*$/, "")) + "(?:\\s*\\([^)\\n]*\\))?[ \\t]*\\*?[ \\t]*[:\\-–]?", "i"); const m = t.match(re); if (m) hits.push({ f, a: m.index, b: m.index + m[0].length }); });
    F.sections.forEach(sz => { const m = t.match(new RegExp("(?:^|\\n)[ \\t]*" + esc(sz.title), "i")); if (m) hits.push({ f: null, a: m.index, b: m.index + m[0].length }); });
    hits.sort((x, y) => x.a - y.a);
    hits.forEach((h, i) => {
      if (!h.f || !usa(h.f)) return;
      let val = t.slice(h.b, i + 1 < hits.length ? hits[i + 1].a : Math.min(t.length, h.b + 3000)).trim();
      if (!val || /^\[\s*[xX ]?\s*\]/.test(val) || /^\(/.test(val)) return;
      if (h.f.t === "date") { val = dataDa(val.slice(0, 40)); if (!val) return; }
      else if (h.f.t === "radio") { const o = (h.f.opts || []).find(o => norm(val).startsWith(norm(o).slice(0, 25))); if (!o) return; val = o; }
      else if (h.f.t !== "area") val = val.split("\n")[0].trim();
      else val = righePulite(rifluisci(val));
      if (!val || val.length > 5000) return;
      v[h.f.id] = val; ok.push(h.f.label.toLowerCase().slice(0, 40));
    });
    return { tipo, values: v, trovati: ok };
  }

  return { testo, riconosci, pdfText, docxText, docxCelle, odtText, unzip };
})();
if (typeof module !== "undefined") module.exports = IMPORTA;
