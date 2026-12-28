/* LEAPHILE offline asset cache.
 * The first successful online visit downloads the shell and model assets.
 * API writes remain online-only; this worker never fabricates scan results.
 */
const CACHE_PREFIX = "leaphile-static-v2";
const SHELL_CACHE = CACHE_PREFIX + "-shell-survey-v21";
const RUNTIME_CACHE = CACHE_PREFIX + "-runtime-survey-v21";
const SHELL = [
  "/",
  "/static/style.css",
  "/static/offline-queue.js",
  "/static/ai.js",
  "/static/app.js",
  "/static/field.js",
  "/static/row-sweep.js",
  "/static/disease-centre.js",
  "/static/soil-calculator.js",
  "/static/field-journal.js",
  "/static/farm-manager.js",
  "/static/yield-estimator.js",
  "/static/weather-intelligence.js",
  "/static/alert-centre.js",
  "/static/treatment-planner.js",
  "/static/field-map.js",
  "/static/hotspots.js",
  "/static/task-scheduler.js",
  "/static/farm-overview.js",
  "/static/growth-monitor.js",
  "/static/farm-intelligence.js",
  "/static/farm-audit.js",
  "/static/yield-scenarios.js",
  "/static/local-backup.js",
  "/static/survey-analysis.js",
  "/static/sampling-planner.js",
  "/static/farm-scenarios.js",
  "/static/crop-timeline.js",
  "/static/growth-ai.js",
  "/static/growth-models.json"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith(CACHE_PREFIX) && key !== SHELL_CACHE && key !== RUNTIME_CACHE)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const isAsset = sameOrigin && (url.pathname.startsWith("/static/") || url.pathname.startsWith("/models/"));
  const isNavigation = request.mode === "navigate";

  // Keep API requests network-only: cached data must never masquerade as a new scan.
  if (sameOrigin && url.pathname.startsWith("/api/")) return;

  if (isAsset) {
    event.respondWith((async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch (error) {
        return new Response("LEAPHILE asset is not available offline yet. Open this item once while online.", {
          status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    })());
    return;
  }

  // Forecasts must stay network-only; never cache live weather responses.
  if (url.hostname === "api.open-meteo.com") return;

  if (!sameOrigin) {
    // Cache successful CDN script responses after first online use.
    event.respondWith((async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok || response.type === "opaque") await cache.put(request, response.clone());
        return response;
      } catch (error) {
        return new Response("", { status: 503, statusText: "Offline and not cached" });
      }
    })());
    return;
  }

  if (isNavigation) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(SHELL_CACHE);
          await cache.put("/", response.clone());
        }
        return response;
      } catch (error) {
        return (await caches.match("/")) || new Response("LEAPHILE is not cached on this device yet.", { status: 503 });
      }
    })());
  }
});
