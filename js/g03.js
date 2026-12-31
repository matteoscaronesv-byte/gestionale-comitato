/*! ver-app:202612311200 */
/* Componenti comuni a Portale e Gestionale: campi, elenchi ripetibili, firma, allegati, validazione */
"use strict";
const UI = (function () {
  const $ = (s, root = document) => root.querySelector(s);
  const el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, "");
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
    return e;
  };
  const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const fmtDate = (v) => { if (!v) return ""; const [y, m, d] = String(v).split("-"); return d ? `${d}/${m}/${y}` : v; };
  const slug = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  const bytesToB64 = (bytes) => { let s = ""; const c = 0x8000; for (let i = 0; i < bytes.length; i += c) s += String.fromCharCode.apply(null, bytes.subarray(i, i + c)); return btoa(s); };
  const b64ToBytes = (b64) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };

  function toast(msg, kind = "") {
    let t = $("#toast"); if (!t) { t = el("div", { id: "toast", role: "status", "aria-live": "polite" }); document.body.append(t); }
    t.textContent = msg; t.className = "show " + kind;
    clearTimeout(toast._t); toast._t = setTimeout(() => t.className = "", kind === "warn" ? 7000 : 4200);
  }

  const visible = (f, values) => (!f.showIf || values[f.showIf[0]] === f.showIf[1]) && (!f.ifSet || !!values[f.ifSet]);
  const ageOf = (iso) => { if (!iso) return null; const b = new Date(iso), n = new Date(); let a = n.getFullYear() - b.getFullYear(); const m = n.getMonth() - b.getMonth(); if (m < 0 || (m === 0 && n.getDate() < b.getDate())) a--; return a; };

  /* store: { values, sigs, atts, readonly, onChange() } */
  function setVal(store, id, v) { store.values[id] = v; refreshVisibility(store); store.onChange && store.onChange(); }

  function refreshVisibility(store) {
    (store.root || document).querySelectorAll(".field[data-show-if]").forEach(w => {
      const [k, val] = JSON.parse(w.dataset.showIf);
      w.hidden = store.values[k] !== val;
    });
    (store.root || document).querySelectorAll(".field[data-if-set]").forEach(w => { w.hidden = !store.values[w.dataset.ifSet]; });
  }

  function fieldInput(f, get, set, store, idp) {
    const v = get();
    const ro = !!store.readonly;
    switch (f.t) {
      case "text": case "email": case "tel":
        return el("input", { type: f.t, id: idp, value: v || "", disabled: ro, maxlength: 500, autocomplete: f.t === "email" ? "email" : f.t === "tel" ? "tel" : f.id === "nome" ? "name" : "off",
          inputmode: f.t === "email" ? "email" : f.t === "tel" ? "tel" : null, autocapitalize: f.t === "email" ? "off" : null, spellcheck: f.t === "email" ? "false" : null,
          oninput: e => set(e.target.value), onblur: f.t === "email" ? (e => { const x = e.target.value.trim(); if (x !== e.target.value) { e.target.value = x; set(x); } }) : null });
      case "date":
        return el("input", { type: "date", id: idp, value: v || "", disabled: ro, oninput: e => set(e.target.value) });
      case "area": { const t = el("textarea", { id: idp, rows: f.rows || 3, disabled: ro, maxlength: 8000, oninput: e => set(e.target.value) }); t.value = v || "";
        if (!f.suggerimenti || ro) return t;                              // 2.10.1 voci pronte (es. Comitati territoriali vicini)
        const det = el("details", { class: "sugg" }, el("summary", {}, f.suggerimentiTitolo || "Aggiungi una voce pronta"),
          el("div", { class: "sugg-l" }, ...f.suggerimenti.map(x => el("button", { type: "button", class: "chipb", onclick: () => { const cur = t.value.trim(); if (cur.split("\n").includes(x)) return; t.value = (cur ? cur + "\n" : "") + x; set(t.value); } }, x))));
        return el("div", {}, t, det); }
      case "radio": {
        const box = el("div", { class: "opts" + (f.vertical ? " vertical" : ""), role: "radiogroup", id: idp });
        const nm = "r_" + idp + "_" + Math.random().toString(36).slice(2, 7);
        f.opts.forEach(o => box.append(el("label", { class: "opt" }, el("input", { type: "radio", name: nm, value: o, checked: v === o, disabled: ro, onchange: () => set(o) }), " ", o)));
        if (!ro) box.append(el("button", { class: "link small clear-choice", type: "button", onclick: () => { box.querySelectorAll("input").forEach(x => x.checked = false); set(""); } }, "annulla scelta"));
        return box;
      }
      case "check": {
        const cur = typeof v === "string" ? { sel: v ? [v] : [], other: "" } : Array.isArray(v) ? { sel: v, other: "" } : { sel: [], other: "", ...(v || {}) }; if (!Array.isArray(cur.sel)) cur.sel = [];
        const box = el("div", { class: "opts", id: idp });
        const upd = (fn) => { const c = get() || { sel: [], other: "" }; fn(c); set({ sel: [...c.sel], other: c.other || "" }); };
        f.opts.forEach(o => box.append(el("label", { class: "opt" }, el("input", { type: "checkbox", disabled: ro, checked: cur.sel.includes(o), onchange: e => upd(c => { c.sel = e.target.checked ? [...c.sel, o] : c.sel.filter(x => x !== o); }) }), " ", o)));
        if (f.other) box.append(el("label", { class: "opt other" }, "Altro: ", el("input", { type: "text", disabled: ro, value: cur.other || "", oninput: e => upd(c => { c.other = e.target.value; }) })));
        return box;
      }
      case "check1":
        return el("label", { class: "opt single" }, el("input", { type: "checkbox", id: idp, disabled: ro, checked: !!v, onchange: e => set(e.target.checked) }), " ", f.text);
      case "geo":
        return geoInput(f, get, set, ro, idp);
    }
    return el("span");
  }

  /* ---------------- mappa (Leaflet + OpenStreetMap) ---------------- */
  const GEO = {
    ok: () => !!window.L,
    /* Sfondi della mappa. OpenStreetMap (tile.openstreetmap.org) non si usa più: alle pagine senza indirizzo di
       provenienza (Gestionale aperto da file, Portale dentro Google Apps Script) risponde con una tessera
       «Access blocked» che il browser considera caricata, quindi non scatta nemmeno la riserva. CARTO dal 2026
       chiede una chiave API. Si usano solo i servizi gratuiti Esri, che rispondono in ogni caso.
       Le chiavi "osm" e "carto" restano per compatibilità con la scelta salvata sui dispositivi. */
    SFONDI: [
      { k: "osm", nome: "Mappa", url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", o: { maxZoom: 20, maxNativeZoom: 19, attribution: "© Esri, HERE, Garmin, © <a href=\"https://www.openstreetmap.org/copyright\" target=\"_blank\" rel=\"noopener\">OpenStreetMap</a>" } },
      { k: "sat", nome: "Satellite", url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", o: { maxZoom: 20, maxNativeZoom: 19, attribution: "Immagini © Esri, Maxar, Earthstar Geographics" },
        sopra: ["https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}", "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"] },
      { k: "carto", nome: "Topografica", url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}", o: { maxZoom: 20, maxNativeZoom: 19, attribution: "© Esri, HERE, Garmin, © <a href=\"https://www.openstreetmap.org/copyright\" target=\"_blank\" rel=\"noopener\">OpenStreetMap</a>" } },
    ],
    tiles(map) {                       // sfondo con pulsanti Mappa / Satellite, scelta ricordata, ripiego automatico se il server non risponde
      const S0 = GEO.SFONDI, groups = S0.map(x => { const base = L.tileLayer(x.url, x.o); return { base, g: L.layerGroup([base, ...(x.sopra || []).map(u => L.tileLayer(u, { maxZoom: 20, maxNativeZoom: 19 }))]) }; });
      let cur = -1, ok = 0, err = 0;
      const btns = [];
      const pick = (i, save) => {
        if (i === cur) return; if (cur >= 0) map.removeLayer(groups[cur].g);
        cur = i; ok = 0; err = 0; groups[i].g.addTo(map);
        btns.forEach((b, j) => b.classList.toggle("on", j === i));
        if (save) { try { localStorage.setItem("ct-sfondo", S0[i].k); } catch (e) { } }
      };
      groups.forEach((x, i) => { x.base.on("tileload", () => { if (i === cur) ok++; }); x.base.on("tileerror", () => { if (i !== cur) return; err++; if (!ok && err >= 3) { if (i === 1) pick(0); else if (i === 0) pick(2); } }); });
      const Ctl = L.Control.extend({ options: { position: "topright" }, onAdd() {
        const box = L.DomUtil.create("div", "geo-sw"); L.DomEvent.disableClickPropagation(box);
        [0, 1].forEach(i => { const b = L.DomUtil.create("button", "", box); b.type = "button"; b.textContent = S0[i].nome; b.onclick = (e) => { e.preventDefault(); pick(i, true); }; btns.push(b); });
        return box; } });
      new Ctl().addTo(map);
      let pref = 1; try { const k = localStorage.getItem("ct-sfondo"), j = S0.findIndex(x => x.k === k); if (j >= 0) pref = j; } catch (e) { }   // satellite, salvo scelta diversa
      pick(pref);
      return groups[pref].base;
    },
    pin: (color, label) => L.divIcon({ className: "pin-wrap", html: `<span class="pin" style="--c:${color || "#8b1e1e"}"><b>${label || ""}</b></span>`, iconSize: [28, 36], iconAnchor: [14, 34], popupAnchor: [0, -30] }),
    pinGrande: (label) => L.divIcon({ className: "pin-wrap", html: `<span class="pin pin-g" style="--c:#c62828"><b>${label || "●"}</b></span>`, iconSize: [40, 50], iconAnchor: [20, 48], popupAnchor: [0, -42] }),
    MAX: 10,
    punti(v) {                       // tutti i punti di un valore «geo» (vecchio formato a punto unico compreso)
      if (!v || typeof v !== "object") return [];
      const l = Array.isArray(v.punti) && v.punti.length ? v.punti : [v];
      return l.filter(p => GEO.valid(p)).slice(0, 10).map(p => ({ lat: +p.lat, lng: +p.lng }));
    },
    daPunti(l) { const p = l[0]; return l.length > 1 ? { lat: p.lat, lng: p.lng, punti: l.map(x => ({ lat: x.lat, lng: x.lng })) } : { lat: p.lat, lng: p.lng }; },
    fmtTutti: (v) => GEO.punti(v).map(p => GEO.fmt(p)).join("; "),
    fmt: (p) => p && isFinite(p.lat) && isFinite(p.lng) ? `${(+p.lat).toFixed(5)}, ${(+p.lng).toFixed(5)}` : "",
    // N.B. niente "//" dentro le stringhe con apici inversi: il servizio HTML di Apps Script le scambia per commenti
    osm: (p) => "https:" + "/" + "/www.openstreetmap.org/?mlat=" + (+p.lat).toFixed(6) + "&mlon=" + (+p.lng).toFixed(6) + "#map=18/" + (+p.lat).toFixed(6) + "/" + (+p.lng).toFixed(6),
    valid: (p) => !!(p && isFinite(p.lat) && isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180),
    whenVisible(node, fn) {            // inizializza la mappa solo quando il riquadro è nel documento e ha una dimensione
      let tries = 0;
      const go = () => { if (node.isConnected && node.offsetWidth > 0) fn(); else if (tries++ < 400) setTimeout(go, 50); };
      setTimeout(go, 0);
    },
  };

  /* 2.7.1: più punti per lo stesso modulo. Valore: { lat, lng } (primo punto, compatibile con le versioni precedenti)
     più, se i punti sono 2 o più, punti: [{ lat, lng }, …] (al massimo GEO.MAX). */
  function geoInput(f, get, set, ro, idp) {
    const cfg = (typeof MAPPA !== "undefined" && MAPPA) || { centro: [44.333, 8.44], zoom: 13 };
    const box = el("div", { class: "geo", id: idp });
    const info = el("div", { class: "geo-info" });
    const lista = () => GEO.punti(get());
    const salva = (l) => { set(l.length ? GEO.daPunti(l) : ""); };
    let map = null, layer = null;
    const disegna = (adatta) => {
      showInfo();
      if (!map) return;
      layer.clearLayers();
      const l = lista();
      l.forEach((p, i) => {
        const m = L.marker([p.lat, p.lng], { icon: GEO.pinGrande(l.length > 1 ? String(i + 1) : ""), draggable: !ro, keyboard: false, title: "Punto " + (i + 1) }).addTo(layer);
        m.on("dragend", () => { const ll = m.getLatLng(), x = lista(); x[i] = { lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) }; salva(x); disegna(); });
      });
      if (adatta && l.length > 1) map.fitBounds(L.latLngBounds(l.map(p => [p.lat, p.lng])).pad(0.25), { maxZoom: 17 });
      else if (adatta && l.length === 1) map.setView([l[0].lat, l[0].lng], Math.max(map.getZoom(), 17));
    };
    const aggiungi = (p, zoom) => {
      const l = lista();
      if (l.length >= GEO.MAX) { toast("Puoi indicare al massimo " + GEO.MAX + " punti: togline uno per aggiungerne un altro.", "warn"); return; }
      l.push({ lat: +(+p.lat).toFixed(6), lng: +(+p.lng).toFixed(6) }); salva(l); disegna(false);
      if (zoom && map) map.setView([p.lat, p.lng], Math.max(map.getZoom(), zoom));
    };
    const togli = (i) => { const l = lista(); l.splice(i, 1); salva(l); disegna(); };
    function showInfo() {
      const l = lista(); info.innerHTML = "";
      if (!l.length) { info.append(el("span", { class: "muted" }, ro ? "Nessun punto indicato." : "Nessun punto indicato: tocca la mappa nel luogo della segnalazione. Puoi indicare anche più punti (fino a " + GEO.MAX + ").")); return; }
      info.append(el("div", { class: "geo-n" }, l.length === 1 ? "📍 1 punto indicato" : "📍 " + l.length + " punti indicati"),
        el("ol", { class: "geo-l" }, l.map((p, i) => el("li", {}, el("span", { class: "geo-k" }, String(i + 1)), el("span", { class: "mono" }, GEO.fmt(p)), " ",
          el("a", { href: GEO.osm(p), target: "_blank", rel: "noopener" }, "apri"),
          ro ? null : el("button", { type: "button", class: "link small geo-x", "aria-label": "Togli il punto " + (i + 1), onclick: () => togli(i) }, "✕ togli")))));
      if (!ro) info.append(el("p", { class: "hint" }, l.length < GEO.MAX ? "Tocca di nuovo la mappa per aggiungere un altro punto; trascina un segnaposto per spostarlo." : "Hai raggiunto il massimo di " + GEO.MAX + " punti."));
    }
    if (!GEO.ok()) {                   // senza mappa (es. libreria non caricata): coordinate a mano, un punto per riga
      const inp = el("textarea", { rows: 2, disabled: ro, placeholder: "es. 44.32451, 8.45632 (un punto per riga)", value: lista().map(GEO.fmt).join("\n"),
        oninput: e => { const l = []; e.target.value.split(/\n|;/).forEach(r => { const m = r.match(/(-?\d+(?:[.,]\d+)?)\s*[,; ]\s*(-?\d+(?:[.,]\d+)?)/); if (m) l.push({ lat: +m[1].replace(",", "."), lng: +m[2].replace(",", ".") }); }); salva(l.filter(GEO.valid).slice(0, GEO.MAX)); showInfo(); } });
      box.append(inp, info); showInfo(); return box;
    }
    const mapDiv = el("div", { class: "geo-map", role: "application", "aria-label": "Mappa per indicare uno o più punti" });
    if (!ro) {
      const q = el("input", { type: "search", placeholder: "Cerca via e civico (es. Via Crispi 10)", "aria-label": "Cerca indirizzo" });
      const res = el("div", { class: "geo-res" });
      const doSearch = async () => {
        const txt = q.value.trim(); if (!txt) return;
        res.innerHTML = ""; res.append(el("span", { class: "muted" }, "Ricerca…"));
        try {
          const ct = (typeof MARCHIO !== "undefined" && MARCHIO.citta) || "", qq = txt + (!ct || new RegExp(ct, "i").test(txt) ? "" : ", " + ct);
          let list = [];
          try {                          // Photon (dati OpenStreetMap): non richiede l'indirizzo di provenienza
            const r = await fetch("https://photon.komoot.io/api/?limit=5&lat=44.33&lon=8.44&bbox=8.30,44.27,8.56,44.40&q=" + encodeURIComponent(qq));
            const j = await r.json();
            list = (j.features || []).map(ft => { const p = ft.properties || {}; return { lat: ft.geometry.coordinates[1], lon: ft.geometry.coordinates[0],
              display_name: [p.name, [p.street, p.housenumber].filter(Boolean).join(" "), p.district || p.locality, p.city].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(", ") }; });
          } catch (e) { }
          if (!list.length) {
            const r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=it&accept-language=it&viewbox=8.33,44.39,8.52,44.29&q=" + encodeURIComponent(qq));
            list = await r.json();
          }
          res.innerHTML = "";
          if (!list.length) { res.append(el("span", { class: "muted" }, "Nessun risultato: prova a toccare direttamente la mappa.")); return; }
          list.forEach(x => res.append(el("button", { type: "button", class: "link small", onclick: () => { aggiungi({ lat: +x.lat, lng: +x.lon }, 18); res.innerHTML = ""; } }, "＋ " + x.display_name)));
        } catch (e) { res.innerHTML = ""; res.append(el("span", { class: "muted" }, "Ricerca non disponibile: tocca direttamente la mappa.")); }
      };
      q.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); doSearch(); } });
      box.append(el("div", { class: "geo-tools" }, q,
        el("button", { type: "button", class: "btn small", onclick: doSearch }, "Cerca"),
        "geolocation" in navigator ? el("button", { type: "button", class: "btn small ghost", onclick: () => navigator.geolocation.getCurrentPosition(p => aggiungi({ lat: p.coords.latitude, lng: p.coords.longitude }, 18), () => toast("Posizione non disponibile: controlla i permessi del browser.", "warn"), { enableHighAccuracy: true, timeout: 15000 }) }, "📍 La mia posizione") : null,
        el("button", { type: "button", class: "link small", onclick: () => { if (lista().length > 1 && !confirm("Togliere tutti i " + lista().length + " punti?")) return; salva([]); disegna(); } }, "togli tutti i punti")), res);
    }
    box.append(mapDiv, info);
    GEO.whenVisible(mapDiv, () => {
      if (map) return;
      const l = lista();
      map = L.map(mapDiv, { scrollWheelZoom: false, tap: true }).setView(l.length ? [l[0].lat, l[0].lng] : cfg.centro, l.length ? 17 : cfg.zoom);
      GEO.tiles(map);
      layer = L.layerGroup().addTo(map);
      if (!ro) map.on("click", e => aggiungi(e.latlng));
      disegna(true);
      setTimeout(() => { map.invalidateSize(); if (l.length > 1) disegna(true); }, 200);
    });
    showInfo();
    return box;
  }

  function renderField(f, store) {
    const wrap = el("div", { class: "field", "data-id": f.id || "" });
    if (f.showIf) wrap.dataset.showIf = JSON.stringify(f.showIf);
    if (f.ifSet) wrap.dataset.ifSet = f.ifSet;
    const lab = el("label", { class: "lab", for: "f_" + f.id }, f.label, f.req ? el("span", { class: "req", "aria-hidden": "true" }, " *") : null);
    if (f.t === "info") { wrap.append(el("div", { class: "lab" }, f.label), el("p", { class: "info" }, f.text)); return wrap; }
    wrap.append(lab);
    if (f.hint) wrap.append(el("p", { class: "hint" }, f.hint));
    if (f.t === "sign") { wrap.append(renderSign(f, store)); return wrap; }
    if (f.t === "grid") { wrap.append(renderGrid(f, store)); return wrap; }
    if (f.t === "items") { wrap.append(renderItems(f, store)); return wrap; }
    wrap.append(fieldInput(f, () => store.values[f.id], v => setVal(store, f.id, v), store, "f_" + f.id));
    return wrap;
  }

  function renderGrid(f, store) {
    const g = store.values[f.id] || {};
    const box = el("div", { class: "grid" });
    box.append(el("div", { class: "grid-row head" }, f.cols.map(c => el("span", {}, c))));
    f.rows.forEach((r, ri) => box.append(el("div", { class: "grid-row" }, el("span", { class: "grid-lab" }, r),
      f.cols.slice(1).map((c, ci) => { const k = ri + "_" + ci;
        const t = el("textarea", { rows: 2, disabled: !!store.readonly, "aria-label": r + " – " + c, oninput: e => { const gg = { ...(store.values[f.id] || {}) }; gg[k] = e.target.value; setVal(store, f.id, gg); } });
        t.value = g[k] || ""; return t; }))));
    return box;
  }

  function renderItems(f, store) {
    const box = el("div", { class: "items" });
    const draw = () => {
      box.innerHTML = "";
      const list = store.values[f.id] || [];
      list.forEach((item, i) => {
        const card = el("div", { class: "item" }, el("div", { class: "item-h" }, el("b", {}, `${f.label} ${i + 1}`),
          store.readonly ? null : el("span", {},
            el("button", { class: "icon", type: "button", title: "Su", disabled: i === 0, onclick: () => { const l = [...list]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; setVal(store, f.id, l); draw(); } }, "↑"),
            el("button", { class: "icon", type: "button", title: "Giù", disabled: i === list.length - 1, onclick: () => { const l = [...list]; [l[i + 1], l[i]] = [l[i], l[i + 1]]; setVal(store, f.id, l); draw(); } }, "↓"),
            el("button", { class: "icon del", type: "button", title: "Elimina", onclick: () => { const l = [...list]; l.splice(i, 1); setVal(store, f.id, l); draw(); } }, "✕"))));
        f.fields.forEach(sf => {
          const w = el("div", { class: "subfield" }, el("label", { class: "lab sub", for: `f_${f.id}_${i}_${sf.id}` }, sf.label));
          if (sf.hint) w.append(el("p", { class: "hint" }, sf.hint));
          w.append(fieldInput(sf, () => (store.values[f.id] || [])[i]?.[sf.id], v => { const l = [...(store.values[f.id] || [])]; l[i] = { ...(l[i] || {}), [sf.id]: v }; setVal(store, f.id, l); }, store, `f_${f.id}_${i}_${sf.id}`));
          card.append(w);
        });
        box.append(card);
      });
      if (!store.readonly) box.append(el("button", { class: "btn", type: "button", onclick: () => { setVal(store, f.id, [...(store.values[f.id] || []), {}]); draw(); } }, `+ Aggiungi ${f.label.toLowerCase()}`));
    };
    if (!store.values[f.id] || !store.values[f.id].length) store.values[f.id] = [{}];
    draw();
    return box;
  }

  function renderSign(f, store) {
    const box = el("div", { class: "sign" });
    const cv = el("canvas", { width: 600, height: 180, "aria-label": "Area per la firma" });
    const ctx = cv.getContext("2d");
    const paint = () => { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); ctx.strokeStyle = "#ccc"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(20, 150); ctx.lineTo(580, 150); ctx.stroke(); };
    paint();
    if (store.sigs[f.id]) { const im = new Image(); im.onload = () => ctx.drawImage(im, 0, 0, cv.width, cv.height); im.src = store.sigs[f.id]; }
    if (store.readonly) { box.append(cv); return box; }
    let drawing = false, dirty = false;
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.addEventListener("pointerdown", e => { drawing = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { } const [x, y] = pos(e); ctx.strokeStyle = "#111"; ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x, y); e.preventDefault(); });
    cv.addEventListener("pointermove", e => { if (!drawing) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); dirty = true; e.preventDefault(); });
    const end = () => { if (drawing) { drawing = false; if (dirty) { store.sigs[f.id] = cv.toDataURL("image/png"); store.sigsChanged = store.sigsChanged || {}; store.sigsChanged[f.id] = 1; if (store.values[f.id + "_da"]) { delete store.values[f.id + "_da"]; const c = box.querySelector(".sign-da"); if (c) c.textContent = ""; } store.onChange && store.onChange(); } } };
    ["pointerup", "pointercancel", "pointerleave"].forEach(ev => cv.addEventListener(ev, end));
    const chi = el("p", { class: "hint sign-da" }, store.values[f.id + "_da"] ? "Firmato come " + store.values[f.id + "_da"] : "");
    const segna = (dataUrl, da) => { store.sigs[f.id] = dataUrl; store.sigsChanged = store.sigsChanged || {}; store.sigsChanged[f.id] = 1;
      if (da) store.values[f.id + "_da"] = da; else delete store.values[f.id + "_da"]; chi.textContent = da ? "Firmato come " + da : ""; store.onChange && store.onChange(); };
    /* compilazioni del Direttivo: la firma grafica del Coordinatore salvata nell'archivio, al posto della firma a mano */
    const coord = store.firmaCoord && typeof API.firmaPropria === "function" ? el("button", { class: "btn small", type: "button", onclick: async () => {
      let r; try { r = await API.firmaPropria(); } catch (e) { toast(e.message || String(e), "warn"); return; }
      if (!r) return;
      const im = new Image(); im.onload = () => { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); const k = Math.min((cv.width - 60) / im.width, 130 / im.height), w = im.width * k, h = im.height * k;
        ctx.drawImage(im, (cv.width - w) / 2, 145 - h, w, h); dirty = false; segna(cv.toDataURL("image/png"), r.nome + " (" + (r.ruolo || "Coordinatore") + ")"); };
      im.src = r.img; } }, "✍ Usa la mia firma di Coordinatore") : null;
    box.append(cv, el("div", { class: "sign-bar" }, el("span", { class: "hint" }, "Firma con il dito o con il mouse"), coord,
      el("button", { class: "link small", type: "button", onclick: () => { paint(); dirty = false; segna("", ""); } }, "Cancella firma")), chi);
    return box;
  }

  const EXT_MIME = { pdf: "application/pdf", doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", odt: "application/vnd.oasis.opendocument.text",
    xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ods: "application/vnd.oasis.opendocument.spreadsheet", txt: "text/plain", heic: "image/heic", heif: "image/heif", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };
  const SAFE_MIME = /^(image\/(jpeg|png|webp|heic|heif|gif)|application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet)|application\/vnd\.oasis\.opendocument\.(text|spreadsheet)|application\/vnd\.ms-excel|text\/plain)$/i;
  const mimeOf = (file) => { const ext = (file.name.match(/\.([a-z0-9]+)$/i) || [])[1]; return (ext && EXT_MIME[ext.toLowerCase()]) || file.type || "application/octet-stream"; };
  /* -------- allegati: store.atts = [{kind:'image'|'pdf'|'other'|'paper', name, mime, title, desc, data(dataURL img) | b64, fileId(server), local:true}] */
  function renderAttachments(store, opts = {}) {
    const RO = opts.readonly !== undefined ? !!opts.readonly : !!store.readonly;
    const sec = el("section", { class: "sec", id: "atts" }, el("h3", {}, opts.title || "Foto e allegati"));
    if (opts.hint) sec.append(el("p", { class: "note" }, opts.hint));
    const list = el("div", { class: "att-list" });
    const draw = () => {
      list.innerHTML = "";
      if (!store.atts.length) { list.append(el("p", { class: "empty" }, "Nessun allegato.")); return; }
      store.atts.forEach((a, i) => {
        const thumb = a.kind === "image" && a.data ? el("img", { src: a.data, alt: "" }) :
          el("div", { class: "ficon" }, a.kind === "pdf" ? "PDF" : a.kind === "paper" ? "carta" : a.kind === "image" ? "FOTO" : ((a.name || "").split(".").pop() || "file").slice(0, 4).toUpperCase());
        const editable = !RO && (a.local || opts.editServer);
        list.append(el("div", { class: "att" },
          el("div", { class: "att-n" }, String(i + 1)), thumb,
          el("div", { class: "att-body" },
            a.name ? el("div", { class: "att-file" }, a.name + (a.fileId && !a.local ? " · in archivio" : "")) : null,
            editable ? el("input", { type: "text", placeholder: "Titolo dell'allegato", value: a.title || "", oninput: e => { a.title = e.target.value; store.onChange && store.onChange(); } }) : el("div", {}, el("b", {}, a.title || "")),
            editable ? (() => { const t = el("textarea", { rows: 2, placeholder: "Descrizione", oninput: e => { a.desc = e.target.value; store.onChange && store.onChange(); } }); t.value = a.desc || ""; return t; })() : (a.desc ? el("div", { class: "hint" }, a.desc) : null),
            opts.onOpen && a.fileId ? el("button", { class: "link small", type: "button", onclick: () => opts.onOpen(a) }, "Apri / scarica") : null),
          !RO && !a.local && a.fileId && opts.canDelete ? el("div", { class: "att-tools" },
            el("button", { class: "icon del", title: "Elimina l'allegato", "aria-label": "Elimina l'allegato " + (a.title || a.name || ""), type: "button", onclick: () => {
              if (!confirm(`Eliminare l'allegato «${a.title || a.name || "senza nome"}»?\n\nVerrà tolto dal documento quando salvi e il file andrà nel cestino di Drive (recuperabile per 30 giorni). Resta traccia in cronologia.`)) return;
              store.atts.splice(i, 1); draw(); store.onChange && store.onChange(); toast("Allegato tolto: sarà eliminato quando salvi il documento.", "ok"); } }, "✕")) :
          editable ? el("div", { class: "att-tools" },
            el("button", { class: "icon", title: "Su", type: "button", disabled: i === 0, onclick: () => { [store.atts[i - 1], store.atts[i]] = [store.atts[i], store.atts[i - 1]]; draw(); store.onChange && store.onChange(); } }, "↑"),
            el("button", { class: "icon", title: "Giù", type: "button", disabled: i === store.atts.length - 1, onclick: () => { [store.atts[i + 1], store.atts[i]] = [store.atts[i], store.atts[i + 1]]; draw(); store.onChange && store.onChange(); } }, "↓"),
            el("button", { class: "icon del", title: "Rimuovi", type: "button", onclick: () => { store.atts.splice(i, 1); draw(); store.onChange && store.onChange(); } }, "✕")) : el("div")));
      });
    };
    if (!RO) {
      const add = async (files) => {
        const max = opts.maxFiles || 12, maxBytes = (opts.maxMB || 18) * 1048576;
        /* 2.12 riga «Carico l'allegato…» con la rotellina mentre i file vengono letti e ridotti */
        const ld = files.length ? el("div", { class: "att att-load", role: "status", "aria-live": "polite" }) : null; let k = 0;
        if (ld) { list.querySelectorAll(":scope > .empty").forEach(x => x.remove()); list.append(ld); sec.querySelectorAll(".att-buttons .btn").forEach(b => b.disabled = true); }
        try {
        for (const file of files) {
          if (ld) { ld.innerHTML = ""; ld.append(el("span", { class: "spinner", "aria-hidden": "true" }), el("div", { class: "att-body" }, el("b", {}, files.length > 1 ? `Carico l'allegato ${++k} di ${files.length}…` : "Carico l'allegato…"), el("div", { class: "hint" }, file.name))); }
          if (store.atts.filter(a => a.local).length >= max) { toast(`Puoi allegare al massimo ${max} file.`, "warn"); break; }
          const base = file.name.replace(/\.[^.]+$/, "");
          try {
            if (/^image\/(jpeg|png|webp|gif|bmp)$/.test(file.type) || (file.type.startsWith("image/") && !/heic|heif/i.test(file.type))) {
              store.atts.push({ local: true, kind: "image", name: file.name.replace(/\.[^.]+$/, ".jpg"), mime: "image/jpeg", title: base, desc: "", data: await shrinkImage(file) });
            } else {
              const mime = mimeOf(file);
              if (opts.onlySafe && !SAFE_MIME.test(mime)) { toast(`«${file.name}»: tipo di file non ammesso. Puoi allegare foto, PDF, documenti Word/LibreOffice o fogli di calcolo.`, "warn"); continue; }
              const buf = new Uint8Array(await file.arrayBuffer());
              const isPdf = mime === "application/pdf";
              store.atts.push({ local: true, kind: isPdf ? "pdf" : "other", name: file.name, mime, title: base, desc: "", b64: bytesToB64(buf) });
              if (/heic|heif/i.test(file.type) || /\.hei[cf]$/i.test(file.name)) toast(`«${file.name}» (formato HEIC) sarà conservato come file allegato.`, "warn");
            }
          } catch (err) {
            if (opts.onlySafe && !SAFE_MIME.test(mimeOf(file))) { toast(`«${file.name}» non leggibile.`, "warn"); continue; }
            const buf = new Uint8Array(await file.arrayBuffer());
            store.atts.push({ local: true, kind: "other", name: file.name, mime: file.type || "application/octet-stream", title: base, desc: "", b64: bytesToB64(buf) });
          }
          const total = store.atts.reduce((s, a) => s + (a.b64 ? a.b64.length * 0.75 : a.data ? a.data.length * 0.75 : 0), 0);
          if (total > maxBytes) { store.atts.pop(); toast(`Allegati troppo pesanti (massimo ${opts.maxMB || 18} MB in tutto): «${file.name}» non è stato aggiunto.`, "warn"); }
        }
        } finally { if (ld) { ld.remove(); sec.querySelectorAll(".att-buttons .btn").forEach(b => b.disabled = false); } }
        draw(); store.onChange && store.onChange();
      };
      const photoIn = el("input", { type: "file", accept: "image/*", multiple: true, hidden: true, onchange: async e => { await add([...e.target.files]); e.target.value = ""; } });
      const fileIn = el("input", { type: "file", multiple: true, hidden: true, accept: opts.onlySafe ? ".pdf,.doc,.docx,.odt,.xls,.xlsx,.ods,.txt,image/*" : null, onchange: async e => { await add([...e.target.files]); e.target.value = ""; } });
      sec.append(photoIn, fileIn, el("div", { class: "att-buttons" },
        el("button", { class: "btn", type: "button", onclick: () => photoIn.click() }, "+ Foto"),
        el("button", { class: "btn", type: "button", onclick: () => fileIn.click() }, "+ Documento"), ...(opts.extra || []),
        opts.paper === false ? null : el("button", { class: "btn ghost", type: "button", onclick: () => { store.atts.push({ local: true, kind: "paper", name: "", title: "", desc: "" }); draw(); store.onChange && store.onChange(); } }, "+ Riga senza file")));
    }
    sec.append(list);
    draw();
    sec.redraw = draw;
    return sec;
  }

  function shrinkImage(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file); const im = new Image();
      im.onload = () => { const max = 1800; let w = im.width, h = im.height; const k = Math.min(1, max / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
        const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
        URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.82)); };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("img")); };
      im.src = url;
    });
  }

  function missing(F, values, sigs) {
    const out = [];
    for (const s of F.sections) for (const f of s.fields) {
      if (!visible(f, values)) continue;
      const v = values[f.id];
      if (f.minAge && v && ageOf(v) < f.minAge) { out.push({ f, msg: `età minima ${f.minAge} anni` }); continue; }
      if (f.t === "email" && v && String(v).trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(String(v).trim())) { out.push({ f, msg: "indirizzo e-mail non valido (es. nome@esempio.it)" }); continue; }
      if (f.t === "tel" && v && String(v).trim() && !/^\+?[\d\s./()-]{6,20}$/.test(String(v).trim())) { out.push({ f, msg: "numero di telefono non valido: usa solo cifre, spazi e il segno +" }); continue; }
      if (!f.req) continue;
      let empty;
      if (f.t === "check") empty = !(v && (typeof v === "string" ? v.trim() : Array.isArray(v) ? v.length : ((v.sel || []).length || (v.other || "").trim())));
      else if (f.t === "check1") empty = !v;
      else if (f.t === "items") empty = !(v && v.some(it => Object.values(it || {}).some(x => x && String(x).trim())));
      else if (f.t === "sign") empty = !(sigs && sigs[f.id]);
      else empty = !(v && String(v).trim());
      if (f.t === "email" && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { out.push({ f, msg: "indirizzo e-mail non valido" }); continue; }
      if (empty) out.push({ f, msg: "obbligatorio" });
    }
    return out;
  }

  function renderForm(F, store, container, opts = {}) {
    store.root = container;
    for (const s of F.sections) for (const f of s.fields) { if (f.today && !store.values[f.id]) store.values[f.id] = today(); if (f.def !== undefined && store.values[f.id] === undefined && !store.readonly) store.values[f.id] = f.def; }
    if (F.box && opts.box !== false) container.append(el("div", { class: "box" }, el("strong", {}, F.box.title), el("ul", {}, F.box.lines.map(l => el("li", {}, l)))));
    if (!store.readonly) container.append(el("p", { class: "req-note" }, "Le voci con * sono obbligatorie."));
    const secs = [];
    F.sections.forEach(s => {
      const sec = el("section", { class: "sec" }, el("h3", {}, s.title));
      if (s.note) sec.append(el("p", { class: "note" }, s.note));
      s.fields.forEach(f => sec.append(renderField(f, store)));
      container.append(sec); secs.push(sec);
    });
    refreshVisibility(store);
    return secs;
  }

  function clearErr(w) { w.classList.remove("err"); const m = w.querySelector(".errmsg"); if (m) m.remove(); w.querySelectorAll("[aria-invalid]").forEach(x => x.removeAttribute("aria-invalid")); }
  function markMissing(container, miss, opts = {}) {
    container.querySelectorAll(".field.err").forEach(clearErr);
    miss.forEach(({ f, msg }) => { const w = container.querySelector(`.field[data-id="${f.id}"]`); if (!w) return;
      w.classList.add("err"); const mid = "err_" + f.id; w.append(el("p", { class: "errmsg", id: mid, role: "alert" }, "⚠ " + msg));
      w.querySelectorAll("input,textarea,select").forEach(x => { x.setAttribute("aria-invalid", "true"); x.setAttribute("aria-describedby", mid); });
      const off = () => { clearErr(w); w.removeEventListener("input", off); w.removeEventListener("change", off); };
      w.addEventListener("input", off); w.addEventListener("change", off); });
    const first = container.querySelector(".field.err");
    if (first && opts.scroll !== false) { first.scrollIntoView({ behavior: "smooth", block: "center" }); const i = first.querySelector("input:not([type=radio]):not([type=checkbox]),textarea"); if (i) setTimeout(() => i.focus({ preventScroll: true }), 350); }
  }

  const API = {};
  return { API, $, el, today, fmtDate, slug, toast, bytesToB64, b64ToBytes, visible, renderForm, renderField, renderAttachments, missing, markMissing, refreshVisibility, GEO };
})();

;/* Generatore del PDF finale (pdf-lib). data = { values, sigs:{id:dataURL}, riservato, atts:[...], meta:{id, stato, ricevuto, origine, assegnato, note:[]} } */
"use strict";
const PDFGEN = (function () {
  const NOME_EST_ = () => (typeof MARCHIO !== "undefined" && MARCHIO.nomeEsteso) || "Comitato";
  const fmtDate = (v) => { if (!v) return ""; const [y, m, d] = String(v).split("-"); return d ? `${d}/${m}/${y}` : v; };
  const b64ToBytes = (b64) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const duBytes = (du) => b64ToBytes(String(du).split(",")[1]);
  const visible = (f, values) => (!f.showIf || values[f.showIf[0]] === f.showIf[1]) && (!f.ifSet || !!values[f.ifSet]) && !f.noPdf;

  /* Mappa statica per il PDF: compone le tessere OpenStreetMap attorno al punto (se raggiungibili) */
  async function staticMap(p, o = {}) {
    if (typeof document === "undefined") return null;
    const pts = (UI.GEO.punti(p).length ? UI.GEO.punti(p) : [p]), W = o.w || 640, H = o.h || 300, TS = 256;
    const proj = (q, z) => { const n = Math.pow(2, z), la = +q.lat * Math.PI / 180; return [(+q.lng + 180) / 360 * n * TS, (1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2 * n * TS]; };
    let z = o.zoom || 17;                         // 2.7.1: con più punti si sceglie lo zoom che li contiene tutti
    if (pts.length > 1) for (z = 17; z > 11; z--) { const xy = pts.map(q => proj(q, z)), xs = xy.map(a => a[0]), ys = xy.map(a => a[1]); if (Math.max(...xs) - Math.min(...xs) <= W - 90 && Math.max(...ys) - Math.min(...ys) <= H - 80) break; }
    const n = Math.pow(2, z), XY = pts.map(q => proj(q, z)), xs = XY.map(a => a[0]), ys = XY.map(a => a[1]);
    const px = (Math.min(...xs) + Math.max(...xs)) / 2, py = (Math.min(...ys) + Math.max(...ys)) / 2 - (pts.length > 1 ? 10 : 0);
    const x0 = px - W / 2, y0 = py - H / 2;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const g = cv.getContext("2d"); g.fillStyle = "#eee"; g.fillRect(0, 0, W, H);
    const load = (url) => new Promise((res) => { const im = new Image(); im.crossOrigin = "anonymous"; const t = setTimeout(() => res(null), 6000);
      im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); }; im.src = url; });
    /* Fonti delle tessere, in ordine: tutte le tessere della mappa vengono dalla stessa fonte (niente stili misti).
       Solo Esri: OpenStreetMap senza indirizzo di provenienza dà una tessera «Access blocked», CARTO chiede una chiave API.
       (niente apici inversi con indirizzi: Apps Script li scambierebbe per commenti) */
    const ESRI = "https:" + "/" + "/server.arcgisonline.com/ArcGIS/rest/services/";
    const FONTI = [
      { url: (X, Y) => ESRI + "World_Street_Map/MapServer/tile/" + z + "/" + Y + "/" + X, cr: "© Esri, HERE, Garmin, OpenStreetMap contributors" },
      { url: (X, Y) => ESRI + "World_Topo_Map/MapServer/tile/" + z + "/" + Y + "/" + X, cr: "© Esri, HERE, Garmin, OpenStreetMap contributors" },
    ];
    const tess = [];
    for (let tx = Math.floor(x0 / TS); tx <= Math.floor((x0 + W) / TS); tx++)
      for (let ty = Math.floor(y0 / TS); ty <= Math.floor((y0 + H) / TS); ty++) tess.push([tx, ty]);
    let fonte = null, imgs = null;
    for (const f of FONTI) {
      const r = await Promise.all(tess.map(([tx, ty]) => load(f.url(((tx % n) + n) % n, ty))));
      if (r.every(Boolean)) { fonte = f; imgs = r; break; }
    }
    if (!fonte) return null;                      // nessuna fonte completa: il PDF riporta solo coordinate e collegamento
    tess.forEach(([tx, ty], i) => g.drawImage(imgs[i], tx * TS - x0, ty * TS - y0));
    XY.forEach(([X, Y], i) => {                   // segnaposti (numerati se più di uno)
      const cx = X - x0, cy = Y - y0;
      g.fillStyle = "#8b1e1e"; g.strokeStyle = "#fff"; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy - 22, 11, Math.PI * 0.75, Math.PI * 0.25); g.closePath(); g.fill(); g.stroke();
      if (pts.length > 1) { g.fillStyle = "#fff"; g.font = "bold 12px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(i + 1), cx, cy - 22); g.textAlign = "left"; g.textBaseline = "alphabetic"; }
      else { g.fillStyle = "#fff"; g.beginPath(); g.arc(cx, cy - 22, 4, 0, 2 * Math.PI); g.fill(); }
    });
    g.font = "11px sans-serif"; const cr = fonte.cr; const tw = g.measureText(cr).width;
    g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(W - tw - 10, H - 16, tw + 10, 16); g.fillStyle = "#333"; g.fillText(cr, W - tw - 5, H - 4);
    try { const du = cv.toDataURL("image/png"); const b = atob(du.split(",")[1]); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
    catch (e) { return null; }                    // tessere senza permesso CORS: niente immagine
  }

  async function build(F, data, opts = {}) {
    const { PDFDocument, StandardFonts, rgb } = PDFLib;
    const values = data.values || {}, riservato = data.riservato || {}, sigs = data.sigs || {}, atts = data.atts || [], meta = data.meta || {};
    const pdf = await PDFDocument.create();
    pdf.setTitle(`${F.name}${meta.id ? " " + meta.id : ""} – ${NOME_EST_()}`); pdf.setAuthor(NOME_EST_()); pdf.setCreator("Gestionale del Comitato"); pdf.setLanguage("it-IT");
    const R = await pdf.embedFont(StandardFonts.TimesRoman), B = await pdf.embedFont(StandardFonts.TimesRomanBold), I = await pdf.embedFont(StandardFonts.TimesRomanItalic);
    const LG = typeof LOGO_PDF !== "undefined" && String(LOGO_PDF).startsWith("data:") ? LOGO_PDF : LOGO_DATA;
    const emb = async (du) => { try { return !du || !String(du).startsWith("data:image") ? null : String(du).startsWith("data:image/png") ? await pdf.embedPng(duBytes(du)) : await pdf.embedJpg(duBytes(du)); } catch (e) { return null; } };
    /* 2.11.2 patto di collaborazione: intestazione del Comune (stemma + nome), come il modulo comunale; gli altri documenti restano del Comitato */
    const PE = (typeof FORMS !== "undefined" && F === FORMS.patto && typeof MARCHIO !== "undefined" && MARCHIO.pattoEnte && MARCHIO.pattoEnte.nome) ? MARCHIO.pattoEnte : null;
    const CD = typeof FORMS !== "undefined" && F === FORMS.verbale_direttivo && typeof MARCHIO !== "undefined" && MARCHIO.logoDirettivo || "";       // 2.16 il verbale del Direttivo porta il logo del Consiglio Direttivo
    const logo = await emb(PE ? PE.logo || "" : CD || LG || "");   // 2.11: senza marchio del Comitato il PDF esce senza logo
    const logoTav = await emb(opts.logoTavolo || meta.logoTavolo || "");   // 2.11: logo del Tavolo, secondario rispetto a quello del Comitato
    const PW = 595.28, PH = 841.89, ML = 48, MR = 48, MT = 46, MB = 56, W = PW - ML - MR, LABW = 150;
    const GRAY = rgb(0.38, 0.38, 0.38), LINE = rgb(0.6, 0.6, 0.6), SHADE = rgb(0.955, 0.955, 0.955), HEAD = rgb(0.905, 0.9, 0.9), BOX = rgb(0.95, 0.95, 0.95), ACC = rgb(0.545, 0.118, 0.118);
    let page, y; const own = [];
    const cache = new Map();
    const safe = (s, font) => {
      s = String(s ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\t/g, " ").replace(/\r/g, "").replace(/≥/g, ">=").replace(/≤/g, "<=");
      let out = "";
      for (const ch of s) { const k = font.name + ch; if (!cache.has(k)) { try { font.widthOfTextAtSize(ch, 10); cache.set(k, ch); } catch (e) { cache.set(k, ch === "\n" ? "\n" : "?"); } } out += cache.get(k); }
      return out;
    };
    const wrap = (text, font, size, width) => {
      const lines = [];
      for (const para of safe(text, font).split("\n")) {
        if (!para.trim()) { lines.push(""); continue; }
        let line = "";
        for (let w of para.split(/ +/)) {
          while (font.widthOfTextAtSize(w, size) > width) { let cut = w.length; while (cut > 1 && font.widthOfTextAtSize(w.slice(0, cut), size) > width) cut--; if (line) { lines.push(line); line = ""; } lines.push(w.slice(0, cut)); w = w.slice(cut); }
          const t = line ? line + " " + w : w;
          if (font.widthOfTextAtSize(t, size) <= width) line = t; else { lines.push(line); line = w; }
        }
        lines.push(line);
      }
      return lines;
    };
    const newPage = () => { page = pdf.addPage([PW, PH]); own.push(page); y = PH - MT; };
    const text = (s, x, yy, font, size, color = rgb(0, 0, 0)) => page.drawText(s, { x, y: yy, font, size, color });
    const center = (s, yy, font, size, color) => { s = safe(s, font); text(s, (PW - font.widthOfTextAtSize(s, size)) / 2, yy, font, size, color); };

    // ---- intestazione
    newPage();
    const lw = PE ? 44 : CD ? 104 : 78, lh = logo ? lw * logo.height / logo.width : 0;
    if (logoTav) {                                             // 2.11.4 Comitato e Tavolo affiancati al centro, senza testo
      const tw = 52, th = tw * logoTav.height / logoTav.width, gap = 26, tot = (logo ? lw + gap : 0) + tw, x0 = (PW - tot) / 2;
      if (logo) page.drawImage(logo, { x: x0, y: y - lh, width: lw, height: lh });
      page.drawImage(logoTav, { x: x0 + (logo ? lw + gap : 0), y: y - (logo ? (lh + th) / 2 : th), width: tw, height: th });
      if (!logo) y -= th - lh;
    } else if (logo) page.drawImage(logo, { x: (PW - lw) / 2, y: y - lh, width: lw, height: lh });
    if (PE) {                                                  // nome del Comune (serif, grande) e titolo del modulo comunale
      y -= lh + 22; center(safe(PE.nome, B), y, B, 17); y -= 20;
      for (const l of wrap(PE.titolo || F.title, R, 9.5, W - 60)) { center(l, y, R, 9.5); y -= 12; }
    } else {
    y -= lh + (logo ? 20 : 6);
    for (const l of wrap(F.title, B, 15.5, W)) { center(l, y, B, 15.5); y -= 17; }
    }
    for (const l of wrap(F.subtitle, I, 9.5, W)) { center(l, y, I, 9.5, GRAY); y -= 12; }
    y -= 4;
    if (!meta.id && opts.blank) {
      const t = F.group === "cittadini" ? "N. ____________  ricevuto il ____ / ____ / ________   (a cura del Comitato)" : "N. ____________  registrato il ____ / ____ / ________";
      const l = safe(t, R);
      page.drawRectangle({ x: ML, y: y - 20, width: W, height: 20, borderColor: ACC, borderWidth: 0.8 });
      text(l, ML + 8, y - 13.5, R, 9.5, ACC); y -= 28;
    }
    if (meta.id) {
      const parts = [`N. ${meta.id}`, meta.ricevuto ? `${F.group === "cittadini" ? "ricevuto il" : "registrato il"} ${meta.ricevuto}` : "", meta.origine ? `origine: ${meta.origine}${meta.inserito ? " (" + meta.inserito + ")" : ""}` : "", meta.stato ? `stato: ${meta.stato}` : ""].filter(Boolean).join("   ·   ");
      const l = wrap(parts, B, 9.5, W - 16);
      const h = 8 + l.length * 12;
      page.drawRectangle({ x: ML, y: y - h, width: W, height: h, borderColor: ACC, borderWidth: 0.8 });
      let yy = y - 13; for (const s of l) { text(s, ML + 8, yy, B, 9.5, ACC); yy -= 12; }
      y -= h + 8;
    }
    if (F.box && opts.box !== false) {
      const lines = F.box.lines.flatMap(l => wrap("• " + l, R, 8.5, W - 16));
      const h = 26 + lines.length * 10.5;
      page.drawRectangle({ x: ML, y: y - h, width: W, height: h, color: BOX, borderColor: LINE, borderWidth: 0.5 });
      text(safe(F.box.title, B), ML + 8, y - 14, B, 9);
      let yy = y - 27; for (const l of lines) { text(l, ML + 8, yy, R, 8.5); yy -= 10.5; }
      y -= h + 8;
    }

    const SZ = 9.5, LH = 12, PAD = 5, VW = W - LABW - 2 * PAD;
    const sectionTitle = (t, need) => { if (y - (18 + Math.min(need || 30, 140)) < MB) newPage(); y -= 8; text(safe(t, B), ML, y - 10, B, 11.5); y -= 18; };
    const row = (label, blocks, o = {}) => {
      const labLines = wrap(label, o.labBold ? B : R, 9, LABW - 2 * PAD);
      const items = [];
      for (const b of blocks) { if (b.img) items.push({ img: b.img, h: b.h }); else for (const l of b.lines) items.push({ s: l, font: b.font, size: b.size, color: b.color, h: b.lh || LH }); }
      if (!items.length) items.push({ s: "", font: R, size: SZ, h: LH });
      let idx = 0, first = true;
      while (true) {
        const avail = y - MB - 2 * PAD; let used = 0, end = idx;
        while (end < items.length && used + items[end].h <= avail) { used += items[end].h; end++; }
        if (end === idx) { newPage(); continue; }
        const h = Math.max(used, first ? labLines.length * 11 : 0, LH) + 2 * PAD;
        page.drawRectangle({ x: ML, y: y - h, width: LABW, height: h, color: o.shade || SHADE, borderColor: LINE, borderWidth: 0.5 });
        page.drawRectangle({ x: ML + LABW, y: y - h, width: W - LABW, height: h, color: o.shadeVal || rgb(1, 1, 1), borderColor: LINE, borderWidth: 0.5 });
        if (first) { let ly = y - PAD - 8.5; for (const l of labLines) { text(l, ML + PAD, ly, o.labBold ? B : R, 9); ly -= 11; } }
        let vy = y - PAD;
        for (let k = idx; k < end; k++) { const it = items[k];
          if (it.img) page.drawImage(it.img, { x: ML + LABW + PAD, y: vy - it.h + 2, width: it.img.width * (it.h - 4) / it.img.height, height: it.h - 4 });
          else if (it.s) text(it.s, ML + LABW + PAD, vy - it.size + 0.5, it.font, it.size, it.color || rgb(0, 0, 0));
          vy -= it.h; }
        y -= h; idx = end; first = false;
        if (idx >= items.length) break;
        newPage();
      }
    };
    const val = (s, font = R, size = SZ, color) => ({ lines: wrap(s, font, size, VW), font, size, color });
    const mark = (on) => on ? "[X] " : "[  ] ";
    const sigImg = async (id) => { if (!sigs[id]) return null; try { return await pdf.embedPng(duBytes(sigs[id])); } catch (e) { return null; } };

    async function blocks(f, v) {
      switch (f.t) {
        case "info": return [{ ...val(f.text, I, 8.5, GRAY), lh: 10.5 }];
        case "radio": return v ? [val(v)] : [val(f.opts.map(o => mark(false) + o).join(f.vertical ? "\n" : "     "))];
        case "text": case "email": case "tel": return v ? [val(v)] : [{ lines: [""], font: R, size: SZ, lh: opts.blank ? 17 : LH }];
        case "date": return v ? [val(fmtDate(v))] : [{ lines: [opts.blank ? "____ / ____ / ________" : ""], font: R, size: SZ, color: GRAY, lh: opts.blank ? 17 : LH }];
        case "area": return v ? [val(v)] : [{ lines: Array(f.rows || 2).fill(""), font: R, size: SZ, lh: opts.blank ? 16 : LH }];
        case "check": { const c = typeof v === "string" ? { sel: v ? [v] : [], other: "" } : Array.isArray(v) ? { sel: v, other: "" } : { sel: [], other: "", ...(v || {}) }; if (!Array.isArray(c.sel)) c.sel = []; const parts = f.opts.map(o => mark(c.sel.includes(o)) + o);
          if (f.other) parts.push(mark(!!(c.other || "").trim()) + "Altro" + ((c.other || "").trim() ? ": " + c.other.trim() : ""));
          return [val(parts.join("     "))]; }
        case "check1": return [val(mark(!!v) + f.text)];
        case "geo": {
          const pp = UI.GEO.punti(v);
          if (pp.length > 1) {
            const out = pp.map((q, i) => val(`Punto ${i + 1}: ${(+q.lat).toFixed(5)}, ${(+q.lng).toFixed(5)}  –  openstreetmap.org/?mlat=${(+q.lat).toFixed(6)}&mlon=${(+q.lng).toFixed(6)}`));
            const mk = opts.mapImage === undefined ? staticMap : opts.mapImage;
            if (mk) { try { const bytes = await mk(v); if (bytes) out.unshift({ img: await pdf.embedPng(bytes), h: 160 }); } catch (e) { } }
            return out;
          }
          if (v && isFinite(v.lat) && isFinite(v.lng)) {
            const c = `${(+v.lat).toFixed(5)}, ${(+v.lng).toFixed(5)}`;
            const out = [val("Coordinate: " + c), val(`https://www.openstreetmap.org/?mlat=${(+v.lat).toFixed(6)}&mlon=${(+v.lng).toFixed(6)}#map=18/${(+v.lat).toFixed(6)}/${(+v.lng).toFixed(6)}`, R, 7.5, GRAY)];
            const mk = opts.mapImage === undefined ? staticMap : opts.mapImage;
            if (mk) { try { const bytes = await mk(v); if (bytes) out.unshift({ img: await pdf.embedPng(bytes), h: 160 }); } catch (e) { } }
            return out;
          }
          return [{ lines: [opts.blank ? "Se possibile, segnare il punto su una cartina allegata o indicare un riferimento preciso" : "Nessun punto indicato"], font: I, size: 8.5, color: GRAY, lh: opts.blank ? 17 : LH }];
        }
        case "sign": { const img = await sigImg(f.id); const da = values[f.id + "_da"]; return img ? [{ img, h: 48 }, ...(da ? [val(da)] : [])] : [{ lines: ["", "", ""], font: R, size: SZ, lh: opts.blank ? 16 : LH }]; }
      }
      return [val("")];
    }
    const drawGrid = (f, g) => {
      g = g || {}; const cw = [120, (W - 120) * 0.5, (W - 120) * 0.25, (W - 120) * 0.25];
      const drawRow = (cells, fonts, shade) => {
        const lines = cells.map((c, i) => wrap(c, fonts[i], 9, cw[i] - 2 * PAD));
        const h = Math.max(LH * 2, ...lines.map(l => l.length * 11)) + 2 * PAD;
        if (y - h < MB) newPage();
        let x = ML;
        cells.forEach((c, i) => { page.drawRectangle({ x, y: y - h, width: cw[i], height: h, color: shade || (i === 0 ? SHADE : rgb(1, 1, 1)), borderColor: LINE, borderWidth: 0.5 });
          let ly = y - PAD - 8.5; for (const l of lines[i]) { text(l, x + PAD, ly, fonts[i], 9); ly -= 11; } x += cw[i]; });
        y -= h;
      };
      if (y - 60 < MB) newPage();
      drawRow(f.cols, [B, B, B, B], HEAD);
      f.rows.forEach((r, ri) => drawRow([r, g[ri + "_0"] || "", g[ri + "_1"] || "", g[ri + "_2"] || ""], [R, R, R, R]));
    };
    async function drawItems(f, list) {
      list = (list || []).filter(it => Object.values(it || {}).some(x => x && String(x).trim()));
      if (!list.length) {
        if (!opts.blank) { row(f.label, [val("")]); return; }
        for (let i = 1; i <= (f.blankRows || 2); i++) row(`${f.label} ${i}`, f.fields.flatMap(sf => [val(sf.label + ":", I, 8.5, GRAY), { lines: Array(sf.t === "area" ? Math.min(sf.rows || 2, 3) : 1).fill(""), font: R, size: SZ, lh: 17 }]), { labBold: true });
        return;
      }
      for (const [i, it] of list.entries()) {
        const bl = [];
        for (const sf of f.fields) {
          let v = it[sf.id]; if (!v) continue;
          if (sf.t === "date") v = fmtDate(v);
          if (sf === f.fields[0]) bl.push(val(String(v), B));
          else bl.push(val(`${sf.label}: ${v}`));
        }
        row(`${f.label} ${i + 1}`, bl.length ? bl : [val("")], { labBold: true });
      }
    }
    async function drawFields(fields, vals, o) {
      for (const f of fields.filter(ff => visible(ff, vals))) {
        if (f.t === "grid") { drawGrid(f, vals[f.id]); continue; }
        if (f.t === "items") { await drawItems(f, vals[f.id]); continue; }
        row(f.label + (f.req ? " *" : ""), await blocks(f, vals[f.id]), o);
      }
    }

    const attNo = new Map(atts.map((a, i) => [a, i + 1]));
    const drawAttSection = () => {
      sectionTitle(F.attachTitle || "Foto e allegati", 40);
      if (!atts.length) {
        if (!opts.blank) { row("Allegati", [val("Nessun allegato")]); return; }
        for (let i = 1; i <= 2; i++) row(`Allegato ${i}`, [val("[  ] Titolo:", I, 8.5, GRAY), { lines: [""], font: R, size: SZ, lh: 17 }, val("Descrizione:", I, 8.5, GRAY), { lines: [""], font: R, size: SZ, lh: 17 }]);
        return;
      }
      atts.forEach(a => {
        const where = a.kind === "image" ? "fotografia, inserita in coda" : a.kind === "pdf" ? "documento PDF, inserito in coda" :
          a.kind === "other" ? `file «${a.name}» incorporato nel PDF (pannello Allegati)` : "consegnato su carta";
        row(`Allegato ${attNo.get(a)}`, [val(a.title || a.name || "(senza titolo)", B), ...(a.desc ? [val(a.desc)] : []), val(a.missing ? "non disponibile senza connessione: non incluso" : where, I, 8.5, GRAY)]);
      });
    };
    for (const [si, s] of F.sections.entries()) {
      if (F.key === "scheda" && si === F.sections.length - 1) drawAttSection();
      if (meta.origine === "Direttivo" && s.fields.some(f => f.id === "consenso_dati")) {          // comunicazione del Direttivo: solo il nominativo
        sectionTitle("Compilata da", 40);
        row("Compilata da", [val((meta.autore || values.nome || "") + " – Consiglio Direttivo del Comitato", B), val("Comunicazione interna del Direttivo: non richiede firma.", I, 8.5, GRAY)]);
        if (values.data_firma) row("Data", [val(fmtDate(values.data_firma))]);
        continue;
      }
      sectionTitle(s.title, 40);
      if (s.note) { for (const l of wrap(s.note, I, 8.5, W)) { text(l, ML, y - 8, I, 8.5, GRAY); y -= 10.5; } y -= 3; }
      await drawFields(s.fields, values);
    }
    if (F.key !== "scheda") drawAttSection();
    if (F.riservato && !opts.esterno) {
      sectionTitle("Riservato al Comitato", 40);
      row("Stato della pratica", [val(meta.stato || "")], { shade: HEAD, shadeVal: SHADE });
      if (meta.assegnato) row("Assegnata a", [val(meta.assegnato)], { shade: HEAD, shadeVal: SHADE });
      await drawFields(F.riservato, riservato, { shade: HEAD, shadeVal: SHADE });
    }
    const note = (meta.note || []).filter(n => n && n.testo);
    if (note.length && opts.note !== false) {
      sectionTitle("Annotazioni del Comitato", 30);
      note.forEach(n => row(`${n.quando || ""}${n.chi ? " – " + n.chi : ""}`, [val(n.testo)], { shade: HEAD }));
    }
    const fz = opts.esterno ? null : meta.fascicolo;
    if (fz && ((fz.collegate || []).length > 1 || (fz.storico || []).length)) {
      sectionTitle("Storico del fascicolo " + fz.capofila, 40);
      for (const v of fz.voci || []) row(v.data, [val(v.titolo, B), ...(v.testo ? [val(v.testo)] : []), ...(v.nota ? [val(v.nota, I, 8.5, GRAY)] : [])]);
    }
    if ((meta.firme || []).length || (meta.firmeAttese || []).length) {
      sectionTitle(meta.firmeTitolo || "Firme dei Coordinatori", 70);
      for (const x of meta.firme || []) {
        let img = null; if (x.img) { try { img = await pdf.embedPng(duBytes(x.img)); } catch (e) { } }
        row(`${x.nome}${x.ruolo ? " – " + x.ruolo : ""}`, [...(img ? [{ img, h: 52 }] : []), val(`Firmato il ${x.quando} con firma grafica nel Gestionale del Comitato, previa dichiarazione «${x.accettazione || "Ho letto il documento e accetto di apporvi la mia firma grafica."}»${x.impronta ? " (impronta del contenuto " + x.impronta + ")" : ""}.`, I, 8, GRAY)], { labBold: true });
      }
      for (const n of meta.firmeAttese || []) row(n, [val("In attesa di firma", I, 9, GRAY)], { labBold: true });
    }
    y -= 14;
    const foot = opts.blank ? (F.group === "cittadini" ? "Modulo da compilare a mano. Consegnarlo al punto di ascolto del Comitato oppure inviarne la scansione " + (MARCHIO.email ? "a " + MARCHIO.email : "per e-mail") + ". È possibile compilarlo anche online." : "Modulo da compilare a mano. Il documento va poi registrato nel Gestionale del Comitato.")
      : `Documento generato dal Gestionale del Comitato il ${new Date().toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" })}${opts.operatore ? " da " + opts.operatore : ""}.`;
    if (y < MB + 30) newPage();
    for (const l of wrap(foot, I, 7.5, W)) { text(l, ML, y, I, 7.5, GRAY); y -= 9.5; }

    // ---- fotografie
    const imgs = atts.filter(a => a.kind === "image" && !a.missing);
    let slot = 0;
    for (const a of imgs) {
      let bytes = await opts.getBytes(a); if (!bytes) { continue; }
      let img; try { img = await pdf.embedJpg(bytes); } catch (e) { try { img = await pdf.embedPng(bytes); } catch (e2) { continue; } }
      if (slot % 2 === 0) newPage();
      const top = slot % 2 === 0 ? PH - MT : PH - MT - (PH - MT - MB) / 2;
      const boxH = (PH - MT - MB) / 2 - 16;
      const cap = [`Allegato ${attNo.get(a)} – ${a.title || a.name}`, ...(a.desc ? wrap(a.desc, I, 8.5, W) : [])];
      const capH = 14 + (cap.length - 1) * 10.5, maxH = boxH - capH - 6, k = Math.min(W / img.width, maxH / img.height);
      const w = img.width * k, h = img.height * k;
      page.drawImage(img, { x: ML + (W - w) / 2, y: top - h, width: w, height: h });
      page.drawRectangle({ x: ML + (W - w) / 2, y: top - h, width: w, height: h, borderColor: LINE, borderWidth: 0.5 });
      let cy = top - h - 13; text(safe(cap[0], B), ML, cy, B, 9.5); cy -= 11;
      for (const l of cap.slice(1)) { text(l, ML, cy, I, 8.5, GRAY); cy -= 10.5; }
      slot++;
    }
    // ---- PDF allegati (uniti) e altri file (incorporati)
    const ext = new Map();
    for (const a of atts.filter(a => a.kind === "pdf" && !a.missing)) {
      const bytes = await opts.getBytes(a); if (!bytes) continue;
      try {
        const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const copied = await pdf.copyPages(src, src.getPageIndices());
        copied.forEach((p, i) => { pdf.addPage(p); ext.set(p, `Allegato ${attNo.get(a)}: ${a.title || a.name} (pag. ${i + 1}/${copied.length} dell'allegato)`); });
      } catch (e) { await pdf.attach(bytes, a.name || "allegato.pdf", { mimeType: "application/pdf", description: a.title || a.name }); }
    }
    for (const a of atts.filter(a => a.kind === "other" && !a.missing)) {
      const bytes = await opts.getBytes(a); if (!bytes) continue;
      await pdf.attach(bytes, a.name || "allegato", { mimeType: a.mime || "application/octet-stream", description: a.title || a.name, creationDate: new Date(), modificationDate: new Date() });
    }
    // ---- piè di pagina
    const all = pdf.getPages();
    all.forEach((p, i) => {
      const { width, height } = p.getSize();
      if (ext.has(p)) {
        const lab = safe(`${F.name}${meta.id ? " " + meta.id : ""} – ${ext.get(p)} – pag. ${i + 1} di ${all.length}`, I);
        p.drawRectangle({ x: 14, y: height - 19, width: I.widthOfTextAtSize(lab, 7.5) + 12, height: 13, color: rgb(1, 1, 1), opacity: 0.85 });
        p.drawText(lab, { x: 20, y: height - 15, size: 7.5, font: I, color: GRAY });
        return;
      }
      const left = safe(`${NOME_EST_()} – ${F.name}${meta.id ? " " + meta.id : ""}`, I), right = `pag. ${i + 1} di ${all.length}`;
      p.drawText(left, { x: ML, y: 24, size: 7, font: I, color: GRAY });
      p.drawText(right, { x: width - MR - I.widthOfTextAtSize(right, 7), y: 24, size: 7, font: I, color: GRAY });
    });
    return await pdf.save();
  }
  return { build, staticMap };
})();
