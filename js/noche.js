import {
  getCelebrated2027,
  getGuestMode,
  getLocalStats,
  getRadioHistory,
  getVideoHistory,
  getVideoQueue,
  getWishes,
  subscribeStateChanges
} from "./state.js";

const DIARY_KEY = "del27-night-diary";
const PLAYLIST_KEY = "del27-night-playlist";
const COUNTERS_KEY = "del27-night-counters";

const MAX_DIARY_ENTRIES = 120;
const MAX_PLAYLIST_ITEMS = 40;
const MAX_COUNTERS = 100000;

const DEFAULT_COUNTERS = {
  grapes: 0,
  toasts: 0,
  fireworks: 0
};

const memoryStore = new Map();
const channel = createBroadcastChannel();

let diaryEntries = loadDiary();
let playlistItems = loadPlaylist();
let nightCounters = loadCounters();
let snapshot = buildSnapshot();
let statusTimer = null;

function createBroadcastChannel() {
  try {
    if (typeof BroadcastChannel === "function") {
      return new BroadcastChannel("del-27-noche");
    }
  } catch {
    // Entorno sin soporte de BroadcastChannel
  }
  return null;
}

function readRaw(key) {
  if (getGuestMode()) return memoryStore.get(key) ?? null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memoryStore.get(key) ?? null;
  }
}

function writeRaw(key, value) {
  memoryStore.set(key, value);
  if (getGuestMode()) return true;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function notifySync(topic) {
  if (!channel) return;
  try {
    channel.postMessage({ topic, at: Date.now() });
  } catch {
    // Ignorar errores de sincronización entre pestañas
  }
}

function cleanText(value, limit = 180) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, limit);
}

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function pickText(...candidates) {
  for (const item of candidates) {
    const text = cleanText(item, 140);
    if (text) return text;
  }
  return "";
}

function makeId(prefix) {
  try {
    if (typeof crypto?.randomUUID === "function") {
      return `${prefix}-${crypto.randomUUID()}`;
    }
  } catch {
    // Fallback abajo
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function isSafeExternalUrl(raw) {
  if (typeof raw !== "string" || !raw.trim()) return false;
  try {
    const parsed = new URL(raw, window.location.href);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function isSafeHashRoute(raw) {
  return typeof raw === "string" && /^#\/(inicio|musica|videos|deseos|tv|cuenta-atras|radio\/[A-Za-z0-9_-]+|video\/[A-Za-z0-9._-]+)$/.test(raw);
}

function normalizeDiary(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const entry of raw.slice(0, MAX_DIARY_ENTRIES)) {
    if (!entry || typeof entry !== "object") continue;
    const text = cleanText(entry.text, 220);
    const kind = ["nota", "radio", "video", "deseo", "celebracion", "momento"].includes(entry.kind)
      ? entry.kind
      : "nota";
    const parsedAt = typeof entry.at === "string" ? Date.parse(entry.at) : NaN;
    if (!text || !Number.isFinite(parsedAt)) continue;
    out.push({
      id: cleanText(entry.id, 80) || makeId("d"),
      kind,
      text,
      at: new Date(parsedAt).toISOString()
    });
  }
  return out;
}

function normalizePlaylist(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const item of raw.slice(0, MAX_PLAYLIST_ITEMS)) {
    if (!item || typeof item !== "object") continue;
    const title = cleanText(item.title, 140);
    const type = ["radio", "video", "nota"].includes(item.type) ? item.type : "nota";
    const ref = cleanText(item.ref, 300);
    const id = cleanText(item.id, 80) || makeId("p");
    if (!title || seen.has(id)) continue;
    seen.add(id);
    const safeRef = isSafeHashRoute(ref) || isSafeExternalUrl(ref) ? ref : "";
    out.push({
      id,
      type,
      title,
      subtitle: cleanText(item.subtitle, 100),
      ref: safeRef,
      done: item.done === true
    });
  }
  return out;
}

function normalizeCounters(raw) {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_COUNTERS };
  const clamp = (n) => (Number.isInteger(n) && n >= 0 ? Math.min(n, MAX_COUNTERS) : 0);
  return {
    grapes: clamp(raw.grapes),
    toasts: clamp(raw.toasts),
    fireworks: clamp(raw.fireworks)
  };
}

function loadDiary() {
  try {
    return normalizeDiary(JSON.parse(readRaw(DIARY_KEY) || "[]"));
  } catch {
    return [];
  }
}

function loadPlaylist() {
  try {
    return normalizePlaylist(JSON.parse(readRaw(PLAYLIST_KEY) || "[]"));
  } catch {
    return [];
  }
}

function loadCounters() {
  try {
    return normalizeCounters(JSON.parse(readRaw(COUNTERS_KEY) || "{}"));
  } catch {
    return { ...DEFAULT_COUNTERS };
  }
}

function saveDiary(sync = true) {
  writeRaw(DIARY_KEY, JSON.stringify(diaryEntries.slice(0, MAX_DIARY_ENTRIES)));
  if (sync) notifySync("diary");
}

function savePlaylist(sync = true) {
  writeRaw(PLAYLIST_KEY, JSON.stringify(playlistItems.slice(0, MAX_PLAYLIST_ITEMS)));
  if (sync) notifySync("playlist");
}

function saveCounters(sync = true) {
  writeRaw(COUNTERS_KEY, JSON.stringify(nightCounters));
  if (sync) notifySync("counters");
}

function safeCall(fn, fallback) {
  try {
    const result = fn();
    return result === undefined || result === null ? fallback : result;
  } catch {
    return fallback;
  }
}

function buildSnapshot() {
  const wishes = safeCall(getWishes, []);
  const stats = safeCall(getLocalStats, { stationIds: [], countries: [], videoOpens: 0 });
  const radioHistory = safeCall(getRadioHistory, []);
  const videoHistory = safeCall(getVideoHistory, []);
  const videoQueue = safeCall(getVideoQueue, []);
  const celebrated = safeCall(getCelebrated2027, false);

  const lastRadio = Array.isArray(radioHistory) && radioHistory[0] ? radioHistory[0] : null;
  const lastVideo = Array.isArray(videoHistory) && videoHistory[0] ? videoHistory[0] : null;

  return {
    wishCount: Array.isArray(wishes) ? wishes.length : 0,
    completedCount: Array.isArray(wishes) ? wishes.filter((w) => w?.completed).length : 0,
    videoOpens: Number(stats?.videoOpens) || 0,
    stationCount: Array.isArray(stats?.stationIds) ? stats.stationIds.length : 0,
    lastRadioKey: lastRadio ? `${pickText(lastRadio.stationuuid, lastRadio.id, lastRadio.name)}` : "",
    lastRadioLabel: lastRadio ? pickText(lastRadio.name, lastRadio.title, "Emisora") : "",
    lastVideoKey: lastVideo ? `${pickText(lastVideo.id, lastVideo.identifier, lastVideo.title)}` : "",
    lastVideoLabel: lastVideo ? pickText(lastVideo.title, lastVideo.name, "Vídeo") : "",
    queueCount: Array.isArray(videoQueue) ? videoQueue.length : 0,
    celebrated: celebrated === true
  };
}

function addDiaryEntry(kind, text) {
  const cleaned = cleanText(text, 220);
  if (!cleaned) return false;
  diaryEntries.unshift({
    id: makeId("d"),
    kind,
    text: cleaned,
    at: new Date().toISOString()
  });
  if (diaryEntries.length > MAX_DIARY_ENTRIES) {
    diaryEntries = diaryEntries.slice(0, MAX_DIARY_ENTRIES);
  }
  saveDiary();
  return true;
}

function formatTime(iso) {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(ts));
}

function isWishUnlocked(wish) {
  if (!wish?.capsuleOpenAt) return true;
  const ts = Date.parse(wish.capsuleOpenAt);
  return Number.isFinite(ts) ? Date.now() >= ts : true;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = cleanText(text, 300).split(" ").filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (words.length && lines.length === maxLines) {
    let last = lines[maxLines - 1];
    while (ctx.measureText(`${last}…`).width > maxWidth && last.length > 3) {
      last = last.slice(0, -1);
    }
    if (words.join(" ").length > lines.join(" ").length) {
      lines[maxLines - 1] = `${last.trimEnd()}…`;
    }
  }
  return lines;
}

function buildWishSvg(wish) {
  const title = wish.kind === "purpose" ? "PROPÓSITO 2027" : "DESEO 2027";
  const text = cleanText(wish.text, 240);
  const signature = wish.signature ? `— ${cleanText(wish.signature, 80)}` : "— Anónimo";
  const dateLabel = wish.createdAt && !wish.createdAt.startsWith("1970-")
    ? formatTime(wish.createdAt)
    : "DEL 27";
  const chunks = [];
  for (let i = 0; i < text.length && chunks.length < 4; i += 46) {
    chunks.push(text.slice(i, i + 46));
  }
  const textLines = chunks
    .map((line, i) => `<text x="86" y="${250 + i * 54}" font-size="38" fill="#f5f3f0" font-family="Segoe UI, Arial, sans-serif" font-weight="600">${escapeXml(line)}</text>`)
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#070709"/>
      <stop offset="60%" stop-color="#141118"/>
      <stop offset="100%" stop-color="#2a1204"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="36" y="36" width="1128" height="558" rx="28" fill="none" stroke="#ff6a00" stroke-width="4" stroke-opacity="0.75"/>
  <text x="86" y="128" font-size="28" fill="#ff9a2f" font-family="Segoe UI, Arial, sans-serif" font-weight="800" letter-spacing="4">${escapeXml(title)}</text>
  <text x="1114" y="128" text-anchor="end" font-size="24" fill="#96929a" font-family="Consolas, monospace">${escapeXml(dateLabel)}</text>
  ${textLines}
  <text x="86" y="512" font-size="30" fill="#ff9a2f" font-family="Segoe UI, Arial, sans-serif" font-weight="700">${escapeXml(signature)}</text>
  <text x="1114" y="556" text-anchor="end" font-size="22" fill="#c9c4cc" font-family="Segoe UI, Arial, sans-serif">DEL 27 · Manuel Casimiro Carrasco · Urukais KLick · urukais.com</text>
</svg>`;
}

function downloadWishPng(wish) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, 1200, 630);
  grad.addColorStop(0, "#070709");
  grad.addColorStop(0.6, "#141118");
  grad.addColorStop(1, "#2a1204");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 630);

  ctx.strokeStyle = "rgba(255, 106, 0, 0.8)";
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, 1128, 558);

  ctx.fillStyle = "#ff9a2f";
  ctx.font = "800 28px 'Segoe UI', Arial, sans-serif";
  ctx.fillText(wish.kind === "purpose" ? "PROPÓSITO 2027" : "DESEO 2027", 86, 122);

  ctx.fillStyle = "#96929a";
  ctx.font = "600 22px Consolas, monospace";
  ctx.textAlign = "right";
  const dateLabel = wish.createdAt && !wish.createdAt.startsWith("1970-")
    ? formatTime(wish.createdAt)
    : "DEL 27";
  ctx.fillText(dateLabel, 1114, 122);

  ctx.textAlign = "left";
  ctx.fillStyle = "#f5f3f0";
  ctx.font = "600 40px 'Segoe UI', Arial, sans-serif";
  const lines = wrapLines(ctx, wish.text, 1020, 5);
  lines.forEach((line, idx) => ctx.fillText(line, 86, 232 + idx * 54));

  ctx.fillStyle = "#ff9a2f";
  ctx.font = "700 30px 'Segoe UI', Arial, sans-serif";
  ctx.fillText(wish.signature ? `— ${cleanText(wish.signature, 80)}` : "— Anónimo", 86, 514);

  ctx.fillStyle = "#c9c4cc";
  ctx.font = "500 21px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("DEL 27 · Manuel Casimiro Carrasco · Urukais KLick · urukais.com", 1114, 558);

  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, `del27-recuerdo-${wish.id}.png`);
  }, "image/png");
}

function downloadSummaryPng(metrics) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, 1200, 630);
  grad.addColorStop(0, "#050507");
  grad.addColorStop(1, "#241003");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 630);

  ctx.strokeStyle = "#ff6a00";
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, 1128, 558);

  ctx.fillStyle = "#ff6a00";
  ctx.font = "900 44px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("RESUMEN DE MI NOCHE · DEL 27", 84, 126);

  ctx.fillStyle = "#96929a";
  ctx.font = "500 24px Consolas, monospace";
  ctx.fillText(formatTime(new Date().toISOString()), 84, 166);

  const cols = 4;
  metrics.slice(0, 8).forEach((metric, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = 84 + col * 262;
    const y = 230 + row * 145;
    ctx.fillStyle = "#121218";
    ctx.fillRect(x, y, 240, 118);
    ctx.strokeStyle = "rgba(255, 154, 47, 0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 240, 118);

    ctx.fillStyle = "#ff9a2f";
    ctx.font = "800 46px Consolas, monospace";
    ctx.fillText(String(metric.value), x + 22, y + 60);

    ctx.fillStyle = "#d9d4dd";
    ctx.font = "600 18px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(metric.label, x + 22, y + 96);
  });

  ctx.fillStyle = "#c9c4cc";
  ctx.font = "500 21px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("Manuel Casimiro Carrasco · Urukais KLick · del27.urukais.com", 1116, 560);

  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, "del27-resumen-noche.png");
  }, "image/png");
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeButton(label, onClick, className = "noche-btn") {
  const btn = el("button", className, label);
  btn.type = "button";
  btn.addEventListener("click", onClick);
  return btn;
}

function setStatus(container, message) {
  const statusEl = container.querySelector("#noche-status");
  if (!statusEl) return;
  statusEl.textContent = message;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    statusEl.textContent = "";
  }, 3500);
}

function buildItemRoute(kind, item) {
  if (kind === "radio") {
    const id = pickText(item?.stationuuid, item?.id);
    return id && /^[A-Za-z0-9_-]{1,120}$/.test(id) ? `#/radio/${encodeURIComponent(id)}` : "#/musica";
  }
  const provider = cleanText(item?.provider, 30).toLowerCase();
  const id = pickText(item?.id, item?.identifier);
  if (provider === "youtube" && /^[A-Za-z0-9_-]{11}$/.test(id)) {
    return `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
  }
  if (id && /^[A-Za-z0-9._-]{1,120}$/.test(id)) {
    return `#/video/${encodeURIComponent(id)}`;
  }
  return "#/videos";
}

function importFromCurrentHistory(root) {
  const addedBefore = playlistItems.length;
  const radioHistory = safeCall(getRadioHistory, []);
  const videoQueue = safeCall(getVideoQueue, []);
  const videoHistory = safeCall(getVideoHistory, []);
  const existingTitles = new Set(playlistItems.map((i) => `${i.type}:${i.title.toLowerCase()}`));

  const candidates = [];
  if (Array.isArray(radioHistory)) {
    radioHistory.slice(0, 4).forEach((s) => {
      candidates.push({
        type: "radio",
        title: pickText(s?.name, s?.title, "Emisora"),
        subtitle: pickText(s?.countrycode, s?.language, "Radio en directo"),
        ref: buildItemRoute("radio", s)
      });
    });
  }
  const videos = [
    ...(Array.isArray(videoQueue) ? videoQueue : []),
    ...(Array.isArray(videoHistory) ? videoHistory.slice(0, 4) : [])
  ];
  videos.forEach((v) => {
    candidates.push({
      type: "video",
      title: pickText(v?.title, v?.name, v?.id, "Vídeo"),
      subtitle: pickText(v?.provider, "Vídeos DEL 27"),
      ref: buildItemRoute("video", v)
    });
  });

  for (const c of candidates) {
    if (playlistItems.length >= MAX_PLAYLIST_ITEMS) break;
    const key = `${c.type}:${c.title.toLowerCase()}`;
    if (existingTitles.has(key)) continue;
    existingTitles.add(key);
    playlistItems.push({ id: makeId("p"), ...c, done: false });
  }

  const added = playlistItems.length - addedBefore;
  if (added > 0) {
    savePlaylist();
    renderAll(root);
    setStatus(root, `Añadidos ${added} elementos desde tu historial y cola.`);
  } else {
    setStatus(root, "No había elementos nuevos en el historial ni en la cola.");
  }
}

function getSummaryMetrics() {
  const stats = safeCall(getLocalStats, { stationIds: [], countries: [], videoOpens: 0 });
  const wishes = safeCall(getWishes, []);
  const wishCount = Array.isArray(wishes) ? wishes.length : 0;
  const completedCount = Array.isArray(wishes) ? wishes.filter((w) => w?.completed).length : 0;

  return [
    { label: "Uvas tomadas", value: nightCounters.grapes },
    { label: "Brindis", value: nightCounters.toasts },
    { label: "Fuegos lanzados", value: nightCounters.fireworks },
    { label: "Emisoras oídas", value: Array.isArray(stats?.stationIds) ? stats.stationIds.length : 0 },
    { label: "Países distintos", value: Array.isArray(stats?.countries) ? stats.countries.length : 0 },
    { label: "Vídeos abiertos", value: Number(stats?.videoOpens) || 0 },
    { label: "Deseos guardados", value: wishCount },
    { label: "Metas cumplidas", value: completedCount }
  ];
}

function renderDiary(root) {
  const list = root.querySelector("#noche-diary-list");
  if (!list) return;
  list.replaceChildren();

  if (!diaryEntries.length) {
    list.append(el("p", "noche-empty", "Aún no hay entradas. Añade un momento arriba o usa la radio, vídeos o deseos para registrar tu noche automáticamente."));
    return;
  }

  const labels = {
    nota: "Nota",
    radio: "Radio",
    video: "Vídeo",
    deseo: "Deseo",
    celebracion: "2027",
    momento: "Momento"
  };

  for (const entry of diaryEntries) {
    const row = el("article", "noche-item");
    const meta = el("div", "noche-item-meta");
    meta.append(
      el("span", "noche-tag", labels[entry.kind] || "Nota"),
      el("time", "noche-time", formatTime(entry.at))
    );
    row.append(meta, el("p", "noche-item-text", entry.text));
    row.append(
      makeButton("Quitar", () => {
        diaryEntries = diaryEntries.filter((d) => d.id !== entry.id);
        saveDiary();
        renderAll(root);
      }, "noche-btn-ghost")
    );
    list.append(row);
  }
}

function renderAlbum(root) {
  const grid = root.querySelector("#noche-album-grid");
  if (!grid) return;
  grid.replaceChildren();

  const wishes = safeCall(getWishes, []);
  if (!Array.isArray(wishes) || !wishes.length) {
    grid.append(el("p", "noche-empty", "Cuando escribas deseos o propósitos en la pestaña Deseos, aquí aparecerán como tarjetas listas para descargar en SVG o PNG."));
    return;
  }

  for (const wish of wishes) {
    const unlocked = isWishUnlocked(wish);
    const card = el("article", `noche-card${unlocked ? "" : " is-locked"}`);
    const top = el("div", "noche-item-meta");
    top.append(
      el("span", "noche-tag", unlocked ? (wish.kind === "purpose" ? "Propósito" : "Deseo") : "Cápsula"),
      el("span", "noche-time", wish.signature ? wish.signature : "Anónimo")
    );
    card.append(top);

    if (unlocked) {
      card.append(el("p", "noche-card-text", wish.text));
      const totalReactions =
        (wish.reactions?.heart || 0) +
        (wish.reactions?.party || 0) +
        (wish.reactions?.sparkles || 0);
      if (totalReactions > 0) {
        card.append(el("p", "noche-sub", `${totalReactions} reacciones locales`));
      }
      const actions = el("div", "noche-actions");
      actions.append(
        makeButton("Descargar PNG", () => {
          downloadWishPng(wish);
          setStatus(root, "Tarjeta PNG generada en tu dispositivo.");
        }),
        makeButton("Descargar SVG", () => {
          const blob = new Blob([buildWishSvg(wish)], { type: "image/svg+xml;charset=utf-8" });
          downloadBlob(blob, `del27-recuerdo-${wish.id}.svg`);
          setStatus(root, "Tarjeta SVG generada en tu dispositivo.");
        }, "noche-btn-ghost")
      );
      card.append(actions);
    } else {
      card.append(
        el("p", "noche-card-text", `Cápsula cerrada hasta el ${formatTime(wish.capsuleOpenAt)}.`)
      );
    }
    grid.append(card);
  }
}

function movePlaylistItem(root, index, delta) {
  const target = index + delta;
  if (target < 0 || target >= playlistItems.length) return;
  const [moved] = playlistItems.splice(index, 1);
  playlistItems.splice(target, 0, moved);
  savePlaylist();
  renderAll(root);
}

function renderPlaylist(root) {
  const list = root.querySelector("#noche-playlist-list");
  if (!list) return;
  list.replaceChildren();

  if (!playlistItems.length) {
    list.append(el("p", "noche-empty", "Tu playlist de la noche está vacía. Trae elementos desde tu historial/cola o añade cualquier emisora, vídeo o momento especial."));
    return;
  }

  const labels = { radio: "Radio", video: "Vídeo", nota: "Momento" };

  playlistItems.forEach((item, index) => {
    const row = el("article", `noche-item${item.done ? " is-done" : ""}`);
    const meta = el("div", "noche-item-meta");
    meta.append(
      el("span", "noche-tag", `${index + 1}. ${labels[item.type] || "Momento"}`),
      el("span", "noche-time", item.subtitle || "")
    );
    row.append(meta, el("p", "noche-item-text", item.title));

    const actions = el("div", "noche-actions");
    if (item.ref) {
      const link = el("a", "noche-btn-link", "Abrir");
      link.href = item.ref;
      if (isSafeExternalUrl(item.ref)) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      actions.append(link);
    }
    actions.append(
      makeButton(item.done ? "Desmarcar" : "Hecho", () => {
        item.done = !item.done;
        savePlaylist();
        renderAll(root);
      }, "noche-btn-ghost"),
      makeButton("↑", () => movePlaylistItem(root, index, -1), "noche-btn-icon"),
      makeButton("↓", () => movePlaylistItem(root, index, 1), "noche-btn-icon"),
      makeButton("Quitar", () => {
        playlistItems = playlistItems.filter((p) => p.id !== item.id);
        savePlaylist();
        renderAll(root);
      }, "noche-btn-ghost")
    );
    row.append(actions);
    list.append(row);
  });
}

function renderSummary(root) {
  const grid = root.querySelector("#noche-summary-grid");
  if (!grid) return;
  grid.replaceChildren();

  const metrics = getSummaryMetrics();
  for (const metric of metrics) {
    const tile = el("div", "noche-stat");
    tile.append(
      el("strong", "noche-stat-value", String(metric.value)),
      el("span", "noche-stat-label", metric.label)
    );
    grid.append(tile);
  }
}

function renderBadge(root) {
  const badge = root.querySelector("#noche-badge");
  if (badge) {
    badge.textContent = `${diaryEntries.length} entradas · ${playlistItems.length} en playlist`;
  }
  const guestNote = root.querySelector("#noche-guest-note");
  if (guestNote) {
    guestNote.hidden = !getGuestMode();
  }
}

function renderAll(root) {
  renderBadge(root);
  renderDiary(root);
  renderAlbum(root);
  renderPlaylist(root);
  renderSummary(root);
}

function setupSubTabs(root) {
  const tabs = [...root.querySelectorAll("[data-noche-tab]")];
  const panels = [...root.querySelectorAll("[data-noche-panel]")];

  function activate(key, focusTab = false) {
    tabs.forEach((tab) => {
      const selected = tab.dataset.nocheTab === key;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focusTab) tab.focus();
    });
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.nochePanel !== key;
    });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activate(tab.dataset.nocheTab));
    tab.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      let next = index;
      if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
      if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = tabs.length - 1;
      activate(tabs[next].dataset.nocheTab, true);
    });
  });

  activate("diario");
}

function buildMarkup(root) {
  const summary = el("summary", "noche-summary");
  const titleWrap = el("span", "noche-summary-title");
  titleWrap.append(
    el("strong", "", "Kit de la noche · DEL 27"),
    el("span", "noche-summary-sub", "Diario, Álbum de recuerdos, Playlist y Resumen")
  );
  const badge = el("span", "noche-badge");
  badge.id = "noche-badge";
  summary.append(titleWrap, badge);

  const body = el("div", "noche-body");

  const guestNote = el("p", "noche-guest-note", "Modo invitado activo: los cambios de esta noche no se guardan en este dispositivo.");
  guestNote.id = "noche-guest-note";
  guestNote.hidden = true;

  const status = el("p", "noche-status");
  status.id = "noche-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  const tablist = el("div", "noche-tabs");
  tablist.setAttribute("role", "tablist");
  tablist.setAttribute("aria-label", "Secciones del Kit de la noche");
  [
    ["diario", "Diario"],
    ["album", "Álbum"],
    ["playlist", "Playlist"],
    ["resumen", "Resumen"]
  ].forEach(([key, label]) => {
    const tab = el("button", "noche-tab", label);
    tab.type = "button";
    tab.id = `noche-tab-${key}`;
    tab.dataset.nocheTab = key;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", `noche-panel-${key}`);
    tablist.append(tab);
  });

  // Panel Diario
  const pDiario = el("div", "noche-panel");
  pDiario.id = "noche-panel-diario";
  pDiario.dataset.nochePanel = "diario";
  pDiario.setAttribute("role", "tabpanel");
  pDiario.setAttribute("aria-labelledby", "noche-tab-diario");

  const diaryForm = el("form", "noche-form");
  const diaryInput = el("input", "noche-input");
  diaryInput.type = "text";
  diaryInput.maxLength = 220;
  diaryInput.placeholder = "Escribe un momento de tu Nochevieja…";
  diaryInput.setAttribute("aria-label", "Nota para el diario de la noche");
  const diarySubmit = el("button", "noche-btn", "Añadir al diario");
  diarySubmit.type = "submit";
  diaryForm.append(diaryInput, diarySubmit);
  diaryForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!addDiaryEntry("nota", diaryInput.value)) {
      setStatus(root, "Escribe un texto breve antes de añadirlo.");
      return;
    }
    diaryInput.value = "";
    renderAll(root);
    setStatus(root, "Momento guardado en el diario.");
  });

  const diaryTools = el("div", "noche-actions");
  diaryTools.append(
    makeButton("Exportar diario JSON", () => {
      const payload = { exportedAt: new Date().toISOString(), entries: diaryEntries, counters: nightCounters };
      downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), "del27-diario-noche.json");
      setStatus(root, "Diario exportado en JSON.");
    }),
    makeButton("Vaciar diario", () => {
      diaryEntries = [];
      saveDiary();
      renderAll(root);
      setStatus(root, "Diario vaciado.");
    }, "noche-btn-ghost")
  );
  const diaryList = el("div", "noche-list");
  diaryList.id = "noche-diary-list";
  pDiario.append(diaryForm, diaryTools, diaryList);

  // Panel Álbum
  const pAlbum = el("div", "noche-panel");
  pAlbum.id = "noche-panel-album";
  pAlbum.dataset.nochePanel = "album";
  pAlbum.setAttribute("role", "tabpanel");
  pAlbum.setAttribute("aria-labelledby", "noche-tab-album");
  pAlbum.hidden = true;
  const albumGrid = el("div", "noche-grid");
  albumGrid.id = "noche-album-grid";
  pAlbum.append(el("p", "noche-sub", "Tus deseos y propósitos desbloqueados convertidos en tarjetas locales para compartir."), albumGrid);

  // Panel Playlist
  const pPlaylist = el("div", "noche-panel");
  pPlaylist.id = "noche-panel-playlist";
  pPlaylist.dataset.nochePanel = "playlist";
  pPlaylist.setAttribute("role", "tabpanel");
  pPlaylist.setAttribute("aria-labelledby", "noche-tab-playlist");
  pPlaylist.hidden = true;

  const plForm = el("form", "noche-form");
  const plSelect = el("select", "noche-input noche-select");
  plSelect.setAttribute("aria-label", "Tipo de elemento");
  [
    ["radio", "Radio"],
    ["video", "Vídeo"],
    ["nota", "Momento"]
  ].forEach(([value, label]) => {
    const opt = el("option", "", label);
    opt.value = value;
    plSelect.append(opt);
  });
  const plTitle = el("input", "noche-input");
  plTitle.type = "text";
  plTitle.maxLength = 140;
  plTitle.placeholder = "Título (ej. Emisora favorita o Brindis)";
  plTitle.setAttribute("aria-label", "Título para la playlist de la noche");
  const plAdd = el("button", "noche-btn", "Añadir");
  plAdd.type = "submit";
  plForm.append(plSelect, plTitle, plAdd);
  plForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const title = cleanText(plTitle.value, 140);
    if (!title) {
      setStatus(root, "Escribe un título para añadirlo a la playlist.");
      return;
    }
    if (playlistItems.length >= MAX_PLAYLIST_ITEMS) {
      setStatus(root, `Límite alcanzado (${MAX_PLAYLIST_ITEMS} elementos).`);
      return;
    }
    playlistItems.push({
      id: makeId("p"),
      type: plSelect.value,
      title,
      subtitle: "Añadido manualmente",
      ref: plSelect.value === "radio" ? "#/musica" : plSelect.value === "video" ? "#/videos" : "",
      done: false
    });
    plTitle.value = "";
    savePlaylist();
    renderAll(root);
    setStatus(root, "Elemento añadido a tu playlist.");
  });

  const plTools = el("div", "noche-actions");
  plTools.append(
    makeButton("Traer historial y cola", () => importFromCurrentHistory(root)),
    makeButton("Vaciar playlist", () => {
      playlistItems = [];
      savePlaylist();
      renderAll(root);
      setStatus(root, "Playlist vaciada.");
    }, "noche-btn-ghost")
  );
  const plList = el("div", "noche-list");
  plList.id = "noche-playlist-list";
  pPlaylist.append(plForm, plTools, plList);

  // Panel Resumen
  const pResumen = el("div", "noche-panel");
  pResumen.id = "noche-panel-resumen";
  pResumen.dataset.nochePanel = "resumen";
  pResumen.setAttribute("role", "tabpanel");
  pResumen.setAttribute("aria-labelledby", "noche-tab-resumen");
  pResumen.hidden = true;

  const summaryGrid = el("div", "noche-stats-grid");
  summaryGrid.id = "noche-summary-grid";

  const quickCounters = el("div", "noche-actions");
  quickCounters.append(
    makeButton("+1 Uva", () => {
      nightCounters.grapes = Math.min(nightCounters.grapes + 1, MAX_COUNTERS);
      saveCounters();
      addDiaryEntry("momento", `Uva nº ${nightCounters.grapes} registrada.`);
      renderAll(root);
      setStatus(root, "¡Uva registrada!");
    }),
    makeButton("+1 Brindis", () => {
      nightCounters.toasts = Math.min(nightCounters.toasts + 1, MAX_COUNTERS);
      saveCounters();
      addDiaryEntry("momento", `¡Chin-chin! Brindis nº ${nightCounters.toasts}.`);
      renderAll(root);
      setStatus(root, "¡Chin-chin registrado!");
    }),
    makeButton("+1 Fuego", () => {
      nightCounters.fireworks = Math.min(nightCounters.fireworks + 1, MAX_COUNTERS);
      saveCounters();
      renderAll(root);
      setStatus(root, "Fuego contabilizado.");
    })
  );

  const summaryTools = el("div", "noche-actions");
  summaryTools.append(
    makeButton("Descargar resumen PNG", () => {
      downloadSummaryPng(getSummaryMetrics());
      setStatus(root, "Resumen PNG descargado.");
    }),
    makeButton("Reiniciar contadores", () => {
      nightCounters = { ...DEFAULT_COUNTERS };
      saveCounters();
      renderAll(root);
      setStatus(root, "Contadores de la noche puestos a cero.");
    }, "noche-btn-ghost")
  );

  pResumen.append(
    el("p", "noche-sub", "Resumen 100% local de tu Nochevieja en este dispositivo."),
    summaryGrid,
    quickCounters,
    summaryTools
  );

  body.append(guestNote, tablist, status, pDiario, pAlbum, pPlaylist, pResumen);
  root.replaceChildren(summary, body);
  setupSubTabs(root);
}

function handleStateDiff() {
  const next = buildSnapshot();
  let changed = false;

  if (next.wishCount > snapshot.wishCount) {
    changed = addDiaryEntry("deseo", `Nuevo deseo/propósito añadido (${next.wishCount} en total).`) || changed;
  }
  if (next.completedCount > snapshot.completedCount) {
    changed = addDiaryEntry("deseo", "Propósito de 2027 marcado como cumplido.") || changed;
  }
  if (next.lastRadioKey && next.lastRadioKey !== snapshot.lastRadioKey) {
    changed = addDiaryEntry("radio", `Escuchaste: ${next.lastRadioLabel}.`) || changed;
  }
  if (next.lastVideoKey && next.lastVideoKey !== snapshot.lastVideoKey) {
    changed = addDiaryEntry("video", `Abriste el vídeo: ${next.lastVideoLabel}.`) || changed;
  }
  if (next.celebrated && !snapshot.celebrated) {
    changed = addDiaryEntry("celebracion", "¡Llegó 2027! Celebración activada en DEL 27.") || changed;
  }

  snapshot = next;
  return changed;
}

function init() {
  const root = document.getElementById("night-kit");
  if (!root) return;

  buildMarkup(root);
  renderAll(root);

  subscribeStateChanges(() => {
    handleStateDiff();
    renderAll(root);
  });

  if (channel) {
    channel.addEventListener("message", (event) => {
      const topic = event?.data?.topic;
      if (topic === "diary") diaryEntries = loadDiary();
      if (topic === "playlist") playlistItems = loadPlaylist();
      if (topic === "counters") nightCounters = loadCounters();
      renderAll(root);
    });
  }
}

/* DEL 27 v23 · Contadores automáticos de uvas, brindis y fuegos */
(function () {
  "use strict";
  var K = (typeof COUNTERS_KEY !== "undefined") ? COUNTERS_KEY : "del27-night-counters";
  var ALIAS = {
    uvas: ["uvas", "grapes", "uva", "grape"],
    brindis: ["brindis", "toasts", "toast", "brindisCount"],
    fuegos: ["fuegos", "fireworks", "firework", "fuegosArtificiales"]
  };
  function invitado() {
    if (typeof getGuestMode === "function") return getGuestMode();
    return document.documentElement.dataset.invitado === "1" || /(^|\s)guest(\s|$)/.test(document.body.className || "");
  }
  function leer() {
    try {
      var raw = localStorage.getItem(K);
      var o = raw ? JSON.parse(raw) : {};
      return o && typeof o === "object" && !Array.isArray(o) ? o : {};
    } catch (e) { return {}; }
  }
  function clave(o, grupo) {
    var a = ALIAS[grupo] || [grupo];
    for (var i = 0; i < a.length; i++) {
      if (Object.prototype.hasOwnProperty.call(o, a[i])) return a[i];
    }
    return a[0];
  }
  function sumar(grupo) {
    var o = leer(), k = clave(o, grupo);
    o[k] = (Number(o[k]) || 0) + 1;
    if (!invitado()) {
      try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) {}
    }
    document.dispatchEvent(new CustomEvent("del27:contador", { detail: { grupo: grupo, clave: k, valor: o[k] } }));
    try {
      if (window.BroadcastChannel) {
        var c = new BroadcastChannel("del27-sync");
        c.postMessage({ desde: "noche-contadores", clave: K });
        c.close();
      }
    } catch (e) {}
    if (typeof anotar === "function") anotar("contador", grupo + ": " + o[k]);
  }
  var ultimo = 0;
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var txt = ((t.textContent || "") + " " + (t.getAttribute("aria-label") || "") + " " + (t.getAttribute("title") || "")).trim();
    var ahora = Date.now();
    if (ahora - ultimo < 250) return;
    if (t.closest("[data-uva], .uva, .grape, #grapes-dialog button") && /🍇|uva|grape/i.test(txt)) {
      ultimo = ahora; sumar("uvas"); return;
    }
    if (/brindis|🥂|chin[\s-]?chin/i.test(txt) && !/simular/i.test(txt)) {
      ultimo = ahora; sumar("brindis"); return;
    }
    if (/fuegos|🎆|lanzar/i.test(txt) && !/simular|pausar/i.test(txt)) {
      ultimo = ahora; sumar("fuegos");
    }
  }, true);
})();

init();