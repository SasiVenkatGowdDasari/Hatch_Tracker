import { useState, useSyncExternalStore } from "react";
import { Download, Smartphone } from "lucide-react";
import Modal from "./ui/Modal";
import { subscribe, getSnapshot, requestInstall } from "../pwa/installStore";
export default function InstallApp({ profile = false }) {
    const state = useSyncExternalStore(subscribe, getSnapshot);
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    if (state.standalone) return profile ? <p className="text-sm text-emerald-800">You are using the installed app.</p> : null;
    async function install() {
        setBusy(true); setMessage("");
        try {
            const result = await requestInstall();
            if (result === "accepted") { setOpen(false); }
            else setMessage(result === "dismissed" ? "Installation cancelled. You can also use your browser menu." : "Use your browser menu to install.");
        } catch { setMessage("The browser could not open installation. Use the manual steps below."); }
        finally { setBusy(false); }
    }
    return <>
        <button type="button" className="glass-action" onClick={() => { setMessage(""); setOpen(true); }}><Download size={18}/> Install App</button>
        <Modal open={open} onClose={() => setOpen(false)} title="Install Hatch Tracker" closeDisabled={busy}>
            <div className="space-y-4">
                <div className="rounded-2xl bg-emerald-50 p-4 flex items-center gap-4"><img src="/icons/icon-192.png" alt="" className="size-16 rounded-xl"/><div><h3 className="font-bold text-emerald-950">Hatch Tracker</h3><p className="text-sm text-slate-600">Open directly from your home screen.</p></div></div>
                {!state.secure ? <p className="text-sm text-amber-800">Installation requires a trusted HTTPS connection or localhost. Open the HTTPS address first.</p> : <>
                    {state.available && <button type="button" disabled={busy} onClick={install} className="glass-action w-full"><Smartphone size={18}/>{busy ? "Opening installer…" : "Install now"}</button>}
                    <div className="rounded-xl border border-emerald-100 p-3 text-sm space-y-2"><p className="font-semibold">Install manually</p><p>Android Chrome: open the three-dot menu, then Install app or Add to Home screen.</p><p>iPhone Safari: tap Share, then Add to Home Screen.</p><p>Desktop Chrome or Edge: use the installation icon or browser menu if offered.</p><p className="text-slate-500">If no option appears, your browser may not support installation or the app may already be installed.</p></div>
                </>}
                {message && <p role="status" className="text-sm text-slate-600">{message}</p>}
            </div>
        </Modal>
    </>;
}
