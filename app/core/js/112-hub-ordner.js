"use strict";

/* ================= Ordner über den HUB =================
   Im HUB greift Skriva nicht über die Ordnerauswahl des Browsers zu (die nach jedem Neustart erneut gefragt hat),
   sondern über den HUB. Der HUB merkt sich den Ordner; beim nächsten Start ist er sofort wieder offen.
   HubDir bildet die wenigen Funktionen eines FileSystemDirectoryHandle nach, die Skriva benutzt. */
const HubFs = window.hubFs && typeof window.hubFs.root === "function" ? window.hubFs : null;
const MIME = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml",
  txt: "text/plain", csv: "text/csv", json: "application/json", html: "text/html", md: "text/markdown", py: "text/x-python" };
const mimeOf = name => MIME[(name.split(".").pop() || "").toLowerCase()] || "";
function hubErr(name, msg) { const e = new Error(msg); e.name = name; return e; }
class HubFile {
  constructor(parts) { this.parts = parts; this.kind = "file"; this.name = parts[parts.length - 1]; }
  async getFile() {
    const r = await HubFs.read(this.parts);
    return new File([r.data], this.name, { lastModified: Math.round(r.mtime || Date.now()), type: mimeOf(this.name) });
  }
  async createWritable() {
    const chunks = [], parts = this.parts;
    return {
      async write(d) { if (d && typeof d === "object" && d.type === "write" && "data" in d) d = d.data; chunks.push(d); },
      async close() { const buf = new Uint8Array(await new Blob(chunks).arrayBuffer()); await HubFs.write(parts, buf); }
    };
  }
  async move(dir, newName) { const to = [...dir.parts, newName || this.name]; await HubFs.move(this.parts, to); this.parts = to; this.name = to[to.length - 1]; }
}
class HubDir {
  constructor(parts, name) { this.parts = parts; this.kind = "directory"; this.name = name || parts[parts.length - 1]; this.native = true; }
  async getDirectoryHandle(name, opt) {
    const p = [...this.parts, name], st = await HubFs.stat(p);
    if (!st) { if (opt && opt.create) await HubFs.mkdir(p); else throw hubErr("NotFoundError", "„" + name + "“ gibt es nicht."); }
    else if (st.kind !== "dir") throw hubErr("TypeMismatchError", "„" + name + "“ ist kein Ordner.");
    return new HubDir(p);
  }
  async getFileHandle(name, opt) {
    const p = [...this.parts, name], st = await HubFs.stat(p);
    if (!st) { if (opt && opt.create) await HubFs.touch(p); else throw hubErr("NotFoundError", "„" + name + "“ gibt es nicht."); }
    else if (st.kind !== "file") throw hubErr("TypeMismatchError", "„" + name + "“ ist ein Ordner.");
    return new HubFile(p);
  }
  async removeEntry(name) { await HubFs.remove([...this.parts, name]); }
  async *entries() { for (const e of await HubFs.list(this.parts)) yield [e.name, e.kind === "dir" ? new HubDir([...this.parts, e.name]) : new HubFile([...this.parts, e.name])]; }
  async *values() { for await (const [, h] of this.entries()) yield h; }
  async *keys() { for await (const [n] of this.entries()) yield n; }
}
const hubRoot = info => new HubDir([], info.name);
