/* =====================================================================
   sabanefebenzil.dev — PWA Service Worker (sw.js)
   - HTML / JS / CSS / data.js / news.json : Network-First (çevrimdışı önbellek)
   - Görseller                             : Stale-While-Revalidate
   - Çevrimdışıyken 40 Hadis, ADB/Winget, hesaplayıcılar & oyun kabuğu çalışır
   ===================================================================== */

const CACHE_VERSION = "seb-pwa-v1";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const IMAGE_CACHE = `${CACHE_VERSION}-images`;

const CORE_ASSETS = [
    "./",
    "./index.html",
    "./style.css",
    "./lab.css",
    "./data.js",
    "./ui-shell.js",
    "./app.js",
    "./news.js",
    "./lab.js",
    "./news.json",
    "./manifest.json",
    "./blog.html",
    "./games.html",
    "./tools.html",
    "./news.html",
    "./now.html",
    "./cv.html"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(STATIC_CACHE).then(cache =>
            Promise.all(
                CORE_ASSETS.map(url =>
                    cache.add(new Request(url, { cache: "reload" })).catch(() => {})
                )
            )
        )
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys
                    .filter(k => k !== STATIC_CACHE && k !== IMAGE_CACHE)
                    .map(k => caches.delete(k))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener("message", event => {
    if (event.data && event.data.type === "SKIP_WAITING") {
        self.skipWaiting();
    }
});

function isImageRequest(request, url) {
    if (request.destination === "image") return true;
    return /\.(png|jpe?g|webp|gif|svg|ico|avif)$/i.test(url.pathname);
}

function isNetworkFirstAsset(request, url) {
    if (request.mode === "navigate") return true;
    return /\.(html?|js|css|json|xml)$/i.test(url.pathname) || url.pathname.endsWith("/");
}

async function networkFirst(request) {
    const cache = await caches.open(STATIC_CACHE);
    try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok && fresh.type === "basic") {
            cache.put(request, fresh.clone()).catch(() => {});
        }
        return fresh;
    } catch {
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;
        if (request.mode === "navigate") {
            const fallback = await cache.match("./index.html", { ignoreSearch: true });
            if (fallback) return fallback;
        }
        return new Response("Çevrimdışı — önbellekte bulunamadı.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
    }
}

async function staleWhileRevalidate(request) {
    const cache = await caches.open(IMAGE_CACHE);
    const cached = await cache.match(request, { ignoreSearch: true });
    const fetchPromise = fetch(request)
        .then(res => {
            if (res && res.ok && (res.type === "basic" || res.type === "cors")) {
                cache.put(request, res.clone()).catch(() => {});
            }
            return res;
        })
        .catch(() => null);

    if (cached) return cached;
    const net = await fetchPromise;
    return net || new Response("", { status: 504 });
}

self.addEventListener("fetch", event => {
    const { request } = event;
    if (request.method !== "GET") return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    if (isImageRequest(request, url)) {
        event.respondWith(staleWhileRevalidate(request));
        return;
    }

    if (isNetworkFirstAsset(request, url)) {
        event.respondWith(networkFirst(request));
    }
});
