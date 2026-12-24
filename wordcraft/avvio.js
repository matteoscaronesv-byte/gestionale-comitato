/* Avvio di WordCraft nel Gestionale: interfaccia in italiano, motore scaricato a parti e decompresso qui */
const PARTI = 2, TOT = 28910265;
for (const [k, v] of [["language", "it-IT"], ["languages", ["it-IT", "it"]]]) try { Object.defineProperty(navigator, k, { get: () => v, configurable: true }); } catch (e) { }
try { if (!localStorage.getItem("wordcraft/config.toml")) localStorage.setItem("wordcraft.ui", '{"showDiscord":false}'); } catch (e) { }
const av = document.getElementById("wordcraft_loading"); let n = 0;
try {
  const parti = await Promise.all(Array.from({ length: PARTI }, async (_, i) => { const r = await fetch("motore-" + i + ".bin"); if (!r.ok) throw new Error("manca il file wordcraft/motore-" + i + ".bin");
    const L = [], rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; L.push(value); n += value.length; av.textContent = "Carico l'editor… " + Math.min(99, Math.round(n / TOT * 100)) + "%"; } return new Blob(L); }));
  av.textContent = "Avvio dell'editor…";
  const wasm = new Response(new Blob(parti).stream().pipeThrough(new DecompressionStream("gzip")), { headers: { "Content-Type": "application/wasm" } });
  const { default: init } = await import("./wordcraft.js"); await init({ module_or_path: wasm });
} catch (e) { av.textContent = "L'editor non si è avviato: " + (e.message || e); parent.postMessage({ type: "wordcraft:failed", error: String(e) }, location.origin); }
