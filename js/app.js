import {
  exportUserData,
  getCelebrated2027,
  getGuestMode,
  getLocalStats,
  getSettings,
  getWishes,
  importUserData,
  resetLocalStats,
  setCelebrated2027,
  setGuestMode,
  setSettings,
  setStorageErrorHandler,
  subscribeStateChanges
} from "./state.js";

const tabs = Array.from(document.querySelectorAll("[role='tab']"));
const panels = Array.from(document.querySelectorAll("[data-panel]"));
const status = document.getElementById("app-status");
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
let reducedMotion = motionPreference.matches;
const toastRegion = document.getElementById("toast-region");
let toastTimer = 0;
let countdownTitle = "00d 00:00:00";
let countdownFinished = false;
let currentRadioTitle = "";
let radioIsPlaying = false;
let appSettings = getSettings();

function showToast(message) {
  toastRegion.textContent = message;
  toastRegion.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastRegion.classList.remove("is-visible"), 3600);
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
    touchStart = outside ? { x: touch.clientX, y: touch.clientY } : null;
  }, { capture: true, passive: true });

  window.addEventListener("touchmove", (event) => {
    if (!dialog.open || !touchStart) return;
    const touch = event.touches[0];
    if (!touch) return;
    if (!isOutsideContent(touch.clientX, touch.clientY)) {
      touchStart = null;
      noteModalInteraction(event);
      return;
    }
    if (Math.abs(touch.clientY - touchStart.y) >= 50) {
      touchStart = null;
      scheduleBackdropDismiss();
    }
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
    document.body.classList.add("attract-mode");
    if (!reducedMotion && !ambientFireworksTimer) {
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
    (event.target.closest(".audio-dock, .main-nav") || bottomChromeShouldStayVisible())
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
  const acceptedThemes = new Set(["naranja-clasico", "neon-lava", "dorado-27"]);
  if (!acceptedThemes.has(theme)) return;
  document.documentElement.dataset.theme = theme;
  const themeSelect = document.getElementById("settings-theme-select");
  if (themeSelect) themeSelect.value = theme;
}

applyTheme(appSettings.theme);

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

subscribeStateChanges((change) => {
  if (change.type === "settings") {
    appSettings = change.value;
    applyTheme(appSettings.theme);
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
  } else if (change.type === "stats" || change.type === "wishes") {
    updateLocalStatsUI();
  }
});
updateLocalStatsUI();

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
const finalCountdown = document.getElementById("final-countdown");
const targetDate = new Date(2027, 0, 1, 0, 0, 0, 0);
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

let celebrated = getCelebrated2027();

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
  countdownLive.textContent = `Faltan ${parts.join(", ")} para el 1 de enero de 2027.`;
}

function celebrateArrival(simulated = false) {
  if (!simulated) {
    if (celebrated) return;
    celebrated = true;
    setCelebrated2027();
  }

  document.body.classList.remove("new-year-celebration");
  void document.body.offsetWidth;
  document.body.classList.add("new-year-celebration");
  celebrationMessage.textContent = simulated
    ? "Simulación: ¡Feliz 2027! Que este nuevo año te regale alegría, ilusión y momentos inolvidables."
    : "¡Feliz 2027! Que este nuevo año te regale alegría, ilusión y momentos inolvidables.";
  celebrationMessage.hidden = false;
  if (!reducedMotion) navigator.vibrate?.([120, 60, 120, 60, 260]);
  launchFireworks(reducedMotion ? 1 : 6);
  launchConfetti(reducedMotion ? 8 : 100);
  if (chimesEnabled) playChimeSequence();

  window.clearTimeout(celebrationTimer);
  celebrationTimer = window.setTimeout(() => {
    document.body.classList.remove("new-year-celebration");
    if (simulated) celebrationMessage.hidden = true;
  }, 7200);
}

function updateCountdown() {
  if (simulationActive) return;
  const remaining = targetDate.getTime() - Date.now();
  if (remaining <= 0) {
    countdownFinished = true;
    countdownTitle = "00d 00:00:00";
    updateDocumentTitle();
    updateCountdownValue(countdownElements.days, "000");
    updateCountdownValue(countdownElements.hours, "00");
    updateCountdownValue(countdownElements.minutes, "00");
    updateCountdownValue(countdownElements.seconds, "00");
    finalCountdown.hidden = true;
    document.body.classList.remove("final-seconds");
    countdownCaption.textContent = "¡FELIZ 2027!";
    if (lastAnnouncedMinute !== "celebrated") {
      lastAnnouncedMinute = "celebrated";
      countdownLive.textContent = "¡Feliz 2027! Ha llegado el nuevo año.";
    }
    celebrateArrival();
    return;
  }
  countdownFinished = false;
  countdownCaption.textContent = "PARA EL PRIMER AMANECER";
  const totalSeconds = Math.floor(remaining / 1000);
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
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  countdownTitle = `${String(days).padStart(2, "0")}d ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
  updateDocumentTitle();
  updateCountdownValue(countdownElements.days, String(days).padStart(3, "0"));
  updateCountdownValue(countdownElements.hours, String(hours).padStart(2, "0"));
  updateCountdownValue(countdownElements.minutes, String(minutes).padStart(2, "0"));
  updateCountdownValue(countdownElements.seconds, String(totalSeconds % 60).padStart(2, "0"));
  const minuteKey = `${days}:${hours}:${minutes}`;
  if (minuteKey !== lastAnnouncedMinute) {
    lastAnnouncedMinute = minuteKey;
    announceCountdown(days, hours, minutes);
  }
  countdownInitialized = true;
}

function playChimeSequence() {
  if (!chimesEnabled || !audioContext || audioContext.state !== "running") return;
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

  function playCountdownBell(second) {
    if (!chimesEnabled || !audioContext || audioContext.state !== "running") return;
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
  })
}));

function updateClocks() {
  const now = new Date();
  for (const clock of clockFormatters) {
    clock.element.dateTime = now.toISOString();
    clock.element.textContent = clock.formatter.format(now);
  }
}

const canvas = document.getElementById("fireworks");
const context = canvas.getContext("2d");
let particles = [];
let ambientLights = [];
let animationFrame = 0;
let lastFrame = 0;

function resizeCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = document.documentElement.clientWidth;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${window.innerHeight}px`;
  if (context) context.setTransform(ratio, 0, 0, ratio, 0, 0);
  if (!reducedMotion && ambientLights.length === 0) {
    ambientLights = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      phase: Math.random() * Math.PI * 2,
      radius: 0.6 + Math.random() * 1.2
    }));
  }
}

function launchFireworks(burstCount = 1) {
  if (!context) return;
  const palette = {
    "naranja-clasico": ["#ff6a00", "#ff9a2f", "#ffd166", "#fff0b3"],
    "neon-lava": ["#ff4500", "#ff6a00", "#ff9d00", "#ffe0a3"],
    "dorado-27": ["#f5b301", "#ff7a00", "#ffbe5c", "#fff0b3"]
  };
  const colors = palette[appSettings.theme] || palette["naranja-clasico"];
  const viewportWidth = canvas.clientWidth;
  const safeBurstCount = Math.min(burstCount, reducedMotion ? 1 : 6);
  for (let burst = 0; burst < safeBurstCount; burst += 1) {
    const centerX = viewportWidth * (0.15 + Math.random() * 0.7);
    const centerY = window.innerHeight * (0.12 + Math.random() * 0.5);
    const count = reducedMotion ? 6 : 44;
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
  if (particles.length > 600) particles.splice(0, particles.length - 600);
  if (!animationFrame) animationFrame = requestAnimationFrame(animateFireworks);
}

function launchConfetti(count = reducedMotion ? 8 : 100) {
  if (!context) return;
  const safeCount = Math.min(count, reducedMotion ? 8 : 120);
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
  if (particles.length > 600) particles.splice(0, particles.length - 600);
  if (!animationFrame) animationFrame = requestAnimationFrame(animateFireworks);
}

function animateFireworks(timestamp) {
  if (!context) {
    animationFrame = 0;
    return;
  }
  const elapsed = lastFrame ? Math.min((timestamp - lastFrame) / 16.67, 2) : 1;
  lastFrame = timestamp;
  context.clearRect(0, 0, canvas.clientWidth, window.innerHeight);
  particles = particles.filter((particle) => particle.life > 0);
  for (const particle of particles) {
    particle.x += particle.vx * elapsed;
    particle.y += particle.vy * elapsed;
    particle.vy += (particle.type === "confetti" ? 0.035 : 0.025) * elapsed;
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
    } else {
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
  }
  if (partyMode && !reducedMotion) {
    const ambienceColors = {
      "naranja-clasico": "255, 106, 0",
      "neon-lava": "255, 69, 0",
      "dorado-27": "245, 179, 1"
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
  if (particles.length || (partyMode && !reducedMotion)) {
    animationFrame = requestAnimationFrame(animateFireworks);
  } else {
    animationFrame = 0;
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
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastFrame = 0;
    context?.clearRect(0, 0, canvas.clientWidth, window.innerHeight);
  } else if (partyMode && !ambientFireworksTimer) {
    resizeCanvas();
    ambientFireworksTimer = window.setInterval(() => launchFireworks(1), 2800);
    animationFrame = requestAnimationFrame(animateFireworks);
  }
});

document.getElementById("launch-fireworks").addEventListener("click", () => launchFireworks());
window.addEventListener("resize", resizeCanvas);
resizeCanvas();
updateCountdown();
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
      const url = getWikipediaArticleUrl(event);
      if (!url) continue;
      anniversaryEvents.push({
        year: typeof event.year === "number" && Number.isFinite(event.year)
          ? String(event.year)
          : "",
        text: event.text.trim().slice(0, 1200),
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

loadAnniversaries();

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
    sentinel.addEventListener("release", () => {
      if (wakeLockSentinel === sentinel) wakeLockSentinel = null;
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
  if (!sentinel || sentinel.released) return;
  try {
    await sentinel.release();
  } catch {
    showToast("No se pudo liberar el bloqueo de pantalla.");
  }
}

function stopAmbientFireworks() {
  window.clearInterval(ambientFireworksTimer);
  ambientFireworksTimer = 0;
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
  if (!reducedMotion && !ambientFireworksTimer) {
    ambientFireworksTimer = window.setInterval(() => launchFireworks(1), 2800);
  }
  if (!reducedMotion && !animationFrame) animationFrame = requestAnimationFrame(animateFireworks);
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
  if ((partyMode || appSettings.wakeLockEnabled) && document.visibilityState === "visible") void acquireWakeLock();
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
    if (settingsDialog.open) {
      event.preventDefault();
      document.getElementById("settings-close").click();
    } else if (videoDialog.open) {
      event.preventDefault();
      document.getElementById("video-close").click();
    } else if (document.body.classList.contains("countdown-only-mode")) {
      event.preventDefault();
      setCountdownOnly(false);
    } else if (document.body.classList.contains("audio-only-mode")) {
      event.preventDefault();
      audioOnlyExit.click();
    } else if (partyMode) {
      event.preventDefault();
      void stopPartyMode();
      setHashRoute("inicio");
    }
    return;
  }
  if (videoDialog.open || settingsDialog.open) return;
  if (typing) return;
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
const settingsStatus = document.getElementById("settings-status");
let settingsReturnFocus = null;
let settingsCloseTimer = 0;
guestModeToggle.checked = getGuestMode();
settingsThemeSelect.value = appSettings.theme;
wakeLockToggle.checked = appSettings.wakeLockEnabled;
attractToggle.checked = appSettings.attractEnabled;
partyAttractToggle.checked = appSettings.attractEnabled;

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
document.getElementById("reset-local-stats").addEventListener("click", () => {
  if (!resetLocalStats()) {
    settingsStatus.textContent = "No se pudieron reiniciar las estadísticas locales.";
    return;
  }
  updateLocalStatsUI();
  settingsStatus.textContent = "Estadísticas locales reiniciadas. Los deseos guardados se conservan.";
});

document.getElementById("export-user-data").addEventListener("click", () => {
  const data = exportUserData();
  const fileUrl = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json"
  }));
  const download = document.createElement("a");
  download.href = fileUrl;
  download.download = `del-27-datos-${new Date().toISOString().slice(0, 10)}.json`;
  download.hidden = true;
  document.body.append(download);
  download.click();
  download.remove();
  window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
  settingsStatus.textContent = "Exportación JSON preparada.";
});

const importUserDataInput = document.getElementById("import-user-data-file");
document.getElementById("import-user-data").addEventListener("click", () => importUserDataInput.click());
importUserDataInput.addEventListener("change", async () => {
  const file = importUserDataInput.files?.[0];
  importUserDataInput.value = "";
  if (!file) return;
  if (file.size > 1024 * 1024) {
    settingsStatus.textContent = "El archivo supera el tamaño máximo de 1 MB.";
    showToast(settingsStatus.textContent);
    return;
  }
  try {
    const contents = await file.text();
    const imported = importUserData(JSON.parse(contents));
    settingsStatus.textContent = imported
      ? "Datos importados correctamente."
      : "No se importaron los datos. Comprueba el formato del archivo.";
    if (imported) showToast("Datos de DEL 27 importados.");
  } catch {
    settingsStatus.textContent = "El archivo no contiene un JSON válido.";
    showToast(settingsStatus.textContent);
  }
});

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
