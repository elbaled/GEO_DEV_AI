/* ============================================================================
   GeoDev Studio Pro — Offline Service Worker (V5.0)
   يحفظ جميع ملفات المنصة والأدوات المساحية والمكتبات الهندسية للعمل بدون إنترنت
   ============================================================================ */
const CACHE_NAME = "geodev-offline-v5";

// الملفات الأساسية للمنصة والمكتبات الهندسية
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./geo-visual.css",
  "./geo-cf.js",
  "./geo-ui.js",
  "./geo-theme.js",
  "./geo-engines.js",
  "./geo-survey-suite.js",
  "./geo-formal-icons.js",
  "./geo-performance-control.js",
  "./work-devices-tab.js",
  "./light-theme-fix.js",
  "./geodev-ai-excel.js?v=14",
  "./geodev-excel-volumes-takeoff.js?v=1",
  "./geodev-excel-satellite-preview.js?v=1",
  "./geodev-pipe-calculator.js?v=3",
  "./geodev-code-studio.js?v=1",
  "./geodev-android-webview-bridge.js?v=4",
  "./geodev-admin-tools-control.js?v=12",
  "./geodev-offline-mode.js?v=1",
  "https://cdnjs.cloudflare.com/ajax/libs/proj4js/2.9.0/proj4.js",
  "https://cdn.jsdelivr.net/npm/@turf/turf@6.5.0/turf.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
  "https://unpkg.com/lucide@latest",
  "https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"
];

self.addEventListener("install", event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(
        CORE_ASSETS.map(url =>
          fetch(url, { mode: "cors" })
            .then(res => {
              if (res && (res.ok || res.type === "opaque")) {
                return cache.put(url, res);
              }
            })
            .catch(() => {})
        )
      )
    )
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.map(k => {
          if (k !== CACHE_NAME) return caches.delete(k);
        })
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // استثناء طلبات API والذكاء الاصطناعي و Firebase من الكاش
  if (
    url.hostname.includes("firestore.googleapis.com") ||
    url.hostname.includes("identitytoolkit.googleapis.com") ||
    url.hostname.includes("api.groq.com") ||
    url.hostname.includes("openrouter.ai") ||
    url.pathname.startsWith("/admin") ||
    url.pathname.startsWith("/chat")
  ) {
    return;
  }

  // لصفحة HTML الرئيسية: جرب الشبكة أولاً، وإذا انقطع الإنترنت افتح النسخة المخزنة فوراً
  if (req.mode === "navigate" || url.pathname.endsWith("index.html")) {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put("./index.html", copy));
          return res;
        })
        .catch(() => caches.match("./index.html").then(r => r || caches.match("./")))
    );
    return;
  }

  // لباقي الملفات والمكتبات: افتح من الكاش فوراً وحدّث في الخلفية عند توفر الإنترنت
  event.respondWith(
    caches.match(req, { ignoreSearch: false }).then(cached => {
      const networkFetch = fetch(req)
        .then(res => {
          if (res && (res.ok || res.type === "opaque")) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
