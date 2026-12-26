const RADIO_SERVERS = [
  "https://de1.api.radio-browser.info",
  "https://nl1.api.radio-browser.info",
  "https://at1.api.radio-browser.info"
];
const stationSearchForm = document.getElementById("station-search-form");
const stationSearch = document.getElementById("station-search");
const genreButtons = Array.from(document.querySelectorAll("[data-genre]"));
const spanishFilter = document.getElementById("spanish-filter");
const radioFavoritesFilter = document.getElementById("radio-favorites-filter");
const radioStatus = document.getElementById("radio-status");
const stationList = document.getElementById("station-list");
const audioPlayer = document.getElementById("audio-player");
const nowPlaying = document.getElementById("now-playing");
const playerStatus = document.getElementById("player-status");
const playToggle = document.getElementById("player-play-toggle");
const stopButton = document.getElementById("player-stop");
const volumeControl = document.getElementById("player-volume");
const audioEqualizer = document.getElementById("audio-equalizer");
const countryNames = new Intl.DisplayNames(["es"], { type: "region" });
let selectedGenre = "electronic";
let spanishOnly = true;
let radioFavoritesOnly = false;
let selectedStation = null;
let requestController = null;
let searchTimer = 0;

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

function setPlayerStatus(message, state = "") {
  playerStatus.textContent = message;
  playerStatus.dataset.state = state;
}

function createStationParams() {
  const params = new URLSearchParams({
    limit: "60",
    hidebroken: "true",
    order: "votes",
    reverse: "true"
  });
  if (spanishOnly) params.set("language", "spanish");
  return params;
}

async function requestStations(path, signal) {
  let lastHttpStatus = 0;
  for (const server of RADIO_SERVERS) {
    if (signal.aborted) throw new DOMException("Solicitud cancelada", "AbortError");
    const timeoutController = new AbortController();
    const abortRequest = () => timeoutController.abort();
    signal.addEventListener("abort", abortRequest, { once: true });
    const timeout = window.setTimeout(abortRequest, 7000);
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
      return stations;
    } catch (error) {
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

function getHttpsStream(station) {
  const streamUrl = typeof station.url_resolved === "string" ? station.url_resolved.trim() : "";
  return streamUrl.startsWith("https://") ? streamUrl : "";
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
  return station.stationuuid || getHttpsStream(station);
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
    if (station.lastcheckok !== 1 || !getHttpsStream(station)) continue;
    const key = station.stationuuid || `${station.name}|${station.url_resolved}`;
    if (!unique.has(key)) unique.set(key, station);
  }
  return Array.from(unique.values()).sort((a, b) => Number(b.votes) - Number(a.votes));
}

function renderStations(stations) {
  stationList.replaceChildren();
  for (const [index, station] of stations.entries()) {
    const item = document.createElement("li");
    item.className = "station-item";

    const info = document.createElement("div");
    info.className = "station-info";

    const name = document.createElement("span");
    name.className = "station-name";
    name.textContent = station.name || "Emisora sin nombre";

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
      const isFavorite = window.del27Favorites.toggle("stations", favoriteId, {
        stationuuid: station.stationuuid || favoriteId,
        name: String(station.name || "Emisora sin nombre").slice(0, 240),
        countrycode: String(station.countrycode || "").slice(0, 2),
        language: String(station.language || (spanishOnly ? "Spanish" : "")).slice(0, 100),
        url_resolved: getHttpsStream(station),
        votes: Number(station.votes) || 0,
        lastcheckok: 1
      });
      showToast(isFavorite ? "Emisora añadida a favoritos." : "Emisora retirada de favoritos.");
      if (radioFavoritesOnly) loadStations();
      else updateStationFavoriteButton(favoriteButton, favoriteId);
    });
    updateStationFavoriteButton(favoriteButton, favoriteId);

    const playButton = document.createElement("button");
    playButton.className = "button button-primary station-play";
    playButton.type = "button";
    playButton.textContent = "Escuchar";
    playButton.setAttribute("aria-label", `Escuchar ${station.name || "emisora sin nombre"}`);
    playButton.addEventListener("click", () => playStation(station, index));

    item.append(info, votes, favoriteButton, playButton);
    stationList.append(item);
  }
}

function updateStationFavoriteButton(button, favoriteId) {
  const favorite = window.del27Favorites.has("stations", favoriteId);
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

  const query = stationSearch.value.trim().slice(0, 100);
  if (radioFavoritesOnly) {
    const normalizedQuery = query.toLocaleLowerCase("es");
    const stations = getActiveHttpsStations(window.del27Favorites.list("stations"))
      .filter((station) => !spanishOnly || isSpanishStation(station))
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
      .filter((station) => !spanishOnly || isSpanishStation(station));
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

async function startPlayback() {
  if (!selectedStation) {
    setPlayerStatus("Elige una emisora para empezar.");
    return;
  }
  setPlayerStatus("Conectando con la emisora…", "loading");
  try {
    await audioPlayer.play();
  } catch {
    setPlayerStatus("No se pudo iniciar esta emisora. Prueba otra.", "error");
  }
}

function playStation(station, stationIndex) {
  const streamUrl = getHttpsStream(station);
  if (!streamUrl) {
    setPlayerStatus("Esta emisora no ofrece una dirección HTTPS segura de audio.", "error");
    return;
  }
  selectedStation = { station, stationIndex };
  audioPlayer.src = streamUrl;
  audioPlayer.load();
  nowPlaying.textContent = station.name || "Emisora sin nombre";
  setPlayerStatus("Conectando con la emisora…", "loading");
  updatePlayerButtons();
  markPlayingStation(stationIndex);
  startPlayback();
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

playToggle.addEventListener("click", () => {
  if (audioPlayer.paused) startPlayback();
  else audioPlayer.pause();
});

stopButton.addEventListener("click", () => {
  audioPlayer.pause();
  audioPlayer.removeAttribute("src");
  audioPlayer.load();
  selectedStation = null;
  nowPlaying.textContent = "Sin emisora seleccionada";
  setPlayerStatus("Reproducción detenida.");
  updatePlayerButtons();
  markPlayingStation(-1);
});

volumeControl.addEventListener("input", () => {
  audioPlayer.volume = Number(volumeControl.value);
});

audioPlayer.volume = Number(volumeControl.value);
audioPlayer.addEventListener("loadstart", () => {
  audioEqualizer.classList.remove("is-active");
  if (selectedStation) setPlayerStatus("Conectando con la emisora…", "loading");
});
audioPlayer.addEventListener("waiting", () => {
  audioEqualizer.classList.remove("is-active");
  if (selectedStation) setPlayerStatus("Cargando audio…", "loading");
});
audioPlayer.addEventListener("playing", () => {
  audioEqualizer.classList.add("is-active");
  setPlayerStatus("En emisión");
  updatePlayerButtons();
  if (selectedStation) markPlayingStation(selectedStation.stationIndex);
});
audioPlayer.addEventListener("pause", () => {
  audioEqualizer.classList.remove("is-active");
  if (selectedStation) setPlayerStatus("En pausa");
  updatePlayerButtons();
  if (selectedStation) markPlayingStation(selectedStation.stationIndex);
});
audioPlayer.addEventListener("error", () => {
  audioEqualizer.classList.remove("is-active");
  if (selectedStation) setPlayerStatus("La emisora no responde o el formato no es compatible.", "error");
  updatePlayerButtons();
  if (selectedStation) markPlayingStation(selectedStation.stationIndex);
});

loadStations();
