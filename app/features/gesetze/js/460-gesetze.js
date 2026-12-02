"use strict";

/* ================= Gesetze: GG, VwVfG, weitere Bundesgesetze, Europarecht ================= */
const Gesetze = (() => {
  const $ = id => document.getElementById(id);
  const META_FILE = [".mitschriften-gesetze.json"];
  const lawFile = id => [".mitschriften-gesetz-" + id + ".json"];
  const MIRROR = "https://raw.githubusercontent.com/QuantLaw/gesetze-im-internet/data/data/";
  const MIRROR_API = "https://api.github.com/repos/QuantLaw/gesetze-im-internet/contents/data/items/";
  const BUILTIN = [
    { id: "gg", abk: "GG", name: "Grundgesetz", kind: "de", slug: "gg", embed: "lawdata-gg" },
    { id: "vwvfg", abk: "VwVfG", name: "Verwaltungsverfahrensgesetz", kind: "de", slug: "vwvfg", embed: "lawdata-vwvfg" },
    { id: "bgb", abk: "BGB", name: "Bürgerliches Gesetzbuch", kind: "de", slug: "bgb", embed: "lawdata-bgb" },
    { id: "bbg", abk: "BBG", name: "Bundesbeamtengesetz", kind: "de", slug: "bbg_2009", embed: "lawdata-bbg" },
    { id: "euv", abk: "EUV", name: "Vertrag über die Europäische Union", kind: "eu", celex: "12016M/TXT" },
    { id: "aeuv", abk: "AEUV", name: "Vertrag über die Arbeitsweise der Europäischen Union", kind: "eu", celex: "12016E/TXT" },
    { id: "grch", abk: "GRCh", name: "Charta der Grundrechte der Europäischen Union", kind: "eu", celex: "12016P/TXT", embed: "lawdata-grch", fmt: "eu" }
  ];
  const eurlex = celex => "https://eur-lex.europa.eu/legal-content/DE/TXT/HTML/?uri=CELEX:" + celex;
  let meta = null, metaLoading = null, metaT = 0;
  const cache = {};          // id -> Gesetz (geladen) oder null (nicht vorhanden)
  let filter = "all", view = { t: "home" }, shown = [], sel = 0, toc = null;
  const panel = $("glex"), body = $("glexBody"), q = $("glexQ");

  /* ---------- Einstellungen und eigene Schlagwörter ---------- */
  async function loadMeta() {
    if (meta) return meta;
    if (!metaLoading) metaLoading = (async () => {
      try { meta = JSON.parse(await readText(META_FILE)); } catch (e) { meta = {}; }
      if (!Array.isArray(meta.laws)) meta.laws = [];
      if (!meta.tags || typeof meta.tags !== "object") meta.tags = {};
      return meta;
    })();
    return metaLoading;
  }
  function saveMeta() {
    clearTimeout(metaT);
    metaT = setTimeout(() => writeFile(META_FILE, JSON.stringify({ app: "mitschriften-gesetze", version: 1, laws: meta.laws, tags: meta.tags, ann: meta.ann || {} })).catch(e => flash("Speichern fehlgeschlagen: " + e.message)), 200);
  }
  const allLaws = () => BUILTIN.concat((meta ? meta.laws : []).filter(l => !BUILTIN.some(b => b.id === l.id)));
  const lawInfo = id => allLaws().find(l => l.id === id);

  /* ---------- Einlesen: XML von gesetze-im-internet.de ---------- */
  const ws = s => String(s || "").replace(/\s+/g, " ").trim();
  function xmlToHtml(node) {
    let out = "";
    node.childNodes.forEach(n => {
      if (n.nodeType === 3) { out += esc(n.nodeValue); return; }
      if (n.nodeType !== 1) return;
      const t = n.nodeName.toUpperCase(), inner = () => xmlToHtml(n);
      switch (t) {
        case "P": out += '<div class="gx-p">' + inner() + "</div>"; break;
        case "BR": out += "<br>"; break;
        case "DL": {
          let items = "", dt = "";
          n.childNodes.forEach(c => {
            if (c.nodeType !== 1) return;
            const ct = c.nodeName.toUpperCase();
            if (ct === "DT") dt = ws(c.textContent);
            else if (ct === "DD") { items += '<div class="gx-li"><span class="gx-dt">' + esc(dt) + '</span><div class="gx-dd">' + xmlToHtml(c) + "</div></div>"; dt = ""; }
          });
          out += '<div class="gx-dl">' + items + "</div>"; break;
        }
        case "LA": case "NOINDEX": case "CONTENT": case "TBODY": case "TGROUP": out += inner(); break;
        case "SP": out += '<span class="gx-sp">' + inner() + "</span>"; break;
        case "B": out += "<b>" + inner() + "</b>"; break;
        case "I": out += "<i>" + inner() + "</i>"; break;
        case "U": out += "<u>" + inner() + "</u>"; break;
        case "SUP": out += "<sup>" + inner() + "</sup>"; break;
        case "SUB": out += "<sub>" + inner() + "</sub>"; break;
        case "TABLE": out += '<table class="gx-tab">' + inner() + "</table>"; break;
        case "ROW": out += "<tr>" + inner() + "</tr>"; break;
        case "ENTRY": out += "<td>" + inner() + "</td>"; break;
        case "PRE": out += "<pre>" + esc(n.textContent) + "</pre>"; break;
        case "COLSPEC": case "FNR": case "IMG": break;
        default: out += inner();
      }
    });
    return out;
  }
  // Nummer aus „§ 35a“, „Art 20“, „Artikel 3“
  function numOf(bez) { const m = String(bez).match(/^(?:§+|Art(?:ikel|\.)?)\s*(\d+[a-z]?)\b/i); return m ? m[1].toLowerCase() : ""; }
  function unitOf(bez) { return /^§/.test(bez) ? "§" : /^Art/i.test(bez) ? "Art." : ""; }
  function niceBez(bez) { return ws(bez).replace(/^Art\.?\s+/, "Art. ").replace(/^Artikel\s+/, "Art. "); }
  // Absätze: jedes <p> der amtlichen Fassung ist ein Absatz, „(1)“ gibt die Nummer
  function splitAbs(html) {
    const d = document.createElement("div"); d.innerHTML = html;
    const ps = [...d.children];
    return ps.map(p => { const m = p.textContent.trim().match(/^\((\d+[a-z]?)\)/); return { nr: m ? m[1] : "", html: p.outerHTML }; });
  }
  function finish(law) {
    // Gliederung: Bereich der Normen je Abschnitt
    law.heads.forEach((h, i) => {
      let j = i + 1; while (j < law.heads.length && law.heads[j].lvl > h.lvl) j++;
      h.to = j < law.heads.length ? law.heads[j].from - 1 : law.norms.length - 1;
    });
    return law;
  }
  function parseGII(xml, id, info) {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.getElementsByTagName("parsererror").length || !doc.getElementsByTagName("norm").length) throw new Error("Das ist keine Gesetzes-XML von gesetze-im-internet.de.");
    const law = { v: 1, id, abk: "", name: "", stand: "", src: "gesetze-im-internet.de", heads: [], norms: [], loaded: new Date().toISOString().slice(0, 10) };
    const kid = (n, tag) => { const x = n.getElementsByTagName(tag)[0]; return x ? ws(x.textContent) : ""; };
    let stack = [];
    [...doc.getElementsByTagName("norm")].forEach((norm, i) => {
      const md = norm.getElementsByTagName("metadaten")[0];
      if (!md) return;
      if (i === 0 || (!law.abk && kid(md, "langue"))) {
        law.abk = law.abk || kid(md, "jurabk") || kid(md, "amtabk");
        law.name = law.name || kid(md, "langue") || kid(md, "kurzue");
        const st = [...md.getElementsByTagName("standkommentar")].map(x => ws(x.textContent)).filter(x => !/nicht ausführbar/.test(x));
        if (st.length) {
          const main = st.filter(x => !/textlich nachgewiesen/.test(x)).map(x => x.replace(/;$/, "")), done = st.filter(x => /textlich nachgewiesen/.test(x));
          law.stand = main.join("; ") + (done.length ? "; eingearbeitet bis " + done[done.length - 1].replace(/^.*?G v\. /, "G v. ").replace(/\s+textlich.*$/, "") : "");
        }
        const ausf = kid(md, "ausfertigung-datum"); if (ausf) law.ausf = ausf;
        if (!md.getElementsByTagName("enbez")[0]) return;
      }
      const g = md.getElementsByTagName("gliederungseinheit")[0];
      const enbez = kid(md, "enbez");
      if (g && !enbez) {
        const kz = kid(g, "gliederungskennzahl"), lvl = Math.max(1, Math.round(kz.length / 3) || 1);
        law.heads.push({ lvl, bez: kid(g, "gliederungsbez"), titel: kid(g, "gliederungstitel"), from: law.norms.length });
        return;
      }
      if (!enbez || /^Inhalts(übersicht|verzeichnis)$/i.test(enbez)) return;
      const tx = [...norm.getElementsByTagName("text")].find(t => t.parentNode && t.parentNode.nodeName === "textdaten");
      const content = tx && tx.getElementsByTagName("Content")[0];
      const html = content ? xmlToHtml(content).replace(/<div class="gx-p"><\/div>/g, "") : "";
      const bez = niceBez(enbez);
      law.norms.push({ bez, n: numOf(bez), u: unitOf(bez), titel: kid(md, "titel"), html, abs: splitAbs(html) });
    });
    if (!law.abk && info) law.abk = info.abk || "";
    if (!law.name && info) law.name = info.name || law.abk;
    return finish(law);
  }

  /* ---------- Einlesen: Europarecht aus EUR-Lex (gespeicherte Seite oder kopierter Text) ---------- */
  function htmlToLines(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("script, style, noscript, nav, header, footer, .modal, #banner, p.note, .footnote").forEach(n => n.remove());
    const lines = [];
    const BLOCK = /^(P|DIV|H[1-6]|LI|TR|TABLE|BR|SECTION|ARTICLE|DD|DT)$/;
    let buf = "";
    const push = () => { const t = ws(buf); if (t) lines.push(t); buf = ""; };
    (function walk(n) {
      n.childNodes.forEach(c => {
        if (c.nodeType === 3) { buf += c.nodeValue; return; }
        if (c.nodeType !== 1) return;
        const t = c.nodeName.toUpperCase();
        if (t === "TD") { walk(c); buf += " "; return; }
        const block = BLOCK.test(t);
        // Fußnotenzeichen wie „(1)“ als hochgestellter Link nicht mitnehmen
        if (t === "A" && /^\(?\d+\)?$/.test(ws(c.textContent)) && c.closest && c.closest(".super, sup")) return;
        if (t === "SUP" && /^\(?\d+\)?$/.test(ws(c.textContent))) return;
        if (block) push();
        walk(c);
        if (block) push();
      });
    })(doc.body || doc.documentElement);
    push();
    return lines;
  }
  const isHeadLine = s => /^(TITEL|KAPITEL|ABSCHNITT|TEIL|UNTERABSCHNITT)\s+[IVXLC0-9]+[A-Za-z]?\b/i.test(s) || /^[A-ZÄÖÜ]+(TER|STER) TEIL\b/.test(s) || /^(PRÄAMBEL|PROTOKOLL|ERKLÄRUNG)/.test(s);
  const isCaps = s => s.length > 2 && s === s.toUpperCase() && /[A-ZÄÖÜ]{3}/.test(s);
  function parseEU(text, id, info) {
    let lines = String(text).split(/\r?\n/).map(ws).filter(Boolean);
    // Zeilen wie „(1)“ oder „a)“ allein: mit der nächsten Zeile verbinden
    const L = [];
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i];
      if (/^(\(\d+[a-z]?\)|[a-z]\)|[ivx]+\)|\d+\.|—|–|-)$/.test(s) && i + 1 < lines.length) { L.push(s + " " + lines[++i]); continue; }
      L.push(s);
    }
    lines = L;
    // Anfang: erste Überschrift oder „Artikel 1“
    let start = lines.findIndex(s => /^Artikel 1$/i.test(s) || /^(TITEL I|ERSTER TEIL|PRÄAMBEL)\b/.test(s));
    if (start < 0) throw new Error("Im Text wurde kein „Artikel 1“ gefunden. Bitte den ganzen Vertragstext einfügen.");
    // Präambel davor mitnehmen, wenn sie mit dem Vertragsnamen beginnt
    const law = { v: 1, id, abk: info.abk, name: info.name, stand: "", src: "EUR-Lex", heads: [], norms: [], loaded: new Date().toISOString().slice(0, 10) };
    const head = lines.slice(0, start).join(" ");
    const sm = head.match(/(?:Amtsblatt Nr\.?|ABl\.?)\s*C\s*\d+\s*(?:vom|v\.)\s*[\d\/.]+/i); if (sm) law.stand = "Konsolidierte Fassung, " + ws(sm[0]).replace(/^Amtsblatt Nr\.?/i, "ABl.");
    let cur = null, lastHead = null, stop = false;
    const endRe = /^(PROTOKOLLE|ANHÄNGE|ANHANG I|ERKLÄRUNGEN ZU|ÜBEREINSTIMMUNGSTABELLEN|Übereinstimmungstabellen|Nach oben|Top)$/i;
    for (let i = start; i < lines.length && !stop; i++) {
      const s = lines[i];
      if (endRe.test(s) && law.norms.length > 3) break;
      const am = s.match(/^Artikel\s+(\d+[a-z]?)(?:\s+(.*))?$/i);
      if (am && !(am[2] && /^(des|der|dieses|und|bis|EUV|AEUV|EGV|Absatz|Abs\.)/i.test(am[2]))) {
        cur = { bez: "Art. " + am[1], n: am[1].toLowerCase(), u: "Art.", titel: "", ex: "", paras: [] };
        if (am[2] && !/^\(/.test(am[2])) cur.titel = am[2];
        law.norms.push(cur); lastHead = null;
        // Charta: kurze Zeile danach ist die Überschrift des Artikels
        const nx = lines[i + 1] || "";
        if (!cur.titel && nx && nx.length <= 110 && !/^[(\[]/.test(nx) && !/[.:;,]$/.test(nx) && /^[A-ZÄÖÜ]/.test(nx) && !isHeadLine(nx) && !/^Artikel\s/i.test(nx) && nx.split(" ").length <= 14) { cur.titel = nx; i++; }
        continue;
      }
      if (isHeadLine(s) || (lastHead && isCaps(s) && !cur)) {
        if (lastHead && !isHeadLine(s)) { lastHead.titel = ws(lastHead.titel + " " + s); continue; }
        const hm = s.match(/^((?:[A-ZÄÖÜ]+(?:TER|STER) TEIL)|(?:TITEL|KAPITEL|ABSCHNITT|TEIL|UNTERABSCHNITT)\s+[IVXLC0-9]+[A-Za-z]?)\s*(.*)$/i) || [s, s, ""];
        const kind = fold(hm[1]).split(" ").find(w => /titel|kapitel|abschnitt|teil|unterabschnitt/.test(w)) || "";
        const order = ["teil", "titel", "kapitel", "abschnitt", "unterabschnitt"];
        const lvl = /praambel|protokoll|erklarung/i.test(fold(s)) ? 1 : Math.max(1, order.indexOf(kind) + 1);
        lastHead = { lvl, bez: hm[1], titel: ws(hm[2] || ""), from: law.norms.length };
        if (/^PRÄAMBEL/.test(s)) { cur = { bez: "Präambel", n: "", u: "", titel: "", paras: [] }; law.norms.push(cur); lastHead = null; continue; }
        law.heads.push(lastHead); cur = null;
        continue;
      }
      lastHead = null;
      if (!cur) continue;
      if (/^\(ex-Artikel|^\(ex-Art\./i.test(s)) { cur.ex = s; continue; }
      cur.paras.push(s);
    }
    // gleiche Ebenen sauber nummerieren: Teil > Titel > Kapitel > Abschnitt
    const used = [...new Set(law.heads.map(h => h.lvl))].sort((a, b) => a - b);
    law.heads.forEach(h => { h.lvl = used.indexOf(h.lvl) + 1; });
    law.norms.forEach(nm => {
      const html = (nm.ex ? '<p class="gx-ex">' + esc(nm.ex) + "</p>" : "") + nm.paras.map(p => /^([a-z]|[ivx]+)\)\s/.test(p) || /^(—|–|-)\s/.test(p) ? '<p class="gx-ind">' + esc(p) + "</p>" : "<p>" + esc(p) + "</p>").join("");
      nm.html = html;
      // Absätze: Zeilen ab „(n)“ bis zur nächsten Nummer gehören zusammen
      const abs = []; let a = null;
      nm.paras.forEach(p => { const m = p.match(/^\((\d+)\)\s/); if (m || !a) { a = { nr: m ? m[1] : "", parts: [] }; abs.push(a); } a.parts.push(p); });
      nm.abs = abs.length > 1 || (abs[0] && abs[0].nr) ? abs.map(x => ({ nr: x.nr, html: x.parts.map(p => "<p>" + esc(p) + "</p>").join("") })) : [];
      delete nm.paras;
    });
    if (law.norms.filter(x => x.n).length < 3) throw new Error("Es wurden zu wenige Artikel erkannt. Bitte den vollständigen Text von EUR-Lex einfügen.");
    return finish(law);
  }

  /* ---------- ZIP (xml.zip von gesetze-im-internet.de) ---------- */
  async function unzipFirstXml(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf);
    let e = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error("Die ZIP-Datei ist beschädigt.");
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
    for (let k = 0; k < n; k++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + xl + cl;
      if (!/\.xml$/i.test(name)) continue;
      const ds = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
      const data = u8.subarray(ds, ds + csize);
      if (method === 0) return new TextDecoder().decode(data);
      if (method === 8) return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
      throw new Error("Unbekannte Kompression in der ZIP-Datei.");
    }
    throw new Error("In der ZIP-Datei ist keine XML-Datei.");
  }

  /* ---------- Laden ---------- */
  async function embedded(info) {
    const s = document.getElementById(info.embed);
    if (!s) return null;
    const u8 = Uint8Array.from(atob(s.textContent.trim()), c => c.charCodeAt(0));
    const txt = await Pack.gunzip(u8);
    if (info.fmt === "eu") { const law = parseEU(txt, info.id, info); law.stand = "ABl. C 202 vom 7.6.2016"; law.src = "EUR-Lex (CELEX 12016P/TXT)"; return law; }
    return parseGII(txt, info.id, info);
  }
  async function getLaw(id) {
    if (id in cache) return cache[id];
    const info = lawInfo(id);
    let law = null;
    try { const d = JSON.parse(await readText(lawFile(id))); if (d && Array.isArray(d.norms)) law = d; } catch (e) {}
    if (!law && info && info.embed) { try { law = await embedded(info); } catch (e) { console.warn(e); } }
    if (law) prep(law, info);
    cache[id] = law;
    return law;
  }
  function prep(law, info) {
    law.id = law.id || info.id;
    law.abk = (info && info.abk) || law.abk;
    law.norms.forEach((nm, i) => {
      nm.i = i;
      nm.nat = law.id === "gg" ? GG_NAT[nm.n] || "" : "";
      if (!nm.nat && !nm.titel && nm.n) { const kw = LAW_KEYWORDS.find(([, r]) => r === law.id + "|" + nm.n); if (kw) nm.nat = kw[0].replace(/\s*\((EU|Charta)\)$/, ""); }
      nm.text = lexPlain(nm.html);
      nm.ftext = fold(nm.text);
      nm.ftitel = fold((nm.titel || "") + " " + (nm.nat || ""));
      nm.hi = -1;
    });
    law.heads.forEach((h, k) => { for (let i = h.from; i <= h.to && i < law.norms.length; i++) law.norms[i].hi = k; h.ft = fold(h.bez + " " + h.titel); });
  }
  async function storeLaw(law, info) {
    const copy = Object.assign({}, law, { norms: law.norms.map(({ bez, n, u, titel, html, abs }) => ({ bez, n, u, titel, html, abs })), heads: law.heads.map(({ lvl, bez, titel, from, to }) => ({ lvl, bez, titel, from, to })) });
    await writeFile(lawFile(law.id), JSON.stringify(copy));
    await loadMeta();
    if (!BUILTIN.some(b => b.id === law.id) && !meta.laws.some(l => l.id === law.id)) meta.laws.push({ id: law.id, abk: info.abk || law.abk, name: info.name || law.name, kind: info.kind || "de", slug: info.slug || "" });
    saveMeta();
    prep(law, info);
    cache[law.id] = law;
  }
  async function loadAll() { await loadMeta(); await Promise.all(allLaws().map(l => getLaw(l.id))); }

  /* ---------- Zitieren ---------- */
  // Fundstelle: { abs: "2" | "2-4" | "2,3", satz: "1", nr: "2-3" } (oder nur die Absatz-Nummer als Text)
  const specOf = x => !x ? {} : typeof x === "string" ? { abs: x } : x;
  const rangeTxt = (v, sg, pl) => { if (!v) return ""; const r = String(v).match(/^([^,-]+)([,-])(.+)$/); return r ? " " + pl + " " + r[1] + (r[2] === "-" ? " bis " : " und ") + r[3] : " " + sg + " " + v; };
  function specTxt(sp) { sp = specOf(sp); return rangeTxt(sp.abs, "Abs.", "Abs.") + rangeTxt(sp.satz, "Satz", "Satz") + rangeTxt(sp.nr, "Nr.", "Nr."); }
  function cite(law, nm, spec) {
    if (!nm.n) return nm.bez + " " + law.abk;
    return (nm.u === "§" ? "§ " : "Art. ") + nm.n + specTxt(spec) + " " + law.abk;
  }
  // Liste aus „2-4“ / „2,3“ / „2“ für eine geordnete Folge von Nummern
  function pickRange(list, v) {
    if (!v) return list.map((_, i) => i);
    const r = String(v).match(/^([^,-]+)(?:([,-])(.+))?$/); if (!r) return [];
    const i0 = list.indexOf(r[1]); if (i0 < 0) return [];
    if (!r[2]) return [i0];
    const i1 = list.indexOf(r[3]); if (i1 < 0) return [i0];
    return r[2] === "-" ? list.map((_, i) => i).filter(i => i >= i0 && i <= i1) : [i0, i1];
  }
  const inAbs = (nm, spec, a) => { const sp = specOf(spec); if (!sp.abs || !nm.abs) return false; const nrs = nm.abs.map(x => x.nr); return pickRange(nrs, sp.abs).includes(nm.abs.indexOf(a)); };
  // Sätze eines Absatzes (Abkürzungen und Aufzählungsnummern zählen nicht als Satzende)
  const ABBR = /(?:^|[\s(])(Abs|Nr|Art|Artt|S|Buchst|bzw|ggf|vgl|Ziff|lit|Anh|gem|Bek|BGBl|ff|f|ca|Mio|Mrd|Dr|St|usw|sog|etc|Halbs|Alt|Var|Anl|Kap|Bd|Hs|Nrn|Unterabs|Uabs|ABl|Slg|Rn|Rdnr|v|vom|a|b|c|d|e|h|i|m|o|u|z|V|F|R|B|E|S)\.$/;
  function sentencesOf(text) {
    const t = text.replace(/^\s*\(\d+[a-z]?\)\s*/, "").replace(/[ \t]+/g, " ");
    const out = []; let cur = "";
    const parts = t.split(/(?<=[.!?])(\s+)/);
    for (let i = 0; i < parts.length; i += 2) {
      cur += parts[i];
      const sep = parts[i + 1] || "", next = parts[i + 2] || "";
      const end = /[.!?]$/.test(parts[i]) && !ABBR.test(cur) && !/(^|\s)\d+[a-z]?\.$/.test(cur) && /^[A-ZÄÖÜ„"(§]/.test(next.trim() || "X");
      if (end || i + 2 >= parts.length) { if (cur.trim()) out.push(cur.trim()); cur = ""; } else cur += sep;
    }
    return out;
  }
  // nur den zitierten Teil einer Vorschrift als HTML
  function citePart(nm, spec) {
    const sp = specOf(spec);
    let abs = nm.abs && nm.abs.length > 1 ? nm.abs : [{ nr: "", html: nm.html }];
    let part = false;
    if (sp.abs && nm.abs && nm.abs.length > 1) { const idx = pickRange(nm.abs.map(x => x.nr), sp.abs); if (idx.length) { abs = idx.map(i => nm.abs[i]); part = true; } }
    if (!sp.satz && !sp.nr) return { html: abs.map(a => a.html).join(""), part, text: abs.map(a => lexPlain(a.html)).join("\n") };
    const out = [];
    abs.forEach(a => {
      const d = document.createElement("div"); d.innerHTML = a.html;
      const pre = a.nr ? "(" + a.nr + ") " : "";
      if (sp.nr) {
        const items = [...d.querySelectorAll(".gx-li")].filter(li => !li.parentElement.closest(".gx-li"));
        const nrs = items.map(li => ((li.querySelector(".gx-dt") || {}).textContent || "").replace(/[.)\s]/g, ""));
        const idx = pickRange(nrs, sp.nr);
        if (idx.length) { out.push('<div class="gx-p">' + esc(pre) + (sp.satz ? "Satz " + esc(sp.satz) + " … " : "…") + '</div><div class="gx-dl">' + idx.map(i => items[i].outerHTML).join("") + "</div>"); part = true; return; }
      }
      if (sp.satz) {
        const ss = sentencesOf(lexPlain(a.html));
        const idx = pickRange(ss.map((_, i) => String(i + 1)), sp.satz);
        if (idx.length) { out.push('<div class="gx-p">' + esc(pre) + idx.map(i => '<span class="gx-sn">' + (idx.length > 1 || ss.length > 1 ? "<sup>" + (i + 1) + "</sup>" : "") + esc(ss[i]).replace(/\n/g, "<br>") + "</span>").join(" ") + "</div>"); part = true; return; }
      }
      out.push(a.html);
    });
    const html = out.join("");
    return { html, part, text: lexPlain(html) };
  }
  const titleOf = nm => nm.titel && !/^\(weggefallen\)$/.test(nm.titel) ? nm.titel : nm.nat || nm.titel || "";
  function plainHtml(html) {
    // für die Erklärungsbox: Listen als einfache Zeilen, nur erlaubte Tags
    const d = document.createElement("div"); d.innerHTML = html;
    [...d.querySelectorAll(".gx-li")].reverse().forEach(li => { const n = document.createElement("div"), dt = li.querySelector(".gx-dt"), dd = li.querySelector(".gx-dd"); n.innerHTML = "&nbsp;&nbsp;" + esc(dt ? dt.textContent : "") + "&nbsp;" + (dd ? dd.innerHTML : ""); li.replaceWith(n); });
    return richClean(d.innerHTML);
  }
  // Schreibmarke im Dokument merken, damit „Verweis einfügen“ dort landet
  let lastRange = null;
  document.addEventListener("selectionchange", () => {
    const s = getSelection();
    if (!s.rangeCount) return;
    const n = s.anchorNode, el = n && (n.nodeType === 1 ? n : n.parentElement);
    const ed = el && el.closest && el.closest(".text-content, .def-text, [contenteditable=true]");
    if (ed && !panel.contains(ed) && ed.closest("#blocks, #cards, #app, main")) lastRange = s.getRangeAt(0).cloneRange();
  });
  const specAttrs = spec => { const sp = specOf(spec); return ["abs", "satz", "nr"].filter(k => sp[k]).map(k => " data-" + k + '="' + esc(sp[k]) + '"').join(""); };
  const refHtml = (law, nm, spec) => '<a href="#" class="lnk-law" data-law="' + esc(law.id) + '" data-n="' + esc(nm.n || nm.bez) + '"' + specAttrs(spec) + ">" + esc(cite(law, nm, spec)) + "</a>";
  function insertRef(law, nm, absNr) {
    const label = cite(law, nm, absNr);
    let pre = "";
    if (lastRange && lastRange.startContainer.nodeType === 3 && lastRange.startOffset > 0 && /\S/.test(lastRange.startContainer.nodeValue[lastRange.startOffset - 1])) pre = " ";
    const html = pre + refHtml(law, nm, absNr) + "&nbsp;";
    if (lastRange && document.contains(lastRange.startContainer)) {
      const ed = (lastRange.startContainer.nodeType === 1 ? lastRange.startContainer : lastRange.startContainer.parentElement).closest("[contenteditable=true]");
      if (ed) {
        ed.focus();
        const s = getSelection(); s.removeAllRanges(); s.addRange(lastRange);
        document.execCommand("insertHTML", false, html);
        ed.dispatchEvent(new Event("input"));
        if (s.rangeCount) lastRange = s.getRangeAt(0).cloneRange();
        flash("„" + label + "“ eingefügt");
        return;
      }
    }
    if (document.body.dataset.mode === "doc" && current) {
      const ref = [...blocksEl.children].pop();
      const el = ref ? insertBlockAfter(ref, { type: "text", html }) : (blocksEl.appendChild(makeBlock({ type: "text", html })), blocksEl.lastChild);
      scheduleSave(); el.scrollIntoView({ behavior: "smooth", block: "center" }); flash("„" + label + "“ als neuer Absatz eingefügt");
      return;
    }
    flash("Öffne zuerst eine Mitschrift und klicke an die Stelle, an der der Verweis stehen soll.");
  }
  function insertText(law, nm, absNr) {
    const cp = citePart(nm, absNr);
    const t = titleOf(nm);
    const block = { type: "define", kind: "gesetz", term: cite(law, nm, absNr) + (t && !cp.part ? " – " + t : ""), html: plainHtml(cp.html) + '<p><small>Quelle: ' + esc(cite(law, nm, absNr)) + (law.stand ? ", " + esc(law.stand) : "") + "</small></p>" };
    const mode = document.body.dataset.mode;
    const refEl = lastTextEl && document.body.contains(lastTextEl) && lastTextEl.closest(".block");
    if (refEl && (mode === "doc" || mode === "app")) { const el = insertBlockAfter(refEl, block); el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("ai-flash"); flash("Wortlaut eingefügt"); return; }
    if (mode === "doc" && current) { const el = makeBlock(block); blocksEl.appendChild(el); scheduleSave(); el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("ai-flash"); flash("Wortlaut eingefügt"); return; }
    flash("Öffne zuerst eine Mitschrift oder Karteikarte.");
  }

  /* ---------- Suche ---------- */
  function parseCite(raw) {
    let s = " " + fold(raw).replace(/[,;]/g, " ") + " ";
    let lawId = "";
    allLaws().forEach(l => { const re = new RegExp("\\s" + fold(l.abk).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\.?\\s"); if (!lawId && re.test(s)) { lawId = l.id; s = s.replace(re, " "); } });
    const R = (a, b, c) => a ? a + (c ? (b === "bis" || b === "-" ? "-" : ",") + c : "") : "";
    const m = s.match(/^\s*(§§?|art\.?|artikel)?\s*(\d+[a-z]?)\b\s*(?:(?:abs\.?|absatz|absatze)\s*(\d+[a-z]?)(?:\s*(bis|und|-)\s*(\d+[a-z]?))?)?\s*(?:(?:s\.|satz|satze)\s*(\d+)(?:\s*(bis|und|-)\s*(\d+))?)?\s*(?:(?:nr\.?|ziff\.?|nummer|nummern)\s*(\d+[a-z]?)(?:\s*(bis|und|-)\s*(\d+[a-z]?))?)?\s*(?:(?:buchst\.?|lit\.?)\s*[a-z])?\s*(ff?\.?)?\s*$/);
    if (!m) return lawId && !s.trim() ? { lawId, n: "" } : null;
    const spec = { abs: R(m[3], m[4], m[5]), satz: R(m[6], m[7], m[8]), nr: R(m[9], m[10], m[11]) };
    Object.keys(spec).forEach(k => { if (!spec[k]) delete spec[k]; });
    return { lawId, unit: m[1] ? (m[1][0] === "§" ? "§" : "Art.") : "", n: m[2], abs: Object.keys(spec).length ? spec : "" };
  }
  async function search(raw) {
    await loadAll();
    const res = [];
    const laws = allLaws().map(l => cache[l.id]).filter(Boolean).filter(l => filter === "all" || l.id === filter);
    const c = parseCite(raw);
    if (c && c.n) {
      laws.forEach(law => {
        if (c.lawId && law.id !== c.lawId) return;
        const nm = law.norms.find(x => x.n === c.n);
        if (!nm) return;
        if (c.unit && nm.u && c.unit !== nm.u) return;
        res.push({ t: "norm", law, nm, abs: c.abs, s: 1000 - (c.lawId ? 0 : laws.indexOf(law)) });
      });
      if (res.length) return res.sort((a, b) => b.s - a.s);
    }
    if (c && c.lawId && !c.n) { const law = cache[c.lawId]; if (law) return [{ t: "law", law, s: 1 }]; }
    const words = fold(raw).split(/[\s,;]+/).filter(w => w.length > 1);
    if (!words.length) return [];
    const f = words.join(" ");
    const allIn = t => words.every(w => t.includes(w));
    const tagsOf = (law, nm) => (meta.tags[law.id + "|" + (nm.n || nm.bez)] || []);
    laws.forEach(law => {
      law.heads.forEach((h, k) => { if (h.titel && allIn(h.ft)) res.push({ t: "head", law, h, k, s: 300 + (fold(h.titel) === f ? 100 : 0) + (fold(h.titel).startsWith(words[0]) ? 30 : 0) - h.lvl }); });
      law.norms.forEach(nm => {
        let s = 0, why = "";
        const an = meta.ann && meta.ann[law.id + "|" + (nm.n || nm.bez)];
        const tg = fold(tagsOf(law, nm).join(" ") + (an ? " " + ((an.sticky && an.sticky.t) || "") + " " + an.notes.map(n => n.t || "").join(" ") : "")).trim();
        if (nm.ftitel.trim() && allIn(nm.ftitel)) { s = 250 + (fold(titleOf(nm)) === f ? 80 : 0) + (fold(titleOf(nm)).startsWith(words[0]) ? 20 : 0); why = nm.titel && allIn(fold(nm.titel)) ? "" : "nat"; }
        else if (tg && allIn(tg)) { s = 240; why = "tag"; }
        else if (allIn(nm.ftext)) { s = 50 + Math.min(40, words.reduce((a, w) => a + nm.ftext.split(w).length - 1, 0) * 4); why = "text"; }
        if (s) res.push({ t: "norm", law, nm, s, why });
      });
    });
    LAW_KEYWORDS.forEach(([kw, ref]) => {
      const fk = fold(kw);
      if (!allIn(fk)) return;
      const [lid, n] = ref.split("|"), law = cache[lid];
      if (!law || (filter !== "all" && filter !== lid)) return;
      const nm = law.norms.find(x => x.n === n);
      if (!nm) return;
      const ex = res.find(r => r.t === "norm" && r.nm === nm);
      const s = 280 + (fk === f ? 120 : 0);
      if (ex) { ex.s = Math.max(ex.s, s); ex.kw = kw; } else res.push({ t: "norm", law, nm, s, kw, why: "kw" });
    });
    return res.sort((a, b) => b.s - a.s).slice(0, 80);
  }

  /* ---------- Darstellung ---------- */
  function mark(text, words) {
    let h = esc(text);
    if (!words.length) return h;
    const t = fold(text);
    const marks = [];
    words.forEach(w => { let i = 0, k; while (w && (k = t.indexOf(w, i)) >= 0) { marks.push([k, k + w.length]); i = k + w.length; } });
    if (!marks.length || t.length !== text.length) return h;
    marks.sort((a, b) => a[0] - b[0]);
    let out = "", p = 0;
    marks.forEach(([a, b]) => { if (a < p) return; out += esc(text.slice(p, a)) + "<mark>" + esc(text.slice(a, b)) + "</mark>"; p = b; });
    return out + esc(text.slice(p));
  }
  function snippet(nm, words) {
    const t = nm.text.replace(/\s+/g, " "), ft = fold(t);
    let k = words.length ? ft.indexOf(words[0]) : 0; if (k < 0) k = 0;
    const a = Math.max(0, k - 60), s = (a ? "… " : "") + t.slice(a, a + 200) + (a + 200 < t.length ? " …" : "");
    return mark(s, words);
  }
  const range = (law, h) => { const a = law.norms[h.from], b = law.norms[Math.max(h.from, h.to)]; if (!a) return ""; const u = a.u === "§" ? "§§" : "Art."; return a === b ? a.bez : (a.n && b.n ? u + " " + a.n + "–" + b.n : a.bez + " – " + b.bez); };
  function headPath(law, nm) {
    const out = []; let k = nm.hi;
    while (k >= 0) { const h = law.heads[k]; out.unshift(h); let j = k - 1; while (j >= 0 && law.heads[j].lvl >= h.lvl) j--; k = j; }
    return out;
  }
  function chips() {
    const box = $("glexLaws"); box.innerHTML = "";
    const mk = (id, label, title) => { const b = document.createElement("button"); b.className = "gl-chip" + (filter === id ? " on" : "") + (id !== "all" && !cache[id] ? " off" : ""); b.textContent = label; b.title = title; b.onclick = () => { filter = id; sel = 0; if (!q.value.trim()) view = id === "all" ? { t: "home" } : { t: "law", id }; render(); }; box.appendChild(b); };
    mk("all", "Alle", "In allen Gesetzen suchen");
    allLaws().forEach(l => mk(l.id, l.abk, l.name + (cache[l.id] ? "" : " (noch nicht geladen)")));
  }
  function item(html, onclick, cls) {
    const d = document.createElement("div"); d.className = "gl-item" + (cls ? " " + cls : ""); d.innerHTML = html; d.onclick = onclick; body.appendChild(d); return d;
  }
  async function render() {
    await loadAll();
    chips();
    body.innerHTML = ""; shown = [];
    const words = fold(q.value.trim()).split(/[\s,;]+/).filter(w => w.length > 1 && !/^(§+|art\.?|abs\.?)$/.test(w));
    if (view.t !== "norm") hideBar();
    if (view.t === "norm") { hideBar(); return renderNorm(); }
    if (view.t === "add") return renderAdd();
    if (view.t === "marks") { hideBar(); return renderMarks(); }
    if (q.value.trim()) {
      const res = await search(q.value.trim());
      if (!res.length) { body.innerHTML = '<div class="lex-none">Nichts gefunden. Suche z. B. nach „§ 35 VwVfG“, „Art. 20 GG“, „Verwaltungsakt“ oder „Rücknahme“.</div>'; return; }
      sel = Math.min(sel, res.length - 1);
      res.forEach((r, k) => {
        let el;
        if (r.t === "law") el = item('<div class="gl-it"><b>' + esc(r.law.abk) + "</b> " + esc(r.law.name) + '</div><div class="gl-sub">Inhaltsverzeichnis öffnen</div>', () => { filter = r.law.id; q.value = ""; view = { t: "law", id: r.law.id }; render(); });
        else if (r.t === "head") el = item('<div class="gl-it"><span class="gl-ab">' + esc(r.law.abk) + '</span> <span class="gl-hb">' + esc(r.h.bez) + "</span> " + mark(r.h.titel, words) + '</div><div class="gl-sub">Abschnitt · ' + esc(range(r.law, r.h)) + "</div>", () => { view = { t: "law", id: r.law.id, k: r.k }; q.value = ""; filter = r.law.id; render(); }, "gl-head");
        else {
          const t = titleOf(r.nm);
          const tag = r.why === "nat" ? ' <span class="lex-tag" title="nichtamtliche Überschrift">nichtamtl.</span>' : r.why === "tag" ? ' <span class="lex-tag note">🏷 eigenes Schlagwort / Notiz</span>' : r.kw ? ' <span class="lex-tag" title="Schlagwortverzeichnis (nichtamtlich)">Stichwort: ' + esc(r.kw) + "</span>" : "";
          el = item('<div class="gl-it"><b>' + esc(cite(r.law, r.nm, r.abs)) + "</b> " + mark(t, words) + tag + "</div>" + (r.why === "text" ? '<div class="gl-sub">' + snippet(r.nm, words) + "</div>" : ""), () => openNorm(r.law.id, r.nm.i, r.abs));
        }
        el.dataset.k = k; if (k === sel) el.classList.add("sel");
        shown.push(el);
      });
      return;
    }
    if (view.t === "law") return renderToc(view.id, view.k);
    // Übersicht
    const intro = document.createElement("div"); intro.className = "gl-intro small";
    intro.innerHTML = "Suche nach <b>§ 48 VwVfG</b>, <b>Art. 20 Abs. 3 GG</b>, <b>Art. 267 AEUV</b> oder nach Schlagwörtern und Überschriften wie <b>Verwaltungsakt</b>, <b>Rücknahme</b>, <b>Berufsfreiheit</b>.";
    body.appendChild(intro);
    allLaws().forEach(l => {
      const law = cache[l.id];
      const d = item('<div class="gl-it"><b>' + esc(l.abk) + "</b> " + esc(l.name) + '</div><div class="gl-sub">' + (law ? esc(law.norms.length + (law.norms[1] && law.norms[1].u === "§" ? " Paragraphen" : " Artikel") + (law.stand ? " · " + law.stand : "") + (law.loaded && l.kind !== "de" ? " · eingelesen am " + deDate(law.loaded) : "")) : "Noch nicht eingelesen · hier klicken") + "</div>",
        () => { if (!law) { view = { t: "add", eu: l.kind === "eu" ? l.id : "" }; render(); return; } filter = l.id; view = { t: "law", id: l.id }; render(); }, law ? "" : "gl-missing");
      shown.push(d);
    });
  }
  function renderToc(id, k) {
    const law = cache[id];
    if (!law) { view = { t: "add", eu: (lawInfo(id) || {}).kind === "eu" ? id : "" }; return renderAdd(); }
    const top = document.createElement("div"); top.className = "gl-tochead";
    top.innerHTML = "<b>" + esc(law.abk) + "</b> " + esc(law.name) + (law.stand ? '<div class="small">' + esc(law.stand) + " · Quelle: " + esc(law.src) + "</div>" : "") + (law.norms.some(x => x.nat && !x.titel) ? '<div class="small"><span class="gl-nat">kursiv</span> = nichtamtliche Überschrift (zum Suchen ergänzt)</div>' : "");
    body.appendChild(top);
    let from = 0, to = law.norms.length - 1, minLvl = 1;
    if (k != null && law.heads[k]) {
      const h = law.heads[k]; from = h.from; to = h.to; minLvl = h.lvl;
      const back = document.createElement("button"); back.className = "gl-back"; back.textContent = "‹ ganzes Inhaltsverzeichnis"; back.onclick = () => { view = { t: "law", id }; render(); }; body.appendChild(back);
      item('<span class="gl-hb">' + esc(h.bez) + "</span> " + esc(h.titel), () => {}, "gl-toch l1");
    }
    let hk = 0;
    for (let i = from; i <= to; i++) {
      law.heads.forEach((h, j) => { if (h.from === i && (k == null || (j > k && h.lvl > minLvl))) item('<span class="gl-hb">' + esc(h.bez) + "</span> " + esc(h.titel) + ' <span class="gl-sub">' + esc(range(law, h)) + "</span>", () => { view = { t: "law", id, k: j }; render(); }, "gl-toch l" + Math.min(4, h.lvl - (k != null ? minLvl - 1 : 0))); });
      const nm = law.norms[i];
      const t = titleOf(nm);
      const an = meta.ann && meta.ann[id + "|" + (nm.n || nm.bez)];
      const d = item(flagHtml(an && an.sticky) + "<b>" + esc(nm.bez) + "</b> " + esc(t) + (an && (an.marks.length || an.notes.length) ? ' <span class="gl-annic" title="Markierungen/Notizen">' + (an.marks.length ? "🖍" : "") + (an.notes.length ? "📝" : "") + "</span>" : ""), () => openNorm(id, i), "gl-tocn" + (nm.nat && !nm.titel ? " nat" : ""));
      d.dataset.k = hk++; shown.push(d);
    }
  }

  /* ---------- Markierungen, Notizen, Klebezettel ---------- */
  const HL = [["y", "Gelb"], ["g", "Grün"], ["b", "Blau"], ["p", "Rosa"], ["o", "Orange"]];
  const annKey = (law, nm) => law.id + "|" + (nm.n || nm.bez);
  function annOf(law, nm, create) {
    meta.ann = meta.ann || {};
    const k = annKey(law, nm);
    if (!meta.ann[k] && create) meta.ann[k] = { marks: [], notes: [] };
    const a = meta.ann[k];
    if (a) { a.marks = a.marks || []; a.notes = a.notes || []; }
    return a;
  }
  function annTidy(law, nm) { const k = annKey(law, nm), a = meta.ann && meta.ann[k]; if (a && !a.marks.length && !a.notes.length && !a.sticky) delete meta.ann[k]; }
  const posIn = (el, node, off) => { const r = document.createRange(); r.setStart(el, 0); r.setEnd(node, off); return r.toString().length; };
  function wrapRange(el, s0, e0, make) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let pos = 0; const todo = [];
    while (walker.nextNode()) { const t = walker.currentNode, len = t.nodeValue.length; const a = Math.max(s0, pos), b = Math.min(e0, pos + len); if (a < b) todo.push([t, a - pos, b - pos]); pos += len; }
    todo.forEach(([t, a, b]) => { const r = document.createRange(); r.setStart(t, a); r.setEnd(t, b); const w = make(); try { r.surroundContents(w); } catch (e) {} });
  }
  function paintMarks(conts, a) {
    if (!a) return;
    a.marks.forEach((m, mi) => { const c = conts[m.a]; if (c) wrapRange(c, m.s, m.e, () => { const sp = document.createElement("span"); sp.className = "gl-hl c-" + (m.c || "y"); sp.dataset.mi = mi; return sp; }); });
  }
  let hlBar = null;
  function hideBar() { if (hlBar) hlBar.hidden = true; }
  function showBar(x, y, opts) {
    if (!hlBar) { hlBar = document.createElement("div"); hlBar.id = "glHlBar"; panel.appendChild(hlBar); hlBar.addEventListener("mousedown", e => e.preventDefault()); }
    hlBar.innerHTML = "";
    const b = (h, t, fn, cls) => { const x = document.createElement("button"); x.innerHTML = h; x.title = t; if (cls) x.className = cls; x.onclick = () => { hideBar(); fn(); }; hlBar.appendChild(x); };
    HL.forEach(([c, n]) => b("", "Markieren: " + n, () => opts.color(c), "gl-sw c-" + c));
    if (opts.note) b("✎ Notiz", "Notiz zu dieser Stelle", opts.note);
    if (opts.remove) b("⌫", "Markierung entfernen", opts.remove);
    const pr = panel.getBoundingClientRect();
    hlBar.hidden = false;
    hlBar.style.left = Math.max(4, Math.min(x - pr.left - 80, pr.width - hlBar.offsetWidth - 6)) + "px";
    hlBar.style.top = Math.max(4, y - pr.top - 42) + "px";
  }
  let noteT = 0;
  function noteEl(law, nm, a, note) {
    const d = document.createElement("div"); d.className = "gl-anote";
    d.innerHTML = (note.q ? '<div class="gl-nq">„' + esc(note.q) + "“</div>" : "") + '<div class="gl-nt" contenteditable="true" data-ph="Notiz schreiben …"></div><div class="gl-nf small"><span></span><button title="Notiz löschen">✕</button></div>';
    const t = d.querySelector(".gl-nt"); t.textContent = note.t || "";
    d.querySelector(".gl-nf span").textContent = "📝 " + (note.d ? deDate(note.d) : "");
    t.addEventListener("keydown", e => e.stopPropagation());
    t.addEventListener("input", () => { note.t = t.innerText.replace(/\n$/, ""); clearTimeout(noteT); noteT = setTimeout(saveMeta, 400); });
    d.querySelector(".gl-nf button").onclick = () => { if (note.t && !confirm("Notiz löschen?")) return; a.notes.splice(a.notes.indexOf(note), 1); annTidy(law, nm); saveMeta(); render(); };
    return d;
  }
  function addNote(law, nm, absIdx, quote) {
    const a = annOf(law, nm, true);
    const note = { id: uid(), a: absIdx, q: quote ? quote.slice(0, 300) : "", t: "", d: new Date().toISOString().slice(0, 10) };
    a.notes.push(note); saveMeta(); render();
    setTimeout(() => { const el = body.querySelector('.gl-anote[data-id="' + note.id + '"] .gl-nt'); if (el) { el.focus(); el.scrollIntoView({ block: "center" }); } }, 30);
  }
  function stickyForm(law, nm, host) {
    const a = annOf(law, nm, false);
    const f = document.createElement("div"); f.className = "gl-stform";
    let col = (a && a.sticky && a.sticky.c) || "y";
    f.innerHTML = '<span class="small">Klebezettel:</span>';
    HL.forEach(([c, n]) => { const b = document.createElement("button"); b.className = "gl-sw c-" + c + (c === col ? " on" : ""); b.title = n; b.onclick = () => { col = c; f.querySelectorAll(".gl-sw").forEach(x => x.classList.toggle("on", x === b)); }; f.appendChild(b); });
    const inp = document.createElement("input"); inp.placeholder = "Beschriftung, z. B. Klausur!, Prüfen, Lernen"; inp.value = (a && a.sticky && a.sticky.t) || ""; inp.maxLength = 40;
    inp.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") ok.click(); if (e.key === "Escape") f.remove(); });
    const ok = document.createElement("button"); ok.className = "primary"; ok.textContent = "Aufkleben";
    ok.onclick = () => { annOf(law, nm, true).sticky = { c: col, t: inp.value.trim() }; saveMeta(); render(); };
    f.append(inp, ok);
    if (a && a.sticky) { const rm = document.createElement("button"); rm.textContent = "Abziehen"; rm.onclick = () => { delete a.sticky; annTidy(law, nm); saveMeta(); render(); }; f.appendChild(rm); }
    host.after(f); inp.focus();
  }
  const flagHtml = st => st ? '<span class="gl-flag c-' + esc(st.c || "y") + '" title="Klebezettel' + (st.t ? ": " + esc(st.t) : "") + '">' + (st.t ? esc(st.t) : "") + "</span>" : "";
  function renderMarks() {
    const top = document.createElement("div"); top.className = "gl-tochead";
    top.innerHTML = "<b>🔖 Meine Klebezettel, Markierungen und Notizen</b>";
    body.appendChild(top);
    const entries = Object.entries(meta.ann || {});
    if (!entries.length) { body.insertAdjacentHTML("beforeend", '<div class="lex-none">Noch nichts markiert. Öffne eine Vorschrift, markiere Text mit der Maus, schreibe eine ✎ Notiz oder klebe einen 🔖 Klebezettel auf.</div>'); return; }
    allLaws().forEach(l => {
      const law = cache[l.id]; if (!law) return;
      const mine = entries.filter(([k]) => k.split("|")[0] === l.id).map(([k, a]) => ({ a, nm: law.norms.find(x => (x.n || x.bez) === k.slice(l.id.length + 1)) })).filter(x => x.nm).sort((x, y) => x.nm.i - y.nm.i);
      if (!mine.length) return;
      const h = document.createElement("div"); h.className = "gl-toch l1"; h.textContent = l.abk + " – " + l.name; body.appendChild(h);
      mine.forEach(({ a, nm }) => {
        const info = [a.marks.length ? a.marks.length + " Markierung" + (a.marks.length > 1 ? "en" : "") : "", a.notes.length ? a.notes.length + " Notiz" + (a.notes.length > 1 ? "en" : "") : ""].filter(Boolean).join(" · ");
        const notes = a.notes.filter(n => n.t).map(n => "📝 " + esc(n.t.length > 120 ? n.t.slice(0, 120) + " …" : n.t)).join("<br>");
        const d = item(flagHtml(a.sticky) + "<b>" + esc(cite(law, nm)) + "</b> " + esc(titleOf(nm)) + '<div class="gl-sub">' + esc(info) + (notes ? "<br>" + notes : "") + "</div>", () => openNorm(law.id, nm.i), "gl-tocn");
        shown.push(d);
      });
    });
  }

  /* ---------- Querverweise im Gesetzestext ---------- */
  const LAWNAMES = [["gg", /^(des |das |dem )?Grundgesetz(es)?\b/], ["bgb", /^(des |dem )?Bürgerlichen Gesetzbuch(s|es)?\b/], ["vwvfg", /^(des |dem )?Verwaltungsverfahrensgesetz(es)?\b/],
    ["bbg", /^(des |dem )?Bundesbeamtengesetz(es)?\b/], ["aeuv", /^(des |dem )?Vertrag(s|es)? über die Arbeitsweise der Europäischen Union/], ["euv", /^(des |dem )?Vertrag(s|es)? über die Europäische Union/], ["grch", /^(der )?Charta der Grundrechte/]];
  const REF_RE = /(§§?|Artikels?|Art\.)\s*(\d+[a-z]?)\b((?:\s*(?:Abs\.|Absatzes|Absatz|Absätze|Absätzen)\s*(\d+[a-z]?)(?:\s*(?:bis|und|-|–)\s*\d+[a-z]?\b)?)?(?:\s*(?:Satz|Sätze|Sätzen|S\.)\s*\d+(?:\s*(?:bis|und|-|–)\s*\d+[a-z]?\b)?)?(?:\s*(?:Nr\.|Nummer|Nummern)\s*\d+[a-z]?(?:\s*(?:bis|und|-|–)\s*\d+[a-z]?\b)?)?(?:\s*(?:Buchstabe|Buchst\.)\s*[a-z]\b)?)|\b(Absatzes|Absatz|Absätze|Absätzen|Abs\.)\s*(\d+[a-z]?)\b((?:\s*(?:bis|und|-|–)\s*\d+[a-z]?\b)?(?:\s*(?:Satz|Sätze|Sätzen|S\.)\s*\d+(?:\s*(?:bis|und|-|–)\s*\d+[a-z]?\b)?)?(?:\s*(?:Nr\.|Nummer|Nummern)\s*\d+[a-z]?(?:\s*(?:bis|und|-|–)\s*\d+[a-z]?\b)?)?)/g;
  // genaue Fundstelle aus dem Verweistext: „Abs. 2 bis 4 Satz 1 Nr. 2“
  function specFromRef(t) {
    const sp = {}, g = (re, k) => { const m = t.match(re); if (m) sp[k] = m[1] + (m[3] ? (/und/.test(m[2]) ? "," : "-") + m[3] : ""); };
    g(/(?:Abs\.|Absatzes|Absatz|Absätze|Absätzen)\s*(\d+[a-z]?)(?:\s*(bis|und|-|–)\s*(\d+[a-z]?))?/, "abs");
    g(/(?:Satz|Sätze|Sätzen|S\.)\s*(\d+)(?:\s*(bis|und|-|–)\s*(\d+))?/, "satz");
    g(/(?:Nr\.|Nummer|Nummern)\s*(\d+[a-z]?)(?:\s*(bis|und|-|–)\s*(\d+[a-z]?))?/, "nr");
    return sp;
  }
  // Ziel-Gesetz aus dem Text hinter dem Verweis: „… des Bürgerlichen Gesetzbuchs“, „… BGB“, „dieses Gesetzes“
  function targetLaw(rest, law) {
    const r = rest.replace(/^\s*,?\s*/, "");
    if (/^dieses (Gesetzes|Grundgesetzes|Vertrags|Buches|Abschnitts|Titels)/.test(r)) return law;
    const ab = r.match(/^([A-ZÄÖÜ][A-Za-zÄÖÜäöü]{1,9})\b/);
    if (ab) { const l = allLaws().find(x => x.abk === ab[1]); if (l) return cache[l.id] || null; }
    for (const [id, re] of LAWNAMES) if (re.test(r)) return cache[id] || null;
    const g = r.match(/^(?:des|der|dem|im|in der|nach dem)\s+([A-ZÄÖÜ][\wÄÖÜäöüß-]+(?:\s+[\wÄÖÜäöüß-]+){0,5})/);
    if (g) {
      const f = fold(g[1]);
      const l = allLaws().find(x => cache[x.id] && fold(x.name).slice(0, Math.max(8, fold(x.name).length - 3)) === f.slice(0, Math.max(8, fold(x.name).length - 3)));
      if (l) return cache[l.id];
      // „des Absatzes“, „der Nummer“ usw. gehören zum eigenen Gesetz, sonst ein fremdes, unbekanntes Gesetz
      if (/^(absatz|absatze|satz|nummer|buchstabe|vorschrift|frist|behorde|antrag|ersten|zweiten|dritten|vierten|beteiligten|bund|lander|landes|verwaltungsakt)/.test(f)) return law;
      return /(gesetz|ordnung|buch|verordnung|vertrag|abkommen|ubereinkommen|richtlinie|charta|statut|protokoll)/.test(f.split(" ").slice(0, 4).join(" ")) ? null : law;
    }
    return law;
  }
  function linkRefs(root, law, nm) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const text = node.nodeValue; REF_RE.lastIndex = 0;
      const found = []; let m, prev = null;
      while ((m = REF_RE.exec(text))) {
        let tl, n, abs;
        // „§ 48 Abs. 1 und Abs. 2“: das zweite „Abs.“ gehört zu § 48
        const gap = prev ? text.slice(prev.end, m.index) : "";
        if (!m[1] && prev && gap.length <= 40 && !/[.;:]/.test(gap) && /^[\s,]*((Satz|S\.|Nr\.|Nummer)\s*\d+[a-z]?[\s,]*)*(und|oder|sowie|bis|,)?[\s\d,]*(und|oder|sowie|bis)?\s*$/.test(gap)) {
          const tl2 = cache[prev.law], t2 = tl2 && tl2.norms.find(x => (x.n || x.bez) === prev.n);
          if (t2 && t2.abs && t2.abs.some(a => a.nr === m[6])) { found.push([m.index, m.index + m[0].length, prev.law, prev.n, specFromRef(m[0])]); prev.end = m.index + m[0].length; }
          continue;
        }
        if (m[1]) {
          tl = targetLaw(text.slice(m.index + m[0].length, m.index + m[0].length + 90), law);
          if (!tl) continue;
          const unit = m[1][0] === "§" ? "§" : "Art.";
          const t = tl.norms.find(x => x.n === m[2] && (!x.u || x.u === unit));
          if (!t || (tl === law && t === nm && !m[4])) continue;
          n = t.n; abs = specFromRef(m[3] || "");
        } else {
          if (!nm.abs || nm.abs.length < 2) continue;
          const nx = text.slice(m.index + m[0].length, m.index + m[0].length + 40);
          if (/^\s*,?\s*(des|der|dem)\s/.test(nx)) continue;
          if (!nm.abs.some(a => a.nr === m[6])) continue;
          tl = law; n = nm.n || nm.bez; abs = specFromRef(m[0]);
        }
        found.push([m.index, m.index + m[0].length, tl.id, n, abs]);
        prev = m[1] ? { law: tl.id, n, end: m.index + m[0].length } : null;
      }
      if (!found.length) return;
      const frag = document.createDocumentFragment(); let p0 = 0;
      found.forEach(([a, b, id, n, abs]) => {
        frag.append(text.slice(p0, a));
        const el = document.createElement("a"); el.href = "#"; el.className = "gl-ref"; el.dataset.law = id; el.dataset.n = n; ["abs", "satz", "nr"].forEach(k => { if (abs && abs[k]) el.dataset[k] = abs[k]; });
        el.textContent = text.slice(a, b); frag.appendChild(el); p0 = b;
      });
      frag.append(text.slice(p0));
      node.replaceWith(frag);
    });
  }
  // Zitate wie „§ 35 Satz 1 VwVfG“ oder „Art. 20 Abs. 3 GG“ in beliebigem Text verlinken (Lexikon)
  function linkCites(root) {
    const abks = allLaws().map(l => l.abk).sort((a, b) => b.length - a.length).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (!abks.length) return;
    const re = new RegExp("(§|Art\\.)\\s*(\\d+[a-z]?)((?:\\s*(?:Abs\\.|Satz|Nr\\.)\\s*\\d+[a-z]?(?:\\s*(?:bis|und)\\s*\\d+[a-z]?\\b)?)*)\\s+(" + abks.join("|") + ")\\b", "g");
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const nodes = [];
    while (w.nextNode()) if (!w.currentNode.parentElement.closest("a")) nodes.push(w.currentNode);
    nodes.forEach(node => {
      const t = node.nodeValue; re.lastIndex = 0; let m, p0 = 0; const frag = document.createDocumentFragment(); let any = false;
      while ((m = re.exec(t))) {
        const l = allLaws().find(x => x.abk === m[4]); if (!l) continue;
        const sp = specFromRef(m[3] || "");
        frag.append(t.slice(p0, m.index));
        const a = document.createElement("a"); a.href = "#"; a.className = "lnk-law"; a.dataset.law = l.id; a.dataset.n = m[2];
        ["abs", "satz", "nr"].forEach(k => { if (sp[k]) a.dataset[k] = sp[k]; });
        a.textContent = m[0]; frag.appendChild(a); p0 = m.index + m[0].length; any = true;
      }
      if (!any) return;
      frag.append(t.slice(p0)); node.replaceWith(frag);
    });
  }
  function openNorm(id, i, abs) { view = { t: "norm", id, i, abs: abs || "", back: { q: q.value, filter, view: view.t === "norm" ? view.back && view.back.view : view } }; render(); body.scrollTop = 0;
    const h = body.querySelector(".gl-abs.hit"); if (h && h.offsetTop > body.clientHeight * .5) body.scrollTop = Math.max(0, h.offsetTop - 70); }
  function renderNorm() {
    const law = cache[view.id], nm = law && law.norms[view.i];
    if (!nm) { view = { t: "home" }; return render(); }
    const nav = document.createElement("div"); nav.className = "gl-nav";
    const bt = (t, title, fn, dis) => { const b = document.createElement("button"); b.textContent = t; b.title = title; b.disabled = !!dis; b.addEventListener("mousedown", e => e.preventDefault()); b.onclick = fn; nav.appendChild(b); return b; };
    bt("‹ Zurück", "Zurück zur Liste (Esc)", back);
    const sp = document.createElement("span"); sp.className = "spacer"; nav.appendChild(sp);
    bt("◂", "Vorherige Vorschrift", () => openNorm(view.id, view.i - 1), view.i <= 0);
    bt("▸", "Nächste Vorschrift", () => openNorm(view.id, view.i + 1), view.i >= law.norms.length - 1);
    body.appendChild(nav);
    const path = headPath(law, nm);
    if (path.length) { const p = document.createElement("div"); p.className = "gl-path small"; path.forEach((h, j) => { const a = document.createElement("a"); a.href = "#"; a.textContent = h.bez + (h.titel ? " " + h.titel : ""); a.onclick = e => { e.preventDefault(); filter = law.id; q.value = ""; view = { t: "law", id: law.id, k: law.heads.indexOf(h) }; render(); }; if (j) p.append(" › "); p.appendChild(a); }); body.appendChild(p); }
    const h = document.createElement("div"); h.className = "gl-ntitle";
    const ann = annOf(law, nm, false);
    h.innerHTML = flagHtml(ann && ann.sticky) + "<b>" + esc(nm.bez + " " + law.abk) + "</b>" + (titleOf(nm) ? " " + esc(titleOf(nm)) : "") + (nm.nat && !nm.titel ? ' <span class="gl-nat" title="Das Grundgesetz hat keine amtlichen Artikelüberschriften">nichtamtl. Überschrift</span>' : "");
    body.appendChild(h);
    const acts = document.createElement("div"); acts.className = "gl-acts";
    const ab = (t, title, fn) => { const b = document.createElement("button"); b.innerHTML = t; b.title = title; b.addEventListener("mousedown", e => e.preventDefault()); b.onclick = fn; acts.appendChild(b); };
    ab("§ Verweis einfügen", "„" + cite(law, nm) + "“ an der Schreibmarke in die Mitschrift setzen (klickbar)", () => insertRef(law, nm));
    ab("❝ Wortlaut einfügen", "Den ganzen Text als Gesetzes-Box in die Mitschrift einfügen", () => insertText(law, nm));
    ab("⧉", "Text mit Fundstelle kopieren", () => { navigator.clipboard && navigator.clipboard.writeText(cite(law, nm) + (titleOf(nm) ? " – " + titleOf(nm) : "") + "\n" + nm.text).then(() => flash("Kopiert")).catch(() => {}); });
    ab("🔖 Klebezettel", "Farbigen Klebezettel mit Beschriftung auf diese Vorschrift kleben", () => { const o = body.querySelector(".gl-stform"); if (o) { o.remove(); return; } stickyForm(law, nm, acts); });
    ab("✎ Notiz", "Notiz zu dieser Vorschrift schreiben", () => addNote(law, nm, -1, ""));
    ab("🏷 Schlagwort", "Eigenes Schlagwort für diese Vorschrift (wird bei der Suche gefunden)", () => { const t = prompt("Schlagwort für " + cite(law, nm) + ":"); if (!t || !t.trim()) return; const key = law.id + "|" + (nm.n || nm.bez); (meta.tags[key] = meta.tags[key] || []).push(t.trim()); saveMeta(); render(); });
    body.appendChild(acts);
    const tags = meta.tags[law.id + "|" + (nm.n || nm.bez)] || [];
    const kws = LAW_KEYWORDS.filter(([, r]) => r === law.id + "|" + nm.n).map(x => x[0]);
    if (tags.length || kws.length) {
      const tg = document.createElement("div"); tg.className = "gl-tags";
      tags.forEach((t, j) => { const c = document.createElement("span"); c.className = "lex-tag note"; c.textContent = "🏷 " + t + " "; const x = document.createElement("button"); x.textContent = "✕"; x.title = "Schlagwort entfernen"; x.onclick = () => { tags.splice(j, 1); saveMeta(); render(); }; c.appendChild(x); tg.appendChild(c); });
      kws.forEach(t => { const c = document.createElement("span"); c.className = "lex-tag"; c.textContent = t; c.title = "Stichwort aus dem Schlagwortverzeichnis"; tg.appendChild(c); });
      body.appendChild(tg);
    }
    const txt = document.createElement("div"); txt.className = "gl-text";
    const parts = nm.abs && nm.abs.length > 1 ? nm.abs : [{ nr: "", html: nm.html || '<p class="small">(kein Text)</p>' }];
    const conts = [];
    parts.forEach((a, ai) => {
      const w = document.createElement("div"); w.className = "gl-abs" + (view.abs && inAbs(nm, view.abs, a) ? " hit" : "");
      const tx = document.createElement("div"); tx.className = "gl-abstext"; tx.innerHTML = a.html; w.appendChild(tx); conts.push(tx);
      const t = document.createElement("span"); t.className = "gl-absacts";
      const mkb = (l, title, fn) => { const b = document.createElement("button"); b.textContent = l; b.title = title; b.onclick = fn; b.addEventListener("mousedown", e => e.preventDefault()); t.appendChild(b); };
      if (a.nr) {
        mkb("§", "Verweis „" + cite(law, nm, a.nr) + "“ einfügen", () => insertRef(law, nm, a.nr));
        mkb("❝", "Nur diesen Absatz als Wortlaut einfügen", () => insertText(law, nm, a.nr));
      }
      if (parts.length > 1) mkb("✎", "Notiz zu diesem Absatz", () => addNote(law, nm, ai, ""));
      if (t.children.length) w.appendChild(t);
      txt.appendChild(w);
      if (ann) ann.notes.filter(n => n.a === ai).forEach(n => { const ne = noteEl(law, nm, ann, n); ne.dataset.id = n.id; txt.appendChild(ne); });
    });
    conts.forEach(c => linkRefs(c, law, nm));
    paintMarks(conts, ann);
    body.appendChild(txt);
    if (ann) { const rest = ann.notes.filter(n => !(n.a >= 0 && n.a < parts.length)); if (rest.length) { const nb = document.createElement("div"); nb.className = "gl-notes"; rest.forEach(n => { const ne = noteEl(law, nm, ann, n); ne.dataset.id = n.id; nb.appendChild(ne); }); body.appendChild(nb); } }
    const words = fold((view.back && view.back.q) || "").split(/[\s,;]+/).filter(w => w.length > 2 && !/^(art\.?|abs\.?)$/.test(w) && !/^\d/.test(w));
    if (words.length) highlight(txt, words);
    // Markieren mit der Maus
    txt.addEventListener("mouseup", e => setTimeout(() => {
      const sel = getSelection();
      const hl = e.target.closest && e.target.closest(".gl-hl");
      if ((!sel.rangeCount || sel.isCollapsed) && hl) {
        const m = ann.marks[+hl.dataset.mi];
        const ai = conts.findIndex(c => c.contains(hl));
        showBar(e.clientX, e.clientY, { color: c => { m.c = c; saveMeta(); render(); }, remove: () => { ann.marks.splice(ann.marks.indexOf(m), 1); annTidy(law, nm); saveMeta(); render(); }, note: () => addNote(law, nm, ai, conts[ai] ? conts[ai].textContent.slice(m.s, m.e) : "") });
        return;
      }
      if (!sel.rangeCount || sel.isCollapsed) { hideBar(); return; }
      const r = sel.getRangeAt(0);
      if (!txt.contains(r.commonAncestorContainer)) return;
      const segs = [];
      conts.forEach((c, ai) => {
        if (!r.intersectsNode(c)) return;
        const s0 = c.contains(r.startContainer) ? posIn(c, r.startContainer, r.startOffset) : 0;
        const e0 = c.contains(r.endContainer) ? posIn(c, r.endContainer, r.endOffset) : c.textContent.length;
        if (e0 > s0) segs.push({ a: ai, s: s0, e: e0 });
      });
      if (!segs.length) return;
      const quote = sel.toString().trim();
      const rect = r.getBoundingClientRect();
      showBar(rect.left + rect.width / 2, rect.top, {
        color: c => { const a = annOf(law, nm, true); segs.forEach(g => { a.marks = a.marks.filter(m => !(m.a === g.a && m.s < g.e && m.e > g.s)); a.marks.push(Object.assign({ c }, g)); }); sel.removeAllRanges(); saveMeta(); render(); },
        note: () => { sel.removeAllRanges(); addNote(law, nm, segs[0].a, quote); },
        remove: ann && ann.marks.some(m => segs.some(g => m.a === g.a && m.s < g.e && m.e > g.s)) ? () => { ann.marks = ann.marks.filter(m => !segs.some(g => m.a === g.a && m.s < g.e && m.e > g.s)); annTidy(law, nm); sel.removeAllRanges(); saveMeta(); render(); } : null
      });
    }, 0));
    const hit = txt.querySelector(".gl-abs.hit"); if (hit) setTimeout(() => hit.scrollIntoView({ block: "center" }), 0);
    const foot = document.createElement("div"); foot.className = "gl-foot small";
    foot.textContent = "Quelle: " + law.src + (law.stand ? " · " + law.stand : "");
    body.appendChild(foot);
  }
  function highlight(root, words) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(n => {
      const t = n.nodeValue, ft = fold(t);
      if (ft.length !== t.length) return;
      let k = -1, w = "";
      for (const x of words) { const i = ft.indexOf(x); if (i >= 0 && (k < 0 || i < k)) { k = i; w = x; } }
      if (k < 0) return;
      const m = document.createElement("mark"); const r = document.createRange(); r.setStart(n, k); r.setEnd(n, k + w.length); r.surroundContents(m);
    });
  }
  function back() {
    const b = view.back || {};
    q.value = b.q || ""; filter = b.filter || filter;
    view = b.view && b.view.t !== "norm" ? b.view : { t: "home" };
    render();
  }

  /* ---------- Hinzufügen: Bundesgesetze und Europarecht ---------- */
  function renderAdd() {
    const box = document.createElement("div"); box.className = "gl-add";
    box.innerHTML =
      '<button class="gl-back">‹ Zurück</button>' +
      '<h4>Bundesgesetz hinzufügen</h4>' +
      '<p class="small">Alle Gesetze und Verordnungen des Bundes in der aktuellen amtlichen Fassung von gesetze-im-internet.de (über ein tägliches Archiv auf GitHub). Braucht Internet.</p>' +
      '<input class="gl-tocq" type="search" placeholder="Name oder Abkürzung, z. B. BGB, VwGO, Verwaltungsgerichtsordnung …" autocomplete="off" spellcheck="false">' +
      '<div class="gl-tocres"></div>' +
      '<p class="small">Ohne Internet oder falls das Laden nicht klappt: auf <b>gesetze-im-internet.de</b> beim Gesetz auf <b>XML</b> klicken, die ZIP-Datei speichern und hier einlesen. ' +
      '<button class="gl-file">📂 Datei einlesen …</button><input type="file" accept=".zip,.xml,.html,.htm,.txt" hidden></p>' +
      '<h4>Europarecht (EUV, AEUV, Grundrechtecharta)</h4>' +
      '<p class="small">1. Vertrag auf EUR-Lex öffnen. 2. Dort mit <b>Strg+A</b> alles markieren und mit <b>Strg+C</b> kopieren (oder die Seite mit Strg+S speichern und oben als Datei einlesen). 3. Unten einfügen und „Einlesen“ klicken.</p>' +
      '<div class="gl-eu"></div>' +
      '<textarea class="gl-paste" placeholder="Text von EUR-Lex hier einfügen (Strg+V) …"></textarea>' +
      '<div class="gl-row"><select class="gl-eusel"></select><button class="primary gl-eugo">Einlesen</button><span class="gl-msg small"></span></div>';
    body.appendChild(box);
    const msg = box.querySelector(".gl-msg"), say = (t, err) => { msg.textContent = t; msg.classList.toggle("err", !!err); };
    box.querySelector(".gl-back").onclick = () => { view = { t: "home" }; render(); };
    const eu = box.querySelector(".gl-eu"), esel = box.querySelector(".gl-eusel");
    BUILTIN.filter(b => b.kind === "eu").forEach(b => {
      const row = document.createElement("div"); row.className = "gl-eurow";
      row.innerHTML = "<b>" + esc(b.abk) + "</b> " + esc(b.name) + " " + (cache[b.id] ? '<span class="lex-tag note">eingelesen</span>' : '<span class="lex-tag">fehlt</span>') + ' <a target="_blank" rel="noopener" href="' + eurlex(b.celex) + '">EUR-Lex öffnen ↗</a>';
      eu.appendChild(row);
      const o = document.createElement("option"); o.value = b.id; o.textContent = "als " + b.abk + " einlesen"; if (view.eu === b.id) o.selected = true; esel.appendChild(o);
    });
    const ta = box.querySelector(".gl-paste");
    ta.addEventListener("keydown", e => e.stopPropagation());
    const guessEU = t => { const f = fold(t.slice(0, 4000)); if (/charta der grundrechte/.test(f)) return "grch"; if (/arbeitsweise der europaischen union/.test(f)) return "aeuv"; if (/vertrag uber die europaische union/.test(f)) return "euv"; return ""; };
    ta.addEventListener("input", () => { const g = guessEU(ta.value); if (g) esel.value = g; });
    async function importEU(text) {
      const id = esel.value, info = lawInfo(id);
      const law = parseEU(text, id, info);
      await storeLaw(law, info);
      say(law.norms.length + " Artikel eingelesen.");
      return law;
    }
    box.querySelector(".gl-eugo").onclick = async () => {
      if (!ta.value.trim()) { say("Zuerst den Text einfügen.", true); ta.focus(); return; }
      try { const law = await importEU(ta.value); ta.value = ""; filter = law.id; view = { t: "law", id: law.id }; flash(law.abk + ": " + law.norms.length + " Artikel eingelesen"); render(); }
      catch (e) { say(e.message, true); }
    };
    // Datei
    const fi = box.querySelector("input[type=file]");
    box.querySelector(".gl-file").onclick = () => fi.click();
    fi.onchange = async () => {
      const f = fi.files[0]; if (!f) return;
      try {
        if (/\.(html?|txt)$/i.test(f.name)) {
          const raw = await f.text();
          const text = /\.html?$/i.test(f.name) ? htmlToLines(raw).join("\n") : raw;
          const g = guessEU(text); if (g) esel.value = g;
          const law = await importEU(text); filter = law.id; view = { t: "law", id: law.id }; render(); return;
        }
        const xml = /\.zip$/i.test(f.name) ? await unzipFirstXml(await f.arrayBuffer()) : await f.text();
        await importGII(xml, f.name.replace(/\.(zip|xml)$/i, ""));
      } catch (e) { say(e.message, true); }
      fi.value = "";
    };
    // Bundesgesetze aus dem Verzeichnis
    const tq = box.querySelector(".gl-tocq"), tres = box.querySelector(".gl-tocres");
    tq.addEventListener("keydown", e => e.stopPropagation());
    let tT = 0;
    tq.addEventListener("input", () => { clearTimeout(tT); tT = setTimeout(showToc, 150); });
    async function showToc() {
      const f = fold(tq.value.trim());
      tres.innerHTML = "";
      if (f.length < 2) return;
      if (!toc) {
        tres.innerHTML = '<div class="small">Verzeichnis wird geladen …</div>';
        try {
          const xml = await (await fetch(MIRROR + "toc.xml")).text();
          toc = [...new DOMParser().parseFromString(xml, "application/xml").getElementsByTagName("item")].map(it => {
            const title = ws((it.getElementsByTagName("title")[0] || {}).textContent), link = ws((it.getElementsByTagName("link")[0] || {}).textContent);
            const slug = (link.match(/gesetze-im-internet\.de\/([^/]+)\//) || [])[1] || "";
            return { title, slug, ft: fold(title), fs: fold(slug.replace(/_/g, " ")) };
          }).filter(x => x.slug);
        } catch (e) { tres.innerHTML = '<div class="gl-msg err small">Das Verzeichnis konnte nicht geladen werden (keine Internetverbindung?). Lade die XML-Datei von gesetze-im-internet.de und lies sie über „Datei einlesen“ ein.</div>'; return; }
        tres.innerHTML = "";
      }
      const words = f.split(/\s+/);
      const hits = toc.map(x => ({ x, s: x.fs === f ? 100 : x.fs.startsWith(f) ? 60 : words.every(w => x.ft.includes(w) || x.fs.includes(w)) ? 30 - Math.min(20, x.title.length / 20) : 0 })).filter(h => h.s > 0).sort((a, b) => b.s - a.s).slice(0, 25);
      if (!hits.length) { tres.innerHTML = '<div class="small">Kein Gesetz gefunden.</div>'; return; }
      hits.forEach(({ x }) => {
        const d = document.createElement("div"); d.className = "gl-item";
        d.innerHTML = '<div class="gl-it">' + esc(x.title) + '</div><div class="gl-sub">' + esc(x.slug) + (allLaws().some(l => l.slug === x.slug) ? " · schon vorhanden (wird aktualisiert)" : "") + "</div>";
        d.onclick = () => fetchLaw(x, d);
        tres.appendChild(d);
      });
    }
    async function fetchLaw(x, d) {
      d.classList.add("busy"); say("Lade " + x.title + " …");
      try {
        const lst = await fetch(MIRROR_API + encodeURIComponent(x.slug) + "?ref=data");
        if (!lst.ok) throw new Error(lst.status === 403 ? "GitHub erlaubt gerade keine weiteren Abrufe (Limit pro Stunde). Bitte später nochmal versuchen oder die XML-Datei selbst einlesen." : "Gesetz nicht gefunden (" + lst.status + ").");
        const files = await lst.json();
        const fx = (Array.isArray(files) ? files : []).find(f => /\.xml$/i.test(f.name));
        if (!fx) throw new Error("Für dieses Gesetz gibt es keine XML-Datei.");
        const xml = await (await fetch(fx.download_url || MIRROR + "items/" + x.slug + "/" + fx.name)).text();
        await importGII(xml, x.slug, x.title);
      } catch (e) { say(e.message, true); }
      d.classList.remove("busy");
    }
    async function importGII(xml, slug, title) {
      const pre = parseGII(xml, "tmp", null);
      const slugId = fold(slug || pre.abk || "gesetz").replace(/[^a-z0-9]+/g, "").slice(0, 30) || "gesetz";
      const bi = BUILTIN.find(b => b.slug === slugId || fold(b.abk) === fold(pre.abk));
      const id = bi ? bi.id : slugId;
      const info = bi || { id, abk: pre.abk || slug, name: pre.name || title || slug, kind: "de", slug: slug || "" };
      pre.id = id;
      await storeLaw(pre, info);
      filter = id; view = { t: "law", id }; q.value = "";
      flash((info.abk || pre.abk) + " eingelesen: " + pre.norms.length + " Vorschriften");
      render();
    }
    // vorhandene, eingelesene Gesetze verwalten
    const own = (meta.laws || []).concat(BUILTIN.filter(b => b.kind === "eu" && cache[b.id]));
    if (own.length) {
      const h = document.createElement("h4"); h.textContent = "Eingelesene Gesetze"; box.appendChild(h);
      own.forEach(l => {
        const r = document.createElement("div"); r.className = "gl-eurow";
        r.innerHTML = "<b>" + esc(l.abk) + "</b> " + esc(l.name) + " ";
        const del = document.createElement("button"); del.className = "danger"; del.textContent = "Entfernen"; del.onclick = async () => {
          if (!confirm(l.abk + " entfernen?")) return;
          try { await removeEntry(lawFile(l.id)); } catch (e) {}
          meta.laws = meta.laws.filter(x => x.id !== l.id); saveMeta(); delete cache[l.id]; if (filter === l.id) filter = "all"; render();
        };
        r.appendChild(del); box.appendChild(r);
      });
    }
    const upd = document.createElement("p"); upd.className = "small";
    upd.innerHTML = "GG, VwVfG, BGB und BBG sind fest eingebaut. <button class=\"gl-upd\">⟳ Eingebaute Gesetze aktualisieren</button>";
    box.appendChild(upd);
    upd.querySelector(".gl-upd").onclick = async () => {
      for (const b of BUILTIN.filter(x => x.kind === "de")) {
        try {
          say("Aktualisiere " + b.abk + " …");
          const lst = await fetch(MIRROR_API + b.slug + "?ref=data"); if (!lst.ok) throw new Error("GitHub-Limit oder keine Verbindung (" + lst.status + ")");
          const fx = (await lst.json()).find(f => /\.xml$/i.test(f.name));
          const law = parseGII(await (await fetch(fx.download_url)).text(), b.id, b);
          await storeLaw(law, b);
        } catch (e) { say(b.abk + ": " + e.message, true); return; }
      }
      say("Aktualisiert: " + BUILTIN.filter(x => x.kind === "de").map(b => b.abk + " (" + (cache[b.id].stand || "") + ")").join(", "));
    };
  }

  /* ---------- Öffnen / Schließen ---------- */
  let flashT;
  function flash(t) { $("glexState").textContent = t; clearTimeout(flashT); flashT = setTimeout(() => { $("glexState").textContent = ""; }, 3000); }
  function open(term) {
    if (panel.hidden && lsGet("mitschriften-glex-dock")) setDock(true);
    panel.hidden = false; $("btnGlex").classList.add("on");
    if (term != null) { q.value = term; sel = 0; if (view.t === "norm" || view.t === "add") view = { t: "home" }; }
    render(); q.focus(); q.select();
  }
  // Daneben andocken: nimmt die Spalte der „PDF daneben“ ein; deren Zustand (split-open) bleibt unberührt
  let dockTools = false;
  const docked = () => document.body.classList.contains("glex-docked");
  function setDock(on) {
    if (on === docked()) return;
    if (on && innerWidth < 1800 && !document.body.classList.contains("tools-closed")) { setToolsOpen(false); dockTools = true; }
    if (!on && dockTools) { dockTools = false; if (!document.body.classList.contains("split-open") || innerWidth >= 1800) setToolsOpen(true); }
    document.body.classList.toggle("glex-docked", on);
    $("glexDock").classList.toggle("on", on);
    $("glexDock").title = on ? "Wieder als kleines Fenster öffnen" : "Gesetzbuch neben der Datei öffnen (wie „PDF daneben“)";
    lsSet("mitschriften-glex-dock", on ? "1" : "");
    lawTipHide();
    dispatchEvent(new Event("resize"));
  }
  function close() { panel.hidden = true; $("btnGlex").classList.remove("on"); if (docked()) { setDock(false); lsSet("mitschriften-glex-dock", "1"); } }
  function toggle() {
    const s = getSelection(), t = s && !s.isCollapsed && !panel.contains(s.anchorNode) ? s.toString().trim() : "";
    if (!panel.hidden && !t) close(); else open(t && t.length < 80 ? t : null);
  }
  async function show(id, n, abs) {
    if (panel.hidden && lsGet("mitschriften-glex-dock")) setDock(true);
    panel.hidden = false; $("btnGlex").classList.add("on");
    await loadAll();
    const law = cache[id];
    if (!law) { view = { t: "add", eu: (lawInfo(id) || {}).kind === "eu" ? id : "" }; render(); flash("Dieses Gesetz ist noch nicht eingelesen."); return; }
    const nm = law.norms.find(x => x.n === n || x.bez === n);
    if (!nm) { q.value = n + " " + law.abk; view = { t: "home" }; render(); return; }
    view = { t: "home" }; q.value = "";
    openNorm(id, nm.i, abs);
  }
  async function peek(id, n, abs) {
    if (!(id in cache)) { await loadMeta(); await getLaw(id); }
    const law = cache[id];
    const nm = law && law.norms.find(x => x.n === n || x.bez === n);
    if (!nm) return null;
    const sp = specOf(abs);
    const cp = citePart(nm, sp);
    return { title: cite(law, nm, sp), sub: titleOf(nm), text: cp.text, html: cp.html, part: cp.part, partTxt: specTxt(sp).trim(), stand: law.stand || "", name: law.name };
  }
  // für @-Erwähnungen im Text: Treffer der Suche als Verweise
  async function mentionHits(qs) {
    let res = (await search(qs)).filter(r => r.t === "norm").slice(0, 8);
    // halb getippte Abkürzung, z. B. „§ 35 VwV“
    const m = !res.length && fold(qs).match(/^(§+|art\.?|artikel)?\s*(\d+[a-z]?)\s*(?:(?:abs\.?|absatz)\s*(\d+[a-z]?))?\s*([a-z][\w-]*)$/);
    if (m) allLaws().forEach(l => { const law = cache[l.id]; if (!law || !fold(l.abk).startsWith(m[4])) return; const nm = law.norms.find(x => x.n === m[2]); if (nm) res.push({ law, nm, abs: m[3] ? { abs: m[3] } : "" }); });
    return res.map(r => ({ label: cite(r.law, r.nm, r.abs), sub: titleOf(r.nm), html: refHtml(r.law, r.nm, r.abs), why: r.why }));
  }
  body.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("a.gl-ref");
    if (!a) return;
    e.preventDefault();
    const s = getSelection(); if (s && !s.isCollapsed) return;
    lawTipHide();
    const law = cache[a.dataset.law], nm = law && law.norms.find(x => (x.n || x.bez) === a.dataset.n);
    const sp = {}; ["abs", "satz", "nr"].forEach(k => { if (a.dataset[k]) sp[k] = a.dataset[k]; });
    if (nm) openNorm(law.id, nm.i, Object.keys(sp).length ? sp : "");
  });
  body.addEventListener("mouseover", e => { const a = e.target.closest && e.target.closest("a.gl-ref"); if (a) lawTip(a); });
  body.addEventListener("mouseout", e => { if (e.target.closest && e.target.closest("a.gl-ref")) tipHideSoon(); });
  body.addEventListener("scroll", lawTipHide);
  $("btnGlex").onclick = toggle;
  $("btnGlex").addEventListener("mousedown", e => e.preventDefault());
  $("glexClose").onclick = close;
  $("glexDock").onclick = () => setDock(!docked());
  $("glexResize").addEventListener("pointerdown", e => {
    e.preventDefault();
    const sx = e.clientX, sw = panel.offsetWidth;
    document.body.classList.add("gl-dragging");
    const mv = ev => document.body.style.setProperty("--glex-w", Math.max(300, Math.min(innerWidth * .7, sw - (ev.clientX - sx))) + "px");
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); document.body.classList.remove("gl-dragging"); lsSet("mitschriften-glex-w", panel.offsetWidth); dispatchEvent(new Event("resize")); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  });
  { const w = +lsGet("mitschriften-glex-w"); if (w > 250) document.body.style.setProperty("--glex-w", w + "px"); }
  $("glexAdd").onclick = () => { q.value = ""; view = { t: "add" }; render(); };
  $("glexMarks").onclick = () => { q.value = ""; view = view.t === "marks" ? { t: "home" } : { t: "marks" }; render(); };
  q.addEventListener("input", () => { sel = 0; if (view.t === "norm" || view.t === "add") view = { t: filter === "all" ? "home" : "law", id: filter }; render(); });
  q.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); if (!shown.length) return;
      sel = Math.max(0, Math.min(shown.length - 1, sel + (e.key === "ArrowDown" ? 1 : -1)));
      shown.forEach((el, k) => el.classList.toggle("sel", k === sel)); shown[sel].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") { e.preventDefault(); const el = shown[sel] || shown[0]; if (el) el.click(); }
    else if (e.key === "Escape") { e.preventDefault(); if (view.t === "norm") back(); else if (q.value) { q.value = ""; render(); } else close(); }
  });
  panel.addEventListener("keydown", e => {
    if (e.target === q || /INPUT|TEXTAREA|SELECT/.test(e.target.nodeName)) return;
    if (e.key === "Escape") { e.preventDefault(); if (view.t === "norm") back(); else close(); }
    if (view.t === "norm" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { const law = cache[view.id]; const i = view.i + (e.key === "ArrowRight" ? 1 : -1); if (law && i >= 0 && i < law.norms.length) openNorm(view.id, i); }
  });
  document.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "g") { e.preventDefault(); toggle(); }
  });
  function reset() { meta = null; metaLoading = null; Object.keys(cache).forEach(k => delete cache[k]); if (!panel.hidden) render(); }
  return { open, close, toggle, show, peek, mentionHits, linkCites, preload: loadAll, reset, search, getLaw, parseGII, parseEU, htmlToLines, unzipFirstXml, cite, _cache: cache, _view: () => view };
})();
