import {useState} from "react";
import {candlingAudit} from "../services/businessService";
import {formatDateTimeIST} from "../utils/displayTime";

const field="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3";
export default function CandlingCorrectionForm({batch,busy=false,available,onSave}){
    const [count,setCount]=useState(String(batch.veinedEggs)),[reason,setReason]=useState(""),[confirmed,setConfirmed]=useState(false);
    const [history,setHistory]=useState(null),[loading,setLoading]=useState(false),[historyError,setHistoryError]=useState("");
    const n=Number(count),min=Math.max(0,Number(batch.hatchedChicks??0));
    const validCount=/^\d+$/.test(count)&&Number.isInteger(n)&&n>=min&&n<=batch.totalEggs;
    const adjusts=batch.status==="CANDLED"||(batch.status==="HATCHED"&&!batch.clearedAt);
    const delta=adjusts&&validCount?n-batch.occupiedEggs:0;
    const capacityOk=available==null||delta<=0||delta<=available;
    const valid=validCount&&n!==batch.veinedEggs&&capacityOk&&reason.trim().length>0&&reason.trim().length<=500&&confirmed;
    async function loadHistory(){setLoading(true);setHistoryError("");try{setHistory(await candlingAudit(batch.id));}catch(e){setHistoryError(e.message||"Could not load correction history.");}finally{setLoading(false);}}
    return <form className="space-y-4" onSubmit={e=>{e.preventDefault();if(valid&&!busy)onSave({expectedVeinedEggs:batch.veinedEggs,veinedEggs:n,reason:reason.trim(),confirmed:true});}}>
        <p className="break-words font-semibold">{batch.batchCode}</p>
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-emerald-50 p-3"><div><small>Received eggs</small><p className="text-xl font-bold">{batch.totalEggs}</p></div><div><small>Recorded veined eggs</small><p className="text-xl font-bold">{batch.veinedEggs}</p></div></div>
        <label className="block">Corrected veined eggs<input type="number" min={min} max={batch.totalEggs} step="1" inputMode="numeric" className={field} value={count} required disabled={busy} onChange={e=>{setCount(e.target.value);setConfirmed(false);}}/></label>
        {!validCount&&<p role="alert" className="text-sm text-red-700">Enter a whole egg count from {min} to {batch.totalEggs}.</p>}
        {validCount&&<div className="space-y-1 rounded-xl border border-emerald-100 p-3 text-sm"><p>Non-veined eggs: {batch.totalEggs-n}</p><p>{adjusts?`Occupied slots: ${batch.occupiedEggs} → ${n}`:"Historical correction only — capacity stays unchanged."}</p>{batch.hatchedChicks!=null&&<p>Hatch rate: {n>0?(100*batch.hatchedChicks/n).toFixed(2)+"%":"N/A"}</p>}</div>}
        {!capacityOk&&<p role="alert" className="text-sm text-red-700">Not enough available incubator slots.</p>}
        <label className="block">Correction reason<textarea className={field} maxLength={500} required disabled={busy} value={reason} onChange={e=>setReason(e.target.value)}/></label>
        <p className="text-sm text-slate-600">Received eggs, dates, batch status and payment amounts will not change.</p>
        <label className="flex items-start gap-2"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/>I confirm the corrected physical candling count{adjusts?" and occupied slots":""}.</label>
        <button type="submit" className="w-full rounded-xl bg-emerald-700 p-3 font-semibold text-white disabled:opacity-50" disabled={!valid||busy}>{busy?"Saving…":"Save veined egg correction"}</button>
        <button type="button" className="glass-action" disabled={loading||busy} onClick={loadHistory}>{loading?"Loading…":"View candling correction history"}</button>
        {historyError&&<p role="alert" className="text-red-700">{historyError}</p>}
        {history!==null&&<section aria-label="Candling correction history" className="space-y-2">{history.length===0?<p>No corrections recorded.</p>:history.map(item=><article key={item.audit_id} className="rounded-xl border border-emerald-100 p-3 text-sm"><p className="font-bold">{item.old_veined_eggs} → {item.new_veined_eggs} veined eggs</p><p>Admin ID: {item.actor_admin_id}</p><p className="break-words">{item.reason}</p><p className="text-xs text-slate-500">{formatDateTimeIST(item.occurred_at)}</p></article>)}</section>}
    </form>;
}
