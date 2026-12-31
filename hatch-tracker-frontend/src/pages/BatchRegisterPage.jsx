import BatchDayBadge from "../components/BatchDayBadge";
import { useBusinessDate, batchFinished, batchStatusLabel, hatchingStopped } from "../utils/incubationDay";
import BackLink from "../components/BackLink";
import useReturnState from "../hooks/useReturnState";
import OriginLink from "../components/OriginLink";
import { useEffect, useState } from "react";
import { useSearchParams, useLocation } from "react-router-dom";
import { ArrowLeft, RefreshCw, Layers } from "lucide-react";
import { listBatches } from "../services/businessService";
import Skeleton from "../components/ui/Skeleton";
const money = value => value == null ? "—" : new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(value));
const fmt = d => d ? d.split("-").reverse().join("/") : "—";
export default function BatchRegisterPage(){
 const location=useLocation();
 const businessDate=useBusinessDate();
 const [params,setParams]=useSearchParams();
 const delivered=params.get("status")==="delivered";
 const [rows,setRows]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(true),[revision,setRevision]=useState(0),[query,setQuery]=useReturnState("query","");
 useEffect(()=>{let alive=true,running=false; async function load(){if(running)return;running=true;setBusy(true);try{const result=await listBatches();if(alive){setRows(result);setError("");}}catch(e){if(alive)setError(e.message||"Unable to load batches.");}finally{running=false;if(alive)setBusy(false);}} load();const timer=setInterval(()=>{if(!document.hidden)load();},30000);const visible=()=>{if(!document.hidden)load();};document.addEventListener("visibilitychange",visible);return()=>{alive=false;clearInterval(timer);document.removeEventListener("visibilitychange",visible);};},[revision]);
 const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
 const shown=(rows||[]).filter(b=>batchFinished(b)===delivered && words.every(w=>[b.customer.name,b.customer.firstName,b.customer.lastName,b.customer.phoneNumber,b.customer.alternativePhoneNumber,b.customer.village,b.batchCode].join(" ").toLowerCase().includes(w))).sort((a,b)=>delivered?(b.deliveryDate||"").localeCompare(a.deliveryDate||"")||b.id-a.id:(a.scheduledHatchingDate||"9999").localeCompare(b.scheduledHatchingDate||"9999")||a.id-b.id);
 return <main className="mx-auto max-w-6xl space-y-4 min-w-0"><BackLink fallback="/profile" className="glass-action inline-flex items-center gap-2"><ArrowLeft size={18}/> Profile</BackLink><div className="flex items-center justify-between gap-3"><h2 className="text-2xl font-bold">Batch register</h2><button className="glass-refresh" aria-label="Refresh batches" disabled={busy} onClick={()=>setRevision(v=>v+1)}><RefreshCw size={20} className={busy?"motion-spin":""}/></button></div>
 <div className="grid grid-cols-2 gap-2 rounded-2xl bg-emerald-50 p-2">{[false,true].map(v=><button key={String(v)} aria-pressed={delivered===v} onClick={()=>setParams(v?{status:"delivered"}:{},{replace:true,state:location.state})} className={`rounded-xl px-3 py-3 font-semibold ${delivered===v?"bg-emerald-700 text-white":"text-emerald-800"}`}>{v?"Completed":"Active"}</button>)}</div>
 <input className="w-full rounded-xl border border-slate-200 bg-white p-3" aria-label="Search batches" placeholder="Search name, village, mobile or batch" value={query} onChange={e=>setQuery(e.target.value)}/>
 <p className="text-sm text-slate-600">{delivered?"Completed and delivered batches":"Earliest scheduled hatch / delivery first; waiting batches last"}</p>
 {error&&<div role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{error} <button className="underline" onClick={()=>setRevision(v=>v+1)}>Retry</button></div>}
 {!rows&&!error&&<Skeleton count={5} wide/>}
 {rows&&<><p className="text-sm font-semibold">{shown.length} batches · Total billed: {money(shown.reduce((sum,b)=>sum+Number(b.totalAmount??0),0))}</p>{!shown.length?<div className="rounded-2xl border border-emerald-100 bg-white p-6 text-center"><Layers className="mx-auto mb-2 text-emerald-700"/>No matching batches.</div>:<div className="overflow-x-auto rounded-2xl border border-emerald-100 bg-white shadow-sm" tabIndex={0} role="region" aria-label="Batch table, scroll horizontally on small screens"><table className="w-full text-left text-sm"><thead className="bg-emerald-50 text-emerald-900"><tr>{["Customer / batch","Eggs","Incubation start","Scheduled end",...(delivered?["Delivered date"]:[]),"Total amount","Payment","Village"].map(h=><th key={h} scope="col" className="whitespace-nowrap p-3">{h}</th>)}</tr></thead><tbody>{shown.map(b=><tr key={b.id} className="border-t border-slate-100 hover:bg-emerald-50/50"><td className="p-3"><OriginLink className="font-semibold text-emerald-800 underline" to={`/customers/${b.customer.id}/batches/${b.id}`}>{b.customer.name}</OriginLink><p className="whitespace-nowrap text-xs text-slate-500">{b.batchCode}</p><p className="text-xs text-slate-500">{batchStatusLabel(b,businessDate)}</p><BatchDayBadge batch={b} date={businessDate}/></td><td className="p-3 tabular-nums">{b.totalEggs}</td><td className="whitespace-nowrap p-3">{fmt(b.incubationStartDate)}</td><td className="whitespace-nowrap p-3">{fmt(hatchingStopped(b)?null:b.scheduledHatchingDate)}</td>{delivered&&<td className="whitespace-nowrap p-3">{fmt(b.deliveryDate)}</td>}<td className="whitespace-nowrap p-3 font-semibold tabular-nums">{money(b.totalAmount)}</td><td className="p-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${b.paymentStatus==="PAID"?"bg-emerald-50 text-emerald-800":"bg-amber-50 text-amber-800"}`}>{b.paymentStatus||"—"}</span></td><td className="p-3">{b.customer.village}</td></tr>)}</tbody></table></div>}</>}
 </main>;
}

