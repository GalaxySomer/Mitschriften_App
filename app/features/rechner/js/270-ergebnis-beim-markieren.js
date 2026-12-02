"use strict";

/* ---------- Ergebnis beim Markieren: Rechnungen, Gleichungen, Festkomma (Qm.n), Binär/Hex ---------- */
const QuickCalc = (() => {
  const KEY = "mitschriften-quickcalc";
  let on = lsGet(KEY) !== "0", pop = null, timer = null, lastTxt = "", lastRange = null;
  const de = v => Calc.format(v);
  const sup = n => String(n).replace(/-/g, "⁻").replace(/\d/g, d => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]);
  const bitsOf = (n, w) => { const m = BigInt(1) << BigInt(w); let x = BigInt(n); if (x < 0) x += m; return x.toString(2).padStart(w, "0"); };
  const inv = s => s.replace(/[01]/g, b => b === "0" ? "1" : "0");
  const num = s => { s = String(s).trim().replace(/−/g, "-").replace(/\s/g, ""); if (!/^[-+]?(\d+([.,]\d+)?|[.,]\d+)$/.test(s)) return NaN; return Number(s.replace(",", ".")); };
  const signedOf = bits => { const n = parseInt(bits, 2); return bits[0] === "1" ? n - 2 ** bits.length : n; };

  // Qm.n: m Vorkommabits (inkl. Vorzeichen), n Nachkommabits, Zweierkomplement mit m+n Bits
  function qformat(t) {
    const q = t.match(/\bQ\s*(\d{1,2})\s*[.,]\s*(\d{1,2})\b/i);
    if (!q) return null;
    const m = +q[1], n = +q[2], w = m + n;
    if (w < 2 || w > 52) return null;
    const rest = (t.slice(0, q.index) + " " + t.slice(q.index + q[0].length)).replace(/(=|->|→|=>)\s*$/, "").replace(/^[\s:]+|[\s:]+$/g, "").replace(/\s+/g, " ");
    const name = "Q" + m + "." + n;
    const [opnd, claim] = rest.split(/=|->|→|=>/).map(x => (x || "").trim());
    const bitsTxt = opnd.replace(/\s/g, "");
    const check = (r, lines) => {
      if (!claim) return r;
      const c = claim.replace(/\s/g, ""), ok = /^[01]+$/.test(c) && /^[01]+$/.test(r.res) ? c === r.res : Math.abs(num(c) - num(r.res.replace("−", "-"))) < 1e-12;
      lines.push(ok ? "Dein Ergebnis " + claim + " stimmt ✓" : "Dein Ergebnis " + claim + " stimmt nicht ✗");
      if (!ok) r.err = true;
      return r;
    };
    if (/^[01]+$/.test(bitsTxt) && (bitsTxt.length === w || bitsTxt.length > 3)) {
      const k = signedOf(bitsTxt), v = k / 2 ** n;
      const lines = [bitsTxt + " als Ganzzahl (Zweierkomplement" + (bitsTxt[0] === "1" ? ", negativ" : "") + "): " + de(k), de(k) + " / 2" + sup(n) + " = " + de(v)];
      if (bitsTxt.length !== w) lines.push("Hinweis: " + name + " hat " + w + " Bits, markiert sind " + bitsTxt.length + ".");
      return check({ head: name + " → Dezimal", res: de(v), lines }, lines);
    }
    const v = num(opnd);
    if (!isFinite(v)) return null;
    const scaled = v * 2 ** n, k = Math.round(scaled), min = -(2 ** (w - 1)), max = 2 ** (w - 1) - 1;
    const lines = [de(v) + " · 2" + sup(n) + " = " + de(scaled) + (k !== scaled ? " → gerundet " + de(k) : "")];
    if (k < min || k > max) return { head: name + " ← Dezimal", res: "nicht darstellbar", lines: lines.concat(["Bereich von " + name + ": " + de(min / 2 ** n) + " bis " + de(max / 2 ** n)]), err: true };
    const bits = bitsOf(k, w);
    if (k < 0) {
      const pos = bitsOf(-k, w);
      lines.push(de(-k) + " = " + pos, "NOT = " + inv(pos), "+1 = " + bits);
    } else lines.push(de(k) + " = " + bits);
    if (k !== scaled) lines.push("Nicht exakt darstellbar: gespeichert wird " + de(k / 2 ** n) + " (Fehler " + de(Math.abs(k / 2 ** n - v)) + ")");
    return check({ head: name + " ← Dezimal", res: bits, lines }, lines);
  }
  // NOT / Zweierkomplement / reine Binär- oder Hexzahl
  function bitwise(t) {
    let m = t.match(/^(?:NOT|~|¬)\s*\(?\s*([01][01\s]*)\)?$/i);
    if (m) { const b = m[1].replace(/\s/g, ""); return { head: "NOT", res: inv(b), lines: [b + " → " + inv(b)] }; }
    m = t.match(/^(?:2K|zweierkomplement|2er-?komplement)\s*(?:von)?\s*\(?\s*([01][01\s]*)\)?$/i);
    if (m) {
      const b = m[1].replace(/\s/g, ""), w = b.length, r = bitsOf(-parseInt(b, 2), w);
      return { head: "Zweierkomplement", res: r, lines: ["NOT = " + inv(b), "+1 = " + r] };
    }
    m = t.match(/^(?:0b)?([01]{4,}(?:\s[01]{4})*)$/i);
    if (m && !/^0x/i.test(t)) {
      const b = m[1].replace(/\s/g, ""), u = parseInt(b, 2);
      const lines = ["vorzeichenlos: " + u, "Hex: " + u.toString(16).toUpperCase()];
      if (b[0] === "1") lines.splice(1, 0, "Zweierkomplement (" + b.length + " Bit): " + signedOf(b));
      return { head: "Binär → Dezimal", res: String(u), lines };
    }
    m = t.match(/^(?:0x([0-9a-f]+)|([0-9a-f]+)h|([0-9a-f]*[a-f][0-9a-f]*)\s*\(?16\)?)$/i);
    if (m) {
      const hx = m[1] || m[2] || m[3], u = parseInt(hx, 16);
      return { head: "Hex → Dezimal", res: String(u), lines: ["Binär: " + u.toString(2)] };
    }
    return null;
  }
  function calc(t) {
    let s = t.replace(/\s*=\s*\??\s*$/, "").trim();
    if (!s || !/[-+*/^:·×÷√!()]|\b(sqrt|sin|cos|tan|ln|log|lg|exp|abs|mod)\b/i.test(s.replace(/^[-−]/, ""))) return null;
    if (/[a-df-oq-z]/i.test(s.replace(/\b(sqrt|cbrt|sin|cos|tan|asin|acos|atan|ln|log2|log|lg|exp|abs|round|floor|ceil|mod|pi|e)\b/gi, ""))) return null;
    try {
      const v = Calc.evaluate(s);
      if (!isFinite(v)) return null;
      return { head: "Rechnung", res: de(v), lines: [] };
    } catch (e) { return null; }
  }
  function equation(t) {
    if ((t.match(/=/g) || []).length !== 1) return null;
    const [L, R] = t.split("=").map(x => x.trim());
    if (!L || !R) return null;
    const vars = Algebra.variables(t);
    if (/^[A-ZÄÖÜ]{2,}$/.test(L) || /^[+-]\d*$/.test(L)) return null;
    const bin = s => /^(0b)?[01]{4,}$/i.test(s.replace(/\s/g, ""));
    if (bin(L) && !bin(R) && isFinite(num(R)) || bin(R) && !bin(L) && isFinite(num(L))) {
      const b = (bin(L) ? L : R).replace(/\s|0b/gi, ""), want = num(bin(L) ? R : L), u = parseInt(b, 2), s = signedOf(b);
      const ok = u === want || s === want;
      return { head: "Binär nachgerechnet", res: ok ? "stimmt ✓" : "falsch ✗", lines: [b + " = " + u + (b[0] === "1" ? " (im Zweierkomplement " + s + ")" : "")], err: !ok };
    }
    if (!vars.length) {
      // Zahlengleichung: nachrechnen
      try {
        const a = Calc.evaluate(L), b = Calc.evaluate(R);
        const ok = Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
        return { head: "Nachgerechnet", res: ok ? "stimmt ✓" : "falsch ✗", lines: ok ? [de(a) + " = " + de(b)] : ["links " + de(a) + ", rechts " + de(b)], err: !ok };
      } catch (e) { return null; }
    }
    if (t.length > 120) return null;
    const left = L.trim();
    const x = vars.includes("x") ? "x" : vars.find(v => v !== left) || vars[0];
    try {
      const h = Algebra.render(Algebra.solve(t, x));
      const box = document.createElement("div"); box.innerHTML = h;
      const r = box.querySelector(".eq-result");
      if (!r) return null;
      const note = box.querySelector(".rw-note");
      const plain = r.cloneNode(true);
      plain.querySelectorAll("sub").forEach(s => s.replaceWith(s.textContent.replace(/\d/g, d => "₀₁₂₃₄₅₆₇₈₉"[d])));
      plain.querySelectorAll("sup").forEach(s => s.replaceWith(sup(s.textContent)));
      const wrapP = s => /[\s+\-−·/]/.test(s.trim()) ? "(" + s.trim() + ")" : s.trim();
      [...plain.querySelectorAll(".fr")].reverse().forEach(f => { const [u, d] = f.children; if (u && d) f.replaceWith(wrapP(u.textContent) + "/" + wrapP(d.textContent)); });
      [...plain.querySelectorAll(".sq")].reverse().forEach(q => q.replaceWith("√(" + q.textContent.replace(/^√/, "") + ")"));
      return { head: "Gleichung nach " + x, resHtml: r.innerHTML, res: plain.textContent.replace(/\u00a0\s*\u00a0/g, "; ").replace(/\s+/g, " ").replace(/ ;/g, ";").trim(), lines: note && /Bedingung/.test(note.textContent) ? [note.textContent] : [] };
    } catch (e) { return null; }
  }
  function analyse(raw) {
    const t = String(raw || "").replace(/ /g, " ").replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
    if (!t || t.length > 160 || !/[\d²³]/.test(t)) return null;
    return qformat(t) || bitwise(t) || equation(t) || calc(t);
  }

  /* ---------- Anzeige ---------- */
  function hide() { if (pop) pop.hidden = true; lastTxt = ""; }
  function build() {
    pop = document.createElement("div"); pop.className = "qc-pop"; pop.hidden = true;
    pop.innerHTML = "<div class='qc-top'><span class='qc-head'></span><span class='qc-sp'></span><button class='qc-copy' title='Ergebnis kopieren'>⧉</button><button class='qc-ins' title='Ergebnis hinter der Markierung einfügen'>↳</button><button class='qc-x' title='Schließen (Esc)'>✕</button></div><div class='qc-res'></div><div class='qc-lines'></div>";
    pop.addEventListener("mousedown", e => e.preventDefault());
    pop.querySelector(".qc-x").onclick = hide;
    pop.querySelector(".qc-copy").onclick = () => { try { navigator.clipboard.writeText(pop._r.res); } catch (e) {} flash(pop.querySelector(".qc-copy")); };
    pop.querySelector(".qc-ins").onclick = () => insert();
    document.body.appendChild(pop);
  }
  const flash = b => { b.textContent = "✓"; setTimeout(() => b.textContent = b.classList.contains("qc-copy") ? "⧉" : "↳", 900); };
  function insert() {
    const r = pop._r, rg = lastRange;
    if (!r || !rg) return;
    const ed = (rg.endContainer.nodeType === 1 ? rg.endContainer : rg.endContainer.parentElement).closest("[contenteditable=true]");
    if (!ed) return;
    const sel = getSelection();
    const end = rg.cloneRange(); end.collapse(false);
    sel.removeAllRanges(); sel.addRange(end);
    const txt = /^(=|stimmt|falsch)/.test(r.res) ? " " + r.res : r.head.startsWith("Gleichung") ? " ⇒ " + r.res : " = " + r.res;
    document.execCommand("insertText", false, txt);
    hide();
  }
  function show(r, rect) {
    if (!pop) build();
    pop._r = r;
    pop.classList.toggle("err", !!r.err);
    pop.querySelector(".qc-head").textContent = r.head;
    const res = pop.querySelector(".qc-res");
    if (r.resHtml) res.innerHTML = r.resHtml; else res.textContent = (/^(stimmt|falsch|nicht)/.test(r.res) || r.head.startsWith("Q") || r.head === "NOT" || r.head === "Zweierkomplement" ? "" : "= ") + r.res;
    const ls = pop.querySelector(".qc-lines"); ls.innerHTML = "";
    r.lines.forEach(l => { const d = document.createElement("div"); d.textContent = l; ls.appendChild(d); });
    const ed = lastRange && (lastRange.endContainer.nodeType === 1 ? lastRange.endContainer : lastRange.endContainer.parentElement).closest("[contenteditable=true]");
    pop.querySelector(".qc-ins").hidden = !ed || !!r.err;
    pop.hidden = false;
    const w = pop.offsetWidth, h = pop.offsetHeight;
    // bevorzugt rechts neben der Markierung, damit Text und Formatleiste frei bleiben; sonst darüber oder darunter
    let left = rect.right + 12, top = rect.top + rect.height / 2 - 18;
    if (left + w > innerWidth - 6) {
      left = rect.left + rect.width / 2 - w / 2;
      top = rect.top - h - 8;
      if (top < 56) top = rect.bottom + 8;
    }
    pop.style.top = Math.max(4, Math.min(innerHeight - h - 4, top)) + "px";
    pop.style.left = Math.max(6, Math.min(innerWidth - w - 6, left)) + "px";
  }
  function check() {
    if (!on) return hide();
    const sel = getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return hide();
    const rg = sel.getRangeAt(0);
    const host = rg.commonAncestorContainer.nodeType === 1 ? rg.commonAncestorContainer : rg.commonAncestorContainer.parentElement;
    if (!host || host.closest("input, textarea, .code-block, .fwin, .qc-pop, #appbar, #sidebar, .cm-editor") || !host.closest("#main, #split, #lex, #glex")) return hide();
    const txt = sel.toString();
    if (txt === lastTxt && pop && !pop.hidden) return;
    const r = analyse(txt);
    if (!r) return hide();
    lastTxt = txt; lastRange = rg.cloneRange();
    const rects = rg.getClientRects(), rect = rects.length ? rects[rects.length - 1] : rg.getBoundingClientRect();
    show(r, rect);
  }
  document.addEventListener("selectionchange", () => { clearTimeout(timer); timer = setTimeout(check, 220); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && pop && !pop.hidden) hide(); });
  document.addEventListener("scroll", () => { if (pop && !pop.hidden && lastRange) { const rs = lastRange.getClientRects(), r = rs[rs.length - 1]; if (!r || r.bottom < 0 || r.top > innerHeight) hide(); else show(pop._r, r); } }, true);
  function setOn(v) { on = v; lsSet(KEY, v ? "1" : "0"); const s = document.getElementById("btnQuickState"); if (s) s.textContent = v ? "an ✓" : "aus"; if (!v) hide(); }
  setTimeout(() => setOn(on), 0);
  const btn = document.getElementById("btnQuick"); if (btn) btn.onclick = () => setOn(!on);
  return { analyse, setOn, on: () => on };
})();
