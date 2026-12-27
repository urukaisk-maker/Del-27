/* DEL 27 v23 · Botón Inicio + cierre por scroll para modales no enlazados */
import { bindModalScrollDismiss } from "./app.js";
(function () {
  "use strict";
  var btn = null, reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function modosOcultos() {
    return document.fullscreenElement || /(^|\s)(party-mode|waiting-room-mode|countdown-only-mode|audio-only-mode|attract-mode|new-year-celebration)(\s|$)/.test(document.body.className || "");
  }
  function activa() {
    return document.querySelector(".nav-tab.is-active, [role=tab][aria-selected=true], [data-tab].is-active");
  }
  function enInicio() {
    var a = activa();
    return !a || (a.dataset.tab || a.id || "").indexOf("inicio") >= 0 || /inicio/i.test(a.textContent || "");
  }
  function actualizar() {
    if (!btn) return;
    btn.hidden = modosOcultos() || (enInicio() && window.scrollY < 80);
  }
  function irInicio() {
    var t = document.getElementById("tab-inicio") || document.querySelector("[data-tab=inicio], [aria-controls=panel-inicio]");
    if (t && !t.classList.contains("is-active") && t.getAttribute("aria-selected") !== "true") t.click();
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    actualizar();
  }
  function asegurarBoton() {
    if (btn) return;
    btn = document.getElementById("btn-ir-inicio");
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "btn-ir-inicio";
      btn.className = "btn-ir-inicio";
      btn.type = "button";
      btn.textContent = "↑ Inicio";
      btn.setAttribute("aria-label", "Ir al inicio");
      document.body.appendChild(btn);
    }
    btn.addEventListener("click", irInicio);
    actualizar();
  }
  function dismissDialog(d) {
    if (!d || !d.open) return;
    d.dispatchEvent(new Event("cancel", { cancelable: true }));
    if (d.open) {
      var c = d.querySelector("[data-close], [data-cerrar], [data-cerrar-atajos], .modal-close, button[aria-label*=Cerrar], button[title*=Cerrar]");
      if (!c) c = Array.prototype.find.call(d.querySelectorAll("button"), function (b) {
        return /cerrar|✕|×|close/i.test((b.textContent || "") + " " + (b.getAttribute("aria-label") || ""));
      });
      if (c) c.click();
    }
    if (d.open && d.close) d.close();
  }
  function bindIfNeeded(d) {
    if (!d || d.dataset.scrollDismissBound === "1") return;
    d.dataset.scrollDismissBound = "1";
    bindModalScrollDismiss(d, function () { dismissDialog(d); });
  }
  function bindPendientes() {
    bindIfNeeded(document.getElementById("shortcuts-dialog"));
    document.querySelectorAll("dialog[id*=noche], dialog[class*=noche], [role=dialog][id*=noche]").forEach(bindIfNeeded);
  }
  window.addEventListener("scroll", actualizar, { passive: true });
  document.addEventListener("click", function () { setTimeout(actualizar, 0); }, true);
  document.addEventListener("keydown", function () { setTimeout(actualizar, 0); });
  document.addEventListener("fullscreenchange", actualizar);
  var obs = new MutationObserver(actualizar);
  obs.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { asegurarBoton(); setTimeout(bindPendientes, 0); });
  } else {
    asegurarBoton(); bindPendientes();
  }
})();
