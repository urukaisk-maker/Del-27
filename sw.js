const CACHE_NAME = "del-27-v27-cont";
const APP_SHELL = [
  "./",
  "./index.html",
  "./offline.html",
  "./manifest.json",
  "./feed.xml",
  "./robots.txt",
  "./sitemap.xml",
  "./.nojekyll",
  "./.well-known/security.txt",
  "./humans.txt",
  "./css/styles.css",
  "./css/ui-nav.css",
  "./js/state.js",
  "./js/utils.js",
  "./js/app.js",
  "./js/musica.js",
  "./js/videos.js",
  "./js/noche.js",
  "./js/ui-nav.js",
  "./assets/icon.svg",
  "./assets/favicon.ico",
  "./assets/hero-2027.svg",
  "./assets/hero-2027.png",
  "./assets/radio-cover.svg",
  "./assets/radio-cover.png",
  "./assets/video-fallback.svg",
  "./assets/video-fallback.png",
  "./assets/offline-emblem.svg",
  "./assets/og-del27.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/apple-touch-icon.png",
  "./assets/og-del27.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(
      APP_SHELL.map((path) => new Request(new URL(path, self.registration.scope), { cache: "reload" }))
    ))
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    if ("navigationPreload" in self.registration) {
      try {
        await self.registration.navigationPreload.enable();
      } catch (error) {
        console.warn("No se pudo activar la precarga de navegación.", error);
      }
    }
    const cacheNames = await caches.keys();
    await Promise.all(
      cacheNames
        .filter((cacheName) => cacheName.startsWith("del-27-") && cacheName !== CACHE_NAME)
        .map((cacheName) => caches.delete(cacheName))
    );
    await self.clients.claim();
  })());
});

function isManagedJsonApi(url) {
  const hostname = url.hostname.toLowerCase();
  if (hostname.endsWith(".api.radio-browser.info") && url.pathname.startsWith("/json/")) {
    return true;
  }
  if (hostname === "archive.org" && url.pathname === "/advancedsearch.php" && url.searchParams.get("output") === "json") {
    return true;
  }
  return hostname === "es.wikipedia.org" &&
    /^\/api\/rest_v1\/feed\/onthisday\/events\/\d{2}\/\d{2}$/.test(url.pathname);
}

function isVideoEmbed(url) {
  return (
    url.hostname === "archive.org" && url.pathname.startsWith("/embed/") ||
    url.hostname === "www.youtube-nocookie.com" && url.pathname.startsWith("/embed/")
  );
}

async function navigationResponse(request, event) {
  const cache = await caches.open(CACHE_NAME);
  const scopeUrl = new URL(self.registration.scope);
  let response;
  try {
    response = await event.preloadResponse;
  } catch {
    response = null;
  }

  try {
    if (!response) response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone());
      return response;
    }
    if (request.mode === "navigate" && new URL(request.url).pathname === scopeUrl.pathname) {
      const appEntry = await cache.match(scopeUrl.href);
      if (appEntry) return appEntry;
    }
    const offlinePage = await cache.match(new URL("./offline.html", scopeUrl).href);
    return offlinePage || response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === "navigate" && new URL(request.url).pathname === scopeUrl.pathname) {
      const appEntry = await cache.match(scopeUrl.href);
      if (appEntry) return appEntry;
    }
    const offlinePage = await cache.match(new URL("./offline.html", scopeUrl).href);
    if (offlinePage) return offlinePage;
    throw error;
  }
}

async function cacheFirstLocal(request) {
  const cache = await caches.open(CACHE_NAME);
  const scopeUrl = new URL(self.registration.scope);
  const cached = await cache.match(request);
  if (cached) return cached;

  if (request.mode === "navigate") {
    const requestUrl = new URL(request.url);
    if (requestUrl.pathname === scopeUrl.pathname) {
      const appEntry = await cache.match(scopeUrl.href);
      if (appEntry) return appEntry;
    }
  }

  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    if (!response.ok && request.mode === "navigate") {
      const offlinePage = await cache.match(new URL("./offline.html", scopeUrl).href);
      if (offlinePage) return offlinePage;
    }
    return response;
  } catch (error) {
    if (request.mode === "navigate") {
      const offlinePage = await cache.match(new URL("./offline.html", scopeUrl).href);
      if (offlinePage) return offlinePage;
    }
    throw error;
  }
}

async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) {
    const refresh = fetch(request).then((response) => {
      if (response.ok) return cache.put(request, response.clone());
      return undefined;
    });
    event.waitUntil(refresh.then(() => undefined, () => undefined));
    return cached;
  }

  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin === self.location.origin) {
    const scopeUrl = new URL(self.registration.scope);
    if (requestUrl.pathname.startsWith(scopeUrl.pathname)) {
      event.respondWith(request.mode === "navigate"
        ? navigationResponse(request, event)
        : cacheFirstLocal(request));
    }
    return;
  }

  if (request.destination === "audio" || isVideoEmbed(requestUrl)) return;
  if (isManagedJsonApi(requestUrl)) {
    event.respondWith(staleWhileRevalidate(request, event));
  }
});
