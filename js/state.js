/*
 * Claves de localStorage (el Modo invitado mantiene los cambios solo en memoria):
 * - del27-favorites: { stations: { id: string, details: Station }[],
 *   videos: { id: string, details: ArchiveVideo }[] }.
 * - del27-last-station: Station | null.
 * - del27-radio-history: (Station & { listenedAt: ISODate | null })[]; máximo 8.
 * - yaCelebrado2027: "true" | "false" | null (texto o clave ausente).
 * - del27-settings: { theme: string, chimesEnabled: boolean,
 *   wakeLockEnabled: boolean, attractEnabled: boolean, countdownTimezone: string,
 *   celebrationName: string, celebrationSignature: string,
 *   rotateCelebrationLanguages: boolean, fireworkStyle: string,
 *   finalCountdownWords: boolean, reduceStimuli: boolean,
 *   equalizerStyle: "bars" | "dots" | "line", countdownSpeechEnabled: boolean }.
 * - del27-wishes: { id: string, text: string, signature: string,
 *   kind: "wish" | "resolution", completed: boolean, capsuleOpenAt: ISODate | null,
 *   createdAt: ISODate, reactions: { heart: number, party: number,
 *   sparkles: number }, favorite: boolean }[].
 * - del27-stats: { stationIds: string[], countries: string[], videoOpens: number }.
 * - del27-last-archive-video: ArchiveVideo | null.
 * - del27-video-queue: ArchiveVideo[]; máximo 50.
 * - del27-video-history: { provider: "archive" | "youtube", id: string,
 *   title: string, year: string, viewedAt: ISODate }[]; máximo 10.
 * - del27-milestones: { id: string, name: string, target: ISODate }[]; máximo 20.
 * - del27-radio-notes: Record<stationUuid, string>; máximo 200.
 *
 * Station contiene stationuuid, name, countrycode, language, favicon,
 * url_resolved (HTTPS), votes y lastcheckok. ArchiveVideo contiene identifier,
 * title, year, mediatype: "movies" y language. ISODate es una fecha ISO 8601.
 *
 * El modo invitado guarda estas claves solo en memoria. El formato JSON de
 * exportación/importación tiene schemaVersion 5; las claves individuales no
 * almacenan un campo de versión y se validan/migran al leerlas.
 */
const FAVORITES_KEY = "del27-favorites";
const LAST_STATION_KEY = "del27-last-station";
const RADIO_HISTORY_KEY = "del27-radio-history";
const CELEBRATED_2027_KEY = "yaCelebrado2027";
const SETTINGS_KEY = "del27-settings";
const WISHES_KEY = "del27-wishes";
const STATS_KEY = "del27-stats";
const LAST_ARCHIVE_VIDEO_KEY = "del27-last-archive-video";
const VIDEO_QUEUE_KEY = "del27-video-queue";
const VIDEO_HISTORY_KEY = "del27-video-history";
const MILESTONES_KEY = "del27-milestones";
const RADIO_NOTES_KEY = "del27-radio-notes";
const FAVORITE_KINDS = ["stations", "videos"];
const MAX_FAVORITES = 200;
const MAX_RECENT_STATIONS = 8;
const MAX_WISHES = 100;
const MAX_IMPORT_BYTES = 1024 * 1024;
const DEFAULT_SETTINGS = {
  theme: "naranja-clasico",
  chimesEnabled: false,
  wakeLockEnabled: false,
  attractEnabled: false,
  countdownTimezone: "Europe/Madrid",
  celebrationName: "",
  celebrationSignature: "",
  rotateCelebrationLanguages: false,
  fireworkStyle: "clasico",
  finalCountdownWords: false,
  reduceStimuli: false,
  equalizerStyle: "bars",
  countdownSpeechEnabled: false
};
const PREVIOUS_SETTINGS_KEYS = [
  "theme",
  "chimesEnabled",
  "wakeLockEnabled",
  "attractEnabled",
  "countdownTimezone",
  "celebrationName",
  "celebrationSignature",
  "rotateCelebrationLanguages",
  "fireworkStyle",
  "finalCountdownWords"
];
const VALID_THEMES = ["naranja-clasico", "neon-lava", "dorado-27", "nochevieja-casa"];
const VALID_EQUALIZER_STYLES = ["bars", "dots", "line"];
const MAX_VIDEO_QUEUE = 50;
const MAX_RECENT_VIDEOS = 10;
const MAX_TRACKED_STATIONS = 1000;
const MAX_MILESTONES = 20;
const WISH_TYPES = ["wish", "resolution"];
const REACTION_KEYS = ["heart", "party", "sparkles"];
const WISH_FIELDS = ["id", "text", "signature", "kind", "completed", "capsuleOpenAt", "createdAt", "reactions", "favorite"];
const VALID_COUNTDOWN_ZONES = [
  "Europe/Madrid",
  "Atlantic/Canary",
  "America/Mexico_City",
  "America/Bogota",
  "America/Lima",
  "America/Argentina/Buenos_Aires",
  "America/Santiago",
  "America/New_York",
  "Asia/Tokyo",
  "Australia/Sydney",
  "UTC"
];
const VALID_FIREWORK_STYLES = ["clasico", "dorado", "neon", "estrellas"];
const VALID_CAPSULE_DATES = [null, "2027-01-01T00:00:00+01:00", "2028-01-01T00:00:00+01:00"];
let favoritesCache = null;
let storageErrorHandler = null;
let guestMode = false;
let syncChannel = null;
const channelId = typeof globalThis.crypto?.randomUUID === "function"
  ? globalThis.crypto.randomUUID()
  : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const volatileStorage = new Map();
const stateListeners = new Set();
const pendingStorageErrors = [];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value, fallback, limit) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, limit) || fallback
    : fallback;
}

function cleanHttpsImageUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return "";
  try {
    const imageUrl = new URL(value.trim());
    return imageUrl.protocol === "https:" && !imageUrl.username && !imageUrl.password
      ? imageUrl.href
      : "";
  } catch {
    return "";
  }
}

function reportStorageError(message) {
  if (storageErrorHandler) storageErrorHandler(message);
  else pendingStorageErrors.push(message);
}

function readStoredRaw(key) {
  if (volatileStorage.has(key)) return volatileStorage.get(key);
  return window.localStorage.getItem(key);
}

function writeStoredRaw(key, value) {
  if (guestMode) {
    volatileStorage.set(key, value);
    return true;
  }
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
    volatileStorage.delete(key);
    return true;
  } catch {
    return false;
  }
}

function notifyListeners(change) {
  for (const listener of stateListeners) listener(change);
}

function publishChange(change) {
  notifyListeners(change);
  if (!syncChannel) return;
  try {
    syncChannel.postMessage({ version: 1, source: channelId, ...change });
  } catch {
    reportStorageError("No se pudo sincronizar este cambio con las otras pestañas.");
  }
}

function normalizeSettings(value) {
  if (!isRecord(value)) return null;
  const keys = Object.keys(value);
  const legacyThemeMap = { "ambar-lava": "dorado-27", "negro-neon": "naranja-clasico" };
  const theme = legacyThemeMap[value.theme] || value.theme;
  const legacy = keys.length === 2 || keys.length === 4;
  const previous = hasExactKeys(value, PREVIOUS_SETTINGS_KEYS);
  const current = hasExactKeys(value, Object.keys(DEFAULT_SETTINGS));
  if (
    (!legacy && !previous && !current) ||
    (legacy && (
      !keys.includes("theme") ||
      !keys.includes("chimesEnabled") ||
      (keys.length === 4 && (!keys.includes("wakeLockEnabled") || !keys.includes("attractEnabled")))
    )) ||
    !VALID_THEMES.includes(theme) ||
    typeof value.chimesEnabled !== "boolean" ||
    (keys.length === 4 && (typeof value.wakeLockEnabled !== "boolean" || typeof value.attractEnabled !== "boolean")) ||
    (!legacy && (
      !VALID_COUNTDOWN_ZONES.includes(value.countdownTimezone) ||
      typeof value.celebrationName !== "string" || value.celebrationName.length > 80 ||
      typeof value.celebrationSignature !== "string" || value.celebrationSignature.length > 80 ||
      typeof value.rotateCelebrationLanguages !== "boolean" ||
      !VALID_FIREWORK_STYLES.includes(value.fireworkStyle) ||
      typeof value.finalCountdownWords !== "boolean" ||
      (current && (
        typeof value.reduceStimuli !== "boolean" ||
        !VALID_EQUALIZER_STYLES.includes(value.equalizerStyle) ||
        typeof value.countdownSpeechEnabled !== "boolean"
      ))
    ))
  ) return null;
  return {
    theme,
    chimesEnabled: value.chimesEnabled,
    wakeLockEnabled: keys.length < 4 ? false : value.wakeLockEnabled,
    attractEnabled: keys.length < 4 ? false : value.attractEnabled,
    countdownTimezone: legacy ? DEFAULT_SETTINGS.countdownTimezone : value.countdownTimezone,
    celebrationName: legacy ? "" : cleanText(value.celebrationName, "", 80),
    celebrationSignature: legacy ? "" : cleanText(value.celebrationSignature, "", 80),
    rotateCelebrationLanguages: legacy ? false : value.rotateCelebrationLanguages,
    fireworkStyle: legacy ? "clasico" : value.fireworkStyle,
    finalCountdownWords: legacy ? false : value.finalCountdownWords,
    reduceStimuli: current ? value.reduceStimuli : false,
    equalizerStyle: current ? value.equalizerStyle : "bars",
    countdownSpeechEnabled: current ? value.countdownSpeechEnabled : false
  };
}

function normalizeSettingsResult(value) {
  const settings = normalizeSettings(value);
  return settings ? { value: settings } : null;
}

function normalizeWishes(value) {
  if (!Array.isArray(value) || value.length > MAX_WISHES) return null;
  const wishes = [];
  const seen = new Set();
  for (const wish of value) {
    let normalized;
    if (typeof wish === "string") {
      const text = cleanText(wish, "", 300);
      if (!text) return null;
      normalized = {
        id: `legacy-${wishes.length + 1}`,
        text,
        signature: "",
        kind: "wish",
        completed: false,
        capsuleOpenAt: null,
        createdAt: new Date(0).toISOString(),
        reactions: { heart: 0, party: 0, sparkles: 0 },
        favorite: false
      };
    } else if (isRecord(wish)) {
      const reactions = wish.reactions;
      if (
        typeof wish.id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(wish.id) ||
        typeof wish.text !== "string" || !wish.text.trim() || wish.text.length > 300 ||
        typeof wish.signature !== "string" || wish.signature.length > 80 ||
        !WISH_TYPES.includes(wish.kind) || typeof wish.completed !== "boolean" ||
        !VALID_CAPSULE_DATES.includes(wish.capsuleOpenAt) ||
        typeof wish.createdAt !== "string" || !Number.isFinite(Date.parse(wish.createdAt)) ||
        new Date(Date.parse(wish.createdAt)).toISOString() !== wish.createdAt ||
        !isRecord(reactions) || Object.keys(reactions).length !== REACTION_KEYS.length ||
        REACTION_KEYS.some((key) => !Number.isInteger(reactions[key]) || reactions[key] < 0 || reactions[key] > 1000000) ||
        typeof wish.favorite !== "boolean"
      ) return null;
      normalized = {
        id: wish.id,
        text: cleanText(wish.text, "", 300),
        signature: cleanText(wish.signature, "", 80),
        kind: wish.kind,
        completed: wish.completed,
        capsuleOpenAt: wish.capsuleOpenAt,
        createdAt: new Date(Date.parse(wish.createdAt)).toISOString(),
        reactions: Object.fromEntries(REACTION_KEYS.map((key) => [key, reactions[key]])),
        favorite: wish.favorite
      };
      if (!normalized.text) return null;
    } else {
      return null;
    }
    if (seen.has(normalized.id)) return null;
    seen.add(normalized.id);
    wishes.push(normalized);
  }
  return wishes;
}

function normalizeMilestones(value) {
  if (!Array.isArray(value) || value.length > MAX_MILESTONES) return null;
  const milestones = [];
  const seen = new Set();
  for (const item of value) {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(item.id) ||
      typeof item.name !== "string" || !item.name.trim() || item.name.length > 60 ||
      typeof item.target !== "string" || !Number.isFinite(Date.parse(item.target)) ||
      new Date(Date.parse(item.target)).toISOString() !== item.target ||
      seen.has(item.id)
    ) return null;
    seen.add(item.id);
    milestones.push({
      id: item.id,
      name: cleanText(item.name, "", 60),
      target: new Date(Date.parse(item.target)).toISOString()
    });
  }
  return milestones;
}

function normalizeIncomingChange(data) {
  if (!isRecord(data) || data.version !== 1 || typeof data.type !== "string") return null;
  switch (data.type) {
    case "favorites": {
      const result = normalizeFavoriteStore(data.value);
      return result && !result.invalid ? { type: "favorites", value: result.value } : null;
    }
    case "last-station": {
      const station = data.value === null ? null : normalizeStation(data.value);
      return data.value === null || station ? { type: "last-station", value: station } : null;
    }
    case "radio-history": {
      const history = normalizeStationHistory(data.value);
      return history && !history.invalid ? { type: "radio-history", value: history.value } : null;
    }
    case "radio-notes": {
      const notes = normalizeRadioNotes(data.value);
      return notes ? { type: "radio-notes", value: notes } : null;
    }
    case "celebrated":
      return typeof data.value === "boolean" ? { type: "celebrated", value: data.value } : null;
    case "settings": {
      const settings = normalizeSettings(data.value);
      return settings ? { type: "settings", value: settings } : null;
    }
    case "wishes": {
      const wishes = normalizeWishes(data.value);
      return wishes ? { type: "wishes", value: wishes } : null;
    }
    case "milestones": {
      const milestones = normalizeMilestones(data.value);
      return milestones ? { type: "milestones", value: milestones } : null;
    }
    case "stats": {
      const stats = normalizeStats(data.value);
      return stats ? { type: "stats", value: stats } : null;
    }
    case "last-archive-video": {
      const video = normalizeArchiveVideo(data.value);
      return data.value === null || video ? { type: "last-archive-video", value: video } : null;
    }
    case "video-queue": {
      const queue = normalizeVideoQueue(data.value);
      return queue ? { type: "video-queue", value: queue } : null;
    }
    case "video-history": {
      const history = normalizeVideoHistory(data.value);
      return history && !history.invalid ? { type: "video-history", value: history.value } : null;
    }
    case "guest-mode":
      return typeof data.value === "boolean" ? { type: "guest-mode", value: data.value } : null;
    case "radio-playback": {
      const station = data.station === null ? null : normalizeStation(data.station);
      return typeof data.playing === "boolean" && (data.station === null || station)
        ? { type: "radio-playback", station, playing: data.playing }
        : null;
    }
    default:
      return null;
  }
}

function applyIncomingChange(change) {
  if (change.type === "favorites") {
    favoritesCache = change.value;
    if (guestMode) volatileStorage.set(FAVORITES_KEY, JSON.stringify(change.value));
  } else if (change.type === "last-station") {
    if (guestMode) volatileStorage.set(LAST_STATION_KEY, change.value ? JSON.stringify(change.value) : null);
  } else if (change.type === "radio-history") {
    if (guestMode) volatileStorage.set(RADIO_HISTORY_KEY, JSON.stringify(change.value));
  } else if (change.type === "radio-notes") {
    if (guestMode) volatileStorage.set(RADIO_NOTES_KEY, JSON.stringify(change.value));
  } else if (change.type === "celebrated") {
    if (guestMode) volatileStorage.set(CELEBRATED_2027_KEY, String(change.value));
  } else if (change.type === "settings") {
    if (guestMode) volatileStorage.set(SETTINGS_KEY, JSON.stringify(change.value));
  } else if (change.type === "wishes") {
    if (guestMode) volatileStorage.set(WISHES_KEY, JSON.stringify(change.value));
  } else if (change.type === "milestones") {
    if (guestMode) volatileStorage.set(MILESTONES_KEY, JSON.stringify(change.value));
  } else if (change.type === "stats") {
    volatileStorage.set(STATS_KEY, JSON.stringify(change.value));
  } else if (change.type === "last-archive-video") {
    volatileStorage.set(LAST_ARCHIVE_VIDEO_KEY, change.value ? JSON.stringify(change.value) : null);
  } else if (change.type === "video-queue") {
    volatileStorage.set(VIDEO_QUEUE_KEY, JSON.stringify(change.value));
  } else if (change.type === "video-history") {
    volatileStorage.set(VIDEO_HISTORY_KEY, JSON.stringify(change.value));
  } else if (change.type === "guest-mode") {
    const exitingGuestMode = guestMode && !change.value;
    updateGuestMode(change.value);
    if (exitingGuestMode) notifyGuestExit();
  }
  notifyListeners(change);
}

if (typeof BroadcastChannel === "function") {
  try {
    syncChannel = new BroadcastChannel("del-27-sync");
    syncChannel.addEventListener("message", (event) => {
      if (!isRecord(event.data) || typeof event.data.source !== "string" || event.data.source === channelId) return;
      const change = normalizeIncomingChange(event.data);
      if (change) applyIncomingChange({ ...change, remote: true, source: event.data.source });
    });
  } catch {
    syncChannel = null;
  }
}

export function setStorageErrorHandler(handler) {
  if (typeof handler !== "function") throw new TypeError("Se requiere un gestor de errores de almacenamiento.");
  storageErrorHandler = handler;
  for (const message of pendingStorageErrors.splice(0)) handler(message);
}

export function subscribeStateChanges(listener) {
  if (typeof listener !== "function") throw new TypeError("Se requiere un suscriptor de cambios.");
  stateListeners.add(listener);
  return () => stateListeners.delete(listener);
}

export function getGuestMode() {
  return guestMode;
}

function updateGuestMode(enabled) {
  if (guestMode && !enabled) {
    volatileStorage.clear();
    favoritesCache = null;
  }
  guestMode = enabled;
}

function notifyGuestExit() {
  favoritesCache = null;
  for (const change of [
    { type: "favorites", value: getFavoritesStore() },
    { type: "last-station", value: getLastStation() },
    { type: "radio-history", value: getRadioHistory() },
    { type: "radio-notes", value: getRadioNotes() },
    { type: "celebrated", value: getCelebrated2027() },
    { type: "settings", value: getSettings() },
    { type: "wishes", value: getWishes() },
    { type: "stats", value: getLocalStats() },
    { type: "last-archive-video", value: getLastArchiveVideo() },
    { type: "video-queue", value: getVideoQueue() },
    { type: "video-history", value: getVideoHistory() },
    { type: "milestones", value: getMilestones() }
  ]) notifyListeners(change);
}

export function setGuestMode(enabled) {
  if (typeof enabled !== "boolean") return false;
  const exitingGuestMode = guestMode && !enabled;
  updateGuestMode(enabled);
  if (exitingGuestMode) notifyGuestExit();
  publishChange({ type: "guest-mode", value: enabled });
  return true;
}

function readJson(key, fallback, normalize, errorMessage) {
  let raw;
  try {
    raw = readStoredRaw(key);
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
  if (!writeStoredRaw(key, JSON.stringify(result.value))) {
    reportStorageError(errorMessage);
    return false;
  }
  return true;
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
    favicon: cleanHttpsImageUrl(value.favicon),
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
  publishChange({ type: "favorites", value: favoritesCache });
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
    const listenedAt = candidate.listenedAt;
    if (listenedAt !== undefined && listenedAt !== null &&
        (typeof listenedAt !== "string" || !Number.isFinite(Date.parse(listenedAt)) ||
         new Date(Date.parse(listenedAt)).toISOString() !== listenedAt)) {
      invalid = true;
      continue;
    }
    seen.add(station.stationuuid);
    stations.push({
      ...station,
      listenedAt: typeof listenedAt === "string" ? listenedAt : null
    });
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

function normalizeRadioNotes(value) {
  if (!isRecord(value) || Object.keys(value).length > MAX_FAVORITES) return null;
  const notes = {};
  for (const [id, note] of Object.entries(value)) {
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
      typeof note !== "string" ||
      note.length > 200
    ) return null;
    const cleaned = cleanText(note, "", 200);
    if (cleaned) notes[id.toLowerCase()] = cleaned;
  }
  return notes;
}

function normalizeRadioNotesResult(value) {
  const notes = normalizeRadioNotes(value);
  return notes ? { value: notes } : null;
}

function getRadioNotes() {
  return readJson(
    RADIO_NOTES_KEY,
    {},
    normalizeRadioNotesResult,
    "No se pudieron validar las notas de emisoras."
  );
}

export function getRadioFavoriteNote(stationId) {
  if (typeof stationId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(stationId)) {
    return "";
  }
  return getRadioNotes()[stationId.toLowerCase()] || "";
}

export function setRadioFavoriteNote(stationId, note) {
  if (
    typeof stationId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(stationId) ||
    typeof note !== "string" ||
    note.length > 200
  ) {
    reportStorageError("La nota de la emisora no es válida.");
    return false;
  }
  const notes = getRadioNotes();
  const id = stationId.toLowerCase();
  const cleaned = cleanText(note, "", 200);
  if (cleaned) notes[id] = cleaned;
  else delete notes[id];
  if (!writeJson(
    RADIO_NOTES_KEY,
    notes,
    normalizeRadioNotesResult,
    "No se pudo guardar la nota de la emisora."
  )) return false;
  publishChange({ type: "radio-notes", value: notes });
  return true;
}

export function saveRadioPlayback(station, history) {
  const lastStation = normalizeStation(station);
  const recentStations = normalizeStationHistory(history);
  if (!lastStation || !recentStations || recentStations.invalid) {
    reportStorageError("No se pudo guardar el historial porque los datos de la emisora no son válidos.");
    return false;
  }
  const lastSaved = writeStoredRaw(LAST_STATION_KEY, JSON.stringify(lastStation));
  const historySaved = writeStoredRaw(RADIO_HISTORY_KEY, JSON.stringify(recentStations.value));
  if (!lastSaved || !historySaved) {
    reportStorageError("No se pudo guardar el historial de emisoras en este dispositivo.");
    return false;
  }
  publishChange({ type: "last-station", value: lastStation });
  publishChange({ type: "radio-history", value: recentStations.value });
  return true;
}

export function getCelebrated2027() {
  let value;
  try {
    value = readStoredRaw(CELEBRATED_2027_KEY);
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
  if (!writeStoredRaw(CELEBRATED_2027_KEY, "true")) {
    reportStorageError("No se pudo guardar que la llegada de 2027 ya se celebró.");
    return false;
  }
  publishChange({ type: "celebrated", value: true });
  return true;
}

export function getSettings() {
  return readJson(
    SETTINGS_KEY,
    { ...DEFAULT_SETTINGS },
    normalizeSettingsResult,
    "No se pudieron validar los ajustes guardados."
  );
}

export function setSettings(settings) {
  const normalized = normalizeSettings(settings);
  if (!normalized || !writeJson(
    SETTINGS_KEY,
    normalized,
    normalizeSettingsResult,
    "No se pudieron guardar los ajustes en este dispositivo."
  )) return false;
  publishChange({ type: "settings", value: normalized });
  return true;
}

function normalizeArchiveVideo(value) {
  if (!isRecord(value) || !normalizeArchiveIdentifier(value.identifier) || value.mediatype !== "movies") return null;
  return {
    identifier: value.identifier,
    title: cleanText(value.title, value.identifier, 500),
    year: cleanText(value.year, "", 20),
    mediatype: "movies",
    language: cleanText(value.language, "", 100)
  };
}

function normalizeVideoQueue(value) {
  if (!Array.isArray(value) || value.length > MAX_VIDEO_QUEUE) return null;
  const queue = [];
  const seen = new Set();
  for (const candidate of value) {
    const video = normalizeArchiveVideo(candidate);
    if (!video || seen.has(video.identifier)) return null;
    seen.add(video.identifier);
    queue.push(video);
  }
  return queue;
}

function normalizeVideoHistory(value) {
  if (!Array.isArray(value)) return null;
  const history = [];
  const seen = new Set();
  let invalid = value.length > MAX_RECENT_VIDEOS;
  for (const candidate of value.slice(0, MAX_RECENT_VIDEOS)) {
    if (!isRecord(candidate) || !["archive", "youtube"].includes(candidate.provider)) {
      invalid = true;
      continue;
    }
    const validId = candidate.provider === "archive"
      ? normalizeArchiveIdentifier(candidate.id)
      : typeof candidate.id === "string" && /^[A-Za-z0-9_-]{11}$/.test(candidate.id);
    const viewedAt = typeof candidate.viewedAt === "string" && Number.isFinite(Date.parse(candidate.viewedAt))
      ? new Date(candidate.viewedAt).toISOString()
      : "";
    const key = `${candidate.provider}:${candidate.id}`;
    if (!validId || !viewedAt || seen.has(key)) {
      invalid = true;
      continue;
    }
    seen.add(key);
    history.push({
      provider: candidate.provider,
      id: candidate.id,
      title: cleanText(candidate.title, candidate.id, 500),
      year: cleanText(candidate.year, "", 20),
      viewedAt
    });
  }
  return { value: history, invalid };
}

function normalizeStats(value) {
  if (!isRecord(value) || !Array.isArray(value.stationIds) || !Array.isArray(value.countries)) return null;
  if (
    value.stationIds.length > MAX_TRACKED_STATIONS ||
    value.countries.length > 250 ||
    !Number.isSafeInteger(value.videoOpens) ||
    value.videoOpens < 0 ||
    value.videoOpens > 1000000
  ) return null;
  const stationIds = [...new Set(value.stationIds.filter((id) =>
    typeof id === "string" && id.length > 0 && id.length <= 4096 && !/[\u0000-\u001f\u007f]/.test(id)
  ))].slice(0, MAX_TRACKED_STATIONS);
  const countries = [...new Set(value.countries.filter((code) => typeof code === "string" && /^[A-Z]{2}$/.test(code)))].slice(0, 250);
  if (stationIds.length !== value.stationIds.length || countries.length !== value.countries.length) return null;
  return { stationIds, countries, videoOpens: value.videoOpens };
}

function emptyStats() {
  return { stationIds: [], countries: [], videoOpens: 0 };
}

export function getLocalStats() {
  return readJson(
    STATS_KEY,
    emptyStats(),
    (value) => {
      const stats = normalizeStats(value);
      return stats ? { value: stats } : null;
    },
    "No se pudieron validar las estadísticas locales."
  );
}

function saveLocalStats(stats) {
  const normalized = normalizeStats(stats);
  if (!normalized || !writeJson(STATS_KEY, normalized, (value) => {
    const result = normalizeStats(value);
    return result ? { value: result } : null;
  }, "No se pudieron guardar las estadísticas locales.")) return false;
  publishChange({ type: "stats", value: normalized });
  return true;
}

export function recordStationListen(station) {
  const normalized = normalizeStation(station);
  if (!normalized) return false;
  const stats = getLocalStats();
  if (!stats.stationIds.includes(normalized.stationuuid) && stats.stationIds.length < MAX_TRACKED_STATIONS) {
    stats.stationIds.push(normalized.stationuuid);
  }
  if (normalized.countrycode && !stats.countries.includes(normalized.countrycode)) stats.countries.push(normalized.countrycode);
  return saveLocalStats(stats);
}

export function recordVideoOpen() {
  const stats = getLocalStats();
  stats.videoOpens = Math.min(stats.videoOpens + 1, 1000000);
  return saveLocalStats(stats);
}

export function resetLocalStats() {
  return saveLocalStats(emptyStats());
}

export function getLastArchiveVideo() {
  return readJson(LAST_ARCHIVE_VIDEO_KEY, null, (value) => {
    const video = normalizeArchiveVideo(value);
    return video ? { value: video } : null;
  }, "No se pudo validar el último vídeo de Internet Archive.");
}

export function setLastArchiveVideo(value) {
  const video = value === null ? null : normalizeArchiveVideo(value);
  if (value !== null && !video) {
    reportStorageError("No se pudo guardar el vídeo porque sus datos no son válidos.");
    return false;
  }
  if (!writeStoredRaw(LAST_ARCHIVE_VIDEO_KEY, video ? JSON.stringify(video) : null)) {
    reportStorageError("No se pudo guardar el último vídeo de Internet Archive.");
    return false;
  }
  publishChange({ type: "last-archive-video", value: video });
  return true;
}

export function getVideoQueue() {
  return readJson(VIDEO_QUEUE_KEY, [], (value) => {
    const queue = normalizeVideoQueue(value);
    return queue ? { value: queue } : null;
  }, "No se pudo validar la cola de vídeos.");
}

export function setVideoQueue(value) {
  const queue = normalizeVideoQueue(value);
  if (!queue || !writeJson(VIDEO_QUEUE_KEY, queue, (candidate) => {
    const normalized = normalizeVideoQueue(candidate);
    return normalized ? { value: normalized } : null;
  }, "No se pudo guardar la cola de vídeos.")) return false;
  publishChange({ type: "video-queue", value: queue });
  return true;
}

export function getVideoHistory() {
  return readJson(
    VIDEO_HISTORY_KEY,
    [],
    (value) => normalizeVideoHistory(value),
    "No se pudo validar el historial de vídeos."
  );
}

export function recordVideoHistory(video) {
  const entry = normalizeVideoHistory([{
    ...video,
    viewedAt: new Date().toISOString()
  }]);
  if (!entry || entry.invalid) {
    reportStorageError("No se pudo guardar el historial porque los datos del vídeo no son válidos.");
    return false;
  }

  const [latest] = entry.value;
  const history = [
    latest,
    ...getVideoHistory().filter((item) => item.provider !== latest.provider || item.id !== latest.id)
  ].slice(0, MAX_RECENT_VIDEOS);
  if (!writeJson(
    VIDEO_HISTORY_KEY,
    history,
    normalizeVideoHistory,
    "No se pudo guardar el historial de vídeos en este dispositivo."
  )) return false;
  publishChange({ type: "video-history", value: history });
  return true;
}

export function getWishes() {
  return readJson(
    WISHES_KEY,
    [],
    (value) => {
      const wishes = normalizeWishes(value);
      return wishes ? { value: wishes } : null;
    },
    "No se pudieron validar los deseos guardados."
  );
}

export function setWishes(wishes) {
  const normalized = normalizeWishes(wishes);
  if (!normalized || !writeJson(
    WISHES_KEY,
    normalized,
    (value) => {
      const result = normalizeWishes(value);
      return result ? { value: result } : null;
    },
    "No se pudieron guardar los deseos en este dispositivo."
  )) return false;
  publishChange({ type: "wishes", value: normalized });
  return true;
}

export function createWish({ text, signature = "", kind = "wish", capsuleOpenAt = null }) {
  const id = typeof globalThis.crypto?.randomUUID === "function"
    ? globalThis.crypto.randomUUID()
    : `wish-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  const wish = normalizeWishes([{
    id,
    text,
    signature,
    kind,
    completed: false,
    capsuleOpenAt,
    createdAt: new Date().toISOString(),
    reactions: { heart: 0, party: 0, sparkles: 0 },
    favorite: false
  }])?.[0];
  if (!wish) {
    reportStorageError("El deseo no cumple los límites de texto o formato permitidos.");
    return null;
  }
  const current = getWishes();
  if (current.length >= MAX_WISHES) {
    reportStorageError("Se alcanzó el máximo de 100 deseos guardados.");
    return null;
  }
  return setWishes([...current, wish]) ? wish : null;
}

function updateWish(id, update) {
  if (typeof id !== "string") return false;
  const current = getWishes();
  const index = current.findIndex((wish) => wish.id === id);
  if (index < 0) return false;
  const wishes = current.slice();
  wishes[index] = { ...wishes[index], ...update };
  return setWishes(wishes);
}

export function setWishCompleted(id, completed) {
  return typeof completed === "boolean" && updateWish(id, { completed });
}

export function toggleWishFavorite(id) {
  const wish = getWishes().find((item) => item.id === id);
  return wish ? updateWish(id, { favorite: !wish.favorite }) : false;
}

export function reactToWish(id, reaction) {
  if (!REACTION_KEYS.includes(reaction)) return false;
  const wish = getWishes().find((item) => item.id === id);
  if (!wish || wish.reactions[reaction] >= 1000000) return false;
  return updateWish(id, {
    reactions: { ...wish.reactions, [reaction]: wish.reactions[reaction] + 1 }
  });
}

export function removeWish(id) {
  const current = getWishes();
  if (!current.some((wish) => wish.id === id)) return false;
  return setWishes(current.filter((wish) => wish.id !== id));
}

export function getMilestones() {
  return readJson(
    MILESTONES_KEY,
    [],
    (value) => {
      const milestones = normalizeMilestones(value);
      return milestones ? { value: milestones } : null;
    },
    "No se pudieron validar los hitos guardados."
  );
}

export function setMilestones(value) {
  const milestones = normalizeMilestones(value);
  if (!milestones || !writeJson(
    MILESTONES_KEY,
    milestones,
    (candidate) => {
      const normalized = normalizeMilestones(candidate);
      return normalized ? { value: normalized } : null;
    },
    "No se pudieron guardar los hitos en este dispositivo."
  )) return false;
  publishChange({ type: "milestones", value: milestones });
  return true;
}

export function broadcastRadioPlayback(station, playing) {
  const normalizedStation = station === null ? null : normalizeStation(station);
  if (typeof playing !== "boolean" || (station !== null && !normalizedStation)) {
    reportStorageError("No se pudo sincronizar el estado de reproducción de la emisora.");
    return false;
  }
  publishChange({ type: "radio-playback", station: normalizedStation, playing });
  return true;
}

function normalizeUserData(value) {
  if (!isRecord(value)) return null;
  const commonKeys = [
    "schemaVersion",
    "exportedAt",
    "favorites",
    "lastStation",
    "radioHistory",
    "celebrated2027",
    "settings",
    "wishes"
  ];
  const versionTwoKeys = [...commonKeys, "stats", "lastArchiveVideo", "videoQueue"];
  const versionThreeKeys = [...versionTwoKeys, "videoHistory"];
  const versionFourKeys = [...versionThreeKeys, "milestones"];
  const versionFiveKeys = [...versionFourKeys, "radioNotes"];
  const keys = Object.keys(value);
  const expectedKeys = value.schemaVersion === 1
    ? commonKeys
    : value.schemaVersion === 2
      ? versionTwoKeys
      : value.schemaVersion === 3
        ? versionThreeKeys
        : value.schemaVersion === 4
          ? versionFourKeys
          : versionFiveKeys;
  if (
    keys.length !== expectedKeys.length ||
    expectedKeys.some((key) => !keys.includes(key)) ||
    ![1, 2, 3, 4, 5].includes(value.schemaVersion) ||
    typeof value.exportedAt !== "string" ||
    !Number.isFinite(Date.parse(value.exportedAt)) ||
    typeof value.celebrated2027 !== "boolean"
  ) return null;

  const favorites = normalizeFavoriteStore(value.favorites);
  if (
    !favorites ||
    favorites.invalid ||
    Object.keys(value.favorites).length !== FAVORITE_KINDS.length ||
    FAVORITE_KINDS.some((kind) => !Object.prototype.hasOwnProperty.call(value.favorites, kind)) ||
    FAVORITE_KINDS.some((kind) => value.favorites[kind].some((entry) =>
      !hasExactKeys(entry, ["id", "details"]) ||
      !hasExactKeys(entry.details, kind === "stations"
        ? ["stationuuid", "name", "countrycode", "language", "favicon", "url_resolved", "votes", "lastcheckok"]
        : ["identifier", "title", "year", "mediatype", "language"]
      )
    ))
  ) return null;

  const lastStation = value.lastStation === null ? null : normalizeStation(value.lastStation);
  const history = normalizeStationHistory(value.radioHistory);
  const settings = normalizeSettings(value.settings);
  const wishes = normalizeWishes(value.wishes);
  const stats = value.schemaVersion === 1 ? emptyStats() : normalizeStats(value.stats);
  const lastArchiveVideo = value.schemaVersion === 1
    ? null
    : value.lastArchiveVideo === null ? null : normalizeArchiveVideo(value.lastArchiveVideo);
  const videoQueue = value.schemaVersion === 1 ? [] : normalizeVideoQueue(value.videoQueue);
  const videoHistory = value.schemaVersion < 3
    ? { value: [], invalid: false }
    : normalizeVideoHistory(value.videoHistory);
  const milestones = value.schemaVersion < 4 ? [] : normalizeMilestones(value.milestones);
  const radioNotes = value.schemaVersion < 5 ? {} : normalizeRadioNotes(value.radioNotes);
  const stationKeys = ["stationuuid", "name", "countrycode", "language", "favicon", "url_resolved", "votes", "lastcheckok"];
  if (
    (value.lastStation !== null && !lastStation) ||
    (value.lastStation !== null && !hasExactKeys(value.lastStation, stationKeys)) ||
    !history ||
    history.invalid ||
    !value.radioHistory.every((station) => hasExactKeys(
      station,
      value.schemaVersion >= 5 ? [...stationKeys, "listenedAt"] : stationKeys
    )) ||
    !settings ||
    (value.schemaVersion === 4 && !hasExactKeys(value.settings, PREVIOUS_SETTINGS_KEYS)) ||
    (value.schemaVersion === 5 && !hasExactKeys(value.settings, Object.keys(DEFAULT_SETTINGS))) ||
    !wishes ||
    (value.schemaVersion < 4 && value.wishes.some((wish) => typeof wish !== "string")) ||
    (value.schemaVersion === 4 && (
      value.wishes.some((wish) => !hasExactKeys(wish, WISH_FIELDS) ||
        !hasExactKeys(wish.reactions, REACTION_KEYS)) ||
      !Array.isArray(value.milestones) ||
      !value.milestones.every((milestone) => hasExactKeys(milestone, ["id", "name", "target"]))
    )) ||
    !stats ||
    (value.schemaVersion >= 2 && value.lastArchiveVideo !== null && !lastArchiveVideo) ||
    !videoQueue ||
    !videoHistory ||
    (value.schemaVersion === 3 && (
      videoHistory.invalid ||
      !value.videoHistory.every((entry) => hasExactKeys(entry, ["provider", "id", "title", "year", "viewedAt"]))
    )) ||
    !milestones ||
    !radioNotes
  ) return null;

  return {
    schemaVersion: 5,
    exportedAt: value.exportedAt,
    favorites: favorites.value,
    lastStation,
    radioHistory: history.value,
    celebrated2027: value.celebrated2027,
    settings,
    wishes,
    stats,
    lastArchiveVideo,
    videoQueue,
    videoHistory: videoHistory.value,
    milestones,
    radioNotes
  };
}

function hasExactKeys(value, expectedKeys) {
  if (!isRecord(value)) return false;
  const keys = Object.keys(value);
  return keys.length === expectedKeys.length && expectedKeys.every((key) => keys.includes(key));
}

export function exportUserData() {
  const favorites = getFavoritesStore();
  return {
    schemaVersion: 5,
    exportedAt: new Date().toISOString(),
    favorites: {
      stations: favorites.stations.map((entry) => ({ id: entry.id, details: { ...entry.details } })),
      videos: favorites.videos.map((entry) => ({ id: entry.id, details: { ...entry.details } }))
    },
    lastStation: getLastStation(),
    radioHistory: getRadioHistory(),
    radioNotes: getRadioNotes(),
    celebrated2027: getCelebrated2027(),
    settings: getSettings(),
    wishes: getWishes(),
    stats: getLocalStats(),
    lastArchiveVideo: getLastArchiveVideo(),
    videoQueue: getVideoQueue(),
    videoHistory: getVideoHistory(),
    milestones: getMilestones()
  };
}

export function importUserData(value) {
  let serialized;
  try {
    serialized = JSON.stringify(value);
  } catch {
    reportStorageError("El archivo de datos no tiene un formato JSON válido.");
    return false;
  }
  if (!serialized || new TextEncoder().encode(serialized).length > MAX_IMPORT_BYTES) {
    reportStorageError("El archivo supera el tamaño máximo de 1 MB.");
    return false;
  }

  const data = normalizeUserData(value);
  if (!data) {
    reportStorageError("El archivo no coincide con el formato de exportación de DEL 27.");
    return false;
  }

  const entries = [
    [FAVORITES_KEY, JSON.stringify(data.favorites)],
    [LAST_STATION_KEY, data.lastStation ? JSON.stringify(data.lastStation) : null],
    [RADIO_HISTORY_KEY, JSON.stringify(data.radioHistory)],
    [RADIO_NOTES_KEY, JSON.stringify(data.radioNotes)],
    [CELEBRATED_2027_KEY, data.celebrated2027 ? "true" : "false"],
    [SETTINGS_KEY, JSON.stringify(data.settings)],
    [WISHES_KEY, JSON.stringify(data.wishes)],
    [STATS_KEY, JSON.stringify(data.stats)],
    [LAST_ARCHIVE_VIDEO_KEY, data.lastArchiveVideo ? JSON.stringify(data.lastArchiveVideo) : null],
    [VIDEO_QUEUE_KEY, JSON.stringify(data.videoQueue)],
    [VIDEO_HISTORY_KEY, JSON.stringify(data.videoHistory)],
    [MILESTONES_KEY, JSON.stringify(data.milestones)]
  ];

  if (guestMode) {
    for (const [key, storedValue] of entries) volatileStorage.set(key, storedValue);
  } else {
    const previousValues = new Map();
    try {
      for (const [key] of entries) previousValues.set(key, window.localStorage.getItem(key));
      for (const [key, storedValue] of entries) {
        if (storedValue === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, storedValue);
      }
    } catch {
      for (const [key, storedValue] of previousValues) {
        try {
          if (storedValue === null) window.localStorage.removeItem(key);
          else window.localStorage.setItem(key, storedValue);
        } catch {
          reportStorageError("No se pudieron restaurar todos los datos tras un error de importación.");
        }
      }
      reportStorageError("No se pudieron importar los datos en este dispositivo.");
      return false;
    }
    for (const [key] of entries) volatileStorage.delete(key);
  }

  favoritesCache = data.favorites;
  for (const change of [
    { type: "favorites", value: data.favorites },
    { type: "last-station", value: data.lastStation },
    { type: "radio-history", value: data.radioHistory },
    { type: "radio-notes", value: data.radioNotes },
    { type: "celebrated", value: data.celebrated2027 },
    { type: "settings", value: data.settings },
    { type: "wishes", value: data.wishes },
    { type: "stats", value: data.stats },
    { type: "last-archive-video", value: data.lastArchiveVideo },
    { type: "video-queue", value: data.videoQueue },
    { type: "video-history", value: data.videoHistory },
    { type: "milestones", value: data.milestones }
  ]) publishChange(change);
  return true;
}

window.addEventListener("storage", (event) => {
  const changedKeys = event.key === null
    ? [FAVORITES_KEY, LAST_STATION_KEY, RADIO_HISTORY_KEY, RADIO_NOTES_KEY, CELEBRATED_2027_KEY, SETTINGS_KEY, WISHES_KEY, STATS_KEY, LAST_ARCHIVE_VIDEO_KEY, VIDEO_QUEUE_KEY, VIDEO_HISTORY_KEY, MILESTONES_KEY]
    : [event.key];
  for (const key of changedKeys) {
    if (key === FAVORITES_KEY) {
      favoritesCache = null;
      notifyListeners({ type: "favorites", value: getFavoritesStore(), remote: true });
    } else if (key === LAST_STATION_KEY) {
      notifyListeners({ type: "last-station", value: getLastStation(), remote: true });
    } else if (key === RADIO_HISTORY_KEY) {
      notifyListeners({ type: "radio-history", value: getRadioHistory(), remote: true });
    } else if (key === RADIO_NOTES_KEY) {
      notifyListeners({
        type: "radio-notes",
        value: getRadioNotes(),
        remote: true
      });
    } else if (key === CELEBRATED_2027_KEY) {
      notifyListeners({ type: "celebrated", value: getCelebrated2027(), remote: true });
    } else if (key === SETTINGS_KEY) {
      notifyListeners({ type: "settings", value: getSettings(), remote: true });
    } else if (key === WISHES_KEY) {
      notifyListeners({ type: "wishes", value: getWishes(), remote: true });
    } else if (key === STATS_KEY) {
      notifyListeners({ type: "stats", value: getLocalStats(), remote: true });
    } else if (key === LAST_ARCHIVE_VIDEO_KEY) {
      notifyListeners({ type: "last-archive-video", value: getLastArchiveVideo(), remote: true });
    } else if (key === VIDEO_QUEUE_KEY) {
      notifyListeners({ type: "video-queue", value: getVideoQueue(), remote: true });
    } else if (key === VIDEO_HISTORY_KEY) {
      notifyListeners({ type: "video-history", value: getVideoHistory(), remote: true });
    } else if (key === MILESTONES_KEY) {
      notifyListeners({ type: "milestones", value: getMilestones(), remote: true });
    }
  }
});
