"use strict";

/* ================= Assemblix: Assembler-Blöcke live in der Arduino-Werkstatt bearbeiten =================
   Nur über den HUB (ab 2.6.0). „◈ Assemblix“ öffnet den Block mit Schaltung und Haltepunkten in Assemblix,
   „⚡ Auf Arduino“ öffnet ihn dort und startet gleich das Hochladen. Code, Schaltung und Haltepunkte gehen
   sofort in beide Richtungen hin und her. */
const AsmLink = (() => {
  const L = window.hubLink && typeof window.hubLink.edit === "function" ? window.hubLink : null;
  const live = !!(L && typeof L.update === "function");
  const jobs = new Map();   // Auftrag → { el, path, index, send }
  const noteTitle = () => current ? (current.titel || (current.path ? baseOf(current.path).replace(/\.[^.]+$/, "") : "") || "Mitschrift") : "";
  const blocksOf = el => [...(el.parentNode || blocksEl).children].filter(x => x.classList.contains("asm-block"));
  function blockName(el) {
    const t = el._asmTitle();
    return t && t !== "AVR-Assembler" ? t : "Assembler-Block " + (blocksOf(el).indexOf(el) + 1);
  }
  const jobOf = el => { for (const [id, j] of jobs) if (j.el === el) return id; return null; };
  function payload(el, what) {
    const d = el._getData();
    const b = {};
    if (!what || what === "src") b.src = d.src || "";
    if (!what || what === "bps") b.bps = d.bps || [];
    if (!what || what === "circuit") b.circuit = d.circuit || null;
    if (!what) { b.type = "asm"; b.stdin = d.stdin || ""; }
    return b;
  }
  async function open(el, action) {
    if (!el || !el.isConnected) return;
    if (!L) { alert("Für den echten Arduino gibt es Assemblix. Das läuft im HUB – bitte Skriva über den HUB starten und Assemblix dort installieren."); return; }
    if (!el._asxKey) el._asxKey = Math.random().toString(36).slice(2, 10);
    const r = await L.edit("assemblix", { block: payload(el), name: blockName(el), note: noteTitle(), data: { key: el._asxKey, action: action || "" } });
    if (!r || !r.ok) {
      if (r && r.error) alert(r.error === "Unbekannter Auftrag." ? "Assemblix gibt es ab dem HUB 2.6.0. Bitte den HUB aktualisieren, dann lässt sich Assemblix dort installieren." : r.error);
      return r;
    }
    const old = jobOf(el); if (old) jobs.delete(old);
    const j = { el, path: current && current.path, index: blocksOf(el).indexOf(el), pend: new Set() };
    let t = 0;
    j.send = what => {
      j.pend.add(what);
      clearTimeout(t);
      t = setTimeout(() => {
        if (!j.el.isConnected || j.applying) { j.pend.clear(); return; }
        const b = {};
        j.pend.forEach(w => Object.assign(b, payload(j.el, w)));
        j.pend.clear();
        L.update(r.job, { block: b });
      }, 150);
    };
    jobs.set(r.job, j);
    el.classList.add("asx-linked");
    return r;
  }
  // Änderung im Block → Assemblix
  function changed(el, what) {
    if (!live) return;
    const id = jobOf(el);
    if (id && !jobs.get(id).applying) jobs.get(id).send(what);
  }
  // Ergebnis aus Assemblix: Code, Haltepunkte, Schaltung
  function result(r) {
    const j = jobs.get(r.job);
    if (!j || !r.block) return;
    let el = j.el;
    if (!el.isConnected) {
      if (!current || current.path !== j.path) return;   // andere Mitschrift geöffnet: nicht hineinschreiben
      const cand = [...blocksEl.children].filter(x => x.classList.contains("asm-block"))[j.index];
      if (!cand) return;
      j.el = el = cand; el.classList.add("asx-linked");
    }
    const b = r.block;
    j.applying = true;
    try {
      if (typeof b.src === "string") el._setSrc(b.src);
      if (Array.isArray(b.bps)) el._setBps(b.bps);
      if ("circuit" in b) {
        const now = el._getData().circuit || null;
        if (JSON.stringify(now) !== JSON.stringify(b.circuit || null)) el._setCirc(b.circuit);
      }
    } finally { j.applying = false; }
  }
  if (L) L.onResult(r => { if (jobs.has(r.job)) { try { result(r); } catch (e) { console.warn("Assemblix:", e); } } });
  return { available: !!L, open, changed };
})();
