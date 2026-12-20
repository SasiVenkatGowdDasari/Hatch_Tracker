import BackLink from "../components/BackLink";
import useReturnState from "../hooks/useReturnState";
import OriginLink from "../components/OriginLink";
import Skeleton from "../components/ui/Skeleton";
import { useEffect, useState } from "react";
import { ArrowLeft, Wallet, ChevronRight, RefreshCw, Eye, EyeOff } from "lucide-react";
import { getPaymentOverview } from "../services/paymentService";
import Modal from "../components/ui/Modal";
import { editBatch } from "../services/businessService";
const money = n => new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR",maximumFractionDigits:2}).format(n);
const months = Array.from({length:12},(_,i)=>new Intl.DateTimeFormat("en-IN",{month:"long",timeZone:"UTC"}).format(new Date(Date.UTC(2020,i,1))));
function useOverview(year,month) {
    const [state,setState]=useState({data:null,error:"",loading:true});
    const [revision,setRevision]=useState(0);
    useEffect(()=>{
        let alive=true, sequence=0;
        async function load(){
            const id=++sequence;
            try { const data=await getPaymentOverview(year,month); if(alive&&id===sequence)setState({data,error:"",loading:false}); }
            catch(e){if(alive&&id===sequence)setState({data:null,error:e.message||"Unable to load payments.",loading:false});}
        }
        void load();
        const timer=setInterval(()=>{if(!document.hidden)void load();},30000);
        const refresh=()=>{if(!document.hidden)void load();};
        document.addEventListener("visibilitychange",refresh);
        return ()=>{alive=false;clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
    },[year,month,revision]);
    return {...state,refresh:()=>setRevision(v=>v+1)};
}
function Metrics({data,full=false,onPending}) {
    const items=[["Eggs in this month’s bills",data.receivedEggs],["Collected this month",money(data.collections)],["Paid against this month’s bills",money(data.paid)],["Pending for this month’s bills",money(data.pending)]];
    if(full)items.push(["Billed this month",money(data.billed)],["Total pending — all time",money(data.outstanding)],["Waived value — this month",money(data.waivedAmount??0)],["Current discounts — this month’s bills",money(data.discounts??0)]);
    return <div className="grid grid-cols-2 gap-2">{items.map(([label,value])=>label==="Total pending — all time"?<button key={label} type="button" onClick={onPending} className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-left"><p className="text-xs text-slate-600">Total pending — all time</p><p className="text-lg font-bold text-emerald-900">{value}</p><p className="text-xs text-emerald-700">View unpaid batches →</p></button>:<div key={label} className="rounded-xl bg-emerald-50 p-3"><p className="text-xs text-slate-600">{label}</p><p className="break-words text-lg font-bold text-emerald-900">{value}</p></div>)}</div>;
}
function Status({state}){return state.error?<p role="alert" className="text-red-700">{state.error} <button onClick={state.refresh} className="underline">Retry</button></p>:<Skeleton/>;}
export function PaymentSummaryCard(){
    const state=useOverview(); const d=state.data;
    const complete=d&&d.overallIncome!=null&&d.outstanding!=null;
    const collected=complete?Number(d.overallIncome):null;
    const pending=complete?Number(d.outstanding):null;
    const billed=complete?collected+pending:null;
    return <section className="profile-payments glass-payment space-y-3" aria-busy={state.loading}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-bold"><Wallet size={19} className="text-brand-700"/>Overall payment overview</h3><span className="text-xs text-slate-600">All time</span></div>
        {complete?<><div className="glass-inset"><p className="text-xs text-slate-600">Overall income (total payable)</p><p className="text-2xl font-bold tabular-nums text-brand-900 break-words">{money(billed)}</p><p className="text-xs text-slate-600">All bills after waivers; not profit or cash received.</p></div><div className="grid grid-cols-2 gap-2">{[["Overall collected",collected],["Overall pending",pending]].map(([label,value])=><div key={label} className="glass-inset"><p className="text-xs text-slate-600">{label}</p><p className={`font-bold tabular-nums break-words ${label==="Overall pending"?"text-amber-800":"text-brand-900"}`}>{money(value)}</p></div>)}</div></>:d?<p className="text-sm text-slate-600">Overall payment totals unavailable.</p>:state.error?<Status state={state}/>:<div role="status" aria-label="Loading payment overview" className="space-y-2"><div className="motion-skeleton h-16 rounded-xl"/><div className="grid grid-cols-2 gap-2"><div className="motion-skeleton h-14 rounded-xl"/><div className="motion-skeleton h-14 rounded-xl"/></div></div>}
        <OriginLink className="glass-action w-full justify-between" to="/profile/payments">View Payment History <ChevronRight size={18}/></OriginLink>
    </section>;
}
function collectionDate(){
    const parts = new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(({type,value})=>[type,value]));
    return `${values.year}-${values.month}-${values.day}`;
}
export default function PaymentHistoryPage(){
    const [period,setPeriod]=useReturnState("period",null),[query,setQuery]=useReturnState("query",""),[filter,setFilter]=useReturnState("filter","ALL"),[mode,setMode]=useReturnState("mode","bills");
    const [visible,setVisible]=useState(false),[pendingOpen,setPendingOpen]=useReturnState("pendingOpen",false),[target,setTarget]=useState(null),[amount,setAmount]=useState(""),[saving,setSaving]=useState(false),[error,setError]=useState("");
    const state=useOverview(period?.year,period?.month); const d=state.data;
    const selected=period||d;
    const currentTarget=target&&(d?.pendingBatches||[]).find(r=>r.batchId===target.batchId);
    const valid=!!currentTarget&&/^\d+$/.test(amount)&&Number.isSafeInteger(Number(amount))&&Number(amount)>0&&Number(amount)<=Number(currentTarget.remainingAmount);
    async function savePayment(e){
        e.preventDefault(); if(!valid||saving)return;
        setSaving(true);setError("");
        try { await editBatch(target.batchId,{action:"COLLECT",date:collectionDate(),count:null,removalConfirmed:false,paymentStatus:null,pricePerEgg:null,amountReceived:Number(amount)});setTarget(null);state.refresh(); }
        catch(e){setError(e.message||"Unable to save payment.");state.refresh();}
        finally{setSaving(false);}
    }

    const matching=d&&selected&&d.year===selected.year&&d.month===selected.month;
    const rows=matching?(mode==="bills"?d.bills:d.collectionRecords).filter(r=>(mode!=="bills"||filter==="ALL"||r.status===filter)&&query.trim().toLowerCase().split(/\s+/).every(word=>[r.name,r.phoneNumber,r.village,r.batchCode].some(v=>String(v??"").toLowerCase().includes(word)))):[];
    return <main className="mx-auto max-w-3xl space-y-4"><div className="flex items-center gap-3"><BackLink fallback="/profile" aria-label="Back to profile"><ArrowLeft/></BackLink><h2 className="text-xl font-bold">Payment History</h2><button className="glass-refresh ml-auto" aria-label="Refresh payments" onClick={state.refresh}><RefreshCw size={20}/></button></div>{d&&<section className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-emerald-800">Total collected — all time</p><button type="button" aria-label={visible?"Hide income":"Show income"} aria-pressed={visible} onClick={()=>setVisible(v=>!v)} className="flex items-center gap-2 rounded-lg border border-emerald-300 px-3 py-2 text-emerald-800">{visible?<EyeOff size={18}/>:<Eye size={18}/>} {visible?"Hide":"Show"}</button></div><p className="mt-2 text-2xl font-bold text-emerald-900">{visible?money(d.overallIncome):"₹ ••••••"}</p><p className="text-xs text-slate-600">Net collections since business started (after refunds)</p></section>}{d&&selected&&<div className="grid grid-cols-2 gap-3"><label>Month<select className="w-full rounded-xl border p-2" value={selected.month} onChange={e=>setPeriod({year:selected.year,month:Number(e.target.value)})}>{months.map((m,i)=><option key={m} value={i+1} disabled={selected.year===d.currentYear&&i+1>d.currentMonth}>{m}</option>)}</select></label><label>Year<select className="w-full rounded-xl border p-2" value={selected.year} onChange={e=>{const year=Number(e.target.value);setPeriod({year,month:year===d.currentYear?Math.min(selected.month,d.currentMonth):selected.month});}}>{Array.from({length:d.currentYear-1899},(_,i)=>d.currentYear-i).map(y=><option key={y}>{y}</option>)}</select></label></div>}{matching?<><Metrics data={d} full onPending={()=>{setPendingOpen(v=>!v);setTarget(null);}}/>{pendingOpen&&<section className="space-y-3 rounded-2xl border border-emerald-200 p-3"><div className="flex justify-between items-center"><h3 className="font-bold">All unpaid batches — all time</h3><button type="button" onClick={()=>setPendingOpen(false)} className="text-emerald-700">Close</button></div>{(d.pendingBatches||[]).map(r=><article key={r.batchId} className="rounded-xl bg-white border border-emerald-200 p-3"><p className="font-bold">{r.name} · {r.phoneNumber}</p><p className="text-sm">{r.batchCode} · {r.receivedDate} · {r.status}</p><p className="text-sm">Bill: {money(r.amount)} · Received: {money(r.receivedAmount)}</p><div className="flex items-center justify-between gap-2 mt-2"><strong className="text-amber-800">Remaining: {money(r.remainingAmount)}</strong><button type="button" onClick={()=>{setTarget(r);setAmount("");setError("");}} className="rounded-xl bg-emerald-700 text-white px-4 py-2">Pay</button></div></article>)}{!d.pendingBatches?.length&&<p>No unpaid batches.</p>}</section>}<p className="text-xs text-slate-600">Paid against this month’s bills includes payments received for those bills, even in another month. Collected this month includes money received this month, less actual refunds, regardless of billing month.</p><div className="flex flex-wrap gap-2">{[["bills","Monthly bills"],["collections","Money collected this month"]].map(([v,label])=><button key={v} aria-pressed={mode===v} onClick={()=>setMode(v)} className={`rounded-xl border px-3 py-2 ${mode===v?"bg-emerald-700 text-white":"bg-white"}`}>{label}</button>)}</div><input aria-label="Search payments" placeholder="Search customer, phone, village or batch" className="w-full rounded-xl border p-3" value={query} onChange={e=>setQuery(e.target.value)}/>{mode==="bills"&&<div className="flex flex-wrap gap-2">{["ALL","PAID","PARTIAL","PENDING","WAIVED"].map(v=><button key={v} aria-pressed={filter===v} onClick={()=>setFilter(v)} className={`rounded-xl border px-3 py-2 ${filter===v?"bg-emerald-700 text-white":"bg-white"}`}>{v}</button>)}</div>}<p className="text-sm">{rows.length} records</p>{rows.map((r,i)=><OriginLink key={`${r.batchId}-${i}`} to={`/customers/${r.customerId}/batches/${r.batchId}`} className="glass-payment block space-y-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-lg font-bold break-words">{r.name}</p><p className="text-sm text-slate-500">{r.village}</p></div><span className={`glass-status ${r.status==="PAID"?"is-paid":"is-pending"}`}>{r.status}</span></div><div className="glass-inset"><p className="text-xs text-slate-600">{mode==="bills"?"Total bill":Number(r.amount)<0?"Refund amount":"Collection amount"}</p><strong className="text-2xl text-emerald-900">{money(r.amount)}</strong><p className="text-xs text-slate-600">{r.status==="WAIVED"?"Free service · ₹0 payable":`${r.eggs} eggs × ${money(r.pricePerEgg)}`}</p>{r.status==="WAIVED"&&<p className="text-sm text-emerald-700">Waived: {money(r.waivedAmount||0)}</p>}{mode==="bills"&&Number(r.discountAmount??0)>0&&<p className="text-sm text-emerald-700">Discount: {money(r.discountAmount)}</p>}</div>{mode==="bills"&&<div className="grid grid-cols-2 gap-2"><div className="glass-inset"><p className="text-xs text-slate-600">Received</p><strong className="text-emerald-800">{money(r.receivedAmount)}</strong></div><div className="glass-inset"><p className="text-xs text-slate-600">Pending</p><strong>{money(r.remainingAmount)}</strong></div></div>}<dl className="grid grid-cols-2 gap-3 text-sm">{[["Phone number",r.phoneNumber],["Received date",r.receivedDate],["Billed date",r.billingDate],["Paid date",r.paidDate],["Batch code",r.batchCode]].map(([label,value])=><div key={label} className="min-w-0"><dt className="text-xs text-slate-500">{label}</dt><dd className="font-medium break-words">{value||"—"}</dd></div>)}</dl><div className="glass-action w-full">View batch details →</div></OriginLink>)}{!rows.length&&<p>No matching payment records.</p>}</>:<Status state={state}/>}<Modal open={!!target} onClose={()=>{if(!saving)setTarget(null);}} closeDisabled={saving} title="Collect payment">{target&&<form onSubmit={savePayment} className="space-y-3"><p className="font-semibold">{target.name} · {target.batchCode}</p><p>Total bill: {money(target.amount)}</p><p>Already received: {money(currentTarget?.receivedAmount??target.receivedAmount)}</p><p className="font-bold text-amber-800">Remaining: {money(currentTarget?.remainingAmount??0)}</p><label className="block">Amount received (₹)<input className="w-full rounded-xl border p-3" inputMode="numeric" type="text" value={amount} onChange={e=>setAmount(e.target.value)} disabled={saving} aria-invalid={amount!==""&&!valid}/></label>{amount!==""&&!valid&&<p role="alert" className="text-red-700">Enter whole rupees between ₹1 and the remaining balance.</p>}{valid&&<p>Remaining after payment: {money(Number(currentTarget.remainingAmount)-Number(amount))}</p>}<button type="button" disabled={saving||!currentTarget} onClick={()=>setAmount(String(currentTarget.remainingAmount))} className="text-emerald-700 underline">Pay full remaining amount</button>{error&&<p role="alert" className="text-red-700">{error}</p>}<button type="submit" disabled={!valid||saving} className="w-full rounded-xl bg-emerald-700 text-white p-3 disabled:opacity-50">{saving?"Saving…":"Save payment"}</button></form>}</Modal></main>;
}

