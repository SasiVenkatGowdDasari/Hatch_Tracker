import {apiGet} from "./api";
import {csrfPost} from "./csrfService";
export const supported=()=>window.isSecureContext&&"Notification" in window&&"serviceWorker" in navigator&&"PushManager" in window;
function decode(s){return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));}
let pending=Promise.resolve();
export function connectPush(signal){const task=pending.catch(()=>{}).then(()=>connect(signal));pending=task;return task;}
async function connect(signal){
 signal?.throwIfAborted();
 if(!supported()||Notification.permission!=="granted")return false;
 const prefs=await apiGet("/push/preferences",{signal});if(!prefs.preferences.notificationsEnabled)return false;
 const reg=await navigator.serviceWorker.getRegistration();if(!reg?.active)return false;
 const key=await apiGet("/push/key",{signal});if(!key.configured)return false;
 signal?.throwIfAborted();
 const subscribe=()=>reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decode(key.publicKey)});
 let sub=await reg.pushManager.getSubscription()||await subscribe();
 const register=async()=>{signal?.throwIfAborted();const json=sub.toJSON();await csrfPost("/push/subscribe",{endpoint:sub.endpoint,p256dh:json.keys.p256dh,auth:json.keys.auth,candling:true,hatching:true,delivery:true,overdue:true},{signal});};
 try{await register();}catch(e){if(e.status!==409)throw e;signal?.throwIfAborted();await sub.unsubscribe();signal?.throwIfAborted();sub=await subscribe();await register();}return true;
}
