const tabs = Array.from(document.querySelectorAll("[role='tab']"));
const panels = Array.from(document.querySelectorAll("[data-panel]"));
const status = document.getElementById("app-status");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const toastRegion = document.getElementById("toast-region");
let toastTimer = 0;

function showToast(message) {
  toastRegion.textContent = message;
  toastRegion.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastRegion.classList.remove("is-visible"), 3600);
}

window.showToast = showToast;

const favoriteKinds = ["stations", "videos"];
const favorites = { stations: [], videos: [] };

function cleanFavoriteList(value) {
  return Array.isArray(value)
    ? value.filter((entry) =>
      entry &&
      typeof entry.id === "string" &&
      entry.id.length <= 4096 &&
      entry.details &&
      typeof entry.details === "object"
    ).slice(0, 200)
    : [];
}

try {
  const storedFavorites = JSON.parse(window.localStorage.getItem("del27-favorites") || "{}");
  for (const kind of favoriteKinds) favorites[kind] = cleanFavoriteList(storedFavorites[kind]);
} catch {
  showToast("No se pudieron recuperar los favoritos guardados en este dispositivo.");
}

function saveFavorites() {
  try {
    window.localStorage.setItem("del27-favorites", JSON.stringify(favorites));
  } catch {
    showToast("No se pudieron guardar los favoritos en este dispositivo.");
  }
}

window.del27Favorites = {
  list(kind) {
    return favoriteKinds.includes(kind)
      ? favorites[kind].map((entry) => entry.details)
      : [];
  },
  has(kind, id) {
    return favoriteKinds.includes(kind) && favorites[kind].some((entry) => entry.id === id);
  },
  toggle(kind, id, details) {
    if (!favoriteKinds.includes(kind) || typeof id !== "string" || !id) return false;
    const entries = favorites[kind];
    const existingIndex = entries.findIndex((entry) => entry.id === id);
    if (existingIndex >= 0) {
      entries.splice(existingIndex, 1);
    } else {
      entries.push({ id, details });
    }
    saveFavorites();
    return existingIndex < 0;
  }
};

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

const countdownElements = {
  days: document.getElementById("days"),
  hours: document.getElementById("hours"),
  minutes: document.getElementById("minutes"),
  seconds: document.getElementById("seconds")
};
const countdownCaption = document.getElementById("countdown-caption");
const targetDate = new Date(2027, 0, 1, 0, 0, 0, 0);
let celebrated = false;

function updateCountdown() {
  const remaining = targetDate.getTime() - Date.now();
  if (remaining <= 0) {
    for (const element of Object.values(countdownElements)) element.textContent = "00";
    countdownElements.days.textContent = "000";
    countdownCaption.textContent = "¡FELIZ 2027!";
    if (!celebrated) {
      celebrated = true;
      launchFireworks(5);
    }
    return;
  }
  const totalSeconds = Math.floor(remaining / 1000);
  countdownElements.days.textContent = String(Math.floor(totalSeconds / 86400)).padStart(3, "0");
  countdownElements.hours.textContent = String(Math.floor((totalSeconds % 86400) / 3600)).padStart(2, "0");
  countdownElements.minutes.textContent = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
  countdownElements.seconds.textContent = String(totalSeconds % 60).padStart(2, "0");
}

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
  for (let burst = 0; burst < burstCount; burst += 1) {
    const centerX = viewportWidth * (0.15 + Math.random() * 0.7);
    const centerY = window.innerHeight * (0.12 + Math.random() * 0.5);
    const count = reducedMotion ? 12 : 44;
    for (let index = 0; index < count; index += 1) {
      const angle = (Math.PI * 2 * index) / count + Math.random() * 0.08;
      const speed = 1.1 + Math.random() * (reducedMotion ? 1.5 : 4.2);
      particles.push({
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
    particle.vy += 0.025 * elapsed;
    particle.life -= particle.decay * elapsed;
    context.globalAlpha = Math.max(particle.life, 0);
    context.fillStyle = particle.color;
    context.beginPath();
    context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    context.fill();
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

document.getElementById("launch-fireworks").addEventListener("click", () => launchFireworks());
window.addEventListener("resize", resizeCanvas);
resizeCanvas();
updateCountdown();
updateClocks();
window.setInterval(updateCountdown, 1000);
window.setInterval(updateClocks, 1000);

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {
    status.textContent = "No se pudo activar el modo sin conexión. Comprueba la conexión e inténtalo de nuevo.";
  });
}

const anniversaryStatus = document.getElementById("anniversary-status");
const anniversaryList = document.getElementById("anniversary-list");

function showAnniversaryFallback() {
  anniversaryStatus.textContent = "No se pudieron consultar las efemérides.";
  anniversaryList.replaceChildren();
  const item = document.createElement("li");
  item.className = "anniversary-fallback";
  item.textContent = "La historia también se escribe hoy. Vuelve a intentarlo cuando tengas conexión.";
  anniversaryList.append(item);
  anniversaryList.setAttribute("aria-busy", "false");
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
    const events = Array.isArray(data.events) ? data.events.slice(0, 3) : [];
    if (!events.length) {
      showAnniversaryFallback();
      return;
    }

    anniversaryList.replaceChildren();
    for (const event of events) {
      if (typeof event.text !== "string" || !event.text.trim()) continue;
      const item = document.createElement("li");
      item.className = "anniversary-item";
      const year = document.createElement("span");
      year.className = "anniversary-year";
      year.textContent = typeof event.year === "number" ? String(event.year) : "";
      const text = document.createElement("p");
      text.textContent = event.text;
      item.append(year, text);
      anniversaryList.append(item);
    }

    if (!anniversaryList.childElementCount) {
      showAnniversaryFallback();
      return;
    }
    anniversaryStatus.textContent = "Tres hechos históricos de esta fecha.";
    anniversaryList.setAttribute("aria-busy", "false");
  } catch {
    showAnniversaryFallback();
  }
}

loadAnniversaries();

const tvModeButton = document.getElementById("tv-mode-toggle");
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

async function startPartyMode() {
  partyMode = true;
  document.body.classList.add("party-mode");
  tvModeButton.setAttribute("aria-pressed", "true");
  tvModeButton.textContent = "Salir del Modo Fiesta";
  activateTab(tabs[0]);
  if (!reducedMotion && !ambientFireworksTimer) {
    ambientFireworksTimer = window.setInterval(() => launchFireworks(1), 2800);
  }

  if (document.documentElement.requestFullscreen) {
    try {
      await document.documentElement.requestFullscreen();
      partyFullscreen = true;
    } catch {
      showToast("No se pudo abrir pantalla completa; el Modo Fiesta sigue activo.");
    }
  } else {
    showToast("Pantalla completa no disponible; el Modo Fiesta sigue activo.");
  }
  await acquireWakeLock();
}

tvModeButton.addEventListener("click", () => {
  if (partyMode) void stopPartyMode();
  else void startPartyMode();
});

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
    } else if (!document.getElementById("video-player-panel").hidden) {
      document.getElementById("video-close").click();
    }
    return;
  }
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
