const ARCHIVE_ENDPOINT = "https://archive.org/advancedsearch.php";
const VIDEO_CATEGORIES = {
  fireworks: {
    spanish: "\"fuegos artificiales\" OR pirotecnia",
    fallback: "\"fuegos artificiales\" OR pirotecnia OR fireworks OR pyrotechnics"
  },
  space: {
    spanish: "espacio OR astronomía OR nasa",
    fallback: "espacio OR astronomía OR nasa OR space OR astronomy"
  },
  scifi: {
    spanish: "\"ciencia ficción\" OR ciencia OR ficción",
    fallback: "\"ciencia ficción\" OR ciencia OR ficción OR scifi OR \"science fiction\""
  },
  music: {
    spanish: "música OR conciertos OR música en vivo",
    fallback: "música OR conciertos OR \"música en vivo\" OR music OR concert"
  },
  nature: {
    spanish: "naturaleza OR fauna OR flora",
    fallback: "naturaleza OR fauna OR flora OR nature OR wildlife"
  }
};
const videoSearchForm = document.getElementById("video-search-form");
const videoSearchInput = document.getElementById("video-search-input");
const videoCategoryButtons = Array.from(document.querySelectorAll("[data-category]"));
const videoFavoritesFilter = document.getElementById("video-favorites-filter");
const videoSearchStatus = document.getElementById("video-search-status");
const videoResults = document.getElementById("video-results");
const videoPlayerPanel = document.getElementById("video-player-panel");
const videoPlayerTitle = document.getElementById("video-player-title");
const videoPlayerStatus = document.getElementById("video-player-status");
const videoFrame = document.getElementById("video-frame");
const videoIframe = document.getElementById("video-iframe");
const youtubeForm = document.getElementById("youtube-form");
const youtubeInput = document.getElementById("youtube-input");
const youtubeStatus = document.getElementById("youtube-status");
let selectedCategory = "fireworks";
let videoFavoritesOnly = false;
let searchController = null;
let lastPlayerTrigger = null;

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

function buildArchiveQuery(preferSpanish) {
  const category = VIDEO_CATEGORIES[selectedCategory];
  const categoryQuery = preferSpanish ? category.spanish : category.fallback;
  const terms = getSafeSearchTerms(videoSearchInput.value.slice(0, 120));
  const textQuery = terms.length
    ? ` AND (${terms.map((term) => `"${term}"`).join(" AND ")})`
    : "";
  const languageQuery = preferSpanish
    ? " AND (language:spa OR language:Spanish OR language:español)"
    : "";
  const params = new URLSearchParams();
  params.set("q", `mediatype:movies${languageQuery} AND (${categoryQuery})${textQuery}`);
  for (const field of ["identifier", "title", "year", "mediatype", "language"]) {
    params.append("fl[]", field);
  }
  params.set("rows", "30");
  params.set("page", "1");
  params.set("output", "json");
  return `${ARCHIVE_ENDPOINT}?${params}`;
}

function validArchiveIdentifier(identifier) {
  return typeof identifier === "string" && /^[A-Za-z0-9._-]+$/.test(identifier);
}

function renderVideoResults(documents) {
  videoResults.replaceChildren();
  const movies = documents.filter((archiveItem) =>
    archiveItem.mediatype === "movies" && validArchiveIdentifier(archiveItem.identifier)
  );

  for (const archiveItem of movies) {
    const item = document.createElement("li");
    item.className = "video-result";

    const button = document.createElement("button");
    button.className = "video-result-button";
    button.type = "button";

    const title = document.createElement("span");
    title.className = "video-result-title";
    title.textContent = typeof archiveItem.title === "string" && archiveItem.title.trim()
      ? archiveItem.title.slice(0, 500)
      : archiveItem.identifier;
    button.setAttribute("aria-label", `Reproducir ${title.textContent}`);
    button.append(title);

    if (archiveItem.year !== undefined && archiveItem.year !== null) {
      const year = document.createElement("span");
      year.className = "video-result-year";
      year.textContent = String(archiveItem.year);
      button.append(year);
    }

    button.addEventListener("click", () => {
      showVideo(
        `https://archive.org/embed/${encodeURIComponent(archiveItem.identifier)}?lang=es`,
        title.textContent,
        button
      );
    });

    const favoriteButton = document.createElement("button");
    favoriteButton.className = "favorite-toggle video-favorite-toggle";
    favoriteButton.type = "button";
    favoriteButton.addEventListener("click", () => {
      const isFavorite = window.del27Favorites.toggle("videos", archiveItem.identifier, {
        identifier: archiveItem.identifier,
        title: title.textContent,
        year: archiveItem.year == null ? "" : String(archiveItem.year).slice(0, 20),
        mediatype: "movies",
        language: typeof archiveItem.language === "string" ? archiveItem.language.slice(0, 100) : ""
      });
      showToast(isFavorite ? "Vídeo añadido a favoritos." : "Vídeo retirado de favoritos.");
      if (videoFavoritesOnly) searchArchive();
      else updateFavoriteButton(favoriteButton, archiveItem.identifier);
    });
    updateVideoFavoriteButton(favoriteButton, archiveItem.identifier);

    item.append(button, favoriteButton);
    videoResults.append(item);
  }
  return movies.length;
}

function updateVideoFavoriteButton(button, identifier) {
  const favorite = window.del27Favorites.has("videos", identifier);
  button.textContent = favorite ? "★" : "☆";
  button.classList.toggle("is-favorite", favorite);
  button.setAttribute("aria-pressed", String(favorite));
  button.setAttribute("aria-label", favorite ? "Quitar vídeo de favoritos" : "Añadir vídeo a favoritos");
}

async function fetchArchiveResults(preferSpanish, signal) {
  const response = await fetch(buildArchiveQuery(preferSpanish), {
    headers: { Accept: "application/json" },
    signal
  });
  if (!response.ok) throw new Error(`Internet Archive respondió con HTTP ${response.status}.`);
  const data = await response.json();
  if (!Array.isArray(data.response?.docs)) {
    throw new Error("Internet Archive devolvió una respuesta no válida.");
  }
  return data.response.docs;
}

async function searchArchive() {
  if (searchController) searchController.abort();
  searchController = new AbortController();
  const { signal } = searchController;
  videoResults.setAttribute("aria-busy", "true");
  if (videoFavoritesOnly) {
    const normalizedQuery = videoSearchInput.value.trim().toLocaleLowerCase("es");
    const favorites = window.del27Favorites.list("videos").filter((video) =>
      !normalizedQuery ||
      `${video.title || ""} ${video.identifier || ""}`.toLocaleLowerCase("es").includes(normalizedQuery)
    );
    const count = renderVideoResults(favorites);
    setSearchStatus(
      count ? `${count} vídeos favoritos.` : "Aún no tienes vídeos favoritos para esta búsqueda.",
      count ? "" : "empty"
    );
    videoResults.setAttribute("aria-busy", "false");
    return;
  }
  setSearchStatus("Buscando vídeos en español en Internet Archive…", "loading");

  try {
    let documents = [];
    try {
      documents = await fetchArchiveResults(true, signal);
    } catch (error) {
      if (signal.aborted) throw error;
    }
    if (signal.aborted) return;
    if (!documents.length) {
      setSearchStatus("Ampliando la búsqueda para mostrar más resultados…", "loading");
      documents = await fetchArchiveResults(false, signal);
    }
    if (signal.aborted) return;
    const count = renderVideoResults(documents);
    setSearchStatus(
      count ? `${count} vídeos encontrados.` : "Sin resultados para esta búsqueda.",
      count ? "" : "empty"
    );
  } catch (error) {
    if (error.name === "AbortError") return;
    videoResults.replaceChildren();
    const isHttpError = error.message.startsWith("Internet Archive respondió con HTTP ");
    const message = isHttpError
      ? error.message
      : "No se pudieron cargar los vídeos de Internet Archive. Comprueba la conexión e inténtalo de nuevo.";
    setSearchStatus(message, "error");
  } finally {
    if (!signal.aborted) videoResults.setAttribute("aria-busy", "false");
  }
}

function showVideo(url, title, trigger) {
  videoIframe.src = url;
  videoIframe.title = title;
  videoPlayerTitle.textContent = title;
  videoPlayerStatus.textContent = "Cargando reproductor…";
  videoPlayerPanel.hidden = false;
  lastPlayerTrigger = trigger;
  videoPlayerPanel.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function closeVideoPlayer() {
  videoIframe.src = "about:blank";
  videoPlayerPanel.hidden = true;
  videoPlayerStatus.textContent = "";
  if (lastPlayerTrigger?.isConnected) lastPlayerTrigger.focus();
  lastPlayerTrigger = null;
}

function extractYoutubeId(value) {
  const input = value.trim();
  const idPattern = /^[A-Za-z0-9_-]{11}$/;
  if (idPattern.test(input)) return input;

  let url;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }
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
  if (host.endsWith("youtu.be")) {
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
  searchArchive();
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
    searchArchive();
  });
}

videoFavoritesFilter.addEventListener("click", () => {
  videoFavoritesOnly = !videoFavoritesOnly;
  videoFavoritesFilter.classList.toggle("is-active", videoFavoritesOnly);
  videoFavoritesFilter.setAttribute("aria-pressed", String(videoFavoritesOnly));
  searchArchive();
});

document.getElementById("video-close").addEventListener("click", closeVideoPlayer);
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
    `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?hl=es`,
    "Vídeo de YouTube",
    youtubeInput
  );
});

searchArchive();
