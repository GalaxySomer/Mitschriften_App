"use strict";

/* ================= Flashen auf den echten Arduino (avrdude, wie program.bat in Microchip Studio) ================= */
const AvrFlash = (() => {
  const N = () => window.mitschriftenNative;
  const can = () => !!(N() && N().avrFlash);
  const cfg = () => {
    let c = {};
    try { c = JSON.parse(lsGet("mitschriften-avrflash") || "{}") || {}; } catch (e) {}
    return Object.assign({ port: "COM3", baud: 115200, prog: "arduino", part: "m328p" }, c);
  };
  const saveCfg = c => lsSet("mitschriften-avrflash", JSON.stringify(c));
  const lastLog = () => lsGet("mitschriften-avrflash-log") || "";
  const fileName = src => ((String(src).match(/^\s*;\s*(.+)$/m) || [])[1] || "programm").replace(/[^\w-]+/g, "_").slice(0, 40).replace(/^_+|_+$/g, "") || "programm";
  const cmdOf = (c, file) => "avrdude -C avrdude.conf -p " + c.part + " -c " + c.prog + " -P " + c.port + " -b " + c.baud + " -U flash:w:" + file + ".hex:i";
  // avrdude-Meldungen verständlich machen
  function explain(log, c) {
    const L = String(log);
    if (/can'?t open device|could not open|cannot open port|unable to open port|ser_open\(\)/i.test(L)) return "Der Anschluss " + c.port + " lässt sich nicht öffnen. Ist der Arduino eingesteckt und der richtige COM-Port gewählt? Ist noch ein serieller Monitor (z. B. Arduino IDE oder Microchip Studio) offen, der den Port belegt?";
    if (/not in sync|not responding|stk500_getsync|stk500_recv|protocol expects sync|timeout/i.test(L)) return "Der Arduino antwortet nicht. Meist ist es der falsche COM-Port oder die falsche Baudrate (Uno: 115200, alter Nano: 57600). Hilft das nicht, einmal kurz die Reset-Taste drücken und nochmal flashen.";
    if (/signature.*(mismatch|doesn'?t match|expected)/i.test(L)) return "Am Port hängt ein anderer Chip als der ATmega328P. Prüfe das Board oder die Einstellung „Prozessor“.";
    if (/verification error|mismatch at/i.test(L)) return "Beim Prüfen nach dem Schreiben stimmte der Flash nicht. Nochmal versuchen, eventuell mit kürzerem oder anderem USB-Kabel.";
    if (/avrdude\.exe fehlt|ENOENT/i.test(L)) return "avrdude wurde nicht gefunden. Bitte im Mitschriften-HUB „Reparieren“ wählen oder das Feature „AVR-Assembler & Arduino“ neu installieren.";
    return "";
  }

  async function open(el) {
    const src = el._asmSrc ? el._asmSrc() : "";
    const r = AvrAsm.assemble(src);
    if (!r.ok) { if (el._asmRun) el._asmRun(); return; }
    const hex = AvrAsm.hex(r), name = fileName(src), bytes = r.words * 2;
    const c = cfg();
    const ov = document.createElement("div"); ov.className = "lm-overlay af-ov";
    const box = document.createElement("div"); box.className = "lm-box af-box"; ov.appendChild(box);
    box.innerHTML =
      '<h3>⚡ Auf den Arduino flashen</h3>' +
      '<div class="small af-info">Programm: <b>' + esc(name) + '.hex</b> · ' + bytes + " Bytes von 32 256 (" + Math.max(0.1, Math.round(bytes / 322.56 * 10) / 10).toLocaleString("de-DE") + " %)</div>" +
      (can() ?
        '<div class="af-row"><label>Anschluss <select class="af-port"></select></label><button class="af-scan" title="Angeschlossene Boards neu suchen">⟳ Suchen</button>' +
        '<label>Baudrate <select class="af-baud">' + [115200, 57600, 19200].map(b => '<option value="' + b + '"' + (+c.baud === b ? " selected" : "") + ">" + b + (b === 115200 ? " (Uno)" : b === 57600 ? " (alter Nano)" : "") + "</option>").join("") + "</select></label></div>" +
        '<details class="af-more"><summary>Weitere Einstellungen</summary><div class="af-row"><label>Programmer <input class="af-prog" value="' + esc(c.prog) + '" size="10"></label><label>Prozessor <input class="af-part" value="' + esc(c.part) + '" size="8"></label></div></details>' +
        '<div class="af-status small"></div><pre class="af-log" hidden></pre>' +
        '<div class="play-acts"><button class="af-logbtn" title="Ausgabe des letzten Flashens anzeigen (wie „Logfile des Flashens“)">📄 Logfile</button><button class="af-close">Schließen</button><button class="af-go code-run">⚡ Flashen</button></div>'
      :
        '<p>Flashen auf einen echten Arduino geht unter Windows, wenn Mitschriften über den <b>Mitschriften HUB</b> gestartet wird. Dort ist avrdude enthalten.</p>' +
        '<p class="small">Im Browser kannst du die HEX-Datei speichern und wie mit <code>program.bat</code> von Hand flashen:</p>' +
        '<pre class="af-log">' + esc(cmdOf(c, name)) + "</pre>" +
        '<div class="play-acts"><button class="af-close">Schließen</button><button class="af-copy">Befehl kopieren</button><button class="af-hex code-run">⤓ HEX speichern</button></div>');
    document.body.appendChild(ov);
    const $ = s => box.querySelector(s);
    let busy = false;
    const close = () => { if (!busy) { ov.remove(); document.removeEventListener("keydown", onKey, true); } };
    const onKey = e => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
    document.addEventListener("keydown", onKey, true);
    ov.addEventListener("mousedown", e => { if (e.target === ov) close(); });
    $(".af-close").onclick = close;
    if (!can()) {
      $(".af-copy").onclick = async () => { try { await navigator.clipboard.writeText(cmdOf(c, name)); $(".af-copy").textContent = "Kopiert ✓"; } catch (e) {} };
      $(".af-hex").onclick = () => {
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([hex], { type: "text/plain" })); a.download = name + ".hex";
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      };
      return;
    }
    const portSel = $(".af-port"), log = $(".af-log"), status = $(".af-status");
    const setStatus = (t, cls) => { status.textContent = t; status.className = "af-status small " + (cls || ""); };
    async function scan() {
      portSel.innerHTML = "<option>sucht …</option>";
      let list = [];
      try { list = await N().avrPorts(); } catch (e) {}
      const cur = cfg().port;
      const ard = list.find(p => /arduino|ch34|usb-serial|ftdi|cp210/i.test(p.name));
      let pick = list.some(p => p.port === cur) ? cur : ard ? ard.port : list.length ? list[0].port : cur;
      portSel.innerHTML = list.map(p => '<option value="' + esc(p.port) + '">' + esc(p.name) + "</option>").join("") +
        (list.some(p => p.port === pick) ? "" : '<option value="' + esc(pick) + '">' + esc(pick) + " (nicht gefunden)</option>") +
        '<option value="?">anderer Port …</option>';
      portSel.value = pick;
      setStatus(list.length ? list.length + (list.length === 1 ? " Anschluss" : " Anschlüsse") + " gefunden." : "Kein Board gefunden. Arduino per USB einstecken und ⟳ Suchen drücken.", list.length ? "" : "af-warn");
    }
    portSel.onchange = () => {
      if (portSel.value !== "?") return;
      const v = (prompt("COM-Port eingeben, z. B. COM3:", cfg().port) || "").trim().toUpperCase();
      if (/^COM\d{1,3}$/.test(v)) { const o = document.createElement("option"); o.value = v; o.textContent = v; portSel.insertBefore(o, portSel.lastChild); portSel.value = v; }
      else portSel.value = portSel.options[0].value;
    };
    $(".af-scan").onclick = scan;
    $(".af-logbtn").onclick = () => { log.hidden = !log.hidden; if (!log.hidden && !log.textContent) log.textContent = lastLog() || "Noch nicht geflasht."; };
    let off = null;
    $(".af-go").onclick = async () => {
      if (busy) return;
      const cc = { port: portSel.value, baud: +$(".af-baud").value, prog: $(".af-prog").value.trim() || "arduino", part: $(".af-part").value.trim() || "m328p" };
      if (!/^COM\d{1,3}$/i.test(cc.port)) { setStatus("Bitte einen COM-Port wählen.", "af-err"); return; }
      saveCfg(cc);
      busy = true; box.classList.add("af-busy");
      $(".af-go").disabled = true; $(".af-close").disabled = true;
      log.hidden = false; log.textContent = "> " + cmdOf(cc, "programm") + "\n";
      setStatus("Flasht … (der Arduino blinkt dabei)", "");
      off = N().onAvrLog(t => { log.textContent += t; log.scrollTop = log.scrollHeight; });
      let res;
      try { res = await N().avrFlash({ hex, name, port: cc.port, baud: cc.baud, prog: cc.prog, part: cc.part }); }
      catch (e) { res = { code: -1, log: String(e && e.message || e) }; }
      if (off) off();
      if (res.log && !log.textContent.includes(res.log.trim().slice(0, 40))) log.textContent += res.log;
      lsSet("mitschriften-avrflash-log", log.textContent.slice(-20000));
      busy = false; box.classList.remove("af-busy");
      $(".af-go").disabled = false; $(".af-close").disabled = false;
      if (res.code === 0) setStatus("✓ Fertig: " + bytes + " Bytes auf " + cc.port + " geschrieben und geprüft. Das Programm läuft jetzt auf dem Arduino.", "af-ok");
      else setStatus("✗ Flashen fehlgeschlagen. " + (explain(log.textContent, cc) || "Details stehen im Logfile darunter."), "af-err");
    };
    scan();
  }
  return { open, can };
})();
