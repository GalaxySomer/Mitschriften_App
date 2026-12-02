"use strict";

/* ================= Lern-Apps ================= */
const APP_TYPES = {
  cards: { name: "Karteikarten", icon: "🃏", text: "Vorderseite und Rückseite, umdrehen und selbst bewerten" },
  quiz: { name: "Quiz", icon: "❓", text: "Fragen mit mehreren Antworten zum Ankreuzen" },
  match: { name: "Zuordnen", icon: "🔗", text: "Begriffe und Erklärungen richtig verbinden" },
  cloze: { name: "Lückentext", icon: "✏️", text: "Text mit Lücken zum Ausfüllen" }
};
const DAILY_DIR = ["Wiederholungen"];

const Learn = (() => {
  let timer = null, dirtyApp = false, chain = Promise.resolve();
  let lastDueShown = "";

  /* ---------- Hilfen ---------- */
  const pad = n => String(n).padStart(2, "0");
  const isoDate = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  function addDays(iso, n) { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return isoDate(d); }
  function nextDate(every, from) {
    if (every === "month") { const d = new Date(from + "T12:00:00"); d.setMonth(d.getMonth() + 1); return isoDate(d); }
    return { day: addDays(from, 1), "2days": addDays(from, 2), week: addDays(from, 7), "2weeks": addDays(from, 14) }[every] || "";
  }
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const short = (s, n) => s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + " …" : s;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, cls, fn) => { const b = el("button", cls, text); b.onclick = fn; return b; };
  const parseHtml = html => new DOMParser().parseFromString("<div>" + (html || "") + "</div>", "text/html").body.firstChild;
  const plain = html => parseHtml(html).textContent.replace(/\s+/g, " ").trim();
  const typeOf = d => APP_TYPES[d.typ] || APP_TYPES.cards;

  function meta(d, path) {
    return { id: d.id, titel: d.titel || "", fach: d.fach || "", typ: d.typ, schedule: d.schedule || { every: "none" },
             temp: !!d.temp, done: !!d.done, genFor: d.genFor || "", snooze: d.snoozeUntil || 0, path };
  }
  function isDue(m) {
    if (m.snooze && m.snooze > Date.now()) return false;
    if (m.temp) return !m.done;
    return m.schedule.every !== "none" && !!m.schedule.next && m.schedule.next <= today();
  }
  function repeatText(m) {
    if (m.temp) return m.done ? "einmaliger Test, erledigt" : "einmaliger Test";
    const r = REPEAT.find(x => x[0] === m.schedule.every);
    return m.schedule.every === "none" ? "ohne Wiederholung" : r[1] + (m.schedule.next ? ", nächstes Mal " + deDate(m.schedule.next) : "");
  }
  function empty(typ, fach) {
    const d = { app: "mitschriften-lernapp", version: 1, id: uid(), typ, titel: "", fach: fach || "", created: today(),
                schedule: { every: "none", next: "" }, history: [] };
    if (typ === "cards") d.cards = [{ front: "", back: "" }];
    if (typ === "quiz") d.questions = [{ q: "", a: [{ t: "", ok: true }, { t: "", ok: false }, { t: "", ok: false }] }];
    if (typ === "match") d.pairs = [{ l: "", r: "" }, { l: "", r: "" }, { l: "", r: "" }];
    if (typ === "cloze") d.text = "";
    return d;
  }
  // nur ausgefüllte Inhalte zum Üben
  function content(d) {
    if (d.typ === "cards") return (d.cards || []).filter(c => c.front.trim() || c.back.trim());
    if (d.typ === "quiz") return (d.questions || []).filter(q => q.q.trim() && q.a.filter(a => a.t.trim()).length >= 2 && q.a.some(a => a.ok && a.t.trim()));
    if (d.typ === "match") return (d.pairs || []).filter(p => p.l.trim() && p.r.trim());
    if (d.typ === "cloze") return /\[[^\]]+\]/.test(d.text || "") ? [d.text] : [];
    return [];
  }
  function modal(cls) {
    const ov = el("div", "lm-overlay");
    const box = el("div", "lm-box " + (cls || ""));
    ov.appendChild(box);
    document.body.appendChild(ov);
    const close = () => ov.remove();
    return { box, close, ov };
  }

  /* ---------- Neu anlegen ---------- */
  function newIn(dir) {
    const m = modal("lm-types");
    m.box.appendChild(el("h3", null, "Welche Lern-App möchtest du erstellen?"));
    Object.entries(APP_TYPES).forEach(([k, t]) => {
      const b = el("button", "lm-type");
      b.append(el("span", "lm-type-ic", t.icon), el("b", null, t.name), el("span", "small", t.text));
      b.onclick = async () => {
        m.close();
        await flushSave();
        const fach = dir.length ? baseOf(dir) : "";
        const name = await uniqueName(dir, t.name + APP_EXT);
        await writeFile([...dir, name], JSON.stringify(empty(k, fach)));
        expanded.add(pkey(dir));
        await scan();
        await open([...dir, name]);
        document.querySelector("#appView .app-title").focus();
      };
      m.box.appendChild(b);
    });
    m.box.appendChild(btn("Abbrechen", "", m.close));
  }

  /* ---------- Öffnen und Speichern ---------- */
  async function open(path) {
    await flushSave();
    let d;
    try { d = JSON.parse(await readText(path)); } catch (e) { alert("„" + baseOf(path) + "“ ist keine lesbare Lern-App."); return; }
    if (!d.schedule) d.schedule = { every: "none", next: "" };
    if (!Array.isArray(d.history)) d.history = [];
    current = null;
    blocksEl.innerHTML = "";
    currentApp = { data: d, path };
    viewDir = parentOf(path);
    for (let i = 0; i <= viewDir.length; i++) expanded.add(pkey(viewDir.slice(0, i)));
    setMode("app");
    renderEditor();
    renderTree();
    document.getElementById("main").scrollTop = 0;
  }
  function changed() {
    dirtyApp = true;
    clearTimeout(timer);
    timer = setTimeout(save, 500);
  }
  function save() {
    clearTimeout(timer);
    if (currentApp && currentApp.data.typ === "cards") syncSides();
    if (!currentApp || !dirtyApp) return chain;
    dirtyApp = false;
    const path = currentApp.path.slice(), json = JSON.stringify(currentApp.data), m = meta(currentApp.data, path);
    chain = chain.then(() => writeFile(path, json)).then(() => {
      const i = apps.findIndex(a => pkey(a.path) === pkey(path));
      if (i >= 0) apps[i] = m; else apps.push(m);
      const fn = findFileNode(path); if (fn) fn.text = deepText(JSON.parse(json));
      const st = document.getElementById("appSaveState");
      if (st) st.textContent = "Gespeichert";
    }).catch(e => { dirtyApp = true; alert("Speichern fehlgeschlagen: " + e.message); });
    return chain;
  }
  async function renameToTitle() {
    if (!currentApp) return;
    const base = cleanName(currentApp.data.titel) || "Lern-App";
    const cur = baseOf(currentApp.path);
    if (cur.toLowerCase() === (base + APP_EXT).toLowerCase()) return;
    await save();
    const name = await uniqueName(parentOf(currentApp.path), base + APP_EXT, cur);
    if (name === cur) return;
    const from = currentApp.path, to = [...parentOf(from), name];
    try { await moveEntry(from, to); } catch (e) { alert("Umbenennen fehlgeschlagen: " + e.message); return; }
    fixPaths(from, to);
    await refreshAll();
  }

  /* ---------- Editor ---------- */
  function renderEditor() {
    const v = document.getElementById("appView");
    v.innerHTML = "";
    if (!currentApp) return;
    const d = currentApp.data, T = typeOf(d);
    const bar = el("div", "app-bar");
    bar.append(crumbs(parentOf(currentApp.path), true), el("span", "spacer"));
    bar.append(btn("▶ Üben", "primary", () => play(currentApp.path)), btn("Löschen", "danger", () => deleteEntry(currentApp.path, false)));
    v.appendChild(bar);

    const card = el("div", "app-card");
    card.appendChild(el("div", "app-type", T.icon + " " + T.name));
    const title = el("input", "app-title");
    title.placeholder = "Titel der Lern-App";
    title.value = d.titel;
    title.oninput = () => { d.titel = title.value; changed(); };
    title.onchange = renameToTitle;
    card.appendChild(title);

    const row = el("div", "app-row");
    const fach = el("input");
    fach.placeholder = "Fach";
    fach.value = d.fach;
    fach.oninput = () => { d.fach = fach.value; changed(); };
    const rep = el("select");
    REPEAT.forEach(([k, l]) => { const o = el("option", null, l); o.value = k; rep.appendChild(o); });
    rep.value = d.schedule.every || "none";
    const next = el("input");
    next.type = "date";
    next.value = d.schedule.next || "";
    const nextLbl = el("label", "small", "nächstes Mal ");
    nextLbl.appendChild(next);
    const showNext = () => { nextLbl.style.display = rep.value === "none" ? "none" : ""; };
    rep.onchange = () => {
      d.schedule.every = rep.value;
      if (rep.value !== "none" && !d.schedule.next) { d.schedule.next = nextDate(rep.value, today()); next.value = d.schedule.next; }
      if (d.temp && rep.value !== "none") d.temp = false;
      showNext(); changed();
    };
    next.onchange = () => { d.schedule.next = next.value; changed(); };
    showNext();
    const l1 = el("label", "small", "Fach "); l1.appendChild(fach);
    const l2 = el("label", "small", "Wiederholen: "); l2.appendChild(rep);
    row.append(l1, l2, nextLbl, el("span", "small", ""));
    row.lastChild.id = "appSaveState";
    card.appendChild(row);

    if (d.temp) {
      const ban = el("div", "fv-banner");
      ban.append("Automatisch erstellter Test zum einmaligen Wiederholen" + (d.done ? " (erledigt)" : "") + ". ");
      ban.appendChild(btn("Dauerhaft behalten", "primary", () => { d.temp = false; d.done = false; changed(); renderEditor(); }));
      card.appendChild(ban);
    }

    const items = el("div", "app-items");
    card.appendChild(items);
    ({ cards: editCards, quiz: editQuiz, match: editMatch, cloze: editCloze }[d.typ] || editCards)(d, items);

    if (d.history.length) {
      const h = el("div", "app-hist");
      h.appendChild(el("b", null, "Zuletzt geübt: "));
      h.append(d.history.slice(-5).reverse().map(x => deDate(x.date) + " (" + x.score + "/" + x.total + ")").join(", "));
      card.appendChild(h);
    }
    v.appendChild(card);
  }
  const area = (val, ph, fn, rows) => { const t = el("textarea"); t.value = val; t.placeholder = ph; t.rows = rows || 2; t.oninput = () => { fn(t.value); changed(); }; return t; };
  const field = (val, ph, fn) => { const t = el("input"); t.value = val; t.placeholder = ph; t.oninput = () => { fn(t.value); changed(); }; return t; };
  function listEditor(box, list, make, blank, addLabel) {
    box.innerHTML = "";
    list.forEach((item, i) => {
      const r = el("div", "app-item");
      r.appendChild(el("span", "app-num", (i + 1) + "."));
      const body = el("div", "app-item-body");
      make(item, body, () => listEditor(box, list, make, blank, addLabel));
      r.appendChild(body);
      r.appendChild(btn("✕", "app-del", () => { list.splice(i, 1); changed(); listEditor(box, list, make, blank, addLabel); }));
      box.appendChild(r);
    });
    box.appendChild(btn(addLabel, "", () => {
      list.push(blank());
      changed();
      listEditor(box, list, make, blank, addLabel);
      const ins = box.querySelectorAll(".app-item:last-of-type .text-content, .app-item:last-of-type textarea, .app-item:last-of-type input:not([type])");
      if (ins[0]) ins[0].focus();
    }));
  }
  /* Karteikarten: jede Seite ist eine kleine Mitschrift mit denselben Blöcken */
  let sideAreas = [];
  const textToHtml = s => esc(s || "").replace(/\n/g, "<br>");
  function blocksText(blocks) {
    const strip = html => { const x = document.createElement("div"); x.innerHTML = html || ""; return x.textContent; };
    return (blocks || []).map(b => {
      if (b.type === "math") return b.src || "";
      if (b.type === "code" || b.type === "asm") return b.src || "";
      if (b.type === "file") return (b.name || "") + "\n" + (b.text || "");
      if (b.type === "table") return (b.rows || []).map(r => r.map(strip).map(s => s.trim()).filter(Boolean).join(" | ")).filter(Boolean).join("\n");
      if (b.type === "image") return strip(b.caption) || (b.src ? "[Bild]" : "");
      if (b.type === "draw") return (b.shapes || []).length ? "[Zeichnung]" : "";
      if (b.type === "define") return [b.term, strip(b.html)].filter(Boolean).join(": ");
      if (b.type === "logic") return (b.logic && b.logic.src) || "[Logiktabelle]";
      if (b.type === "plot") return ((b.plot && b.plot.fns) || []).filter(Boolean).join("\n") || "[Koordinatensystem]";
      if (b.type === "chart") return (b.chart && b.chart.title) || "[Diagramm]";
      if (b.type === "graph") return (b.graph && b.graph.title) || "[Grafik]";
      return strip(b.html);
    }).map(s => s.trim()).filter(Boolean).join("\n");
  }
  function sideBlocks(c, side) {
    const k = side === "front" ? "fb" : "bb";
    if (Array.isArray(c[k]) && c[k].length) return c[k];
    return [{ type: "text", html: textToHtml(c[side]) }];
  }
  function sideEditor(c, side, label) {
    const k = side === "front" ? "fb" : "bb";
    const wrap = el("div", "card-side");
    wrap.appendChild(el("div", "card-side-lbl", label));
    const area = el("div", "card-blocks");
    sideBlocks(c, side).forEach(b => area.appendChild(makeBlock(b)));
    area._sync = () => { c[k] = [...area.children].filter(x => x._getData).map(x => x._getData()); c[side] = blocksText(c[k]); };
    sideAreas.push(area);
    const add = el("div", "card-add");
    const plus = btn("+", "card-plus", () => AddMenu.toggle(plus, area));
    plus.title = "Element einfügen (Text, Bild, Tabelle, Formel …)";
    plus.onmousedown = e => e.preventDefault();
    add.appendChild(plus);
    wrap.append(area, add);
    return wrap;
  }
  function syncSides() { sideAreas = sideAreas.filter(a => a.isConnected); sideAreas.forEach(a => a._sync()); }
  function blocksChanged() { syncSides(); changed(); const st = document.getElementById("appSaveState"); if (st) st.textContent = "Ungespeichert …"; }
  function editCards(d, box) {
    d.cards = d.cards || [];
    syncSides();
    listEditor(box, d.cards, (c, b) => {
      b.classList.add("card-edit");
      b.append(sideEditor(c, "front", "Vorderseite"), sideEditor(c, "back", "Rückseite"));
    }, () => ({ front: "", back: "" }), "+ Karte");
  }
  function editQuiz(d, box) {
    d.questions = d.questions || [];
    listEditor(box, d.questions, (q, b, rerender) => {
      b.appendChild(area(q.q, "Frage", v => { q.q = v; }));
      q.a.forEach((a, j) => {
        const r = el("div", "quiz-ans");
        const ok = el("input"); ok.type = "checkbox"; ok.checked = a.ok; ok.title = "richtige Antwort";
        ok.onchange = () => { a.ok = ok.checked; changed(); };
        const okl = el("label", "small"); okl.append(ok, " richtig");
        r.append(okl, field(a.t, "Antwort " + (j + 1), v => { a.t = v; }), btn("✕", "app-del", () => { q.a.splice(j, 1); changed(); rerender(); }));
        b.appendChild(r);
      });
      b.appendChild(btn("+ Antwort", "small-btn", () => { q.a.push({ t: "", ok: false }); changed(); rerender(); }));
    }, () => ({ q: "", a: [{ t: "", ok: true }, { t: "", ok: false }, { t: "", ok: false }] }), "+ Frage");
  }
  function editMatch(d, box) {
    d.pairs = d.pairs || [];
    listEditor(box, d.pairs, (p, b) => {
      b.classList.add("two");
      b.append(field(p.l, "Begriff", v => { p.l = v; }), field(p.r, "passt zu …", v => { p.r = v; }));
    }, () => ({ l: "", r: "" }), "+ Paar");
  }
  function editCloze(d, box) {
    box.appendChild(el("div", "small", "Schreib den Text und setze die Wörter, die zur Lücke werden sollen, in eckige Klammern: „Die [Mitochondrien] sind die Kraftwerke der Zelle.“ Mehrere richtige Antworten mit | trennen: [Kraftwerk|Kraftwerke]."));
    const prev = el("div", "cloze-prev");
    const upd = () => {
      prev.innerHTML = "";
      (d.text || "").split(/(\[[^\]]+\])/).forEach(part => {
        if (/^\[[^\]]+\]$/.test(part)) prev.appendChild(el("span", "gap", part.slice(1, -1).split("|")[0]));
        else prev.append(part);
      });
    };
    const t = area(d.text || "", "Text mit [Lücken] …", v => { d.text = v; upd(); }, 8);
    box.append(t, el("div", "small", "Vorschau:"), prev);
    upd();
  }

  /* ---------- Üben ---------- */
  async function play(path, onDone) {
    if (currentApp && pkey(currentApp.path) === pkey(path)) await save();
    let d;
    try { d = JSON.parse(await readText(path)); } catch (e) { alert("Die Lern-App konnte nicht gelesen werden."); return; }
    const items = content(d);
    if (!items.length) { alert("Diese Lern-App hat noch keine fertigen Inhalte. Öffne sie und füge welche hinzu."); if (onDone) onDone(); return; }
    const m = modal("lm-play");
    const head = el("div", "play-head");
    const prog = el("span", "small");
    head.append(el("b", null, typeOf(d).icon + " " + (d.titel || typeOf(d).name)), prog, btn("✕", "app-del", () => { m.close(); if (onDone) onDone(); }));
    const body = el("div", "play-body");
    m.box.append(head, body);
    const finish = (score, total) => result(d, path, score, total, m, body, prog, onDone);
    ({ cards: playCards, quiz: playQuiz, match: playMatch, cloze: playCloze }[d.typ] || playCards)(items, body, prog, finish);
  }

  // Kartenseite nur zum Ansehen (Code lässt sich trotzdem ausführen)
  function viewSide(c, side, cls) {
    const k = side === "front" ? "fb" : "bb";
    if (!Array.isArray(c[k]) || !c[k].length) return el("div", cls, c[side]);
    const v = el("div", cls + " card-view");
    c[k].forEach(b => v.appendChild(makeBlock(b)));
    v.querySelectorAll("[contenteditable]").forEach(x => x.contentEditable = "false");
    v.querySelectorAll("input, textarea").forEach(x => { if (!x.closest(".code-in")) x.readOnly = true; });
    return v;
  }
  function playCards(cards, body, prog, finish) {
    const queue = shuffle(cards.map((_, i) => i)), failed = new Set(), seen = {};
    let done = 0;
    const show = () => {
      body.innerHTML = "";
      if (!queue.length) return finish(cards.length - failed.size, cards.length);
      const i = queue[0];
      prog.textContent = "Karte " + Math.min(done + 1, cards.length) + " von " + cards.length + (failed.size ? " · " + failed.size + " zum Wiederholen" : "");
      const c = cards[i];
      const card = el("div", "flash");
      card.appendChild(viewSide(c, "front", "flash-front"));
      const back = viewSide(c, "back", "flash-back");
      back.style.display = "none";
      card.appendChild(back);
      const acts = el("div", "play-acts");
      const flip = btn("Umdrehen", "primary", () => {
        back.style.display = "";
        flip.remove();
        acts.append(
          btn("✓ Gewusst", "ok-btn", () => { queue.shift(); done++; show(); }),
          btn("✗ Nicht gewusst", "bad-btn", () => {
            failed.add(i);
            queue.shift();
            seen[i] = (seen[i] || 0) + 1;
            if (seen[i] < 3) queue.push(i); else done++;
            show();
          }));
      });
      acts.appendChild(flip);
      card.onclick = e => { if (e.target === card || e.target.parentNode === card) if (flip.isConnected) flip.click(); };
      body.append(card, acts);
    };
    show();
  }

  function playQuiz(qs, body, prog, finish) {
    const order = shuffle(qs);
    let k = 0, score = 0;
    const show = () => {
      body.innerHTML = "";
      if (k >= order.length) return finish(score, order.length);
      prog.textContent = "Frage " + (k + 1) + " von " + order.length + " · " + score + " richtig";
      const q = order[k];
      body.appendChild(el("div", "quiz-q", q.q));
      const answers = shuffle(q.a.filter(a => a.t.trim()));
      const multi = answers.filter(a => a.ok).length > 1;
      if (multi) body.appendChild(el("div", "small", "Mehrere Antworten sind richtig."));
      const list = el("div", "quiz-list");
      const picked = new Set();
      let checked = false;
      const check = () => {
        if (checked) return;
        checked = true;
        let right = true;
        [...list.children].forEach((b, j) => {
          const a = answers[j];
          b.disabled = true;
          if (a.ok) b.classList.add("right");
          if (picked.has(j) && !a.ok) { b.classList.add("wrong"); right = false; }
          if (!picked.has(j) && a.ok) right = false;
        });
        if (right) score++;
        prog.textContent = "Frage " + (k + 1) + " von " + order.length + " · " + score + " richtig";
        acts.innerHTML = "";
        acts.append(el("span", right ? "fb ok" : "fb bad", right ? "Richtig!" : "Leider falsch."), btn(k + 1 < order.length ? "Weiter" : "Auswerten", "primary", () => { k++; show(); }));
      };
      answers.forEach((a, j) => {
        const b = btn(a.t, "quiz-a", () => {
          if (checked) return;
          if (!multi) { picked.add(j); check(); return; }
          picked.has(j) ? picked.delete(j) : picked.add(j);
          b.classList.toggle("picked", picked.has(j));
        });
        list.appendChild(b);
      });
      const acts = el("div", "play-acts");
      if (multi) acts.appendChild(btn("Prüfen", "primary", check));
      body.append(list, acts);
    };
    show();
  }

  function playMatch(pairs, body, prog, finish) {
    const left = shuffle(pairs.map((p, i) => ({ t: p.l, i }))), right = shuffle(pairs.map((p, i) => ({ t: p.r, i })));
    const missed = new Set();
    let sel = null, solved = 0;
    body.innerHTML = "";
    body.appendChild(el("div", "small", "Klicke links einen Begriff an und dann rechts, was dazu passt."));
    const grid = el("div", "match-grid");
    const colL = el("div", "match-col"), colR = el("div", "match-col");
    const upd = () => { prog.textContent = solved + " von " + pairs.length + " zugeordnet" + (missed.size ? " · " + missed.size + " Fehlversuch(e)" : ""); };
    left.forEach(x => {
      const b = btn(x.t, "match-item", () => {
        if (b.classList.contains("done")) return;
        colL.querySelectorAll(".sel").forEach(o => o.classList.remove("sel"));
        b.classList.add("sel");
        sel = { x, b };
      });
      colL.appendChild(b);
    });
    right.forEach(x => {
      const b = btn(x.t, "match-item", () => {
        if (!sel || b.classList.contains("done")) return;
        if (sel.x.i === x.i) {
          sel.b.classList.remove("sel");
          sel.b.classList.add("done"); b.classList.add("done");
          sel.b.disabled = b.disabled = true;
          sel = null; solved++;
          upd();
          if (solved === pairs.length) setTimeout(() => finish(pairs.length - missed.size, pairs.length), 500);
        } else {
          missed.add(sel.x.i);
          b.classList.add("wrong");
          setTimeout(() => b.classList.remove("wrong"), 600);
          upd();
        }
      });
      colR.appendChild(b);
    });
    grid.append(colL, colR);
    body.appendChild(grid);
    upd();
  }

  function playCloze(texts, body, prog, finish) {
    body.innerHTML = "";
    const box = el("div", "cloze-play");
    const gaps = [];
    texts[0].split(/(\[[^\]]+\])/).forEach(part => {
      if (/^\[[^\]]+\]$/.test(part)) {
        const ok = part.slice(1, -1).split("|").map(s => s.trim());
        const inp = el("input", "gap-in");
        inp.style.width = Math.max(4, Math.max(...ok.map(s => s.length)) + 2) + "ch";
        gaps.push({ inp, ok });
        box.appendChild(inp);
      } else box.append(part);
    });
    prog.textContent = gaps.length + " Lücken";
    const acts = el("div", "play-acts");
    acts.appendChild(btn("Prüfen", "primary", () => {
      let score = 0;
      const norm = s => s.trim().toLowerCase().replace(/\s+/g, " ");
      gaps.forEach(g => {
        const right = g.ok.some(o => norm(o) === norm(g.inp.value));
        g.inp.disabled = true;
        g.inp.classList.add(right ? "right" : "wrong");
        if (right) score++;
        else { const s = el("span", "gap-sol", g.ok[0]); g.inp.after(s); }
      });
      acts.innerHTML = "";
      acts.append(el("span", "fb", score + " von " + gaps.length + " richtig"), btn("Auswerten", "primary", () => finish(score, gaps.length)));
    }));
    body.append(box, acts);
    if (gaps[0]) gaps[0].inp.focus();
  }

  async function result(d, path, score, total, m, body, prog, onDone) {
    d.history = d.history || [];
    d.history.push({ date: today(), score, total });
    if (d.history.length > 100) d.history.shift();
    d.schedule = d.schedule || { every: "none" };
    if (d.schedule.every && d.schedule.every !== "none") d.schedule.next = nextDate(d.schedule.every, today());
    delete d.snoozeUntil;
    if (d.temp) d.done = true;
    try { await writeFile(path, JSON.stringify(d)); } catch (e) { alert("Ergebnis konnte nicht gespeichert werden: " + e.message); }
    if (currentApp && pkey(currentApp.path) === pkey(path)) { currentApp.data = d; renderEditor(); }
    const i = apps.findIndex(a => pkey(a.path) === pkey(path));
    if (i >= 0) apps[i] = meta(d, path);
    prog.textContent = "";
    body.innerHTML = "";
    const pct = total ? Math.round(score / total * 100) : 0;
    const res = el("div", "play-result");
    res.append(el("div", "big", pct + " %"), el("div", null, score + " von " + total + " richtig"),
      el("div", "small", pct === 100 ? "Super, alles gewusst!" : pct >= 70 ? "Gut gemacht!" : "Schau dir das Thema am besten noch einmal an."));
    if (!d.temp && d.schedule.next && d.schedule.every !== "none") res.appendChild(el("div", "small", "Nächste Wiederholung: " + deDate(d.schedule.next)));
    const acts = el("div", "play-acts");
    const end = async () => { m.close(); await refreshAll(); if (onDone) onDone(); };
    if (d.temp) {
      res.appendChild(el("div", "small", "Das war ein einmaliger Test. Möchtest du ihn behalten?"));
      acts.append(
        btn("Behalten", "primary", async () => { d.temp = false; d.done = false; await writeFile(path, JSON.stringify(d)); if (currentApp && pkey(currentApp.path) === pkey(path)) { currentApp.data = d; renderEditor(); } end(); }),
        btn("Löschen", "", async () => {
          try { await removeEntry(path); } catch (e) {}
          if (currentApp && pkey(currentApp.path) === pkey(path)) { currentApp = null; showFolder(parentOf(path)); }
          end();
        }));
    } else {
      acts.append(btn("Nochmal", "", () => { m.close(); play(path, onDone); }), btn("Fertig", "primary", end));
    }
    body.append(res, acts);
  }

  /* ---------- Fällige Lern-Apps ---------- */
  function dueList() { return apps.filter(isDue); }
  function updateBell() {
    const b = document.getElementById("btnDue");
    const n = dueList().length;
    b.textContent = "🔔" + (n ? " " + n : "");
    b.classList.toggle("has-due", n > 0);
    b.title = n ? n + " Lern-App(s) fällig" : "Keine Lern-App fällig";
  }
  async function snooze(m, until) {
    try {
      const d = JSON.parse(await readText(m.path));
      d.snoozeUntil = until;
      await writeFile(m.path, JSON.stringify(d));
      m.snooze = until;
    } catch (e) { alert("Erinnerung konnte nicht verschoben werden: " + e.message); }
  }
  const inHours = h => Date.now() + h * 3600000;
  const tomorrowMorning = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(6, 0, 0, 0); return d.getTime(); };
  function showDue(force) {
    updateBell();
    const due = dueList();
    const key = due.map(m => m.id + m.path.join("/")).sort().join(",");
    document.querySelectorAll(".lm-due").forEach(x => x.closest(".lm-overlay").remove());
    if (!due.length) { if (force) alert("Gerade ist keine Lern-App fällig."); return; }
    if (!force && key === lastDueShown) return;
    lastDueShown = key;
    const m = modal("lm-due");
    m.box.appendChild(el("h3", null, "🔔 Fällig zum Wiederholen"));
    const list = el("div", "due-list");
    const render = () => {
      list.innerHTML = "";
      const now = dueList();
      if (!now.length) { m.close(); updateBell(); return; }
      now.forEach(a => {
        const r = el("div", "due-row");
        const info = el("div", "due-info");
        info.append(el("b", null, (APP_TYPES[a.typ] || APP_TYPES.cards).icon + " " + (a.titel || "Lern-App")),
          el("div", "small", [a.fach, (APP_TYPES[a.typ] || APP_TYPES.cards).name, repeatText(a)].filter(Boolean).join(" · ")));
        const acts = el("div", "due-acts");
        acts.append(
          btn("Lösen", "primary", () => { m.close(); play(a.path, () => showDue(false)); }),
          btn("1 Std. später", "", async () => { await snooze(a, inHours(1)); render(); updateBell(); }),
          btn("Morgen", "", async () => { await snooze(a, tomorrowMorning()); render(); updateBell(); }));
        r.append(info, acts);
        list.appendChild(r);
      });
    };
    render();
    const foot = el("div", "play-acts");
    foot.append(
      btn("Alle 1 Std. später", "", async () => { for (const a of dueList()) await snooze(a, inHours(1)); m.close(); updateBell(); }),
      btn("Schließen", "", () => m.close()));
    m.box.append(list, foot);
  }

  /* ---------- Tagestest aus den Mitschriften des letzten Schultags ---------- */
  // gestern; am Montag Freitag bis Sonntag, am Wochenende ab dem Freitag
  function sourceDays() {
    const out = [], d = new Date();
    d.setHours(12, 0, 0, 0);
    for (let i = 0; i < 7; i++) {
      d.setDate(d.getDate() - 1);
      out.push(isoDate(d));
      if (d.getDay() >= 1 && d.getDay() <= 5) break;
    }
    return out;
  }
  function harvestText(html, h, title) {
    const root = parseHtml(html);
    let head = null;
    [...root.childNodes].forEach(node => {
      if (node.nodeType !== 1) { const t = (node.textContent || "").trim(); if (t && head && head.text.length < 400) head.text += " " + t; return; }
      if (node.matches(".eq-box, .rw-box, table, pre")) return;
      if (node.tagName === "H3") { head = { h: node.textContent.trim(), text: "" }; if (head.h) h.heads.push(head); return; }
      const txt = node.textContent.replace(/\s+/g, " ").trim();
      if (!txt) return;
      if (head && head.text.length < 400) head.text += " " + txt;
      h.plain.push({ title, text: txt });
      // hervorgehobene Wörter werden zu Lücken
      const clone = node.cloneNode(true);
      let any = false;
      clone.querySelectorAll("b, strong, u, a.lnk-term, span[style*=background], mark").forEach(e => {
        const w = e.textContent.trim();
        if (w && w.length <= 40 && !/[\[\]]/.test(w) && !e.querySelector("b, strong, u, mark")) { e.textContent = "[" + w + "]"; any = true; }
      });
      if (!any) return;
      const s = clone.textContent.replace(/\s+/g, " ").trim();
      (s.length > 260 ? s.split(/(?<=[.!?])\s+/) : [s]).forEach(x => { if (/\[[^\]]+\]/.test(x) && x.length >= 12 && x.length <= 300) h.cloze.push(x); });
    });
  }
  function harvest(d, h) {
    (d.blocks || []).forEach(b => {
      if (b.type === "define" && (b.term || "").trim() && plain(b.html)) h.terms.push({ term: b.term.trim(), expl: plain(b.html) });
      if (b.type === "table" && Array.isArray(b.rows) && b.rows[0] && b.rows[0].length >= 2) {
        (b.header !== false ? b.rows.slice(1) : b.rows).forEach(r => { const l = plain(r[0]), x = plain(r[1]); if (l && x) h.pairs.push({ l, r: x }); });
      }
      if (b.type === "text") harvestText(b.html, h, d.titel);
    });
  }
  function build(h, src, days) {
    const seen = new Set();
    const terms = h.terms.filter(t => { const k = t.term.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
    const fachs = [...new Set(src.map(n => n.fach.trim()).filter(Boolean))];
    const range = days.length > 1 ? deDate(days[days.length - 1]).slice(0, 6) + "–" + deDate(days[0]) : deDate(days[0]);
    let typ, d;
    if (terms.length >= 4) {
      d = empty("quiz");
      d.questions = shuffle(terms).slice(0, 10).map(x => ({
        q: "Welcher Begriff ist gemeint? „" + short(x.expl, 220) + "“",
        a: shuffle([{ t: x.term, ok: true }, ...shuffle(terms.filter(o => o !== x)).slice(0, 3).map(o => ({ t: o.term, ok: false }))])
      }));
    } else if (h.pairs.length + terms.length >= 3) {
      d = empty("match");
      d.pairs = [...h.pairs, ...terms.map(x => ({ l: x.term, r: short(x.expl, 90) }))].slice(0, 10);
    } else if (h.cloze.length >= 2) {
      d = empty("cloze");
      d.text = h.cloze.slice(0, 8).join("\n\n");
    } else {
      d = empty("cards");
      d.cards = [
        ...terms.map(x => ({ front: x.term, back: x.expl })),
        ...h.cloze.map(s => ({ front: s.replace(/\[[^\]]+\]/g, "_____"), back: s.replace(/[\[\]]/g, "") })),
        ...h.heads.filter(x => x.text.trim()).map(x => ({ front: "Was weißt du über „" + x.h + "“?", back: short(x.text.trim(), 400) }))
      ];
      if (!d.cards.length) {
        // nur Fließtext: Erinnerungskarte je Mitschrift
        const by = {};
        h.plain.forEach(p => { by[p.title] = (by[p.title] ? by[p.title] + " " : "") + p.text; });
        d.cards = Object.entries(by).map(([t, txt]) => ({ front: "Was waren die wichtigsten Punkte zu „" + (t || "deiner Mitschrift") + "“?", back: short(txt, 500) }));
      }
      if (!d.cards.length) return null;
      d.cards = d.cards.slice(0, 15);
    }
    typ = d.typ;
    d.titel = "Wiederholung " + range + " – " + APP_TYPES[typ].name;
    d.fach = fachs.join(", ");
    d.temp = true;
    d.genFor = today();
    d.source = src.map(n => n.id);
    return d;
  }
  // Früher wurden hier täglich Wiederholungs-Apps erzeugt. Jetzt werden nur noch die alten, automatisch erzeugten entfernt.
  async function daily() {
    if (!Drive.kind) return;
    const old = apps.filter(a => a.temp && a.genFor);
    if (!old.length) return;
    for (const a of old) { try { await removeEntry(a.path); } catch (e) {} }
    try { if (!(await listDir(DAILY_DIR)).filter(e => !e.name.startsWith(".")).length) await removeEntry(DAILY_DIR); } catch (e) {}
    await scan();
    renderTree();
    if (document.body.dataset.mode === "folder") renderFolder();
  }

  return { newIn, open, play, save, flush: () => save(), blocksChanged, renderEditor, showDue, updateBell, daily, meta, isDue, repeatText,
           changed, sourceDays, build, harvest };
})();
