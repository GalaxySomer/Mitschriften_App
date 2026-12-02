"use strict";

/* ================= Python-Code mit Hervorhebung und Autovervollständigung ================= */
const Py = (() => {
  const KW = ["False", "None", "True", "and", "as", "assert", "async", "await", "break", "class", "continue", "def", "del", "elif", "else", "except",
    "finally", "for", "from", "global", "if", "import", "in", "is", "lambda", "match", "case", "nonlocal", "not", "or", "pass", "raise", "return", "try", "while", "with", "yield"];
  const BI = ["abs", "all", "any", "ascii", "bin", "bool", "breakpoint", "bytearray", "bytes", "callable", "chr", "classmethod", "compile", "complex", "delattr",
    "dict", "dir", "divmod", "enumerate", "eval", "exec", "filter", "float", "format", "frozenset", "getattr", "globals", "hasattr", "hash", "help", "hex", "id",
    "input", "int", "isinstance", "issubclass", "iter", "len", "list", "locals", "map", "max", "memoryview", "min", "next", "object", "oct", "open", "ord", "pow",
    "print", "property", "range", "repr", "reversed", "round", "set", "setattr", "slice", "sorted", "staticmethod", "str", "sum", "super", "tuple", "type", "vars", "zip",
    "Exception", "ValueError", "TypeError", "KeyError", "IndexError", "ZeroDivisionError", "RuntimeError", "StopIteration", "NameError", "AttributeError", "FileNotFoundError"];
  const MODS = {
    math: ["pi", "e", "tau", "inf", "nan", "sqrt", "pow", "exp", "log", "log2", "log10", "sin", "cos", "tan", "asin", "acos", "atan", "atan2", "degrees", "radians",
      "floor", "ceil", "trunc", "fabs", "factorial", "gcd", "lcm", "comb", "perm", "isclose", "hypot", "fsum", "prod", "isqrt"],
    random: ["random", "randint", "randrange", "choice", "choices", "shuffle", "sample", "uniform", "seed", "gauss"],
    os: ["path", "listdir", "getcwd", "chdir", "mkdir", "makedirs", "remove", "rename", "walk", "environ", "system", "sep"],
    sys: ["argv", "exit", "path", "platform", "version", "stdin", "stdout", "stderr", "maxsize"],
    time: ["time", "sleep", "perf_counter", "strftime", "localtime", "monotonic"],
    datetime: ["datetime", "date", "time", "timedelta", "timezone"],
    json: ["load", "loads", "dump", "dumps"],
    re: ["match", "search", "findall", "finditer", "sub", "split", "compile", "fullmatch", "IGNORECASE"],
    collections: ["Counter", "defaultdict", "deque", "namedtuple", "OrderedDict"],
    itertools: ["product", "permutations", "combinations", "count", "cycle", "chain", "accumulate", "groupby", "islice", "repeat"],
    string: ["ascii_letters", "ascii_lowercase", "ascii_uppercase", "digits", "hexdigits", "punctuation"],
    np: ["array", "zeros", "ones", "arange", "linspace", "sum", "mean", "max", "min", "sqrt", "dot", "reshape", "random", "pi"],
    plt: ["plot", "show", "xlabel", "ylabel", "title", "legend", "grid", "figure", "scatter", "bar", "hist", "savefig", "subplots"]
  };
  const METHODS = ["append", "extend", "insert", "pop", "remove", "sort", "reverse", "index", "count", "copy", "clear",
    "split", "join", "strip", "lstrip", "rstrip", "replace", "upper", "lower", "capitalize", "title", "startswith", "endswith", "find", "format", "isdigit", "isalpha", "zfill", "encode", "decode",
    "keys", "values", "items", "get", "update", "setdefault", "add", "discard", "union", "intersection", "difference"];
  // Codeblöcke (Vorlagen): ${…} sind Felder, die man mit Tab nacheinander ausfüllt
  const SNIPS = [
    [["for", "schleife"], "for-Schleife mit range", "for ${i} in range(${10}):\n    ${pass}"],
    [["for", "schleife"], "for-Schleife über eine Liste", "for ${element} in ${liste}:\n    ${pass}"],
    [["for", "schleife"], "for mit enumerate (Nummer + Element)", "for ${i}, ${element} in enumerate(${liste}):\n    ${pass}"],
    [["for", "schleife"], "for über ein Dictionary", "for ${schluessel}, ${wert} in ${d}.items():\n    ${pass}"],
    [["while", "schleife"], "while-Schleife", "while ${bedingung}:\n    ${pass}"],
    [["while", "schleife"], "Endlosschleife mit break", "while True:\n    ${pass}\n    if ${bedingung}:\n        break"],
    [["if", "wenn"], "if", "if ${bedingung}:\n    ${pass}"],
    [["if", "wenn"], "if / else", "if ${bedingung}:\n    ${pass}\nelse:\n    ${pass}"],
    [["if", "wenn"], "if / elif / else", "if ${bedingung}:\n    ${pass}\nelif ${bedingung2}:\n    ${pass}\nelse:\n    ${pass}"],
    [["if", "main"], "if __name__ == \"__main__\"", "if __name__ == \"__main__\":\n    ${main()}"],
    [["elif"], "elif-Zweig", "elif ${bedingung}:\n    ${pass}"],
    [["else"], "else-Zweig", "else:\n    ${pass}"],
    [["def", "funktion"], "Funktion", "def ${name}(${parameter}):\n    ${pass}"],
    [["def", "funktion"], "Funktion mit return", "def ${name}(${x}):\n    ${ergebnis = x}\n    return ${ergebnis}"],
    [["class", "klasse"], "Klasse mit __init__", "class ${Name}:\n    def __init__(self, ${wert}):\n        self.${wert} = ${wert}\n\n    def ${methode}(self):\n        ${pass}"],
    [["try", "fehler"], "try / except", "try:\n    ${pass}\nexcept ${Exception} as e:\n    print(\"Fehler:\", e)"],
    [["try", "fehler"], "try / except / finally", "try:\n    ${pass}\nexcept ${Exception} as e:\n    print(\"Fehler:\", e)\nfinally:\n    ${pass}"],
    [["with", "datei", "open"], "Datei lesen", "with open(\"${datei.txt}\", encoding=\"utf-8\") as f:\n    ${inhalt = f.read()}"],
    [["with", "datei", "open"], "Datei Zeile für Zeile lesen", "with open(\"${datei.txt}\", encoding=\"utf-8\") as f:\n    for zeile in f:\n        ${print(zeile.strip())}"],
    [["with", "datei", "open"], "Datei schreiben", "with open(\"${datei.txt}\", \"w\", encoding=\"utf-8\") as f:\n    f.write(${text})"],
    [["match", "fall"], "match / case", "match ${wert}:\n    case ${1}:\n        ${pass}\n    case _:\n        ${pass}"],
    [["liste", "comprehension"], "Listen-Abstraktion", "[${x} for ${x} in ${liste} if ${bedingung}]"],
    [["input", "eingabe"], "Zahl einlesen", "${zahl} = int(input(\"${Zahl eingeben: }\"))"]
  ];
  const FUNCLIKE = new Set([...BI.filter(b => /^[a-z]/.test(b)), ...Object.values(MODS).flat().filter(x => !/^(pi|e|tau|inf|nan|path|environ|sep|argv|platform|version|stdin|stdout|stderr|maxsize|ascii_\w+|digits|hexdigits|punctuation|IGNORECASE)$/.test(x)), ...METHODS]);

  /* ---------- Hervorhebung ---------- */
  const KWS = new Set(KW), BIS = new Set(BI);
  function highlight(src) {
    let out = "", i = 0, prev = "";
    const n = src.length;
    const span = (cls, s) => '<span class="' + cls + '">' + esc(s) + "</span>";
    while (i < n) {
      const rest = src.slice(i);
      let m;
      if (rest[0] === "#") { m = rest.match(/^#[^\n]*/); out += span("c-com", m[0]); i += m[0].length; continue; }
      if ((m = rest.match(/^([rRbBuUfF]{0,2})('''|""")/))) {
        const q = m[2], end = src.indexOf(q, i + m[0].length);
        const s = end < 0 ? rest : src.slice(i, end + 3);
        out += span("c-str", s); i += s.length; prev = "str"; continue;
      }
      if ((m = rest.match(/^([rRbBuUfF]{0,2})(['"])/))) {
        const q = m[2];
        let j = i + m[0].length;
        while (j < n && src[j] !== q && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
        const s = src.slice(i, Math.min(n, j + 1));
        out += span("c-str", s); i += s.length; prev = "str"; continue;
      }
      if ((m = rest.match(/^(0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(\d[\d_]*\.?[\d_]*|\.\d[\d_]*)([eE][+-]?\d+)?j?)/)) && !/[A-Za-z_]/.test(src[i - 1] || "")) {
        out += span("c-num", m[0]); i += m[0].length; prev = "num"; continue;
      }
      if ((m = rest.match(/^@[A-Za-z_][\w.]*/)) && /(^|\n)\s*$/.test(src.slice(0, i))) { out += span("c-dec", m[0]); i += m[0].length; continue; }
      if ((m = rest.match(/^[A-Za-z_À-ɏ][\wÀ-ɏ]*/))) {
        const w = m[0];
        let cls = null;
        if (prev === "def") cls = "c-fn";
        else if (prev === "class") cls = "c-cls";
        else if (w === "True" || w === "False" || w === "None") cls = "c-const";
        else if (KWS.has(w)) cls = "c-kw";
        else if (w === "self" || w === "cls") cls = "c-self";
        else if (BIS.has(w) && src[i - 1] !== ".") cls = "c-bi";
        else if (/^\s*\(/.test(src.slice(i + w.length))) cls = "c-call";
        out += cls ? span(cls, w) : esc(w);
        prev = w === "def" || w === "class" ? w : "id";
        i += w.length; continue;
      }
      if (/\s/.test(rest[0])) { out += rest[0]; i++; continue; }
      out += span("c-op", rest[0]); prev = "op"; i++;
    }
    return out;
  }

  /* ---------- Vorschläge ---------- */
  function suggest(src, pos) {
    const before = src.slice(0, pos);
    const line = before.slice(before.lastIndexOf("\n") + 1);
    if (/#/.test(line.replace(/(["'])(?:\\.|(?!\1).)*\1/g, ""))) return null;          // im Kommentar
    const quotes = (line.match(/(?<!\\)["']/g) || []).length;
    if (quotes % 2) return null;                                                          // im String
    const m = before.match(/([A-Za-z_]\w*)\.([A-Za-z_]\w*)?$/);
    let prefix, list;
    if (m) {
      prefix = m[2] || "";
      const obj = m[1];
      const alias = new RegExp("^\\s*import\\s+(\\w+)\\s+as\\s+" + obj + "\\b", "m").exec(src);
      const mod = MODS[obj] ? obj : alias && MODS[alias[1]] ? alias[1] : obj === "numpy" ? "np" : obj === "pyplot" ? "plt" : null;
      list = mod ? MODS[mod].map(w => ({ w, k: "mod" })) : METHODS.map(w => ({ w, k: "meth" }));
      // Attribute, die im Code schon an diesem Namen benutzt werden
      const re = new RegExp("\\b" + obj + "\\.([A-Za-z_]\\w*)", "g");
      let x;
      while ((x = re.exec(src))) if (!list.some(l => l.w === x[1])) list.unshift({ w: x[1], k: "local" });
    } else {
      const w = before.match(/[A-Za-z_]\w*$/);
      if (!w) return null;
      prefix = w[0];
      const words = new Set();
      const re = /\b[A-Za-z_]\w*\b/g;
      let x;
      const clean = src.replace(/#[^\n]*/g, "").replace(/(["'])(?:\\.|(?!\1).)*\1/g, "");
      while ((x = re.exec(clean))) if (x.index + x[0].length !== pos) words.add(x[0]);
      list = [...words].filter(w => !KWS.has(w) && !BIS.has(w) && w.length > 1).map(w => ({ w, k: "local" }))
        .concat(KW.map(w => ({ w, k: "kw" })), BI.map(w => ({ w, k: "bi" })),
          /^\s*(import|from)\s+\w*$/.test(line) ? Object.keys(MODS).filter(k => k.length > 2).concat(["numpy", "matplotlib"]).map(w => ({ w, k: "mod" })) : []);
    }
    const lp = prefix.toLowerCase();
    const seen = new Set();
    const res = list.filter(c => c.w !== prefix && c.w.toLowerCase().startsWith(lp) && !seen.has(c.w) && seen.add(c.w))
      .sort((a, b) => (b.w.startsWith(prefix) - a.w.startsWith(prefix)) || (a.k === "local" ? -1 : 0) - (b.k === "local" ? -1 : 0) || a.w.length - b.w.length || a.w.localeCompare(b.w))
      .slice(0, 8);
    let items = res;
    // Vorlagen nur am Zeilenanfang, ab zwei Buchstaben
    if (!m && prefix.length >= 2 && line.trim() === prefix) {
      const sn = [];
      SNIPS.forEach(([keys, label, body]) => { const key = keys.find(k => k.startsWith(lp)); if (key) sn.push({ w: key, k: "snip", label, body }); });
      if (sn.length) {
        items = [];
        const used = new Set();
        res.forEach(it => { items.push(it); sn.forEach((x, j) => { if (x.w === it.w && !used.has(j)) { items.push(x); used.add(j); } }); });
        sn.forEach((x, j) => { if (!used.has(j)) items.push(x); });
        items = items.slice(0, 12);
      }
    }
    if (!items.length || (!prefix && !m)) return null;
    return { prefix, items };
  }
  return { highlight, suggest, FUNCLIKE, KWS };
})();
