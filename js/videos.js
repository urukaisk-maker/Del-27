import { hasFavorite, listFavorites, toggleFavorite } from "./state.js";

const ARCHIVE_ENDPOINT = "https://archive.org/advancedsearch.php";
const ARCHIVE_ROWS_PER_PAGE = 30;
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
const videoSearchStatus = document.getElementById("video-search-status");
const videoResults = document.getElementById("video-results");
const loadMoreVideosButton = document.getElementById("load-more-videos");
const videoPlayerPanel = document.getElementById("video-player-panel");
const videoPlayerTitle = document.getElementById("video-player-title");
const videoPlayerStatus = document.getElementById("video-player-status");
const videoFrame = document.getElementById("video-frame");
const videoIframe = document.getElementById("video-iframe");
const videoCloseButton = document.getElementById("video-close");
const youtubeForm = document.getElementById("youtube-form");
const youtubeInput = document.getElementById("youtube-input");
const youtubeStatus = document.getElementById("youtube-status");
let selectedCategory = "fireworks";
let videoFavoritesOnly = false;
let searchController = null;
let lastPlayerTrigger = null;
let currentPage = 0;

function setSearchStatus(message, state = "") {
  videoSearchStatus.textContent = message;
  videoSearchStatus.dataset.state = state;
}

function getSafeSearchTerms(value) {
  return value
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function readVideoYear() {
  const value = videoYearFilter.value.trim();
  if (!value) return "";
  if (!/^\d{4}$/.test(value) || Number(value) < 1888 || Number(value) > 2100) {
    throw new Error("Indica un año entre 1888 y 2100, o deja el campo vacío.");
  }
  return value;
}

function buildArchiveQuery(preferSpanish, page, year) {
  const category = VIDEO_CATEGORIES[selectedCategory] || VIDEO_CATEGORIES.fireworks;
  const categoryQuery = preferSpanish ? category.spanish : category.all;
  const terms = getSafeSearchTerms(videoSearchInput.value.slice(0, 120));
  const textQuery = terms.length
    ? ` AND (${terms.map((term) => `"${term}"`).join(" AND ")})`
    : "";
  const languageQuery = preferSpanish
    ? " AND (language:spa OR language:Spanish OR language:español)"
    : "";
  const yearQuery = year ? ` AND year:${year}` : "";
  const params = new URLSearchParams();
  params.set("q", `mediatype:movies${languageQuery} AND (${categoryQuery})${yearQuery}${textQuery}`);
  for (const field of ["identifier", "title", "year", "mediatype", "language"]) {
    params.append("fl[]", field);
  }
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

function getArchiveYear(value) {
  const year = Array.isArray(value) ? value[0] : value;
  return typeof year === "string" || typeof year === "number" ? String(year).slice(0, 20) : "";
}

function getArchiveLanguage(value) {
  return Array.isArray(value) ? value.join(", ") : typeof value === "string" ? value : "";
}

function matchesVideoFilters(video, year) {
  if (!video || typeof video !== "object") return false;
  if (year && getArchiveYear(video.year) !== year) return false;
  if (videoLanguageFilter.value === "spanish") {
    return /(?:^|[\s,;])(?:spanish|español|spa|es)(?=$|[\s,;])/i.test(getArchiveLanguage(video.language));
  }
  return true;
}

function renderVideoResults(documents, append = false, year = "") {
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
      !matchesVideoFilters(archiveItem, year) ||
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
    thumbnail.setAttribute("aria-hidden", "true");
    const image = document.createElement("img");
    image.src = getArchiveThumbnailUrl(archiveItem.identifier);
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    const placeholder = document.createElement("span");
    placeholder.className = "video-thumbnail-placeholder";
    placeholder.textContent = "▶";
    placeholder.hidden = true;
    image.addEventListener("error", () => {
      image.hidden = true;
      placeholder.hidden = false;
    }, { once: true });
    thumbnail.append(image, placeholder);
    button.append(thumbnail);

    const title = document.createElement("span");
    title.className = "video-result-title";
    title.textContent = typeof archiveItem.title === "string" && archiveItem.title.trim()
      ? archiveItem.title.slice(0, 500)
      : archiveItem.identifier;
    button.setAttribute("aria-label", `Reproducir ${title.textContent}`);
    button.append(title);

    const archiveYear = getArchiveYear(archiveItem.year);
    if (archiveYear) {
      const yearLabel = document.createElement("span");
      yearLabel.className = "video-result-year";
      yearLabel.textContent = archiveYear;
      button.append(yearLabel);
    }

    button.addEventListener("click", () => {
      const embedUrl = getArchiveEmbedUrl(archiveItem.identifier);
      if (!embedUrl) {
        window.showToast("El identificador de este vídeo no es válido.");
        return;
      }
      showVideo(embedUrl, title.textContent, button);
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

    item.append(button, favoriteButton);
    videoResults.append(item);
  }
  return movies.length;
}

function updateVideoFavoriteButton(button, identifier) {
  const favorite = hasFavorite("videos", identifier);
  button.textContent = favorite ? "★" : "☆";
  button.classList.toggle("is-favorite", favorite);
  button.setAttribute("aria-pressed", String(favorite));
  button.setAttribute("aria-label", favorite ? "Quitar vídeo de favoritos" : "Añadir vídeo a favoritos");
}

async function fetchArchiveResults(preferSpanish, page, year, signal) {
  const response = await fetch(buildArchiveQuery(preferSpanish, page, year), {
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

function renderFavoriteVideos(year) {
  const normalizedQuery = videoSearchInput.value.trim().toLocaleLowerCase("es");
  const favorites = listFavorites("videos").filter((video) =>
    (!normalizedQuery ||
      `${video.title || ""} ${video.identifier || ""}`.toLocaleLowerCase("es").includes(normalizedQuery)) &&
    validArchiveIdentifier(video.identifier) &&
    matchesVideoFilters(video, year)
  );
  const count = renderVideoResults(favorites, false, year);
  currentPage = 0;
  loadMoreVideosButton.hidden = true;
  loadMoreVideosButton.disabled = false;
  setSearchStatus(
    count ? `${count} vídeos favoritos.` : "Aún no tienes vídeos favoritos para estos filtros.",
    count ? "" : "empty"
  );
}

async function searchArchive({ append = false } = {}) {
  if (searchController) searchController.abort();
  searchController = new AbortController();
  const { signal } = searchController;
  let year;
  try {
    year = readVideoYear();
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
  } else {
    loadMoreVideosButton.disabled = true;
  }

  if (videoFavoritesOnly) {
    renderFavoriteVideos(year);
    videoResults.setAttribute("aria-busy", "false");
    return;
  }
  setSearchStatus(
    append ? "Cargando más vídeos…" : "Buscando vídeos en Internet Archive…",
    "loading"
  );

  try {
    const preferSpanish = videoLanguageFilter.value === "spanish";
    const result = await fetchArchiveResults(preferSpanish, page, year, signal);
    if (signal.aborted) return;
    const added = renderVideoResults(result.documents, append, year);
    currentPage = page;
    const totalShown = videoResults.childElementCount;
    const hasMore = page * ARCHIVE_ROWS_PER_PAGE < result.total && result.documents.length > 0;
    loadMoreVideosButton.hidden = !hasMore;
    setSearchStatus(
      totalShown
        ? `${totalShown} vídeos mostrados${hasMore ? "." : "; no hay más resultados."}`
        : "Sin resultados para esta búsqueda.",
      totalShown ? "" : "empty"
    );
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

function showVideo(url, title, trigger) {
  if (typeof videoPlayerPanel.showModal !== "function") {
    window.showToast("Este navegador no admite el reproductor modal accesible.");
    return;
  }
  const safeUrl = validateEmbedUrl(url);
  if (!safeUrl) {
    window.showToast("No se pudo validar el enlace del reproductor.");
    return;
  }
  const safeTitle = typeof title === "string" ? title.trim().slice(0, 500) : "Reproductor de vídeo";
  videoIframe.src = safeUrl;
  videoIframe.title = safeTitle;
  videoPlayerTitle.textContent = safeTitle;
  videoPlayerStatus.textContent = "Cargando reproductor…";
  lastPlayerTrigger = trigger;
  if (!videoPlayerPanel.open) videoPlayerPanel.showModal();
  videoCloseButton.focus();
}

function closeVideoPlayer() {
  if (videoPlayerPanel.open) videoPlayerPanel.close();
  videoIframe.src = "about:blank";
  videoPlayerStatus.textContent = "";
  const trigger = lastPlayerTrigger;
  lastPlayerTrigger = null;
  if (trigger?.isConnected) trigger.focus();
}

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

videoSearchForm.addEventListener("submit", (event) => {
  event.preventDefault();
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

videoFavoritesFilter.addEventListener("click", () => {
  videoFavoritesOnly = !videoFavoritesOnly;
  videoFavoritesFilter.classList.toggle("is-active", videoFavoritesOnly);
  videoFavoritesFilter.setAttribute("aria-pressed", String(videoFavoritesOnly));
  void searchArchive();
});

videoCloseButton.addEventListener("click", closeVideoPlayer);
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
  showVideo(
    `https://www.youtube-nocookie.com/embed/${videoId}?hl=es`,
    "Vídeo de YouTube",
    youtubeInput
  );
});

void searchArchive();
