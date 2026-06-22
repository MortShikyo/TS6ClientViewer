const cacheVersion = 4;
const currentCacheKey = `v${cacheVersion}`;

const precacheResources = [
    "/",
    "/style.css",
    "/js/PreloadedElements.js",
    "/js/interface/Interface.js",
    "/js/ts/Handler.js",
    "/js/ts/Channel.js",
    "/js/ts/Client.js",
    "/js/ts/Server.js",
    "/js/ts/remote_app/RemoteAppConnection.js",
    "/js/viewer/Viewer.js",
    "/js/viewer/View.js",
    "/js/viewer/ChannelView.js",
    "/js/viewer/ClientView.js",
    "/js/viewer/ServerView.js",
    "/resources/font/roboto/font-family.css",
    "/resources/font/roboto/Roboto-Regular.ttf",
    "/resources/img/audio_input.svg",
    "/resources/img/client_status/audio_input_muted_hardware.svg",
    "/resources/img/client_status/audio_input_muted_local.svg",
    "/resources/img/client_status/audio_input_muted.svg",
    "/resources/img/client_status/audio_output_muted.svg",
    "/resources/img/client_status/away_and_sound_muted.svg",
    "/resources/img/client_status/away.svg",
];

self.addEventListener("install", function(event) {
    event.waitUntil(addPrecacheResources());
    self.skipWaiting();
});

self.addEventListener("activate", function(event) {
    event.waitUntil(deleteOldCaches());
    clients.claim();
});

self.addEventListener("fetch", function(event) {
    const url = new URL(event.request.url);
    // Always fetch fresh for dynamic data and the main script
    if(url.pathname.startsWith("/config/") || url.pathname.startsWith("/avatars/") || url.pathname.startsWith("/save-") || url.pathname === "/js/Main.js") {
        event.respondWith(fromNetwork(event.request));
        return;
    }
    event.respondWith(fromCacheFirst(event.request));
});

async function addPrecacheResources() {
    const cache = await caches.open(currentCacheKey);
    for(const resource of precacheResources) {
        try {
            const cached = await cache.match(resource);
            if(cached) continue;
            await cache.add(new Request(resource, {cache: "no-store"}));
        } catch(err) {
            // skip
        }
    }
}

async function fromCacheFirst(request) {
    try {
        const cached = await caches.match(request);
        if(cached) return cached;
        const fetchResponse = await fetch(request, {cache: "no-store"});
        addToCache(request, fetchResponse.clone());
        return fetchResponse;
    } catch(error) {
        return new Response("Network Error", {
            status: 408,
            headers: {"Content-Type": "text/plain"},
        });
    }
}

async function fromNetwork(request) {
    try {
        return await fetch(request, {cache: "no-store"});
    } catch(error) {
        const cached = await caches.match(request);
        if(cached) return cached;
        return new Response("Network Error", {
            status: 408,
            headers: {"Content-Type": "text/plain"},
        });
    }
}

async function addToCache(request, response) {
    const cache = await caches.open(currentCacheKey);
    cache.put(request, response);
}

async function deleteOldCaches() {
    const keys = await caches.keys();
    const cachesToDelete = keys.filter(function(key) {
        return key !== currentCacheKey;
    });
    await Promise.all(cachesToDelete.map(deleteCache));
}

async function deleteCache(key) {
    await caches.delete(key);
}
