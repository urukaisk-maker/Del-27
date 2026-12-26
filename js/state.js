const FAVORITES_KEY = "del27-favorites";
const LAST_STATION_KEY = "del27-last-station";
const RADIO_HISTORY_KEY = "del27-radio-history";
const CELEBRATED_2027_KEY = "yaCelebrado2027";
const FAVORITE_KINDS = ["stations", "videos"];
const MAX_FAVORITES = 200;
const MAX_RECENT_STATIONS = 8;
let favoritesCache = null;
let storageErrorHandler = null;
const pendingStorageErrors = [];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value, fallback, limit) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, limit) || fallback
    : fallback;
}

function reportStorageError(message) {
  if (storageErrorHandler) storageErrorHandler(message);
  else pendingStorageErrors.push(message);
}

export function setStorageErrorHandler(handler) {
  if (typeof handler !== "function") throw new TypeError("Se requiere un gestor de errores de almacenamiento.");
  storageErrorHandler = handler;
  for (const message of pendingStorageErrors.splice(0)) handler(message);
}

function readJson(key, fallback, normalize, errorMessage) {
  let raw;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    reportStorageError(errorMessage);
    return fallback;
  }
  if (raw === null) return fallback;

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    reportStorageError(errorMessage);
    return fallback;
  }
  const result = normalize(parsed);
  if (!result) {
    reportStorageError(errorMessage);
    return fallback;
  }
  if (result.invalid) reportStorageError(errorMessage);
  return result.value;
}

function writeJson(key, value, normalize, errorMessage) {
  const result = normalize(value);
  if (!result || result.invalid) {
    reportStorageError(errorMessage);
    return false;
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(result.value));
    return true;
  } catch {
    reportStorageError(errorMessage);
    return false;
  }
}

function normalizeStation(value) {
  if (!isRecord(value) || typeof value.url_resolved !== "string") return null;
  let stream;
  try {
    stream = new URL(value.url_resolved.trim());
  } catch {
    return null;
  }
  if (stream.protocol !== "https:" || stream.username || stream.password || !stream.hostname) return null;

  const stationuuid = cleanText(value.stationuuid, "", 128);
  const countrycode = typeof value.countrycode === "string" && /^[a-z]{2}$/i.test(value.countrycode.trim())
    ? value.countrycode.trim().toUpperCase()
    : "";
  const language = Array.isArray(value.language)
    ? cleanText(value.language.join(", "), "", 100)
    : cleanText(value.language, "", 100);
  const votes = Number(value.votes);
  return {
    stationuuid: stationuuid || stream.href,
    name: cleanText(value.name, "Emisora sin nombre", 240),
    countrycode,
    language,
    url_resolved: stream.href,
    votes: Number.isFinite(votes) ? Math.max(0, votes) : 0,
    lastcheckok: 1
  };
}

function normalizeArchiveIdentifier(value) {
  return typeof value === "string" &&
    value.length <= 200 &&
    /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,198}[A-Za-z0-9])?$/.test(value);
}

function normalizeFavoriteDetails(kind, value) {
  if (!isRecord(value)) return null;
  if (kind === "stations") return normalizeStation(value);
  if (kind !== "videos" || !normalizeArchiveIdentifier(value.identifier) || value.mediatype !== "movies") return null;
  return {
    identifier: value.identifier,
    title: cleanText(value.title, value.identifier, 500),
    year: cleanText(value.year, "", 20),
    mediatype: "movies",
    language: cleanText(value.language, "", 100)
  };
}

function normalizeFavoriteEntries(kind, value) {
  if (!Array.isArray(value)) return { entries: [], invalid: true };
  const entries = [];
  const seen = new Set();
  let invalid = value.length > MAX_FAVORITES;
  for (const entry of value.slice(0, MAX_FAVORITES)) {
    if (
      !isRecord(entry) ||
      typeof entry.id !== "string" ||
      !entry.id.trim() ||
      entry.id.length > 4096 ||
      /[\u0000-\u001f\u007f]/.test(entry.id) ||
      seen.has(entry.id)
    ) {
      invalid = true;
      continue;
    }
    const details = normalizeFavoriteDetails(kind, entry.details);
    if (!details || (kind === "videos" && details.identifier !== entry.id)) {
      invalid = true;
      continue;
    }
    seen.add(entry.id);
    entries.push({ id: entry.id, details });
  }
  return { entries, invalid };
}

function normalizeFavoriteStore(value) {
  if (!isRecord(value)) return null;
  const normalized = {};
  let invalid = false;
  for (const kind of FAVORITE_KINDS) {
    const storedEntries = Object.prototype.hasOwnProperty.call(value, kind) ? value[kind] : [];
    const entries = normalizeFavoriteEntries(kind, storedEntries);
    normalized[kind] = entries.entries;
    invalid ||= entries.invalid;
  }
  return { value: normalized, invalid };
}

function emptyFavorites() {
  return { stations: [], videos: [] };
}

function getFavoritesStore() {
  if (favoritesCache) return favoritesCache;
  favoritesCache = readJson(
    FAVORITES_KEY,
    emptyFavorites(),
    normalizeFavoriteStore,
    "No se pudieron validar los favoritos guardados en este dispositivo."
  );
  return favoritesCache;
}

export function listFavorites(kind) {
  if (!FAVORITE_KINDS.includes(kind)) return [];
  return getFavoritesStore()[kind].map((entry) => ({ ...entry.details }));
}

export function hasFavorite(kind, id) {
  return FAVORITE_KINDS.includes(kind) &&
    typeof id === "string" &&
    getFavoritesStore()[kind].some((entry) => entry.id === id);
}

export function toggleFavorite(kind, id, details) {
  if (
    !FAVORITE_KINDS.includes(kind) ||
    typeof id !== "string" ||
    !id.trim() ||
    id.length > 4096 ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    reportStorageError("No se pudo actualizar el favorito porque sus datos no son válidos.");
    return null;
  }
  const normalizedDetails = normalizeFavoriteDetails(kind, details);
  if (!normalizedDetails || (kind === "videos" && normalizedDetails.identifier !== id)) {
    reportStorageError("No se pudo actualizar el favorito porque sus datos no son válidos.");
    return null;
  }

  const current = getFavoritesStore();
  const next = {
    stations: current.stations.slice(),
    videos: current.videos.slice()
  };
  const entries = next[kind];
  const existingIndex = entries.findIndex((entry) => entry.id === id);
  const added = existingIndex < 0;
  if (added) {
    if (entries.length >= MAX_FAVORITES) {
      reportStorageError("Se alcanzó el máximo de favoritos guardados en este dispositivo.");
      return null;
    }
    entries.push({ id, details: normalizedDetails });
  } else {
    entries.splice(existingIndex, 1);
  }

  if (!writeJson(
    FAVORITES_KEY,
    next,
    normalizeFavoriteStore,
    "No se pudieron guardar los favoritos en este dispositivo."
  )) return null;
  favoritesCache = normalizeFavoriteStore(next).value;
  return added;
}

export function getLastStation() {
  return readJson(
    LAST_STATION_KEY,
    null,
    (value) => {
      const station = normalizeStation(value);
      return station ? { value: station } : null;
    },
    "No se pudo validar la última emisora guardada."
  );
}

function normalizeStationHistory(value) {
  if (!Array.isArray(value)) return null;
  const stations = [];
  const seen = new Set();
  let invalid = value.length > MAX_RECENT_STATIONS;
  for (const candidate of value.slice(0, MAX_RECENT_STATIONS)) {
    const station = normalizeStation(candidate);
    if (!station || seen.has(station.stationuuid)) {
      invalid = true;
      continue;
    }
    seen.add(station.stationuuid);
    stations.push(station);
  }
  return { value: stations, invalid };
}

export function getRadioHistory() {
  return readJson(
    RADIO_HISTORY_KEY,
    [],
    normalizeStationHistory,
    "No se pudo validar el historial de emisoras."
  );
}

export function saveRadioPlayback(station, history) {
  const lastStation = normalizeStation(station);
  const recentStations = normalizeStationHistory(history);
  if (!lastStation || !recentStations || recentStations.invalid) {
    reportStorageError("No se pudo guardar el historial porque los datos de la emisora no son válidos.");
    return false;
  }
  try {
    window.localStorage.setItem(LAST_STATION_KEY, JSON.stringify(lastStation));
    window.localStorage.setItem(RADIO_HISTORY_KEY, JSON.stringify(recentStations.value));
    return true;
  } catch {
    reportStorageError("No se pudo guardar el historial de emisoras en este dispositivo.");
    return false;
  }
}

export function getCelebrated2027() {
  let value;
  try {
    value = window.localStorage.getItem(CELEBRATED_2027_KEY);
  } catch {
    reportStorageError("No se pudo consultar si la llegada de 2027 ya se celebró.");
    return false;
  }
  if (value === null || value === "false") return false;
  if (value === "true") return true;
  reportStorageError("No se pudo validar el estado de la celebración de 2027.");
  return false;
}

export function setCelebrated2027() {
  try {
    window.localStorage.setItem(CELEBRATED_2027_KEY, "true");
    return true;
  } catch {
    reportStorageError("No se pudo guardar que la llegada de 2027 ya se celebró.");
    return false;
  }
}

window.addEventListener("storage", (event) => {
  if (event.key === FAVORITES_KEY || event.key === null) favoritesCache = null;
});
