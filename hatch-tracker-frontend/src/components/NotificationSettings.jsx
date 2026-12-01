import {useEffect,useState} from "react";
import {Bell,Clock,CheckCircle,Smartphone,CalendarClock,Egg,Truck,AlertCircle,Check} from "lucide-react";
import {apiGet} from "../services/api";
import {csrfPost,csrfPut} from "../services/csrfService";
import {connectPush,supported} from "../services/pushAccount";
import Card from "./ui/Card";
import Button from "./ui/Button";
const labels={candling:["Day 10 candling","Check egg development",Egg],hatching:["Day 21 hatching","Record newly hatched chicks",Egg],delivery:["Delivery and clearance","Finish pending deliveries",Truck],overdue:["Include overdue tasks","Keep unfinished tasks visible",AlertCircle]};
export default function NotificationSettings(){
 const [prefs,setPrefs]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[connected,setConnected]=useState(false),[schedule,setSchedule]=useState(null);
 async function fetchSettings(signal) {
    const s = await apiGet("/push/preferences", {signal});

    let connected = false;
    let schedule = s.nextScheduledAt ?? null;

    if (supported()) {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();

        if (sub) {
            const status = await csrfPost(
                "/push/status",
                {endpoint: sub.endpoint},
                {signal}
            );

            connected = status.registered;

            if (connected) {
                schedule = status.nextScheduledAt ?? null;
            }
        }
    }

    return {
        preferences: s.preferences,
        connected,
        schedule
    };
 }

 async function load(signal) {
    const result = await fetchSettings(signal);

    if (signal?.aborted) return;

    setPrefs(result.preferences);
    setConnected(result.connected);
    setSchedule(result.schedule);
 }

 useEffect(() => {
    const ctl = new AbortController();

    fetchSettings(ctl.signal)
        .then(result => {
            if (ctl.signal.aborted) return;

            setPrefs(result.preferences);
            setConnected(result.connected);
            setSchedule(result.schedule);
        })
        .catch(e => {
            if (!ctl.signal.aborted) setMessage(e.message);
        });

    const timer = setInterval(() => {
        if (document.hidden) return;

        fetchSettings(ctl.signal)
            .then(result => {
                if (ctl.signal.aborted) return;

                setConnected(result.connected);
                setSchedule(result.schedule);
            })
            .catch(() => {});
    }, 30000);

    return () => {
        ctl.abort();
        clearInterval(timer);
    };
 }, []);

 async function run(fn){setBusy(true);setMessage("");try{await fn();}catch(e){setMessage(e.message);}finally{setBusy(false);}}
 async function save(next){const result=await csrfPut("/push/preferences",next);setPrefs(result.preferences);setSchedule(result.nextScheduledAt??null);setMessage("Account settings saved on all devices.");if(next.notificationsEnabled&&supported()&&Notification.permission==="granted"){setConnected(await connectPush());await load();}}
 return <Card className="notification-panel space-y-3"><div className="notification-heading"><span className="notification-icon"><Bell size={20}/></span><h3 className="font-bold flex-1 min-w-0">Account notifications</h3>{prefs&&<button type="button" role="switch" aria-label="Account notifications" aria-checked={prefs.notificationsEnabled} disabled={busy} className={`reminder-toggle ${prefs.notificationsEnabled?"is-on":""}`} onClick={()=>run(()=>save({...prefs,notificationsEnabled:!prefs.notificationsEnabled}))}><span className="toggle-knob"/><span className="sr-only">{prefs.notificationsEnabled?"ON":"OFF"}</span></button>}</div>{prefs?<>{prefs.notificationsEnabled&&<><div className="notification-schedule"><p className="flex items-center gap-2 text-sm font-semibold"><CalendarClock size={19}/>Next scheduled reminder (IST)</p><p className="text-xl font-bold mt-2">{!prefs.notificationsEnabled?"Notifications are OFF":schedule?new Date(schedule+"+05:30").toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}):"Connect a device to confirm schedule"}</p><p className="text-xs text-slate-600">Reminders are sent only when matching tasks are pending.</p></div><label className="block font-medium"><Clock size={18} className="inline mr-2"/>Daily reminder time (IST)<input className="notification-time" type="time" value={prefs.reminderTime?.slice(0,5)??""} disabled={busy} onChange={e=>setPrefs({...prefs,reminderTime:e.target.value})}/></label><fieldset className="space-y-2"><legend className="font-semibold mb-2">Reminder categories</legend>{Object.entries(labels).map(([k,[label,description,Icon]])=><label className={`notification-option ${prefs[k]?"selected":""}`} key={k}><span className="notification-icon"><Icon size={20}/></span><span className="flex-1 min-w-0"><strong className="block text-sm">{label}</strong><span className="text-xs text-slate-600">{description}</span></span><input className="sr-only" type="checkbox" checked={prefs[k]} disabled={busy} onChange={e=>setPrefs({...prefs,[k]:e.target.checked})}/><span className="notification-check" aria-hidden="true">{prefs[k]&&<Check size={16}/>}</span></label>)}</fieldset><Button className="w-full" disabled={busy||!prefs.reminderTime} onClick={()=>run(()=>save(prefs))}>Save account preferences</Button><div className="notification-device space-y-3"><p><Smartphone className="inline mr-2" size={18}/>{connected?"Browser connected":"Browser not connected"}</p><p className="text-xs">Use production preview on localhost or trusted HTTPS. Browser permission is required.</p><Button className="w-full" variant="secondary" disabled={busy||!prefs.notificationsEnabled||!supported()} onClick={()=>run(async()=>{if(await Notification.requestPermission()!=="granted")throw Error("Allow notifications in browser settings.");const ok=await connectPush();setConnected(ok);await load();setMessage(ok?"Browser connected.":"Activate the production service worker and check VAPID configuration.");})}>Connect this device</Button><Button className="w-full" variant="secondary" disabled={busy||!connected||!prefs.notificationsEnabled} onClick={()=>run(async()=>{const reg=await navigator.serviceWorker.getRegistration();const sub=await reg?.pushManager.getSubscription();if(!sub)throw Error("Connect this device first.");await csrfPost("/push/test",{endpoint:sub.endpoint});setMessage("Push provider accepted test.");})}>Send test</Button></div></>}</>:<p>Loading account settings…</p>}{message&&<p role="status" className="glass-inset text-sm"><CheckCircle size={16} className="inline mr-2"/>{message}</p>}</Card>;
}
