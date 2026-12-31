import OriginLink from "../components/OriginLink";
import Skeleton from "../components/ui/Skeleton";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Egg, Users, Layers, CalendarDays, RefreshCw, Truck, Clock, Flashlight, UserRound, ArrowRight } from "lucide-react";

import { getDashboard } from "../services/businessService";

const labels={CANDLE:"Day 10 — Candling",PLACE_DOWN:"Day 19 — Place veined eggs down",HATCH:"Day 19+ — Hatching",CLEAR:"Confirm physical clearance",DELIVER:"Deliver chicks"};
const units={CANDLE:"eggs",PLACE_DOWN:"veined eggs",HATCH:"veined eggs",CLEAR:"hatched chicks",DELIVER:"chicks"};
const reminderColors={
 CANDLE:["border-amber-300 bg-amber-50","bg-amber-100 text-amber-900","border-amber-200 bg-amber-100 text-amber-900 group-hover:bg-amber-200"],
 PLACE_DOWN:["border-teal-300 bg-teal-50","bg-teal-100 text-teal-900","border-teal-200 bg-teal-100 text-teal-900 group-hover:bg-teal-200"],
 HATCH:["border-sky-300 bg-sky-50","bg-sky-100 text-sky-900","border-sky-200 bg-sky-100 text-sky-900 group-hover:bg-sky-200"],
 CLEAR:["border-violet-300 bg-violet-50","bg-violet-100 text-violet-900","border-violet-200 bg-violet-100 text-violet-900 group-hover:bg-violet-200"],
 DELIVER:["border-violet-300 bg-violet-50","bg-violet-100 text-violet-900","border-violet-200 bg-violet-100 text-violet-900 group-hover:bg-violet-200"]
};
const panel="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm";
export default function DashboardPage(){

 const [params]=useSearchParams();
 const filter=params.get("tasks");
 const views={active:"Active batches",candling:"Candling due",hatching:"Hatching due",delivery:"Pending deliveries",overdue:"Overdue tasks"};
 const view=Object.hasOwn(views,filter)?filter:null;
 const [data,setData]=useState(null),[error,setError]=useState(""),[revision,setRevision]=useState(0),[loading,setLoading]=useState(true);
 useEffect(()=>{
   let active=true, running=false;
   async function load(){if(running)return;running=true;if(active)setLoading(true);try{const result=await getDashboard();if(active){setData(result);setError("");}}catch(e){if(active)setError(e.message||"Dashboard unavailable.");}finally{running=false;if(active)setLoading(false);}}
   void load();
   const timer=setInterval(()=>{if(document.visibilityState!=="hidden")void load();},30000);
   const visible=()=>{if(document.visibilityState!=="hidden")void load();};
   document.addEventListener("visibilitychange",visible);
   return()=>{active=false;clearInterval(timer);document.removeEventListener("visibilitychange",visible);};
 },[revision]);
 const reminders=data?.reminders??[];
 const due=reminders.filter(r=>r.timing!=="UPCOMING");
 const metrics=[["Total customers",data?.totalCustomers,Users],["Active batches",data?.activeBatches,Layers],["Candling due",due.filter(r=>r.action==="CANDLE").length,Flashlight],["Hatching due",due.filter(r=>r.action==="HATCH").length,Egg],["Pending deliveries",reminders.filter(r=>["CLEAR","DELIVER"].includes(r.action)).length,Truck],["Overdue tasks",due.filter(r=>r.timing==="OVERDUE").length,Clock]];
 const visibleReminders=reminders.filter(r=>!view|| (view==="active"?["CANDLE","PLACE_DOWN","HATCH"].includes(r.action):view==="candling"?r.action==="CANDLE"&&r.timing!=="UPCOMING":view==="hatching"?r.action==="HATCH"&&r.timing!=="UPCOMING":view==="delivery"?["CLEAR","DELIVER"].includes(r.action):r.timing==="OVERDUE"));
 const destinations=["/customers","/profile/batches","/dashboard?tasks=candling","/dashboard?tasks=hatching","/dashboard?tasks=delivery","/dashboard?tasks=overdue"];
 useEffect(()=>{window.scrollTo(0,0);},[view]);
 return <main className="mx-auto max-w-5xl space-y-5">
  {view&&<Link to="/dashboard" className="glass-action inline-flex">← Dashboard</Link>}<h2 className="text-2xl font-bold">{view?views[view]:"Welcome"}</h2>
  <div className="flex items-center justify-between gap-2"><p className="text-sm text-slate-600">{data?.today||"Loading business date…"} · IST</p><button className="glass-refresh" aria-label="Refresh dashboard" title="Refresh" disabled={loading} aria-busy={loading} onClick={()=>setRevision(v=>v+1)}><RefreshCw size={20} className={loading?"motion-spin":""}/></button></div>
  {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{error} {data?"Showing last successful snapshot.":"Use Refresh to retry."}</p>}
  {!data&&!error&&<Skeleton count={6} wide/>}
  {data&&<>{!view&&<><section className="rounded-3xl bg-emerald-900 p-5 text-white shadow-sm"><h3 className="font-semibold">Incubator Capacity</h3><p className="mt-3 text-3xl font-bold">{data.capacity.occupied.toLocaleString()} / {data.capacity.maximum.toLocaleString()}</p><div className="capacity-track" role="progressbar" aria-label="Occupied incubator slots" aria-valuemin={0} aria-valuemax={data.capacity.maximum} aria-valuenow={data.capacity.occupied}><div className="capacity-fill" data-empty={data.capacity.occupied===0} style={{width:`${100*data.capacity.occupied/data.capacity.maximum}%`}}/></div><div className="mt-4 flex justify-between gap-2 text-sm"><span>{(100*data.capacity.occupied/data.capacity.maximum).toFixed(1)}% occupied</span><strong>{data.capacity.available} available</strong></div></section>
  <section className="grid grid-cols-2 gap-3 md:grid-cols-3">{metrics.map(([label,value,Icon],i)=><OriginLink to={destinations[i]} className={`${panel} block min-w-0 transition hover:border-emerald-300 hover:shadow-md active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-emerald-600 motion-reduce:transition-none`} key={label}><Icon className="text-emerald-700" size={22}/><p className="mt-2 text-2xl font-bold">{value}</p><p className="text-sm text-slate-600">{label}</p><ArrowRight size={16} className="mt-2 text-emerald-700" aria-hidden="true"/></OriginLink>)}</section>
  <section className={panel}><h3 className="font-bold">Incubation Batches</h3><p className="my-2 text-sm">{data.pendingStart} batches waiting to start incubation.</p><div className="flex flex-wrap gap-3"><OriginLink className="rounded-xl bg-emerald-700 px-4 py-3 text-white" to="/customers">Manage customers</OriginLink>{data.capacity.available>0&&<OriginLink className="rounded-xl border border-emerald-300 px-4 py-3 text-emerald-800" to="/customers/new">Add new customer</OriginLink>}</div></section></>}
  {view&&visibleReminders.length===0&&<p className={panel}>No {views[view].toLowerCase()} at the moment.</p>}
  {[["Overdue Reminders","OVERDUE"],["Today's Reminders","TODAY"],["Upcoming Reminders","UPCOMING"]].map(([heading,timing])=>{
    const tasks=visibleReminders.filter(r=>r.timing===timing);
    if(view&&!tasks.length)return null;
    return <section className={panel} key={timing}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-bold"><CalendarDays size={20} className="text-emerald-700"/>{heading}</h3><span className={`rounded-full px-3 py-1 text-xs font-semibold ${timing==="OVERDUE"&&tasks.length?"bg-red-50 text-red-700":"bg-emerald-50 text-emerald-800"}`}>{tasks.length} tasks</span></div>
      {!tasks.length&&<p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">No {timing==="TODAY"?"tasks due today":timing.toLowerCase()+" tasks"}.</p>}
      <div className="grid gap-3 md:grid-cols-2">{tasks.map(r=>{
        const Icon=({CANDLE:Flashlight,PLACE_DOWN:Layers,HATCH:Egg,CLEAR:Layers,DELIVER:Truck})[r.action]||CalendarDays;
        const [surface,accent,cta]=reminderColors[r.action]??reminderColors.HATCH;
        const late=Math.max(0,Math.round((Date.parse(data.today)-Date.parse(r.dueDate))/86400000));
        const date=new Date(r.dueDate+"T00:00:00Z").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
        return <OriginLink key={`${r.batchId}-${r.action}`} to={`/customers/${r.customer.id}/batches/${r.batchId}?action=${r.action}`} className={`group block min-w-0 rounded-2xl border-l-4 border p-3 shadow-sm transition duration-200 hover:shadow-md focus-visible:outline-2 focus-visible:outline-emerald-600 active:scale-[0.99] motion-reduce:transition-none ${surface}`}>
          <div className="flex items-start gap-3"><span className={`shrink-0 rounded-xl p-3 ${accent}`}><Icon size={20}/></span><div className="min-w-0 flex-1"><strong className="block text-sm text-slate-900">{labels[r.action]}</strong><p className="mt-1 text-xs text-slate-600">Due {date}</p>{timing==="OVERDUE"&&<span className="mt-1 inline-block rounded-full bg-red-50 px-2 py-1 text-xs font-medium text-red-700">{Number.isFinite(late)&&late>0?`${late} days late`:"Overdue"}</span>}</div></div>
          <div className="my-3 flex items-center gap-2 border-y border-slate-200 py-3"><UserRound size={20} className="shrink-0 text-emerald-700"/><div className="min-w-0 flex-1"><p className="break-words font-semibold">{r.customer.name}</p><p className="break-words text-xs text-slate-600">{r.customer.village} · {r.customer.phoneNumber}</p></div><div className={`shrink-0 rounded-xl px-2 py-2 text-center ${accent}`}><strong className="block text-lg">{r.count}</strong><span className="block text-xs">{units[r.action]}</span></div></div>
          <p className="mb-3 break-all text-xs text-slate-600">{r.batchCode}</p><span className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${cta}`}>Open batch <ArrowRight size={16}/></span>
        </OriginLink>;
      })}</div>
    </section>;
  })}
  </>}
 </main>;
}

