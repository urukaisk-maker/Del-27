import {
  createWish,
  exportUserData,
  getCelebrated2027,
  getGuestMode,
  getLocalStats,
  getMilestones,
  getSettings,
  getWishes,
  importUserData,
  reactToWish,
  removeWish,
  resetLocalStats,
  setCelebrated2027,
  setGuestMode,
  setMilestones,
  setSettings,
  setWishCompleted,
  setStorageErrorHandler,
  subscribeStateChanges,
  toggleWishFavorite
} from "./state.js";
import {
  getCountdownParts,
  shouldPersistCelebrated2027
} from "./utils.js";

const tabs = Array.from(document.querySelectorAll("[role='tab']"));
const panels = Array.from(document.querySelectorAll("[data-panel]"));
const status = document.getElementById("app-status");
const modeStatus = document.getElementById("mode-status");
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
let reducedMotion = motionPreference.matches;
const toastRegion = document.getElementById("toast-region");
let toastTimer = 0;
let countdownTitle = "00d 00:00:00";
let countdownFinished = false;
let lastAppBadgeDays = -1;
let lowBatteryMode = false;
let currentRadioTitle = "";
let radioIsPlaying = false;
let appSettings = getSettings();
let waitingRoomTimer = 0;
let waitingRoomQuoteIndex = 0;
const connectionSaveStatus = document.getElementById("connection-save-status");
const networkConnection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;

function scheduleIdleTask(callback, timeout = 1200) {
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(callback, { timeout });
  } else {
    window.setTimeout(callback, 0);
  }
}

function updateConnectionSaveStatus() {
  const effectiveType = networkConnection?.effectiveType;
  connectionSaveStatus.hidden = !(
    networkConnection?.saveData === true ||
    effectiveType === "slow-2g" ||
    effectiveType === "2g"
  );
}

networkConnection?.addEventListener?.("change", updateConnectionSaveStatus);
updateConnectionSaveStatus();

function showToast(message) {
  toastRegion.textContent = message;
  toastRegion.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastRegion.classList.remove("is-visible"), 3600);
}

function updateModeStatus() {
  const messages = [];
  if (getGuestMode()) messages.push("Modo invitado activo");
  if (wakeLockSentinel && !wakeLockSentinel.released) messages.push("Pantalla encendida");
  modeStatus.textContent = messages.join(" · ");
  modeStatus.hidden = messages.length === 0;
}

function announceRadioDuck() {
  window.dispatchEvent(new CustomEvent("del27:radio-duck", {
    detail: { factor: 0.3, duration: 2000 }
  }));
}

export function bindModalScrollDismiss(dialog, dismiss) {
  const protectedControlSelector = "input, select, textarea, [role='slider']";
  let lastScrollY = window.scrollY;
  let scrollDirection = 0;
  let scrollDistance = 0;
  let wheelDistance = 0;
  let wheelDirection = 0;
  let wheelResetTimer = 0;
  let protectedInteractionUntil = 0;
  let ignorePageScrollUntil = 0;
  let lastPageScrollAt = 0;
  let backdropDismissTimer = 0;
  let dismissalPending = false;
  let touchStart = null;

  function isOutsideContent(x, y) {
    const bounds = dialog.getBoundingClientRect();
    return x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom;
  }

  function dialogCanScrollFurther(deltaY) {
    // Solo un diálogo con scroll propio (overflow auto/scroll) puede
    // seguir desplazándose; en el resto, cualquier gesto vertical vale.
    const overflowY = window.getComputedStyle(dialog).overflowY;
    if (!["auto", "scroll", "overlay"].includes(overflowY)) return false;
    // Dedo hacia arriba (deltaY < 0): el contenido bajaría aún más.
    // Dedo hacia abajo: el contenido subiría aún más.
    if (deltaY < 0) {
      return dialog.scrollTop + dialog.clientHeight < dialog.scrollHeight - 1;
    }
    return deltaY > 0 && dialog.scrollTop > 0;
  }

  function eventTargetsProtectedControl(event) {
    return event.composedPath().some((target) =>
      target instanceof Element &&
      dialog.contains(target) &&
      target.matches(protectedControlSelector)
    );
  }

  function bodyBlocksScroll() {
    return [document.body, document.documentElement].some((element) => {
      const overflow = window.getComputedStyle(element).overflowY;
      return overflow === "hidden" || overflow === "clip";
    });
  }

  function noteModalInteraction(event) {
    if (eventTargetsProtectedControl(event)) {
      protectedInteractionUntil = Date.now() + 700;
    }
    ignorePageScrollUntil = Date.now() + 300;
  }

  function resetOnOpenChange() {
    dismissalPending = false;
    lastScrollY = window.scrollY;
    scrollDirection = 0;
    scrollDistance = 0;
    wheelDistance = 0;
    touchStart = null;
    protectedInteractionUntil = 0;
    ignorePageScrollUntil = 0;
    lastPageScrollAt = 0;
    window.clearTimeout(backdropDismissTimer);
    backdropDismissTimer = 0;
    if (dialog.open) window.clearTimeout(wheelResetTimer);
  }

  function dismissOnce() {
    if (dismissalPending || !dialog.open) return;
    dismissalPending = true;
    window.clearTimeout(backdropDismissTimer);
    dismiss();
  }

  function scheduleBackdropDismiss() {
    if (bodyBlocksScroll()) {
      dismissOnce();
      return;
    }
    const observedScrollAt = lastPageScrollAt;
    window.clearTimeout(backdropDismissTimer);
    backdropDismissTimer = window.setTimeout(() => {
      backdropDismissTimer = 0;
      if (dialog.open && lastPageScrollAt === observedScrollAt) dismissOnce();
    }, 180);
  }

  dialog.addEventListener("scroll", () => {
    ignorePageScrollUntil = Date.now() + 300;
  }, { passive: true });
  dialog.addEventListener("focusin", (event) => {
    if (eventTargetsProtectedControl(event)) {
      protectedInteractionUntil = Date.now() + 700;
    }
  });
  dialog.addEventListener("input", () => {
    protectedInteractionUntil = Date.now() + 700;
  }, { capture: true, passive: true });
  dialog.addEventListener("change", () => {
    protectedInteractionUntil = Date.now() + 700;
  }, { capture: true, passive: true });

  window.addEventListener("wheel", (event) => {
    if (!dialog.open) return;
    if (eventTargetsProtectedControl(event)) {
      noteModalInteraction(event);
      return;
    }

    if (!isOutsideContent(event.clientX, event.clientY)) {
      noteModalInteraction(event);
      return;
    }

    const multiplier = event.deltaMode === WheelEvent.DOM_DELTA_LINE
      ? 16
      : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
        ? window.innerHeight
        : 1;
    const delta = event.deltaY * multiplier;
    const direction = Math.sign(delta);
    if (direction && direction !== wheelDirection) wheelDistance = 0;
    wheelDirection = direction;
    wheelDistance += delta;
    window.clearTimeout(wheelResetTimer);
    wheelResetTimer = window.setTimeout(() => {
      wheelDistance = 0;
      wheelDirection = 0;
    }, 180);
    if (Math.abs(wheelDistance) >= 50) scheduleBackdropDismiss();
  }, { capture: true, passive: true });

  window.addEventListener("touchstart", (event) => {
    if (!dialog.open) return;
    const touch = event.touches[0];
    if (!touch) return;
    if (eventTargetsProtectedControl(event)) {
      noteModalInteraction(event);
      touchStart = null;
      return;
    }
    const outside = isOutsideContent(touch.clientX, touch.clientY);
    if (!outside) noteModalInteraction(event);
    touchStart = { x: touch.clientX, y: touch.clientY, outside };
  }, { capture: true, passive: true });

  window.addEventListener("touchmove", (event) => {
    if (!dialog.open || !touchStart) return;
    const touch = event.touches[0];
    if (!touch) return;
    const deltaY = touch.clientY - touchStart.y;
    const deltaX = touch.clientX - touchStart.x;
    if (Math.abs(deltaY) < 50 || Math.abs(deltaY) <= Math.abs(deltaX)) return;

    // Gesto sobre el fondo (escritorio/ventana ancha): comportamiento previo.
    if (touchStart.outside && isOutsideContent(touch.clientX, touch.clientY)) {
      touchStart = null;
      scheduleBackdropDismiss();
      return;
    }

    // En móvil el modal ocupa casi toda la pantalla y apenas hay fondo
    // tocable: el gesto de scroll empieza dentro. Si el contenido aún
    // puede desplazarse en esa dirección, se deja scrollear y se reinicia
    // el origen; al llegar al límite, el siguiente tramo de 50 px cierra.
    if (dialogCanScrollFurther(deltaY)) {
      touchStart = { x: touch.clientX, y: touch.clientY, outside: false };
      return;
    }
    touchStart = null;
    dismissOnce();
  }, { capture: true, passive: true });

  window.addEventListener("touchend", () => {
    touchStart = null;
  }, { capture: true, passive: true });
  window.addEventListener("touchcancel", () => {
    touchStart = null;
  }, { capture: true, passive: true });

  window.addEventListener("scroll", () => {
    const currentY = window.scrollY;
    const delta = currentY - lastScrollY;
    lastScrollY = currentY;
    if (delta) {
      lastPageScrollAt = Date.now();
      window.clearTimeout(backdropDismissTimer);
      backdropDismissTimer = 0;
    }
    if (!dialog.open) {
      scrollDirection = 0;
      scrollDistance = 0;
      return;
    }
    if (
      bodyBlocksScroll() ||
      Date.now() < protectedInteractionUntil ||
      Date.now() < ignorePageScrollUntil
    ) {
      scrollDirection = 0;
      scrollDistance = 0;
      return;
    }

    const direction = Math.sign(delta);
    if (!direction) return;
    if (direction !== scrollDirection) scrollDistance = 0;
    scrollDirection = direction;
    scrollDistance += delta;
    if (Math.abs(scrollDistance) >= 60) dismissOnce();
  }, { passive: true });

  new MutationObserver(resetOnOpenChange).observe(dialog, {
    attributes: true,
    attributeFilter: ["open"]
  });
}

function updateAttractTimer() {
  window.clearTimeout(attractTimer);
  attractTimer = 0;
  if (!partyMode || !appSettings.attractEnabled) {
    document.body.classList.remove("attract-mode");
    return;
  }
  attractTimer = window.setTimeout(() => {
    if (document.hidden) return;
    document.body.classList.add("attract-mode");
    if (!reducedMotion && !appSettings.reduceStimuli && !document.hidden && !ambientFireworksTimer) {
      ambientFireworksTimer = window.setInterval(() => launchFireworks(1), 2800);
    }
  }, 120000);
}

function leaveAttractMode() {
  if (!document.body.classList.contains("attract-mode")) return;
  document.body.classList.remove("attract-mode");
  updateAttractTimer();
}

function handlePartyInteraction() {
  if (!partyMode) return;
  leaveAttractMode();
  updateAttractTimer();
}

function setCountdownOnly(enabled) {
  document.body.classList.toggle("countdown-only-mode", enabled);
  countdownOnlyToggle.setAttribute("aria-pressed", String(enabled));
  countdownOnlyToggle.textContent = enabled ? "Salir de solo cuenta atrás" : "Solo cuenta atrás";
  if (enabled) countdownOnlyExit.focus();
  else countdownOnlyToggle.focus();
  if (enabled && !partyMode) void startPartyMode();
}

const waitingRoomQuotes = [
  "Que la calma también encuentre su sitio en el año que empieza.",
  "Una nueva vuelta al sol trae espacio para volver a intentarlo.",
  "Lo mejor de la noche es compartir el momento.",
  "Que 2027 llegue con salud, compañía y buenos comienzos."
];
const waitingRoomQuote = document.getElementById("waiting-room-quote");
const waitingRoomToggle = document.getElementById("waiting-room-toggle");

function rotateWaitingRoomQuote() {
  waitingRoomQuoteIndex = (waitingRoomQuoteIndex + 1) % waitingRoomQuotes.length;
  waitingRoomQuote.textContent = waitingRoomQuotes[waitingRoomQuoteIndex];
}

function setWaitingRoomMode(enabled) {
  window.clearInterval(waitingRoomTimer);
  waitingRoomTimer = 0;
  if (enabled) {
    if (partyMode) void stopPartyMode();
    activateTab(tabs[0], false, false);
    waitingRoomQuoteIndex = 0;
    waitingRoomQuote.textContent = waitingRoomQuotes[waitingRoomQuoteIndex];
    waitingRoomQuote.hidden = false;
    document.body.classList.add("waiting-room-mode");
    waitingRoomTimer = window.setInterval(rotateWaitingRoomQuote, 30000);
    return;
  }
  document.body.classList.remove("waiting-room-mode");
  waitingRoomQuote.hidden = true;
  waitingRoomToggle.focus();
}

window.showToast = showToast;
setStorageErrorHandler(showToast);

const bottomChromeHiddenClass = "bottom-chrome-hidden";
const bottomChromeHideThreshold = 60;
let lastChromeScrollY = window.scrollY;
let downwardScrollAnchor = lastChromeScrollY;
let chromeScrollDirection = 0;
let chromeScrollFrame = 0;

function bottomChromeShouldStayVisible() {
  return (
    document.body.classList.contains("audio-only-mode") ||
    document.body.classList.contains("party-mode") ||
    document.body.classList.contains("countdown-only-mode") ||
    document.querySelector("dialog[open]") !== null
  );
}

function showBottomChrome() {
  document.body.classList.remove(bottomChromeHiddenClass);
  lastChromeScrollY = window.scrollY;
  downwardScrollAnchor = lastChromeScrollY;
  chromeScrollDirection = 0;
}

function updateBottomChromeOnScroll() {
  chromeScrollFrame = 0;
  const currentY = window.scrollY;
  const difference = currentY - lastChromeScrollY;
  const documentHeight = Math.max(
    document.documentElement.scrollHeight,
    document.body.scrollHeight
  );
  const nearTop = currentY <= 80;
  const nearBottom = currentY + window.innerHeight >= documentHeight - 100;

  if (bottomChromeShouldStayVisible() || nearTop || nearBottom) {
    showBottomChrome();
  } else if (difference < 0) {
    showBottomChrome();
  } else if (difference > 0) {
    if (chromeScrollDirection !== 1) {
      downwardScrollAnchor = lastChromeScrollY;
      chromeScrollDirection = 1;
    }
    if (currentY - downwardScrollAnchor >= bottomChromeHideThreshold) {
      document.body.classList.add(bottomChromeHiddenClass);
    }
  }

  lastChromeScrollY = currentY;
}

window.addEventListener("scroll", () => {
  if (chromeScrollFrame) return;
  chromeScrollFrame = window.requestAnimationFrame(updateBottomChromeOnScroll);
}, { passive: true });

document.addEventListener("pointerdown", showBottomChrome, { passive: true });
document.addEventListener("click", showBottomChrome, true);
document.addEventListener("pointermove", (event) => {
  if (
    document.body.classList.contains(bottomChromeHiddenClass) &&
    event.clientY >= window.innerHeight - 200
  ) showBottomChrome();
}, { passive: true });
document.addEventListener("focusin", (event) => {
  if (
    event.target instanceof Element &&
    (event.target.closest(".audio-dock, .main-nav, .header-actions") || bottomChromeShouldStayVisible())
  ) showBottomChrome();
});

const bottomChromeModalObserver = new MutationObserver(() => {
  if (document.querySelector("dialog[open]")) showBottomChrome();
});
for (const dialog of document.querySelectorAll("dialog")) {
  bottomChromeModalObserver.observe(dialog, { attributes: true, attributeFilter: ["open"] });
}

function updateDocumentTitle() {
  const activeTab = tabs.find((tab) => tab.getAttribute("aria-selected") === "true")?.dataset.tab;
  if (activeTab === "inicio") {
    document.title = countdownFinished ? "DEL 27 · ¡Feliz 2027!" : `DEL 27 · ${countdownTitle}`;
  } else if (radioIsPlaying && currentRadioTitle) {
    document.title = `♪ ${currentRadioTitle} — DEL 27`;
  } else if (activeTab === "videos") {
    document.title = "Vídeos — DEL 27";
  } else if (activeTab === "deseos") {
    document.title = "Deseos — DEL 27";
  } else if (activeTab === "musica") {
    document.title = "Música — DEL 27";
  } else {
    document.title = "DEL 27 — Bienvenida 2027";
  }
}

function applyTheme(theme) {
  const acceptedThemes = new Set(["naranja-clasico", "neon-lava", "dorado-27", "nochevieja-casa"]);
  if (!acceptedThemes.has(theme)) return;
  document.documentElement.dataset.theme = theme;
  const themeSelect = document.getElementById("settings-theme-select");
  if (themeSelect) themeSelect.value = theme;
}

function syncTraditionSettings(settings) {
  const values = {
    "countdown-city": settings.countdownTimezone,
    "celebration-name": settings.celebrationName,
    "celebration-signature-setting": settings.celebrationSignature,
    "celebration-languages-toggle": settings.rotateCelebrationLanguages,
    "firework-style-select": settings.fireworkStyle,
    "countdown-words-toggle": settings.finalCountdownWords,
    "reduce-stimuli-toggle": settings.reduceStimuli,
    "equalizer-style-select": settings.equalizerStyle,
    "countdown-speech-toggle": settings.countdownSpeechEnabled
  };
  for (const [id, value] of Object.entries(values)) {
    const control = document.getElementById(id);
    if (!control) continue;
    if (control.type === "checkbox") control.checked = value;
    else control.value = value;
  }
  document.documentElement.classList.toggle("reduce-stimuli", settings.reduceStimuli);
  document.documentElement.dataset.equalizerStyle = settings.equalizerStyle;
  const speechButton = document.getElementById("countdown-speech");
  if (speechButton) speechButton.disabled = !settings.countdownSpeechEnabled || !("speechSynthesis" in window);
}

applyTheme(appSettings.theme);
syncTraditionSettings(appSettings);

function updateLocalStatsUI() {
  const stats = getLocalStats();
  const values = {
    "stats-stations": stats.stationIds.length,
    "stats-videos": stats.videoOpens,
    "stats-countries": stats.countries.length,
    "stats-wishes": getWishes().length
  };
  for (const [id, value] of Object.entries(values)) {
    const element = document.getElementById(id);
    if (element) element.textContent = String(value);
  }
}

let localStatsUpdateScheduled = false;
function scheduleLocalStatsUpdate() {
  if (localStatsUpdateScheduled) return;
  localStatsUpdateScheduled = true;
  scheduleIdleTask(() => {
    localStatsUpdateScheduled = false;
    updateLocalStatsUI();
  });
}

subscribeStateChanges((change) => {
  if (change.type === "settings") {
    const previousTimezone = appSettings.countdownTimezone;
    appSettings = change.value;
    applyTheme(appSettings.theme);
    syncTraditionSettings(appSettings);
    updateModeStatus();
    applyReduceStimuli(appSettings.reduceStimuli);
    if (previousTimezone !== appSettings.countdownTimezone && activeCountdownTarget?.id === "new-year") {
      selectCountdownTarget(getPrimaryCountdownTarget());
    }
    const wakeLockToggle = document.getElementById("wake-lock-toggle");
    const attractToggle = document.getElementById("attract-toggle");
    const partyAttractToggle = document.getElementById("party-attract-toggle");
    if (wakeLockToggle) wakeLockToggle.checked = appSettings.wakeLockEnabled;
    if (attractToggle) attractToggle.checked = appSettings.attractEnabled;
    if (partyAttractToggle) partyAttractToggle.checked = appSettings.attractEnabled;
    if (appSettings.wakeLockEnabled || partyMode) void acquireWakeLock();
    else void releaseWakeLock();
    if (partyMode) updateAttractTimer();
  } else if (change.type === "celebrated") {
    celebrated = change.value;
    updateDocumentTitle();
  } else if (change.type === "guest-mode") {
    const toggle = document.getElementById("guest-mode-toggle");
    if (toggle) toggle.checked = change.value;
    updateModeStatus();
    if (!change.value) {
      appSettings = getSettings();
      applyTheme(appSettings.theme);
      syncTraditionSettings(appSettings);
      document.getElementById("settings-theme-select").value = appSettings.theme;
      document.getElementById("wake-lock-toggle").checked = appSettings.wakeLockEnabled;
      document.getElementById("attract-toggle").checked = appSettings.attractEnabled;
      document.getElementById("party-attract-toggle").checked = appSettings.attractEnabled;
      chimesEnabled = false;
      for (const oscillator of activeChimes) oscillator.stop();
      activeChimes.clear();
      chimeToggle.setAttribute("aria-pressed", "false");
      chimeToggle.setAttribute("aria-label", "Activar campanadas");
      chimeToggle.textContent = "Activar campanadas";
      if (appSettings.wakeLockEnabled || partyMode) void acquireWakeLock();
      else void releaseWakeLock();
      if (partyMode) updateAttractTimer();
      customMilestones = getMilestones();
      renderCustomMilestones(customMilestones);
      if (activeCountdownTarget?.id !== "new-year" &&
          !customMilestones.some((milestone) => milestone.id === activeCountdownTarget?.id)) {
        selectCountdownTarget(getPrimaryCountdownTarget());
      }
      scheduleLocalStatsUpdate();
      renderWishes();
    }
  } else if (change.type === "stats" || change.type === "wishes") {
    scheduleLocalStatsUpdate();
    if (change.type === "wishes") renderWishes();
  } else if (change.type === "milestones") {
    renderCustomMilestones(change.value);
  }
});
scheduleLocalStatsUpdate();

window.updateDel27RadioTitle = (stationName, isPlaying) => {
  currentRadioTitle = typeof stationName === "string"
    ? stationName.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 100)
    : "";
  radioIsPlaying = isPlaying === true;
  updateDocumentTitle();
};

let globalErrorWindowStart = 0;
let globalErrorNoticeShown = false;

function showGlobalErrorNotice() {
  const now = Date.now();
  if (now - globalErrorWindowStart >= 15000) {
    globalErrorWindowStart = now;
    globalErrorNoticeShown = false;
  }
  if (globalErrorNoticeShown) return;
  globalErrorNoticeShown = true;
  for (const busyElement of document.querySelectorAll('[aria-busy="true"]')) {
    busyElement.setAttribute("aria-busy", "false");
  }
  for (const loadingStatus of document.querySelectorAll('[data-state="loading"]')) {
    loadingStatus.dataset.state = "error";
    loadingStatus.textContent = "No se pudo completar esta acción. Vuelve a intentarlo.";
  }
  showToast("Se produjo un problema inesperado. Puedes seguir usando las demás secciones.");
}

window.addEventListener("error", (event) => {
  if (event.target === window || event.error) showGlobalErrorNotice();
});
window.addEventListener("unhandledrejection", () => showGlobalErrorNotice());

function activateTab(tab, moveFocus = false, writeHash = true) {
  const selectedName = tab.dataset.tab;
  for (const currentTab of tabs) {
    const selected = currentTab === tab;
    currentTab.classList.toggle("is-active", selected);
    currentTab.setAttribute("aria-selected", String(selected));
    if (selected) currentTab.setAttribute("aria-current", "page");
    else currentTab.removeAttribute("aria-current");
    currentTab.tabIndex = selected ? 0 : -1;
  }
  for (const panel of panels) {
    const selected = panel.dataset.panel === selectedName;
    panel.hidden = !selected;
    panel.classList.toggle("is-active", selected);
  }
  if (moveFocus) tab.focus();
  updateDocumentTitle();
  if (writeHash) setHashRoute(tab.dataset.tab);
}

window.activateDel27Tab = (name) => {
  const tab = tabs.find((candidate) => candidate.dataset.tab === name);
  if (tab) activateTab(tab);
};

function setHashRoute(route) {
  const nextHash = `#/${route}`;
  if (window.location.hash === nextHash) return;
  window.history.pushState(window.history.state, "", `${window.location.pathname}${window.location.search}${nextHash}`);
}

for (const tab of tabs) {
  tab.addEventListener("click", () => activateTab(tab));
  tab.addEventListener("keydown", (event) => {
    const currentIndex = tabs.indexOf(tab);
    let nextIndex;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = (currentIndex + 1) % tabs.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabs.length - 1;
    if (nextIndex !== undefined) {
      event.preventDefault();
      activateTab(tabs[nextIndex], true);
    }
  });
}

for (const link of document.querySelectorAll("[data-tab-link]")) {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    const tab = tabs.find((candidate) => candidate.dataset.tab === link.dataset.tabLink);
    if (tab) activateTab(tab);
  });
}

const requestedSection = new URLSearchParams(window.location.search).get("seccion");
const requestedTab = tabs.find((tab) => tab.dataset.tab === requestedSection);
if (requestedTab) activateTab(requestedTab, false, false);

const countdownElements = {
  days: document.getElementById("days"),
  hours: document.getElementById("hours"),
  minutes: document.getElementById("minutes"),
  seconds: document.getElementById("seconds")
};
const countdownCaption = document.getElementById("countdown-caption");
const countdownLive = document.getElementById("countdown-live");
const celebrationMessage = document.getElementById("celebration-message");
const celebrationSignature = document.getElementById("celebration-signature");
const finalCountdown = document.getElementById("final-countdown");
const countdownCitySelect = document.getElementById("countdown-city");
const milestoneStatus = document.getElementById("milestone-status");
const milestoneList = document.getElementById("milestone-custom-list");
const chimeToggle = document.getElementById("chime-toggle");
const activeChimes = new Set();
let audioContext = null;
let chimesEnabled = false;
let chimeActivationPending = false;
let countdownInitialized = false;
let lastAnnouncedMinute = "";
let simulationActive = false;
let simulationTimer = 0;
let simulationInterval = 0;
let simulationRemaining = 10;
let celebrationTimer = 0;
let lastFinalBellSecond = -1;
let celebrationLanguageTimer = 0;
let activeCountdownTarget = null;
let countdownTargetReached = false;
let customMilestones = getMilestones();

let celebrated = getCelebrated2027();

function localTimeEpoch(year, month, day, hour, minute, timeZone) {
  const expectedAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  if (timeZone === "UTC") return expectedAsUtc;
  const formatter = new Intl.DateTimeFormat("en", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });
  let guess = expectedAsUtc;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(guess))
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]));
    const observedAsUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second)
    );
    const correction = expectedAsUtc - observedAsUtc;
    guess += correction;
    if (!correction) break;
  }
  return guess;
}

function getPrimaryCountdownTarget() {
  const timezone = appSettings.countdownTimezone;
  const cityName = countdownCitySelect.selectedOptions[0]?.textContent || "Madrid";
  return {
    id: "new-year",
    name: `Año Nuevo 2027 · ${cityName}`,
    epoch: localTimeEpoch(2027, 1, 1, 0, 0, timezone),
    timeZone: timezone
  };
}

function getQuickCountdownTarget(id) {
  const now = new Date();
  if (id === "christmas-eve") {
    let year = now.getFullYear();
    let epoch = localTimeEpoch(year, 12, 24, 0, 0, "Europe/Madrid");
    if (epoch <= now.getTime()) {
      year += 1;
      epoch = localTimeEpoch(year, 12, 24, 0, 0, "Europe/Madrid");
    }
    return { id, name: `Nochebuena ${year}`, epoch, timeZone: "Europe/Madrid" };
  }
  if (id === "tokyo-new-year") {
    return {
      id,
      name: "Fin de año en Tokio",
      epoch: localTimeEpoch(2027, 1, 1, 0, 0, "Asia/Tokyo"),
      timeZone: "Asia/Tokyo"
    };
  }
  if (id === "lunar-new-year") {
    return {
      id,
      name: "Año Nuevo Chino 2027",
      epoch: localTimeEpoch(2027, 2, 6, 0, 0, "Asia/Shanghai"),
      timeZone: "Asia/Shanghai"
    };
  }
  return null;
}

function selectCountdownTarget(target) {
  if (!target || !Number.isFinite(target.epoch)) return;
  activeCountdownTarget = target;
  countdownTargetReached = false;
  countdownFinished = false;
  lastAnnouncedMinute = "";
  for (const button of document.querySelectorAll("[data-countdown-target]")) {
    const selected = button.dataset.countdownTarget === target.id;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  }
  document.body.classList.remove("final-seconds");
  lastFinalBellSecond = -1;
  updateCountdown();
}

function updateCountdownValue(element, value) {
  const currentDigits = Array.from(element.children);
  if (currentDigits.length !== value.length) {
    element.replaceChildren(...Array.from(value, (digit) => {
      const span = document.createElement("span");
      span.className = "countdown-digit";
      span.textContent = digit;
      return span;
    }));
    return;
  }

  for (let index = 0; index < value.length; index += 1) {
    const digit = currentDigits[index];
    if (digit.textContent === value[index]) continue;
    digit.textContent = value[index];
    if (!countdownInitialized || reducedMotion) continue;
    digit.classList.remove("is-flipping");
    void digit.offsetWidth;
    digit.classList.add("is-flipping");
  }
}

function announceCountdown(days, hours, minutes) {
  const parts = [];
  if (days) parts.push(`${days} ${days === 1 ? "día" : "días"}`);
  if (hours) parts.push(`${hours} ${hours === 1 ? "hora" : "horas"}`);
  parts.push(`${minutes} ${minutes === 1 ? "minuto" : "minutos"}`);
  countdownLive.textContent = `Faltan ${parts.join(", ")} para ${activeCountdownTarget.name}.`;
}

const celebrationGreetings = [
  "¡Feliz 2027",
  "Happy 2027",
  "Bonne année 2027",
  "Feliz Ano Novo 2027",
  "Felice 2027"
];

function updateCountdownBadge(days) {
  if (
    typeof navigator.setAppBadge !== "function" ||
    tabs.find((tab) => tab.getAttribute("aria-selected") === "true")?.dataset.tab !== "inicio" ||
    days === lastAppBadgeDays
  ) return;
  lastAppBadgeDays = days;
  try {
    const result = navigator.setAppBadge(Math.max(0, days));
    if (result && typeof result.catch === "function") {
      result.catch(() => { lastAppBadgeDays = -1; });
    }
  } catch {
    lastAppBadgeDays = -1;
  }
}

function updateCelebrationCopy(simulated, greetingIndex = 0) {
  const name = appSettings.celebrationName;
  const prefix = simulated ? "Simulación: " : "";
  celebrationMessage.textContent = `${prefix}${celebrationGreetings[greetingIndex]}${name ? `, ${name}` : ""}! Que este nuevo año te regale alegría, ilusión y momentos inolvidables.`;
  celebrationSignature.textContent = appSettings.celebrationSignature
    ? `Enviado por ${appSettings.celebrationSignature}`
    : "";
  celebrationSignature.hidden = !appSettings.celebrationSignature;
}

function celebrateArrival(simulated = false) {
  if (shouldPersistCelebrated2027({ simulated, alreadyCelebrated: celebrated })) {
    celebrated = true;
    setCelebrated2027();
  } else if (!simulated && celebrated) {
    return;
  }

  document.body.classList.remove("new-year-celebration");
  void document.body.offsetWidth;
  document.body.classList.add("new-year-celebration");
  updateCelebrationCopy(simulated);
  celebrationMessage.hidden = false;
  if (!reducedMotion) navigator.vibrate?.([120, 60, 120, 60, 260]);
  launchFireworks(reducedMotion ? 1 : 6);
  launchConfetti(reducedMotion ? 8 : 100);
  if (chimesEnabled) playChimeSequence();

  window.clearTimeout(celebrationTimer);
  window.clearInterval(celebrationLanguageTimer);
  if (appSettings.rotateCelebrationLanguages) {
    let greetingIndex = 0;
    celebrationLanguageTimer = window.setInterval(() => {
      greetingIndex = (greetingIndex + 1) % celebrationGreetings.length;
      updateCelebrationCopy(simulated, greetingIndex);
    }, 1800);
  }
  celebrationTimer = window.setTimeout(() => {
    document.body.classList.remove("new-year-celebration");
    window.clearInterval(celebrationLanguageTimer);
    celebrationLanguageTimer = 0;
    if (simulated) {
      celebrationMessage.hidden = true;
      celebrationSignature.hidden = true;
    }
  }, 7200);
}

function updateCountdown() {
  if (simulationActive) return;
  const countdown = getCountdownParts(activeCountdownTarget.epoch, Date.now());
  if (countdown.finished) {
    updateCountdownBadge(0);
    countdownFinished = activeCountdownTarget.id === "new-year";
    countdownTitle = "00d 00:00:00";
    updateDocumentTitle();
    updateCountdownValue(countdownElements.days, "000");
    updateCountdownValue(countdownElements.hours, "00");
    updateCountdownValue(countdownElements.minutes, "00");
    updateCountdownValue(countdownElements.seconds, "00");
    finalCountdown.hidden = true;
    document.body.classList.remove("final-seconds");
    countdownCaption.textContent = countdownFinished
      ? "¡FELIZ 2027!"
      : `${activeCountdownTarget.name.toUpperCase()} · HITO ALCANZADO`;
    if (!countdownTargetReached) {
      countdownTargetReached = true;
      lastAnnouncedMinute = `reached:${activeCountdownTarget.id}`;
      countdownLive.textContent = `${activeCountdownTarget.name} ha llegado.`;
      if (countdownFinished) {
        if (!celebrated) celebrateArrival();
        else {
          updateCelebrationCopy(false);
          celebrationMessage.hidden = false;
        }
      }
    }
    updateDocumentTitle();
    return;
  }
  countdownTargetReached = false;
  countdownFinished = false;
  countdownCaption.textContent = `PARA ${activeCountdownTarget.name.toUpperCase()}`;
  const totalSeconds = countdown.totalSeconds;
  if (totalSeconds <= 10) {
    finalCountdown.hidden = false;
    finalCountdown.textContent = String(totalSeconds);
    document.body.classList.add("final-seconds");
    if (totalSeconds > 0 && totalSeconds !== lastFinalBellSecond) {
      lastFinalBellSecond = totalSeconds;
      if (chimesEnabled) playCountdownBell(totalSeconds);
    }
  } else {
    finalCountdown.hidden = true;
    document.body.classList.remove("final-seconds");
    lastFinalBellSecond = -1;
  }
  const { days, hours, minutes, seconds } = countdown;
  updateCountdownBadge(days);
  countdownTitle = `${String(days).padStart(2, "0")}d ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  updateDocumentTitle();
  updateCountdownValue(countdownElements.days, String(days).padStart(3, "0"));
  updateCountdownValue(countdownElements.hours, String(hours).padStart(2, "0"));
  updateCountdownValue(countdownElements.minutes, String(minutes).padStart(2, "0"));
  updateCountdownValue(countdownElements.seconds, String(seconds).padStart(2, "0"));
  const minuteKey = `${days}:${hours}:${minutes}`;
  if (minuteKey !== lastAnnouncedMinute) {
    lastAnnouncedMinute = minuteKey;
    announceCountdown(days, hours, minutes);
  }
  countdownInitialized = true;
}

function makeLocalId(prefix) {
  return typeof globalThis.crypto?.randomUUID === "function"
    ? globalThis.crypto.randomUUID()
    : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function formatMilestoneDate(isoDate) {
  return new Intl.DateTimeFormat("es", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(isoDate));
}

function renderCustomMilestones(milestones = customMilestones) {
  customMilestones = milestones;
  milestoneList.replaceChildren();
  for (const milestone of customMilestones) {
    const item = document.createElement("li");
    item.className = "milestone-custom-item";
    const select = document.createElement("button");
    select.className = "milestone-button";
    select.type = "button";
    select.textContent = `${milestone.name} · ${formatMilestoneDate(milestone.target)}`;
    select.addEventListener("click", () => {
      selectCountdownTarget({
        id: milestone.id,
        name: milestone.name,
        epoch: Date.parse(milestone.target),
        timeZone: "UTC"
      });
    });
    const remove = document.createElement("button");
    remove.className = "wish-item-action";
    remove.type = "button";
    remove.textContent = "Eliminar";
    remove.setAttribute("aria-label", `Eliminar hito ${milestone.name}`);
    remove.addEventListener("click", () => {
      const next = customMilestones.filter((itemToKeep) => itemToKeep.id !== milestone.id);
      if (!setMilestones(next)) {
        milestoneStatus.textContent = "No se pudo eliminar el hito.";
        return;
      }
      if (activeCountdownTarget.id === milestone.id) selectCountdownTarget(getPrimaryCountdownTarget());
      milestoneStatus.textContent = "Hito eliminado.";
    });
    item.append(select, remove);
    milestoneList.append(item);
  }
}

for (const button of document.querySelectorAll("[data-countdown-target]")) {
  button.addEventListener("click", () => {
    const target = button.dataset.countdownTarget === "new-year"
      ? getPrimaryCountdownTarget()
      : getQuickCountdownTarget(button.dataset.countdownTarget);
    selectCountdownTarget(target);
  });
}

countdownCitySelect.addEventListener("change", () => {
  if (!setSettings({ ...appSettings, countdownTimezone: countdownCitySelect.value })) {
    syncTraditionSettings(appSettings);
    milestoneStatus.textContent = "No se pudo guardar la ciudad seleccionada.";
  }
});

document.getElementById("milestone-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = document.getElementById("milestone-name").value.trim();
  const dateValue = document.getElementById("milestone-date").value;
  const epoch = new Date(dateValue).getTime();
  if (!name || name.length > 60 || !Number.isFinite(epoch)) {
    milestoneStatus.textContent = "Escribe un nombre y una fecha válidos.";
    return;
  }
  if (customMilestones.length >= 20) {
    milestoneStatus.textContent = "Puedes guardar hasta 20 hitos personales.";
    return;
  }
  const milestone = {
    id: makeLocalId("milestone"),
    name,
    target: new Date(epoch).toISOString()
  };
  if (!setMilestones([...customMilestones, milestone])) {
    milestoneStatus.textContent = "No se pudo guardar el hito en este dispositivo.";
    return;
  }
  event.currentTarget.reset();
  milestoneStatus.textContent = "Hito guardado y sincronizado con las otras pestañas.";
  selectCountdownTarget({ id: milestone.id, name, epoch, timeZone: "UTC" });
});

function playChimeSequence() {
  if (!chimesEnabled || !audioContext || audioContext.state !== "running") return;
  announceRadioDuck();
  const frequencies = [523.25, 659.25, 783.99, 1046.5];
  const startTime = audioContext.currentTime + 0.02;
  for (const [index, frequency] of frequencies.entries()) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const noteStart = startTime + index * 0.38;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, noteStart);
    gain.gain.setValueAtTime(0.0001, noteStart);
    gain.gain.exponentialRampToValueAtTime(0.12, noteStart + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.72);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.onended = () => activeChimes.delete(oscillator);
    activeChimes.add(oscillator);
    oscillator.start(noteStart);
    oscillator.stop(noteStart + 0.74);
  }
}

function playCountdownBell(second) {
  if (!chimesEnabled || !audioContext || audioContext.state !== "running") return;
  announceRadioDuck();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const start = audioContext.currentTime + 0.01;
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(880 + (10 - second) * 38, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.08, start + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + 0.44);
}

function setChimesEnabled(enabled) {
  chimesEnabled = enabled;
  appSettings = { ...appSettings, chimesEnabled: enabled };
  setSettings(appSettings);
  chimeToggle.setAttribute("aria-pressed", String(enabled));
  chimeToggle.setAttribute("aria-label", enabled ? "Silenciar campanadas" : "Activar campanadas");
  chimeToggle.textContent = enabled ? "Silenciar campanadas" : "Activar campanadas";
}

chimeToggle.addEventListener("click", async () => {
  if (chimesEnabled) {
    setChimesEnabled(false);
    for (const oscillator of activeChimes) oscillator.stop();
    activeChimes.clear();
    showToast("Campanadas silenciadas.");
    return;
  }
  if (chimeActivationPending) return;
  if (!window.AudioContext) {
    showToast("Este navegador no admite campanadas sintetizadas.");
    return;
  }
  chimeActivationPending = true;
  try {
    audioContext ||= new window.AudioContext();
    await audioContext.resume();
    if (audioContext.state !== "running") throw new Error("El audio no se pudo activar.");
    setChimesEnabled(true);
    playChimeSequence();
    showToast("Campanadas activadas. Pulsa «Silenciar campanadas» para apagarlas.");
  } catch {
    setChimesEnabled(false);
    showToast("No se pudieron activar las campanadas en este navegador.");
  } finally {
    chimeActivationPending = false;
  }
});

const clockFormatters = Array.from(document.querySelectorAll(".clock-time"), (clock) => ({
  element: clock,
  formatter: new Intl.DateTimeFormat("es", {
    timeZone: clock.dataset.timezone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }),
  yearFormatter: new Intl.DateTimeFormat("en", {
    timeZone: clock.dataset.timezone,
    year: "numeric"
  }),
  city: clock.closest(".clock-card").querySelector(".clock-city").textContent,
  notice: clock.closest(".clock-card").querySelector(".clock-new-year")
}));

function updateClocks() {
  const now = new Date();
  for (const clock of clockFormatters) {
    clock.element.dateTime = now.toISOString();
    clock.element.textContent = clock.formatter.format(now);
    const hasReached2027 = Number(clock.yearFormatter.format(now)) >= 2027;
    if (hasReached2027 && clock.notice.hidden) {
      clock.notice.textContent = `¡Ya es 2027 en ${clock.city}!`;
      clock.notice.hidden = false;
    } else if (!hasReached2027) {
      clock.notice.hidden = true;
    }
  }
}

const canvas = document.getElementById("fireworks");
const context = canvas.getContext("2d");
let particles = [];
let ambientLights = [];
let animationFrame = 0;
let animationFrameTimeout = 0;
let lastFrame = 0;

function getVisualProfile() {
  const reportedMemory = Number(navigator.deviceMemory);
  const memory = reportedMemory || 4;
  const lowMemory = reportedMemory > 0 && reportedMemory <= 4;
  const cores = Number(navigator.hardwareConcurrency) || 4;
  const narrowScreen = window.innerWidth < 640;
  const mobileDevice = navigator.userAgentData?.mobile === true ||
    window.matchMedia("(pointer: coarse)").matches ||
    narrowScreen;
  let scale = narrowScreen ? 0.75 : 1;
  if (memory <= 2) scale *= 0.55;
  else if (memory <= 4) scale *= 0.8;
  if (cores <= 2) scale *= 0.65;
  if (lowBatteryMode) scale *= 0.55;
  return {
    fps: lowBatteryMode ? 24 : mobileDevice || lowMemory ? 30 : 60,
    maxParticles: Math.max(96, Math.floor(600 * scale)),
    burstLimit: Math.max(1, Math.min(6, Math.round(6 * scale))),
    sparks: Math.max(12, Math.floor(44 * scale)),
    stars: Math.max(10, Math.floor(42 * scale)),
    ambientLights: Math.max(6, Math.floor(28 * scale))
  };
}

function scheduleVisualFrame() {
  if (animationFrame || animationFrameTimeout || document.hidden) return;
  const frameDelay = 1000 / getVisualProfile().fps;
  const remainingDelay = lastFrame ? frameDelay - (performance.now() - lastFrame) : 0;
  if (remainingDelay > 8) {
    animationFrameTimeout = window.setTimeout(() => {
      animationFrameTimeout = 0;
      if (!document.hidden) animationFrame = requestAnimationFrame(animateFireworks);
    }, remainingDelay);
  } else {
    animationFrame = requestAnimationFrame(animateFireworks);
  }
}

function cancelVisualFrame() {
  if (animationFrame) cancelAnimationFrame(animationFrame);
  if (animationFrameTimeout) window.clearTimeout(animationFrameTimeout);
  animationFrame = 0;
  animationFrameTimeout = 0;
  lastFrame = 0;
}

function resizeCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = document.documentElement.clientWidth;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${window.innerHeight}px`;
  if (context) context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const targetAmbientLights = !reducedMotion && !appSettings.reduceStimuli
    ? getVisualProfile().ambientLights
    : 0;
  if (ambientLights.length > targetAmbientLights) ambientLights.length = targetAmbientLights;
  while (ambientLights.length < targetAmbientLights) {
    ambientLights.push({
      x: Math.random(),
      y: Math.random(),
      phase: Math.random() * Math.PI * 2,
      radius: 0.6 + Math.random() * 1.2
    });
  }
}

function applyReduceStimuli(enabled) {
  if (enabled) {
    stopAmbientFireworks();
    particles = [];
    ambientLights = [];
    cancelVisualFrame();
    context?.clearRect(0, 0, canvas.clientWidth, window.innerHeight);
  } else if (partyMode && !reducedMotion && !document.hidden) {
    resumeVisualEffects();
  }
}

function launchFireworks(burstCount = 1) {
  if (!context || appSettings.reduceStimuli || document.hidden) return;
  const profile = getVisualProfile();
  const themePalette = {
    "naranja-clasico": ["#ff6a00", "#ff9a2f", "#ffd166", "#fff0b3"],
    "neon-lava": ["#ff4500", "#ff6a00", "#ff9d00", "#ffe0a3"],
    "dorado-27": ["#f5b301", "#ff7a00", "#ffbe5c", "#fff0b3"],
    "nochevieja-casa": ["#d88944", "#f4c184", "#ffd89d", "#fff1d6"]
  };
  const stylePalette = {
    clasico: themePalette[appSettings.theme] || themePalette["naranja-clasico"],
    dorado: ["#f5b301", "#ffbe5c", "#ffe7a3", "#fff9dc"],
    neon: ["#ff3cf7", "#ff4500", "#ff9d00", "#f7ff00"],
    estrellas: ["#fff9dc", "#ffbe5c", "#ff9a2f", "#fff"]
  };
  const colors = stylePalette[appSettings.fireworkStyle] || stylePalette.clasico;
  const viewportWidth = canvas.clientWidth;
  const safeBurstCount = Math.min(burstCount, reducedMotion ? 1 : profile.burstLimit);
  for (let burst = 0; burst < safeBurstCount; burst += 1) {
    if (appSettings.fireworkStyle === "estrellas") {
      const count = reducedMotion ? 6 : profile.stars;
      for (let index = 0; index < count; index += 1) {
        particles.push({
          type: "star",
          x: Math.random() * viewportWidth,
          y: -Math.random() * window.innerHeight * 0.2,
          vx: (Math.random() - 0.5) * (reducedMotion ? 0.15 : 0.7),
          vy: 0.5 + Math.random() * (reducedMotion ? 0.3 : 1.8),
          life: 1,
          decay: reducedMotion ? 0.12 : 0.005 + Math.random() * 0.004,
          size: 1.2 + Math.random() * 2.6,
          color: colors[Math.floor(Math.random() * colors.length)]
        });
      }
      continue;
    }
    const centerX = viewportWidth * (0.15 + Math.random() * 0.7);
    const centerY = window.innerHeight * (0.12 + Math.random() * 0.5);
    const count = reducedMotion ? 6 : profile.sparks;
    for (let index = 0; index < count; index += 1) {
      const angle = (Math.PI * 2 * index) / count + Math.random() * 0.08;
      const speed = 1.1 + Math.random() * (reducedMotion ? 0.45 : 4.2);
      particles.push({
        type: "spark",
        x: centerX,
        y: centerY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.008 + Math.random() * 0.012,
        size: 1.5 + Math.random() * 2.4,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }
  if (particles.length > profile.maxParticles) particles.splice(0, particles.length - profile.maxParticles);
  scheduleVisualFrame();
}

function launchConfetti(count = reducedMotion ? 8 : 100) {
  if (!context || appSettings.reduceStimuli || document.hidden) return;
  const profile = getVisualProfile();
  const safeCount = Math.min(count, reducedMotion ? 8 : 120, profile.maxParticles - particles.length);
  if (safeCount <= 0) return;
  const palette = {
    "naranja-clasico": ["#ff6a00", "#ff9a2f", "#ffd166", "#fff0b3"],
    "neon-lava": ["#ff4500", "#ff6a00", "#ff9d00", "#ffe0a3"],
    "dorado-27": ["#f5b301", "#ff7a00", "#ffbe5c", "#fff0b3"]
  };
  const colors = palette[appSettings.theme] || palette["naranja-clasico"];
  for (let index = 0; index < safeCount; index += 1) {
    particles.push({
      type: "confetti",
      x: Math.random() * canvas.clientWidth,
      y: -Math.random() * window.innerHeight * 0.35,
      vx: (Math.random() - 0.5) * (reducedMotion ? 0.45 : 2.8),
      vy: 0.8 + Math.random() * (reducedMotion ? 0.8 : 2.4),
      life: 1,
      decay: reducedMotion ? 0.035 : 0.006 + Math.random() * 0.004,
      size: 3 + Math.random() * 5,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.12,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }
  if (particles.length > profile.maxParticles) particles.splice(0, particles.length - profile.maxParticles);
  scheduleVisualFrame();
}

function animateFireworks(timestamp) {
  animationFrame = 0;
  if (document.hidden) {
    lastFrame = 0;
    return;
  }
  if (!context) {
    return;
  }
  const profile = getVisualProfile();
  const elapsed = lastFrame ? Math.min((timestamp - lastFrame) / (1000 / profile.fps), 2) : 1;
  lastFrame = timestamp;
  context.clearRect(0, 0, canvas.clientWidth, window.innerHeight);
  particles = particles.filter((particle) => particle.life > 0);
  for (const particle of particles) {
    particle.x += particle.vx * elapsed;
    particle.y += particle.vy * elapsed;
    particle.vy += particle.type === "confetti" ? 0.035 * elapsed : particle.type === "star" ? 0.002 * elapsed : 0.025 * elapsed;
    particle.life -= particle.decay * elapsed;
    context.globalAlpha = Math.max(particle.life, 0);
    context.fillStyle = particle.color;
    if (particle.type === "confetti") {
      particle.rotation += particle.spin * elapsed;
      context.save();
      context.translate(particle.x, particle.y);
      context.rotate(particle.rotation);
      context.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size * 1.8);
      context.restore();
    } else if (particle.type === "star") {
      context.save();
      context.translate(particle.x, particle.y);
      context.rotate(timestamp / 900 + particle.x);
      context.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size * 2.8);
      context.fillRect(-particle.size * 1.4, -particle.size / 2, particle.size * 2.8, particle.size);
      context.restore();
    } else {
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
  }
  if (partyMode && !reducedMotion && !appSettings.reduceStimuli) {
    const ambienceColors = {
      "naranja-clasico": "255, 106, 0",
      "neon-lava": "255, 69, 0",
      "dorado-27": "245, 179, 1",
      "nochevieja-casa": "216, 137, 68"
    };
    const color = ambienceColors[appSettings.theme] || ambienceColors["naranja-clasico"];
    for (const light of ambientLights) {
      const glow = 0.08 + (Math.sin(timestamp / 1800 + light.phase) + 1) * 0.06;
      context.beginPath();
      context.fillStyle = `rgba(${color}, ${glow})`;
      context.arc(light.x * canvas.clientWidth, light.y * window.innerHeight, light.radius, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.globalAlpha = 1;
  if (particles.length || (partyMode && !reducedMotion && !appSettings.reduceStimuli)) {
    scheduleVisualFrame();
  } else {
    lastFrame = 0;
    context.clearRect(0, 0, canvas.clientWidth, window.innerHeight);
  }
}

motionPreference.addEventListener?.("change", (event) => {
  reducedMotion = event.matches;
  if (reducedMotion) {
    stopAmbientFireworks();
    window.clearTimeout(attractTimer);
    attractTimer = 0;
    particles = [];
    ambientLights = [];
    cancelVisualFrame();
    context?.clearRect(0, 0, canvas.clientWidth, window.innerHeight);
  } else if (partyMode && !appSettings.reduceStimuli && !document.hidden) {
    resizeCanvas();
    resumeVisualEffects();
  }
});

document.getElementById("launch-fireworks").addEventListener("click", () => launchFireworks());
window.addEventListener("resize", resizeCanvas);
resizeCanvas();
void monitorBattery();
selectCountdownTarget(getPrimaryCountdownTarget());
updateClocks();
window.setInterval(updateCountdown, 1000);
window.setInterval(updateClocks, 1000);

const updateBanner = document.getElementById("update-banner");
const updateButton = document.getElementById("update-reload");
let serviceWorkerRegistration = null;
let reloadAfterUpdate = false;

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!reloadAfterUpdate) return;
    reloadAfterUpdate = false;
    window.location.reload();
  });

  navigator.serviceWorker.register("./sw.js").then((registration) => {
    serviceWorkerRegistration = registration;
    registration.addEventListener("updatefound", () => {
      const installingWorker = registration.installing;
      if (!installingWorker) return;
      installingWorker.addEventListener("statechange", () => {
        if (installingWorker.state === "installed" && navigator.serviceWorker.controller) {
          updateBanner.hidden = false;
        }
      });
    });
    if (registration.waiting && navigator.serviceWorker.controller) {
      updateBanner.hidden = false;
    }
  }).catch(() => {
    status.textContent = "No se pudo activar el modo sin conexión. Comprueba la conexión e inténtalo de nuevo.";
  });
}

updateButton.addEventListener("click", () => {
  const waitingWorker = serviceWorkerRegistration?.waiting;
  if (!waitingWorker) {
    updateBanner.hidden = true;
    showToast("La actualización ya no está pendiente.");
    return;
  }
  reloadAfterUpdate = true;
  updateButton.disabled = true;
  waitingWorker.postMessage({ type: "SKIP_WAITING" });
});

const anniversaryStatus = document.getElementById("anniversary-status");
const anniversaryList = document.getElementById("anniversary-list");
const anniversaryControls = document.getElementById("anniversary-controls");
const anniversaryPrevious = document.getElementById("anniversary-previous");
const anniversaryNext = document.getElementById("anniversary-next");
const anniversaryCounter = document.getElementById("anniversary-counter");
const anniversaryEvents = [];
let anniversaryIndex = 0;

function showAnniversaryFallback() {
  anniversaryStatus.textContent = "No se pudieron consultar las efemérides.";
  anniversaryControls.hidden = true;
  anniversaryList.replaceChildren();
  const item = document.createElement("li");
  item.className = "anniversary-fallback";
  item.textContent = "La historia también se escribe hoy. Vuelve a intentarlo cuando tengas conexión.";
  anniversaryList.append(item);
  anniversaryList.setAttribute("aria-busy", "false");
}

function getWikipediaArticleUrl(event) {
  const page = Array.isArray(event.pages)
    ? event.pages.find((candidate) =>
      candidate && typeof candidate === "object" &&
      (typeof candidate.title === "string" || typeof candidate.titles?.canonical === "string")
    )
    : null;
  if (!page) return "";

  const candidateUrl = page.content_urls?.desktop?.page;
  if (typeof candidateUrl === "string") {
    try {
      const url = new URL(candidateUrl);
      if (
        url.protocol === "https:" &&
        url.hostname === "es.wikipedia.org" &&
        url.pathname.startsWith("/wiki/")
      ) return url.href;
    } catch {
      // El título de la página sirve como alternativa segura.
    }
  }

  const title = typeof page.titles?.canonical === "string" ? page.titles.canonical : page.title;
  if (typeof title !== "string" || !title.trim() || title.length > 300) return "";
  try {
    return `https://es.wikipedia.org/wiki/${encodeURIComponent(title.trim().replace(/ /g, "_"))}`;
  } catch {
    return "";
  }
}

function renderAnniversary(index) {
  const event = anniversaryEvents[index];
  if (!event) return;
  anniversaryIndex = index;
  const item = document.createElement("li");
  item.className = "anniversary-item";
  const year = document.createElement("span");
  year.className = "anniversary-year";
  year.textContent = event.year;
  const text = document.createElement("p");
  text.textContent = event.text;
  const article = document.createElement("a");
  article.className = "anniversary-article";
  article.href = event.url;
  article.target = "_blank";
  article.rel = "noopener noreferrer";
  article.textContent = "Leer el artículo en Wikipedia";
  const copy = document.createElement("div");
  copy.append(text, article);
  item.append(year, copy);
  anniversaryList.replaceChildren(item);
  anniversaryCounter.textContent = `${index + 1} de ${anniversaryEvents.length}`;
  anniversaryPrevious.disabled = index === 0;
  anniversaryNext.disabled = index === anniversaryEvents.length - 1;
}

async function loadAnniversaries() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  anniversaryList.setAttribute("aria-busy", "true");
  anniversaryStatus.textContent = "Consultando la historia…";

  try {
    const response = await fetch(
      `https://es.wikipedia.org/api/rest_v1/feed/onthisday/events/${month}/${day}`,
      { headers: { Accept: "application/json" } }
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const sourceEvents = Array.isArray(data.events) ? data.events : [];
    for (const event of sourceEvents) {
      if (anniversaryEvents.length >= 10) break;
      if (!event || typeof event !== "object") continue;
      if (typeof event.text !== "string" || !event.text.trim()) continue;
      const eventText = event.text.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 1200);
      if (!eventText) continue;
      const url = getWikipediaArticleUrl(event);
      if (!url) continue;
      anniversaryEvents.push({
        year: typeof event.year === "number" && Number.isFinite(event.year)
          ? String(event.year)
          : "",
        text: eventText,
        url
      });
    }
    if (!anniversaryEvents.length) {
      showAnniversaryFallback();
      return;
    }
    anniversaryControls.hidden = false;
    anniversaryStatus.textContent = `${anniversaryEvents.length} hechos históricos de esta fecha.`;
    anniversaryList.setAttribute("aria-busy", "false");
    renderAnniversary(0);
  } catch {
    showAnniversaryFallback();
  }
}

anniversaryPrevious.addEventListener("click", () => {
  if (anniversaryIndex > 0) renderAnniversary(anniversaryIndex - 1);
});
anniversaryNext.addEventListener("click", () => {
  if (anniversaryIndex < anniversaryEvents.length - 1) renderAnniversary(anniversaryIndex + 1);
});

scheduleIdleTask(() => void loadAnniversaries(), 1800);

const tvModeButton = document.getElementById("tv-mode-toggle");
const simulateArrivalButton = document.getElementById("simulate-arrival");
const videoDialog = document.getElementById("video-player-panel");
const settingsDialog = document.getElementById("settings-dialog");
const countdownOnlyToggle = document.getElementById("countdown-only-toggle");
const audioOnlyToggle = document.getElementById("audio-only-toggle");
const audioOnlyExit = document.getElementById("audio-only-exit");
const countdownOnlyExit = document.getElementById("countdown-only-exit");
const partyAttractToggle = document.getElementById("party-attract-toggle");
let partyMode = false;
let partyFullscreen = false;
let wakeLockSentinel = null;
let wakeLockRequestPending = false;
let ambientFireworksTimer = 0;
let attractTimer = 0;
let wakeLockFallbackShown = false;

async function acquireWakeLock() {
  if ((!partyMode && !appSettings.wakeLockEnabled) || document.visibilityState !== "visible") return;
  if (!navigator.wakeLock?.request) {
    if (!wakeLockFallbackShown) {
      showToast("Este dispositivo no permite mantener la pantalla encendida; DEL 27 seguirá funcionando.");
      wakeLockFallbackShown = true;
    }
    return;
  }
  if ((wakeLockSentinel && !wakeLockSentinel.released) || wakeLockRequestPending) return;

  wakeLockRequestPending = true;
  try {
    const sentinel = await navigator.wakeLock.request("screen");
    if ((!partyMode && !appSettings.wakeLockEnabled) || document.visibilityState !== "visible") {
      await sentinel.release();
      return;
    }
    wakeLockSentinel = sentinel;
    updateModeStatus();
    sentinel.addEventListener("release", () => {
      if (wakeLockSentinel === sentinel) {
        wakeLockSentinel = null;
        updateModeStatus();
      }
    });
  } catch {
    if (!wakeLockFallbackShown) {
      showToast("No se pudo mantener la pantalla encendida en este momento.");
      wakeLockFallbackShown = true;
    }
  } finally {
    wakeLockRequestPending = false;
  }
}

async function releaseWakeLock() {
  const sentinel = wakeLockSentinel;
  wakeLockSentinel = null;
  updateModeStatus();
  if (!sentinel || sentinel.released) return;
  try {
    await sentinel.release();
  } catch {
    showToast("No se pudo liberar el bloqueo de pantalla.");
  }
}

updateModeStatus();

function stopAmbientFireworks() {
  window.clearInterval(ambientFireworksTimer);
  ambientFireworksTimer = 0;
}

function pauseVisualEffects() {
  stopAmbientFireworks();
  cancelVisualFrame();
}

function resumeVisualEffects() {
  if (document.hidden) return;
  if (partyMode && !reducedMotion && !appSettings.reduceStimuli && !ambientFireworksTimer) {
    ambientFireworksTimer = window.setInterval(() => launchFireworks(1), 2800);
  }
  if (particles.length || (partyMode && !reducedMotion && !appSettings.reduceStimuli)) {
    scheduleVisualFrame();
  }
}

async function monitorBattery() {
  if (typeof navigator.getBattery !== "function") return;
  try {
    const battery = await navigator.getBattery();
    const updateBudget = () => {
      const nextMode = battery.level < 0.2 && !battery.charging;
      if (nextMode === lowBatteryMode) return;
      lowBatteryMode = nextMode;
      const profile = getVisualProfile();
      if (particles.length > profile.maxParticles) {
        particles.splice(0, particles.length - profile.maxParticles);
      }
      resizeCanvas();
      if (partyMode) resumeVisualEffects();
    };
    battery.addEventListener("levelchange", updateBudget);
    battery.addEventListener("chargingchange", updateBudget);
    updateBudget();
  } catch {
    lowBatteryMode = false;
  }
}

async function stopPartyMode() {
  if (!partyMode) return;
  partyMode = false;
  partyFullscreen = false;
  document.body.classList.remove("party-mode");
  document.body.classList.remove("countdown-only-mode", "attract-mode");
  countdownOnlyToggle.setAttribute("aria-pressed", "false");
  countdownOnlyToggle.textContent = "Solo cuenta atrás";
  tvModeButton.setAttribute("aria-pressed", "false");
  tvModeButton.textContent = "Modo TV / Fiesta";
  stopAmbientFireworks();
  if (document.fullscreenElement && document.exitFullscreen) {
    try {
      await document.exitFullscreen();
    } catch {
      showToast("No se pudo salir de pantalla completa.");
    }
  }
  if (!appSettings.wakeLockEnabled) await releaseWakeLock();
}

async function enterPartyFullscreen() {
  if (!document.documentElement.requestFullscreen) {
    tvModeButton.textContent = "Activar pantalla completa";
    showToast("Pantalla completa no disponible; el Modo Fiesta sigue activo.");
    await acquireWakeLock();
    return;
  }
  try {
    await document.documentElement.requestFullscreen();
    partyFullscreen = true;
    tvModeButton.textContent = "Salir del Modo Fiesta";
  } catch {
    tvModeButton.textContent = "Activar pantalla completa";
    showToast("No se pudo abrir pantalla completa; el Modo Fiesta sigue activo.");
  }
  await acquireWakeLock();
}

async function startPartyMode({ requestFullscreen = true, updateHash = true } = {}) {
  partyMode = true;
  document.body.classList.add("party-mode");
  tvModeButton.setAttribute("aria-pressed", "true");
  tvModeButton.textContent = requestFullscreen ? "Salir del Modo Fiesta" : "Activar pantalla completa";
  activateTab(tabs[0], false, false);
  if (updateHash) setHashRoute("tv");
  resumeVisualEffects();
  updateAttractTimer();

  if (requestFullscreen) await enterPartyFullscreen();
  else await acquireWakeLock();
}

function simulateArrival() {
  if (simulationActive) return;
  simulationActive = true;
  simulationRemaining = 10;
  finalCountdown.hidden = false;
  finalCountdown.textContent = String(simulationRemaining);
  document.body.classList.add("final-seconds");
  countdownFinished = false;
  countdownTitle = `00d 00:00:${String(simulationRemaining).padStart(2, "0")}`;
  updateDocumentTitle();
  updateCountdownValue(countdownElements.days, "000");
  updateCountdownValue(countdownElements.hours, "00");
  updateCountdownValue(countdownElements.minutes, "00");
  window.clearTimeout(simulationTimer);
  window.clearInterval(simulationInterval);
  countdownLive.textContent = "Comienza la cuenta atrás de simulación de los últimos diez segundos.";
  if (chimesEnabled) playCountdownBell(simulationRemaining);
  simulationInterval = window.setInterval(() => {
    simulationRemaining -= 1;
    if (simulationRemaining > 0) {
      finalCountdown.textContent = String(simulationRemaining);
      countdownTitle = `00d 00:00:${String(simulationRemaining).padStart(2, "0")}`;
      updateDocumentTitle();
      if (chimesEnabled) playCountdownBell(simulationRemaining);
      return;
    }
    window.clearInterval(simulationInterval);
    simulationInterval = 0;
    finalCountdown.hidden = true;
    document.body.classList.remove("final-seconds");
    updateCountdownValue(countdownElements.seconds, "00");
    countdownCaption.textContent = "¡FELIZ 2027!";
    countdownLive.textContent = "Simulación: ¡Feliz 2027!";
    countdownFinished = true;
    countdownTitle = "00d 00:00:00";
    updateDocumentTitle();
    celebrateArrival(true);
    simulationTimer = window.setTimeout(() => {
      simulationActive = false;
      lastAnnouncedMinute = "";
      updateCountdown();
    }, 7400);
  }, 1000);
  if (!reducedMotion) navigator.vibrate?.([120, 60, 120, 60, 260]);
}

function bindDialogFocusTrap(dialog) {
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const focusable = Array.from(dialog.querySelectorAll(
      "button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)"
    )).filter((element) => !element.hidden && element.tabIndex >= 0);
    if (!focusable.length) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
}

const shortcutsDialog = document.getElementById("shortcuts-dialog");
const shortcutsClose = document.getElementById("shortcuts-close");
let shortcutsReturnFocus = null;
bindDialogFocusTrap(shortcutsDialog);
shortcutsClose.addEventListener("click", () => shortcutsDialog.close());
shortcutsDialog.addEventListener("close", () => {
  if (shortcutsReturnFocus?.isConnected) shortcutsReturnFocus.focus();
  shortcutsReturnFocus = null;
});

const dialogCloseTimers = new WeakMap();

function openAnimatedDialog(dialog) {
  const pendingClose = dialogCloseTimers.get(dialog);
  if (pendingClose) window.clearTimeout(pendingClose);
  dialogCloseTimers.delete(dialog);
  dialog.classList.remove("is-closing");
  if (!dialog.open && typeof dialog.showModal === "function") dialog.showModal();
}

function closeAnimatedDialog(dialog) {
  if (!dialog.open || dialogCloseTimers.has(dialog)) return;
  dialog.classList.add("is-closing");
  const timer = window.setTimeout(() => {
    dialogCloseTimers.delete(dialog);
    dialog.classList.remove("is-closing");
    if (dialog.open) dialog.close();
  }, reducedMotion ? 0 : 180);
  dialogCloseTimers.set(dialog, timer);
}

const preuvasDialog = document.getElementById("preuvas-dialog");
const preuvasOutput = document.getElementById("preuvas-count");
const preuvasWords = document.getElementById("preuvas-words");
const preuvasStatus = document.getElementById("preuvas-status");
let preuvasReturnFocus = null;
let preuvasInterval = 0;

function spokenNumber(number) {
  return ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez"][number] || "";
}

function closePreuvas() {
  window.clearInterval(preuvasInterval);
  preuvasInterval = 0;
  closeAnimatedDialog(preuvasDialog);
}

bindModalScrollDismiss(preuvasDialog, closePreuvas);
bindDialogFocusTrap(preuvasDialog);
document.getElementById("open-preuvas").addEventListener("click", (event) => {
  preuvasReturnFocus = event.currentTarget;
  preuvasOutput.textContent = "10";
  preuvasWords.hidden = !appSettings.finalCountdownWords;
  preuvasWords.textContent = appSettings.finalCountdownWords ? spokenNumber(10) : "";
  preuvasStatus.textContent = "Pulsa «Empezar» cuando quieras.";
  openAnimatedDialog(preuvasDialog);
  document.getElementById("preuvas-start").focus();
});
document.getElementById("preuvas-close").addEventListener("click", closePreuvas);
document.getElementById("preuvas-stop").addEventListener("click", () => {
  window.clearInterval(preuvasInterval);
  preuvasInterval = 0;
  preuvasStatus.textContent = "Cuenta final detenida. No se ha registrado ninguna celebración.";
});
preuvasDialog.addEventListener("close", () => {
  window.clearInterval(preuvasInterval);
  preuvasInterval = 0;
  if (preuvasReturnFocus?.isConnected) preuvasReturnFocus.focus();
  preuvasReturnFocus = null;
});
document.getElementById("preuvas-start").addEventListener("click", () => {
  window.clearInterval(preuvasInterval);
  let number = 10;
  preuvasWords.hidden = !appSettings.finalCountdownWords;
  preuvasOutput.textContent = String(number);
  preuvasWords.textContent = appSettings.finalCountdownWords ? spokenNumber(number) : "";
  preuvasStatus.textContent = "Sigue la cuenta final del 10 al 1.";
  if (chimesEnabled) playCountdownBell(number);
  preuvasInterval = window.setInterval(() => {
    if (number <= 1) {
      window.clearInterval(preuvasInterval);
      preuvasInterval = 0;
      preuvasStatus.textContent = "¡Preuvas listas! La celebración de 2027 sigue sin marcarse.";
      return;
    }
    number -= 1;
    preuvasOutput.textContent = String(number);
    preuvasWords.textContent = appSettings.finalCountdownWords ? spokenNumber(number) : "";
    if (chimesEnabled) playCountdownBell(number);
  }, 1000);
});

const grapesDialog = document.getElementById("grapes-dialog");
const grapeButtons = Array.from(document.querySelectorAll(".grape-button"));
const grapesStatus = document.getElementById("grapes-status");
const grapesLuck = document.getElementById("grapes-luck");
const luckMessages = [
  "Que 2027 te traiga salud, calma y motivos para celebrar.",
  "Que cada comienzo te acerque a algo bueno.",
  "Un año nuevo, doce oportunidades para florecer.",
  "Que no falten la ilusión, la compañía y las buenas noticias.",
  "Que tus proyectos encuentren tiempo, ánimo y camino."
];
let grapesReturnFocus = null;
let grapeGameTimer = 0;
let grapeGameRunning = false;
let grapeBeatIndex = 0;
let currentGrapeIndex = -1;
let grapeGameSound = false;
let grapeGameAudioContext = null;
const grapeOscillators = new Set();

function resetGrapeGame() {
  window.clearTimeout(grapeGameTimer);
  grapeGameTimer = 0;
  for (const oscillator of grapeOscillators) oscillator.stop();
  grapeOscillators.clear();
  grapeGameRunning = false;
  grapeBeatIndex = 0;
  currentGrapeIndex = -1;
  grapeButtons.forEach((button) => {
    button.disabled = false;
    button.classList.remove("is-current", "is-eaten");
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-current", "false");
  });
  grapesLuck.hidden = true;
  grapesLuck.textContent = "";
  grapesStatus.textContent = "Cuando estés listo, empieza el juego.";
}

function playGrapeBell(frequency, length = 0.4) {
  if (!grapeGameSound || !grapeGameAudioContext || grapeGameAudioContext.state !== "running") return;
  announceRadioDuck();
  const oscillator = grapeGameAudioContext.createOscillator();
  const gain = grapeGameAudioContext.createGain();
  const start = grapeGameAudioContext.currentTime + 0.01;
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.09, start + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain);
  gain.connect(grapeGameAudioContext.destination);
  oscillator.onended = () => grapeOscillators.delete(oscillator);
  grapeOscillators.add(oscillator);
  oscillator.start(start);
  oscillator.stop(start + length + 0.02);
}

function finishGrapeGame() {
  grapeGameRunning = false;
  currentGrapeIndex = -1;
  grapeButtons.forEach((button) => {
    button.classList.remove("is-current");
    button.setAttribute("aria-current", "false");
  });
  const eaten = grapeButtons.filter((button) => button.classList.contains("is-eaten")).length;
  if (eaten === 12) {
    grapesStatus.textContent = "¡Has completado las doce uvas!";
    grapesLuck.textContent = luckMessages[Math.floor(Math.random() * luckMessages.length)];
    grapesLuck.hidden = false;
    launchConfetti(reducedMotion ? 8 : 100);
    if (!reducedMotion) navigator.vibrate?.([80, 50, 130]);
  } else {
    grapesStatus.textContent = `Te han faltado ${12 - eaten} uvas. Puedes volver a intentarlo.`;
  }
}

function runGrapeBeat() {
  if (!grapeGameRunning) return;
  grapeGameTimer = 0;
  const usePuertaDelSol = document.getElementById("grapes-puerta-sol").checked;
  const quarters = usePuertaDelSol ? 4 : 0;
  const totalBeats = quarters + 12;
  if (grapeBeatIndex >= totalBeats) {
    finishGrapeGame();
    return;
  }
  if (grapeBeatIndex < quarters) {
    grapesStatus.textContent = `Cuartos previos: ${grapeBeatIndex + 1} de 4.`;
    playGrapeBell(420 + grapeBeatIndex * 25, 0.25);
  } else {
    currentGrapeIndex = grapeBeatIndex - quarters;
    grapeButtons.forEach((button, index) => {
      const current = index === currentGrapeIndex && !button.classList.contains("is-eaten");
      button.classList.toggle("is-current", current);
      button.setAttribute("aria-current", current ? "step" : "false");
    });
    grapesStatus.textContent = `Campanada ${currentGrapeIndex + 1} de 12: pulsa la uva ${currentGrapeIndex + 1}.`;
    playGrapeBell(880 + currentGrapeIndex * 20, 0.45);
  }
  grapeBeatIndex += 1;
  grapeGameTimer = window.setTimeout(runGrapeBeat, reducedMotion ? 1000 : 850);
}

async function startGrapeGame() {
  resetGrapeGame();
  grapeGameSound = document.getElementById("grapes-sound").checked;
  if (grapeGameSound) {
    if (!window.AudioContext) {
      grapeGameSound = false;
      showToast("Este navegador no admite campanadas sintetizadas; el juego seguirá sin sonido.");
    } else {
      try {
        grapeGameAudioContext ||= new window.AudioContext();
        await grapeGameAudioContext.resume();
        if (grapeGameAudioContext.state !== "running") throw new Error("No se pudo activar el audio.");
      } catch {
        grapeGameSound = false;
        showToast("No se pudieron activar las campanadas. El juego seguirá sin sonido.");
      }
    }
  }
  if (!grapesDialog.open) return;
  grapeGameRunning = true;
  grapesStatus.textContent = document.getElementById("grapes-puerta-sol").checked
    ? "Empiezan los cuatro cuartos previos."
    : "Empiezan las doce campanadas.";
  runGrapeBeat();
}

function closeGrapesDialog() {
  resetGrapeGame();
  closeAnimatedDialog(grapesDialog);
}

bindModalScrollDismiss(grapesDialog, closeGrapesDialog);
bindDialogFocusTrap(grapesDialog);
document.getElementById("open-grapes-game").addEventListener("click", (event) => {
  grapesReturnFocus = event.currentTarget;
  resetGrapeGame();
  openAnimatedDialog(grapesDialog);
  document.getElementById("grapes-start").focus();
});
document.getElementById("grapes-close").addEventListener("click", closeGrapesDialog);
document.getElementById("grapes-reset").addEventListener("click", resetGrapeGame);
grapesDialog.addEventListener("close", () => {
  resetGrapeGame();
  if (grapesReturnFocus?.isConnected) grapesReturnFocus.focus();
  grapesReturnFocus = null;
});
document.getElementById("grapes-start").addEventListener("click", () => void startGrapeGame());
grapeButtons.forEach((button, index) => {
  button.addEventListener("click", () => {
    if (!grapeGameRunning) {
      grapesStatus.textContent = "Pulsa «Empezar las doce uvas» antes de comerlas al ritmo.";
      return;
    }
    if (index !== currentGrapeIndex || button.classList.contains("is-eaten")) {
      grapesStatus.textContent = `Sigue la campanada ${Math.max(currentGrapeIndex + 1, 1)} y pulsa la uva correspondiente.`;
      return;
    }
    button.classList.add("is-eaten");
    button.setAttribute("aria-pressed", "true");
    button.setAttribute("aria-current", "false");
    button.classList.remove("is-current");
  });
});

document.getElementById("chin-chin").addEventListener("click", async () => {
  if (!window.AudioContext) {
    showToast("Este navegador no admite el brindis sintetizado.");
    return;
  }
  try {
    audioContext ||= new window.AudioContext();
    await audioContext.resume();
    if (audioContext.state !== "running") throw new Error("No se pudo activar el audio.");
    announceRadioDuck();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const startTime = audioContext.currentTime + 0.02;
    for (const [index, frequency] of notes.entries()) {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const start = startTime + index * 0.12;
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.11, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.onended = () => activeChimes.delete(oscillator);
      activeChimes.add(oscillator);
      oscillator.start(start);
      oscillator.stop(start + 0.52);
    }
    showToast("¡Chin-chin! Brindemos por 2027.");
  } catch {
    showToast("No se pudo reproducir el brindis sintetizado.");
  }
});

function getHashRoute() {
  if (!window.location.hash.startsWith("#/")) return null;
  let segments;
  try {
    segments = window.location.hash.slice(2).split("/").map(decodeURIComponent);
  } catch {
    return null;
  }
  if (!segments.length || segments.some((segment) => !segment || segment.length > 220)) return null;
  const [name, value, ...extra] = segments;
  if (extra.length) return null;
  if (["inicio", "musica", "videos", "deseos", "tv", "cuenta-atras"].includes(name)) {
    return { name };
  }
  if (name === "radio" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || "")) {
    return { name, value };
  }
  if (name === "video" && value) return { name, value };
  return null;
}

async function applyHashRoute() {
  const route = getHashRoute();
  if (!route) return;
  if (route.name === "tv") {
    if (!partyMode) await startPartyMode({ requestFullscreen: false, updateHash: false });
    return;
  }
  if (partyMode) await stopPartyMode();
  if (route.name === "cuenta-atras") {
    activateTab(tabs[0], false, false);
    document.getElementById("countdown-caption").scrollIntoView({ block: "center", behavior: reducedMotion ? "auto" : "smooth" });
    return;
  }
  if (route.name === "radio") {
    activateTab(tabs.find((tab) => tab.dataset.tab === "musica"), false, false);
    window.dispatchEvent(new CustomEvent("del27:deep-link-radio", { detail: { uuid: route.value } }));
    return;
  }
  if (route.name === "video") {
    activateTab(tabs.find((tab) => tab.dataset.tab === "videos"), false, false);
    window.dispatchEvent(new CustomEvent("del27:deep-link-video", { detail: { id: route.value } }));
    return;
  }
  const tab = tabs.find((candidate) => candidate.dataset.tab === route.name);
  if (tab) activateTab(tab, false, false);
}

window.addEventListener("hashchange", () => void applyHashRoute());

tvModeButton.addEventListener("click", () => {
  if (partyMode && partyFullscreen) {
    void stopPartyMode();
    setHashRoute("inicio");
  }
  else if (partyMode) void enterPartyFullscreen();
  else void startPartyMode();
});
waitingRoomToggle.addEventListener("click", () => {
  setWaitingRoomMode(true);
});
simulateArrivalButton.addEventListener("click", simulateArrival);

if (new URLSearchParams(window.location.search).get("fiesta") === "1") {
  void startPartyMode({ requestFullscreen: false });
}

document.addEventListener("fullscreenchange", () => {
  if (partyMode && partyFullscreen && !document.fullscreenElement) {
    void stopPartyMode();
    setHashRoute("inicio");
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    pauseVisualEffects();
    return;
  }
  resumeVisualEffects();
  if (partyMode) updateAttractTimer();
  if (partyMode || appSettings.wakeLockEnabled) void acquireWakeLock();
});

countdownOnlyToggle.addEventListener("click", () => {
  setCountdownOnly(countdownOnlyToggle.getAttribute("aria-pressed") !== "true");
});
audioOnlyToggle.addEventListener("click", () => {
  if (!window.matchMedia("(max-width: 700px)").matches) {
    showToast("El modo Solo audio está pensado para pantallas móviles.");
    return;
  }
  const enabled = !document.body.classList.contains("audio-only-mode");
  document.body.classList.toggle("audio-only-mode", enabled);
  audioOnlyToggle.setAttribute("aria-pressed", String(enabled));
  audioOnlyToggle.textContent = enabled ? "Salir de solo audio" : "Solo audio";
  if (enabled) audioOnlyExit.focus();
});
audioOnlyExit.addEventListener("click", () => {
  document.body.classList.remove("audio-only-mode");
  audioOnlyToggle.setAttribute("aria-pressed", "false");
  audioOnlyToggle.textContent = "Solo audio";
  audioOnlyToggle.focus();
});
countdownOnlyExit.addEventListener("click", () => setCountdownOnly(false));
document.addEventListener("pointerdown", handlePartyInteraction, { passive: true });

function isTextEntryTarget(target) {
  return target instanceof Element && (
    target.matches("input, textarea, select") ||
    target.closest("[contenteditable='true']") !== null
  );
}

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  handlePartyInteraction();
  const typing = isTextEntryTarget(event.target);
  if (event.key === "Escape") {
    if (shortcutsDialog.open) {
      event.preventDefault();
      shortcutsDialog.close();
    } else if (settingsDialog.open) {
      event.preventDefault();
      document.getElementById("settings-close").click();
    } else if (videoDialog.open) {
      event.preventDefault();
      document.getElementById("video-close").click();
    } else if (grapesDialog.open) {
      event.preventDefault();
      document.getElementById("grapes-close").click();
    } else if (preuvasDialog.open) {
      event.preventDefault();
      document.getElementById("preuvas-close").click();
    } else if (document.body.classList.contains("countdown-only-mode")) {
      event.preventDefault();
      setCountdownOnly(false);
    } else if (document.body.classList.contains("audio-only-mode")) {
      event.preventDefault();
      audioOnlyExit.click();
    } else if (document.body.classList.contains("waiting-room-mode")) {
      event.preventDefault();
      setWaitingRoomMode(false);
    } else if (partyMode) {
      event.preventDefault();
      void stopPartyMode();
      setHashRoute("inicio");
    }
    return;
  }
  if (shortcutsDialog.open || videoDialog.open || settingsDialog.open || grapesDialog.open || preuvasDialog.open) return;
  if (typing) return;
  if (event.key === "?") {
    event.preventDefault();
    shortcutsReturnFocus = document.activeElement;
    shortcutsDialog.showModal();
    shortcutsClose.focus();
    return;
  }
  leaveAttractMode();

  if (event.key.toLowerCase() === "c") {
    event.preventDefault();
    setCountdownOnly(!document.body.classList.contains("countdown-only-mode"));
    return;
  }
  if (event.key.toLowerCase() === "m" || event.key.toLowerCase() === "v") {
    event.preventDefault();
    const name = event.key.toLowerCase() === "m" ? "musica" : "videos";
    const destination = tabs.find((tab) => tab.dataset.tab === name);
    if (destination) activateTab(destination, true);
    return;
  }

  const tabNumber = Number(event.key);
  if (tabNumber >= 1 && tabNumber <= tabs.length && String(tabNumber) === event.key) {
    event.preventDefault();
    activateTab(tabs[tabNumber - 1], true);
    return;
  }
  if (event.key.toLowerCase() === "f") {
    event.preventDefault();
    launchFireworks();
    return;
  }
  if ((event.code === "Space" || event.key === " ") &&
      !(event.target instanceof Element && event.target.closest("button, a, [role='button']"))) {
    event.preventDefault();
    const playButton = document.getElementById("player-play-toggle");
    if (!playButton.disabled) playButton.click();
  }
});

document.getElementById("launch-fireworks").setAttribute("aria-keyshortcuts", "F");
for (const [index, tab] of tabs.entries()) {
  tab.setAttribute("aria-keyshortcuts", String(index + 1));
}
document.getElementById("player-play-toggle").setAttribute("aria-keyshortcuts", "Space");
tvModeButton.setAttribute("aria-keyshortcuts", "Escape");
countdownOnlyToggle.setAttribute("aria-keyshortcuts", "C Escape");
tabs.find((tab) => tab.dataset.tab === "musica")?.setAttribute("aria-keyshortcuts", "M 2");
tabs.find((tab) => tab.dataset.tab === "videos")?.setAttribute("aria-keyshortcuts", "V 3");

let deferredInstallPrompt = null;
const installButton = document.getElementById("install-app");

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installButton.hidden = false;
});

installButton.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  const promptEvent = deferredInstallPrompt;
  deferredInstallPrompt = null;
  installButton.hidden = true;
  try {
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    showToast(choice.outcome === "accepted" ? "La instalación de DEL 27 ha comenzado." : "Puedes instalar DEL 27 más tarde.");
  } catch {
    showToast("No se pudo iniciar la instalación en este momento.");
  }
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  installButton.hidden = true;
  showToast("DEL 27 se ha instalado correctamente.");
});

async function copyPageLink() {
  const url = window.location.href;
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(url);
    return;
  }

  const field = document.createElement("textarea");
  field.value = url;
  field.setAttribute("readonly", "");
  field.className = "visually-hidden";
  document.body.append(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  if (!copied) throw new Error("copy");
}

document.getElementById("share-app").addEventListener("click", async () => {
  const shareData = {
    title: document.title,
    text: "Celebra la llegada de 2027 con DEL 27.",
    url: window.location.href
  };
  if (navigator.share) {
    try {
      await navigator.share(shareData);
      showToast("Enlace compartido.");
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  try {
    await copyPageLink();
    showToast("Enlace copiado al portapapeles.");
  } catch {
    showToast("No se pudo copiar el enlace. Puedes copiarlo desde la barra de direcciones.");
  }
});

async function copyText(value) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const field = document.createElement("textarea");
  field.value = value;
  field.setAttribute("readonly", "");
  field.className = "visually-hidden";
  document.body.append(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  if (!copied) throw new Error("No se pudo copiar el enlace.");
}

window.copyDel27DeepLink = async (kind, identifier) => {
  const radioUuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const validRadio = typeof identifier === "string" && kind === "radio" && radioUuidPattern.test(identifier);
  const validVideo = typeof identifier === "string" && kind === "video" && (
    /^yt~[A-Za-z0-9_-]{11}$/.test(identifier) ||
    /^ia~[A-Za-z0-9](?:[A-Za-z0-9._-]{0,198}[A-Za-z0-9])?$/.test(identifier)
  );
  if (!validRadio && !validVideo) {
    showToast("No se pudo validar el enlace directo.");
    return false;
  }
  const url = new URL("./", window.location.href);
  url.hash = `/${kind}/${encodeURIComponent(identifier)}`;
  try {
    await copyText(url.href);
    showToast("Enlace directo copiado.");
    return true;
  } catch {
    showToast("No se pudo copiar el enlace directo.");
    return false;
  }
};

const guestModeToggle = document.getElementById("guest-mode-toggle");
const settingsThemeSelect = document.getElementById("settings-theme-select");
const wakeLockToggle = document.getElementById("wake-lock-toggle");
const attractToggle = document.getElementById("attract-toggle");
const idleDetectionToggle = document.getElementById("idle-detection-toggle");
const reduceStimuliToggle = document.getElementById("reduce-stimuli-toggle");
const equalizerStyleSelect = document.getElementById("equalizer-style-select");
const countdownSpeechToggle = document.getElementById("countdown-speech-toggle");
const settingsStatus = document.getElementById("settings-status");
let settingsReturnFocus = null;
let settingsCloseTimer = 0;
let idleDetector = null;
let idleDetectionEnabled = false;
let idleDetectionGeneration = 0;
guestModeToggle.checked = getGuestMode();
settingsThemeSelect.value = appSettings.theme;
wakeLockToggle.checked = appSettings.wakeLockEnabled;
attractToggle.checked = appSettings.attractEnabled;
partyAttractToggle.checked = appSettings.attractEnabled;
idleDetectionToggle.disabled = typeof window.IdleDetector !== "function";

function closeSettingsDialog() {
  if (!settingsDialog.open || settingsCloseTimer) return;
  settingsDialog.classList.add("is-closing");
  settingsCloseTimer = window.setTimeout(() => {
    settingsCloseTimer = 0;
    settingsDialog.classList.remove("is-closing");
    if (settingsDialog.open) settingsDialog.close();
  }, reducedMotion ? 0 : 180);
}

bindModalScrollDismiss(settingsDialog, closeSettingsDialog);

function openSettings(opener, showPrivacy = false) {
  if (typeof settingsDialog.showModal !== "function") {
    showToast("Este navegador no admite el panel de ajustes accesible.");
    return;
  }
  window.clearTimeout(settingsCloseTimer);
  settingsCloseTimer = 0;
  settingsDialog.classList.remove("is-closing");
  settingsReturnFocus = opener;
  if (!settingsDialog.open) settingsDialog.showModal();
  if (showPrivacy) {
    const summary = document.getElementById("privacy-summary");
    summary.focus();
    summary.scrollIntoView({ block: "nearest" });
  } else {
    guestModeToggle.focus();
  }
  updateLocalStatsUI();
}

document.getElementById("open-settings").addEventListener("click", (event) => {
  openSettings(event.currentTarget);
});
document.getElementById("open-privacy").addEventListener("click", (event) => {
  openSettings(event.currentTarget, true);
});
document.getElementById("settings-close").addEventListener("click", closeSettingsDialog);
settingsDialog.addEventListener("close", () => {
  window.clearTimeout(settingsCloseTimer);
  settingsCloseTimer = 0;
  settingsDialog.classList.remove("is-closing");
  if (settingsReturnFocus?.isConnected) settingsReturnFocus.focus();
  settingsReturnFocus = null;
});
settingsDialog.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  const focusable = Array.from(settingsDialog.querySelectorAll(
    "button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]"
  )).filter((element) => !element.hidden && element.tabIndex >= 0);
  if (!focusable.length) {
    event.preventDefault();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && (document.activeElement === first || !settingsDialog.contains(document.activeElement))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (document.activeElement === last || !settingsDialog.contains(document.activeElement))) {
    event.preventDefault();
    first.focus();
  }
});

videoDialog.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  const focusable = Array.from(videoDialog.querySelectorAll(
    "button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], iframe"
  )).filter((element) => !element.hidden && element.tabIndex >= 0);
  if (!focusable.length) {
    event.preventDefault();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && (document.activeElement === first || !videoDialog.contains(document.activeElement))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (document.activeElement === last || !videoDialog.contains(document.activeElement))) {
    event.preventDefault();
    first.focus();
  }
});

guestModeToggle.addEventListener("change", () => {
  setGuestMode(guestModeToggle.checked);
  settingsStatus.textContent = guestModeToggle.checked
    ? "Modo invitado activado para esta sesión."
    : "Los cambios nuevos podrán guardarse en este dispositivo.";
});
settingsThemeSelect.addEventListener("change", () => {
  appSettings = { ...appSettings, theme: settingsThemeSelect.value };
  if (setSettings(appSettings)) settingsStatus.textContent = "Tema visual actualizado.";
});
function saveTraditionPreference(key, value, message) {
  const next = { ...appSettings, [key]: value };
  if (!setSettings(next)) {
    syncTraditionSettings(appSettings);
    settingsStatus.textContent = "No se pudo guardar esta preferencia.";
    return false;
  }
  settingsStatus.textContent = message;
  return true;
}
document.getElementById("firework-style-select").addEventListener("change", (event) => {
  saveTraditionPreference("fireworkStyle", event.currentTarget.value, "Estilo de fuegos actualizado.");
});
document.getElementById("celebration-name").addEventListener("change", (event) => {
  saveTraditionPreference("celebrationName", event.currentTarget.value.trim(), "Nombre de celebración actualizado.");
});
document.getElementById("celebration-signature-setting").addEventListener("change", (event) => {
  saveTraditionPreference("celebrationSignature", event.currentTarget.value.trim(), "Firma de celebración actualizada.");
});
document.getElementById("celebration-languages-toggle").addEventListener("change", (event) => {
  saveTraditionPreference(
    "rotateCelebrationLanguages",
    event.currentTarget.checked,
    event.currentTarget.checked ? "Se rotarán los saludos durante la celebración." : "Rotación de idiomas desactivada."
  );
});
document.getElementById("countdown-words-toggle").addEventListener("change", (event) => {
  saveTraditionPreference(
    "finalCountdownWords",
    event.currentTarget.checked,
    event.currentTarget.checked ? "Las preuvas se mostrarán también en letras." : "Se mostrarán las preuvas solo con números."
  );
});
reduceStimuliToggle.addEventListener("change", () => {
  saveTraditionPreference(
    "reduceStimuli",
    reduceStimuliToggle.checked,
    reduceStimuliToggle.checked ? "Modo solo texto activado." : "Modo solo texto desactivado."
  );
});
equalizerStyleSelect.addEventListener("change", () => {
  saveTraditionPreference("equalizerStyle", equalizerStyleSelect.value, "Estilo del ecualizador actualizado.");
});
countdownSpeechToggle.addEventListener("change", () => {
  if (!("speechSynthesis" in window)) {
    countdownSpeechToggle.checked = false;
    showToast("Este navegador no admite lectura por voz.");
    return;
  }
  saveTraditionPreference(
    "countdownSpeechEnabled",
    countdownSpeechToggle.checked,
    countdownSpeechToggle.checked ? "Lectura por voz disponible bajo demanda." : "Lectura por voz desactivada."
  );
});
document.getElementById("countdown-speech").addEventListener("click", () => {
  if (!appSettings.countdownSpeechEnabled || !("speechSynthesis" in window)) return;
  const utterance = new SpeechSynthesisUtterance(countdownLive.textContent || countdownCaption.textContent);
  utterance.lang = "es-ES";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
});
wakeLockToggle.addEventListener("change", () => {
  appSettings = { ...appSettings, wakeLockEnabled: wakeLockToggle.checked };
  if (!setSettings(appSettings)) {
    settingsStatus.textContent = "No se pudo guardar la preferencia de pantalla encendida.";
    return;
  }
  settingsStatus.textContent = wakeLockToggle.checked
    ? "La pantalla permanecerá encendida cuando el navegador lo permita."
    : "Se desactivó la preferencia de pantalla encendida.";
});
function setAttractPreference(enabled) {
  appSettings = { ...appSettings, attractEnabled: enabled };
  attractToggle.checked = enabled;
  partyAttractToggle.checked = enabled;
  if (!setSettings(appSettings)) {
    settingsStatus.textContent = "No se pudo guardar la preferencia del salvapantallas.";
    return;
  }
  updateAttractTimer();
  settingsStatus.textContent = enabled
    ? "El salvapantallas se activará tras dos minutos sin interacción en Modo Fiesta."
    : "Salvapantallas automático desactivado.";
}
attractToggle.addEventListener("change", () => setAttractPreference(attractToggle.checked));
partyAttractToggle.addEventListener("change", () => setAttractPreference(partyAttractToggle.checked));
async function setIdleDetection(enabled) {
  const generation = ++idleDetectionGeneration;
  if (!enabled) {
    idleDetectionEnabled = false;
    idleDetector?.stop();
    idleDetector = null;
    settingsStatus.textContent = "Detección nativa de inactividad desactivada.";
    return;
  }
  const IdleDetectorClass = window.IdleDetector;
  if (typeof IdleDetectorClass !== "function") {
    idleDetectionToggle.checked = false;
    settingsStatus.textContent = "Este navegador no admite la detección nativa de inactividad.";
    return;
  }
  try {
    const permission = await IdleDetectorClass.requestPermission();
    if (generation !== idleDetectionGeneration) return;
    if (permission !== "granted") throw new Error("Permiso no concedido.");
    const detector = new IdleDetectorClass();
    detector.addEventListener("change", () => {
      if (!idleDetectionEnabled) return;
      if (detector.userState === "idle" && partyMode && appSettings.attractEnabled) {
        document.body.classList.add("attract-mode");
      } else if (detector.userState === "active") {
        leaveAttractMode();
      }
    });
    await detector.start({ threshold: 120000 });
    if (generation !== idleDetectionGeneration || !idleDetectionToggle.checked) {
      detector.stop();
      return;
    }
    idleDetector = detector;
    idleDetectionEnabled = true;
    settingsStatus.textContent = "Detección nativa activada; el temporizador habitual sigue disponible.";
  } catch {
    if (generation !== idleDetectionGeneration) return;
    idleDetectionEnabled = false;
    idleDetectionToggle.checked = false;
    settingsStatus.textContent = "No se pudo activar la detección nativa. El temporizador habitual seguirá funcionando.";
  }
}
idleDetectionToggle.addEventListener("change", () => void setIdleDetection(idleDetectionToggle.checked));
document.getElementById("reset-local-stats").addEventListener("click", () => {
  if (!resetLocalStats()) {
    settingsStatus.textContent = "No se pudieron reiniciar las estadísticas locales.";
    return;
  }
  updateLocalStatsUI();
  settingsStatus.textContent = "Estadísticas locales reiniciadas. Los deseos guardados se conservan.";
});

function downloadUserData(blob) {
  const fileUrl = URL.createObjectURL(blob);
  const download = document.createElement("a");
  download.href = fileUrl;
  download.download = `del-27-datos-${new Date().toISOString().slice(0, 10)}.json`;
  download.hidden = true;
  document.body.append(download);
  download.click();
  download.remove();
  window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
}

async function exportUserDataFile() {
  const data = exportUserData();
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json"
  });
  if (typeof window.showSaveFilePicker !== "function") {
    downloadUserData(blob);
    settingsStatus.textContent = "Exportación JSON preparada mediante descarga.";
    return;
  }
  try {
    const handle = await window.showSaveFilePicker({
      suggestedName: `del-27-datos-${new Date().toISOString().slice(0, 10)}.json`,
      types: [{ description: "Archivo JSON", accept: { "application/json": [".json"] } }]
    });
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
    settingsStatus.textContent = "Datos exportados al archivo seleccionado.";
  } catch (error) {
    if (error?.name === "AbortError") return;
    downloadUserData(blob);
    settingsStatus.textContent = "No se pudo guardar con el selector nativo; se inició una descarga JSON.";
  }
}

document.getElementById("export-user-data").addEventListener("click", () => void exportUserDataFile());

const importUserDataInput = document.getElementById("import-user-data-file");
async function importUserDataFile(file) {
  if (!file) return;
  if (file.size > 1024 * 1024) {
    settingsStatus.textContent = "El archivo supera el tamaño máximo de 1 MB.";
    showToast(settingsStatus.textContent);
    return false;
  }
  try {
    const contents = await file.text();
    const imported = importUserData(JSON.parse(contents));
    settingsStatus.textContent = imported
      ? "Datos importados correctamente."
      : "No se importaron los datos. Comprueba el formato del archivo.";
    if (imported) showToast("Datos de DEL 27 importados.");
    return imported;
  } catch {
    settingsStatus.textContent = "El archivo no contiene un JSON válido.";
    showToast(settingsStatus.textContent);
    return false;
  }
}

async function chooseUserDataFile() {
  if (typeof window.showOpenFilePicker !== "function") {
    importUserDataInput.click();
    return;
  }
  try {
    const [handle] = await window.showOpenFilePicker({
      multiple: false,
      types: [{ description: "Archivo JSON", accept: { "application/json": [".json"] } }]
    });
    if (handle) await importUserDataFile(await handle.getFile());
  } catch (error) {
    if (error?.name === "AbortError") return;
    settingsStatus.textContent = "No se pudo abrir el selector nativo; se usará el selector habitual.";
    importUserDataInput.click();
  }
}

document.getElementById("import-user-data").addEventListener("click", () => void chooseUserDataFile());
importUserDataInput.addEventListener("change", async () => {
  const file = importUserDataInput.files?.[0];
  importUserDataInput.value = "";
  await importUserDataFile(file);
});

const wishList = document.getElementById("wish-list");
const wishStatus = document.getElementById("wish-status");
const wishSearch = document.getElementById("wish-search");
const wishTypeFilter = document.getElementById("wish-type-filter");
const wishFavoriteFilter = document.getElementById("wish-favorite-filter");
const wishDateFilter = document.getElementById("wish-date-filter");
const wishInspiration = document.getElementById("wish-inspiration");
const wishInspirationQuote = document.getElementById("wish-inspiration-quote");
const wishInspirationCount = document.getElementById("wish-inspiration-count");
const wishesMainCard = document.querySelector(".wishes-pro-card");
const wishGuestPanel = document.getElementById("wish-guest-panel");
const wishQuotes = [
  { text: "Cada año nuevo es una página en blanco: escribe algo que te haga bien." },
  { text: "Los cambios pequeños también construyen futuros grandes." },
  { text: "Que tus propósitos nazcan del cuidado, no de la prisa." },
  { text: "No hace falta tenerlo todo resuelto para dar el primer paso." },
  { text: "Celebra el camino, además de cada llegada." },
  { text: "La ilusión también se cultiva con paciencia y compañía." }
];
let wishQuoteIndex = 0;
let guestModeBeforeQuickPass = false;

function normalizeSearchText(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");
}

function relativeWishDate(isoDate) {
  const elapsed = Date.now() - Date.parse(isoDate);
  if (!Number.isFinite(elapsed)) return "Fecha desconocida";
  const relative = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
  const seconds = Math.round(elapsed / 1000);
  if (Math.abs(seconds) < 60) return relative.format(-seconds, "second");
  const minutes = Math.round(seconds / 60);
  if (Math.abs(minutes) < 60) return relative.format(-minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(-hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 365) return relative.format(-days, "day");
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(isoDate));
}

function appendWishButton(container, label, className, onClick, { disabled = false, active = false } = {}) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.disabled = disabled;
  if (active) button.classList.add("is-active");
  button.addEventListener("click", onClick);
  container.append(button);
  return button;
}

function renderWishCard(wish) {
  const item = document.createElement("li");
  item.className = "wish-item";
  const locked = wish.capsuleOpenAt !== null && Date.parse(wish.capsuleOpenAt) > Date.now();
  item.classList.toggle("is-favorite", !locked && wish.favorite);
  item.classList.toggle("is-complete", !locked && wish.completed);
  if (locked) {
    if (wish.signature) {
      const signature = document.createElement("span");
      signature.className = "wish-item-signature";
      signature.textContent = `Firmado: ${wish.signature}`;
      item.append(signature);
    }
    const capsule = document.createElement("p");
    capsule.className = "wish-capsule-message";
    capsule.textContent = `Cápsula del tiempo. Se desbloqueará el ${formatMilestoneDate(wish.capsuleOpenAt)}.`;
    item.append(capsule);
    return item;
  }
  const heading = document.createElement("div");
  heading.className = "wish-item-heading";
  const type = document.createElement("span");
  type.className = "wish-item-kind";
  type.textContent = wish.kind === "resolution" ? "Propósito" : "Deseo";
  const date = document.createElement("time");
  date.className = "wish-item-date";
  date.dateTime = wish.createdAt;
  date.textContent = relativeWishDate(wish.createdAt);
  heading.append(type, date);
  item.append(heading);

  const text = document.createElement("p");
  text.className = "wish-item-text";
  text.textContent = wish.text;
  item.append(text);

  if (wish.signature) {
    const signature = document.createElement("span");
    signature.className = "wish-item-signature";
    signature.textContent = `Firmado: ${wish.signature}`;
    item.append(signature);
  }

  const reactions = document.createElement("div");
  reactions.className = "wish-reactions";
  const reactionLabels = [
    ["heart", "❤️", "Me gusta"],
    ["party", "🎉", "Celebrar"],
    ["sparkles", "✨", "Enviar buenos deseos"]
  ];
  for (const [key, emoji, label] of reactionLabels) {
    appendWishButton(
      reactions,
      `${emoji} ${wish.reactions[key]}`,
      "wish-reaction",
      () => reactToWish(wish.id, key),
      { disabled: wish.reactions[key] >= 1000000 }
    ).setAttribute("aria-label", `${label}: ${wish.reactions[key]}`);
  }

  const actions = document.createElement("div");
  actions.className = "wish-item-actions";
  if (wish.kind === "resolution") {
    const completeLabel = document.createElement("label");
    completeLabel.className = "wish-item-complete";
    const complete = document.createElement("input");
    complete.type = "checkbox";
    complete.checked = wish.completed;
    complete.setAttribute("aria-label", "Marcar propósito como completado");
    complete.addEventListener("change", () => {
      if (setWishCompleted(wish.id, complete.checked) && complete.checked) {
        launchConfetti(reducedMotion ? 8 : 48);
      }
    });
    completeLabel.append(complete, document.createTextNode("Completado"));
    actions.append(completeLabel);
  }
  appendWishButton(
    actions,
    wish.favorite ? "★ Quitar de favoritos" : "☆ Guardar en favoritos",
    "wish-item-action",
    () => toggleWishFavorite(wish.id),
    { active: wish.favorite }
  );
  appendWishButton(actions, "Exportar SVG", "wish-item-action", () => downloadWishSvg(wish));
  appendWishButton(actions, "Eliminar", "wish-item-action", () => {
    if (window.confirm("¿Quieres eliminar este deseo de DEL 27?")) removeWish(wish.id);
  });
  item.append(reactions, actions);
  return item;
}

function renderWishInspiration() {
  const quote = wishQuotes[wishQuoteIndex];
  wishInspirationQuote.textContent = quote.text;
  wishInspirationCount.textContent = `${wishQuoteIndex + 1} de ${wishQuotes.length}`;
}

function renderWishes() {
  const query = normalizeSearchText(wishSearch.value.trim());
  const selectedType = wishTypeFilter.value;
  const favoritesOnly = wishFavoriteFilter.value === "favorites";
  const dateFrom = wishDateFilter.value
    ? new Date(`${wishDateFilter.value}T00:00:00`).getTime()
    : Number.NEGATIVE_INFINITY;
  const now = Date.now();
  const visibleWishes = getWishes().filter((wish) => {
    if (selectedType !== "all" && wish.kind !== selectedType) return false;
    if (favoritesOnly && !wish.favorite) return false;
    if (Date.parse(wish.createdAt) < dateFrom) return false;
    if (query) {
      const capsuleLocked = wish.capsuleOpenAt !== null && Date.parse(wish.capsuleOpenAt) > now;
      const searchableText = capsuleLocked ? wish.signature : `${wish.signature} ${wish.text}`;
      if (!normalizeSearchText(searchableText).includes(query)) return false;
    }
    return true;
  });
  wishList.replaceChildren(...visibleWishes.map(renderWishCard));
  wishInspiration.hidden = visibleWishes.length > 0;
  if (!visibleWishes.length) renderWishInspiration();
}

function escapeSvgText(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapCardText(value, maxLength = 46, maxLines = 7) {
  const words = String(value).split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxLength && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
    if (lines.length >= maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (words.join(" ").length > lines.join(" ").length && lines.length) {
    lines[lines.length - 1] = `${lines[lines.length - 1].slice(0, maxLength - 1)}…`;
  }
  return lines;
}

function downloadSvgCard({ heading, body, signature, filename }) {
  const lines = wrapCardText(body);
  const bodyLines = lines.map((line, index) =>
    `<text x="100" y="${278 + index * 46}" fill="#f5f3f0" font-size="32">${escapeSvgText(line)}</text>`
  ).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#070709"/><path d="M0 0h1200v10H0z" fill="#ff6a00"/><circle cx="1050" cy="170" r="110" fill="none" stroke="#ff6a00" stroke-width="3" opacity=".5"/><circle cx="1050" cy="170" r="74" fill="none" stroke="#ff9a2f" stroke-width="2" opacity=".6"/><text x="100" y="150" fill="#ff9a2f" font-family="Arial,sans-serif" font-size="24" letter-spacing="6">${escapeSvgText(heading.toUpperCase())}</text><text x="100" y="218" fill="#ff6a00" font-family="Arial,sans-serif" font-size="54" font-weight="700">DEL 27</text>${bodyLines}<text x="100" y="548" fill="#ffbe5c" font-family="Arial,sans-serif" font-size="24">${escapeSvgText(signature || "Con cariño")}</text><text x="100" y="595" fill="#96929a" font-family="Arial,sans-serif" font-size="16">DEL 27 · Urukais KLick · urukais.com</text></svg>`;
  const fileUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  const download = document.createElement("a");
  download.href = fileUrl;
  download.download = filename;
  download.hidden = true;
  document.body.append(download);
  download.click();
  download.remove();
  window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
}

function downloadWishSvg(wish) {
  const safeName = wish.id.replace(/[^A-Za-z0-9_-]/g, "-");
  downloadSvgCard({
    heading: wish.kind === "resolution" ? "Propósito 2027" : "Deseo 2027",
    body: wish.text,
    signature: wish.signature ? `Firmado: ${wish.signature}` : "Un deseo para 2027",
    filename: `del-27-deseo-${safeName}.svg`
  });
  wishStatus.textContent = "Tarjeta SVG del deseo preparada para descargar.";
}

document.getElementById("export-celebration-card").addEventListener("click", () => {
  const greeting = `${celebrationGreetings[0]}${appSettings.celebrationName ? `, ${appSettings.celebrationName}` : ""}!`;
  downloadSvgCard({
    heading: "Bienvenida 2027",
    body: greeting,
    signature: appSettings.celebrationSignature
      ? `Enviado por ${appSettings.celebrationSignature}`
      : "Que sea un año inolvidable",
    filename: "del-27-feliz-2027.svg"
  });
  showToast("Tarjeta SVG de celebración preparada para descargar.");
});

document.getElementById("wish-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = document.getElementById("wish-text").value.trim();
  const signature = document.getElementById("wish-signature").value.trim();
  const kind = document.getElementById("wish-is-resolution").checked ? "resolution" : "wish";
  const isCapsule = document.getElementById("wish-is-capsule").checked;
  const selectedDate = document.getElementById("wish-capsule-date").value;
  const capsuleOpenAt = isCapsule && selectedDate !== "now" ? selectedDate : null;
  const wish = createWish({ text, signature, kind, capsuleOpenAt });
  if (!wish) {
    wishStatus.textContent = "No se pudo guardar el deseo. Comprueba el texto y el espacio disponible.";
    return;
  }
  event.currentTarget.reset();
  document.getElementById("wish-capsule-date").disabled = true;
  wishStatus.textContent = getGuestMode()
    ? "Deseo añadido solo a esta sesión de invitado; no se guardará en este dispositivo."
    : "Deseo guardado en este dispositivo y sincronizado con tus otras pestañas.";
  renderWishes();
});

for (const control of [wishSearch, wishTypeFilter, wishFavoriteFilter, wishDateFilter]) {
  control.addEventListener(control === wishSearch ? "input" : "change", renderWishes);
}
document.getElementById("wish-is-capsule").addEventListener("change", (event) => {
  document.getElementById("wish-capsule-date").disabled = !event.currentTarget.checked;
});
document.getElementById("wish-inspiration-previous").addEventListener("click", () => {
  wishQuoteIndex = (wishQuoteIndex - 1 + wishQuotes.length) % wishQuotes.length;
  renderWishInspiration();
});
document.getElementById("wish-inspiration-next").addEventListener("click", () => {
  wishQuoteIndex = (wishQuoteIndex + 1) % wishQuotes.length;
  renderWishInspiration();
});

document.getElementById("wish-guest-start").addEventListener("click", () => {
  guestModeBeforeQuickPass = getGuestMode();
  setGuestMode(true);
  wishesMainCard.hidden = true;
  wishGuestPanel.hidden = false;
  document.getElementById("wish-guest-text").focus();
});
document.getElementById("wish-guest-cancel").addEventListener("click", () => {
  wishGuestPanel.hidden = true;
  wishesMainCard.hidden = false;
  setGuestMode(guestModeBeforeQuickPass);
  document.getElementById("wish-guest-start").focus();
});
document.getElementById("wish-guest-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const wish = createWish({
    text: document.getElementById("wish-guest-text").value.trim(),
    signature: document.getElementById("wish-guest-signature").value.trim()
  });
  if (!wish) {
    wishStatus.textContent = "No se pudo añadir el deseo. Comprueba el texto.";
    return;
  }
  event.currentTarget.reset();
  wishGuestPanel.hidden = true;
  wishesMainCard.hidden = false;
  activateTab(tabs[0], true);
  showToast("Deseo de invitado añadido a esta sesión. Modo invitado sigue activo; no se guardará en el dispositivo.");
});

renderWishes();

function processShareTarget() {
  const params = new URLSearchParams(window.location.search);
  const sharedKeys = ["title", "text", "url"];
  if (!sharedKeys.some((key) => params.has(key))) return false;
  const sharedData = {
    title: (params.get("title") || "").slice(0, 250),
    text: (params.get("text") || "").slice(0, 2000),
    url: (params.get("url") || "").slice(0, 2048)
  };
  for (const key of sharedKeys) params.delete(key);
  const remainingQuery = params.toString();
  const cleanUrl = `${window.location.pathname}${remainingQuery ? `?${remainingQuery}` : ""}${window.location.hash}`;
  window.history.replaceState(window.history.state, "", cleanUrl);
  window.dispatchEvent(new CustomEvent("del27:share-target", { detail: sharedData }));
  return true;
}

document.addEventListener("DOMContentLoaded", () => {
  if (!processShareTarget()) void applyHashRoute();
});

if (appSettings.wakeLockEnabled) void acquireWakeLock();
