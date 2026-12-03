"use strict";

/* ================= Modernes Design: Umschalten ================= */
// Im HUB gestartet: Einstellung kommt vom HUB (App-Einstellungen), sonst aus dem Browser-Speicher.
const Design = (() => {
  const nat = window.mitschriftenNative;
  const get = () => {
    let d = null;
    try { if (nat && nat.getDesign) d = nat.getDesign(); } catch (e) {}
    if (d !== "modern" && d !== "classic") d = localStorage.getItem("mitschriften-design");
    return d === "modern" ? "modern" : "classic";
  };
  const apply = d => {
    document.documentElement.classList.toggle("modern", d === "modern");
    const b = document.getElementById("btnDesign");
    if (b) b.title = d === "modern" ? "Design: modern. Klicken für das klassische Design" : "Design: klassisch. Klicken für das moderne Design";
  };
  const set = d => {
    try { localStorage.setItem("mitschriften-design", d); } catch (e) {}
    try { if (nat && nat.setDesign) nat.setDesign(d); } catch (e) {}
    apply(d);
  };
  apply(get());
  const btn = document.getElementById("btnDesign");
  if (btn) btn.addEventListener("click", () => set(document.documentElement.classList.contains("modern") ? "classic" : "modern"));
  return { get, set };
})();
