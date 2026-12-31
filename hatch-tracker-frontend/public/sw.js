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

// Native notification appearance and action availability depend on the OS/browser.
const reminderLabels = {
    CANDLE: { title: "🥚 Day 10 Candling | 10వ రోజు గుడ్ల పరీక్ష", unit: "eggs / గుడ్లు" },
    PLACE_DOWN: { title: "Day 19: Place veined eggs down | 19వ రోజు ఎదిగిన గుడ్లను కింద పెట్టండి", unit: "veined eggs / ఎదిగిన గుడ్లు" },
    HATCH: { title: "🐣 Day 19+ Hatching | 19వ రోజు నుంచి పిల్లలు పొదగడం", unit: "veined eggs / ఎదిగిన గుడ్లు" },
    DELIVERY: { title: "🚚 Delivery & Clearance | అప్పగింత & ఖాళీ చేయడం", unit: "chicks / పిల్లలు" },
};
const timingLabels = {
    TODAY: "Today / నేడు",
    OVERDUE: "Overdue / గడువు దాటింది",
    UPCOMING: "Upcoming / త్వరలో",
};
const deliveryLabels = {
    CLEAR: "Clear incubator / ఇంక్యుబేటర్ ఖాళీ చేయండి",
    DELIVER: "Deliver / అప్పగించండి",
};
function displayDate(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
    return match ? `${match[3]}-${match[2]}-${match[1]}` : String(iso);
}
function notificationOptions(body, tag) {
    return {
        body, tag, icon: "/icons/venkat-192.png",
        actions: [
            { action: "open", title: "Open / తెరవండి" },
            { action: "dismiss", title: "Dismiss / మూసివేయండి" },
        ],
    };
}
function categoryNotification(group) {
    const label = reminderLabels[group.kind];
    if (!label || !Array.isArray(group.rows) || !Number.isInteger(group.count) || group.count <= 0) return null;
    const lines = [`${group.count} ${group.count === 1 ? "batch / బ్యాచ్" : "batches / బ్యాచ్‌లు"}${group.overdue > 0 ? ` · ${group.overdue} overdue / గడువు దాటినవి` : ""}`];
    for (const row of group.rows) {
        if (!Array.isArray(row) || row.length !== 5) continue;
        const [code, date, count, timing, action] = row;
        lines.push(`${code} · ${count} ${label.unit}`);
        lines.push(`Due / గడువు: ${displayDate(date)} · ${timingLabels[timing] || timing}`);
        if (group.kind === "DELIVERY" && deliveryLabels[action]) lines.push(deliveryLabels[action]);
    }
    const remaining = Math.max(0, group.count - group.rows.length);
    if (remaining) lines.push(`+${remaining} more / మరిన్ని: ${remaining} · Open dashboard / డ్యాష్‌బోర్డ్ తెరవండి`);
    return { title: label.title, options: notificationOptions(lines.join("\n"), `hatch-reminder-${group.kind.toLowerCase()}`) };
}

self.addEventListener("push", event => {
    let data;
    try { data = event.data.json(); } catch { return; }
    if (!data || typeof data !== "object") return;
    const notices = Array.isArray(data.groups) ? data.groups.map(categoryNotification).filter(Boolean) : [];
    if (!notices.length) {
        // Compatible with old backend payloads and test notifications.
        notices.push({
            title: String(data.title || "HatchTracker"),
            options: notificationOptions(String(data.body || "Open the app for details"), data.kind === "test" ? "hatch-push-test" : "hatch-push"),
        });
    }
    event.waitUntil(Promise.all(notices.map(n => self.registration.showNotification(n.title, n.options))));
});
self.addEventListener("notificationclick", event => {
    event.notification.close();
    if (event.action === "dismiss") return;
    event.waitUntil((async () => {
        const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        const target = new URL("/dashboard", self.location.origin).href;
        const existing = windows.find(client => client.url === target);
        if (existing) return existing.focus();
        // Do not discard unsaved work in another screen by navigating it away.
        return self.clients.openWindow(target);
    })());
});

