"use strict";

function makeTableBlock(data) {
  const el = blockShell("table-block", "Tabelle");
  const plain = h => { const d = document.createElement("div"); d.innerHTML = h || ""; return d.textContent; };
  const isF = t => /^\s*=/.test(t || "");
  let rows = data.rows && data.rows.length ? data.rows.map(r => r.slice()) : [["", "", ""], ["", "", ""], ["", "", ""]];
  let header = data.header !== false;
  let cur = { r: 0, c: 0 };
  let pick = null;            // Bereich mit der Maus wählen, während eine Formel getippt wird
  // Gestaltung: Zellformat (Füllfarbe, Schriftfarbe, fett, Ausrichtung), verbundene Zellen, Spaltenbreiten, Zeilenhöhen
  let sty = Array.isArray(data.sty) ? data.sty.map(r => Array.isArray(r) ? r.map(x => x && typeof x === "object" ? Object.assign({}, x) : 0) : []) : [];
  let merges = Array.isArray(data.merges) ? data.merges.filter(m => m && m.rs >= 1 && m.cs >= 1 && m.rs * m.cs > 1).map(m => ({ r: m.r | 0, c: m.c | 0, rs: m.rs | 0, cs: m.cs | 0 })) : [];
  let colW = Array.isArray(data.colW) ? data.colW.slice() : [];
  let rowH = Array.isArray(data.rowH) ? data.rowH.slice() : [];
  let selR = { r0: 0, c0: 0, r1: 0, c1: 0 }, mergeBtn = null, extending = false;
  const bar = document.createElement("div");
  bar.className = "table-bar";
  const table = document.createElement("table");
  table.className = "note-table";
  const fbar = document.createElement("div");
  fbar.className = "calc-bar no-print";
  fbar.innerHTML = '<b class="calc-addr"></b><span class="calc-show"></span>';

  const cellsOf = () => [...table.rows].filter(tr => !tr.classList.contains("calc-colh")).map(tr => [...tr.cells].filter(c => !c.classList.contains("calc-rowh")));
  const styAt = (r, c) => (sty[r] || [])[c] || null;
  const mergeAt = (r, c) => merges.find(m => r >= m.r && r < m.r + m.rs && c >= m.c && c < m.c + m.cs);
  // Zeilen/Spalten einfügen oder löschen: Format, Verbindungen und Größen mitschieben
  function shift(kind, at, d) {
    const k = kind === "row" ? "r" : "c", n = kind === "row" ? "rs" : "cs";
    if (kind === "row") { if (d > 0) { sty.splice(at, 0, []); rowH.splice(at, 0, null); } else { sty.splice(at, 1); rowH.splice(at, 1); } }
    else { sty.forEach(r => { if (!r) return; if (d > 0) r.splice(at, 0, 0); else r.splice(at, 1); }); if (d > 0) colW.splice(at, 0, null); else colW.splice(at, 1); }
    merges = merges.map(m => {
      m = Object.assign({}, m);
      if (d > 0) { if (m[k] >= at) m[k]++; else if (at < m[k] + m[n]) m[n]++; }
      else { if (m[k] > at) m[k]--; else if (at < m[k] + m[n]) m[n]--; }
      return m;
    }).filter(m => m.rs >= 1 && m.cs >= 1 && m.rs * m.cs > 1);
  }
  const cellAt = (r, c) => (cellsOf()[r] || [])[c];
  // Rohinhalt: Formel als Text, sonst HTML
  const rawOf = cell => cell._f != null ? esc(cell._f) : cell.innerHTML;
  function read() { rows = cellsOf().map(r => r.map(rawOf)); }
  function grid() { return cellsOf().map(r => r.map(c => c._f != null ? c._f : c.textContent)); }
  function recalc() {
    const g = grid(), val = Sheet.sheet(g);
    let any = false;
    cellsOf().forEach((r, ri) => r.forEach((cell, ci) => {
      if (cell._f == null) { cell.classList.remove("calc-f", "calc-err"); cell.removeAttribute("title"); return; }
      any = true;
      if (cell === document.activeElement) return;
      const v = val(ri, ci);
      cell.textContent = Sheet.fmt(v);
      cell.classList.add("calc-f");
      cell.classList.toggle("calc-err", Sheet.isErr(v));
      cell.classList.toggle("calc-num", typeof v === "number");
      cell.title = cell._f;
    }));
    el.classList.toggle("has-calc", any);
    showBar();
    if (el.dataset.tid) document.dispatchEvent(new CustomEvent("mitschriften-table", { detail: el.dataset.tid }));
  }
  function showBar() {
    const cell = cellAt(cur.r, cur.c);
    fbar.querySelector(".calc-addr").textContent = Sheet.colName(cur.c) + (cur.r + 1);
    const sh = fbar.querySelector(".calc-show");
    if (cell && cell._f != null) {
      const v = Sheet.sheet(grid())(cur.r, cur.c);
      sh.textContent = cell._f + "  →  " + Sheet.fmt(v);
    } else sh.textContent = "Formeln beginnen mit =, z. B. =SUMME(B2:B5) oder =B2*C2. Klicke beim Tippen auf Zellen, um sie einzufügen.";
  }
  function insertRef(text) {
    const cell = cellAt(cur.r, cur.c);
    if (!cell) return;
    cell.focus();
    document.execCommand("insertText", false, text);
  }
  function render(focus) {
    table.innerHTML = "";
    const n = rows[0].length;
    const cg = document.createElement("colgroup");
    const rc = document.createElement("col"); rc.className = "tb-rhc"; cg.appendChild(rc);
    for (let c = 0; c < n; c++) { const col = document.createElement("col"); if (colW[c]) col.style.width = colW[c] + "px"; cg.appendChild(col); }
    table.appendChild(cg);
    // Spalten- und Zeilenköpfe (A, B, C … / 1, 2, 3 …), nur beim Bearbeiten sichtbar
    const hr = table.insertRow(); hr.className = "calc-colh no-print";
    const corner = document.createElement("th"); corner.className = "calc-rowh"; hr.appendChild(corner);
    for (let c = 0; c < n; c++) {
      const th = document.createElement("th"); th.textContent = Sheet.colName(c); th.title = "Klick: ganze Spalte markieren · Rand ziehen: Breite ändern";
      const h = document.createElement("span"); h.className = "tb-rsz-c"; h.title = "Ziehen: Spaltenbreite · Doppelklick: automatisch"; th.appendChild(h);
      hr.appendChild(th);
    }
    rows.forEach((r, ri) => {
      const tr = table.insertRow();
      const rh = document.createElement("td"); rh.className = "calc-rowh"; rh.textContent = ri + 1; rh.title = "Klick: ganze Zeile markieren · unteren Rand ziehen: Höhe ändern";
      const rz = document.createElement("span"); rz.className = "tb-rsz-r"; rz.title = "Ziehen: Zeilenhöhe · Doppelklick: automatisch"; rh.appendChild(rz);
      if (rowH[ri]) tr.style.height = rowH[ri] + "px";
      tr.appendChild(rh);
      r.forEach((html, ci) => {
        const cell = document.createElement(header && ri === 0 ? "th" : "td");
        cell.contentEditable = "true";
        const t = plain(html);
        if (isF(t)) { cell._f = t.trim(); cell.textContent = cell._f; } else { cell._f = null; cell.innerHTML = html; }
        cell.addEventListener("focus", () => {
          cur = { r: ri, c: ci };
          if (!extending) { const m = mergeAt(ri, ci); selR = m ? { r0: m.r, c0: m.c, r1: m.r + m.rs - 1, c1: m.c + m.cs - 1 } : { r0: ri, c0: ci, r1: ri, c1: ci }; markSel(); }
          if (cell._f != null) { cell.textContent = cell._f; cell.classList.remove("calc-err"); const s = getSelection(), rg = document.createRange(); rg.selectNodeContents(cell); rg.collapse(false); s.removeAllRanges(); s.addRange(rg); }
          showBar();
        });
        cell.addEventListener("blur", () => { recalc(); });
        cell.addEventListener("input", () => {
          const tx = cell.textContent;
          if (isF(tx)) cell._f = tx.trim(); else if (cell._f != null) cell._f = null;
          read(); scheduleSave(); recalc();
        });
        // Beim Tippen einer Formel: Klick auf andere Zellen fügt den Bezug ein (ziehen = Bereich)
        cell.addEventListener("mousedown", e => {
          const a = document.activeElement;
          if (!a || a === cell || !table.contains(a) || a._f == null || e.button !== 0) return;
          if (!/[=(;,:+\-*/^&<>]\s*$/.test(a.textContent)) return;
          e.preventDefault();
          pick = { from: { r: ri, c: ci }, to: { r: ri, c: ci } };
          markPick();
          const mv = ev => { const t = ev.target.closest && ev.target.closest("td, th"); if (!t || !table.contains(t) || t.classList.contains("calc-rowh")) return; const p = posOf(t); if (p) { pick.to = p; markPick(); } };
          const up = () => {
            removeEventListener("mousemove", mv); removeEventListener("mouseup", up);
            const { from, to } = pick; pick = null; markPick();
            const a1 = Sheet.colName(Math.min(from.c, to.c)) + (Math.min(from.r, to.r) + 1), a2 = Sheet.colName(Math.max(from.c, to.c)) + (Math.max(from.r, to.r) + 1);
            insertRef(a1 === a2 ? a1 : a1 + ":" + a2);
          };
          addEventListener("mousemove", mv); addEventListener("mouseup", up);
        });
        // Zellbereich markieren: ziehen oder Umschalt+Klick
        cell.addEventListener("mousedown", e => {
          if (e.button !== 0 || e.defaultPrevented) return;
          if (e.shiftKey && table.contains(document.activeElement) && document.activeElement !== cell) { e.preventDefault(); setSel(cur, { r: ri, c: ci }); return; }
          const start = { r: ri, c: ci };
          const mv = ev => {
            const t = ev.target.closest && ev.target.closest("td, th");
            if (!t || !table.contains(t) || t.classList.contains("calc-rowh") || t.parentElement.classList.contains("calc-colh")) return;
            const p = posOf(t); if (!p) return;
            if (p.r !== start.r || p.c !== start.c || selR.r0 !== selR.r1 || selR.c0 !== selR.c1) { getSelection().removeAllRanges(); setSel(start, p); }
          };
          const up = () => { removeEventListener("mousemove", mv); removeEventListener("mouseup", up); };
          addEventListener("mousemove", mv); addEventListener("mouseup", up);
        });
        cell.addEventListener("keydown", e => {
          if (e.key === "Tab") {
            e.preventDefault();
            const cells = cellsOf().flat().filter(x => !x.classList.contains("tb-hid"));
            let i = cells.indexOf(cell) + (e.shiftKey ? -1 : 1);
            if (i >= cells.length) { read(); rows.push(rows[0].map(() => "")); render({ r: rows.length - 1, c: 0 }); scheduleSave(); return; }
            if (i >= 0) cells[i].focus();
          }
          if (e.key === "Enter" && !e.shiftKey && (cell._f != null || e.ctrlKey)) {
            // wie in einer Tabellenkalkulation: Enter bestätigt und geht eine Zeile tiefer
            e.preventDefault();
            const nr = ri + (cell.rowSpan || 1), m = mergeAt(nr, ci);
            const below = m ? cellAt(m.r, m.c) : cellAt(nr, ci);
            if (below) below.focus(); else cell.blur();
          }
          if (e.key === "Escape" && cell._f != null) cell.blur();
        });
        cell.addEventListener("paste", e => {
          e.preventDefault();
          const txt = (e.clipboardData || window.clipboardData).getData("text/plain");
          // mehrere Zellen aus Excel/Calc (Tabulator und Zeilenumbrüche)
          if (/\t|\n./.test(txt.replace(/\r/g, "").replace(/\n$/, ""))) {
            const lines = txt.replace(/\r/g, "").replace(/\n$/, "").split("\n").map(l => l.split("\t"));
            read();
            lines.forEach((l, dr) => l.forEach((v, dc) => {
              const r = ri + dr, c = ci + dc;
              while (rows.length <= r) rows.push(rows[0].map(() => ""));
              if (c >= rows[0].length) rows.forEach(x => { while (x.length <= c) x.push(""); });
              rows[r][c] = esc(v);
            }));
            render({ r: ri, c: ci }); scheduleSave(); return;
          }
          document.execCommand("insertText", false, txt);
        });
        tr.appendChild(cell);
      });
    });
    layout();
    recalc();
    if (focus) { const c = cellAt(focus.r, Math.min(focus.c, rows[0].length - 1)); if (c) c.focus(); }
  }
  // Format, Verbindungen und Größen auf die Zellen anwenden
  function layout() {
    const g = cellsOf();
    g.forEach((r, ri) => r.forEach((cell, ci) => {
      const s = styAt(ri, ci) || {};
      cell.style.backgroundColor = s.bg || ""; cell.style.color = s.fg || "";
      cell.style.fontWeight = s.b ? "700" : s.b === false ? "400" : "";
      cell.style.textAlign = s.al || ""; cell.style.verticalAlign = s.va || "";
      cell.colSpan = 1; cell.rowSpan = 1; cell.classList.remove("tb-hid");
      if (cell.contentEditable === "false") cell.contentEditable = "true";
    }));
    merges.forEach(m => {
      if (!g[m.r] || !g[m.r][m.c]) return;
      const a = g[m.r][m.c];
      a.rowSpan = Math.min(m.rs, g.length - m.r); a.colSpan = Math.min(m.cs, g[0].length - m.c);
      for (let r = m.r; r < m.r + m.rs; r++) for (let c = m.c; c < m.c + m.cs; c++) {
        if ((r === m.r && c === m.c) || !g[r] || !g[r][c]) continue;
        g[r][c].classList.add("tb-hid"); g[r][c].contentEditable = "false";
      }
    });
    markSel();
  }
  function norm(a, b) { return { r0: Math.min(a.r, b.r), c0: Math.min(a.c, b.c), r1: Math.max(a.r, b.r), c1: Math.max(a.c, b.c) }; }
  // Bereich so erweitern, dass verbundene Zellen ganz drin liegen
  function setSel(a, b) {
    let s = norm(a, b), grew = true;
    while (grew) {
      grew = false;
      merges.forEach(m => {
        if (m.r > s.r1 || m.r + m.rs - 1 < s.r0 || m.c > s.c1 || m.c + m.cs - 1 < s.c0) return;
        const t = { r0: Math.min(s.r0, m.r), c0: Math.min(s.c0, m.c), r1: Math.max(s.r1, m.r + m.rs - 1), c1: Math.max(s.c1, m.c + m.cs - 1) };
        if (t.r0 !== s.r0 || t.c0 !== s.c0 || t.r1 !== s.r1 || t.c1 !== s.c1) { s = t; grew = true; }
      });
    }
    selR = s; markSel();
  }
  const isSingle = () => { const m = mergeAt(selR.r0, selR.c0); return (selR.r0 === selR.r1 && selR.c0 === selR.c1) || (m && m.r === selR.r0 && m.c === selR.c0 && m.rs === selR.r1 - selR.r0 + 1 && m.cs === selR.c1 - selR.c0 + 1); };
  function markSel() {
    const multi = !isSingle();
    cellsOf().forEach((r, ri) => r.forEach((cell, ci) => cell.classList.toggle("tb-sel", multi && ri >= selR.r0 && ri <= selR.r1 && ci >= selR.c0 && ci <= selR.c1)));
    if (mergeBtn) {
      const m = mergeAt(selR.r0, selR.c0), exact = m && isSingle() && (m.rs > 1 || m.cs > 1);
      mergeBtn.textContent = exact ? "⊟ Trennen" : "⊞ Verbinden";
      mergeBtn.title = exact ? "Verbundene Zellen wieder trennen" : "Markierte Zellen zu einer Zelle verbinden (erst mehrere Zellen markieren: ziehen oder Umschalt+Klick)";
    }
  }
  function eachSel(fn) { for (let r = selR.r0; r <= selR.r1; r++) for (let c = selR.c0; c <= selR.c1; c++) fn(r, c); }
  function setStyle(patch) {
    eachSel((r, c) => {
      while (sty.length <= r) sty.push([]);
      if (!sty[r]) sty[r] = [];
      const o = Object.assign({}, sty[r][c] || {}, patch);
      Object.keys(o).forEach(k => { if (o[k] == null || o[k] === "") delete o[k]; });
      sty[r][c] = Object.keys(o).length ? o : 0;
    });
    layout();
  }
  function posOf(t) { const g = cellsOf(); for (let r = 0; r < g.length; r++) { const c = g[r].indexOf(t); if (c >= 0) return { r, c }; } return null; }
  function markPick() {
    cellsOf().forEach((r, ri) => r.forEach((cell, ci) => {
      const on = pick && ri >= Math.min(pick.from.r, pick.to.r) && ri <= Math.max(pick.from.r, pick.to.r) && ci >= Math.min(pick.from.c, pick.to.c) && ci <= Math.max(pick.from.c, pick.to.c);
      cell.classList.toggle("calc-pick", !!on);
    }));
  }
  const mk = (label, title, fn) => {
    const b = document.createElement("button"); b.textContent = label; b.title = title;
    b.addEventListener("mousedown", e => e.preventDefault());
    b.onclick = () => { read(); fn(); scheduleSave(); };
    bar.appendChild(b); return b;
  };
  const curEnd = () => { const m = mergeAt(cur.r, cur.c); return m ? { r: m.r + m.rs - 1, c: m.c + m.cs - 1 } : cur; };
  mk("+ Zeile", "Zeile unter der aktuellen einfügen", () => { const at = curEnd().r + 1; rows.splice(at, 0, rows[0].map(() => "")); shift("row", at, 1); render({ r: at, c: cur.c }); });
  mk("+ Spalte", "Spalte rechts der aktuellen einfügen", () => { const at = curEnd().c + 1; rows.forEach(r => r.splice(at, 0, "")); shift("col", at, 1); render({ r: cur.r, c: at }); });
  mk("− Zeile", "Aktuelle Zeile löschen", () => { if (rows.length > 1) { rows.splice(cur.r, 1); shift("row", cur.r, -1); render({ r: Math.max(0, cur.r - 1), c: cur.c }); } });
  mk("− Spalte", "Aktuelle Spalte löschen", () => { if (rows[0].length > 1) { rows.forEach(r => r.splice(cur.c, 1)); shift("col", cur.c, -1); render({ r: cur.r, c: Math.max(0, cur.c - 1) }); } });
  const hBtn = mk("Kopfzeile", "Erste Zeile als Überschrift hervorheben", () => { header = !header; hBtn.classList.toggle("active", header); render(cur); });
  hBtn.classList.toggle("active", header);
  // Σ: Summe der Zahlen darüber (oder links daneben) in die aktuelle Zelle
  mk("Σ Summe", "Summe der Zahlen über der Zelle (oder links davon) einfügen", () => {
    const g = grid(), val = Sheet.sheet(g), { r, c } = cur;
    const isNum = (rr, cc) => typeof val(rr, cc) === "number";
    let r0 = r - 1; while (r0 >= 0 && isNum(r0, c)) r0--;
    let range = null;
    if (r0 < r - 1) range = Sheet.colName(c) + (r0 + 2) + ":" + Sheet.colName(c) + r;
    else { let c0 = c - 1; while (c0 >= 0 && isNum(r, c0)) c0--; if (c0 < c - 1) range = Sheet.colName(c0 + 1) + (r + 1) + ":" + Sheet.colName(c - 1) + (r + 1); }
    rows[r][c] = esc("=SUMME(" + (range || "") + ")");
    render(range ? null : cur);
    if (!range) { const cell = cellAt(r, c); if (cell) { const s = getSelection(), rg = document.createRange(); rg.setStart(cell.firstChild, cell.textContent.length - 1); rg.collapse(true); s.removeAllRanges(); s.addRange(rg); } }
  });
  const fxBtn = mk("ƒx Funktion", "Funktion auswählen und einfügen", () => {
    const r = fxBtn.getBoundingClientRect();
    const target = cur;
    showCtxMenu(r.left, r.bottom + 4, Sheet.HELP.map(([n, ex, d]) => ({ icon: "", label: n + " – " + d, fn: () => {
      const cell = cellAt(target.r, target.c); if (!cell) return;
      cell.focus();
      const t = cell.textContent;
      const ins = (isF(t) ? "" : "=") + ex.replace(/\(.*\)$/, "(");
      if (!isF(t)) { const s = getSelection(), rg = document.createRange(); rg.selectNodeContents(cell); s.removeAllRanges(); s.addRange(rg); }
      document.execCommand("insertText", false, ins + ")");
      const s = getSelection(); const rg = s.getRangeAt(0); rg.setStart(rg.startContainer, Math.max(0, rg.startOffset - 1)); rg.collapse(true); s.removeAllRanges(); s.addRange(rg);
      fbar.querySelector(".calc-show").textContent = "Beispiel: =" + ex;
    } })));
  });
  const hint = document.createElement("span");
  hint.className = "small"; hint.textContent = "Tab springt zur nächsten Zelle";
  bar.appendChild(hint);

  /* --- Gestaltung: zweite Leiste --- */
  const fbar2 = document.createElement("div"); fbar2.className = "table-bar table-fmt";
  const mk2 = (html, title, fn) => {
    const b = document.createElement("button"); b.innerHTML = html; b.title = title;
    b.addEventListener("mousedown", e => e.preventDefault());
    b.onclick = () => { read(); fn(b); scheduleSave(); };
    fbar2.appendChild(b); return b;
  };
  // Menü der Gestaltungsleiste: Tabelle bleibt „aktiv“, danach Fokus zurück in die Zelle
  const tbMenu = (x, y, items) => {
    el.classList.add("tb-keep");
    const back = () => {
      el.classList.remove("tb-keep");
      const c = cellAt(cur.r, cur.c);
      if (c && !c.classList.contains("tb-hid") && document.activeElement !== c) { const keep = Object.assign({}, selR); extending = true; c.focus(); extending = false; selR = keep; markSel(); }
    };
    showCtxMenu(x, y, items.map(it => it === "-" ? it : Object.assign({}, it, { fn: () => { it.fn(); back(); } })));
    const off = e => { if (e.type === "keydown" ? e.key === "Escape" : !(e.target.closest && e.target.closest("#ctxMenu"))) { removeEventListener("mousedown", off, true); removeEventListener("keydown", off, true); if (el.classList.contains("tb-keep")) { if (e.type === "keydown") back(); else el.classList.remove("tb-keep"); } } };
    setTimeout(() => { addEventListener("mousedown", off, true); addEventListener("keydown", off, true); }, 0);
  };
  const FILL = [["#ffffff", "Weiß"], ["#f2f4f7", "Hellgrau"], ["#d5dbe3", "Grau"], ["#d9d9f3", "Lavendel"], ["#9e9ee3", "Lila"], ["#dbe9fb", "Hellblau"], ["#9dc3e6", "Blau"], ["#a8dede", "Türkis"],
    ["#d7f0d0", "Hellgrün"], ["#a9d98f", "Grün"], ["#f6e0b5", "Beige"], ["#ffd966", "Gelb-Orange"], ["#fff2a8", "Gelb"], ["#f4b183", "Orange"], ["#f8cbd8", "Rosa"], ["#f19c9c", "Rot"]];
  const INKS = [["#1f2933", "Schwarz"], ["#5f6b7a", "Grau"], ["#2a5fb4", "Blau"], ["#c93c3c", "Rot"], ["#1e8a4c", "Grün"], ["#c46a00", "Orange"], ["#6a3fb5", "Lila"], ["#ffffff", "Weiß"]];
  function palette(btn, colors, key, noneLabel) {
    document.querySelectorAll(".tb-pal").forEach(x => x.remove());
    const pal = document.createElement("div"); pal.className = "tb-pal";
    pal.addEventListener("mousedown", e => { if (e.target.type !== "color") e.preventDefault(); });
    colors.forEach(([c, n]) => { const b = document.createElement("button"); b.className = "tb-sw"; b.style.background = c; b.title = n; b.onclick = () => { setStyle({ [key]: c }); scheduleSave(); pal.remove(); }; pal.appendChild(b); });
    const row = document.createElement("div"); row.className = "tb-palrow";
    const none = document.createElement("button"); none.textContent = noneLabel; none.onclick = () => { setStyle({ [key]: null }); scheduleSave(); pal.remove(); };
    const own = document.createElement("label"); own.className = "tb-own"; own.innerHTML = 'Eigene <input type="color">';
    const ci = own.querySelector("input"); ci.value = (styAt(selR.r0, selR.c0) || {})[key] || (key === "bg" ? "#ffd966" : "#1f2933");
    ci.oninput = () => { setStyle({ [key]: ci.value }); scheduleSave(); };
    row.append(none, own); pal.appendChild(row);
    document.body.appendChild(pal);
    const r = btn.getBoundingClientRect();
    pal.style.left = Math.min(r.left, innerWidth - pal.offsetWidth - 8) + "px"; pal.style.top = (r.bottom + 4) + "px";
    const off = e => { if (!pal.contains(e.target) && e.target !== btn) { pal.remove(); removeEventListener("mousedown", off, true); } };
    setTimeout(() => addEventListener("mousedown", off, true), 0);
  }
  mk2('<span class="tb-fillic"></span> Füllfarbe ▾', "Hintergrundfarbe der markierten Zellen", b => palette(b, FILL, "bg", "Keine Füllung"));
  mk2('<span class="tb-inkic">A</span> Schrift ▾', "Schriftfarbe der markierten Zellen", b => palette(b, INKS, "fg", "Automatisch"));
  mk2("<b>F</b>", "Markierte Zellen fett (nochmal: normal)", () => { const on = (styAt(selR.r0, selR.c0) || {}).b; setStyle({ b: on ? null : true }); });
  mk2("Ausrichtung ▾", "Text links, mittig oder rechts und oben, mittig oder unten", b => {
    const r = b.getBoundingClientRect();
    tbMenu(r.left, r.bottom + 4, [
      { icon: "⯇", label: "Links", fn: () => { setStyle({ al: "left" }); scheduleSave(); } },
      { icon: "≡", label: "Mittig", fn: () => { setStyle({ al: "center" }); scheduleSave(); } },
      { icon: "⯈", label: "Rechts", fn: () => { setStyle({ al: "right" }); scheduleSave(); } },
      "-",
      { icon: "⤒", label: "Oben", fn: () => { setStyle({ va: "top" }); scheduleSave(); } },
      { icon: "↕", label: "Vertikal mittig", fn: () => { setStyle({ va: "middle" }); scheduleSave(); } },
      { icon: "⤓", label: "Unten", fn: () => { setStyle({ va: "bottom" }); scheduleSave(); } },
      "-",
      { icon: "⌫", label: "Format der Zellen zurücksetzen", fn: () => { eachSel((r, c) => { if (sty[r]) sty[r][c] = 0; }); layout(); scheduleSave(); } }
    ]);
  });
  mergeBtn = mk2("⊞ Verbinden", "", () => {
    const m = mergeAt(selR.r0, selR.c0);
    if (isSingle()) {
      if (m && (m.rs > 1 || m.cs > 1)) { merges = merges.filter(x => x !== m); render({ r: m.r, c: m.c }); }
      return;
    }
    const { r0, c0, r1, c1 } = selR;
    merges = merges.filter(x => !(x.r >= r0 && x.r <= r1 && x.c >= c0 && x.c <= c1));
    // Inhalte der übrigen Zellen gehen nicht verloren: sie werden an die erste Zelle angehängt
    const parts = [];
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (r === r0 && c === c0) continue;
      if (plain(rows[r][c]).trim()) parts.push(rows[r][c]);
      rows[r][c] = "";
    }
    if (parts.length) rows[r0][c0] = [rows[r0][c0]].concat(parts).filter(x => plain(x).trim()).join(" ");
    merges.push({ r: r0, c: c0, rs: r1 - r0 + 1, cs: c1 - c0 + 1 });
    render({ r: r0, c: c0 });
  });
  mk2("↔ Größe ▾", "Spaltenbreite und Zeilenhöhe", b => {
    const r = b.getBoundingClientRect();
    tbMenu(r.left, r.bottom + 4, [
      { icon: "↔", label: "Alle Spalten gleich breit", fn: () => { colW = []; render(cur); scheduleSave(); } },
      { icon: "⇔", label: "Auf Seitenbreite einpassen", fn: () => { const hc = [...table.rows[0].cells].slice(1), w = hc.map(c => c.getBoundingClientRect().width), sum = w.reduce((a, b) => a + b, 0), avail = tWrap.clientWidth - 34 - hc.length; if (!sum) return; colW = w.map(x => Math.max(16, Math.floor(x * avail / sum))); render(cur); scheduleSave(); } },
      { icon: "↔", label: "Markierte Spalten: Breite automatisch", fn: () => { for (let c = selR.c0; c <= selR.c1; c++) colW[c] = null; render(cur); scheduleSave(); } },
      { icon: "↕", label: "Markierte Zeilen: Höhe automatisch", fn: () => { for (let q = selR.r0; q <= selR.r1; q++) rowH[q] = null; render(cur); scheduleSave(); } },
      { icon: "↕", label: "Markierte Zeilen gleich hoch wie die erste", fn: () => { const h = table.rows[selR.r0 + 1].getBoundingClientRect().height; for (let q = selR.r0; q <= selR.r1; q++) rowH[q] = Math.round(h); render(cur); scheduleSave(); } }
    ]);
  });
  const hint2 = document.createElement("span"); hint2.className = "small";
  hint2.textContent = "Mehrere Zellen: ziehen oder Umschalt+Klick. Breite/Höhe: Rand bei A, B, C bzw. 1, 2, 3 ziehen.";
  fbar2.appendChild(hint2);

  // Spalten/Zeilen über die Köpfe markieren und in der Größe ändern
  table.addEventListener("mousedown", e => {
    const t = e.target;
    const cellsRow = () => cellsOf();
    if (t.classList.contains("tb-rsz-c") || t.classList.contains("tb-rsz-r")) {
      e.preventDefault();
      const isCol = t.classList.contains("tb-rsz-c");
      const th = t.parentElement, idx = isCol ? [...th.parentElement.cells].indexOf(th) - 1 : [...table.rows].indexOf(th.parentElement) - 1;
      const start = isCol ? e.clientX : e.clientY;
      const tr = th.parentElement;
      const base = isCol ? th.getBoundingClientRect().width : tr.getBoundingClientRect().height;
      const cols = table.querySelectorAll("col");
      const mv = ev => {
        const v = Math.max(isCol ? 16 : 18, Math.round(base + ((isCol ? ev.clientX : ev.clientY) - start)));
        if (isCol) { colW[idx] = v; cols[idx + 1].style.width = v + "px"; } else { rowH[idx] = v; tr.style.height = v + "px"; }
      };
      const up = () => { removeEventListener("mousemove", mv); removeEventListener("mouseup", up); scheduleSave(); };
      addEventListener("mousemove", mv); addEventListener("mouseup", up);
      return;
    }
    const colh = t.closest && t.closest(".calc-colh th"), rowh = t.closest && t.closest("td.calc-rowh");
    if (colh && !colh.classList.contains("calc-rowh")) {
      e.preventDefault();
      const c = [...colh.parentElement.cells].indexOf(colh) - 1, n = cellsRow().length - 1;
      const keep = table.contains(document.activeElement) ? null : cellAt(0, c);
      if (keep) { extending = true; keep.focus(); extending = false; }
      setSel({ r: 0, c }, { r: n, c: e.shiftKey ? cur.c : c });
    } else if (rowh) {
      e.preventDefault();
      const r = [...table.rows].indexOf(rowh.parentElement) - 1, n = rows[0].length - 1;
      const keep = table.contains(document.activeElement) ? null : cellAt(r, 0);
      if (keep) { extending = true; keep.focus(); extending = false; }
      setSel({ r, c: 0 }, { r: e.shiftKey ? cur.r : r, c: n });
    }
  });
  table.addEventListener("dblclick", e => {
    const t = e.target;
    if (t.classList.contains("tb-rsz-c")) { const th = t.parentElement; colW[[...th.parentElement.cells].indexOf(th) - 1] = null; read(); render(cur); scheduleSave(); }
    if (t.classList.contains("tb-rsz-r")) { rowH[[...table.rows].indexOf(t.parentElement.parentElement) - 1] = null; read(); render(cur); scheduleSave(); }
  });

  const tWrap = document.createElement("div"); tWrap.className = "tb-wrap"; tWrap.appendChild(table);
  el.append(bar, fbar2, fbar, tWrap);
  render();
  el._rerender = recalc;
  const tid = data.tid || uid();
  el.dataset.tid = tid;
  // berechnete Werte für Diagramme
  el._values = () => { const g = grid(), val = Sheet.sheet(g); return g.map((r, ri) => r.map((t, ci) => cellsOf()[ri][ci]._f != null ? val(ri, ci) : t)); };
  el._getData = () => {
    read();
    const d = { type: "table", rows, header, tid };
    const R = rows.length, C = rows[0].length;
    const st = rows.map((_, r) => Array.from({ length: C }, (_, c) => { const x = styAt(r, c); return x ? Object.assign({}, x) : 0; }));
    if (st.some(r => r.some(Boolean))) d.sty = st;
    const mg = merges.filter(m => m.r < R && m.c < C).map(m => ({ r: m.r, c: m.c, rs: Math.min(m.rs, R - m.r), cs: Math.min(m.cs, C - m.c) })).filter(m => m.rs * m.cs > 1);
    if (mg.length) d.merges = mg;
    if (colW.slice(0, C).some(Boolean)) d.colW = Array.from({ length: C }, (_, c) => colW[c] || null);
    if (rowH.slice(0, R).some(Boolean)) d.rowH = Array.from({ length: R }, (_, r) => rowH[r] || null);
    return d;
  };
  el._focus = () => { const c = cellAt(0, 0); if (c) c.focus(); };
  return el;
}
