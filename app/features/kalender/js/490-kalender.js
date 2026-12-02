"use strict";

/* ================= Kalender: Stundenplan, Hausaufgaben, Termine ================= */
const Kalender = (() => {
  const $ = id => document.getElementById(id);
  const FILE = [".mitschriften-kalender.json"];
  const DAYS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
  const DSHORT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  const DEFAULT_SLOTS = [["08:00", "09:30"], ["09:45", "11:15"], ["11:45", "13:15"], ["13:30", "15:00"], ["15:15", "16:45"], ["17:00", "18:30"]];
  const REPEAT = [["none", "Keine"], ["daily", "Täglich"], ["weekdays", "Werktags (Mo–Fr)"], ["weekly", "Wöchentlich"], ["biweekly", "Alle 2 Wochen"], ["monthly", "Monatlich"], ["yearly", "Jährlich"]];
  const REMIND = [[-1, "Keine"], [0, "Zum Zeitpunkt"], [5, "5 Minuten vorher"], [15, "15 Minuten vorher"], [30, "30 Minuten vorher"], [60, "1 Stunde vorher"], [120, "2 Stunden vorher"], [1440, "1 Tag vorher"], [2880, "2 Tage vorher"], [10080, "1 Woche vorher"]];
  const COLORS = ["#dbeafe", "#dcfce7", "#fde68a", "#fbcfe8", "#e9d5ff", "#cffafe", "#fed7aa", "#d9f99d", "#fecaca", "#e0e7ff", "#ccfbf1", "#f5d0fe"];
  const HOUR = 46;

  /* ---------- Datum ---------- */
  const pad = n => String(n).padStart(2, "0");
  const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const pd = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const monday = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return addD(x, -((x.getDay() + 6) % 7)); };
  const toMin = t => { const [h, m] = String(t || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
  const fromMin = m => pad(Math.floor(m / 60) % 24) + ":" + pad(m % 60);
  const wd = d => (d.getDay() + 6) % 7;
  function kw(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 864e5 + 1) / 7); }
  const deD = s => { const d = pd(s); return DSHORT[wd(d)] + ", " + pad(d.getDate()) + "." + pad(d.getMonth() + 1) + "."; };

  /* ---------- Daten ---------- */
  let data = null, loading = null, saveT = 0;
  let view = "week", cursor = new Date(), showDone = false;
  function blank() { return { app: "mitschriften-kalender", version: 1, slots: DEFAULT_SLOTS.map(([s, e]) => ({ s, e })), lessons: [], events: [], imports: [] }; }
  async function load() {
    if (data) return data;
    if (!loading) loading = (async () => {
      try { const d = JSON.parse(await readText(FILE)); data = Object.assign(blank(), d); }
      catch (e) { data = blank(); }
      return data;
    })();
    return loading;
  }
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(async () => {
      try { await writeFile(FILE, JSON.stringify(data)); }
      catch (e) { toast("Kalender konnte nicht gespeichert werden: " + e.message); }
    }, 250);
  }
  const slotTime = n => { const s = data.slots[n - 1] || { s: fromMin(7 * 60 + (n - 1) * 105), e: fromMin(7 * 60 + (n - 1) * 105 + 90) }; return s; };
  function colorOf(t) { let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; }

  /* ---------- Wiederholungen ---------- */
  function occurrences(ev, from, to) {
    const out = [], f = ev.repeat && ev.repeat.f || "none", until = ev.repeat && ev.repeat.until || "9999-12-31";
    const ex = new Set(ev.ex || []);
    const push = s => { if (s >= from && s <= to && s <= until && !ex.has(s)) out.push(s); };
    if (f === "none") { push(ev.date); return out; }
    const start = pd(ev.date), end = to < until ? to : until;
    if (f === "monthly" || f === "yearly") {
      for (let k = 0; k < 1200; k++) {
        const d = f === "monthly" ? new Date(start.getFullYear(), start.getMonth() + k, start.getDate()) : new Date(start.getFullYear() + k, start.getMonth(), start.getDate());
        if (d.getDate() !== start.getDate()) continue;
        const s = iso(d); if (s > end) break; push(s);
      }
      return out;
    }
    const step = f === "weekly" ? 7 : f === "biweekly" ? 14 : 1;
    let d = start;
    if (from > ev.date) { const skip = Math.floor((pd(from) - start) / 864e5 / step) - 1; if (skip > 0) d = addD(start, skip * step); }
    for (let k = 0; k < 4000; k++) {
      const s = iso(d); if (s > end) break;
      if (!(f === "weekdays" && wd(d) > 4)) push(s);
      d = addD(d, step);
    }
    return out;
  }
  // alle Einträge eines Zeitraums
  function itemsIn(from, to) {
    const items = [];
    data.lessons.forEach(l => { if (l.date >= from && l.date <= to) { const a = slotTime(l.slotFrom), b = slotTime(l.slotTo); items.push({ kind: "lesson", l, date: l.date, start: a.s, end: b.e, title: l.title }); } });
    data.events.forEach(ev => occurrences(ev, from, to).forEach(date => items.push({ kind: ev.kind, ev, date, start: ev.allDay ? null : ev.start, end: ev.allDay ? null : (ev.end || fromMin(toMin(ev.start) + 60)), title: ev.title, done: !!(ev.done && ev.done[date]) })));
    return items;
  }

  /* ---------- Stundenplan aus PDF lesen ---------- */
  async function parsePdf(bytes) {
    if (!feat("PdfEdit")) { featureMissing("pdf"); throw new Error("Feature PDF-Werkzeuge fehlt"); }
    await PdfEdit.libs();
    const doc = await pdfjsLib.getDocument({ data: bytes, isEvalSupported: false }).promise;
    const weeks = [];
    try {
      for (let pn = 1; pn <= doc.numPages; pn++) {
        const pg = await doc.getPage(pn);
        const vp = pg.getViewport({ scale: 1 });
        const tc = await pg.getTextContent();
        const items = tc.items.filter(it => it.str && it.str.trim()).map(it => {
          const [x, y] = vp.convertToViewportPoint(it.transform[4], it.transform[5]);
          const h = Math.hypot(it.transform[2], it.transform[3]) || 8;
          return { s: it.str.trim(), x, y: y - h * .8, b: y, w: it.width, h, cx: x + it.width / 2 };
        });
        const all = items.map(i => i.s).join(" ");
        const per = all.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})\s*(?:bis|-|–)\s*(\d{1,2})\.(\d{1,2})\.(\d{4})/);
        const heads = items.filter(i => DAYS.includes(i.s));
        if (!per || heads.length < 2) continue;
        const from = per[3] + "-" + pad(per[2]) + "-" + pad(per[1]), to = per[6] + "-" + pad(per[5]) + "-" + pad(per[4]);
        heads.sort((a, b) => a.cx - b.cx);
        const headBottom = Math.max(...heads.map(h => h.b)) + 4;
        const labels = items.filter(i => /^\d{1,2}$/.test(i.s) && i.cx < heads[0].cx - 30 && i.y > headBottom).sort((a, b) => a.y - b.y);
        if (!labels.length) continue;
        const colW = heads.length > 1 ? (heads[heads.length - 1].cx - heads[0].cx) / (heads.length - 1) : 120;
        const cols = heads.map(h => ({ day: DAYS.indexOf(h.s), l: h.cx - colW / 2, r: h.cx + colW / 2 }));
        const lc = labels.map(l => l.y + l.h * .4);
        const gap = lc.length > 1 ? (lc[lc.length - 1] - lc[0]) / (lc.length - 1) : 80;
        const rows = lc.map((c, k) => ({ n: +labels[k].s, t: k ? (lc[k - 1] + c) / 2 : Math.max(headBottom, c - gap / 2), b: k < lc.length - 1 ? (c + lc[k + 1]) / 2 : c + gap / 2 }));
        // Seite zeichnen, um die Trennlinien zwischen den Blöcken zu erkennen
        const sc = 2, cv = document.createElement("canvas");
        cv.width = Math.ceil(vp.width * sc); cv.height = Math.ceil(vp.height * sc);
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
        await pg.render({ canvasContext: ctx, viewport: pg.getViewport({ scale: sc }) }).promise;
        const lineAt = (col, y) => {
          const x0 = Math.round((col.l + 10) * sc), x1 = Math.round((col.r - 10) * sc);
          if (x1 <= x0) return true;
          const y0 = Math.max(0, Math.round((y - 7) * sc)), y1 = Math.round((y + 7) * sc);
          const img = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data, W = x1 - x0;
          for (let r = 0; r < y1 - y0; r++) {
            let dark = 0;
            for (let c = 0; c < W; c++) { const i = (r * W + c) * 4; if (img[i] + img[i + 1] + img[i + 2] < 420) dark++; }
            if (dark > W * .7) return true;
          }
          return false;
        };
        const lessons = [];
        const klass = (items.slice().sort((a, b) => b.h - a.h).find(i => !DAYS.includes(i.s) && i.y < headBottom) || {}).s || "";
        cols.forEach(col => {
          if (col.day < 0) return;
          const date = iso(addD(pd(from), col.day));
          if (date > to) return;
          // Zellen = Folgen von Zeilen ohne Trennlinie dazwischen
          let start = 0;
          for (let k = 0; k < rows.length; k++) {
            const last = k === rows.length - 1 || lineAt(col, rows[k].b);
            if (!last) continue;
            const top = rows[start].t, bot = rows[k].b;
            const inCell = items.filter(i => i.cx > col.l + 2 && i.cx < col.r - 2 && i.y + i.h / 2 > top && i.y + i.h / 2 < bot);
            entriesOf(inCell).forEach(e => lessons.push(Object.assign({ date, slotFrom: rows[start].n, slotTo: rows[k].n }, e)));
            start = k + 1;
          }
        });
        weeks.push({ from, to, klass, lessons });
      }
    } finally { doc.destroy(); }
    return weeks;
  }
  function entriesOf(items) {
    if (!items.length) return [];
    items.sort((a, b) => a.y - b.y || a.x - b.x);
    const lines = [];
    items.forEach(i => { const L = lines.find(l => Math.abs(l.y - i.y) < 3); if (L) L.parts.push(i); else lines.push({ y: i.y, parts: [i] }); });
    const txt = lines.map(l => l.parts.sort((a, b) => a.x - b.x).map(p => p.s).join(" ").trim()).filter(Boolean);
    const out = [];
    let cur = null;
    txt.forEach(t => {
      if (!cur || /^[A-Z]{1,3}\s?\d+(\.\d+)*\s/.test(t) && cur.lines.length > 1 || cur.lines.length >= 3) { cur = { lines: [] }; out.push(cur); }
      cur.lines.push(t);
    });
    return out.map(e => ({ title: e.lines[0], teacher: e.lines[1] && e.lines[1] !== "?" ? e.lines[1] : "", room: e.lines[2] || "" }));
  }
  async function importFiles(list) {
    await load();
    let n = 0, weeksDone = [], errs = [];
    for (const f of list) {
      try {
        const bytes = new Uint8Array(await (f.blob ? f.blob : f).arrayBuffer());
        const weeks = await parsePdf(bytes);
        if (!weeks.length) { errs.push(f.name + ": kein Stundenplan erkannt"); continue; }
        weeks.forEach(w => {
          const klass = w.klass;
          data.lessons = data.lessons.filter(l => !(l.date >= w.from && l.date <= w.to && l.klass === klass));
          w.lessons.forEach(l => data.lessons.push(Object.assign({ id: "le-" + uid(), klass }, l)));
          data.imports = data.imports.filter(x => !(x.from === w.from && x.klass === klass));
          data.imports.push({ from: w.from, to: w.to, klass, file: f.name, count: w.lessons.length, at: Date.now() });
          n += w.lessons.length; weeksDone.push(w);
        });
      } catch (e) { errs.push(f.name + ": " + e.message); }
    }
    data.imports.sort((a, b) => a.from.localeCompare(b.from));
    save();
    if (weeksDone.length) {
      cursor = pd(weeksDone[0].from); view = "week";
      toast("📥 " + weeksDone.map(w => "KW " + kw(pd(w.from))).join(", ") + ": " + n + " Stunden eingetragen." + (data.slotsChecked ? "" : " Prüfe unter ⚙ die Uhrzeiten der Blöcke."));
    }
    if (errs.length) toast("⚠ " + errs.join(" · "));
    if (document.body.dataset.mode === "cal") render();
    return { lessons: n, weeks: weeksDone.length, errors: errs };
  }
  async function importPaths(paths) {
    const files = [];
    for (const p of paths) files.push({ name: baseOf(p), blob: await readBlob(p) });
    await open();
    return importFiles(files);
  }

  /* ---------- Ansicht ---------- */
  async function open(date) {
    await flushSave();
    await load();
    if (date) cursor = pd(date);
    current = null; currentApp = null;
    setMode("cal");
    if (innerWidth < 1800 && !document.body.classList.contains("tools-closed")) { setToolsOpen(false); lsSet("mitschriften-cal-tools", "1"); }
    renderTree();
    document.title = "Kalender – Mitschriften";
    render();
  }
  function render() {
    const v = $("calView");
    if (!data || document.body.dataset.mode !== "cal") return;
    v.innerHTML = "";
    const head = document.createElement("div");
    head.className = "cal-head";
    const btn = (t, title, fn, cls) => { const b = document.createElement("button"); b.innerHTML = t; b.title = title; if (cls) b.className = cls; b.onclick = fn; return b; };
    const title = document.createElement("h2");
    const m = monday(cursor);
    if (view === "week") { const e = addD(m, 6); title.innerHTML = "KW " + kw(m) + ' <span class="small">' + pad(m.getDate()) + "." + pad(m.getMonth() + 1) + ". – " + pad(e.getDate()) + "." + pad(e.getMonth() + 1) + "." + e.getFullYear() + "</span>"; }
    else title.textContent = MONTHS[cursor.getMonth()] + " " + cursor.getFullYear();
    const seg = document.createElement("span"); seg.className = "cal-seg";
    seg.append(btn("Woche", "Wochenansicht", () => { view = "week"; render(); }, view === "week" ? "active" : ""), btn("Monat", "Monatsansicht", () => { view = "month"; render(); }, view === "month" ? "active" : ""));
    const step = d => { cursor = view === "week" ? addD(cursor, 7 * d) : new Date(cursor.getFullYear(), cursor.getMonth() + d, 1); render(); };
    const imp = document.createElement("input"); imp.type = "file"; imp.accept = ".pdf,application/pdf"; imp.multiple = true; imp.hidden = true;
    imp.onchange = () => { const fs = [...imp.files]; imp.value = ""; if (fs.length) importFiles(fs); };
    head.append(btn("‹", "Zurück", () => step(-1)), btn("Heute", "Zu heute springen", () => { cursor = new Date(); render(); }), btn("›", "Weiter", () => step(1)), title,
      Object.assign(document.createElement("span"), { className: "spacer" }), seg,
      btn("＋ Termin", "Neuen Termin eintragen", () => edit({ kind: "termin" })), btn("＋ Hausaufgabe", "Neue Hausaufgabe eintragen", () => edit({ kind: "ha" })),
      btn("📥 Stundenplan", "Stundenplan-PDF einlesen (auch per Ziehen auf den Kalender)", () => imp.click(), "primary"), btn("⚙", "Uhrzeiten der Blöcke und eingelesene Stundenpläne", settings), imp);
    const body = document.createElement("div"); body.className = "cal-body";
    const main = document.createElement("div"); main.className = "cal-main";
    body.append(main, side());
    v.append(head, body);
    if (view === "week") week(main); else month(main);
  }

  function week(box) {
    const m = monday(cursor), from = iso(m), to = iso(addD(m, 6));
    const items = itemsIn(from, to);
    const weekend = items.some(i => wd(pd(i.date)) > 4);
    const nd = weekend ? 7 : 5;
    let minH = 8, maxH = 18;
    items.forEach(i => { if (i.start) { minH = Math.min(minH, Math.floor(toMin(i.start) / 60)); maxH = Math.max(maxH, Math.ceil(toMin(i.end) / 60)); } });
    const grid = document.createElement("div"); grid.className = "cw"; grid.style.setProperty("--nd", nd);
    const tdy = iso(new Date());
    // Kopf
    grid.appendChild(Object.assign(document.createElement("div"), { className: "cw-corner" }));
    for (let k = 0; k < nd; k++) {
      const d = addD(m, k), h = document.createElement("div");
      h.className = "cw-day" + (iso(d) === tdy ? " today" : "");
      h.innerHTML = "<b>" + DSHORT[k] + "</b> " + pad(d.getDate()) + "." + pad(d.getMonth() + 1) + ".";
      grid.appendChild(h);
    }
    // Ganztägig: Hausaufgaben und ganztägige Termine
    grid.appendChild(Object.assign(document.createElement("div"), { className: "cw-adl", textContent: "ganztägig" }));
    for (let k = 0; k < nd; k++) {
      const ds = iso(addD(m, k)), c = document.createElement("div");
      c.className = "cw-ad";
      items.filter(i => i.date === ds && i.kind !== "lesson" && (!i.start || i.kind === "ha")).forEach(i => c.appendChild(chip(i)));
      c.ondblclick = e => { if (e.target === c) edit({ kind: "ha", date: ds }); };
      grid.appendChild(c);
    }
    // Zeitraster
    const gut = document.createElement("div"); gut.className = "cw-gut";
    for (let h = minH; h < maxH; h++) gut.appendChild(Object.assign(document.createElement("div"), { className: "cw-h", textContent: pad(h) + ":00" }));
    grid.appendChild(gut);
    for (let k = 0; k < nd; k++) {
      const ds = iso(addD(m, k)), col = document.createElement("div");
      col.className = "cw-col" + (ds === tdy ? " today" : "");
      col.style.height = (maxH - minH) * HOUR + "px";
      col.style.setProperty("--hour", HOUR + "px");
      const its = items.filter(i => i.date === ds && i.start && i.kind !== "ha");
      lanes(its).forEach(({ it, lane, n }) => {
        const top = (toMin(it.start) - minH * 60) / 60 * HOUR, hgt = Math.max(20, (toMin(it.end) - toMin(it.start)) / 60 * HOUR);
        const el = block(it);
        Object.assign(el.style, { top: top + "px", height: hgt - 2 + "px", left: "calc(" + (lane / n * 100) + "% + 2px)", width: "calc(" + (100 / n) + "% - 4px)" });
        col.appendChild(el);
      });
      if (ds === tdy) { const now = new Date(), mm = now.getHours() * 60 + now.getMinutes(); if (mm >= minH * 60 && mm <= maxH * 60) { const ln = document.createElement("div"); ln.className = "cw-now"; ln.style.top = (mm - minH * 60) / 60 * HOUR + "px"; col.appendChild(ln); } }
      col.onclick = e => {
        if (e.target !== col) return;
        const r = col.getBoundingClientRect(), mm = minH * 60 + Math.floor((e.clientY - r.top) / HOUR * 2) * 30;
        edit({ kind: "termin", date: ds, start: fromMin(mm), end: fromMin(mm + 60) });
      };
      grid.appendChild(col);
    }
    box.appendChild(grid);
    if (!data.lessons.length && !data.events.length) {
      const hint = document.createElement("div"); hint.className = "cal-hint";
      hint.innerHTML = "Noch leer. Ziehe eine Stundenplan-PDF hierher oder klicke auf <b>📥 Stundenplan</b>. Ein Klick in eine freie Stelle legt einen Termin an.";
      box.prepend(hint);
    }
  }
  function lanes(its) {
    its.sort((a, b) => toMin(a.start) - toMin(b.start) || toMin(b.end) - toMin(a.end));
    const out = [];
    let cluster = [], cEnd = -1;
    const flush = () => { const ends = []; cluster.forEach(o => { let k = ends.findIndex(e => e <= toMin(o.it.start)); if (k < 0) { k = ends.length; ends.push(0); } ends[k] = toMin(o.it.end); o.lane = k; }); cluster.forEach(o => { o.n = ends.length; out.push(o); }); cluster = []; };
    its.forEach(it => { if (toMin(it.start) >= cEnd && cluster.length) flush(); cluster.push({ it }); cEnd = Math.max(cEnd, toMin(it.end)); });
    if (cluster.length) flush();
    return out;
  }
  function block(it) {
    const el = document.createElement("div");
    el.className = "cb cb-" + it.kind;
    if (it.kind === "lesson") {
      el.style.background = colorOf(it.title);
      el.innerHTML = "<b></b><span></span><span class='small'></span>";
      el.children[0].textContent = it.title;
      el.children[1].textContent = [it.l.room, it.l.teacher].filter(Boolean).join(" · ");
      el.children[2].textContent = it.start + "–" + it.end;
    } else {
      el.innerHTML = "<b></b><span class='small'></span>";
      el.children[0].textContent = (it.ev.repeat && it.ev.repeat.f !== "none" ? "↻ " : "") + (it.ev.remind >= 0 ? "⏰ " : "") + it.title;
      el.children[1].textContent = it.start + "–" + it.end + (it.ev.ort ? " · " + it.ev.ort : "");
    }
    el.title = el.innerText;
    el.onclick = e => { e.stopPropagation(); it.kind === "lesson" ? lessonPop(it, el) : edit(it.ev, it.date); };
    return el;
  }
  function chip(i) {
    const c = document.createElement("div");
    c.className = "cc cc-" + i.kind + (i.done ? " done" : "") + (i.kind === "ha" && !i.done && i.date < iso(new Date()) ? " late" : "");
    if (i.kind === "ha") {
      const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = i.done; cb.title = "Erledigt";
      cb.onclick = e => { e.stopPropagation(); setDone(i.ev, i.date, cb.checked); };
      c.appendChild(cb);
    } else if (i.kind === "lesson") c.style.background = colorOf(i.title);
    const t = document.createElement("span");
    t.textContent = (i.kind === "ha" ? "📚 " : "") + (i.kind === "termin" && i.start ? i.start + " " : "") + i.title + (i.ev && i.ev.remind >= 0 ? " ⏰" : "");
    c.appendChild(t);
    c.title = (i.start ? i.start + (i.end ? "–" + i.end : "") + " " : "") + i.title + (i.ev && i.ev.fach ? " (" + i.ev.fach + ")" : "") + (i.l ? " · " + [i.l.room, i.l.teacher].filter(Boolean).join(" · ") : "");
    c.onclick = e => { e.stopPropagation(); i.kind === "lesson" ? lessonPop(i, c) : edit(i.ev, i.date); };
    return c;
  }
  function month(box) {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1), start = monday(first);
    const from = iso(start), to = iso(addD(start, 41));
    const items = itemsIn(from, to), tdy = iso(new Date());
    const g = document.createElement("div"); g.className = "cm";
    DSHORT.forEach(d => g.appendChild(Object.assign(document.createElement("div"), { className: "cm-dh", textContent: d })));
    for (let k = 0; k < 42; k++) {
      const d = addD(start, k), ds = iso(d), c = document.createElement("div");
      c.className = "cm-cell" + (d.getMonth() !== cursor.getMonth() ? " other" : "") + (ds === tdy ? " today" : "");
      const n = document.createElement("button"); n.className = "cm-n"; n.textContent = d.getDate(); n.title = "Woche anzeigen";
      n.onclick = e => { e.stopPropagation(); cursor = d; view = "week"; render(); };
      c.appendChild(n);
      const day = items.filter(i => i.date === ds).sort((a, b) => (a.kind === "lesson") - (b.kind === "lesson") || (a.start || "").localeCompare(b.start || ""));
      day.slice(0, 5).forEach(i => c.appendChild(chip(i)));
      if (day.length > 5) { const more = document.createElement("div"); more.className = "cm-more"; more.textContent = "+ " + (day.length - 5) + " weitere"; more.onclick = e => { e.stopPropagation(); cursor = d; view = "week"; render(); }; c.appendChild(more); }
      c.onclick = e => { if (e.target === c) edit({ kind: "termin", date: ds }); };
      g.appendChild(c);
    }
    box.appendChild(g);
  }
  function side() {
    const s = document.createElement("aside"); s.className = "cal-side";
    const tdy = iso(new Date());
    // offene Hausaufgaben: jeweils die nächste offene Fälligkeit
    const has = [];
    data.events.filter(e => e.kind === "ha").forEach(ev => {
      const occ = occurrences(ev, iso(addD(new Date(), -60)), iso(addD(new Date(), 120)));
      const open = occ.filter(d => !(ev.done && ev.done[d]));
      const pick = open.find(d => d >= tdy) || open[open.length - 1];
      if (pick && (open.includes(pick))) has.push({ ev, date: pick, done: false });
      if (showDone) occ.filter(d => ev.done && ev.done[d]).slice(-3).forEach(d => has.push({ ev, date: d, done: true }));
    });
    has.sort((a, b) => a.done - b.done || a.date.localeCompare(b.date));
    const h1 = document.createElement("h3"); h1.textContent = "📚 Hausaufgaben";
    const tg = document.createElement("label"); tg.className = "small cal-tg";
    tg.innerHTML = '<input type="checkbox"> erledigte zeigen'; tg.firstChild.checked = showDone; tg.firstChild.onchange = () => { showDone = tg.firstChild.checked; render(); };
    s.append(h1, tg);
    if (!has.length) s.appendChild(Object.assign(document.createElement("div"), { className: "small cal-empty", textContent: "Keine offenen Hausaufgaben." }));
    has.forEach(h => {
      const r = document.createElement("div");
      r.className = "cal-ha" + (h.done ? " done" : "") + (!h.done && h.date < tdy ? " late" : "");
      const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = h.done; cb.onclick = () => setDone(h.ev, h.date, cb.checked);
      const t = document.createElement("div");
      t.innerHTML = "<b></b><span class='small'></span>";
      t.firstChild.textContent = h.ev.title;
      t.lastChild.textContent = (h.ev.fach ? h.ev.fach + " · " : "") + "bis " + (h.date === tdy ? "heute" : h.date === iso(addD(new Date(), 1)) ? "morgen" : deD(h.date)) + (h.ev.start ? " " + h.ev.start : "");
      t.onclick = () => edit(h.ev, h.date);
      r.append(cb, t); s.appendChild(r);
    });
    const h2 = document.createElement("h3"); h2.textContent = "📅 Nächste Termine";
    s.appendChild(h2);
    const up = itemsIn(tdy, iso(addD(new Date(), 30))).filter(i => i.kind === "termin").sort((a, b) => a.date.localeCompare(b.date) || (a.start || "").localeCompare(b.start || "")).slice(0, 8);
    if (!up.length) s.appendChild(Object.assign(document.createElement("div"), { className: "small cal-empty", textContent: "Keine Termine in den nächsten 30 Tagen." }));
    up.forEach(i => {
      const r = document.createElement("div"); r.className = "cal-up";
      r.innerHTML = "<span class='small'></span><b></b>";
      r.firstChild.textContent = deD(i.date) + (i.start ? " " + i.start : "");
      r.lastChild.textContent = i.title;
      r.onclick = () => edit(i.ev, i.date);
      s.appendChild(r);
    });
    if ("Notification" in window && Notification.permission !== "granted" && data.events.some(e => e.remind >= 0)) {
      const b = document.createElement("button"); b.className = "cal-perm"; b.textContent = "🔔 Erinnerungen als Mitteilung erlauben";
      b.onclick = () => Notification.requestPermission().then(() => render());
      s.appendChild(b);
    }
    return s;
  }
  function setDone(ev, date, on) {
    ev.done = ev.done || {};
    if (on) ev.done[date] = true; else delete ev.done[date];
    save(); render();
  }

  /* ---------- Stunde anklicken ---------- */
  function lessonPop(it, anchor) {
    const l = it.l;
    const items = [
      { icon: "📚", label: "Hausaufgabe für dieses Fach", fn: () => {
        const next = data.lessons.filter(x => x.title === l.title && x.date > l.date).sort((a, b) => a.date.localeCompare(b.date))[0];
        edit({ kind: "ha", fach: l.title, date: next ? next.date : iso(addD(pd(l.date), 7)) });
      } },
      { icon: "📅", label: "Termin zur gleichen Zeit", fn: () => edit({ kind: "termin", date: l.date, start: it.start, end: it.end, title: l.title, ort: l.room }) },
      "-",
      { icon: "🗑", label: "Diese Stunde entfernen", danger: true, fn: () => { data.lessons = data.lessons.filter(x => x !== l); save(); render(); } }
    ];
    const r = anchor.getBoundingClientRect();
    showCtxMenu(r.left + 10, r.bottom + 4, items);
    const m = $("ctxMenu");
    const info = document.createElement("div"); info.className = "cm-info";
    info.innerHTML = "<b></b><div class='small'></div>";
    info.firstChild.textContent = l.title;
    info.lastChild.textContent = deD(l.date) + ", " + it.start + "–" + it.end + " (Block " + (l.slotFrom === l.slotTo ? l.slotFrom : l.slotFrom + "–" + l.slotTo) + ")" + (l.teacher ? " · " + l.teacher : "") + (l.room ? " · " + l.room : "");
    m.prepend(info);
  }

  /* ---------- Termin / Hausaufgabe bearbeiten ---------- */
  function edit(ev, occDate) {
    const isNew = !ev.id;
    const e = Object.assign({ kind: "termin", title: "", fach: "", date: iso(cursor), allDay: false, start: "10:00", end: "11:00", ort: "", notes: "", repeat: { f: "none", until: "" }, remind: -1 }, JSON.parse(JSON.stringify(ev)));
    if (isNew && e.kind === "ha" && !ev.start) { e.allDay = true; e.start = ""; }
    if (isNew && !ev.date) e.date = iso(new Date()) >= iso(monday(cursor)) && iso(new Date()) <= iso(addD(monday(cursor), 6)) ? iso(new Date()) : iso(monday(cursor));
    const dlg = $("calDlg"), box = dlg.firstElementChild;
    const fachs = [...new Set(data.lessons.map(l => l.title).concat(data.events.map(x => x.fach).filter(Boolean)))].sort();
    box.innerHTML = `
      <div class="cd-kind"><button data-k="termin">📅 Termin</button><button data-k="ha">📚 Hausaufgabe</button></div>
      <input class="cd-title" placeholder="Titel">
      <label class="cd-row cd-fach"><span>Fach</span><input class="cd-f" list="calFachs" placeholder="optional"></label>
      <datalist id="calFachs">${fachs.map(f => '<option value="' + esc(f) + '">').join("")}</datalist>
      <label class="cd-row"><span class="cd-dl">Datum</span><input type="date" class="cd-date"></label>
      <label class="cd-row cd-ad"><span></span><span><input type="checkbox" class="cd-allday"> ganztägig</span></label>
      <label class="cd-row cd-times"><span class="cd-tl">Zeit</span><span><input type="time" class="cd-s"> <span class="cd-bis">bis <input type="time" class="cd-e"></span></span></label>
      <label class="cd-row cd-ort"><span>Ort</span><input class="cd-o" placeholder="optional"></label>
      <label class="cd-row"><span>Wiederholen</span><span><select class="cd-rep">${REPEAT.map(([k, l]) => '<option value="' + k + '">' + l + "</option>").join("")}</select> <span class="cd-until">bis <input type="date" class="cd-u"></span></span></label>
      <label class="cd-row"><span>Erinnerung</span><select class="cd-rem">${REMIND.map(([k, l]) => '<option value="' + k + '">' + l + "</option>").join("")}</select></label>
      <textarea class="cd-notes" rows="3" placeholder="Notizen, z. B. Seite 42, Nr. 3–5"></textarea>
      <div class="cd-btns"><button class="primary cd-ok">Speichern</button><button class="cd-no">Abbrechen</button><span class="spacer"></span></div>`;
    const q = s => box.querySelector(s);
    const sync = () => {
      box.querySelectorAll(".cd-kind button").forEach(b => b.classList.toggle("active", b.dataset.k === e.kind));
      const ha = e.kind === "ha";
      q(".cd-dl").textContent = ha ? "Fällig am" : "Datum";
      q(".cd-tl").textContent = ha ? "Uhrzeit" : "Zeit";
      q(".cd-bis").hidden = ha; q(".cd-ort").hidden = ha; q(".cd-ad").hidden = ha;
      q(".cd-times").hidden = !ha && q(".cd-allday").checked;
      q(".cd-until").hidden = q(".cd-rep").value === "none";
      q(".cd-title").placeholder = ha ? "Was ist zu tun? z. B. Aufgaben S. 42" : "Titel, z. B. Klausur Mathe";
    };
    box.querySelectorAll(".cd-kind button").forEach(b => b.onclick = () => { e.kind = b.dataset.k; sync(); });
    q(".cd-title").value = e.title; q(".cd-f").value = e.fach || ""; q(".cd-date").value = e.date; q(".cd-allday").checked = !!e.allDay;
    q(".cd-s").value = e.start || ""; q(".cd-e").value = e.end || ""; q(".cd-o").value = e.ort || ""; q(".cd-rep").value = e.repeat.f || "none"; q(".cd-u").value = e.repeat.until || "";
    q(".cd-rem").value = String(e.remind); q(".cd-notes").value = e.notes || "";
    q(".cd-allday").onchange = sync; q(".cd-rep").onchange = sync;
    q(".cd-s").onchange = () => { if (e.kind === "termin" && q(".cd-e").value && toMin(q(".cd-e").value) <= toMin(q(".cd-s").value)) q(".cd-e").value = fromMin(toMin(q(".cd-s").value) + 60); };
    const close = () => { dlg.classList.remove("open"); };
    const ok = async () => {
      const title = q(".cd-title").value.trim();
      if (!title) { q(".cd-title").focus(); q(".cd-title").classList.add("err"); return; }
      if (!q(".cd-date").value) { q(".cd-date").focus(); return; }
      const ha = e.kind === "ha";
      Object.assign(e, { title, fach: q(".cd-f").value.trim(), date: q(".cd-date").value, ort: ha ? "" : q(".cd-o").value.trim(), notes: q(".cd-notes").value.trim(),
        repeat: { f: q(".cd-rep").value, until: q(".cd-rep").value === "none" ? "" : q(".cd-u").value }, remind: +q(".cd-rem").value });
      if (ha) { e.start = q(".cd-s").value; e.allDay = !e.start; e.end = ""; }
      else { e.allDay = q(".cd-allday").checked; e.start = e.allDay ? "" : q(".cd-s").value || "10:00"; e.end = e.allDay ? "" : q(".cd-e").value || fromMin(toMin(e.start) + 60); }
      if (isNew) { e.id = "ev-" + uid(); e.created = Date.now(); data.events.push(e); }
      else { const k = data.events.findIndex(x => x.id === e.id); if (k >= 0) data.events[k] = e; }
      save(); close(); render();
      if (e.remind >= 0 && "Notification" in window && Notification.permission === "default") { try { await Notification.requestPermission(); } catch (er) {} render(); }
      check();
    };
    q(".cd-ok").onclick = ok;
    q(".cd-no").onclick = close;
    if (!isNew) {
      const btns = q(".cd-btns");
      const rec = e.repeat && e.repeat.f !== "none" && occDate;
      const del = document.createElement("button"); del.className = "danger"; del.textContent = rec ? "Nur diesen löschen" : "Löschen";
      del.onclick = () => {
        if (rec) { const o = data.events.find(x => x.id === e.id); o.ex = (o.ex || []).concat(occDate); }
        else data.events = data.events.filter(x => x.id !== e.id);
        save(); close(); render();
      };
      btns.appendChild(del);
      if (rec) { const all = document.createElement("button"); all.className = "danger"; all.textContent = "Alle löschen"; all.onclick = () => { if (!confirm("Alle Wiederholungen von „" + e.title + "“ löschen?")) return; data.events = data.events.filter(x => x.id !== e.id); save(); close(); render(); }; btns.appendChild(all); }
    }
    box.onkeydown = ev2 => { ev2.stopPropagation(); if (ev2.key === "Escape") close(); if (ev2.key === "Enter" && (ev2.ctrlKey || ev2.target.tagName === "INPUT" && ev2.target.type !== "checkbox")) { ev2.preventDefault(); ok(); } };
    dlg.onmousedown = ev2 => { if (ev2.target === dlg) close(); };
    sync();
    dlg.classList.add("open");
    setTimeout(() => q(".cd-title").focus(), 0);
  }

  /* ---------- Einstellungen: Uhrzeiten, Importe ---------- */
  function settings() {
    const dlg = $("calDlg"), box = dlg.firstElementChild;
    box.innerHTML = '<h3>Uhrzeiten der Blöcke</h3><p class="small">Der Stundenplan nennt nur die Blocknummern. Trage hier ein, wann die Blöcke beginnen und enden.</p><div class="cd-slots"></div>' +
      '<button class="cd-addslot">＋ Block</button><h3>Eingelesene Stundenpläne</h3><div class="cd-imps"></div><div class="cd-btns"><button class="primary cd-ok">Fertig</button></div>';
    const sl = box.querySelector(".cd-slots");
    const drawSlots = () => {
      sl.innerHTML = "";
      data.slots.forEach((s, k) => {
        const r = document.createElement("div"); r.className = "cd-slot";
        r.innerHTML = "<b>" + (k + 1) + ".</b> <input type='time'> bis <input type='time'> <button title='Entfernen'>✕</button>";
        const [a, b] = r.querySelectorAll("input"); a.value = s.s; b.value = s.e;
        a.onchange = () => { s.s = a.value; data.slotsChecked = true; save(); }; b.onchange = () => { s.e = b.value; data.slotsChecked = true; save(); };
        r.querySelector("button").onclick = () => { data.slots.splice(k, 1); save(); drawSlots(); };
        sl.appendChild(r);
      });
    };
    drawSlots();
    box.querySelector(".cd-addslot").onclick = () => { const l = data.slots[data.slots.length - 1]; const st = l ? toMin(l.e) + 15 : 480; data.slots.push({ s: fromMin(st), e: fromMin(st + 90) }); save(); drawSlots(); };
    const im = box.querySelector(".cd-imps");
    const drawImps = () => {
      im.innerHTML = data.imports.length ? "" : '<div class="small">Noch keine.</div>';
      data.imports.forEach(x => {
        const r = document.createElement("div"); r.className = "cd-imp";
        r.innerHTML = "<span></span><button class='danger'>Entfernen</button>";
        r.firstChild.textContent = "KW " + kw(pd(x.from)) + " · " + deDate(x.from) + "–" + deDate(x.to) + " · " + (x.klass || "") + " · " + x.count + " Stunden";
        r.lastChild.onclick = () => { data.lessons = data.lessons.filter(l => !(l.date >= x.from && l.date <= x.to && l.klass === x.klass)); data.imports = data.imports.filter(y => y !== x); save(); drawImps(); };
        im.appendChild(r);
      });
    };
    drawImps();
    box.querySelector(".cd-ok").onclick = () => { data.slotsChecked = true; save(); dlg.classList.remove("open"); render(); };
    box.onkeydown = e => { e.stopPropagation(); if (e.key === "Escape") { dlg.classList.remove("open"); render(); } };
    dlg.onmousedown = e => { if (e.target === dlg) { dlg.classList.remove("open"); render(); } };
    dlg.classList.add("open");
  }

  /* ---------- Erinnerungen ---------- */
  const FIRED = "mitschriften-cal-fired";
  function check() {
    if (!data) return;
    let fired = {};
    try { fired = JSON.parse(lsGet(FIRED) || "{}"); } catch (e) {}
    const now = Date.now(), from = iso(addD(new Date(), -2)), to = iso(addD(new Date(), 8));
    let changed = false;
    data.events.forEach(ev => {
      if (!(ev.remind >= 0)) return;
      occurrences(ev, from, to).forEach(ds => {
        if (ev.kind === "ha" && ev.done && ev.done[ds]) return;
        const at = pd(ds); const t = ev.allDay || !ev.start ? (ev.kind === "ha" ? 8 * 60 : 8 * 60) : toMin(ev.start);
        at.setMinutes(t);
        const fire = at.getTime() - ev.remind * 60000, key = ev.id + "|" + ds + "|" + ev.remind;
        if (fire <= now && now - fire < 12 * 3600e3 && !fired[key]) {
          fired[key] = now; changed = true;
          const when = (ev.kind === "ha" ? "fällig " : "") + (ds === iso(new Date()) ? "heute" : deD(ds)) + (ev.start ? " um " + ev.start : "");
          const msg = (ev.kind === "ha" ? "📚 " : "📅 ") + ev.title + " – " + when;
          toast("⏰ " + msg, () => open(ds));
          if ("Notification" in window && Notification.permission === "granted") { try { const n = new Notification("Erinnerung", { body: msg, tag: key }); n.onclick = () => { focus(); open(ds); }; } catch (e) {} }
        }
      });
    });
    if (changed) { Object.keys(fired).forEach(k => { if (now - fired[k] > 30 * 864e5) delete fired[k]; }); lsSet(FIRED, JSON.stringify(fired)); }
  }
  setInterval(check, 30000);
  function toast(text, onOpen) {
    const box = $("calToasts");
    const t = document.createElement("div"); t.className = "cal-toast";
    t.innerHTML = "<span></span><button title='Schließen'>✕</button>";
    t.firstChild.textContent = text;
    if (onOpen) { t.firstChild.style.cursor = "pointer"; t.firstChild.onclick = () => { onOpen(); t.remove(); }; }
    t.lastChild.onclick = () => t.remove();
    box.appendChild(t);
    setTimeout(() => t.remove(), onOpen ? 60000 : 9000);
  }

  /* ---------- PDFs auf den Kalender ziehen ---------- */
  const cv = $("calView");
  cv.addEventListener("dragover", e => { if ([...(e.dataTransfer.items || [])].some(i => i.kind === "file")) { e.preventDefault(); cv.classList.add("drop"); } });
  cv.addEventListener("dragleave", e => { if (e.target === cv) cv.classList.remove("drop"); });
  cv.addEventListener("drop", e => { e.preventDefault(); cv.classList.remove("drop"); const fs = [...e.dataTransfer.files].filter(f => /\.pdf$/i.test(f.name)); if (fs.length) importFiles(fs); });

  $("btnCal").onclick = () => open();
  function leaving() { if (lsGet("mitschriften-cal-tools")) { lsSet("mitschriften-cal-tools", ""); setToolsOpen(true); } document.getElementById("ctxMenu") && (document.getElementById("ctxMenu").style.display = "none"); }
  async function afterOpen() { data = null; loading = null; await load(); check(); }
  return { open, afterOpen, load, leaving, importFiles, importPaths, parsePdf, check, occurrences, render, _data: () => data };
})();
