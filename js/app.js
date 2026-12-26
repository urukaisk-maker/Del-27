import { getCelebrated2027, setCelebrated2027, setStorageErrorHandler } from "./state.js";

const tabs = Array.from(document.querySelectorAll("[role='tab']"));
const panels = Array.from(document.querySelectorAll("[data-panel]"));
const status = document.getElementById("app-status");
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
let reducedMotion = motionPreference.matches;
const toastRegion = document.getElementById("toast-region");
let toastTimer = 0;

function showToast(message) {
  toastRegion.textContent = message;
  toastRegion.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastRegion.classList.remove("is-visible"), 3600);
}

window.showToast = showToast;
setStorageErrorHandler(showToast);

function activateTab(tab, moveFocus = false) {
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
if (requestedTab) activateTab(requestedTab);

const countdownElements = {
  days: document.getElementById("days"),
  hours: document.getElementById("hours"),
  minutes: document.getElementById("minutes"),
  seconds: document.getElementById("seconds")
};
const countdownCaption = document.getElementById("countdown-caption");
const countdownLive = document.getElementById("countdown-live");
const celebrationMessage = document.getElementById("celebration-message");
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
let celebrationTimer = 0;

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
    updateCountdownValue(countdownElements.days, "000");
    updateCountdownValue(countdownElements.hours, "00");
    updateCountdownValue(countdownElements.minutes, "00");
    updateCountdownValue(countdownElements.seconds, "00");
    countdownCaption.textContent = "¡FELIZ 2027!";
    if (lastAnnouncedMinute !== "celebrated") {
      lastAnnouncedMinute = "celebrated";
      countdownLive.textContent = "¡Feliz 2027! Ha llegado el nuevo año.";
    }
    celebrateArrival();
    return;
  }
  countdownCaption.textContent = "PARA EL PRIMER AMANECER";
  const totalSeconds = Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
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
}

function setChimesEnabled(enabled) {
  chimesEnabled = enabled;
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
}

function launchFireworks(burstCount = 1) {
  if (!context) return;
  const colors = ["#ff6a00", "#ff9a2f", "#ffd166", "#fff0b3"];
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
  const colors = ["#ff6a00", "#ff9a2f", "#ffd166", "#fff0b3"];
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
  context.globalAlpha = 1;
  if (particles.length) {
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
    particles = [];
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastFrame = 0;
    context?.clearRect(0, 0, canvas.clientWidth, window.innerHeight);
  } else if (partyMode && !ambientFireworksTimer) {
    ambientFireworksTimer = window.setInterval(() => launchFireworks(1), 2800);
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
let partyMode = false;
let partyFullscreen = false;
let wakeLockSentinel = null;
let ambientFireworksTimer = 0;
let wakeLockFallbackShown = false;

async function acquireWakeLock() {
  if (!partyMode || document.visibilityState !== "visible") return;
  if (!navigator.wakeLock?.request) {
    if (!wakeLockFallbackShown) {
      showToast("El Modo Fiesta sigue activo, aunque este dispositivo no permite mantener la pantalla encendida.");
      wakeLockFallbackShown = true;
    }
    return;
  }
  if (wakeLockSentinel && !wakeLockSentinel.released) return;

  try {
    const sentinel = await navigator.wakeLock.request("screen");
    wakeLockSentinel = sentinel;
    sentinel.addEventListener("release", () => {
      if (wakeLockSentinel === sentinel) wakeLockSentinel = null;
    });
  } catch {
    if (!wakeLockFallbackShown) {
      showToast("No se pudo mantener la pantalla encendida; el Modo Fiesta continúa activo.");
      wakeLockFallbackShown = true;
    }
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
  await releaseWakeLock();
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

async function startPartyMode({ requestFullscreen = true } = {}) {
  partyMode = true;
  document.body.classList.add("party-mode");
  tvModeButton.setAttribute("aria-pressed", "true");
  tvModeButton.textContent = requestFullscreen ? "Salir del Modo Fiesta" : "Activar pantalla completa";
  activateTab(tabs[0]);
  if (!reducedMotion && !ambientFireworksTimer) {
    ambientFireworksTimer = window.setInterval(() => launchFireworks(1), 2800);
  }

  if (requestFullscreen) await enterPartyFullscreen();
  else await acquireWakeLock();
}

function simulateArrival() {
  if (simulationActive) return;
  simulationActive = true;
  updateCountdownValue(countdownElements.days, "000");
  updateCountdownValue(countdownElements.hours, "00");
  updateCountdownValue(countdownElements.minutes, "00");
  updateCountdownValue(countdownElements.seconds, "00");
  countdownCaption.textContent = "¡FELIZ 2027!";
  countdownLive.textContent = "Simulación de llegada a 2027.";
  celebrateArrival(true);
  window.clearTimeout(simulationTimer);
  simulationTimer = window.setTimeout(() => {
    simulationActive = false;
    lastAnnouncedMinute = "";
    updateCountdown();
  }, 7400);
}

tvModeButton.addEventListener("click", () => {
  if (partyMode && partyFullscreen) void stopPartyMode();
  else if (partyMode) void enterPartyFullscreen();
  else void startPartyMode();
});
simulateArrivalButton.addEventListener("click", simulateArrival);

if (new URLSearchParams(window.location.search).get("fiesta") === "1") {
  void startPartyMode({ requestFullscreen: false });
}

document.addEventListener("fullscreenchange", () => {
  if (partyMode && partyFullscreen && !document.fullscreenElement) void stopPartyMode();
});

document.addEventListener("visibilitychange", () => {
  if (partyMode && document.visibilityState === "visible") void acquireWakeLock();
});

function isTextEntryTarget(target) {
  return target instanceof Element && (
    target.matches("input, textarea, select") ||
    target.closest("[contenteditable='true']") !== null
  );
}

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const typing = isTextEntryTarget(event.target);
  if (event.key === "Escape") {
    if (partyMode) {
      event.preventDefault();
      void stopPartyMode();
    } else if (videoDialog.open) {
      event.preventDefault();
      document.getElementById("video-close").click();
    }
    return;
  }
  if (videoDialog.open) return;
  if (typing) return;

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
