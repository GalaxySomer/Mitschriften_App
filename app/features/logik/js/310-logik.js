"use strict";

/* ================= Logik: Wahrheitstabellen, DNF/KNF, Vereinfachung, KV-Diagramm ================= */
const Logic = (() => {
  const KW = { AND: "and", UND: "and", OR: "or", ODER: "or", NOT: "not", NICHT: "not", XOR: "xor", NAND: "nand", NOR: "nor", XNOR: "eq" };
  const ID = /^[A-Za-zÄÖÜäöü](?:_?[0-9]+|[₀-₉]+)?/;
  function tokenize(s) {
    const t = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i], rest = s.slice(i);
      if (/\s/.test(c)) { i++; continue; }
      let m;
      if ((m = rest.match(/^(<->|<=>|↔|⇔|==|≡)/))) { t.push({ k: "eq" }); i += m[0].length; continue; }
      if ((m = rest.match(/^(->|=>|→|⇒)/))) { t.push({ k: "imp" }); i += m[0].length; continue; }
      if ((m = rest.match(/^(&&|\|\||[∧&*·⋅∨|+⊕^¬!~'’()⊼⊽01])/))) {
        const x = m[0];
        const k = { "&&": "and", "∧": "and", "&": "and", "*": "and", "·": "and", "⋅": "and", "||": "or", "∨": "or", "|": "or", "+": "or",
          "⊕": "xor", "^": "xor", "¬": "not", "!": "not", "~": "not", "'": "prime", "’": "prime", "(": "(", ")": ")", "⊼": "nand", "⊽": "nor", "0": "c0", "1": "c1" }[x];
        t.push({ k }); i += x.length; continue;
      }
      if ((m = rest.match(/^[A-Za-zÄÖÜäöü]+/)) && KW[m[0].toUpperCase()] && !/^[0-9_₀-₉]/.test(rest.slice(m[0].length))) { t.push({ k: KW[m[0].toUpperCase()] }); i += m[0].length; continue; }
      if ((m = rest.match(ID))) { t.push({ k: "id", v: m[0].replace(/[₀-₉]/g, d => "₀₁₂₃₄₅₆₇₈₉".indexOf(d)) }); i += m[0].length; continue; }
      throw new Error("Unbekanntes Zeichen „" + c + "“.");
    }
    return t;
  }
  function parse(src) {
    const t = tokenize(src);
    let p = 0;
    const peek = () => t[p], eat = k => (t[p] && t[p].k === k) ? t[p++] : null;
    function equiv() { let a = imp(); while (eat("eq")) a = { t: "eq", a, b: imp() }; return a; }
    function imp() { const a = or(); return eat("imp") ? { t: "imp", a, b: imp() } : a; }
    function or() { let a = xor(); for (;;) { if (eat("or")) a = { t: "or", a, b: xor() }; else if (eat("nor")) a = { t: "nor", a, b: xor() }; else return a; } }
    function xor() { let a = and(); while (eat("xor")) a = { t: "xor", a, b: and() }; return a; }
    const starts = x => x && ["id", "(", "not", "c0", "c1"].includes(x.k);
    function and() {
      let a = unary();
      for (;;) {
        if (eat("and")) a = { t: "and", a, b: unary() };
        else if (eat("nand")) a = { t: "nand", a, b: unary() };
        else if (starts(peek())) a = { t: "and", a, b: unary() };      // AB = A ∧ B
        else return a;
      }
    }
    function unary() { if (eat("not")) return { t: "not", a: unary() }; return postfix(); }
    function postfix() { let a = atom(); while (eat("prime")) a = { t: "not", a }; return a; }
    function atom() {
      const x = t[p++];
      if (!x) throw new Error("Der Ausdruck hört zu früh auf.");
      if (x.k === "id") return { t: "var", n: x.v };
      if (x.k === "c0" || x.k === "c1") return { t: "const", v: x.k === "c1" };
      if (x.k === "(") { const e = equiv(); if (!eat(")")) throw new Error("Da fehlt eine schließende Klammer."); return e; }
      throw new Error("An dieser Stelle erwartet: Variable, ¬ oder (");
    }
    const e = equiv();
    if (p < t.length) throw new Error(t[p].k === ")" ? "Eine Klammer zu viel." : "Ausdruck nicht vollständig verstanden.");
    return e;
  }
  function ev(n, env) {
    switch (n.t) {
      case "var": return env[n.n];
      case "const": return n.v;
      case "not": return !ev(n.a, env);
      case "and": return ev(n.a, env) && ev(n.b, env);
      case "or": return ev(n.a, env) || ev(n.b, env);
      case "xor": return ev(n.a, env) !== ev(n.b, env);
      case "nand": return !(ev(n.a, env) && ev(n.b, env));
      case "nor": return !(ev(n.a, env) || ev(n.b, env));
      case "imp": return !ev(n.a, env) || ev(n.b, env);
      case "eq": return ev(n.a, env) === ev(n.b, env);
    }
  }
  const vars = (n, set) => { if (n.t === "var") set.add(n.n); if (n.a) vars(n.a, set); if (n.b) vars(n.b, set); return set; };

  /* ---------- Ausgabe in Schreibweise ∧ ∨ ¬  oder  · + Überstrich ---------- */
  const PREC = { eq: 1, imp: 2, or: 3, nor: 3, xor: 4, and: 5, nand: 5, not: 6, var: 7, const: 7 };
  const name = v => esc(v).replace(/^([A-Za-zÄÖÜäöü])_?([0-9]+)$/, "$1<sub>$2</sub>");
  function show(n, tech, parent) {
    const SY = tech ? { and: "·", or: "+", xor: "⊕", imp: "→", eq: "↔" } : { and: "∧", or: "∨", xor: "⊕", imp: "→", eq: "↔" };
    let s;
    if (n.t === "var") return name(n.n);
    if (n.t === "const") return n.v ? "1" : "0";
    if (n.t === "not") {
      if (tech) return '<span class="ov">' + show(n.a, tech, 0) + "</span>";
      s = "¬" + show(n.a, tech, 6);
    } else if (n.t === "nand" || n.t === "nor") {
      const inner = { t: n.t === "nand" ? "and" : "or", a: n.a, b: n.b };
      return tech ? '<span class="ov">' + show(inner, tech, 0) + "</span>" : "¬(" + show(inner, tech, 0) + ")";
    } else {
      const sep = tech && n.t === "and" ? "" : " ";
      const BIN = ["and", "or", "xor", "imp", "eq"];
      const pa = c => !tech && BIN.includes(c.t) && c.t !== n.t ? -1 : null;
      s = show(n.a, tech, pa(n.a) || PREC[n.t] + (n.t === "imp" ? 1 : 0)) + sep + SY[n.t] + sep + show(n.b, tech, pa(n.b) || PREC[n.t] + (n.t === "imp" ? 0 : 1));
    }
    return PREC[n.t] < (parent || 0) || (!tech && parent === -1) ? "(" + s + ")" : s;
  }
  const key = n => show(n, false, 0);

  /* ---------- Gleichungen lesen ---------- */
  function readSystem(src) {
    const lines = src.split(/\n|;/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) throw new Error("Schreib eine Funktion, z. B. Y = (A ∧ B) ∨ ¬C");
    const defs = [];
    lines.forEach((l, k) => {
      const m = l.match(/^([A-Za-zÄÖÜäöü](?:_?[0-9]+)?)\s*=(?![=>])(.*)$/);
      const nm = m ? m[1] : lines.length > 1 ? "Y" + (k + 1) : "Y";
      const ex = parse(m ? m[2] : l);
      if (defs.some(d => d.name === nm)) throw new Error(nm + " ist doppelt festgelegt.");
      defs.push({ name: nm, ex });
    });
    const defined = new Set(defs.map(d => d.name));
    const ins = new Set();
    defs.forEach(d => vars(d.ex, new Set()).forEach(v => { if (!defined.has(v)) ins.add(v); }));
    // Verweis auf spätere Gleichungen ist nicht erlaubt (Reihenfolge = Rechenreihenfolge)
    defs.forEach((d, k) => vars(d.ex, new Set()).forEach(v => { const j = defs.findIndex(x => x.name === v); if (j >= k) throw new Error(d.name + " benutzt " + v + ", das erst später (oder in sich selbst) festgelegt wird."); }));
    const used = new Set();
    defs.forEach(d => vars(d.ex, new Set()).forEach(v => used.add(v)));
    const inputs = [...ins].sort((a, b) => a.localeCompare(b, "de", { numeric: true }));
    return { defs, inputs, finals: defs.filter(d => !used.has(d.name)).map(d => d.name) };
  }

  /* ---------- Quine-McCluskey ---------- */
  function minimize(ones, n) {
    if (!ones.length) return [];
    if (ones.length === 2 ** n) return [{ mask: 0, val: 0 }];
    let groups = ones.map(m => ({ val: m, mask: 0, used: false }));
    const primes = [];
    const seen = new Set();
    while (groups.length) {
      const next = [], nk = new Set();
      for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
        const a = groups[i], b = groups[j];
        if (a.mask !== b.mask) continue;
        const d = a.val ^ b.val;
        if (d && !(d & (d - 1))) {
          a.used = b.used = true;
          const c = { val: a.val & ~d, mask: a.mask | d, used: false };
          const k = c.val + ":" + c.mask;
          if (!nk.has(k)) { nk.add(k); next.push(c); }
        }
      }
      groups.forEach(g => { const k = g.val + ":" + g.mask; if (!g.used && !seen.has(k)) { seen.add(k); primes.push(g); } });
      groups = next;
    }
    const covers = (p, m) => (m & ~p.mask) === p.val;
    const lits = p => n - popc(p.mask);
    // wesentliche Primimplikanten, danach kleinste Überdeckung
    let rest = ones.slice(), chosen = [];
    for (;;) {
      const ess = rest.map(m => primes.filter(p => covers(p, m))).filter(c => c.length === 1).map(c => c[0]);
      const add = [...new Set(ess)].filter(p => !chosen.includes(p));
      if (!add.length) break;
      chosen.push(...add);
      rest = rest.filter(m => !chosen.some(p => covers(p, m)));
    }
    if (rest.length) {
      const cand = primes.filter(p => !chosen.includes(p) && rest.some(m => covers(p, m)));
      let best = null;
      if (cand.length <= 16) {
        for (let s = 1; s < 1 << cand.length; s++) {
          const set = cand.filter((_, i) => s & (1 << i));
          if (best && (set.length > best.length || (set.length === best.length && set.reduce((a, p) => a + lits(p), 0) >= best.reduce((a, p) => a + lits(p), 0)))) continue;
          if (rest.every(m => set.some(p => covers(p, m)))) best = set;
        }
      } else {
        best = [];
        let r = rest.slice();
        while (r.length) {
          const p = cand.reduce((x, y) => (r.filter(m => covers(y, m)).length > r.filter(m => covers(x, m)).length ? y : x));
          best.push(p); r = r.filter(m => !covers(p, m));
        }
      }
      chosen.push(...best);
    }
    return chosen.sort((a, b) => lits(a) - lits(b) || a.val - b.val);
  }
  const popc = x => { let c = 0; while (x) { c += x & 1; x >>= 1; } return c; };

  function termHtml(p, ins, tech, conj) {
    const n = ins.length, parts = [];
    ins.forEach((v, i) => {
      const bit = 1 << (n - 1 - i);
      if (p.mask & bit) return;
      const pos = conj ? !(p.val & bit) : !!(p.val & bit);
      parts.push(pos ? name(v) : tech ? '<span class="ov">' + name(v) + "</span>" : "¬" + name(v));
    });
    if (!parts.length) return conj ? "0" : "1";
    return parts.join(conj ? (tech ? " + " : " ∨ ") : (tech ? "·" : " ∧ "));
  }

  /* ---------- Block ---------- */
  const COLORS = ["#e8590c", "#1c7ed6", "#2b8a3e", "#ae3ec9", "#f59f00", "#0c8599", "#c2255c", "#5c940d"];
  const GRAY = k => k === 1 ? [0, 1] : k === 2 ? [0, 1, 3, 2] : [0];
  function kvHtml(vals, ins, cover, outName) {
    const n = ins.length;
    if (n < 2 || n > 4) return '<div class="rw-note">KV-Diagramm gibt es hier für 2 bis 4 Eingänge.</div>';
    const rv = Math.floor(n / 2), cv = n - rv;
    const rows = GRAY(rv), cols = GRAY(cv);
    const bits = (x, k) => x.toString(2).padStart(k, "0");
    let h = '<table class="kv"><tr><th class="kv-corner"><span class="kv-r">' + ins.slice(0, rv).map(name).join("") + '</span><span class="kv-c">' + ins.slice(rv).map(name).join("") + "</span></th>" +
      cols.map(c => "<th>" + bits(c, cv) + "</th>").join("") + "</tr>";
    rows.forEach(r => {
      h += "<tr><th>" + bits(r, rv) + "</th>";
      cols.forEach(c => {
        const m = (r << cv) | c;
        const dots = cover.map((p, k) => (m & ~p.mask) === p.val && vals[m] ? '<i style="background:' + COLORS[k % COLORS.length] + '"></i>' : "").join("");
        h += '<td class="' + (vals[m] ? "one" : "") + '">' + (vals[m] ? 1 : 0) + (dots ? '<span class="kv-dots">' + dots + "</span>" : "") + '<span class="kv-m">' + m + "</span></td>";
      });
      h += "</tr>";
    });
    return '<div class="kv-wrap"><div class="rw-title">KV-Diagramm für ' + name(outName) + "</div>" + h + "</table></div>";
  }

  function render(state, view, onToggle) {
    const tech = state.notation === "tech";
    let ins, cols = [], outs = [], defs = [], eqHtml = "";
    if (state.mode === "manual") {
      ins = state.vars.split(/[\s,;]+/).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i);
      if (!ins.length) throw new Error("Trag die Eingänge ein, z. B. A B C");
      if (ins.length > 6) throw new Error("Höchstens 6 Eingänge.");
      if (ins.some(v => !/^[A-Za-zÄÖÜäöü](_?[0-9]+)?$/.test(v))) throw new Error("Eingänge sind einzelne Buchstaben, auch mit Zahl (A, B, X1).");
      const N = 2 ** ins.length;
      if (!Array.isArray(state.vals) || state.vals.length !== N) state.vals = Array.from({ length: N }, (_, i) => (state.vals && state.vals[i]) || 0);
      outs = [{ name: state.out || "Y", vals: state.vals.map(Boolean), manual: true }];
    } else {
      const sys = readSystem(state.src);
      ins = sys.inputs;
      if (ins.length > 6) throw new Error("Höchstens 6 Eingänge (" + ins.join(", ") + ").");
      defs = sys.defs;
      const N = 2 ** ins.length;
      const envs = Array.from({ length: N }, (_, r) => { const e = {}; ins.forEach((v, i) => { e[v] = !!(r & (1 << (ins.length - 1 - i))); }); return e; });
      // Zwischenschritte: Teilausdrücke jeder Gleichung
      const seen = new Set(ins);
      defs.forEach(d => {
        if (state.steps) (function walk(n, root) {
          if (n.a) walk(n.a); if (n.b) walk(n.b);
          if (root || n.t === "var" || n.t === "const") return;
          const k = key(n);
          if (seen.has(k)) return;
          seen.add(k);
          cols.push({ head: show(n, tech, 0), n });
        })(d.ex, true);
        cols.push({ head: name(d.name), n: d.ex, def: d.name, out: sys.finals.includes(d.name) });
        seen.add(d.name);
      });
      envs.forEach(e => cols.forEach(c => { const v = ev(c.n, e); (c.vals = c.vals || []).push(v); if (c.def) e[c.def] = v; }));
      outs = cols.filter(c => c.out).map(c => ({ name: c.def, vals: c.vals }));
      eqHtml = '<div class="lg-eqs">' + defs.map(d => "<div>" + name(d.name) + " = " + show(d.ex, tech, 0) + "</div>").join("") + "</div>";
    }
    const N = 2 ** ins.length;
    let h = eqHtml + '<table class="lg-table"><tr>' + ins.map(v => "<th>" + name(v) + "</th>").join("");
    const mid = cols.filter(c => !c.out);
    if (state.mode === "manual") h += '<th class="lg-out">' + name(outs[0].name) + "</th>";
    else h += mid.map((c, i) => '<th class="lg-mid' + (i ? "" : " lg-sep") + '">' + (c.def ? name(c.def) : c.head) + "</th>").join("") + outs.map((o, i) => '<th class="lg-out' + (i ? "" : " lg-sep") + '">' + name(o.name) + "</th>").join("");
    h += "</tr>";
    for (let r = 0; r < N; r++) {
      h += "<tr>" + ins.map((_, i) => "<td>" + ((r >> (ins.length - 1 - i)) & 1) + "</td>").join("");
      if (state.mode === "manual") h += '<td class="lg-out lg-sep lg-click" data-r="' + r + '">' + (outs[0].vals[r] ? 1 : 0) + "</td>";
      else h += mid.map((c, i) => '<td class="lg-mid' + (i ? "" : " lg-sep") + '">' + (c.vals[r] ? 1 : 0) + "</td>").join("") + outs.map((o, i) => '<td class="lg-out' + (i ? "" : " lg-sep") + '">' + (o.vals[r] ? 1 : 0) + "</td>").join("");
      h += "</tr>";
    }
    h += "</table>";
    let res = "";
    outs.forEach(o => {
      const ones = [], zeros = [];
      o.vals.forEach((v, m) => (v ? ones : zeros).push(m));
      const full = m => ({ val: m, mask: 0 });
      const lines = [];
      if (state.nf) {
        const dnf = ones.length ? ones.map(m => (ones.length > 1 ? "(" : "") + termHtml(full(m), ins, tech, false) + (ones.length > 1 ? ")" : "")).join(tech ? " + " : " ∨ ") : "0";
        const knf = zeros.length ? zeros.map(m => (zeros.length > 1 ? "(" : "") + termHtml(full(m), ins, tech, true) + (zeros.length > 1 ? ")" : "")).join(tech ? " · " : " ∧ ") : "1";
        lines.push('<div><span class="lg-lbl">DNF</span> ' + name(o.name) + " = " + dnf + ' <span class="small">(Minterme: Zeilen mit 1)</span></div>');
        lines.push('<div><span class="lg-lbl">KNF</span> ' + name(o.name) + " = " + knf + ' <span class="small">(Maxterme: Zeilen mit 0)</span></div>');
      }
      const cover = minimize(ones, ins.length);
      if (state.min) {
        const par = (p, h) => !tech && cover.length > 1 && /∧/.test(h) ? "(" + h + ")" : h;
        const s = cover.length ? cover.map((p, k) => '<span class="lg-term" style="--c:' + COLORS[k % COLORS.length] + '">' + par(p, termHtml(p, ins, tech, false)) + "</span>").join(tech ? " + " : " ∨ ") : "0";
        lines.push('<div><span class="lg-lbl">Minimal</span> ' + name(o.name) + " = " + s + "</div>");
      }
      if (lines.length) res += '<div class="lg-res">' + lines.join("") + "</div>";
      if (state.kv) res += kvHtml(o.vals, ins, state.min ? cover : [], o.name);
    });
    view.innerHTML = h + res;
    if (onToggle) view.querySelectorAll(".lg-click").forEach(td => td.onclick = () => onToggle(+td.dataset.r));
  }

  return { render, parse, readSystem, minimize, show };
})();

function makeLogicBlock(data) {
  const el = blockShell("logic-block", "Logiktabelle");
  const st = Object.assign({ mode: "formula", src: "", vars: "A B C", out: "Y", vals: null, notation: "alg", steps: true, nf: true, min: true, kv: true }, data.logic || {});
  if (data.logic && data.logic.vals) st.vals = data.logic.vals.slice();
  const edit = document.createElement("div");
  edit.className = "lg-edit";
  edit.innerHTML =
    '<div class="lg-bar">' +
      '<select data-k="mode"><option value="formula">aus Funktionsgleichung</option><option value="manual">Ausgang von Hand</option></select>' +
      '<select data-k="notation"><option value="alg">∧ ∨ ¬</option><option value="tech">· + Überstrich</option></select>' +
      '<label><input type="checkbox" data-k="steps"> Zwischenschritte</label>' +
      '<label><input type="checkbox" data-k="nf"> DNF/KNF</label>' +
      '<label><input type="checkbox" data-k="min"> vereinfacht</label>' +
      '<label><input type="checkbox" data-k="kv"> KV-Diagramm</label>' +
    "</div>" +
    '<div class="lg-formula"><div class="lg-syms"></div><textarea rows="2" spellcheck="false" placeholder="z. B.  Z = (¬A ∧ B) ∨ (A ∧ ¬B)   –   mehrere Gleichungen in eigene Zeilen"></textarea>' +
      '<div class="small">Schreibweisen: ∧ & · AND (oder einfach AB), ∨ | + OR, ¬ ! ~ NOT oder A\', ⊕ XOR, NAND, NOR, → und ↔. Hilfsgrößen wie X1 = ¬A in eigene Zeilen schreiben.</div></div>' +
    '<div class="lg-manual"><label class="small">Eingänge <input data-k="vars" placeholder="A B C"></label> <label class="small">Ausgang <input data-k="out" style="width:60px"></label>' +
      '<span class="small"> Klick auf eine Zelle im Ausgang schaltet zwischen 0 und 1.</span></div>' +
    '<div class="lg-err"></div>';
  const ta = edit.querySelector("textarea");
  ta.value = st.src;
  const syms = edit.querySelector(".lg-syms");
  ["∧", "∨", "¬", "⊕", "→", "↔", "(", ")"].forEach(s => {
    const b = document.createElement("button");
    b.textContent = s;
    b.addEventListener("mousedown", e => e.preventDefault());
    b.onclick = () => { ta.focus(); document.execCommand("insertText", false, s); };
    syms.appendChild(b);
  });
  const view = document.createElement("div");
  view.className = "lg-view";
  const err = edit.querySelector(".lg-err");
  function sync() {
    edit.querySelectorAll("[data-k]").forEach(x => { if (x.type === "checkbox") x.checked = !!st[x.dataset.k]; else x.value = st[x.dataset.k] || ""; });
    el.classList.toggle("lg-is-manual", st.mode === "manual");
  }
  function update() {
    err.textContent = "";
    try {
      Logic.render(st, view, st.mode === "manual" ? r => { st.vals[r] = st.vals[r] ? 0 : 1; update(); scheduleSave(); } : null);
    } catch (e) {
      err.textContent = e.message;
      if (!view.innerHTML) view.innerHTML = '<div class="lg-empty">Wahrheitstabelle – klicken und Funktion eingeben</div>';
    }
    if (typeof drawPageMarks === "function") requestAnimationFrame(() => { try { drawPageMarks(); } catch (e) {} });
  }
  edit.addEventListener("input", e => {
    const x = e.target;
    if (x === ta) st.src = ta.value;
    else if (x.dataset.k) st[x.dataset.k] = x.type === "checkbox" ? x.checked : x.value;
    sync(); update(); scheduleSave();
  });
  edit.addEventListener("change", e => { const x = e.target; if (x.tagName === "SELECT") { st[x.dataset.k] = x.value; sync(); update(); scheduleSave(); } });
  view.addEventListener("click", e => { if (!e.target.closest(".lg-click")) { el.classList.add("editing"); if (st.mode === "formula") ta.focus(); } });
  onBlur(el, () => el.classList.remove("editing"));
  el.append(edit, view);
  sync(); update();
  if (!st.src && st.mode === "formula") view.innerHTML = '<div class="lg-empty">Wahrheitstabelle – klicken und Funktion eingeben</div>';
  el._getData = () => ({ type: "logic", logic: { mode: st.mode, src: st.src, vars: st.vars, out: st.out, vals: st.vals, notation: st.notation, steps: st.steps, nf: st.nf, min: st.min, kv: st.kv } });
  el._focus = () => { el.classList.add("editing"); (st.mode === "formula" ? ta : edit.querySelector("[data-k=vars]")).focus(); };
  return el;
}
