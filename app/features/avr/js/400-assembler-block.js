"use strict";

/* ================= Assembler-Block im Dokument ================= */
function makeAsmBlock(data) {
  const el = blockShell("code-block asm-block", "AVR-Assembler");
  const head = document.createElement("div");
  head.className = "code-head";
  head.innerHTML = '<span class="code-lang" title="ATmega328P (Arduino Uno), Syntax wie Microchip Studio">⚙ AVR-Assembler</span>';
  const btn = (txt, title, cls) => { const b = document.createElement("button"); b.textContent = txt; b.title = title; b.className = "no-print " + (cls || ""); b.addEventListener("mousedown", e => e.preventDefault()); head.appendChild(b); return b; };
  const sp = document.createElement("span"); sp.className = "asm-sp"; head.appendChild(sp);
  const tpl = document.createElement("select");
  tpl.className = "asm-tpl no-print";
  tpl.title = "Beispielprogramm einfügen";
  tpl.innerHTML = '<option value="">Beispiel …</option>' + AVR_EXAMPLES.map((x, i) => '<option value="' + i + '">' + esc(x[0]) + "</option>").join("");
  head.appendChild(tpl);
  const runBtn = btn("▶ Ausführen", "Übersetzen und im Simulator laufen lassen (Strg+Enter)", "code-run");
  const simBtn = btn("◉ Simulation", "Programm auf dem virtuellen Arduino mit seinen Bauteilen laufen lassen (kleines Fenster). Fehlt eine Schaltung, baut Skriva sie aus dem Code.");
  const asxBtn = btn("◈ Assemblix", "In Assemblix öffnen: Debugger, Schaltung bearbeiten, echter Arduino. Änderungen erscheinen sofort hier.", "asm-asx");
  const ardBtn = btn("⚡ Auf Arduino", "Auf den echten Arduino laden – das macht Assemblix (öffnet sich dafür)", "asm-asx");
  const hexBtn = btn("⤓ HEX", "Als Intel-HEX-Datei speichern (z. B. zum Hochladen mit avrdude)");
  const copy = btn("Kopieren", "Quelltext kopieren");
  copy.onclick = async () => { try { await navigator.clipboard.writeText(ta.value); copy.textContent = "Kopiert ✓"; setTimeout(() => { copy.textContent = "Kopieren"; }, 1200); } catch (e) { ta.select(); } };
  const scroll = document.createElement("div");
  scroll.className = "code-scroll";
  const gutter = document.createElement("div");
  gutter.className = "code-gutter asm-gutter";
  gutter.title = "Klicken: Haltepunkt setzen oder entfernen";
  const area = document.createElement("div");
  area.className = "code-area";
  const pre = document.createElement("pre");
  pre.className = "code-hl";
  const ta = document.createElement("textarea");
  ta.className = "code-ta";
  ta.spellcheck = false;
  ta.setAttribute("autocapitalize", "off");
  ta.setAttribute("autocomplete", "off");
  ta.wrap = "off";
  ta.placeholder = "; AVR-Assembler hier eingeben – oder oben ein Beispiel wählen";
  const expandTabs = s => s.split("\n").map(l => { let o = ""; for (const c of l) o += c === "\t" ? " ".repeat(4 - (o.length % 4)) : c; return o; }).join("\n");
  ta.value = expandTabs(data.src || "");
  area.append(pre, ta);
  scroll.append(gutter, area);
  const docLine = document.createElement("div");
  docLine.className = "asm-doc small no-print";
  el.append(head, scroll, docLine);
  /* ---------- Schaltung (Bauteile und Kabel) ---------- */
  let circ = data.circuit ? Circuit.normalize(JSON.parse(JSON.stringify(data.circuit))) : null;
  const circBox = document.createElement("div");
  circBox.className = "asm-circ";
  circBox.title = "Simulation mit dieser Schaltung öffnen";
  el.append(circBox);
  function renderCirc() {
    const has = circ && !Circuit.isEmpty(circ);
    circBox.hidden = !has;
    if (has) circBox.innerHTML = '<div class="asm-circ-h small"><span>🔌 Schaltung</span><span class="no-print">Klicken für die Simulation · bearbeiten in ◈ Assemblix</span></div>' + Circuit.previewSvg(circ);
  }
  let circT = 0;
  el._circ = () => circ || (circ = Circuit.blank());
  // Bedienung (Taster/Poti) ändert nur den Zustand: Vorschau etwas verzögert neu zeichnen
  el._circChanged = light => { clearTimeout(circT); circT = setTimeout(renderCirc, light ? 400 : 0); scheduleSave(); AsmLink.changed(el, "circuit"); };
  // Schaltung von außen setzen (Assemblix, Übernahme aus der Simulation)
  el._setCirc = c => { circ = c ? Circuit.normalize(JSON.parse(JSON.stringify(c))) : null; renderCirc(); scheduleSave(); AvrPop.blockChanged(el); };
  circBox.addEventListener("click", () => AvrPop.open(el));
  renderCirc();
  el._bps = new Set(Array.isArray(data.bps) ? data.bps : []);
  let runMs = data.runMs != null ? data.runMs : 1000;

  function paint() {
    const regs = new Set();
    (ta.value.match(/^\s*\.def\s+(\w+)/gim) || []).forEach(x => regs.add(x.trim().split(/\s+/)[1].toUpperCase()));
    pre.innerHTML = AvrAsm.highlight(ta.value, regs) + "\n";
    paintGutter();
  }
  function paintGutter() {
    const n = ta.value.split("\n").length;
    [...el._bps].forEach(l => { if (l > n) el._bps.delete(l); });
    const html = Array.from({ length: n }, (_, i) => el._bps.has(i + 1) ? '<span class="g-bp">●</span>' : String(i + 1)).join("\n");
    if (gutter._h !== html) { gutter.innerHTML = html; gutter._h = html; }
  }
  el._toggleBp = (line, on) => {
    const has = el._bps.has(line);
    if (on === undefined ? has : !on) el._bps.delete(line); else el._bps.add(line);
    paintGutter(); scheduleSave();
  };
  gutter.addEventListener("mousedown", e => {
    e.preventDefault();
    const lh = parseFloat(getComputedStyle(gutter).lineHeight) || 21, pt = parseFloat(getComputedStyle(gutter).paddingTop) || 10;
    const line = Math.floor((e.clientY - gutter.getBoundingClientRect().top - pt) / lh) + 1;
    if (line >= 1 && line <= ta.value.split("\n").length) { el._toggleBp(line); AsmLink.changed(el, "bps"); }
  });
  let chW = 0;
  function caretXY() {
    if (!chW) { const s = document.createElement("span"); s.textContent = "M".repeat(20); s.style.cssText = "position:absolute;visibility:hidden;white-space:pre"; pre.appendChild(s); chW = s.getBoundingClientRect().width / 20; s.remove(); }
    const before = ta.value.slice(0, ta.selectionStart);
    const line = before.split("\n").length - 1, col = before.length - before.lastIndexOf("\n") - 1;
    const r = pre.getBoundingClientRect(), cs = getComputedStyle(pre);
    return { x: r.left + parseFloat(cs.paddingLeft) + col * chW, y: r.top + parseFloat(cs.paddingTop) + (line + 1) * parseFloat(cs.lineHeight) + 2 };
  }
  function suggestNow(force) {
    const s = AvrAsm.suggest(ta.value, ta.selectionStart);
    if (!s || (!force && !s.prefix)) { AcPop.hide(); return; }
    const p = caretXY();
    AcPop.show(ta, s, p.x, p.y);
  }
  function showDoc() {
    const d = AvrAsm.docFor(ta.value, ta.selectionStart);
    if (!d) { docLine.textContent = "Tab rückt ein · Strg+Leertaste: Vorschläge · Strg+Enter: ausführen · Klick auf Zeilennummer oder F9: Haltepunkt"; return; }
    docLine.innerHTML = "<b>" + esc(d.mn) + (d.syntax ? " " + esc(d.syntax) : "") + "</b> – " + esc(d.text) + (d.op ? ' · <span class="asm-op">' + esc(d.op) + "</span>" : "") +
      " · Flags: " + esc(d.flags) + " · Takte: " + esc(d.cycles);
  }
  const ins = text => document.execCommand("insertText", false, text);
  const lineStart = pos => ta.value.lastIndexOf("\n", pos - 1) + 1;
  ta.addEventListener("keydown", e => {
    const v = ta.value, s = ta.selectionStart, en = ta.selectionEnd;
    if (AcPop.open && AcPop.owner() === ta) {
      if (e.key === "ArrowDown") { e.preventDefault(); AcPop.move(1); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); AcPop.move(-1); return; }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); AcPop.accept(); return; }
      if (e.key === "Escape") { e.preventDefault(); AcPop.hide(); return; }
    }
    if (e.key === " " && e.ctrlKey) { e.preventDefault(); suggestNow(true); return; }
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopImmediatePropagation(); run(); return; }
    if (e.key === "F9") { e.preventDefault(); el._toggleBp(v.slice(0, s).split("\n").length); AsmLink.changed(el, "bps"); return; }
    if (e.key === "Tab") {
      e.preventDefault();
      if (s === en && !e.shiftKey) { ins("    ".slice((s - lineStart(s)) % 4)); return; }
      const a = lineStart(s), b = en > s && v[en - 1] === "\n" ? en - 1 : en;
      const changed = v.slice(a, b).split("\n").map(l => e.shiftKey ? l.replace(/^ {1,4}/, "") : "    " + l).join("\n");
      ta.setSelectionRange(a, b); ins(changed); ta.setSelectionRange(a, a + changed.length);
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const line = v.slice(lineStart(s), s);
      let ind = line.match(/^ */)[0];
      if (/^\s*[A-Za-z_]\w*:\s*$/.test(line) || /^\s*\.org\b/i.test(line)) ind = "    ";
      ins("\n" + ind);
      return;
    }
    if (e.key === "Backspace" && s === en && s > 0) {
      const line = v.slice(lineStart(s), s);
      if (/^ +$/.test(line)) { e.preventDefault(); const k = line.length % 4 || 4; ta.setSelectionRange(s - k, s); ins(""); }
    }
  });
  ta.addEventListener("paste", e => {
    const t = (e.clipboardData || window.clipboardData).getData("text/plain");
    if (t && /\t|\r/.test(t)) { e.preventDefault(); ins(expandTabs(t.replace(/\r\n?/g, "\n"))); }
  });
  ta.addEventListener("input", e => {
    paint(); scheduleSave(); AvrPop.srcChanged(el); AsmLink.changed(el, "src"); showDoc();
    if (ta._skipAc) return;
    if (e.inputType === "insertText" && /[\w.]/.test(e.data || "")) suggestNow(false);
    else if (e.inputType === "deleteContentBackward" && AcPop.open) suggestNow(false);
    else AcPop.hide();
  });
  function keepVisible() {
    const c = caretXY(), r = scroll.getBoundingClientRect(), g = gutter.offsetWidth;
    if (c.x > r.right - 24) scroll.scrollLeft += c.x - (r.right - 48);
    else if (c.x < r.left + g + 8) scroll.scrollLeft -= r.left + g + 32 - c.x;
  }
  ta.addEventListener("keyup", e => { if (/^(Arrow|Home|End|Page)/.test(e.key) || e.key.length === 1 || e.key === "Enter" || e.key === "Backspace") keepVisible(); showDoc(); });
  ta.addEventListener("click", () => { AcPop.hide(); showDoc(); });
  ta.addEventListener("focus", showDoc);
  ta.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== ta && AcPop.owner() === ta) AcPop.hide(); }, 0));
  scroll.addEventListener("scroll", () => AcPop.hide());
  tpl.onchange = () => {
    const ex = AVR_EXAMPLES[+tpl.value]; tpl.value = "";
    if (!ex) return;
    if (ta.value.trim() && !confirm("Den Inhalt dieses Blocks durch das Beispiel „" + ex[0] + "“ ersetzen?")) return;
    el._bps.clear();
    ta.focus(); ta.select(); ins(ex[1]); ta.setSelectionRange(0, 0); ta.scrollTop = 0; scroll.scrollLeft = 0;
  };

  /* ---------- Ausführen ---------- */
  const inBox = document.createElement("div");
  inBox.className = "code-in no-print";
  inBox.innerHTML = '<label class="small">Serielle Eingabe (wird über USART0 empfangen)</label>';
  const inTa = document.createElement("textarea");
  inTa.rows = 2; inTa.spellcheck = false;
  inTa.value = data.stdin || "";
  inTa.addEventListener("input", scheduleSave);
  inBox.appendChild(inTa);
  const outBox = document.createElement("div");
  outBox.className = "code-out asm-out";
  let out = Array.isArray(data.out) ? data.out.slice() : [], outInfo = data.outInfo || "";
  let job = null;
  function showOut(status) {
    outBox.hidden = !out.length && !status;
    outBox.innerHTML = '<div class="code-out-head"><span>Ausgabe</span><span class="small">' + esc(status || outInfo) + '</span>' +
      '<select class="asm-ms no-print" title="Wie lange ▶ Ausführen höchstens simuliert. „endlos“ läuft in Echtzeit weiter wie auf dem echten Arduino, bis du ■ Stopp drückst.">' + [[10, "max. 10 ms"], [100, "max. 100 ms"], [1000, "max. 1 s"], [5000, "max. 5 s"], [20000, "max. 20 s"], [0, "∞ endlos"]].map(([v, l]) => '<option value="' + v + '"' + (v === runMs ? " selected" : "") + ">" + l + "</option>").join("") + "</select>" +
      '<button class="no-print" title="Ausgabe entfernen">✕</button></div>';
    const p = document.createElement("pre");
    out.forEach(o => {
      const sp = document.createElement("span"); sp.className = "o-" + o.k; sp.textContent = o.t;
      if (o.line) { sp.dataset.line = o.line; sp.title = "Zur Zeile " + o.line + " springen"; }
      p.appendChild(sp);
    });
    if (!out.length) p.innerHTML = '<span class="o-info">' + (status ? "" : "(keine Ausgabe)") + "</span>";
    outBox.appendChild(p);
    outBox.querySelector("button").onclick = () => { if (job) job.stop = true; out = []; outInfo = ""; showOut(); scheduleSave(); };
    outBox.querySelector("select").onchange = e => { runMs = +e.target.value; scheduleSave(); };
  }
  outBox.addEventListener("click", e => { const l = e.target.closest("[data-line]"); if (l) el._gotoLine(+l.dataset.line); });
  el._gotoLine = line => {
    const lines = ta.value.split("\n"); let pos = 0;
    for (let i = 0; i < line - 1 && i < lines.length; i++) pos += lines[i].length + 1;
    ta.focus(); ta.setSelectionRange(pos, pos + (lines[line - 1] || "").length);
    const lh = 21; const r = scroll.getBoundingClientRect();
    const y = r.top + 10 + (line - 1) * lh;
    if (y < 80 || y > innerHeight - 80) window.scrollBy({ top: y - innerHeight / 2, behavior: "smooth" });
    showDoc();
  };
  const syncIn = () => { inBox.hidden = !/\b(RXEN0|UDR0)\b/i.test(ta.value) || !/\bRXEN0\b/i.test(ta.value); };
  function run() {
    if (job) { job.stop = true; return; }
    AcPop.hide();
    const r = AvrAsm.assemble(ta.value);
    out = [];
    if (!r.ok) {
      out.push({ k: "err", t: "✗ Übersetzen fehlgeschlagen – " + r.errors.length + (r.errors.length === 1 ? " Fehler" : " Fehler") + ":\n" });
      r.errors.forEach(x => out.push({ k: "err", t: "Zeile " + x.line + ": " + x.msg + "\n", line: x.line }));
      r.warnings.forEach(x => out.push({ k: "note", t: "Zeile " + x.line + ": Warnung: " + x.msg + "\n", line: x.line }));
      outInfo = "Fehler"; showOut(); scheduleSave(); return;
    }
    const S = AvrSim.create(r);
    const crt = circ && !Circuit.isEmpty(circ) ? Circuit.runtime(circ, { pressed: new Set() }, S) : null;
    if (inTa.value && !inBox.hidden) S.sendSerial(inTa.value.replace(/\r\n?/g, "\n") + (/\n$/.test(inTa.value) ? "" : "\n"));
    const endless = !runMs;
    const limit = endless ? Infinity : runMs / 1000 * S.freq;
    job = { stop: false };
    const my = job;
    runBtn.textContent = "■ Stopp"; runBtn.title = "Lauf abbrechen";
    const t0 = performance.now();
    let why = "", lastLive = 0;
    const svg = () => circBox.querySelector("svg");
    (function chunk() {
      const now0 = performance.now(), tEnd = now0 + 40;
      // endlos: in Echtzeit wie auf dem echten Arduino (eine simulierte Sekunde = eine Sekunde)
      const target = endless ? (now0 - t0) / 1000 * S.freq : Infinity;
      while (!why) {
        if (my.stop || !el.isConnected) { why = "user"; break; }
        if (S.cpu.cycles >= limit) { why = "limit"; break; }
        if (endless && S.cpu.cycles >= target) break;
        const e = S.endReason();
        // eine Endlosschleife wie „ende: rjmp ende“ läuft endlos einfach weiter (Timer, PWM usw. laufen mit)
        if (e && !(endless && e === "loop")) { why = e; break; }
        for (let k = 0; k < 2000; k++) { if (S.step()) { why = "break"; break; } if (!endless && S.endReason()) break; }
        if (performance.now() > tEnd) break;
      }
      if (!why) {
        if (endless) {
          const t = performance.now();
          if (crt && svg()) Circuit.paintLive(svg(), crt.frame());
          if (t - lastLive > 250) { lastLive = t; out = AvrReport.summary(S, r, "live", 0); showOut("läuft endlos · " + fmtTime(S.cpu.cycles / S.freq) + " · ■ Stopp beendet"); }
          return setTimeout(chunk, 15);
        }
        showOut("läuft … " + fmtTime(S.cpu.cycles / S.freq) + " simuliert"); return setTimeout(chunk, 0);
      }
      job = null; runBtn.textContent = "▶ Ausführen"; runBtn.title = "Übersetzen und im Simulator laufen lassen (Strg+Enter)";
      if (crt) renderCirc();
      out = AvrReport.summary(S, r, endless && why === "user" ? "stopped" : why, runMs);
      if (crt) out.push(...AvrReport.circuit(crt));
      const now = new Date();
      outInfo = "ausgeführt " + now.toLocaleDateString("de-DE") + " " + now.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) + " · " + Math.round(performance.now() - t0) + " ms";
      showOut(); scheduleSave();
    })();
  }
  runBtn.onclick = run;
  simBtn.onclick = () => AvrPop.open(el);
  asxBtn.onclick = () => AsmLink.open(el);
  ardBtn.onclick = () => AsmLink.open(el, "upload");
  if (!AsmLink.available) { asxBtn.hidden = true; ardBtn.title = "Auf den echten Arduino laden geht mit Assemblix – das gibt es im HUB."; }
  el._asmRun = run;
  hexBtn.onclick = () => {
    const r = AvrAsm.assemble(ta.value);
    if (!r.ok) { run(); return; }
    const name = ((ta.value.match(/^\s*;\s*(.+)$/m) || [])[1] || "programm").replace(/[^\wäöüÄÖÜß-]+/g, "_").slice(0, 40).replace(/^_+|_+$/g, "") || "programm";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([AvrAsm.hex(r)], { type: "text/plain" }));
    a.download = name + ".hex";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  el._asmSrc = () => ta.value;
  // Code und Haltepunkte von außen setzen (Live-Verbindung zu Assemblix)
  el._setSrc = src => {
    if (src === ta.value) return;
    const s0 = ta.selectionStart, e0 = ta.selectionEnd;
    ta.value = expandTabs(String(src));
    if (document.activeElement === ta) ta.setSelectionRange(Math.min(s0, ta.value.length), Math.min(e0, ta.value.length));
    paint(); syncIn(); scheduleSave(); AvrPop.srcChanged(el);
  };
  el._setBps = list => { el._bps = new Set((list || []).filter(n => Number.isInteger(n) && n > 0)); paintGutter(); scheduleSave(); };
  el._stdin = () => inTa.value;
  el._asmTitle = () => ((ta.value.match(/^\s*;\s*(.+)$/m) || [])[1] || "AVR-Assembler").slice(0, 60);
  ta.addEventListener("input", syncIn);
  el.querySelector(".block-body") ? el.querySelector(".block-body").append(inBox, outBox) : el.append(inBox, outBox);
  syncIn(); showOut();
  paint();
  el._getData = () => Object.assign({ type: "asm", src: ta.value }, inTa.value ? { stdin: inTa.value } : {}, circ && !Circuit.isEmpty(circ) ? { circuit: circ } : {}, el._bps.size ? { bps: [...el._bps].sort((a, b) => a - b) } : {},
    runMs !== 1000 ? { runMs } : {}, out.length ? { out, outInfo } : {});
  el._focus = () => ta.focus();
  return el;
}
function avrBaud(freq, d) {
  const ubrr = d[0xC4] | (d[0xC5] & 0x0F) << 8, u2x = d[0xC0] & 2, b = freq / ((u2x ? 8 : 16) * (ubrr + 1));
  const std = [300, 600, 1200, 2400, 4800, 9600, 14400, 19200, 28800, 38400, 57600, 76800, 115200, 230400, 250000, 500000, 1000000, 2000000].find(x => Math.abs(b - x) / x < 0.03);
  return { ubrr, u2x, text: std ? std + " Baud" + (Math.abs(b - std) / std > 0.001 ? " (genau " + Math.round(b) + ", Abweichung " + (Math.abs(b - std) / std * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " %)" : "") : Math.round(b) + " Baud" };
}
function fmtTime(s) {
  const f = (v, d) => v.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
  if (s >= 1) return f(s, 3) + " s";
  if (s >= 1e-3) return f(s * 1e3, 3) + " ms";
  return f(s * 1e6, 3) + " µs";
}

/* ================= Zusammenfassung nach einem Lauf ================= */
const AvrReport = (() => {
  const h2 = v => "0x" + v.toString(16).toUpperCase().padStart(2, "0");
  const h4 = v => "0x" + v.toString(16).toUpperCase().padStart(4, "0");
  const b8 = v => "0b" + v.toString(2).padStart(8, "0");
  const signed = v => v > 127 ? v - 256 : v;
  function why2text(S, r, why, runMs) {
    const pc = S.cpu.pc, line = r.lineOf[pc] > 0 ? r.lineOf[pc] : null;
    const prevLine = (() => { for (let a = Math.min(pc, 0x3FFF); a >= 0; a--) if (r.lineOf[a] > 0) return r.lineOf[a]; return null; })();
    if (why === "loop") return ["Programm wartet in der Endlosschleife" + (line ? " in Zeile " + line : "") + " – fertig.", line];
    if (why === "break") return ["Angehalten bei BREAK" + (prevLine ? " in Zeile " + prevLine : "") + ".", prevLine];
    if (why === "limit") return ["Nach " + fmtTime(runMs / 1000) + " simulierter Zeit angehalten – das Programm läuft in einer Schleife weiter.", null];
    if (why === "user") return ["Vom Benutzer gestoppt.", null];
    if (why === "live") return ["Läuft endlos wie auf dem echten Arduino, bis du ■ Stopp drückst. Simuliert: " + fmtTime(S.cpu.cycles / S.freq) + ".", null];
    if (why === "stopped") return ["Endlos-Lauf nach " + fmtTime(S.cpu.cycles / S.freq) + " gestoppt.", null];
    if (why === "pc") {
      if (pc < 52 && pc % 2 === 0 && pc > 0) return ["Interrupt " + AvrAsm.VEC_NAMES[pc / 2] + " wurde ausgelöst, aber an Adresse " + h4(pc) + " steht kein Sprung (Vektor fehlt – „.org " + h4(pc) + "“ + rjmp einfügen).", null];
      return ["Programm ist über das Ende hinausgelaufen (PC = " + h4(pc) + ")" + (prevLine ? " nach Zeile " + prevLine : "") + ". Tipp: Am Ende eine Endlosschleife „ende: rjmp ende“ einbauen.", prevLine];
    }
    return [why, null];
  }
  function summary(S, r, why, runMs) {
    const out = [], d = S.cpu.data, cyc = S.cpu.cycles;
    out.push({ k: "note", t: "✓ Übersetzt: " + r.words + " Wörter = " + 2 * r.words + " Bytes Flash (" + (r.words / 0x4000 * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " %)" + (r.dataUsed ? " · SRAM reserviert: " + r.dataUsed + " Bytes" : "") + "\n" });
    r.warnings.forEach(x => out.push({ k: "note", t: "Zeile " + x.line + ": Warnung: " + x.msg + "\n", line: x.line }));
    const [wt, wl] = why2text(S, r, why, runMs);
    out.push({ k: why === "pc" ? "err" : "note", t: wt + "\n", line: wl || undefined });
    out.push({ k: "note", t: "Laufzeit: " + cyc.toLocaleString("de-DE") + " Takte = " + fmtTime(cyc / S.freq) + " bei " + S.freq / 1e6 + " MHz\n\n" });
    const regs = [];
    for (let i = 0; i < 32; i++) if (d[i]) regs.push("r" + i + " = " + h2(d[i]) + " = " + d[i] + (d[i] > 127 ? " (" + signed(d[i]) + ")" : ""));
    out.push({ k: "out", t: "Register: " + (regs.length ? "\n  " + regs.join("\n  ") : "alle 0") + "\n" });
    const sreg = d[0x5F];
    out.push({ k: "out", t: "SREG:  I T H S V N Z C\n       " + [...b8(sreg).slice(2)].join(" ") + "\n" });
    const ptr = [["X", 26], ["Y", 28], ["Z", 30]].filter(([, i]) => d[i] | d[i + 1]).map(([n, i]) => n + " = " + h4(d[i] | d[i + 1] << 8));
    out.push({ k: "out", t: "SP = " + h4(S.cpu.SP) + (ptr.length ? " · " + ptr.join(" · ") : "") + " · PC = " + h4(S.cpu.pc) + "\n" });
    ["B", "C", "D"].forEach(p => {
      const [pin] = AvrSim.PORTS[p], ddr = d[pin + 1], port = d[pin + 2];
      if (ddr || port) out.push({ k: "out", t: "PORT" + p + " = " + b8(port) + " · DDR" + p + " = " + b8(ddr) + " · PIN" + p + " = " + b8(d[pin]) + "\n" });
    });
    if (d[0x24] & 0x20) out.push({ k: "out", t: "LED L (Pin 13 = PB5): " + (d[0x25] & 0x20 ? "AN 💡" : "aus") + "\n" });
    // Pin-Verlauf
    const byPin = {};
    S.pinLog.forEach(e => (byPin[e.pin] = byPin[e.pin] || []).push(e));
    const pins = Object.keys(byPin);
    if (pins.length) {
      let t = "\nPin-Verlauf (Ausgänge):\n";
      pins.slice(0, 8).forEach(p => {
        const ev = byPin[p];
        t += "  " + p + ": " + ev.slice(0, 10).map(e => (e.v ? "↑" : "↓") + fmtTime(e.t / S.freq)).join("  ") + (ev.length > 10 ? "  … (" + ev.length + " Wechsel)" : "");
        const ups = ev.filter(e => e.v).map(e => e.t);
        if (ups.length >= 3) {
          const per = (ups[ups.length - 1] - ups[1]) / (ups.length - 2) / S.freq;
          if (per > 0) t += "\n     ≈ " + (1 / per).toLocaleString("de-DE", { maximumFractionDigits: 3 }) + " Hz (Periode " + fmtTime(per) + ")";
        }
        t += "\n";
      });
      out.push({ k: "out", t });
    }
    if (r.dataUsed) {
      const n = Math.min(r.dataUsed, 64), row = [];
      for (let i = 0; i < n; i++) row.push(d[0x100 + i].toString(16).toUpperCase().padStart(2, "0"));
      let t = "\nSRAM ab 0x0100:";
      for (let i = 0; i < row.length; i += 16) t += "\n  " + h4(0x100 + i) + ": " + row.slice(i, i + 16).join(" ");
      out.push({ k: "out", t: t + (r.dataUsed > 64 ? "\n  …" : "") + "\n" });
    }
    if (S.serial.length) {
      out.push({ k: "note", t: "\nSerielle Ausgabe (" + avrBaud(S.freq, d).text + "):\n" });
      out.push({ k: "out", t: S.serialText().replace(/\r\n?/g, "\n").slice(-20000) + "\n" });
    }
    if (S.maxStackDepth > 0) out.push({ k: "note", t: "Stapel: höchstens " + S.maxStackDepth + " Bytes benutzt\n" });
    return out;
  }
  // Zusammenfassung der Schaltung nach ▶ Ausführen
  const SEG_DIGITS = { "abcdef": "0", "bc": "1", "abdeg": "2", "abcdg": "3", "bcfg": "4", "acdfg": "5", "acdefg": "6", "abc": "7", "abcdefg": "8", "abcdfg": "9", "abcefg": "A", "cdefg": "b", "adef": "C", "bcdeg": "d", "adefg": "E", "aefg": "F", "g": "-" };
  function circuit(rt) {
    const d = rt.frame(true), out = [], lines = [];
    const fin = d.cur;
    const pct = x => Math.round(x * 100) + " %";
    rt.circ.parts.forEach(p => {
      const L = Circuit.labelOf(p);
      if (p.t === "led") {
        const id = p.id + ":0", avg = d.led[id] || 0, mx = d.ledMax[id] || 0, now = fin.led[id] || 0;
        lines.push(L + " (" + p.props.color + "): " + (now > 0.0005 ? "leuchtet am Ende (" + (now * 1000).toFixed(1) + " mA)" : "am Ende aus") + (mx > 0.0005 ? " · im Mittel " + pct(avg / mx) + " der vollen Helligkeit" : " · hat nie geleuchtet"));
      } else if (p.t === "rgb") {
        lines.push(L + ": " + ["R", "G", "B"].map(c => c + " " + ((fin.led[p.id + ":" + c] || 0) * 1000).toFixed(1) + " mA").join(" · "));
      } else if (p.t === "seg") {
        const on = "abcdefg".split("").filter(k => (fin.led[p.id + ":" + k] || 0) > 0.0005).join("");
        lines.push(L + ": zeigt " + (on ? "„" + (SEG_DIGITS[on] || "?") + "“ (Segmente " + on + ")" : "nichts") + ((fin.led[p.id + ":dp"] || 0) > 0.0005 ? " mit Punkt" : ""));
      } else if (p.t === "buz") {
        const z = d.buz[p.id];
        lines.push(L + ": " + (z && z.on > 0.01 ? "war " + pct(z.on) + " der Zeit an" : "blieb still"));
      }
    });
    if (lines.length || d.warn.length) out.push({ k: "note", t: "\nSchaltung:\n" });
    if (lines.length) out.push({ k: "out", t: "  " + lines.join("\n  ") + "\n" });
    d.warn.forEach(w => out.push({ k: "err", t: "⚠ " + w + "\n" }));
    rt.detach();
    return out;
  }
  return { summary, circuit, why2text, h2, h4, b8 };
})();
