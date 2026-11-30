// Capture the browser event before React mounts; retain it across route changes.
let promptEvent = null;
const listeners = new Set();
const media = window.matchMedia("(display-mode: standalone)");
let installed = false;
let snapshot;
function publish() {
    snapshot = { standalone: installed || media.matches || navigator.standalone === true, available: !!promptEvent, secure: window.isSecureContext };
    listeners.forEach(fn => fn());
}
window.addEventListener("beforeinstallprompt", event => { event.preventDefault(); promptEvent = event; publish(); });
window.addEventListener("appinstalled", () => { installed = true; promptEvent = null; publish(); });
media.addEventListener?.("change", publish);
publish();
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function getSnapshot() { return snapshot; }
export async function requestInstall() {
    const event = promptEvent;
    if (!event) return "unavailable";
    promptEvent = null;
    publish();
    await event.prompt();
    return (await event.userChoice).outcome;
}
