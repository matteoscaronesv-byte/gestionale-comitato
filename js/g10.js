/*! ver-app:202612311200 */
window.APP_VER = "2.27.0";
;/* Pagina di accesso (2.5.1) comune al Gestionale del Comitato e al Portale dell'ente.
   A sinistra il pannello bordeaux con il logo bianco del Comitato, a destra la scheda di accesso.
   creaAccesso({ el, logo, etichetta, titolo, intro, punti, privacy, scheda, piede }) -> elemento da aggiungere a <body>. */
function creaAccesso(o) {
  "use strict";
  const el = o.el;
  const SV = {
    ok: '<path d="M20 6 9 17l-5-5"/>',
    scudo: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  };
  const ic = (n, cls) => { const s = document.createElement("span"); s.className = cls; s.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SV[n]}</svg>`; return s; };
  const sx = el("div", { class: "pga-sx" },
    el("div", { class: "pga-marchio" },
      o.logoEl ? o.logoEl : o.logo ? el("img", { src: o.logo, alt: (typeof MARCHIO !== "undefined" && MARCHIO.nomeEsteso) || "Logo", width: 347, height: 270 })
        : (() => { const d = el("span", { class: "pga-neutro", "aria-hidden": "true" }); d.innerHTML = '<svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/></svg>'; return d; })(),   // 2.11 nessun logo finché non c'è il marchio
      o.etichetta ? el("span", { class: "pga-tag" }, o.etichetta) : null),
    el("div", { class: "pga-mid" },
      el("h1", {}, o.titolo),
      el("p", { class: "pga-intro" }, o.intro),
      el("ul", { class: "pga-punti" }, (o.punti || []).map(p => el("li", {}, ic("ok", "pga-ok"), el("span", {}, p))))),
    el("p", { class: "pga-priv" }, ic("scudo", "pga-sc"), el("span", {}, o.privacy)));
  const dx = el("div", { class: "pga-dx" },
    el("div", { class: "pga-card" }, ...(o.scheda || [])),
    o.piede ? el("p", { class: "pga-piede" }, o.piede) : null);
  const box = el("div", { class: "pga", id: o.id || "accesso", role: "dialog", "aria-modal": "true", "aria-label": o.titolo }, sx, dx);
  document.body.classList.add("pga-aperto");
  box.chiudi = () => { box.remove(); if (!document.querySelector(".pga")) document.body.classList.remove("pga-aperto"); };
  return box;
}
/* blocchi ricorrenti della scheda */
creaAccesso.info = (el, testo) => { const s = document.createElement("span"); s.className = "pga-sc"; s.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/></svg>'; return el("p", { class: "pga-info" }, s, el("span", {}, testo)); };

/* 2.11.6 logo dell'app sulla pagina di accesso: disegnato su tela (non è un file), senza menu «Salva immagine», trascinamento o selezione.
   Una schermata resta sempre possibile: qui si evita solo lo scaricamento e la copia diretta. */
creaAccesso.logoProtetto = (src, w, h) => {
  const c = document.createElement("canvas"), dpr = Math.min(window.devicePixelRatio || 1, 3);
  c.className = "logo-prot"; c.width = w * dpr; c.height = h * dpr; c.style.width = w + "px"; c.style.height = h + "px";
  c.setAttribute("role", "img"); c.setAttribute("aria-label", "Logo dell'app");
  ["contextmenu", "dragstart", "selectstart", "copy"].forEach(ev => c.addEventListener(ev, e => e.preventDefault()));
  c.disegna = (du) => { if (!du) return; const im = new Image(); im.onload = () => { const x = c.getContext("2d"); x.clearRect(0, 0, c.width, c.height);
      const r = Math.min(c.width / im.width, c.height / im.height), iw = im.width * r, ih = im.height * r; x.drawImage(im, (c.width - iw) / 2, (c.height - ih) / 2, iw, ih); c.classList.add("on"); }; im.src = du; };
  c.disegna(src); return c;
};
/* chiede all'archivio solo il logo dell'app (nessuna chiave) e lo conserva sul dispositivo per gli accessi successivi */
creaAccesso.caricaLogo = async (api, app, chiave) => {
  if (!/^https:\/\/\S+\/exec$|^http:\/\/localhost[:\/]\S*\/exec$/.test(String(api || "").trim())) return null;
  if (app === "gestionale" && window.ICONE_APP) window.ICONE_APP(api);
  try { const r = await fetch(api.trim() + "?logo=" + app, { cache: "no-store" }); const j = await r.json(); if (j && j.logo) { try { localStorage.setItem(chiave, j.logo); if (j.bianco) localStorage.setItem(chiave + "_b", j.bianco); else localStorage.removeItem(chiave + "_b"); } catch (e) { } return { logo: j.logo, bianco: j.bianco || "" }; } } catch (e) { }
  return null;
};
