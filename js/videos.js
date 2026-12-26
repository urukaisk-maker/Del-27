import { bindModalScrollDismiss } from "./app.js";
import {
  getLastArchiveVideo,
  getVideoHistory,
  getVideoQueue,
  hasFavorite,
  listFavorites,
  recordVideoOpen,
  recordVideoHistory,
  setLastArchiveVideo,
  setVideoQueue,
  subscribeStateChanges,
  toggleFavorite
} from "./state.js";

const ARCHIVE_ENDPOINT = "https://archive.org/advancedsearch.php";
const ARCHIVE_ROWS_PER_PAGE = 30;
function shouldUseLocalVideoArt() {
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  return connection?.saveData === true ||
    connection?.effectiveType === "slow-2g" ||
    connection?.effectiveType === "2g";
}
const VIDEO_YEAR_RANGES = {
  "2022-2027": { label: "2022–2027", min: 2022, max: 2027 },
  "2024-2027": { label: "2024–2027", min: 2024, max: 2027 },
  "2020+": { label: "2020+", min: 2020, max: 2027 },
  all: null
};
const VIDEO_CATEGORIES = {
  fireworks: {
    spanish: "\"fuegos artificiales\" OR pirotecnia",
    all: "\"fuegos artificiales\" OR pirotecnia OR fireworks OR pyrotechnics"
  },
  space: {
    spanish: "espacio OR astronomía OR nasa",
    all: "espacio OR astronomía OR nasa OR space OR astronomy"
  },
  scifi: {
    spanish: "\"ciencia ficción\" OR ciencia OR ficción",
    all: "\"ciencia ficción\" OR ciencia OR ficción OR scifi OR \"science fiction\""
  },
  music: {
    spanish: "música OR conciertos OR \"música en vivo\"",
    all: "música OR conciertos OR \"música en vivo\" OR music OR concert"
  },
  nature: {
    spanish: "naturaleza OR fauna OR flora",
    all: "naturaleza OR fauna OR flora OR nature OR wildlife"
  }
};
const videoSearchForm = document.getElementById("video-search-form");
const videoSearchInput = document.getElementById("video-search-input");
const videoCategoryButtons = Array.from(document.querySelectorAll("[data-category]"));
const videoFavoritesFilter = document.getElementById("video-favorites-filter");
const videoLanguageFilter = document.getElementById("video-language-filter");
const videoYearFilter = document.getElementById("video-year-filter");
const videoExpandSearchButton = document.getElementById("video-expand-search");
const archiveDirectForm = document.getElementById("archive-direct-form");
const archiveDirectInput = document.getElementById("archive-direct-input");
const archiveDirectStatus = document.getElementById("archive-direct-status");
const archivePasteButton = document.getElementById("archive-paste-link");
const videoSearchStatus = document.getElementById("video-search-status");
const videoResults = document.getElementById("video-results");
const loadMoreVideosButton = document.getElementById("load-more-videos");
const videoPlayerPanel = document.getElementById("video-player-panel");
const videoPlayerTitle = document.getElementById("video-player-title");
const videoPlayerStatus = document.getElementById("video-player-status");
const videoFrame = document.getElementById("video-frame");
const videoIframe = document.getElementById("video-iframe");
const videoCloseButton = document.getElementById("video-close");
const videoCopyLinkButton = document.getElementById("video-copy-link");
const youtubeForm = document.getElementById("youtube-form");
const youtubeInput = document.getElementById("youtube-input");
const youtubeStatus = document.getElementById("youtube-status");
const youtubePasteButton = document.getElementById("youtube-paste-link");
const continueVideoButton = document.getElementById("continue-video");
const showVideoQueueButton = document.getElementById("show-video-queue");
const playNextVideoButton = document.getElementById("play-next-video");
const videoQueuePanel = document.getElementById("video-queue-panel");
const videoQueueList = document.getElementById("video-queue-list");
const resumeVideoQueueButton = document.getElementById("resume-video-queue");
const clearVideoQueueButton = document.getElementById("clear-video-queue");
const showVideoHistoryButton = document.getElementById("show-video-history");
const videoHistoryPanel = document.getElementById("video-history-panel");
const videoHistoryList = document.getElementById("video-history-list");
const videoContinueRow = document.getElementById("video-continue-row");
let selectedCategory = "fireworks";
let videoFavoritesOnly = false;
let searchController = null;
let lastPlayerTrigger = null;
let currentVideoDeepLink = "";
let currentPage = 0;
let videoCloseTimer = 0;

function setSearchStatus(message, state = "") {
  videoSearchStatus.textContent = message;
  videoSearchStatus.dataset.state = state;
}

function cleanExternalText(value, fallback, limit) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, limit) || fallback
    : fallback;
}

function getSafeSearchTerms(value) {
  return value
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function readVideoYearRange() {
  const value = videoYearFilter.value;
  if (!Object.prototype.hasOwnProperty.call(VIDEO_YEAR_RANGES, value)) {
    throw new Error("Selecciona un rango de años válido.");
  }
  return VIDEO_YEAR_RANGES[value];
}

function buildArchiveQuery(preferSpanish, page, yearRange) {
  const category = VIDEO_CATEGORIES[selectedCategory] || VIDEO_CATEGORIES.fireworks;
  const categoryQuery = preferSpanish ? category.spanish : category.all;
  const terms = getSafeSearchTerms(videoSearchInput.value.slice(0, 120));
  const textQuery = terms.length
    ? ` AND (${terms.map((term) => `"${term}"`).join(" AND ")})`
    : "";
  const languageQuery = preferSpanish
    ? " AND (language:spa OR language:Spanish OR language:español)"
    : "";
  const yearQuery = yearRange
    ? ` AND (year:[${yearRange.min} TO ${yearRange.max}] OR publicdate:[${yearRange.min}-01-01T00:00:00Z TO ${yearRange.max}-12-31T23:59:59Z])`
    : "";
  const params = new URLSearchParams();
  params.set("q", `mediatype:movies${languageQuery} AND (${categoryQuery})${yearQuery}${textQuery}`);
  for (const field of ["identifier", "title", "year", "publicdate", "downloads", "description", "creator", "mediatype", "language"]) {
    params.append("fl[]", field);
  }
  params.append("sort[]", yearRange ? "publicdate desc" : "downloads desc");
  params.set("rows", String(ARCHIVE_ROWS_PER_PAGE));
  params.set("page", String(page));
  params.set("output", "json");
  return `${ARCHIVE_ENDPOINT}?${params}`;
}

function validArchiveIdentifier(identifier) {
  return typeof identifier === "string" &&
    identifier.length <= 200 &&
    /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,198}[A-Za-z0-9])?$/.test(identifier);
}

function createArchiveUrl(path, identifier) {
  if (!validArchiveIdentifier(identifier)) return "";
  return new URL(`${path}/${encodeURIComponent(identifier)}`, "https://archive.org").href;
}

function getArchiveEmbedUrl(identifier) {
  const embedUrl = createArchiveUrl("/embed", identifier);
  if (!embedUrl) return "";
  const url = new URL(embedUrl);
  url.searchParams.set("lang", "es");
  return url.href;
}

function getArchiveThumbnailUrl(identifier) {
  return createArchiveUrl("/services/img", identifier);
}

function getArchiveDeepLink(identifier) {
  return validArchiveIdentifier(identifier) ? `ia~${identifier}` : "";
}

function getArchiveYear(value) {
  const year = Array.isArray(value) ? value[0] : value;
  return typeof year === "string" || typeof year === "number" ? String(year).slice(0, 20) : "";
}

function getArchiveLanguage(value) {
  return Array.isArray(value) ? value.join(", ") : typeof value === "string" ? value : "";
}

function getVideoYear(video) {
  for (const value of [video?.year, video?.publicdate]) {
    const match = getArchiveYear(value).match(/(?:^|\D)(\d{4})(?=\D|$)/);
    if (match) return Number(match[1]);
  }
  return 0;
}

function isLikelyOldMaterial(title) {
  return /\b(?:19[2-9]\d|newsreel|silent\s+film|vintage)\b/i.test(title);
}

function matchesVideoFilters(video, yearRange) {
  if (!video || typeof video !== "object") return false;
  if (yearRange) {
    const year = getVideoYear(video);
    if (!year || year < yearRange.min || year > yearRange.max) return false;
    if (isLikelyOldMaterial(typeof video.title === "string" ? video.title : "")) return false;
  }
  if (videoLanguageFilter.value === "spanish") {
    return /(?:^|[\s,;])(?:spanish|español|spa|es)(?=$|[\s,;])/i.test(getArchiveLanguage(video.language));
  }
  return true;
}

function renderVideoResults(documents, append = false, yearRange = null) {
  if (!append) videoResults.replaceChildren();
  const alreadyShown = new Set(
    Array.from(videoResults.querySelectorAll("[data-identifier]"), (item) => item.dataset.identifier)
  );
  const movies = documents.filter((archiveItem) => {
    if (
      !archiveItem ||
      typeof archiveItem !== "object" ||
      archiveItem.mediatype !== "movies" ||
      !validArchiveIdentifier(archiveItem.identifier) ||
      !matchesVideoFilters(archiveItem, yearRange) ||
      alreadyShown.has(archiveItem.identifier)
    ) return false;
    alreadyShown.add(archiveItem.identifier);
    return true;
  });

  for (const archiveItem of movies) {
    const item = document.createElement("li");
    item.className = "video-result";
    item.dataset.identifier = archiveItem.identifier;

    const button = document.createElement("button");
    button.className = "video-result-button";
    button.type = "button";

    const thumbnail = document.createElement("div");
    thumbnail.className = "video-thumbnail";
    thumbnail.classList.add("is-loading");
    thumbnail.setAttribute("aria-hidden", "true");
    const image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    const placeholder = document.createElement("span");
    placeholder.className = "video-thumbnail-placeholder";
    placeholder.textContent = "▶";
    placeholder.hidden = true;
    image.addEventListener("load", () => thumbnail.classList.remove("is-loading"));
    image.addEventListener("error", () => {
      if (image.dataset.fallback !== "true") {
        image.dataset.fallback = "true";
        image.src = "./assets/video-fallback.png";
        return;
      }
      thumbnail.classList.remove("is-loading");
      image.hidden = true;
      placeholder.hidden = false;
    });
    image.src = shouldUseLocalVideoArt()
      ? "./assets/video-fallback.png"
      : getArchiveThumbnailUrl(archiveItem.identifier);
    thumbnail.append(image, placeholder);
    button.append(thumbnail);

    const title = document.createElement("span");
    title.className = "video-result-title";
    title.textContent = cleanExternalText(archiveItem.title, archiveItem.identifier, 500);
    button.setAttribute("aria-label", `Reproducir ${title.textContent}`);
    button.append(title);

    const archiveYearNumber = getVideoYear(archiveItem);
    const archiveYear = archiveYearNumber ? String(archiveYearNumber) : "";
    const yearLabel = document.createElement("span");
    yearLabel.className = "video-result-year";
    yearLabel.textContent = archiveYear || "Sin año";
    button.append(yearLabel);

    button.addEventListener("click", () => {
      const embedUrl = getArchiveEmbedUrl(archiveItem.identifier);
      if (!embedUrl) {
        window.showToast("El identificador de este vídeo no es válido.");
        return;
      }
      showVideo(embedUrl, title.textContent, button, getArchiveDeepLink(archiveItem.identifier));
    });

    const favoriteButton = document.createElement("button");
    favoriteButton.className = "favorite-toggle video-favorite-toggle";
    favoriteButton.type = "button";
    favoriteButton.addEventListener("click", () => {
      const isFavorite = toggleFavorite("videos", archiveItem.identifier, {
        identifier: archiveItem.identifier,
        title: title.textContent,
        year: archiveYear,
        mediatype: "movies",
        language: getArchiveLanguage(archiveItem.language).slice(0, 100)
      });
      if (isFavorite === null) return;
      window.showToast(isFavorite ? "Vídeo añadido a favoritos." : "Vídeo retirado de favoritos.");
      if (videoFavoritesOnly) searchArchive();
      else updateVideoFavoriteButton(favoriteButton, archiveItem.identifier);
    });
    updateVideoFavoriteButton(favoriteButton, archiveItem.identifier);

    const shareButton = document.createElement("button");
    shareButton.className = "video-share-button";
    shareButton.type = "button";
    shareButton.textContent = "Copiar enlace";
    shareButton.setAttribute("aria-label", `Copiar enlace directo de ${title.textContent}`);
    shareButton.addEventListener("click", () => {
      void window.copyDel27DeepLink?.("video", getArchiveDeepLink(archiveItem.identifier));
    });

    const queueButton = document.createElement("button");
    queueButton.className = "video-share-button video-queue-add";
    queueButton.type = "button";
    queueButton.textContent = "Añadir a cola";
    queueButton.setAttribute("aria-label", `Añadir ${title.textContent} a la cola`);
    queueButton.addEventListener("click", () => {
      const video = {
        identifier: archiveItem.identifier,
        title: title.textContent,
        year: archiveYear,
        mediatype: "movies",
        language: getArchiveLanguage(archiveItem.language).slice(0, 100)
      };
      const queue = getVideoQueue();
      if (queue.some((entry) => entry.identifier === video.identifier)) {
        window.showToast("Este vídeo ya está en la cola.");
        return;
      }
      if (!setVideoQueue([...queue, video])) return;
      renderVideoQueue();
      window.showToast("Vídeo añadido a la cola.");
    });

    item.append(button, favoriteButton, shareButton, queueButton);
    videoResults.append(item);
  }
  return movies.length;
}

function renderVideoQueue() {
  const queue = getVideoQueue();
  videoQueueList.replaceChildren();
  showVideoQueueButton.textContent = `Ver cola (${queue.length})`;
  showVideoQueueButton.setAttribute("aria-expanded", String(!videoQueuePanel.hidden));
  playNextVideoButton.disabled = queue.length === 0;
  resumeVideoQueueButton.disabled = queue.length === 0;
  clearVideoQueueButton.disabled = queue.length === 0;
  videoContinueRow.hidden = !getLastArchiveVideo() && queue.length === 0 && getVideoHistory().length === 0;
  for (const video of queue) {
    const item = document.createElement("li");
    item.className = "video-queue-item";
    const title = document.createElement("span");
    title.textContent = video.title;
    const openButton = document.createElement("button");
    openButton.className = "button video-action";
    openButton.type = "button";
    openButton.textContent = "Reproducir";
    openButton.addEventListener("click", () => openArchiveVideo(video.identifier, video.title, resumeVideoQueueButton));
    const removeButton = document.createElement("button");
    removeButton.className = "button video-action";
    removeButton.type = "button";
    removeButton.textContent = "Quitar";
    removeButton.setAttribute("aria-label", `Quitar ${video.title} de la cola`);
    removeButton.addEventListener("click", () => {
      setVideoQueue(getVideoQueue().filter((entry) => entry.identifier !== video.identifier));
      renderVideoQueue();
    });
    item.append(title, openButton, removeButton);
    videoQueueList.append(item);
  }
}

function renderVideoHistory() {
  const history = getVideoHistory();
  videoHistoryList.replaceChildren();
  showVideoHistoryButton.textContent = `Historial reciente (${history.length})`;
  showVideoHistoryButton.disabled = history.length === 0;
  showVideoHistoryButton.setAttribute("aria-expanded", String(!videoHistoryPanel.hidden));
  videoContinueRow.hidden = !getLastArchiveVideo() && getVideoQueue().length === 0 && history.length === 0;

  for (const video of history) {
    const item = document.createElement("li");
    item.className = "video-history-item";
    const summary = document.createElement("span");
    const provider = video.provider === "archive" ? "Internet Archive" : "YouTube";
    const year = video.year ? ` · ${video.year}` : "";
    summary.textContent = `${video.title} · ${provider}${year}`;
    const openButton = document.createElement("button");
    openButton.className = "button video-action";
    openButton.type = "button";
    openButton.textContent = "Abrir";
    openButton.addEventListener("click", () => {
      if (video.provider === "archive") openArchiveVideo(video.id, video.title, showVideoHistoryButton);
      else openYoutubeVideo(video.id, video.title, showVideoHistoryButton);
    });
    item.append(summary, openButton);
    videoHistoryList.append(item);
  }
}

function updateVideoFavoriteButton(button, identifier) {
  const favorite = hasFavorite("videos", identifier);
  button.dataset.favoriteId = identifier;
  button.textContent = favorite ? "★" : "☆";
  button.classList.toggle("is-favorite", favorite);
  button.setAttribute("aria-pressed", String(favorite));
  button.setAttribute("aria-label", favorite ? "Quitar vídeo de favoritos" : "Añadir vídeo a favoritos");
}

async function fetchArchiveResults(preferSpanish, page, yearRange, signal) {
  const response = await fetch(buildArchiveQuery(preferSpanish, page, yearRange), {
    headers: { Accept: "application/json" },
    signal
  });
  if (!response.ok) throw new Error(`Internet Archive respondió con HTTP ${response.status}.`);
  const data = await response.json();
  const documents = data.response?.docs;
  const total = Number(data.response?.numFound);
  if (!Array.isArray(documents)) {
    throw new Error("Internet Archive devolvió una respuesta no válida.");
  }
  return {
    documents,
    total: Number.isFinite(total) && total >= 0 ? total : documents.length
  };
}

function setYearExpansion() {
  const selectedRange = videoYearFilter.value;
  const nextRange = selectedRange === "2020+" ? "all" : selectedRange === "all" ? "" : "2020+";
  videoExpandSearchButton.hidden = !nextRange;
  if (!nextRange) return "";
  videoExpandSearchButton.textContent = nextRange === "all"
    ? "Ver todos los años"
    : "Ampliar búsqueda (2020+)";
  return nextRange === "all" ? "todos los años" : "2020–2027";
}

function renderFavoriteVideos(yearRange) {
  const normalizedQuery = videoSearchInput.value.trim().toLocaleLowerCase("es");
  const favorites = listFavorites("videos").filter((video) =>
    (!normalizedQuery ||
      `${video.title || ""} ${video.identifier || ""}`.toLocaleLowerCase("es").includes(normalizedQuery)) &&
    validArchiveIdentifier(video.identifier) &&
    matchesVideoFilters(video, yearRange)
  );
  const count = renderVideoResults(favorites, false, yearRange);
  currentPage = 0;
  loadMoreVideosButton.hidden = true;
  loadMoreVideosButton.disabled = false;
  const expansion = count ? "" : setYearExpansion();
  setSearchStatus(
    count
      ? `${count} vídeos favoritos.`
      : expansion
        ? `Sin favoritos para estos filtros. Puedes ampliar explícitamente la búsqueda a ${expansion}.`
        : "Aún no tienes vídeos favoritos para estos filtros.",
    count ? "" : "empty"
  );
}

async function searchArchive({ append = false } = {}) {
  if (searchController) searchController.abort();
  searchController = new AbortController();
  const { signal } = searchController;
  let yearRange;
  try {
    yearRange = readVideoYearRange();
  } catch (error) {
    setSearchStatus(error.message, "error");
    videoResults.setAttribute("aria-busy", "false");
    loadMoreVideosButton.disabled = false;
    return;
  }

  const page = append ? currentPage + 1 : 1;
  videoResults.setAttribute("aria-busy", "true");
  if (!append) {
    videoResults.replaceChildren();
    currentPage = 0;
    loadMoreVideosButton.hidden = true;
    loadMoreVideosButton.disabled = false;
    videoExpandSearchButton.hidden = true;
  } else {
    loadMoreVideosButton.disabled = true;
  }

  if (videoFavoritesOnly) {
    renderFavoriteVideos(yearRange);
    videoResults.setAttribute("aria-busy", "false");
    return;
  }
  setSearchStatus(
    append ? "Cargando más vídeos…" : "Buscando vídeos en Internet Archive…",
    "loading"
  );

  try {
    const preferSpanish = videoLanguageFilter.value === "spanish";
    const result = await fetchArchiveResults(preferSpanish, page, yearRange, signal);
    if (signal.aborted) return;
    const added = renderVideoResults(result.documents, append, yearRange);
    currentPage = page;
    const totalShown = videoResults.childElementCount;
    const hasMore = page * ARCHIVE_ROWS_PER_PAGE < result.total && result.documents.length > 0;
    loadMoreVideosButton.hidden = !hasMore;
    if (totalShown) {
      videoExpandSearchButton.hidden = true;
      setSearchStatus(
        `${totalShown} vídeos mostrados${hasMore ? "." : "; no hay más resultados."}`,
        ""
      );
    } else {
      const expansion = append ? "" : setYearExpansion();
      setSearchStatus(
        expansion
          ? `Sin resultados para esta búsqueda. Puedes ampliar explícitamente el rango a ${expansion}; no se han mezclado vídeos antiguos.`
          : "Sin resultados para esta búsqueda.",
        "empty"
      );
    }
    if (append && added === 0 && hasMore) {
      setSearchStatus("Esta página no añadió vídeos nuevos. Puedes cargar la siguiente.", "empty");
    }
  } catch (error) {
    if (error.name === "AbortError") return;
    const isHttpError = error.message.startsWith("Internet Archive respondió con HTTP ");
    const message = isHttpError
      ? error.message
      : "No se pudieron cargar los vídeos de Internet Archive. Comprueba la conexión e inténtalo de nuevo.";
    setSearchStatus(message, "error");
    if (!append) videoResults.replaceChildren();
    if (!append) loadMoreVideosButton.hidden = true;
  } finally {
    if (!signal.aborted) videoResults.setAttribute("aria-busy", "false");
    if (!signal.aborted) loadMoreVideosButton.disabled = false;
  }
}

function validateEmbedUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return "";
  }
  if (url.protocol !== "https:" || url.username || url.password) return "";
  if (url.hostname === "archive.org") {
    const match = url.pathname.match(/^\/embed\/([^/]+)$/);
    if (match) {
      try {
        if (validArchiveIdentifier(decodeURIComponent(match[1]))) return url.href;
      } catch {
        return "";
      }
    }
  }
  if (url.hostname === "www.youtube-nocookie.com") {
    const match = url.pathname.match(/^\/embed\/([A-Za-z0-9_-]{11})$/);
    if (match) return url.href;
  }
  return "";
}

function showVideo(url, title, trigger, deepLink = "") {
  if (typeof videoPlayerPanel.showModal !== "function") {
    window.showToast("Este navegador no admite el reproductor modal accesible.");
    return;
  }
  const safeUrl = validateEmbedUrl(url);
  if (!safeUrl) {
    window.showToast("No se pudo validar el enlace del reproductor.");
    return;
  }
  const safeTitle = cleanExternalText(title, "Reproductor de vídeo", 500);
  window.clearTimeout(videoCloseTimer);
  videoCloseTimer = 0;
  videoPlayerPanel.classList.remove("is-closing");
  videoIframe.src = safeUrl;
  videoIframe.title = safeTitle;
  videoPlayerTitle.textContent = safeTitle;
  videoPlayerStatus.textContent = "Cargando reproductor…";
  lastPlayerTrigger = trigger;
  currentVideoDeepLink = deepLink;
  videoCopyLinkButton.disabled = !deepLink;
  if (!videoPlayerPanel.open) videoPlayerPanel.showModal();
  videoCloseButton.focus();
}

function closeVideoPlayer() {
  if (!videoPlayerPanel.open || videoCloseTimer) return;
  videoIframe.src = "about:blank";
  const trigger = lastPlayerTrigger;
  lastPlayerTrigger = null;
  currentVideoDeepLink = "";
  videoCopyLinkButton.disabled = true;
  videoPlayerPanel.classList.add("is-closing");
  videoCloseTimer = window.setTimeout(() => {
    videoCloseTimer = 0;
    videoPlayerPanel.classList.remove("is-closing");
    if (videoPlayerPanel.open) videoPlayerPanel.close();
    videoPlayerStatus.textContent = "";
    if (trigger?.isConnected) trigger.focus();
  }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 180);
}

bindModalScrollDismiss(videoPlayerPanel, closeVideoPlayer);

function extractYoutubeId(value) {
  const input = typeof value === "string" ? value.trim().slice(0, 500) : "";
  const idPattern = /^[A-Za-z0-9_-]{11}$/;
  if (idPattern.test(input)) return input;

  let url;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase();
  const acceptedHosts = new Set([
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "youtu.be",
    "www.youtu.be",
    "youtube-nocookie.com",
    "www.youtube-nocookie.com"
  ]);
  if (!acceptedHosts.has(host)) return null;

  let candidate = "";
  if (host === "youtu.be" || host === "www.youtu.be") {
    candidate = url.pathname.split("/").filter(Boolean)[0] || "";
  } else if (url.pathname === "/watch") {
    candidate = url.searchParams.get("v") || "";
  } else {
    const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})(?:\/|$)/);
    candidate = match ? match[1] : "";
  }
  return idPattern.test(candidate) ? candidate : null;
}

function openArchiveVideo(identifier, title = identifier, trigger = null) {
  const embedUrl = getArchiveEmbedUrl(identifier);
  if (!embedUrl) return false;
  const savedVideo = getVideoQueue().find((video) => video.identifier === identifier) ||
    listFavorites("videos").find((video) => video.identifier === identifier) || {
      identifier,
      title: typeof title === "string" ? title : identifier,
      year: "",
      mediatype: "movies",
      language: ""
    };
  setLastArchiveVideo(savedVideo);
  recordVideoOpen();
  recordVideoHistory({
    provider: "archive",
    id: identifier,
    title: typeof title === "string" ? title : identifier,
    year: savedVideo.year
  });
  renderVideoQueue();
  showVideo(embedUrl, title, trigger, getArchiveDeepLink(identifier));
  return true;
}

function openYoutubeVideo(videoId, title = "Vídeo de YouTube", trigger = null) {
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return false;
  recordVideoOpen();
  recordVideoHistory({ provider: "youtube", id: videoId, title, year: "" });
  showVideo(
    `https://www.youtube-nocookie.com/embed/${videoId}?hl=es`,
    title,
    trigger,
    `yt~${videoId}`
  );
  return true;
}

function openDeepVideo(value) {
  if (typeof value !== "string" || value.length > 220) {
    window.showToast("El identificador del vídeo no es válido.");
    return;
  }
  if (value.startsWith("yt~")) {
    if (!openYoutubeVideo(value.slice(3))) window.showToast("El identificador de YouTube no es válido.");
    return;
  }
  if (value.startsWith("ia~")) {
    if (!openArchiveVideo(value.slice(3))) window.showToast("El identificador de Internet Archive no es válido.");
    return;
  }
  if (/^[A-Za-z0-9_-]{11}$/.test(value)) {
    openYoutubeVideo(value);
    return;
  }
  if (validArchiveIdentifier(value)) {
    openArchiveVideo(value);
    return;
  }
  window.showToast("El identificador del vídeo no es válido.");
}

function extractArchiveIdentifier(value) {
  const input = typeof value === "string" ? value.trim().slice(0, 500) : "";
  let url;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }
  if (
    !["https:", "http:"].includes(url.protocol) ||
    !["archive.org", "www.archive.org"].includes(url.hostname.toLowerCase()) ||
    url.username ||
    url.password ||
    url.port
  ) return null;
  const match = url.pathname.match(/^\/(?:details|embed)\/([^/]+)\/?$/);
  if (!match) return null;
  try {
    const identifier = decodeURIComponent(match[1]);
    return validArchiveIdentifier(identifier) ? identifier : null;
  } catch {
    return null;
  }
}

async function pasteLinkInto(input, status) {
  if (!navigator.clipboard?.readText) {
    status.textContent = "No se puede leer el portapapeles aquí. Pega el enlace manualmente.";
    status.dataset.state = "error";
    return;
  }
  try {
    const value = (await navigator.clipboard.readText()).trim().slice(0, 500);
    if (!value) {
      status.textContent = "El portapapeles está vacío.";
      status.dataset.state = "error";
      return;
    }
    input.value = value;
    input.focus();
    status.textContent = "Enlace pegado. Comprueba que sea el correcto antes de abrirlo.";
    status.dataset.state = "";
  } catch {
    status.textContent = "No hay permiso para leer el portapapeles. Puedes pegar el enlace manualmente.";
    status.dataset.state = "error";
  }
}

function getSharedLinks(detail) {
  if (!detail || typeof detail !== "object") return [];
  const links = [];
  for (const candidate of [detail.url, detail.text, detail.title]) {
    if (typeof candidate !== "string") continue;
    const matches = candidate.match(/https?:\/\/[^\s<>"']+/gi) || [];
    for (const match of matches) links.push(match.replace(/[),.;!?]+$/g, "").slice(0, 2048));
  }
  return links;
}

window.addEventListener("del27:deep-link-video", (event) => {
  openDeepVideo(event.detail?.id);
});

window.addEventListener("del27:share-target", (event) => {
  const sharedLinks = getSharedLinks(event.detail);
  if (!sharedLinks.length) {
    youtubeStatus.textContent = "El contenido compartido no incluye un enlace de vídeo válido.";
    youtubeStatus.dataset.state = "error";
    window.showToast(youtubeStatus.textContent);
    return;
  }
  const youtubeLink = sharedLinks.find((link) => extractYoutubeId(link));
  const archiveLink = youtubeLink ? "" : sharedLinks.find((link) => extractArchiveIdentifier(link));
  const videoId = youtubeLink ? extractYoutubeId(youtubeLink) : null;
  const archiveId = archiveLink ? extractArchiveIdentifier(archiveLink) : null;
  const opened = videoId || archiveId;
  if (!opened) {
    youtubeStatus.textContent = "El enlace compartido no corresponde a YouTube o Internet Archive.";
    youtubeStatus.dataset.state = "error";
    window.showToast(youtubeStatus.textContent);
    return;
  }
  youtubeStatus.textContent = "Vídeo compartido abierto en el reproductor.";
  youtubeStatus.dataset.state = "";
  window.activateDel27Tab?.("videos");
  if (videoId) openYoutubeVideo(videoId);
  else openArchiveVideo(archiveId);
});

videoSearchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void searchArchive();
});

archiveDirectForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = archiveDirectInput.value.trim().slice(0, 500);
  const identifier = validArchiveIdentifier(input) ? input : extractArchiveIdentifier(input);
  if (!identifier) {
    archiveDirectStatus.textContent = "Pega un identificador o un enlace válido de archive.org/details/…";
    archiveDirectStatus.dataset.state = "error";
    return;
  }
  if (!openArchiveVideo(identifier, identifier, archiveDirectInput)) {
    archiveDirectStatus.textContent = "No se pudo abrir el vídeo de Internet Archive.";
    archiveDirectStatus.dataset.state = "error";
    return;
  }
  archiveDirectStatus.textContent = "Vídeo abierto en el reproductor.";
  archiveDirectStatus.dataset.state = "";
});
archivePasteButton.addEventListener("click", () => void pasteLinkInto(archiveDirectInput, archiveDirectStatus));

videoExpandSearchButton.addEventListener("click", () => {
  videoYearFilter.value = videoYearFilter.value === "2020+" ? "all" : "2020+";
  void searchArchive();
});

for (const button of videoCategoryButtons) {
  button.addEventListener("click", () => {
    videoFavoritesOnly = false;
    videoFavoritesFilter.classList.remove("is-active");
    videoFavoritesFilter.setAttribute("aria-pressed", "false");
    selectedCategory = button.dataset.category;
    for (const categoryButton of videoCategoryButtons) {
      const selected = categoryButton === button;
      categoryButton.classList.toggle("is-active", selected);
      categoryButton.setAttribute("aria-pressed", String(selected));
    }
    void searchArchive();
  });
}

videoLanguageFilter.addEventListener("change", () => void searchArchive());
videoYearFilter.addEventListener("change", () => void searchArchive());
loadMoreVideosButton.addEventListener("click", () => void searchArchive({ append: true }));
continueVideoButton.addEventListener("click", () => {
  const video = getLastArchiveVideo();
  if (video) openArchiveVideo(video.identifier, video.title, continueVideoButton);
});
showVideoQueueButton.addEventListener("click", () => {
  videoQueuePanel.hidden = !videoQueuePanel.hidden;
  showVideoQueueButton.setAttribute("aria-expanded", String(!videoQueuePanel.hidden));
});
playNextVideoButton.addEventListener("click", () => {
  playNextQueuedVideo(playNextVideoButton);
});

function playNextQueuedVideo(trigger) {
  const [video, ...remaining] = getVideoQueue();
  if (!video) return;
  if (!setVideoQueue(remaining)) return;
  renderVideoQueue();
  openArchiveVideo(video.identifier, video.title, trigger);
}

resumeVideoQueueButton.addEventListener("click", () => playNextQueuedVideo(resumeVideoQueueButton));
clearVideoQueueButton.addEventListener("click", () => {
  if (!setVideoQueue([])) return;
  renderVideoQueue();
  window.showToast("Se vació la cola de vídeos.");
});
showVideoHistoryButton.addEventListener("click", () => {
  videoHistoryPanel.hidden = !videoHistoryPanel.hidden;
  showVideoHistoryButton.setAttribute("aria-expanded", String(!videoHistoryPanel.hidden));
});

videoFavoritesFilter.addEventListener("click", () => {
  videoFavoritesOnly = !videoFavoritesOnly;
  videoFavoritesFilter.classList.toggle("is-active", videoFavoritesOnly);
  videoFavoritesFilter.setAttribute("aria-pressed", String(videoFavoritesOnly));
  void searchArchive();
});

videoCloseButton.addEventListener("click", closeVideoPlayer);
videoCopyLinkButton.addEventListener("click", () => {
  if (currentVideoDeepLink) void window.copyDel27DeepLink?.("video", currentVideoDeepLink);
});
videoPlayerPanel.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeVideoPlayer();
});
document.getElementById("video-fullscreen").addEventListener("click", async () => {
  if (!videoFrame.requestFullscreen) {
    videoPlayerStatus.textContent = "La pantalla completa no está disponible en este navegador.";
    return;
  }
  try {
    await videoFrame.requestFullscreen();
  } catch {
    videoPlayerStatus.textContent = "No se pudo abrir la pantalla completa.";
  }
});

videoIframe.addEventListener("load", () => {
  if (videoIframe.src !== "about:blank") videoPlayerStatus.textContent = "Reproductor cargado.";
});

youtubeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const videoId = extractYoutubeId(youtubeInput.value);
  if (!videoId) {
    youtubeStatus.textContent = "Pega un enlace válido de YouTube o un identificador de 11 caracteres.";
    youtubeStatus.dataset.state = "error";
    return;
  }
  youtubeStatus.textContent = "Abriendo vídeo de YouTube…";
  youtubeStatus.dataset.state = "";
  openYoutubeVideo(videoId, "Vídeo de YouTube", youtubeInput);
});
youtubePasteButton.addEventListener("click", () => void pasteLinkInto(youtubeInput, youtubeStatus));

subscribeStateChanges((change) => {
  if (change.type === "video-queue" || change.type === "last-archive-video") {
    renderVideoQueue();
    return;
  }
  if (change.type === "video-history") {
    renderVideoHistory();
    return;
  }
  if (!change.remote) return;
  if (change.type === "favorites") {
    if (videoFavoritesOnly) void searchArchive();
    else {
      for (const button of videoResults.querySelectorAll(".video-favorite-toggle")) {
        updateVideoFavoriteButton(button, button.dataset.favoriteId);
      }
    }
  }
});

renderVideoQueue();
renderVideoHistory();
void searchArchive();
