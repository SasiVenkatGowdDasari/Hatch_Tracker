/* Cache only the generic offline screen, never customer or API data. */
const CACHE = "hatch-tracker-offline-v1";
self.addEventListener("install", event => {
    event.waitUntil(caches.open(CACHE).then(cache => cache.add("/offline.html")));
});
self.addEventListener("activate", event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("hatch-tracker-offline-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
    if (event.request.mode !== "navigate" || event.request.method !== "GET" || new URL(event.request.url).pathname.startsWith("/api/")) return;
    event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then(cache => cache.match("/offline.html"))));
});

self.addEventListener("push", event => {
 let data; try { data=event.data.json(); } catch { return; }
 event.waitUntil(self.registration.showNotification(String(data.title || "Hatch Tracker"), {body:String(data.body || "Open the app for details"),icon:"/icons/icon-192.png",tag:"hatch-push"}));
});
self.addEventListener("notificationclick", event => { event.notification.close(); event.waitUntil(self.clients.openWindow("/dashboard")); });
