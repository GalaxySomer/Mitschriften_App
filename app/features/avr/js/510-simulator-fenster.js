"use strict";

/* ================= AVR-Simulator-Fenster (Debugger wie in Microchip Studio) ================= */
const AvrDebug = (() => {
  const { h2, h4, b8 } = AvrReport;
  let root = null, built = false;
  let cur = null;            // { el, src, r, S, bps:Set(Adressen), stale }
  let running = false, until = null, raf = 0, lastFrame = 0, speed = "real", freq = 16e6;
  let snap = null, lastMsg = "", lastUi = 0, side = "cpu", view = "src", memKind = "data";
  // andere Ansichten (z. B. die Schaltung) hängen sich hier an: load, frame, state, reset, unload
  const hooks = new Set();
  const emit = t => hooks.forEach(f => { try { f(t, cur); } catch (e) { console.error(e); } });
  const $ = s => root.querySelector(s);
  const IO_GROUPS = [
    ["Pins (Arduino Uno)", null],
    ["PORTB", ["PINB", "DDRB", "PORTB"]], ["PORTC", ["PINC", "DDRC", "PORTC"]], ["PORTD", ["PIND", "DDRD", "PORTD"]],
    ["Timer/Counter 0", ["TCCR0A", "TCCR0B", "TCNT0", "OCR0A", "OCR0B", "TIMSK0", "TIFR0"]],
    ["Timer/Counter 1", ["TCCR1A", "TCCR1B", "TCCR1C", "TCNT1H", "TCNT1L", "OCR1AH", "OCR1AL", "OCR1BH", "OCR1BL", "ICR1H", "ICR1L", "TIMSK1", "TIFR1"]],
    ["Timer/Counter 2", ["TCCR2A", "TCCR2B", "TCNT2", "OCR2A", "OCR2B", "TIMSK2", "TIFR2", "ASSR"]],
    ["USART0", ["UCSR0A", "UCSR0B", "UCSR0C", "UBRR0H", "UBRR0L", "UDR0"]],
    ["Externe Interrupts", ["EICRA", "EIMSK", "EIFR", "PCICR", "PCIFR", "PCMSK0", "PCMSK1", "PCMSK2"]],
    ["ADC", ["ADMUX", "ADCSRA", "ADCSRB", "ADCH", "ADCL", "DIDR0"]],
    ["EEPROM", ["EECR", "EEDR", "EEARH", "EEARL"]],
    ["CPU", ["SREG", "SPH", "SPL", "MCUCR", "MCUSR", "SMCR", "GPIOR0", "GPIOR1", "GPIOR2", "PRR", "CLKPR", "WDTCSR"]]
  ];
  const BITNAMES = {};
  (() => {   // Bitnamen je Register aus den eingebauten Namen ableiten (für Tooltips)
    const m = { TCCR0A: "WGM00 WGM01 - - COM0B0 COM0B1 COM0A0 COM0A1", TCCR0B: "CS00 CS01 CS02 WGM02 - - FOC0B FOC0A", TIMSK0: "TOIE0 OCIE0A OCIE0B", TIFR0: "TOV0 OCF0A OCF0B",
      TCCR1A: "WGM10 WGM11 - - COM1B0 COM1B1 COM1A0 COM1A1", TCCR1B: "CS10 CS11 CS12 WGM12 WGM13 - ICES1 ICNC1", TIMSK1: "TOIE1 OCIE1A OCIE1B - - ICIE1", TIFR1: "TOV1 OCF1A OCF1B - - ICF1",
      TCCR2A: "WGM20 WGM21 - - COM2B0 COM2B1 COM2A0 COM2A1", TCCR2B: "CS20 CS21 CS22 WGM22 - - FOC2B FOC2A", TIMSK2: "TOIE2 OCIE2A OCIE2B", TIFR2: "TOV2 OCF2A OCF2B",
      UCSR0A: "MPCM0 U2X0 UPE0 DOR0 FE0 UDRE0 TXC0 RXC0", UCSR0B: "TXB80 RXB80 UCSZ02 TXEN0 RXEN0 UDRIE0 TXCIE0 RXCIE0", UCSR0C: "UCPOL0 UCSZ00 UCSZ01 USBS0 UPM00 UPM01 UMSEL00 UMSEL01",
      EICRA: "ISC00 ISC01 ISC10 ISC11", EIMSK: "INT0 INT1", EIFR: "INTF0 INTF1", PCICR: "PCIE0 PCIE1 PCIE2", PCIFR: "PCIF0 PCIF1 PCIF2",
      ADMUX: "MUX0 MUX1 MUX2 MUX3 - ADLAR REFS0 REFS1", ADCSRA: "ADPS0 ADPS1 ADPS2 ADIE ADIF ADATE ADSC ADEN", EECR: "EERE EEPE EEMPE EERIE EEPM0 EEPM1",
      SREG: "C Z N V S H T I", MCUCR: "IVCE IVSEL - - PUD BODSE BODS", SMCR: "SE SM0 SM1 SM2", WDTCSR: "WDP0 WDP1 WDP2 WDE WDCE WDP3 WDIE WDIF" };
    Object.entries(m).forEach(([k, v]) => BITNAMES[k] = v.split(" "));
    ["B", "C", "D"].forEach(p => { BITNAMES["PIN" + p] = [...Array(8)].map((_, i) => "PIN" + p + i); BITNAMES["DDR" + p] = [...Array(8)].map((_, i) => "DD" + p + i); BITNAMES["PORT" + p] = [...Array(8)].map((_, i) => "PORT" + p + i); });
  })();
  const addrOf = n => { const v = AvrAsm.DEF[n]; return v == null ? null : v < 0x40 ? v + 0x20 : v; };

  function build() {
    if (built) return;
    root = document.getElementById("tabAvr");
    if (!root) return;
    built = true;
    root.innerHTML = `
<div class="ad-bar">
  <button data-a="run" class="ad-go" title="Starten / Weiter (F5)">▶ Weiter</button>
  <button data-a="pause" title="Anhalten (Umschalt+F5)">⏸</button>
  <span class="ad-sep"></span>
  <button data-a="into" title="Einzelschritt – in Unterprogramme hinein (F11)">⤵ Schritt</button>
  <button data-a="over" title="Prozedurschritt – Unterprogramm in einem Rutsch (F10)">↷ Über</button>
  <button data-a="out" title="Rücksprung – bis zum Ende des Unterprogramms (Umschalt+F11)">⤴ Raus</button>
  <span class="ad-sep"></span>
  <button data-a="reset" title="Neu übersetzen und neu starten (Strg+Umschalt+F5)">⟲ Neustart</button>
  <select data-a="freq" title="Taktfrequenz"><option value="16000000">16 MHz</option><option value="8000000">8 MHz</option><option value="1000000">1 MHz</option></select>
  <select data-a="speed" title="Tempo beim Laufen"><option value="real">Echtzeit</option><option value="fast">So schnell wie möglich</option><option value="slow">Zeitlupe</option></select>
  <span class="ad-sp"></span>
  <span class="ad-led" title="LED „L“ an Pin 13 (PB5)"><i></i>L</span>
</div>
<div class="ad-msg" hidden></div>
<div class="ad-main">
  <div class="ad-left">
    <div class="ad-tabs"><button data-v="src" class="on">Quelltext</button><button data-v="dis">Disassembly</button><span class="ad-sp"></span><select class="ad-pick" title="Welcher Assembler-Block simuliert wird"></select></div>
    <div class="ad-code" tabindex="0"></div>
  </div>
  <div class="ad-right">
    <div class="ad-tabs"><button data-s="cpu" class="on">Prozessor</button><button data-s="io">I/O</button><button data-s="mem">Speicher</button><button data-s="ser">Seriell</button></div>
    <div class="ad-pane" data-p="cpu"></div>
    <div class="ad-pane" data-p="io" hidden></div>
    <div class="ad-pane" data-p="mem" hidden><div class="ad-memhead"><select class="ad-memkind"><option value="data">Datenspeicher (SRAM, I/O, Register)</option><option value="flash">Programmspeicher (Flash)</option><option value="eeprom">EEPROM</option></select></div><div class="ad-mem"></div></div>
    <div class="ad-pane" data-p="ser" hidden><div class="ad-serhead small"><span class="ad-baud"></span><span class="ad-sp"></span><button class="ad-serclr" title="Ausgabe leeren">Leeren</button></div><pre class="ad-ser"></pre>
      <div class="ad-serin"><input placeholder="Text senden (Enter)…" spellcheck="false"><label class="small"><input type="checkbox" checked> \\n anhängen</label></div></div>
  </div>
</div>
<div class="ad-status"><span class="ad-state">Bereit</span><span class="ad-cyc"></span><span class="ad-sw" title="Stoppuhr – Klick setzt sie auf 0"></span><span class="ad-pcs"></span></div>`;
    root.addEventListener("mousedown", e => { if (e.target.closest(".ad-bar button, .ad-tabs button")) e.preventDefault(); });
    root.querySelectorAll(".ad-bar [data-a]").forEach(b => {
      if (b.tagName === "SELECT") return;
      b.onclick = () => act(b.dataset.a);
    });
    $('[data-a="freq"]').onchange = e => { freq = +e.target.value; load(true); };
    $('[data-a="speed"]').onchange = e => { speed = e.target.value; emit("state"); };
    root.querySelectorAll("[data-v]").forEach(b => b.onclick = () => { view = b.dataset.v; root.querySelectorAll("[data-v]").forEach(x => x.classList.toggle("on", x === b)); renderCode(); });
    root.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { side = b.dataset.s; root.querySelectorAll("[data-s]").forEach(x => x.classList.toggle("on", x === b)); root.querySelectorAll(".ad-pane").forEach(p => p.hidden = p.dataset.p !== side); renderSide(true); });
    $(".ad-memkind").onchange = e => { memKind = e.target.value; renderMem(); };
    $(".ad-sw").onclick = () => { if (cur && cur.S) { cur.S.stopwatch = cur.S.cpu.cycles; renderStatus(); } };
    $(".ad-serclr").onclick = () => { if (cur && cur.S) { cur.S.serial.length = 0; renderSerial(); } };
    const sin = $(".ad-serin input:not([type])"), nl = $(".ad-serin input[type=checkbox]");
    sin.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); if (cur && cur.S) { cur.S.sendSerial(sin.value + (nl.checked ? "\n" : "")); sin.value = ""; } } });
    $(".ad-pick").onchange = e => { const blocks = asmBlocks(); const b = blocks[+e.target.value]; if (b) open(b, true); };
    const code = $(".ad-code");
    code.addEventListener("click", e => {
      const g = e.target.closest(".ad-g");
      if (g) { const row = g.closest("[data-line],[data-addr]"); toggleBpRow(row); return; }
      const row = e.target.closest("[data-line]");
      if (row && e.detail === 2 && cur && cur.el) { cur.el._gotoLine(+row.dataset.line); }
    });
    // Tastenkürzel wie in Microchip Studio
    document.addEventListener("keydown", e => {
      if (!isActive()) return;
      const k = keyAction(e.key, e.shiftKey, e.ctrlKey);
      if (!k) return;
      const t = e.target, editing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) && !root.contains(t);
      if (editing && !/^F(5|9|10|11)$/.test(e.key)) return;
      e.preventDefault(); e.stopPropagation();
      act(k);
    }, true);
    window.addEventListener("app-fkey", e => {     // Windows-Programm: F10/F11 kommen über das Hauptprogramm
      const [key, sh] = String(e.detail || "").split("|");
      const k = isActive() && keyAction(key, sh === "1", false);
      if (k) act(k);
      else if (key === "F11" && sh !== "1" && window.mitschriftenNative && window.mitschriftenNative.fullscreen) window.mitschriftenNative.fullscreen();
    });
    renderPick();
  }
  const keyAction = (key, shift, ctrl) => key === "F5" ? (ctrl && shift ? "reset" : shift ? "pause" : "run") : key === "F10" ? "over" : key === "F11" ? (shift ? "out" : "into") : key === "F9" ? "bp" : "";
  function isActive() {
    const w = root && root.closest(".fwin");
    return !!(w && !w.hidden && !w.classList.contains("min"));
  }
  function asmBlocks() { return [...document.querySelectorAll(".asm-block")].filter(b => b.isConnected && b._asmSrc); }
  function renderPick() {
    if (!built) return;
    const sel = $(".ad-pick"), blocks = asmBlocks();
    sel.innerHTML = blocks.length ? blocks.map((b, i) => '<option value="' + i + '"' + (cur && cur.el === b ? " selected" : "") + ">" + (i + 1) + ". " + esc(b._asmTitle()) + "</option>").join("") : "<option>Kein Assembler-Block in dieser Mitschrift</option>";
    sel.disabled = !blocks.length;
    sel.hidden = blocks.length < 2 && !!(cur && cur.el);
  }

  /* ---------- Laden, Übersetzen ---------- */
  function open(el, keepWin) {
    build();
    if (!keepWin) Tools.open("tabAvr");
    if (!el) {
      const blocks = asmBlocks();
      el = cur && cur.el && cur.el.isConnected ? cur.el : blocks[0] || null;
    }
    if (!el) { cur = null; stop(); renderAll(); msg("Füge zuerst über „Einfügen“ einen Block <b>AVR-Assembler</b> ein und klicke dort auf <b>🐞 Simulator</b>.", "info"); renderPick(); return; }
    if (cur && cur.el === el && !cur.stale && cur.S) { renderPick(); renderAll(); return; }
    cur = { el, bps: new Set() };
    load(true);
    renderPick();
  }
  function load(fresh) {
    stop();
    if (!cur) return;
    cur.src = cur.el._asmSrc();
    cur.stale = false;
    cur.r = AvrAsm.assemble(cur.src);
    cur.S = null;
    if (!cur.r.ok) {
      emit("unload");
      renderAll();
      msg("Der Quelltext hat " + cur.r.errors.length + " Fehler – bitte zuerst im Block korrigieren:<br>" + cur.r.errors.slice(0, 6).map(x => '<a href="#" data-goto="' + x.line + '">Zeile ' + x.line + "</a>: " + esc(x.msg)).join("<br>"), "err");
      return;
    }
    cur.S = AvrSim.create(cur.r, { freq });
    cur.S.stopwatch = 0;
    emit("load");
    syncBps();
    snap = takeSnap();
    msg("");
    lastMsg = "";
    setState("Angehalten am Programmstart");
    renderAll();
    scrollToPc();
  }
  function syncBps() {
    if (!cur || !cur.r) return;
    cur.bps = new Set();
    (cur.el ? [...cur.el._bps] : []).forEach(line => { const a = addrForLine(line); if (a != null) cur.bps.add(a); });
  }
  function addrForLine(line) {
    const r = cur.r, n = r.lines;
    for (let l = line; l <= n && l < line + 400; l++) if (r.lineAddr[l] != null) return r.lineAddr[l];
    return null;
  }
  function toggleBpRow(row) {
    if (!row || !cur || !cur.r) return;
    if (row.dataset.line) {
      const line = +row.dataset.line;
      let target = line;
      if (cur.r.lineAddr[line] == null) { const a = addrForLine(line); if (a == null) return; target = cur.r.lineOf[a]; }
      if (cur.el) cur.el._toggleBp(target);
    } else if (row.dataset.addr) {
      const line = cur.r.lineOf[+row.dataset.addr];
      if (line > 0 && cur.el) cur.el._toggleBp(line);
    }
    syncBps(); renderCode();
  }
  function msg(html, kind) {
    if (!built) return;
    const m = $(".ad-msg");
    m.hidden = !html; m.className = "ad-msg" + (kind ? " " + kind : ""); m.innerHTML = html || "";
    m.querySelectorAll("[data-goto]").forEach(a => a.onclick = e => { e.preventDefault(); if (cur && cur.el) cur.el._gotoLine(+a.dataset.goto); });
    m.querySelectorAll("[data-reload]").forEach(a => a.onclick = e => { e.preventDefault(); load(true); });
  }
  function setState(t) { if (built) $(".ad-state").textContent = t; if (cur) cur.stateText = t; emit("state"); }

  /* ---------- Ausführen ---------- */
  function takeSnap() { const S = cur && cur.S; return S ? { d: S.cpu.data.slice(0, 0x900), sreg: S.cpu.data[0x5F] } : null; }
  function act(a) {
    if (a === "reset") { load(true); return; }
    if (!cur || !cur.S) { if (a !== "pause") open(); return; }
    if (a === "pause") { if (running) pause("Angehalten"); return; }
    if (a === "bp") { const l = cur.r.lineOf[cur.S.cpu.pc]; if (l > 0 && cur.el) { cur.el._toggleBp(l); syncBps(); renderCode(); } return; }
    if (cur.stale && !running) msg('Der Quelltext wurde geändert. <a href="#" data-reload>⟲ Neu übersetzen und neu starten</a>', "warn");
    if (a === "run") { if (!running) go(null); return; }
    if (running) return;
    const S = cur.S;
    if (a === "into") { snap = takeSnap(); const e = S.endReason(); if (e === "pc") { endMsg("pc"); return; } const res = S.step(); if (res === "break") setState("BREAK erreicht"); else setState("Einzelschritt"); afterPause(); return; }
    if (a === "over") {
      if (!S.isCall()) { act("into"); return; }
      const target = S.nextAddr(), sp0 = S.cpu.SP;
      go(() => S.cpu.pc === target && S.cpu.SP >= sp0, "Prozedurschritt");
      return;
    }
    if (a === "out") {
      const sp0 = S.cpu.SP;
      go(() => AvrSim.isRet(S.lastOpcode) && S.cpu.SP > sp0, "Rücksprung");
    }
  }
  function go(fn, label) {
    if (!cur || !cur.S || running) return;
    snap = takeSnap();
    until = fn; running = true; lastFrame = performance.now(); cur.label = label || "";
    setState(label ? label + " …" : "Läuft …");
    root.classList.add("running");
    let first = true;
    const S = cur.S;
    const frame = now => {
      if (!running) return;
      const dt = Math.min(100, now - lastFrame); lastFrame = now;
      let budget = speed === "real" ? freq * dt / 1000 : speed === "slow" ? 600 * dt / 1000 + 1 : Infinity;
      const tEnd = performance.now() + (speed === "fast" ? 14 : 12);
      const c0 = S.cpu.cycles;
      let stopWhy = "";
      outer: while (S.cpu.cycles - c0 < budget) {
        for (let k = 0; k < 500; k++) {
          const pc = S.cpu.pc;
          if (!first && cur.bps.has(pc)) { stopWhy = "bp"; break outer; }
          const e = S.endReason();
          if (e === "pc") { stopWhy = "pc"; break outer; }
          if (e === "loop" && !until) { stopWhy = "loop"; break outer; }
          first = false;
          if (S.step() === "break") { stopWhy = "break"; break outer; }
          if (until && until()) { stopWhy = "until"; break outer; }
          if (S.cpu.cycles - c0 >= budget) break;
        }
        if (performance.now() > tEnd) break;
      }
      if (stopWhy) {
        if (stopWhy === "bp") pause("Haltepunkt erreicht");
        else if (stopWhy === "until") pause(cur.label || "Angehalten");
        else if (stopWhy === "break") pause("BREAK erreicht");
        else { pause("Programm beendet"); endMsg(stopWhy); }
        return;
      }
      const t = performance.now();
      if (t - lastUi > (speed === "slow" ? 0 : 90)) { lastUi = t; renderLive(); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }
  function endMsg(why) {
    const [t, line] = AvrReport.why2text(cur.S, cur.r, why, 0);
    msg(esc(t) + (line ? ' <a href="#" data-goto="' + line + '">im Block zeigen</a>' : ""), why === "pc" ? "err" : "info");
  }
  function pause(state) {
    running = false; until = null; cancelAnimationFrame(raf);
    if (root) root.classList.remove("running");
    setState(state);
    afterPause();
  }
  function stop() { running = false; until = null; cancelAnimationFrame(raf); if (root) root.classList.remove("running"); }
  function afterPause() { renderAll(); scrollToPc(); emit("frame"); }

  /* ---------- Anzeige ---------- */
  function renderAll() { if (!built) return; renderCode(); renderSide(true); renderStatus(); renderLed(); }
  function renderLive() { emit("frame"); renderStatus(); renderLed(); renderSide(false); markPc(); if (speed === "slow") scrollToPc(); }
  function renderStatus() {
    if (!built) return;
    const S = cur && cur.S;
    $(".ad-cyc").textContent = S ? "Takte: " + S.cpu.cycles.toLocaleString("de-DE") : "";
    $(".ad-sw").textContent = S ? "⏱ " + fmtTime((S.cpu.cycles - S.stopwatch) / freq) : "";
    $(".ad-pcs").textContent = S ? "PC " + h4(S.cpu.pc) + " · SP " + h4(S.cpu.SP) : "";
    root.querySelectorAll('[data-a="into"],[data-a="over"],[data-a="out"],[data-a="run"]').forEach(b => b.disabled = !S || running);
    $('[data-a="pause"]').disabled = !running;
  }
  function renderLed() {
    if (!built) return;
    const S = cur && cur.S, d = S && S.cpu.data;
    $(".ad-led").classList.toggle("on", !!(d && (d[0x24] & 0x20) && (d[0x25] & 0x20)));
  }
  function renderCode() {
    if (!built) return;
    const box = $(".ad-code");
    if (!cur || !cur.r) { box.innerHTML = '<div class="ad-empty">Kein Programm geladen.</div>'; return; }
    const r = cur.r;
    if (view === "src") {
      const regs = new Set(Object.keys(r.regdef || {}));
      const lines = AvrAsm.highlight(cur.src, regs).split("\n");
      const bpLines = new Set(cur.el ? [...cur.el._bps] : []);
      box.innerHTML = lines.map((h, i) => {
        const n = i + 1, a = r.lineAddr[n];
        return '<div class="ad-row' + (a != null ? " code" : "") + (bpLines.has(n) && a != null ? " bp" : "") + '" data-line="' + n + '"><span class="ad-g"></span><span class="ad-n">' + n + "</span><span class=\"ad-a\">" + (a != null ? a.toString(16).toUpperCase().padStart(4, "0") : "") + '</span><span class="ad-t">' + (h || " ") + "</span></div>";
      }).join("");
    } else {
      const srcLines = cur.src.split("\n");
      let html = "", lastLine = -1;
      r.listing.slice().sort((a, b) => a.addr - b.addr).forEach(l => {
        if (l.line !== lastLine) { html += '<div class="ad-row ad-srcl">' + esc((l.line + ": " + (srcLines[l.line - 1] || "").trim()).slice(0, 120)) + "</div>"; lastLine = l.line; }
        const words = l.words.map(w => w.toString(16).toUpperCase().padStart(4, "0")).join(" ");
        html += '<div class="ad-row code' + (cur.bps.has(l.addr) ? " bp" : "") + '" data-addr="' + l.addr + '"><span class="ad-g"></span><span class="ad-a">' + l.addr.toString(16).toUpperCase().padStart(4, "0") + '</span><span class="ad-w">' + words + '</span><span class="ad-t">' + esc(l.text) + "</span></div>";
      });
      box.innerHTML = html || '<div class="ad-empty">Kein Code.</div>';
    }
    markPc();
  }
  function markPc() {
    if (!built || !cur || !cur.S) return;
    const box = $(".ad-code"), pc = cur.S.cpu.pc;
    box.querySelectorAll(".ad-row.pc").forEach(x => x.classList.remove("pc"));
    if (running && speed !== "slow") return;
    const row = view === "src" ? box.querySelector('[data-line="' + cur.r.lineOf[pc] + '"]') : box.querySelector('[data-addr="' + pc + '"]');
    if (row) row.classList.add("pc");
  }
  function scrollToPc() {
    if (!built) return;
    const row = $(".ad-code .ad-row.pc");
    if (!row) return;
    const box = $(".ad-code"), top = row.offsetTop - box.offsetTop;
    if (top < box.scrollTop + 20 || top > box.scrollTop + box.clientHeight - 40) box.scrollTop = top - box.clientHeight / 3;
  }
  function renderSide(full) {
    if (!built) return;
    if (side === "cpu") renderCpu(full);
    else if (side === "io") renderIO(full);
    else if (side === "mem") { if (full || performance.now() - (renderMem.t || 0) > 400) { renderMem.t = performance.now(); renderMem(); } }
    else renderSerial();
  }
  const changed = (addr, v) => !running && snap && snap.d[addr] !== v;
  function editVal(span, bitsN, get, set) {
    span.classList.add("ad-ed");
    span.title = (span.title ? span.title + " · " : "") + "Klicken zum Ändern";
    span.onclick = () => {
      if (running) return;
      const inp = document.createElement("input");
      inp.className = "ad-inp"; inp.value = "0x" + get().toString(16).toUpperCase(); inp.spellcheck = false;
      span.replaceWith(inp); inp.focus(); inp.select();
      let done = false;
      const fin = ok => {
        if (done) return; done = true;
        if (ok) {
          let v = NaN; const s = inp.value.trim();
          try { v = AvrAsm.evaluate(s, { sym: n => AvrAsm.DEF[n.toUpperCase()], pc: 0 }); } catch (e) {}
          if (!isNaN(v)) set(v & ((1 << bitsN) - 1));
        }
        inp.replaceWith(span); renderAll();
      };
      inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); fin(true); } if (e.key === "Escape") { e.preventDefault(); fin(false); } e.stopPropagation(); });
      inp.addEventListener("blur", () => fin(true));
    };
  }
  function renderCpu(full) {
    const pane = $('[data-p="cpu"]');
    const S = cur && cur.S;
    if (!S) { pane.innerHTML = '<div class="ad-empty">–</div>'; return; }
    const d = S.cpu.data;
    if (full || !pane.firstChild) {
      pane.innerHTML = `<table class="ad-kv">
<tr><th>Programmzähler (PC)</th><td data-k="pc"></td></tr>
<tr><th>Stapelzeiger (SP)</th><td data-k="sp"></td></tr>
<tr><th>X-Register (r27:r26)</th><td data-k="x"></td></tr>
<tr><th>Y-Register (r29:r28)</th><td data-k="y"></td></tr>
<tr><th>Z-Register (r31:r30)</th><td data-k="z"></td></tr>
<tr><th>Statusregister (SREG)</th><td data-k="sreg"></td></tr>
<tr><th>Taktzähler</th><td data-k="cyc"></td></tr>
<tr><th>Frequenz</th><td data-k="freq"></td></tr>
<tr><th>Stoppuhr</th><td data-k="sw"></td></tr></table>
<div class="ad-sh">Register</div><div class="ad-regs"></div>`;
      const regs = pane.querySelector(".ad-regs");
      for (let i = 0; i < 32; i++) {
        const c = document.createElement("div"); c.className = "ad-reg";
        c.innerHTML = "<span>R" + String(i).padStart(2, "0") + '</span><b data-r="' + i + '"></b>';
        regs.appendChild(c);
        const b = c.querySelector("b"); b.title = "r" + i;
        editVal(b, 8, () => S.cpu.data[i], v => { S.cpu.data[i] = v; });
      }
      const sregTd = pane.querySelector('[data-k="sreg"]');
      sregTd.innerHTML = '<span class="ad-flags">' + "ITHSVNZC".split("").map((f, i) => '<label title="' + ["Interrupts global an", "T-Bit (BST/BLD)", "Half-Carry", "Vorzeichen (N ⊕ V)", "Überlauf (Zweierkomplement)", "Negativ", "Null", "Übertrag (Carry)"][i] + '"><input type="checkbox" data-f="' + (7 - i) + '">' + f + "</label>").join("") + '</span> <code data-k="sregv"></code>';
      sregTd.querySelectorAll("input").forEach(inp => inp.onchange = () => { if (running) return; const bit = +inp.dataset.f; S.cpu.data[0x5F] ^= 1 << bit; renderCpu(false); });
      editVal(pane.querySelector('[data-k="pc"]'), 14, () => S.cpu.pc, v => { S.cpu.pc = v; });
      editVal(pane.querySelector('[data-k="sp"]'), 16, () => S.cpu.SP, v => { S.cpu.SP = v; });
      [["x", 26], ["y", 28], ["z", 30]].forEach(([k, i]) => editVal(pane.querySelector('[data-k="' + k + '"]'), 16, () => d[i] | d[i + 1] << 8, v => { d[i] = v & 0xFF; d[i + 1] = v >> 8; }));
      pane.querySelector('[data-k="sw"]').onclick = () => { S.stopwatch = S.cpu.cycles; renderAll(); };
      pane.querySelector('[data-k="sw"]').title = "Klicken setzt die Stoppuhr auf 0";
    }
    const set = (k, t, ch) => { const x = pane.querySelector('[data-k="' + k + '"]'); if (x && x.textContent !== t) x.textContent = t; if (x) x.classList.toggle("chg", !!ch); };
    set("pc", h4(S.cpu.pc) + " (Byte " + h4(S.cpu.pc * 2) + ")");
    set("sp", h4(S.cpu.SP), changed(0x5D, d[0x5D]) || changed(0x5E, d[0x5E]));
    set("x", h4(d[26] | d[27] << 8), changed(26, d[26]) || changed(27, d[27]));
    set("y", h4(d[28] | d[29] << 8), changed(28, d[28]) || changed(29, d[29]));
    set("z", h4(d[30] | d[31] << 8), changed(30, d[30]) || changed(31, d[31]));
    set("sregv", h2(d[0x5F]), changed(0x5F, d[0x5F]));
    pane.querySelectorAll("[data-f]").forEach(inp => { const on = !!(d[0x5F] >> +inp.dataset.f & 1); inp.checked = on; inp.parentNode.classList.toggle("chg", !running && snap && !!(snap.sreg >> +inp.dataset.f & 1) !== on); });
    set("cyc", S.cpu.cycles.toLocaleString("de-DE"));
    set("freq", (freq / 1e6).toLocaleString("de-DE") + " MHz");
    set("sw", fmtTime((S.cpu.cycles - S.stopwatch) / freq) + "  ✕");
    pane.querySelectorAll("[data-r]").forEach(b => { const i = +b.dataset.r, t = h2(d[i]); if (b.textContent !== t) b.textContent = t; b.classList.toggle("chg", changed(i, d[i])); b.title = "r" + i + " = " + d[i] + (d[i] > 127 ? " (mit Vorzeichen " + (d[i] - 256) + ")" : "") + " = " + b8(d[i]); });
  }
  function renderIO(full) {
    const pane = $('[data-p="io"]');
    const S = cur && cur.S;
    if (!S) { pane.innerHTML = '<div class="ad-empty">–</div>'; return; }
    const d = S.cpu.data;
    if (full || !pane.firstChild) {
      const openSet = new Set(JSON.parse(lsGet("mitschriften-avr-io-open") || '["Pins (Arduino Uno)","PORTB"]'));
      pane.innerHTML = "";
      IO_GROUPS.forEach(([name, regs]) => {
        const det = document.createElement("details");
        det.open = openSet.has(name);
        det.innerHTML = "<summary>" + esc(name) + "</summary>";
        det.addEventListener("toggle", () => { det.open ? openSet.add(name) : openSet.delete(name); lsSet("mitschriften-avr-io-open", JSON.stringify([...openSet])); });
        const body = document.createElement("div");
        det.appendChild(body);
        if (!regs) {
          body.className = "ad-pins";
          ["D", "B", "C"].forEach(p => {
            const n = AvrSim.PORTS[p][1];
            for (let bit = 0; bit < n; bit++) {
              const lab = AvrSim.ARDUINO[p][bit];
              if (p === "B" && bit > 5) continue;
              const pin = document.createElement("button");
              pin.className = "ad-pin"; pin.dataset.port = p; pin.dataset.bit = bit;
              pin.innerHTML = "<i></i><span>" + esc(lab || "P" + p + bit) + "</span><small>P" + p + bit + "</small>";
              pin.onclick = () => {
                const ddr = d[AvrSim.PORTS[p][0] + 1] >> bit & 1;
                if (ddr) return;
                const st = S.inputs[p][bit];
                const nx = st == null ? false : st === false ? true : null;      // offen → 0 (gedrückt) → 1 → offen
                S.setInput(p, bit, nx);
                renderIO(false);
              };
              body.appendChild(pin);
            }
          });
          const hint = document.createElement("div"); hint.className = "ad-hint small";
          hint.textContent = "Ausgänge leuchten bei 1. Eingänge anklicken: offen → 0 (Taster gegen GND) → 1 → offen.";
          body.appendChild(hint);
        } else {
          const tbl = document.createElement("table"); tbl.className = "ad-io";
          regs.forEach(rn => {
            const addr = addrOf(rn);
            if (addr == null) return;
            const tr = document.createElement("tr");
            tr.innerHTML = '<th title="Datenadresse ' + h4(addr) + (addr < 0x60 ? ", I/O-Adresse " + h2(addr - 0x20) : "") + '">' + rn + '</th><td class="ad-hex"></td><td class="ad-bits"></td>';
            const bits = tr.querySelector(".ad-bits");
            for (let b = 7; b >= 0; b--) {
              const x = document.createElement("i"); x.dataset.b = b;
              const bn = (BITNAMES[rn] || [])[b];
              x.title = (bn && bn !== "-" ? bn + " · " : "") + "Bit " + b;
              x.onclick = () => { if (running) return; const v = S.cpu.readData(addr) ^ (1 << b); writeReg(S, rn, addr, v, 1 << b); renderAll(); };
              bits.appendChild(x);
            }
            const hx = tr.querySelector(".ad-hex"); hx.dataset.addr = addr;
            editVal(hx, 8, () => d[addr], v => writeReg(S, rn, addr, v, 0xFF));
            tr.dataset.addr = addr;
            tbl.appendChild(tr);
          });
          body.appendChild(tbl);
          if (name === "ADC") {
            const sl = document.createElement("div"); sl.className = "ad-adc";
            for (let ch = 0; ch < 6; ch++) {
              const row = document.createElement("label");
              row.innerHTML = "<span>A" + ch + '</span><input type="range" min="0" max="5" step="0.01" value="' + (S.adc.channelValues[ch] || 0) + '"><b>' + (S.adc.channelValues[ch] || 0).toFixed(2) + " V</b>";
              const inp = row.querySelector("input");
              inp.oninput = () => { S.adc.channelValues[ch] = +inp.value; row.querySelector("b").textContent = (+inp.value).toFixed(2) + " V"; };
              sl.appendChild(row);
            }
            body.appendChild(sl);
          }
          if (name === "USART0") {
            const info = document.createElement("div"); info.className = "ad-hint small ad-baudinfo"; body.appendChild(info);
          }
        }
        pane.appendChild(det);
      });
    }
    pane.querySelectorAll("tr[data-addr]").forEach(tr => {
      const a = +tr.dataset.addr, v = d[a];
      const hx = tr.querySelector(".ad-hex"); const t = h2(v);
      if (hx.textContent !== t) hx.textContent = t;
      hx.classList.toggle("chg", changed(a, v));
      tr.querySelectorAll(".ad-bits i").forEach(x => { const b = +x.dataset.b; x.classList.toggle("on", !!(v >> b & 1)); x.classList.toggle("chg", !running && !!snap && !!((snap.d[a] ^ v) >> b & 1)); });
    });
    pane.querySelectorAll(".ad-pin").forEach(pin => {
      const p = pin.dataset.port, b = +pin.dataset.bit, base = AvrSim.PORTS[p][0];
      const ddr = d[base + 1] >> b & 1, port = d[base + 2] >> b & 1, val = d[base] >> b & 1, inp = S.inputs[p][b];
      pin.classList.toggle("out", !!ddr); pin.classList.toggle("hi", !!val);
      pin.classList.toggle("forced", !ddr && inp != null);
      pin.title = ddr ? "Ausgang: " + (port ? "HIGH (1)" : "LOW (0)") : "Eingang: liest " + val + (inp == null ? (port ? " (offen, Pull-up an)" : " (offen, ohne Pull-up)") : inp ? " (auf 1 gelegt)" : " (auf 0 gelegt, z. B. Taster gedrückt)") + " – klicken zum Umschalten";
    });
    const bi = pane.querySelector(".ad-baudinfo");
    if (bi) { const bd = avrBaud(freq, d); bi.textContent = "Baudrate: " + bd.text + " · UBRR0 = " + bd.ubrr + (bd.u2x ? " · doppelte Geschwindigkeit (U2X0)" : ""); }
  }
  function writeReg(S, name, addr, v, mask) {
    if (/^PIN[BCD]$/.test(name)) {      // PIN-Bits: Eingang umschalten statt PORT toggeln
      const p = name[3];
      for (let b = 0; b < 8; b++) if (mask >> b & 1) S.setInput(p, b, !!(v >> b & 1));
      return;
    }
    if (name === "SREG") { S.cpu.data[addr] = v; return; }
    S.cpu.writeData(addr, v, mask);
  }
  function renderMem() {
    const box = $(".ad-mem");
    const S = cur && cur.S;
    if (!S) { box.innerHTML = ""; return; }
    let bytes, start = 0, end, label = a => h4(a);
    if (memKind === "data") { bytes = S.cpu.data; end = 0x900; }
    else if (memKind === "eeprom") { bytes = S.eeprom; end = 1024; }
    else { bytes = new Uint8Array(S.cpu.progMem.buffer); end = Math.max(64, Math.ceil(cur.r.maxAddr * 2 / 16) * 16 + 32); }
    const sp = S.cpu.SP, rows = [];
    for (let a = start; a < end; a += 16) {
      let hx = "", as = "";
      for (let i = 0; i < 16; i++) {
        const x = a + i, v = bytes[x];
        let cls = "";
        if (memKind === "data") { if (x === sp) cls = "sp"; else if (x > sp && x <= 0x8FF) cls = "stk"; if (!running && snap && snap.d[x] !== v) cls += " chg"; if (x < 0x20) cls += " reg"; else if (x < 0x100) cls += " io"; }
        if (memKind === "flash" && Math.floor(x / 2) === S.cpu.pc) cls += " pcb";
        hx += '<span class="' + cls + '"' + (memKind === "data" && AvrAsm.IO_NAMES[x] ? ' title="' + AvrAsm.IO_NAMES[x] + '"' : x < 0x20 && memKind === "data" ? ' title="r' + x + '"' : "") + ">" + v.toString(16).toUpperCase().padStart(2, "0") + "</span> ";
        as += v >= 32 && v < 127 ? esc(String.fromCharCode(v)) : "·";
      }
      rows.push('<div><b>' + label(a) + "</b> " + hx + '<em>' + as + "</em></div>");
    }
    box.innerHTML = rows.join("");
  }
  function renderSerial() {
    const S = cur && cur.S;
    const pre = $(".ad-ser");
    const t = S ? S.serialText().replace(/\r\n?/g, "\n").slice(-30000) : "";
    if (pre.textContent !== t) { const atEnd = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 4; pre.textContent = t; if (atEnd) pre.scrollTop = pre.scrollHeight; }
    if (S) { const d = S.cpu.data; $(".ad-baud").textContent = (d[0xC1] & 0x18 ? avrBaud(freq, d).text : "USART aus") + " · " + S.serial.length + " Bytes vom Controller gesendet"; }
  }

  /* ---------- von den Blöcken ---------- */
  function srcChanged(el) {
    if (cur && cur.el === el && el._asmSrc() !== cur.src && !cur.stale) {
      cur.stale = true;
      if (built && !$(".ad-msg").classList.contains("err")) msg('Der Quelltext wurde geändert. <a href="#" data-reload>⟲ Neu übersetzen und neu starten</a> (Strg+Umschalt+F5)', "warn");
    }
    if (cur && cur.el === el && cur.r && !cur.r.ok) load(true);
  }
  function bpsChanged(el) { if (cur && cur.el === el && cur.r && !cur.stale) { syncBps(); renderCode(); } }
  // Nach dem Wechsel der Mitschrift: Simulator auf einen vorhandenen Block umstellen
  function docChanged() {
    if (!built) return;
    renderPick();
    if (cur && cur.el && !cur.el.isConnected) { stop(); cur = null; emit("unload"); const w = root.closest(".fwin"); if (w && !w.hidden) open(null, true); else renderAll(); }
  }
  document.getElementById("btnAvrSim").onclick = () => open();
  let dcT = 0;
  new MutationObserver(() => { clearTimeout(dcT); dcT = setTimeout(docChanged, 150); }).observe(blocksEl, { childList: true });
  // war das Fenster beim letzten Mal offen, wieder mit dem ersten Block füllen
  if (Tools._wins.tabAvr && !Tools._wins.tabAvr.el.hidden) setTimeout(() => open(null, true), 300);
  // ohne das Debugger-Fenster zu öffnen laden (für die Schaltung)
  function prepare(el) {
    build();
    if (!(cur && cur.el === el && !cur.stale && cur.S)) { cur = { el, bps: new Set() }; load(true); }
    renderPick();
    return cur;
  }
  // Reset-Taste auf der Platine: Programm bleibt, Prozessor fängt von vorn an
  function resetCpu() {
    if (!cur || !cur.S) return;
    const was = running;
    stop(); cur.S.reset(); cur.S.stopwatch = 0; snap = takeSnap();
    emit("reset");
    setState("Reset");
    renderAll(); scrollToPc(); emit("frame");
    if (was) go(null);
  }
  function setSpeed(v) { speed = v; if (built) $('[data-a="speed"]').value = v; }
  return { open, srcChanged, bpsChanged, docChanged, prepare, resetCpu, setSpeed, speed: () => speed, freq: () => freq, on: f => hooks.add(f),
    _state: () => cur, _act: act, act, isRunning: () => running };
})();
