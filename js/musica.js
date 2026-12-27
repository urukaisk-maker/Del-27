import {
  broadcastRadioPlayback,
  getRadioFavoriteNote,
  getLastStation,
  getRadioHistory,
  getSettings,
  hasFavorite,
  listFavorites,
  saveRadioPlayback,
  recordStationListen,
  setRadioFavoriteNote,
  subscribeStateChanges,
  toggleFavorite
} from "./state.js";

const RADIO_SERVERS = [
  "https://de1.api.radio-browser.info",
  "https://nl1.api.radio-browser.info",
  "https://at1.api.radio-browser.info"
];
// Si un servidor no responde, se cancela su petición a los 5 s y se prueba el siguiente.
const RADIO_REQUEST_TIMEOUT_MS = 5000;
const GENRE_LABELS = {
  electronic: "Electrónica",
  synthwave: "Onda sintética",
  chillwave: "Onda relajada",
  rock: "Rock",
  pop: "Pop",
  latin: "Latina"
};
const DEFAULT_RADIO_ARTWORK = new URL("./assets/radio-cover.png", document.baseURI).href;
const stationSearchForm = document.getElementById("station-search-form");
const stationSearch = document.getElementById("station-search");
const genreButtons = Array.from(document.querySelectorAll("[data-genre]"));
const spanishFilter = document.getElementById("spanish-filter");
const radioFavoritesFilter = document.getElementById("radio-favorites-filter");
const radioCountryFilter = document.getElementById("radio-country-filter");
const radioRandomButton = document.getElementById("radio-random");
const radioStatus = document.getElementById("radio-status");
const stationList = document.getElementById("station-list");
const audioPlayer = document.getElementById("audio-player");
const radioCover = document.getElementById("radio-cover");
const nowPlaying = document.getElementById("now-playing");
const playerStatus = document.getElementById("player-status");
const playToggle = document.getElementById("player-play-toggle");
const stopButton = document.getElementById("player-stop");
const volumeControl = document.getElementById("player-volume");
const audioEqualizer = document.getElementById("audio-equalizer");
const radioLiveIndicator = document.getElementById("radio-live-indicator");
const lastStationName = document.getElementById("last-station-name");
const resumeLastStationButton = document.getElementById("resume-last-station");
const radioHistory = document.getElementById("radio-history");
const radioHistoryList = document.getElementById("radio-history-list");
const sleepTimerSelect = document.getElementById("sleep-timer-select");
const sleepTimerCountdown = document.getElementById("sleep-timer-countdown");
const sleepTimerCancel = document.getElementById("sleep-timer-cancel");
const countryNames = new Intl.DisplayNames(["es"], { type: "region" });
const stationResultsCache = new Map();
const MAX_RECENT_STATIONS = 8;
const MAX_RECONNECT_ATTEMPTS = 3;
let selectedGenre = "electronic";
let spanishOnly = true;
let radioFavoritesOnly = false;
let selectedStation = null;
let visibleStations = [];
let requestController = null;
let searchTimer = 0;
let lastPlayedStation = getLastStation();
let recentStations = getRadioHistory();
let automaticReconnect = false;
let reconnectAttempts = 0;
let reconnectTimer = 0;
let stalledTimer = 0;
let stablePlaybackTimer = 0;
let reconnectExhausted = false;
let sleepTimerDeadline = 0;
let sleepTimerInterval = 0;
let sleepFadeStarted = false;
let remotePlaybackSource = "";
let remotePlaybackStationId = "";
let targetVolume = Number(volumeControl.value);
let volumeFrame = 0;
let volumeTransitionId = 0;
let volumeRampResolve = null;
let stationTransitionId = 0;
let fadeInAfterSwitch = false;
let radioDucked = false;
let radioDuckTimer = 0;
let radioSettings = getSettings();

if (lastPlayedStation) selectedStation = { station: lastPlayedStation, stationIndex: -1 };

function setRadioStatus(message, state = "") {
  radioStatus.textContent = message;
  radioStatus.dataset.state = state;
}

spanishFilter.addEventListener("click", () => {
  spanishOnly = !spanishOnly;
  spanishFilter.classList.toggle("is-active", spanishOnly);
  spanishFilter.setAttribute("aria-pressed", String(spanishOnly));
  loadStations();
});
radioCountryFilter.addEventListener("change", loadStations);
radioRandomButton.addEventListener("click", () => {
  const candidates = radioFavoritesOnly
    ? visibleStations
    : visibleStations.filter(isSpanishStation);
  if (!candidates.length) {
    window.showToast(radioFavoritesOnly
      ? "No hay emisoras favoritas disponibles para elegir."
      : "No hay emisoras en español cargadas. Espera a que termine la búsqueda.");
    return;
  }
  const station = candidates[Math.floor(Math.random() * candidates.length)];
  playStation(station, visibleStations.indexOf(station));
});

function setPlayerStatus(message, state = "") {
  playerStatus.textContent = message;
  playerStatus.dataset.state = state;
}

function setAudioVolumeSafely(value) {
  const normalized = Math.max(0, Math.min(1, value));
  try {
    audioPlayer.volume = normalized;
    return Math.abs(audioPlayer.volume - normalized) < 0.02;
  } catch {
    return false;
  }
}

function cancelVolumeRamp() {
  volumeTransitionId += 1;
  if (volumeFrame) cancelAnimationFrame(volumeFrame);
  volumeFrame = 0;
  if (volumeRampResolve) {
    const resolve = volumeRampResolve;
    volumeRampResolve = null;
    resolve(false);
  }
}

function fadeAudioVolumeTo(target, duration) {
  cancelVolumeRamp();
  const transitionId = volumeTransitionId;
  const startVolume = audioPlayer.volume;
  const safeTarget = Math.max(0, Math.min(1, target));
  if (!Number.isFinite(startVolume) || duration <= 0 || !setAudioVolumeSafely(startVolume)) {
    setAudioVolumeSafely(safeTarget);
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    const startTime = performance.now();
    volumeRampResolve = resolve;
    const finish = (success) => {
      volumeFrame = 0;
      volumeRampResolve = null;
      resolve(success);
    };
    const step = (now) => {
      if (transitionId !== volumeTransitionId) {
        finish(false);
        return;
      }
      const progress = Math.min(1, (now - startTime) / duration);
      const value = startVolume + (safeTarget - startVolume) * progress;
      if (!setAudioVolumeSafely(value)) {
        finish(false);
        return;
      }
      if (progress < 1) volumeFrame = requestAnimationFrame(step);
      else finish(true);
    };
    volumeFrame = requestAnimationFrame(step);
  });
}

function getAudibleTargetVolume() {
  if (sleepFadeStarted) return 0;
  return targetVolume * (radioDucked ? 0.3 : 1);
}

function getHistoryTimeLabel(listenedAt) {
  if (typeof listenedAt !== "string" || !Number.isFinite(Date.parse(listenedAt))) return "reciente";
  const listenedDate = new Date(listenedAt);
  const today = new Date();
  const dayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const listenedDay = new Date(listenedDate.getFullYear(), listenedDate.getMonth(), listenedDate.getDate()).getTime();
  const daysAgo = Math.round((dayStart - listenedDay) / 86400000);
  if (daysAgo === 0) return "hoy";
  if (daysAgo === 1) return "ayer";
  if (daysAgo > 1 && daysAgo < 7) return "esta semana";
  return new Intl.DateTimeFormat("es", { dateStyle: "short" }).format(listenedDate);
}

window.addEventListener("del27:radio-duck", (event) => {
  const duration = Number(event.detail?.duration);
  const factor = Number(event.detail?.factor);
  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(factor) || factor < 0 || factor > 1) return;
  radioDucked = true;
  window.clearTimeout(radioDuckTimer);
  void fadeAudioVolumeTo(
    sleepFadeStarted ? 0 : targetVolume * factor,
    140
  );
  radioDuckTimer = window.setTimeout(() => {
    radioDucked = false;
    const remainingSleepMs = sleepTimerDeadline ? Math.max(0, sleepTimerDeadline - Date.now()) : 0;
    if (sleepFadeStarted && remainingSleepMs > 0) {
      void fadeAudioVolumeTo(0, remainingSleepMs);
    } else {
      void fadeAudioVolumeTo(targetVolume, 250);
    }
  }, duration);
});

function cleanStationText(value, fallback, limit) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, limit) || fallback
    : fallback;
}

function getHttpsStream(station) {
  if (!station || typeof station.url_resolved !== "string") return "";
  try {
    const stream = new URL(station.url_resolved.trim());
    if (stream.protocol !== "https:" || stream.username || stream.password || !stream.hostname) return "";
    return stream.href;
  } catch {
    return "";
  }
}

function normalizeStationRecord(station) {
  const stream = getHttpsStream(station);
  if (!stream) return null;
  const stationuuid = typeof station.stationuuid === "string"
    ? station.stationuuid.trim().slice(0, 128)
    : "";
  const countrycode = typeof station.countrycode === "string" &&
    /^[a-z]{2}$/i.test(station.countrycode.trim())
    ? station.countrycode.trim().toUpperCase()
    : "";
  const language = Array.isArray(station.language)
    ? cleanStationText(station.language.join(", "), "", 100)
    : cleanStationText(station.language, "", 100);
  const votes = Number(station.votes);
  return {
    stationuuid: stationuuid || stream,
    name: cleanStationText(station.name, "Emisora sin nombre", 240),
    countrycode,
    language,
    favicon: getSafeArtworkUrl(station.favicon),
    url_resolved: stream,
    votes: Number.isFinite(votes) ? Math.max(0, votes) : 0,
    lastcheckok: 1
  };
}

function getSafeArtworkUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return "";
  try {
    const artworkUrl = new URL(value.trim());
    if (artworkUrl.protocol !== "https:" || artworkUrl.username || artworkUrl.password) return "";
    return artworkUrl.href;
  } catch {
    return "";
  }
}

function updateMediaMetadata(station, artworkUrl) {
  if (!("mediaSession" in navigator) || !("MediaMetadata" in window)) return;
  const genre = GENRE_LABELS[selectedGenre] || "Radio";
  const country = getCountryLabel(station);
  navigator.mediaSession.metadata = new window.MediaMetadata({
    title: cleanStationText(station.name, "Radio en directo", 240),
    artist: country === "País no indicado" ? genre : `${country} · ${genre}`,
    album: "DEL 27 · En directo",
    artwork: [{ src: artworkUrl, sizes: "512x512" }]
  });
}

function setStationArtwork(station) {
  const logoUrl = getSafeArtworkUrl(station.favicon);
  radioCover.onerror = () => {
    radioCover.onerror = null;
    radioCover.src = DEFAULT_RADIO_ARTWORK;
    updateMediaMetadata(station, DEFAULT_RADIO_ARTWORK);
  };
  radioCover.src = logoUrl || DEFAULT_RADIO_ARTWORK;
  updateMediaMetadata(station, logoUrl || DEFAULT_RADIO_ARTWORK);
}

function setMediaPlaybackState(state) {
  if ("mediaSession" in navigator) navigator.mediaSession.playbackState = state;
}

function setMediaActionHandler(action, handler) {
  if (!("mediaSession" in navigator) || typeof navigator.mediaSession.setActionHandler !== "function") return;
  try {
    navigator.mediaSession.setActionHandler(action, handler);
  } catch (error) {
    if (error.name !== "NotSupportedError") throw error;
  }
}

function renderLastStation() {
  if (!lastPlayedStation) {
    lastStationName.textContent = "Aún no has escuchado ninguna emisora.";
    resumeLastStationButton.disabled = true;
    return;
  }
  lastStationName.textContent = `${lastPlayedStation.name} · ${getCountryLabel(lastPlayedStation)}`;
  resumeLastStationButton.disabled = false;
}

function renderRecentStations() {
  radioHistoryList.replaceChildren();
  radioHistory.hidden = recentStations.length === 0;
  for (const station of recentStations) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.className = "radio-history-button";
    button.type = "button";
    const timeLabel = getHistoryTimeLabel(station.listenedAt);
    button.textContent = `${station.name} · ${getCountryLabel(station)} · ${timeLabel}`;
    button.setAttribute("aria-label", `Reproducir ${station.name}, escuchada ${timeLabel}`);
    button.addEventListener("click", () => playStation(station, -1));
    item.append(button);
    radioHistoryList.append(item);
  }
}

function savePlayedStation(station) {
  const normalized = normalizeStationRecord(station);
  if (!normalized) return;
  lastPlayedStation = normalized;
  const listenedStation = { ...normalized, listenedAt: new Date().toISOString() };
  recentStations = [
    listenedStation,
    ...recentStations.filter((entry) => entry.stationuuid !== normalized.stationuuid)
  ].slice(0, MAX_RECENT_STATIONS);
  saveRadioPlayback(lastPlayedStation, recentStations);
  renderLastStation();
  renderRecentStations();
}

function createStationParams() {
  const params = new URLSearchParams({
    limit: "60",
    hidebroken: "true",
    order: "votes",
    reverse: "true"
  });
  const countryCode = radioCountryFilter.value;
  if (countryCode) params.set("countrycode", countryCode);
  if (spanishOnly) params.set("language", "spanish");
  return params;
}

async function requestStations(path, signal) {
  if (signal.aborted) throw new DOMException("Solicitud cancelada", "AbortError");
  if (stationResultsCache.has(path)) return stationResultsCache.get(path);

  let lastHttpStatus = 0;
  for (const server of RADIO_SERVERS) {
    if (signal.aborted) throw new DOMException("Solicitud cancelada", "AbortError");
    const timeoutController = new AbortController();
    const abortRequest = () => timeoutController.abort();
    signal.addEventListener("abort", abortRequest, { once: true });
    const timeout = window.setTimeout(abortRequest, RADIO_REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`${server}${path}`, {
        headers: { Accept: "application/json" },
        signal: timeoutController.signal
      });
      if (!response.ok) {
        lastHttpStatus = response.status;
        throw new Error(`Radio Browser respondió con HTTP ${response.status}.`);
      }
      const stations = await response.json();
      if (!Array.isArray(stations)) throw new Error("La respuesta de Radio Browser no tiene el formato esperado.");
      stationResultsCache.set(path, stations);
      if (stationResultsCache.size > 40) {
        stationResultsCache.delete(stationResultsCache.keys().next().value);
      }
      return stations;
    } catch {
      if (signal.aborted) throw new DOMException("Solicitud cancelada", "AbortError");
    } finally {
      window.clearTimeout(timeout);
      signal.removeEventListener("abort", abortRequest);
    }
  }
  const detail = lastHttpStatus ? ` Última respuesta: HTTP ${lastHttpStatus}.` : "";
  throw new Error(`No se pudo conectar con Radio Browser. Comprueba la conexión e inténtalo de nuevo.${detail}`);
}

function createStationQuery({ name, country }) {
  const params = createStationParams();
  if (selectedGenre) params.set("tag", selectedGenre);
  if (name) params.set("name", name);
  if (country) params.set("country", country);
  return `/json/stations/search?${params}`;
}

function getCountryLabel(station) {
  const countryCode = typeof station.countrycode === "string"
    ? station.countrycode.trim().toUpperCase()
    : "";
  if (/^[A-Z]{2}$/.test(countryCode)) {
    const localizedName = countryNames.of(countryCode);
    if (localizedName) return localizedName;
  }
  return "País no indicado";
}

function stationFavoriteId(station) {
  const identifier = typeof station.stationuuid === "string" ? station.stationuuid.trim().slice(0, 128) : "";
  return identifier || getHttpsStream(station);
}

function stationHasShareableUuid(station) {
  return typeof station.stationuuid === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(station.stationuuid);
}

function isSpanishStation(station) {
  const languages = Array.isArray(station.language)
    ? station.language.join(",")
    : String(station.language || "");
  return /(?:^|[,;])\s*(?:spanish|español|es)\s*(?:$|[,;])/i.test(languages);
}

function getActiveHttpsStations(stations) {
  const unique = new Map();
  for (const station of stations) {
    if (!station || typeof station !== "object" || station.lastcheckok !== 1) continue;
    const normalized = normalizeStationRecord(station);
    if (normalized && !unique.has(normalized.stationuuid)) {
      unique.set(normalized.stationuuid, normalized);
    }
  }
  return Array.from(unique.values()).sort((a, b) => Number(b.votes) - Number(a.votes));
}

function renderStations(stations) {
  visibleStations = stations;
  stationList.replaceChildren();
  for (const [index, station] of stations.entries()) {
    const item = document.createElement("li");
    item.className = "station-item";
    const stationName = cleanStationText(station.name, "Emisora sin nombre", 240);

    const info = document.createElement("div");
    info.className = "station-info";

    const name = document.createElement("span");
    name.className = "station-name";
    name.textContent = stationName;

    const country = document.createElement("span");
    country.className = "station-country";
    country.textContent = getCountryLabel(station);
    info.append(name, country);

    const votes = document.createElement("span");
    votes.className = "station-votes";
    votes.textContent = `${Number(station.votes) || 0} votos`;

    const favoriteId = stationFavoriteId(station);
    const favoriteButton = document.createElement("button");
    favoriteButton.className = "favorite-toggle";
    favoriteButton.type = "button";
    favoriteButton.addEventListener("click", () => {
      const isFavorite = toggleFavorite("stations", favoriteId, {
        stationuuid: station.stationuuid || favoriteId,
        name: stationName,
        countrycode: String(station.countrycode || "").slice(0, 2),
        language: String(station.language || (spanishOnly ? "Spanish" : "")).slice(0, 100),
        favicon: getSafeArtworkUrl(station.favicon),
        url_resolved: getHttpsStream(station),
        votes: Number(station.votes) || 0,
        lastcheckok: 1
      });
      if (isFavorite === null) return;
      window.showToast(isFavorite ? "Emisora añadida a favoritos." : "Emisora retirada de favoritos.");
      if (radioFavoritesOnly) loadStations();
      else renderStations(visibleStations);
    });
    updateStationFavoriteButton(favoriteButton, favoriteId);

    if (stationHasShareableUuid(station)) {
      const shareButton = document.createElement("button");
      shareButton.className = "station-share-button";
      shareButton.type = "button";
      shareButton.textContent = "Copiar enlace";
      shareButton.setAttribute("aria-label", `Copiar enlace directo de ${stationName}`);
      shareButton.addEventListener("click", () => {
        void window.copyDel27DeepLink?.("radio", station.stationuuid);
      });
      item.append(info, votes, favoriteButton, shareButton);
    } else {
      item.append(info, votes, favoriteButton);
    }

    if (
      hasFavorite("stations", favoriteId) &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(favoriteId)
    ) {
      const noteLabel = document.createElement("label");
      noteLabel.className = "favorite-note-control";
      noteLabel.textContent = "Nota opcional";
      const noteInput = document.createElement("input");
      noteInput.type = "text";
      noteInput.maxLength = 200;
      noteInput.value = getRadioFavoriteNote(favoriteId);
      noteInput.placeholder = "Añadir una nota";
      noteInput.setAttribute("aria-label", `Nota para ${stationName}`);
      noteInput.addEventListener("change", () => {
        if (!setRadioFavoriteNote(favoriteId, noteInput.value)) {
          noteInput.value = getRadioFavoriteNote(favoriteId);
          window.showToast("No se pudo guardar la nota de la emisora.");
        }
      });
      noteLabel.append(noteInput);
      item.append(noteLabel);
    }

    const playButton = document.createElement("button");
    playButton.className = "button button-primary station-play";
    playButton.type = "button";
    playButton.textContent = "Escuchar";
    playButton.setAttribute("aria-label", `Escuchar ${stationName}`);
    playButton.addEventListener("click", () => playStation(station, index));

    item.append(playButton);
    stationList.append(item);
  }
}

function updateStationFavoriteButton(button, favoriteId) {
  const favorite = hasFavorite("stations", favoriteId);
  button.dataset.favoriteId = favoriteId;
  button.textContent = favorite ? "★" : "☆";
  button.classList.toggle("is-favorite", favorite);
  button.setAttribute("aria-pressed", String(favorite));
  button.setAttribute("aria-label", favorite ? "Quitar emisora de favoritos" : "Añadir emisora a favoritos");
}

async function loadStations() {
  if (requestController) requestController.abort();
  requestController = new AbortController();
  const { signal } = requestController;
  stationList.setAttribute("aria-busy", "true");
  setRadioStatus(
    `Buscando emisoras activas${spanishOnly ? " en español" : ""} con retransmisión segura…`,
    "loading"
  );

  const query = stationSearch.value
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .slice(0, 100);
  if (radioFavoritesOnly) {
    const normalizedQuery = query.toLocaleLowerCase("es");
    const stations = getActiveHttpsStations(listFavorites("stations"))
      .filter((station) => !spanishOnly || isSpanishStation(station))
      .filter((station) => !radioCountryFilter.value || station.countrycode === radioCountryFilter.value)
      .filter((station) =>
        !normalizedQuery ||
        `${station.name || ""} ${getCountryLabel(station)}`.toLocaleLowerCase("es").includes(normalizedQuery)
      );
    renderStations(stations);
    setRadioStatus(
      stations.length ? `${stations.length} emisoras favoritas.` : "Aún no tienes emisoras favoritas para este filtro.",
      stations.length ? "" : "empty"
    );
    stationList.setAttribute("aria-busy", "false");
    return;
  }

  try {
    let results;
    if (!query && selectedGenre) {
      const params = createStationParams();
      params.set("tag", selectedGenre);
      results = await requestStations(`/json/stations/search?${params}`, signal);
    } else if (query) {
      const [byName, byCountry] = await Promise.all([
        requestStations(createStationQuery({ name: query }), signal),
        requestStations(createStationQuery({ country: query }), signal)
      ]);
      results = [...byName, ...byCountry];
    } else {
      const params = createStationParams();
      results = await requestStations(`/json/stations/search?${params}`, signal);
    }

    if (signal.aborted) return;
    const stations = getActiveHttpsStations(results)
      .filter((station) => !spanishOnly || isSpanishStation(station))
      .filter((station) => !radioCountryFilter.value || station.countrycode === radioCountryFilter.value);
    renderStations(stations);
    setRadioStatus(
      stations.length
        ? `${stations.length} emisoras ${spanishOnly ? "en español " : ""}activas con retransmisión HTTPS, ordenadas por votos.`
        : "No se encontraron emisoras activas con retransmisión HTTPS para esta búsqueda.",
      stations.length ? "" : "empty"
    );
  } catch (error) {
    if (error.name === "AbortError") return;
    renderStations([]);
    setRadioStatus(error.message, "error");
  } finally {
    if (!signal.aborted) stationList.setAttribute("aria-busy", "false");
  }
}

function updatePlayerButtons() {
  const hasStation = Boolean(selectedStation);
  playToggle.disabled = !hasStation;
  stopButton.disabled = !hasStation;
  playToggle.setAttribute("aria-label", audioPlayer.paused ? "Reproducir" : "Pausar");
  playToggle.querySelector("span").textContent = audioPlayer.paused ? "▶" : "❚❚";
}

function markPlayingStation(stationIndex) {
  for (const [index, button] of Array.from(stationList.querySelectorAll(".station-play")).entries()) {
    const playing = index === stationIndex && !audioPlayer.paused;
    button.classList.toggle("is-playing", playing);
    button.textContent = playing ? "En directo" : "Escuchar";
  }
}

function setLiveIndicator(isLive) {
  radioLiveIndicator.hidden = !isLive;
}

function clearReconnectTimers() {
  window.clearTimeout(reconnectTimer);
  window.clearTimeout(stalledTimer);
  window.clearTimeout(stablePlaybackTimer);
  reconnectTimer = 0;
  stalledTimer = 0;
  stablePlaybackTimer = 0;
}

function scheduleReconnect() {
  if (!automaticReconnect || !selectedStation || reconnectTimer) return;
  window.clearTimeout(stalledTimer);
  stalledTimer = 0;
  window.clearTimeout(stablePlaybackTimer);
  stablePlaybackTimer = 0;
  if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
    if (!reconnectExhausted) {
      setPlayerStatus("No se pudo reconectar tras tres intentos. Pulsa reproducir para volver a intentarlo.", "error");
      reconnectExhausted = true;
    }
    return;
  }

  reconnectAttempts += 1;
  const delay = 1000 * 2 ** (reconnectAttempts - 1);
  setPlayerStatus(
    `Se perdió la conexión. Reintento ${reconnectAttempts} de ${MAX_RECONNECT_ATTEMPTS} en ${delay / 1000} s…`,
    "loading"
  );
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = 0;
    if (automaticReconnect) void startPlayback(true);
  }, delay);
}

async function startPlayback(isRetry = false) {
  if (!selectedStation) {
    setPlayerStatus("Elige una emisora para empezar.");
    return;
  }
  if (!isRetry) {
    clearReconnectTimers();
    reconnectAttempts = 0;
    reconnectExhausted = false;
    automaticReconnect = true;
  }
  const streamUrl = getHttpsStream(selectedStation.station);
  if (!streamUrl) {
    automaticReconnect = false;
    setPlayerStatus("Esta emisora no ofrece una dirección HTTPS segura de audio.", "error");
    return;
  }
  if (audioPlayer.src !== streamUrl || isRetry || audioPlayer.error) {
    audioPlayer.src = streamUrl;
    audioPlayer.load();
  }
  setLiveIndicator(false);
  setPlayerStatus(isRetry ? "Intentando reconectar con la emisora…" : "Conectando con la emisora…", "loading");
  try {
    await audioPlayer.play();
  } catch {
    setPlayerStatus("No se pudo iniciar esta emisora.", "error");
    scheduleReconnect();
  }
}

async function playStation(station, stationIndex) {
  const safeStation = normalizeStationRecord(station);
  if (!safeStation) {
    setPlayerStatus("Esta emisora no ofrece una dirección HTTPS segura de audio.", "error");
    return;
  }
  const transitionId = ++stationTransitionId;
  const currentStream = selectedStation ? getHttpsStream(selectedStation.station) : "";
  const changingActiveStream = !audioPlayer.paused &&
    currentStream !== safeStation.url_resolved;
  if (changingActiveStream) {
    await fadeAudioVolumeTo(0, 400);
    if (transitionId !== stationTransitionId) return;
    audioPlayer.pause();
  }
  selectedStation = { station: safeStation, stationIndex };
  fadeInAfterSwitch = changingActiveStream;
  setAudioVolumeSafely(changingActiveStream ? 0 : getAudibleTargetVolume());
  nowPlaying.textContent = safeStation.name;
  setStationArtwork(safeStation);
  setPlayerStatus("Conectando con la emisora…", "loading");
  updatePlayerButtons();
  markPlayingStation(stationIndex);
  window.updateDel27RadioTitle?.(safeStation.name, false);
  void startPlayback();
}

stationSearchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  window.clearTimeout(searchTimer);
  loadStations();
});

stationSearch.addEventListener("input", () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(loadStations, 350);
});

for (const button of genreButtons) {
  button.addEventListener("click", () => {
    radioFavoritesOnly = false;
    radioFavoritesFilter.classList.remove("is-active");
    radioFavoritesFilter.setAttribute("aria-pressed", "false");
    selectedGenre = button.dataset.genre;
    for (const genreButton of genreButtons) {
      const active = genreButton === button;
      genreButton.classList.toggle("is-active", active);
      genreButton.setAttribute("aria-pressed", String(active));
    }
    loadStations();
  });
}

radioFavoritesFilter.addEventListener("click", () => {
  radioFavoritesOnly = !radioFavoritesOnly;
  radioFavoritesFilter.classList.toggle("is-active", radioFavoritesOnly);
  radioFavoritesFilter.setAttribute("aria-pressed", String(radioFavoritesOnly));
  loadStations();
});

function applyEqualizerStyle(style) {
  if (["bars", "dots", "line"].includes(style)) audioEqualizer.dataset.style = style;
}

applyEqualizerStyle(radioSettings.equalizerStyle);
subscribeStateChanges((change) => {
  if (change.type === "settings") {
    radioSettings = change.value;
    applyEqualizerStyle(radioSettings.equalizerStyle);
  } else if (change.type === "radio-notes") {
    renderStations(visibleStations);
  }
});

function pausePlayback() {
  automaticReconnect = false;
  clearReconnectTimers();
  audioPlayer.pause();
}

function updateSleepTimer() {
  if (!sleepTimerDeadline) return;
  const seconds = Math.max(0, Math.ceil((sleepTimerDeadline - Date.now()) / 1000));
  if (!seconds) {
    stopPlayback();
    window.showToast("Temporizador finalizado: radio detenida.");
    return;
  }
  if (seconds <= 10 && !sleepFadeStarted) {
    sleepFadeStarted = true;
    void fadeAudioVolumeTo(0, seconds * 1000);
  }
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  sleepTimerCountdown.textContent = `Apagado en ${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function cancelSleepTimer(restoreVolume = true) {
  window.clearInterval(sleepTimerInterval);
  sleepTimerInterval = 0;
  sleepTimerDeadline = 0;
  const wasFading = sleepFadeStarted;
  sleepFadeStarted = false;
  sleepTimerCountdown.hidden = true;
  sleepTimerCountdown.textContent = "";
  sleepTimerCancel.hidden = true;
  sleepTimerSelect.value = "0";
  if (restoreVolume && wasFading) {
    void fadeAudioVolumeTo(targetVolume * (radioDucked ? 0.3 : 1), 250);
  }
}

sleepTimerSelect.addEventListener("change", () => {
  const minutes = Number(sleepTimerSelect.value);
  cancelSleepTimer();
  if (![15, 30, 60].includes(minutes)) return;
  sleepTimerDeadline = Date.now() + minutes * 60 * 1000;
  sleepTimerCountdown.hidden = false;
  sleepTimerCancel.hidden = false;
  updateSleepTimer();
  sleepTimerInterval = window.setInterval(updateSleepTimer, 1000);
});
sleepTimerCancel.addEventListener("click", cancelSleepTimer);

playToggle.addEventListener("click", () => {
  if (audioPlayer.paused) void startPlayback();
  else pausePlayback();
});

resumeLastStationButton.addEventListener("click", () => {
  if (lastPlayedStation) playStation(lastPlayedStation, -1);
});

function stopPlayback() {
  cancelSleepTimer(false);
  stationTransitionId += 1;
  fadeInAfterSwitch = false;
  window.clearTimeout(radioDuckTimer);
  radioDuckTimer = 0;
  radioDucked = false;
  cancelVolumeRamp();
  automaticReconnect = false;
  clearReconnectTimers();
  reconnectAttempts = 0;
  reconnectExhausted = false;
  selectedStation = null;
  audioPlayer.pause();
  audioPlayer.removeAttribute("src");
  audioPlayer.load();
  setAudioVolumeSafely(targetVolume);
  nowPlaying.textContent = "Sin emisora seleccionada";
  radioCover.src = DEFAULT_RADIO_ARTWORK;
  if ("mediaSession" in navigator) navigator.mediaSession.metadata = null;
  setMediaPlaybackState("none");
  window.updateDel27RadioTitle?.("", false);
  setPlayerStatus("Reproducción detenida.");
  setLiveIndicator(false);
  updatePlayerButtons();
  markPlayingStation(-1);
  broadcastRadioPlayback(null, false);
}

stopButton.addEventListener("click", stopPlayback);

volumeControl.addEventListener("input", () => {
  targetVolume = Number(volumeControl.value);
  if (!sleepFadeStarted) {
    void fadeAudioVolumeTo(targetVolume * (radioDucked ? 0.3 : 1), 120);
  }
  audioEqualizer.style.setProperty("--volume-scale", String(Math.max(0.15, targetVolume)));
});

setAudioVolumeSafely(targetVolume);
audioEqualizer.style.setProperty("--volume-scale", String(Math.max(0.15, targetVolume)));
audioPlayer.addEventListener("loadstart", () => {
  audioEqualizer.classList.remove("is-active");
  setLiveIndicator(false);
  if (selectedStation) setPlayerStatus("Conectando con la emisora…", "loading");
});
audioPlayer.addEventListener("waiting", () => {
  audioEqualizer.classList.remove("is-active");
  setLiveIndicator(false);
  if (selectedStation) setPlayerStatus("Cargando audio…", "loading");
});
audioPlayer.addEventListener("stalled", () => {
  if (!automaticReconnect || !selectedStation || stalledTimer) return;
  stalledTimer = window.setTimeout(() => {
    stalledTimer = 0;
    if (automaticReconnect && !audioPlayer.paused) scheduleReconnect();
  }, 12000);
});
audioPlayer.addEventListener("playing", () => {
  window.clearTimeout(stalledTimer);
  stalledTimer = 0;
  window.clearTimeout(stablePlaybackTimer);
  audioEqualizer.classList.add("is-active");
  setLiveIndicator(true);
  setPlayerStatus("En emisión");
  if (fadeInAfterSwitch) {
    fadeInAfterSwitch = false;
    void fadeAudioVolumeTo(getAudibleTargetVolume(), 400);
  } else if (!sleepFadeStarted) {
    setAudioVolumeSafely(getAudibleTargetVolume());
  }
  if (selectedStation) {
    updateMediaMetadata(selectedStation.station, radioCover.src || DEFAULT_RADIO_ARTWORK);
    window.updateDel27RadioTitle?.(selectedStation.station.name, true);
  }
  setMediaPlaybackState("playing");
  updatePlayerButtons();
  if (selectedStation) {
    markPlayingStation(selectedStation.stationIndex);
    savePlayedStation(selectedStation.station);
    recordStationListen(selectedStation.station);
    broadcastRadioPlayback(selectedStation.station, true);
  }
  stablePlaybackTimer = window.setTimeout(() => {
    if (!audioPlayer.paused) {
      reconnectAttempts = 0;
      reconnectExhausted = false;
    }
  }, 30000);
});
audioPlayer.addEventListener("pause", () => {
  audioEqualizer.classList.remove("is-active");
  setLiveIndicator(false);
  if (selectedStation && !automaticReconnect) setPlayerStatus("En pausa");
  if (selectedStation) {
    updateMediaMetadata(selectedStation.station, radioCover.src || DEFAULT_RADIO_ARTWORK);
    window.updateDel27RadioTitle?.(selectedStation.station.name, false);
    setMediaPlaybackState("paused");
    broadcastRadioPlayback(selectedStation.station, false);
  } else {
    setMediaPlaybackState("none");
  }
  updatePlayerButtons();
  if (selectedStation) markPlayingStation(selectedStation.stationIndex);
});
audioPlayer.addEventListener("error", () => {
  audioEqualizer.classList.remove("is-active");
  setLiveIndicator(false);
  if (selectedStation) {
    setPlayerStatus("La emisora no responde o el formato no es compatible.", "error");
    scheduleReconnect();
    window.updateDel27RadioTitle?.(selectedStation.station.name, false);
  }
  setMediaPlaybackState("paused");
  updatePlayerButtons();
  if (selectedStation) markPlayingStation(selectedStation.stationIndex);
});
audioPlayer.addEventListener("ended", () => {
  if (selectedStation) scheduleReconnect();
});

renderLastStation();
renderRecentStations();
if (lastPlayedStation) {
  nowPlaying.textContent = lastPlayedStation.name;
  setPlayerStatus("Última emisora guardada. Pulsa reproducir para reanudarla.");
  setStationArtwork(lastPlayedStation);
}
if ("mediaSession" in navigator) {
  setMediaActionHandler("play", () => {
    if (selectedStation) void startPlayback();
  });
  setMediaActionHandler("pause", () => {
    pausePlayback();
  });
  setMediaActionHandler("stop", stopPlayback);
}
updatePlayerButtons();

subscribeStateChanges((change) => {
  if (!change.remote) return;
  if (change.type === "favorites") {
    if (radioFavoritesOnly) void loadStations();
    else {
      for (const button of stationList.querySelectorAll(".favorite-toggle")) {
        updateStationFavoriteButton(button, button.dataset.favoriteId);
      }
    }
  } else if (change.type === "last-station") {
    lastPlayedStation = change.value;
    renderLastStation();
  } else if (change.type === "radio-history") {
    recentStations = change.value;
    renderRecentStations();
  } else if (change.type === "radio-playback" && change.remote) {
    if (change.playing && change.station) {
      if (audioPlayer.src && !audioPlayer.paused) pausePlayback();
      remotePlaybackSource = change.source;
      remotePlaybackStationId = change.station.stationuuid;
      selectedStation = { station: change.station, stationIndex: -1 };
      nowPlaying.textContent = change.station.name;
      setStationArtwork(change.station);
      setPlayerStatus("Esta emisora se está reproduciendo en otra pestaña. Pulsa reproducir para escucharla aquí.");
      setLiveIndicator(false);
      audioEqualizer.classList.remove("is-active");
      updatePlayerButtons();
      markPlayingStation(-1);
      window.updateDel27RadioTitle?.(change.station.name, false);
      setMediaPlaybackState("paused");
    } else if (change.source === remotePlaybackSource) {
      remotePlaybackSource = "";
      if (
        selectedStation &&
        selectedStation.station.stationuuid === remotePlaybackStationId &&
        audioPlayer.paused
      ) setPlayerStatus("La emisora dejó de sonar en la otra pestaña.");
      remotePlaybackStationId = "";
    }
  }
});

window.addEventListener("del27:deep-link-radio", async (event) => {
  const uuid = event.detail?.uuid;
  if (typeof uuid !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uuid)) {
    window.showToast("El identificador de la emisora no es válido.");
    return;
  }
  requestController?.abort();
  requestController = new AbortController();
  const { signal } = requestController;
  stationList.setAttribute("aria-busy", "true");
  setRadioStatus("Buscando la emisora del enlace directo…", "loading");
  try {
    const results = await requestStations(`/json/stations/byuuid/${encodeURIComponent(uuid)}`, signal);
    if (signal.aborted) return;
    const station = getActiveHttpsStations(results).find((candidate) =>
      candidate.stationuuid.toLowerCase() === uuid.toLowerCase()
    );
    if (!station) {
      renderStations([]);
      setRadioStatus("La emisora no está disponible o ya no ofrece un flujo HTTPS activo.", "empty");
      return;
    }
    if (!audioPlayer.paused) pausePlayback();
    selectedStation = { station, stationIndex: -1 };
    nowPlaying.textContent = station.name;
    setStationArtwork(station);
    setPlayerStatus("Enlace preparado. Pulsa reproducir para escuchar la emisora.");
    updatePlayerButtons();
    markPlayingStation(-1);
    renderStations([station]);
    setRadioStatus("Emisora preparada sin iniciar la reproducción.", "");
    window.updateDel27RadioTitle?.(station.name, false);
  } catch (error) {
    if (error.name !== "AbortError") setRadioStatus(error.message, "error");
  } finally {
    if (!signal.aborted) stationList.setAttribute("aria-busy", "false");
  }
});

loadStations();
