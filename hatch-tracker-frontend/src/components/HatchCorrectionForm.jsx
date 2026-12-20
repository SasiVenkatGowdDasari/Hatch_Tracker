import {useState} from "react";
import {hatchAudit} from "../services/businessService";
import {formatDateTimeIST} from "../utils/displayTime";
const field="w-full rounded-xl border border-slate-300 bg-white p-3";
function countFrom(state){try{return (typeof state==="string"?JSON.parse(state):state)?.hatchedChicks??"—";}catch{return "—";}}
export default function HatchCorrectionForm({batch,busy=false,onSave}){
    const [count,setCount]=useState(String(batch.hatchedChicks)),[reason,setReason]=useState(""),[confirmed,setConfirmed]=useState(false),[history,setHistory]=useState(null),[error,setError]=useState("");
    const min=Number(batch.deliveredChicks??0),max=Number(batch.veinedEggs??0),n=Number(count);
    const validCount=/^\d+$/.test(count)&&n>=min&&n<=max;
    const valid=validCount&&n!==Number(batch.hatchedChicks)&&reason.trim().length>0&&reason.trim().length<=500&&confirmed;
    return <form className="space-y-3" onSubmit={e=>{e.preventDefault();if(valid&&!busy)onSave({expectedHatchedChicks:batch.hatchedChicks,hatchedChicks:n,reason:reason.trim(),confirmed:true});}}>
        <p className="font-semibold">{batch.batchCode}</p><p>Veined eggs: {max} · Recorded hatch: {batch.hatchedChicks} · Delivered: {min}</p>
        <label className="block">Corrected hatched chicks<input className={field} type="number" min={min} max={max} step="1" value={count} required disabled={busy} onChange={e=>{setCount(e.target.value);setConfirmed(false);}}/></label>
        {!validCount&&<p role="alert" className="text-red-700">Enter a whole number between {min} and {max}.</p>}
        {validCount&&<p>Hatch rate: {max>0?(100*n/max).toFixed(2)+"%":"N/A"}</p>}
        <p className="text-sm text-slate-600">Payments, dates, delivered chicks and occupied slots stay unchanged. Corrected public results require approval again.</p>
        <label className="block">Reason<textarea className={field} maxLength={500} value={reason} required disabled={busy} onChange={e=>{setReason(e.target.value);setConfirmed(false);}}/></label>
        <label className="flex gap-2"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/>I confirm the corrected hatch count.</label>
        <button className="rounded-xl bg-emerald-700 p-3 font-semibold text-white disabled:opacity-50" disabled={!valid||busy}>{busy?"Saving…":"Save hatch correction"}</button>
        <button type="button" className="glass-action" disabled={busy} onClick={async()=>{try{setError("");setHistory(await hatchAudit(batch.id));}catch(e){setError(e.message);}}}>View hatch correction history</button>
        {error&&<p role="alert">{error}</p>}{history&&<section aria-label="Hatch correction history" className="space-y-2">{history.length===0?<p>No corrections recorded.</p>:history.map(a=><article className="rounded-xl border p-3" key={a.audit_id}><p>{countFrom(a.before_state)} → {countFrom(a.after_state)} chicks</p><p>{a.reason}</p><p className="text-xs">Admin #{a.actor_admin_id} · {formatDateTimeIST(a.occurred_at)}</p></article>)}</section>}
    </form>;
}
