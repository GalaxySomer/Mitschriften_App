"use strict";

/* ================= Catch-up: dynamische Lernplanung nach Modulhandbuch ================= */
const CatchUp = (() => {
  const DIR = ["Catch-up"], OLDFILE = ["Catch-up", ".catchup.json"], FILE = [".mitschriften-catchup.json"];
  const CUR = (() => { try { return JSON.parse(document.getElementById("curriculum").textContent); } catch (e) { return []; } })();
  const MODS = new Map(CUR.map(m => [m.nr, m]));
  const TMS = new Map();
  CUR.forEach(m => m.tms.forEach(t => { t.mod = m; TMS.set(t.nr, t); }));
  const FOCUS = { DA: [24, 25, 26, 27, 28], CS: [29, 30, 31, 32, 33] };
  const STOP = new Set("sowie durch gegen ihrer deren werden zwischen anhand insbesondere ausgewahlte ausgewahlter ausgewahlten grundlagen uberblick einfuhrung beispiele beispielhafte bedeutung allgemeine allgemeinen aktuelle aktuellen verschiedene wesentliche wesentlichen moglichkeiten unterschiedliche unter einer eines einem einen welche dieser diese dieses jeweils sowohl bezug hinblick rahmen grundsatze themen thema modul module teilmodul stunde stunden mitschrift mitschriften vorlesung seminar ubung".split(" "));
  const ROMAN = new Set(["i", "ii", "iii", "iv", "v"]);
  const pad = n => String(n).padStart(2, "0");
  const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const pd = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addD = (s, n) => { const x = pd(s); x.setDate(x.getDate() + n); return iso(x); };
  const daysBetween = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
  const toMin = t => { const [h, m] = String(t || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
  const fromMin = m => pad(Math.floor(m / 60) % 24) + ":" + pad(m % 60);
  const DS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  const dayLabel = s => { const t = today(); const d = pd(s); const base = DS[d.getDay()] + ", " + pad(d.getDate()) + "." + pad(d.getMonth() + 1) + "."; return s === t ? "Heute · " + base : s === addD(t, 1) ? "Morgen · " + base : base; };

  /* ---------- Wörter vergleichen ---------- */
  const stem = w => w.length > 7 ? w.slice(0, 7) : w;
  function words(s, min = 4) {
    const out = [];
    fold(String(s || "")).split(/[^a-z0-9]+/).forEach(w => {
      if (ROMAN.has(w)) return;
      if (w.length >= min && !STOP.has(w) && !/^\d+$/.test(w)) out.push(stem(w));
    });
    return out;
  }
  // Titelwörter: ganze Wörter, Beugungsendungen werden toleriert (Netzwerke ≈ Netzwerk, aber nicht Netzwerksicherheit)
  const TSTOP = new Set("der die das und von mit fur zum zur den dem des ein eine im in".split(" "));
  const twords = s => fold(String(s || "").replace(/\(.*?\)/g, " ")).split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !TSTOP.has(w) && !ROMAN.has(w) && !/^\d+$/.test(w));
  const wsame = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && Math.abs(a.length - b.length) <= 2 && (a.startsWith(b) || b.startsWith(a)));
  const romanOf = s => { const m = fold(String(s || "")).match(/(?:^|[^a-z])(i{1,3}|iv|v)(?![a-z])\s*$/) || fold(String(s || "")).match(/\s(i{1,3}|iv|v)(?![a-z])/); return m ? m[1] : ""; };
  CUR.forEach(m => {
    m.kw = twords(m.title);
    m.tms.forEach(t => {
      t.kw = twords(t.title); t.rom = romanOf(t.title.replace(/\(.*?\)/g, "")); t.full = t.title; t.title = t.title.replace(/\s*\(.*\)\s*$/, "");
      t.topics = t.inhalte.map((txt, i) => ({ i, txt, kw: [...new Set(words(txt, 5))].slice(0, 8) })).filter(x => x.kw.length);
    });
    m.all = new Set([...m.kw, ...words(m.title, 5), ...m.tms.flatMap(t => [...words(t.title, 5), ...t.topics.flatMap(x => x.kw)]), ...(m.inhalte || []).flatMap(x => words(x, 5))]);
  });

  // Text (Stundenplan-Eintrag, Fach, Ordnername …) → { mod, tm } oder null
  function matchTitle(text) {
    const s = String(text || "").trim();
    if (!s) return null;
    const al = set && set.alias && set.alias[s];
    if (al) { const tm = TMS.get(al); if (tm) return { mod: tm.mod, tm }; const m = MODS.get(+al); if (m) return { mod: m, tm: null }; }
    const num = s.match(/(?:^|[^\d.,])(\d{1,2})\.(\d)(?![\d.])/);
    if (num) { const tm = TMS.get(num[1] + "." + num[2]); if (tm) return { mod: tm.mod, tm }; }
    const modNr = s.match(/\bModul\s*(\d{1,2})\b/i);
    if (modNr && MODS.get(+modNr[1])) return { mod: MODS.get(+modNr[1]), tm: null };
    const w = twords(s), rom = romanOf(s);
    if (!w.length) return null;
    let best = null, bs = 0;
    // Anteil der Titelwörter, die im Text vorkommen, abzüglich überzähliger Wörter im Text
    const score = (kw, extra) => { if (!kw.length) return 0; const h = kw.filter(k => w.some(x => wsame(x, k))).length; if (!h) return 0; return h / kw.length - Math.max(0, w.length - h) * .08 + extra; };
    CUR.forEach(m => {
      if (!m.tms.length) { const sc = score(m.kw, 0); if (sc > bs) { bs = sc; best = { mod: m, tm: null }; } return; }
      m.tms.forEach(t => {
        if (rom && t.rom && rom !== t.rom) return;
        const sc = score(t.kw, rom && t.rom === rom ? .05 : t.rom && !rom ? -.15 : 0);
        if (sc > bs) { bs = sc; best = { mod: m, tm: t }; }
      });
      const sm = score(m.kw, -.1);
      if (sm > bs) { bs = sm; best = { mod: m, tm: null }; }
    });
    if (bs < .6) return null;
    // Nur Modulname ohne Teil-Nummer (z. B. „Mathematik“) → Modul, Teilmodul folgt aus der Reihenfolge
    if (best.tm && best.tm.rom && !rom && best.mod.tms.filter(t => t.rom).length > 1) return { mod: best.mod, tm: null };
    return best;
  }

  /* ---------- Einstellungen ---------- */
  let set = null;
  const blank = () => ({ app: "mitschriften-catchup", version: 1, sem: "auto", start: "", focus: "", wk: ["16:00", "20:00"], we: ["10:00", "16:00"], budWk: 120, budWe: 150, done: {}, alias: {},
    block: 45, short: 10, long: 25, every: 3, sessions: [] });
  async function load() {
    if (set) return set;
    let d = null;
    for (const f of [FILE, OLDFILE]) { try { d = JSON.parse(await readText(f)); break; } catch (e) {} }
    set = Object.assign(blank(), d || {});
    return set;
  }
  let saveT;
  function save() { clearTimeout(saveT); saveT = setTimeout(async () => { try { await writeFile(FILE, JSON.stringify(set)); } catch (e) { toast("Catch-up konnte nicht gespeichert werden: " + e.message); } }, 200); }

  /* ---------- Bestand zusammentragen ---------- */
  function allNotes() {
    const out = [];
    (function walk(n) { if (!n) return; n.files.forEach(f => { if (f.note && f.meta) out.push(f); }); n.dirs.forEach(walk); })(tree);
    return out;
  }
  function semFromStart() {
    if (!set.start) return 0;
    const [y, m] = set.start.split("-").map(Number), t = pd(today());
    const months = (t.getFullYear() - y) * 12 + (t.getMonth() + 1 - m);
    return months < 0 ? 1 : Math.min(6, Math.floor(months / 6) + 1);
  }
  function analyse() {
    const kal = Kalender._data() || { lessons: [], events: [], slots: [] };
    const t = today(), nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const slotEnd = n => (kal.slots[n - 1] || { e: fromMin(7 * 60 + n * 105) }).e;
    const slotStart = n => (kal.slots[n - 1] || { s: fromMin(7 * 60 + (n - 1) * 105) }).s;
    // Stundenplan → Teilmodule
    const unmatched = new Map();
    const lessons = kal.lessons.slice().sort((a, b) => a.date.localeCompare(b.date) || a.slotFrom - b.slotFrom).map(l => {
      const m = matchTitle(l.title);
      if (!m) unmatched.set(l.title, (unmatched.get(l.title) || 0) + 1);
      return { l, mod: m && m.mod, tm: m && m.tm, lvs: Math.max(1, (l.slotTo - l.slotFrom + 1)) * 2,
               past: l.date < t || (l.date === t && toMin(slotEnd(l.slotTo)) <= nowMin), start: slotStart(l.slotFrom), end: slotEnd(l.slotTo) };
    }).filter(x => x.l.title);
    // Modul ohne Teilmodul: der Reihe nach auf die Teilmodule verteilen
    const fill = new Map();
    lessons.forEach(x => {
      if (!x.mod || x.tm || !x.mod.tms.length) return;
      const used = fill.get(x.mod.nr) || {};
      x.tm = x.mod.tms.find(tm => (used[tm.nr] || 0) < tm.hours) || x.mod.tms[x.mod.tms.length - 1];
      used[x.tm.nr] = (used[x.tm.nr] || 0) + x.lvs; fill.set(x.mod.nr, used);
    });
    // Mitschriften → Module
    const ns = allNotes().map(f => {
      let m = matchTitle(f.meta.fach) || matchTitle(f.meta.titel);
      for (let i = f.path.length - 2; !m && i >= 0; i--) if (pkey(f.path.slice(0, i + 1)) !== pkey(DIR)) m = matchTitle(f.path[i]);
      const st = new Set(words([f.meta.titel, f.meta.fach, f.text].join(" "), 5));
      if (!m) {
        const sc = CUR.map(mod => { let h = 0; mod.all.forEach(k => { if (st.has(k)) h++; }); return [h, mod]; }).sort((a, b) => b[0] - a[0]);
        if (sc[0][0] >= 6 && sc[0][0] >= sc[1][0] * 1.5) m = { mod: sc[0][1], tm: null, guess: true };
      }
      if (!m && f.meta.fach) unmatched.set(f.meta.fach, (unmatched.get(f.meta.fach) || 0) + 1);
      return { f, mod: m && m.mod, tm: m && m.tm, st, datum: f.meta.datum };
    });
    // Semester
    const recent = lessons.filter(x => x.mod && Math.abs(daysBetween(t, x.l.date)) <= 70);
    let autoSem = 0;
    if (recent.length) { const c = {}; recent.forEach(x => c[x.mod.sem] = (c[x.mod.sem] || 0) + 1); autoSem = +Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; }
    if (!autoSem) autoSem = semFromStart() || 1;
    const sem = set.sem === "auto" ? autoSem : +set.sem;
    const theory = sem === 3 ? 2 : sem === 5 ? 4 : sem;
    let mods = CUR.filter(m => m.sem === theory && m.tms.length + (m.inhalte || []).length > 0);
    if (theory === 6 && FOCUS[set.focus]) mods = mods.filter(m => m.nr < 24 || FOCUS[set.focus].includes(m.nr));
    lessons.forEach(x => { if (x.mod && !mods.includes(x.mod) && Math.abs(daysBetween(t, x.l.date)) <= 70) mods.push(x.mod); });
    mods.sort((a, b) => a.nr - b.nr);
    // Stand je Teilmodul
    const stat = new Map();
    mods.forEach(m => {
      const own = ns.filter(n => n.mod === m);
      const corpus = new Set(); own.forEach(n => n.st.forEach(k => corpus.add(k)));
      const tms = (m.tms.length ? m.tms : [{ nr: String(m.nr), title: m.title, hours: m.hours, mod: m, topics: (m.inhalte || []).map((txt, i) => ({ i, txt, kw: [...new Set(words(txt, 5))].slice(0, 8) })).filter(x => x.kw.length) }]);
      tms.forEach(tm => {
        const ls = lessons.filter(x => x.tm === tm || (!m.tms.length && x.mod === m));
        const held = ls.filter(x => x.past).reduce((a, x) => a + x.lvs, 0), planned = ls.reduce((a, x) => a + x.lvs, 0);
        const ratio = tm.hours ? Math.min(1, held / tm.hours) : 0;
        const topics = tm.topics.map(tp => {
          const hits = tp.kw.filter(k => corpus.has(k)).length;
          return Object.assign({}, tp, { covered: hits >= Math.max(1, Math.ceil(tp.kw.length * .5)) });
        });
        const expected = held ? Math.max(1, Math.ceil(topics.length * ratio)) : 0;
        stat.set(tm.nr, { tm, mod: m, held, planned, ratio, topics, expected, notes: own.filter(n => !n.tm || n.tm === tm).length });
      });
    });
    return { kal, lessons, ns, sem, autoSem, theory, mods, stat, unmatched };
  }

  /* ---------- Aufgaben ---------- */
  function tasks(A) {
    const t = today(), out = [];
    const exams = [];
    A.kal.events.forEach(ev => {
      if (!/klausur|prüfung|pruefung|leistungsnachweis|test\b|exam/i.test(ev.title + " " + (ev.fach || ""))) return;
      Kalender.occurrences(ev, t, addD(t, 42)).forEach(date => {
        const m = matchTitle(ev.fach) || matchTitle(ev.title.replace(/klausur|prüfung|test|exam/ig, ""));
        exams.push({ ev, date, mod: m && m.mod, tm: m && m.tm });
      });
    });
    // 1. Mitschriften zu vergangenen Stunden nachholen
    A.lessons.filter(x => x.past && x.mod && daysBetween(x.l.date, t) <= 42).forEach(x => {
      const has = A.ns.some(n => Math.abs(daysBetween(n.datum || "1970-01-01", x.l.date)) <= 1 && n.mod === x.mod);
      if (has) return;
      const age = daysBetween(x.l.date, t);
      out.push({ id: "note:" + x.l.id, kind: "note", icon: "✍", dur: 45, prio: 220 - age * 2, title: "Mitschrift nachholen: " + (x.tm ? x.tm.title : x.l.title),
                 sub: "Stunde vom " + deDate(x.l.date) + (x.l.teacher ? " · " + x.l.teacher : "") + (x.tm ? " · " + x.tm.nr : ""), mod: x.mod, tm: x.tm, lesson: x });
    });
    // 2. Hausaufgaben
    A.kal.events.filter(ev => ev.kind === "ha").forEach(ev => Kalender.occurrences(ev, t, addD(t, 14)).forEach(date => {
      if (ev.done && ev.done[date]) return;
      const m = matchTitle(ev.fach);
      out.push({ id: "ha:" + ev.id + ":" + date, kind: "ha", icon: "📝", dur: 45, prio: 260 - daysBetween(t, date) * 6, due: date, title: "Hausaufgabe: " + ev.title,
                 sub: "fällig " + deDate(date) + (ev.fach ? " · " + ev.fach : ""), mod: m && m.mod, tm: m && m.tm });
    }));
    // 3. Prüfungen vorbereiten
    exams.forEach(x => {
      const d = daysBetween(t, x.date);
      const sts = [...A.stat.values()].filter(s => x.mod ? s.mod === x.mod && (!x.tm || s.tm === x.tm) : false);
      sts.forEach(s => s.topics.forEach(tp => {
        if (tp.covered && !tp.weak) return;
        out.push({ id: "pr:" + x.ev.id + ":" + x.date + ":" + s.tm.nr + ":" + tp.i, kind: "exam", icon: "🎓", dur: 30, prio: 210 - d * 4, due: x.date,
                   title: "Für „" + x.ev.title + "“: " + short(tp.txt), sub: s.tm.nr + " " + s.tm.title + " · Prüfung " + deDate(x.date), mod: s.mod, tm: s.tm, topic: tp });
      }));
      if (d >= 1) out.push({ id: "pr:" + x.ev.id + ":" + x.date + ":rep", kind: "exam", icon: "🎓", dur: 60, prio: 290 - d * 3, due: x.date, notBefore: addD(x.date, -3),
                             title: "Gesamtwiederholung: " + x.ev.title, sub: (x.mod ? x.mod.nr + " " + x.mod.title + " · " : "") + "Prüfung " + deDate(x.date), mod: x.mod, tm: x.tm });
    });
    // 4. Themen, die laut Stundenzahl schon dran waren, aber in keiner Mitschrift vorkommen
    A.stat.forEach(s => s.topics.slice(0, s.expected).forEach(tp => {
      if (tp.covered) return;
      const exam = exams.find(x => x.mod === s.mod);
      if (exam) return;   // schon unter Prüfungen
      out.push({ id: "tp:" + s.tm.nr + ":" + tp.i, kind: "topic", icon: "📖", dur: 30, prio: 120 + Math.round(s.ratio * 40) - tp.i, title: "Nacharbeiten: " + short(tp.txt),
                 sub: s.tm.nr + " " + s.tm.title + " · laut Curriculum schon dran", mod: s.mod, tm: s.tm, topic: tp });
    }));
    // 5. Vorhandene Lern-Apps: fällige, geplante und solche zu Prüfungsmodulen
    apps.forEach(a => {
      const p = a.path || [];
      let m = matchTitle(a.fach) || matchTitle(a.titel);
      for (let i = p.length - 2; !m && i >= 0; i--) m = matchTitle(p[i]);
      const mod = m && m.mod, tm = m && m.tm;
      const name = a.titel || noteName(baseOf(p)), T = APP_TYPES[a.typ] || APP_TYPES.cards;
      const sub = T.name + (mod ? " · " + (tm ? tm.nr + " " + tm.title : mod.nr + " " + mod.title) : a.fach ? " · " + a.fach : "");
      const exam = mod && exams.find(x => x.mod === mod);
      const next = a.schedule && a.schedule.every !== "none" && a.schedule.next;
      if (Learn.isDue(a)) out.push({ id: "app:" + a.id + ":" + (next || t), kind: "app", icon: "🎯", dur: 15, prio: exam ? 240 : 200, title: "Lern-App üben: " + name, sub: sub + " · fällig", mod, tm, app: a });
      else if (next && next <= addD(t, 13)) out.push({ id: "app:" + a.id + ":" + next, kind: "app", icon: "🎯", dur: 15, prio: 170, notBefore: next, due: addD(next, 3), title: "Lern-App üben: " + name, sub: sub + " · geplant " + deDate(next), mod, tm, app: a });
      if (exam && daysBetween(t, exam.date) >= 1) out.push({ id: "appx:" + a.id + ":" + exam.date, kind: "app", icon: "🎯", dur: 15, prio: 235 - daysBetween(t, exam.date) * 2, notBefore: addD(exam.date, -4), due: exam.date,
        title: "Vor „" + exam.ev.title + "“ üben: " + name, sub: sub, mod, tm, app: a });
    });
    // 6. Nächste Stunden vorbereiten
    A.lessons.filter(x => !x.past && x.tm && daysBetween(t, x.l.date) <= 7).forEach(x => {
      const s = A.stat.get(x.tm.nr);
      const next = s && s.topics.find((tp, i) => i >= s.expected && !tp.covered);
      out.push({ id: "vb:" + x.l.id, kind: "prep", icon: "🔜", dur: 20, prio: 90 - daysBetween(t, x.l.date) * 6, due: x.l.date, dueTime: x.start,
                 title: "Vorbereiten: " + x.tm.title + (next ? " – " + short(next.txt) : ""), sub: "Stunde am " + deDate(x.l.date) + " " + x.start + (x.l.room ? " · " + x.l.room : ""), mod: x.mod, tm: x.tm, topic: next, lesson: x });
    });
    return { list: out.sort((a, b) => b.prio - a.prio), exams };
  }
  const short = s => { s = String(s).replace(/\s+/g, " ").trim(); return s.length > 90 ? s.slice(0, 88).replace(/\s\S*$/, "") + " …" : s; };

  /* ---------- in freie Zeiten verteilen, mit Lernblöcken und Pausen ---------- */
  function learnedOn(date) {
    let m = (set.sessions || []).filter(s => s.date === date).reduce((a, s) => a + (s.learn || 0), 0);
    if (date === today() && Timer.state()) m += Math.round(Timer.learnedMs() / 60000);
    return m;
  }
  function plan(A, list) {
    const t = today(), now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
    const block = Math.max(15, +set.block || 45), shortP = Math.max(0, +set.short || 0), longP = Math.max(0, +set.long || 0), every = Math.max(1, +set.every || 3);
    const days = [];
    for (let i = 0; i < 14; i++) {
      const date = addD(t, i), we = [0, 6].includes(pd(date).getDay());
      const [a, b] = (we ? set.we : set.wk).map(toMin);
      let free = [[i === 0 ? Math.max(a, Math.ceil((nowMin + 10) / 15) * 15) : a, b]];
      const busy = [];
      A.lessons.forEach(x => { if (x.l.date === date) busy.push([toMin(x.start) - 15, toMin(x.end) + 15]); });
      A.kal.events.forEach(ev => { if (ev.allDay || ev.kind === "ha") return; Kalender.occurrences(ev, date, date).forEach(() => busy.push([toMin(ev.start) - 15, toMin(ev.end || fromMin(toMin(ev.start) + 60)) + 15])); });
      busy.forEach(([s, e]) => { free = free.flatMap(([x, y]) => e <= x || s >= y ? [[x, y]] : [[x, s], [e, y]].filter(([p, q]) => q - p >= 15)); });
      const budget = (we ? +set.budWe : +set.budWk) - (i === 0 ? learnedOn(t) : 0);
      days.push({ date, free: free.filter(([x, y]) => y - x >= 15).map(([x, y]) => ({ x, y, run: 0 })), left: Math.max(0, budget), items: [], blocks: 0 });
    }
    const later = [];
    list.forEach(task => {
      if (set.done[task.id]) return;
      let placed = false;
      for (const d of days) {
        if (task.due && (d.date > task.due || (d.date === task.due && !task.dueTime))) break;
        if (task.notBefore && d.date < task.notBefore) continue;
        if (d.left < Math.min(task.dur, 15)) continue;
        const dur = Math.min(task.dur, d.left, block);
        const lim = task.due === d.date && task.dueTime ? toMin(task.dueTime) - 15 : 1e9;
        for (const f of d.free) {
          // Nach einem vollen Lernblock kommt eine Pause, nach jedem n-ten Block eine lange
          const needPause = f.run > 0 && f.run + dur > block;
          const p = needPause ? ((d.blocks + 1) % every === 0 ? longP : shortP) : 0;
          if (Math.min(f.y, lim) - (f.x + p) < dur) continue;
          if (needPause) { d.blocks++; if (p) d.items.push({ pause: true, at: f.x, to: f.x + p, long: p === longP && p !== shortP }); f.x += p; f.run = 0; }
          d.items.push(Object.assign({ at: f.x, to: f.x + dur }, task));
          f.x += dur; f.run += dur; d.left -= dur; placed = true; break;
        }
        if (placed) break;
      }
      if (!placed) later.push(task);
    });
    days.forEach(d => { d.items.sort((a, b) => a.at - b.at); d.free = d.free.filter(f => f.y - f.x >= 15); });
    return { days, later };
  }

  /* ---------- Lern-Timer: läuft im Hintergrund weiter, auch wenn das Fenster zu ist ---------- */
  const TIPS = ["Steh kurz auf und streck dich.", "Trink ein Glas Wasser.", "Schau 20 Sekunden aus dem Fenster in die Ferne (20-20-20-Regel).", "Lüfte kurz den Raum.",
    "Geh ein paar Schritte, am besten ohne Handy.", "Atme ein paar Mal tief durch.", "Lockere Schultern und Nacken.", "Iss etwas Kleines, z. B. Obst oder Nüsse."];
  const Timer = (() => {
    let st = null, iv = null, lastNotice = "";
    const key = () => "mitschriften-catchup-session-" + Drive.kind + "-" + Drive.name;
    const persist = () => { if (st) lsSet(key(), JSON.stringify(st)); else lsSet(key(), ""); };
    function restore() {
      st = null;
      try { st = JSON.parse(lsGet(key()) || "null"); } catch (e) {}
      // War das Programm länger zu, wird die Session an der letzten Stelle angehalten statt weiterzuzählen
      if (st && !st.hold && Date.now() - (st.seen || 0) > 10 * 60000) { st.hold = st.seen || Date.now(); persist(); }
      if (st) startTicking(); else draw();
    }
    const lenOf = ph => (ph === "learn" ? st.cfg.block : ph === "long" ? st.cfg.long : st.cfg.short) * 60000;
    function start(cfg, taskId) {
      st = { start: Date.now(), date: today(), phase: "learn", phaseStart: Date.now(), blocks: 0, learned: 0, paused: 0, hold: null, cfg, taskId: taskId || "", done: [], seen: Date.now() };
      persist(); startTicking();
      try { if (window.Notification && Notification.permission === "default") Notification.requestPermission(); } catch (e) {}
    }
    function startTicking() { clearInterval(iv); iv = setInterval(tick, 1000); tick(); }
    function learnedMs() { if (!st) return 0; const now = st.hold || Date.now(); return st.learned + (st.phase === "learn" ? Math.max(0, now - st.phaseStart) : 0); }
    function pausedMs() { if (!st) return 0; const now = st.hold || Date.now(); return st.paused + (st.phase !== "learn" ? Math.max(0, now - st.phaseStart) : 0); }
    function tick() {
      if (!st) return;
      const now = Date.now();
      if (!st.hold) {
        let changed = false;
        for (let k = 0; k < 50 && now - st.phaseStart >= lenOf(st.phase); k++) {
          const len = lenOf(st.phase);
          if (st.phase === "learn") {
            st.learned += len; st.blocks++;
            if (st.cfg.total && st.learned >= st.cfg.total * 60000) { st.phaseStart += len; persist(); notify("Geschafft! " + Math.round(st.learned / 60000) + " Minuten gelernt. Die Session ist beendet."); stop(); return; }
            st.phase = st.blocks % st.cfg.every === 0 && st.cfg.long ? "long" : st.cfg.short ? "short" : "learn";
          } else { st.paused += len; st.phase = "learn"; }
          st.phaseStart += len; changed = true;
        }
        if (changed) {
          persist();
          if (st.phase === "learn") notify("Pause vorbei – weiter geht’s mit dem nächsten Lernblock (" + st.cfg.block + " Min.).");
          else notify((st.phase === "long" ? "Lange Pause, " + st.cfg.long : "Kurze Pause, " + st.cfg.short) + " Minuten. " + TIPS[st.blocks % TIPS.length]);
        }
      }
      if (now - (st.seen || 0) > 5000) { st.seen = now; persist(); }
      draw();
    }
    function hold() { if (!st || st.hold) return; st.hold = Date.now(); persist(); draw(); }
    function resume() { if (!st || !st.hold) return; const d = Date.now() - st.hold; st.phaseStart += d; st.paused += d; st.hold = null; st.seen = Date.now(); persist(); tick(); }
    function skip() {
      if (!st) return;
      if (st.hold) resume();
      const now = Date.now(), el = now - st.phaseStart;
      if (st.phase === "learn") { st.learned += el; st.blocks++; st.phase = st.blocks % st.cfg.every === 0 && st.cfg.long ? "long" : st.cfg.short ? "short" : "learn"; }
      else { st.paused += el; st.phase = "learn"; }
      st.phaseStart = now; persist(); tick();
    }
    function stop() {
      if (!st) return;
      if (st.hold) resume();
      const learn = Math.round(learnedMs() / 60000), pause = Math.round(pausedMs() / 60000);
      const rec = { date: st.date, start: new Date(st.start).toTimeString().slice(0, 5), end: new Date().toTimeString().slice(0, 5), learn, pause, blocks: st.blocks, tasks: st.done.length };
      st = null; clearInterval(iv); persist();
      if (learn > 0 || pause > 0) { (set.sessions = set.sessions || []).push(rec); set.sessions = set.sessions.slice(-500); save(); }
      draw(); refreshView();
      return rec;
    }
    function notify(text) {
      if (text === lastNotice) return; lastNotice = text;
      try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 660; g.gain.value = .06; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .25); setTimeout(() => a.close(), 500); } catch (e) {}
      try { if (window.Notification && Notification.permission === "granted" && document.hidden) new Notification("Catch-up", { body: text }); } catch (e) {}
      const w = document.getElementById("cuTimer");
      if (w) { const n = w.querySelector(".cut-msg"); n.textContent = text; n.hidden = false; clearTimeout(n._t); n._t = setTimeout(() => n.hidden = true, 15000); }
    }
    const mmss = ms => { ms = Math.max(0, ms); const s = Math.round(ms / 1000); return pad(Math.floor(s / 60)) + ":" + pad(s % 60); };
    function draw() {
      const w = document.getElementById("cuTimer");
      if (!w) return;
      w.hidden = !st || document.body.dataset.mode === "welcome";
      document.querySelectorAll("[data-cu-live]").forEach(x => x.hidden = !st);
      document.querySelectorAll("[data-cu-idle]").forEach(x => x.hidden = !!st);
      if (!st) { if (/^(📚|☕|⏸) \d/.test(document.title)) document.title = "Mitschriften"; return; }
      const now = st.hold || Date.now(), left = lenOf(st.phase) - (now - st.phaseStart);
      const ph = st.hold ? "⏸ Angehalten" : st.phase === "learn" ? "📚 Lernen" : st.phase === "long" ? "🌿 Lange Pause" : "☕ Pause";
      const txt = mmss(left);
      w.dataset.phase = st.hold ? "hold" : st.phase;
      w.querySelector(".cut-ph").textContent = ph;
      w.querySelector(".cut-clock").textContent = txt;
      w.querySelector(".cut-hold").textContent = st.hold ? "▶" : "⏸";
      w.querySelector(".cut-hold").title = st.hold ? "Weiter" : "Anhalten";
      document.querySelectorAll("[data-cu-clock]").forEach(x => x.textContent = txt);
      document.querySelectorAll("[data-cu-phase]").forEach(x => x.textContent = ph);
      document.querySelectorAll("[data-cu-sum]").forEach(x => x.textContent = Math.floor(learnedMs() / 60000) + " Min. gelernt · " + Math.floor(pausedMs() / 60000) + " Min. Pause · Block " + (st.blocks + (st.phase === "learn" ? 1 : 0)));
      document.querySelectorAll("[data-cu-hold]").forEach(x => x.textContent = st.hold ? "▶ Weiter" : "⏸ Anhalten");
      document.title = (st.phase === "learn" && !st.hold ? "📚 " : "☕ ") + txt + " · Mitschriften";
      if (st.hold || st.phase !== "learn") document.title = (st.hold ? "⏸ " : "☕ ") + txt + " · Mitschriften";
    }
    function setTask(id) { if (st) { st.taskId = id; persist(); } }
    function taskDone(id) { if (st && !st.done.includes(id)) { st.done.push(id); persist(); } }
    return { restore, start, hold, resume, skip, stop, state: () => st, learnedMs, pausedMs, setTask, taskDone, draw, _tick: tick };
  })();

  /* ---------- Aktionen ---------- */
  function folderFor(A, mod) {
    const c = new Map();
    A.ns.filter(n => mod && n.mod === mod).forEach(n => { const k = pkey(parentOf(n.f.path)); c.set(k, [(c.get(k) || [0])[0] + 1, parentOf(n.f.path)]); });
    const best = [...c.values()].sort((a, b) => b[0] - a[0])[0];
    if (best) return best[1];
    if (mod) { const hit = (function find(n) { if (!n) return null; for (const d of n.dirs) { const m = matchTitle(d.name); if (m && m.mod === mod) return d.path; const r = find(d); if (r) return r; } return null; })(tree); if (hit) return hit; }
    return [];
  }
  async function createNote(A, task) {
    await flushSave();
    const dir = folderFor(A, task.mod);
    const fachs = A.ns.filter(n => n.mod === task.mod && n.f.meta.fach).map(n => n.f.meta.fach);
    const fach = fachs.sort((a, b) => fachs.filter(x => x === b).length - fachs.filter(x => x === a).length)[0] || (task.mod ? task.mod.title : "");
    const titel = task.topic ? short(task.topic.txt).replace(/ …$/, "") : task.tm ? task.tm.title : task.lesson ? task.lesson.l.title : "Catch-up";
    const n = newNote(fach);
    n.titel = titel;
    if (task.lesson) n.datum = task.lesson.l.date;
    if (task.topic) n.blocks = [{ type: "text", html: "<b>Curriculum " + esc(task.tm ? task.tm.nr : "") + ":</b> " + esc(task.topic.txt) }, { type: "text", html: "" }];
    const name = await uniqueName(dir, cleanName(titel) + EXT);
    await writeFile([...dir, name], JSON.stringify({ app: "mitschriften", version: 2, ...n }));
    await scan();
    await openPath([...dir, name]);
  }
  function bestNote(A, task) {
    const cand = A.ns.filter(n => task.mod && n.mod === task.mod && (!task.tm || !n.tm || n.tm === task.tm));
    if (!cand.length) return null;
    if (!task.topic) return cand.sort((a, b) => (b.datum || "").localeCompare(a.datum || ""))[0];
    return cand.map(n => [task.topic.kw.filter(k => n.st.has(k)).length, n]).sort((a, b) => b[0] - a[0] || (b[1].datum || "").localeCompare(a[1].datum || ""))[0][1];
  }

  /* ---------- Fenster ---------- */
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const btnEl = (txt, tip, fn, cls) => { const k = el("button", cls || "", txt); if (tip) k.title = tip; k.onclick = e => { e.stopPropagation(); fn(e); }; return k; };
  const lab = (txt, ...c) => { const l = el("label"); l.append(txt, ...c); return l; };
  const minTxt = m => m >= 60 ? Math.floor(m / 60) + " Std. " + (m % 60 ? m % 60 + " Min." : "") : m + " Min.";
  let openMods = new Set(), lastA = null, lastT = null;
  const box = () => document.getElementById("cuView");
  function refreshView() { if (document.body.dataset.mode === "cu") mount(); }

  async function doTask(A, x) {
    if (x.app) return Learn.play(x.app.path, () => { scan().then(refreshView); });
    const hit = bestNote(A, x);
    if (x.kind === "note" || !hit) return createNote(A, x);
    return openPath(hit.f.path);
  }
  function markDone(id, on) {
    if (on) { set.done[id] = today(); Timer.taskDone(id); } else delete set.done[id];
    save();
  }

  async function mount() {
    const root = box();
    if (!root) return;
    await load();
    try { await Kalender.load(); } catch (e) {}
    const scroller = root.parentElement, sc = scroller ? scroller.scrollTop : 0;
    root.innerHTML = "";
    const A = analyse(), T = tasks(A), P = plan(A, T.list);
    lastA = A; lastT = T;
    const t = today();
    const openTasks = T.list.filter(x => !set.done[x.id]);
    const todays = (P.days[0] ? P.days[0].items.filter(x => !x.pause) : []);
    const nextTask = () => { const s = Timer.state(); const cur = s && openTasks.find(x => x.id === s.taskId); return cur || todays.find(x => !set.done[x.id]) || openTasks[0] || null; };

    // Kopf
    const head = el("div", "cu-head");
    head.append(el("h2", "", "🧭 Catch-up"));
    const sum = el("div", "cu-sum");
    const lc = A.lessons.length, lm = A.lessons.filter(x => x.tm || x.mod).length, nm = A.ns.filter(n => n.mod).length;
    sum.innerHTML = "<b>" + A.sem + ". Semester</b>" + (A.theory !== A.sem ? " (Praxis – Rückstände aus dem " + A.theory + ". Semester)" : "") +
      " · Stundenplan: " + lm + " von " + lc + " Stunden zugeordnet · " + nm + " von " + A.ns.length + " Mitschriften zugeordnet · " + apps.length + " Lern-Apps · <b>" + openTasks.length + "</b> offene Aufgaben" +
      (T.exams.length ? " · Prüfungen: " + T.exams.map(x => esc(x.ev.title) + " am " + deDate(x.date)).join(", ") : "");
    head.append(sum);
    root.appendChild(head);
    if (!lc) root.appendChild(el("div", "cu-hint", "Im Kalender ist noch kein Stundenplan. Importiere ihn dort (📅 → Stundenplan-PDF), dann plant Catch-up um deine Stunden herum und erkennt, was nachzuholen ist."));

    // Session
    const ses = el("div", "cu-session");
    const idle = el("div", "cu-idle"); idle.dataset.cuIdle = "";
    const live = el("div", "cu-live"); live.dataset.cuLive = "";
    const cfgRow = el("div", "cu-cfg");
    const n = (k, min, max, step, tip) => { const x = el("input"); x.type = "number"; x.min = min; x.max = max; x.step = step; x.value = set[k]; x.title = tip; x.onchange = () => { set[k] = Math.min(max, Math.max(min, +x.value || min)); x.value = set[k]; save(); refreshView(); }; return x; };
    const total = el("select");
    [[0, "offen, bis ich stoppe"], [45, "45 Min."], [90, "1,5 Std."], [120, "2 Std."], [180, "3 Std."]].forEach(([v, l]) => total.append(new Option(l, String(v))));
    total.value = lsGet("mitschriften-catchup-total") || "0";
    total.onchange = () => lsSet("mitschriften-catchup-total", total.value);
    cfgRow.append(lab("Lernblock ", n("block", 15, 90, 5, "So lange lernst du am Stück"), " Min."), lab("kurze Pause ", n("short", 0, 30, 1, "Pause nach jedem Lernblock"), " Min."),
      lab("lange Pause ", n("long", 0, 60, 5, "Längere Pause nach mehreren Blöcken"), " Min. nach je "), lab("", n("every", 1, 8, 1, "Nach so vielen Blöcken kommt die lange Pause"), " Blöcken"), lab("Dauer ", total));
    const nt = nextTask();
    const planned = P.days[0] && P.days[0].items.find(x => !x.pause);
    const inWindow = planned && planned.at <= new Date().getHours() * 60 + new Date().getMinutes() + 30;
    idle.append(el("div", "cu-st", "Catch-up-Session"),
      el("div", "cu-small", nt ? "Als Erstes: " + nt.icon + " " + nt.title : "Keine offene Aufgabe, du kannst trotzdem frei lernen."),
      el("div", "cu-small", planned ? (inWindow ? "Passt zu deinem Plan für heute." : "Geplant ist heute ab " + fromMin(planned.at) + ". Du kannst aber jederzeit schon jetzt starten.") : "Heute ist nichts mehr eingeplant. Eine Session kannst du trotzdem jederzeit starten."),
      cfgRow,
      btnEl("▶ Catch-up starten", "Startet den Lern-Timer mit Lernblöcken und Pausen", () => {
        Timer.start({ block: +set.block, short: +set.short, long: +set.long, every: +set.every, total: +total.value || 0 }, nt ? nt.id : "");
        refreshView();
      }, "primary cu-go"));
    const s = Timer.state();
    const cur = s && (openTasks.find(x => x.id === s.taskId) || nt);
    const clock = el("div", "cu-clock"); clock.dataset.cuClock = "";
    const ph = el("div", "cu-ph"); ph.dataset.cuPhase = "";
    const lsum = el("div", "cu-small"); lsum.dataset.cuSum = "";
    const curBox = el("div", "cu-cur");
    if (cur) {
      curBox.append(el("div", "cu-small", "Aktuelle Aufgabe"), el("div", "cu-tt", cur.icon + " " + cur.title), el("div", "cu-sub", cur.sub || ""));
      const ca = el("div", "cu-acts");
      ca.append(btnEl(cur.app ? "▶ Üben" : cur.kind === "note" ? "＋ Mitschrift" : "Öffnen", "Aufgabe bearbeiten", () => doTask(A, cur)),
        btnEl("✓ Erledigt, nächste", "Aufgabe abhaken und zur nächsten", () => { markDone(cur.id, true); const nx = T.list.find(x => !set.done[x.id] && x.id !== cur.id); Timer.setTask(nx ? nx.id : ""); refreshView(); }),
        btnEl("Überspringen", "Andere Aufgabe nehmen", () => { const i = openTasks.indexOf(cur); const nx = openTasks[(i + 1) % openTasks.length]; Timer.setTask(nx ? nx.id : ""); refreshView(); }));
      curBox.append(ca);
    } else curBox.append(el("div", "cu-small", "Freies Lernen, keine Aufgabe ausgewählt."));
    const lacts = el("div", "cu-acts");
    const hb = btnEl("⏸ Anhalten", "Session anhalten oder fortsetzen", () => { const x = Timer.state(); if (x && x.hold) Timer.resume(); else Timer.hold(); }); hb.dataset.cuHold = "";
    lacts.append(hb, btnEl("⏭ Phase überspringen", "Direkt in die Pause bzw. zurück zum Lernen", () => Timer.skip()),
      btnEl("⏹ Beenden", "Session beenden und Lernzeit speichern", () => { const r = Timer.stop(); if (r) toastCu("Gespeichert: " + r.learn + " Min. gelernt, " + r.pause + " Min. Pause."); }));
    live.append(el("div", "cu-st", "Catch-up läuft"), ph, clock, lsum, lacts, curBox);
    ses.append(idle, live);
    root.appendChild(ses);
    Timer.draw();

    // Lernzeit-Protokoll
    const logBox = el("div", "cu-logbox");
    const week = [];
    for (let i = 6; i >= 0; i--) { const d = addD(t, -i); week.push([d, learnedOn(d)]); }
    const max = Math.max(60, ...week.map(w => w[1]));
    const bars = el("div", "cu-week");
    week.forEach(([d, m]) => {
      const c = el("div", "cu-wd"); c.title = deDate(d) + ": " + m + " Min. gelernt";
      const bar = el("div", "cu-wb"); bar.style.height = Math.round(56 * m / max) + "px";
      c.append(el("span", "cu-wv", m ? String(m) : ""), bar, el("span", "cu-wl", DS[pd(d).getDay()]));
      bars.appendChild(c);
    });
    const weekSum = week.reduce((a, w) => a + w[1], 0);
    logBox.append(el("h3", "", "Lernzeit"), el("div", "cu-small", "Heute " + minTxt(learnedOn(t)) + " · letzte 7 Tage " + minTxt(weekSum) + " · Ziel heute " + ([0, 6].includes(pd(t).getDay()) ? set.budWe : set.budWk) + " Min."), bars);
    const recent = (set.sessions || []).slice(-6).reverse();
    if (recent.length) {
      const ul = el("ul", "cu-sess");
      recent.forEach(r => ul.appendChild(el("li", "", deDate(r.date) + ", " + r.start + "–" + r.end + ": " + r.learn + " Min. gelernt, " + r.pause + " Min. Pause" + (r.tasks ? ", " + r.tasks + " Aufgabe(n) erledigt" : ""))));
      logBox.append(ul);
    }
    root.appendChild(logBox);

    // Plan
    const pl = el("div", "cu-plan");
    pl.appendChild(el("h3", "", "Lernplan der nächsten 14 Tage"));
    const doneToday = T.list.filter(x => set.done[x.id] === t);
    const row = (x, withTime) => {
      if (x.pause) {
        const r = el("div", "cu-task cu-pause");
        r.append(el("span", "cu-time", fromMin(x.at) + "–" + fromMin(x.to)), el("div", "cu-body", (x.long ? "🌿 Lange Pause" : "☕ Pause") + " · " + (x.to - x.at) + " Min."));
        return r;
      }
      const r = el("div", "cu-task k-" + x.kind + (set.done[x.id] ? " done" : ""));
      r.appendChild(el("span", "cu-time", withTime && x.at != null ? fromMin(x.at) + "–" + fromMin(x.to) : x.due ? "bis " + deDate(x.due) : ""));
      const body = el("div", "cu-body");
      body.append(el("div", "cu-tt", x.icon + " " + x.title), el("div", "cu-sub", x.sub || ""));
      r.appendChild(body);
      const acts = el("div", "cu-acts");
      const b = (txt, tip, fn) => acts.appendChild(btnEl(txt, tip, fn));
      if (!set.done[x.id]) {
        if (x.app) b("▶ Üben", "Lern-App jetzt üben", () => doTask(A, x));
        else {
          const hit = bestNote(A, x);
          if (hit && x.kind !== "note") b("Öffnen", "Passende Mitschrift öffnen: " + (hit.f.meta.titel || noteName(hit.f.name)), () => openPath(hit.f.path));
          if (x.kind === "note" || x.kind === "topic" || (x.kind === "exam" && x.topic) || !hit) b("＋ Mitschrift", "Neue Mitschrift im passenden Ordner anlegen", () => createNote(A, x));
        }
        if (x.kind === "ha") b("📅", "Im Kalender zeigen", () => Kalender.open());
        if (!Timer.state()) b("▶", "Catch-up mit dieser Aufgabe starten", () => { Timer.start({ block: +set.block, short: +set.short, long: +set.long, every: +set.every, total: +(lsGet("mitschriften-catchup-total") || 0) }, x.id); refreshView(); });
        else if (Timer.state().taskId !== x.id) b("⇢", "In der laufenden Session als Nächstes bearbeiten", () => { Timer.setTask(x.id); refreshView(); });
      }
      b(set.done[x.id] ? "↶" : "✓", set.done[x.id] ? "Wieder offen" : "Erledigt", () => { markDone(x.id, !set.done[x.id]); refreshView(); });
      r.appendChild(acts);
      return r;
    };
    let any = false;
    P.days.forEach(d => {
      const extra = d.date === t ? doneToday : [];
      if (!d.items.length && !extra.length) return;
      any = true;
      const g = el("div", "cu-day");
      const mins = d.items.filter(x => !x.pause).reduce((a, x) => a + x.to - x.at, 0), pz = d.items.filter(x => x.pause).reduce((a, x) => a + x.to - x.at, 0);
      g.appendChild(el("div", "cu-dh", dayLabel(d.date) + (mins ? " · " + mins + " Min. lernen" : "") + (pz ? " · " + pz + " Min. Pause" : "")));
      d.items.forEach(x => g.appendChild(row(x, true)));
      extra.forEach(x => g.appendChild(row(x, false)));
      pl.appendChild(g);
    });
    if (!any) pl.appendChild(el("div", "cu-hint", T.list.length ? "Alles erledigt – gut gemacht." : "Gerade gibt es nichts nachzuholen."));
    if (P.later.length) {
      const g = el("details", "cu-day cu-later");
      g.appendChild(el("summary", "cu-dh", "Passt nicht mehr in die Lernzeit vor der Frist oder in die nächsten 14 Tage: " + P.later.length));
      P.later.slice(0, 40).forEach(x => g.appendChild(row(x, false)));
      pl.appendChild(g);
    }
    root.appendChild(pl);

    // Einstellungen
    const setBox = el("details", "cu-setbox");
    setBox.appendChild(el("summary", "", "⚙ Einstellungen: Semester, Schwerpunkt, Lernzeiten"));
    if (lsGet("mitschriften-catchup-set-open")) setBox.open = true;
    setBox.ontoggle = () => lsSet("mitschriften-catchup-set-open", setBox.open ? "1" : "");
    const head2 = el("div", "cu-set");
    const semSel = el("select");
    semSel.append(new Option("Automatisch (" + A.autoSem + ". Semester)", "auto"));
    [1, 2, 3, 4, 5, 6].forEach(k => semSel.append(new Option(k + ". Semester" + (k === 3 || k === 5 ? " (Praxis)" : ""), String(k))));
    semSel.value = String(set.sem);
    semSel.onchange = () => { set.sem = semSel.value; save(); refreshView(); };
    const start = el("input"); start.type = "month"; start.value = set.start || ""; start.title = "Studienbeginn (April oder Oktober)";
    start.onchange = () => { set.start = start.value; save(); refreshView(); };
    const foc = el("select");
    [["", "Beide Schwerpunkte"], ["DA", "Digital Administration"], ["CS", "Cyber Security"]].forEach(([v, l]) => foc.append(new Option(l, v)));
    foc.value = set.focus || ""; foc.onchange = () => { set.focus = foc.value; save(); refreshView(); };
    const time = (arr, i) => { const x = el("input"); x.type = "time"; x.value = arr[i]; x.onchange = () => { arr[i] = x.value || arr[i]; save(); refreshView(); }; return x; };
    const num = k => { const x = el("input"); x.type = "number"; x.min = 15; x.max = 600; x.step = 15; x.value = set[k]; x.onchange = () => { set[k] = Math.max(15, +x.value || 60); save(); refreshView(); }; return x; };
    head2.append(lab("Semester ", semSel), lab("Studienbeginn ", start), lab("Schwerpunkt ", foc),
      lab("Lernzeit Mo–Fr ", time(set.wk, 0), "–", time(set.wk, 1), num("budWk"), "Min. pro Tag"),
      lab("Sa/So ", time(set.we, 0), "–", time(set.we, 1), num("budWe"), "Min. pro Tag"),
      el("div", "cu-small", "Lernblöcke und Pausen stellst du oben bei der Session ein. Sie gelten auch für den Plan."));
    setBox.appendChild(head2);
    root.appendChild(setBox);

    // Fortschritt je Modul
    const pr = el("div", "cu-mods");
    pr.appendChild(el("h3", "", "Stand im Curriculum"));
    A.mods.forEach(m => {
      const card = el("div", "cu-mod");
      const sts = [...A.stat.values()].filter(st => st.mod === m);
      const tot = sts.reduce((a, st) => a + st.topics.length, 0), cov = sts.reduce((a, st) => a + st.topics.filter(x => x.covered).length, 0);
      const na = apps.filter(a => { const mm = matchTitle(a.fach) || matchTitle(a.titel) || (a.path || []).slice(0, -1).reverse().map(matchTitle).find(Boolean); return mm && mm.mod === m; }).length;
      const h = el("button", "cu-mh");
      h.innerHTML = "<b>" + m.nr + "</b> " + esc(m.title) + "<span class='cu-mx'>" + cov + "/" + tot + " Themen in Mitschriften" + (na ? " · " + na + " Lern-App(s)" : "") + "</span>";
      h.onclick = () => { openMods.has(m.nr) ? openMods.delete(m.nr) : openMods.add(m.nr); card.classList.toggle("open"); };
      card.appendChild(h);
      if (openMods.has(m.nr)) card.classList.add("open");
      sts.forEach(st => {
        const r = el("div", "cu-tm");
        const pct = st.tm.hours ? Math.round(100 * Math.min(1, st.held / st.tm.hours)) : 0, plan = st.tm.hours ? Math.round(100 * Math.min(1, st.planned / st.tm.hours)) : 0;
        r.innerHTML = "<div class='cu-tmh'><span>" + esc(st.tm.nr + " " + st.tm.title) + "</span><span class='cu-mx'>" + st.held + " / " + st.tm.hours + " LVS gehalten · " +
          st.topics.filter(x => x.covered).length + "/" + st.topics.length + " Themen · " + st.notes + " Mitschr.</span></div>" +
          "<div class='cu-bar' title='Gehaltene Stunden (dunkel) und geplante Stunden laut Kalender (hell)'><i class='pl' style='width:" + plan + "%'></i><i style='width:" + pct + "%'></i></div>";
        const ul = el("ul", "cu-topics");
        st.topics.forEach((tp, i) => {
          const li = el("li", tp.covered ? "ok" : i < st.expected ? "due" : "", tp.txt);
          li.title = tp.covered ? "In deinen Mitschriften gefunden" : i < st.expected ? "Laut Stundenzahl schon dran, aber in keiner Mitschrift gefunden" : "Kommt noch";
          ul.appendChild(li);
        });
        r.appendChild(ul);
        card.appendChild(r);
      });
      pr.appendChild(card);
    });
    root.appendChild(pr);

    // nicht erkannte Bezeichnungen zuordnen
    if (A.unmatched.size) {
      const um = el("details", "cu-um");
      um.appendChild(el("summary", "", "Nicht zugeordnet (" + A.unmatched.size + ") – Fach oder Stundenplan-Eintrag einem Modul zuweisen"));
      [...A.unmatched.entries()].sort((a, b) => b[1] - a[1]).slice(0, 60).forEach(([label, k]) => {
        const r = el("div", "cu-umr");
        const sel = el("select");
        sel.append(new Option("– nicht zuordnen –", ""));
        CUR.filter(m => m.tms.length || (m.inhalte || []).length).forEach(m => {
          const og = document.createElement("optgroup"); og.label = m.nr + " " + m.title;
          if (!m.tms.length) og.append(new Option(m.nr + " " + m.title, String(m.nr)));
          m.tms.forEach(tm => og.append(new Option(tm.nr + " " + tm.title, tm.nr)));
          sel.appendChild(og);
        });
        sel.onchange = () => { if (sel.value) set.alias[label] = sel.value; else delete set.alias[label]; save(); refreshView(); };
        r.append(el("span", "", label + " (" + k + "×)"), sel);
        um.appendChild(r);
      });
      root.appendChild(um);
    }
    if (scroller) scroller.scrollTop = sc;
  }
  function toastCu(text) {
    const w = document.getElementById("cuTimer");
    const m = document.createElement("div"); m.className = "cu-toast"; m.textContent = text;
    document.body.appendChild(m); setTimeout(() => m.remove(), 6000);
  }

  async function open() {
    await flushSave();
    setMode("cu");
    renderTree();
    const r = box(); if (r && !r.children.length) r.appendChild(el("div", "cu-hint", "Lernplan wird berechnet …"));
    await mount();
  }
  // Schwebende Timer-Anzeige, sichtbar in allen Ansichten
  function widget() {
    if (document.getElementById("cuTimer")) return;
    const w = el("div", "cu-timer"); w.id = "cuTimer"; w.hidden = true;
    w.innerHTML = "<div class='cut-msg' hidden></div><div class='cut-row'><span class='cut-ph'></span><span class='cut-clock'></span>" +
      "<button class='cut-hold'>⏸</button><button class='cut-skip' title='Phase überspringen'>⏭</button><button class='cut-stop' title='Session beenden und Lernzeit speichern'>⏹</button></div>";
    w.querySelector(".cut-hold").onclick = e => { e.stopPropagation(); const s = Timer.state(); if (s && s.hold) Timer.resume(); else Timer.hold(); };
    w.querySelector(".cut-skip").onclick = e => { e.stopPropagation(); Timer.skip(); };
    w.querySelector(".cut-stop").onclick = e => { e.stopPropagation(); const r = Timer.stop(); if (r) toastCu("Gespeichert: " + r.learn + " Min. gelernt, " + r.pause + " Min. Pause."); };
    w.querySelector(".cut-row").onclick = () => open();
    w.querySelector(".cut-msg").onclick = e => { e.stopPropagation(); e.target.hidden = true; };
    w.title = "Catch-up öffnen";
    document.body.appendChild(w);
  }
  document.getElementById("btnCu").onclick = () => open();

  // Beim Öffnen eines Ordners: alten Catch-up-Ordner aufräumen, Einstellungen übernehmen, Timer fortsetzen
  async function ensure() {
    if (!Drive.kind) return;
    set = null;
    await load();
    widget();
    const d = findDir(DIR);
    if (d) {
      try {
        if (!(await readText(FILE).catch(() => ""))) await writeFile(FILE, JSON.stringify(set));
        if (!d.dirs.length && !d.files.length) {
          await removeEntry(DIR);
          await scan(); renderTree();
          if (document.body.dataset.mode === "folder") { if (!findDir(viewDir)) viewDir = []; renderFolder(); }
        }
      } catch (e) {}
    }
    Timer.restore();
  }
  return { ensure, open, refresh: refreshView, matchTitle, analyse: () => analyse(), tasks: A => tasks(A), plan: (A, l) => plan(A, l), load, Timer, _set: () => set, CUR };
})();
