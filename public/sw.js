// Offline support: pages are network-first, hashed build assets are cache-first.
// Supabase requests are never intercepted; the app queues unsent sets itself.
const STATIC = "static-v1";
const PAGES = "pages-v1"; // cleared by the app on sign-out
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC).then((cache) => cache.addAll([OFFLINE_URL, "/icons/icon-192.png"])).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== STATIC && k !== PAGES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function cachePage(path, response) {
  // A redirect means signed out: never store the login page under another page's address.
  if (response.ok && !response.redirected) await (await caches.open(PAGES)).put(path, response);
}

async function handlePage(request) {
  const { pathname } = new URL(request.url);
  try {
    const response = await fetch(request);
    if (pathname !== "/login" && !pathname.startsWith("/auth/")) await cachePage(pathname, response.clone());
    return response;
  } catch {
    const pages = await caches.open(PAGES);
    return (await pages.match(pathname)) ?? (await caches.match(OFFLINE_URL));
  }
}

async function handleStatic(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await (await caches.open(STATIC)).put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") event.respondWith(handlePage(request));
  else if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) event.respondWith(handleStatic(request));
});

// The app asks for the key pages to be stored, so they open offline even if never visited directly.
async function warm(paths) {
  for (const path of paths) {
    const response = await fetch(path, { credentials: "same-origin" });
    if (!response.ok || response.redirected) continue;
    const html = await response.clone().text();
    await cachePage(path, response);
    const assets = new Set(html.match(/\/_next\/static\/[^"'\\\s?]+\.(?:js|css|woff2)/g) ?? []);
    await Promise.all([...assets].map((asset) => handleStatic(new Request(asset)).catch(() => undefined)));
  }
}

self.addEventListener("message", (event) => {
  if (event.data?.type === "warm") event.waitUntil(warm(event.data.paths).catch(() => undefined));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((clients) => (clients[0] ? clients[0].focus() : self.clients.openWindow("/workout"))),
  );
});
