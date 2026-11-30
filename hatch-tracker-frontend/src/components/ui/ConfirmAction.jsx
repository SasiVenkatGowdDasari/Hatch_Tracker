import {useEffect,useRef,useId} from "react";
import {AlertTriangle} from "lucide-react";
export default function ConfirmAction({request,onCancel,onAccept}){
 const ref=useRef(null),id=useId();
 useEffect(()=>{const d=ref.current;if(request&&!d.open)d.showModal();else if(!request&&d.open)d.close();return()=>{if(d.open)d.close();};},[request]);
 return <dialog ref={ref} aria-labelledby={id} onCancel={e=>{e.preventDefault();e.stopPropagation();onCancel();}} onClick={e=>{e.stopPropagation();if(e.target===ref.current)onCancel();}} className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-emerald-100 bg-white p-5 shadow-xl backdrop:bg-slate-950/50">
 {request&&<div className="space-y-4"><div className="inline-flex rounded-full bg-amber-50 p-3 text-amber-700"><AlertTriangle size={24}/></div><h2 id={id} className="text-xl font-bold">{request.title}</h2><p className="text-sm text-slate-600">{request.message}</p><div className="grid gap-2"><button type="button" autoFocus className="glass-action w-full" onClick={onCancel}>{request.cancel||"Cancel"}</button><button type="button" className={request.danger?"rounded-xl border border-red-200 bg-red-50 p-3 font-semibold text-red-700":"glass-primary w-full"} onClick={onAccept}>{request.label||"Confirm"}</button></div></div>}
 </dialog>;
}
