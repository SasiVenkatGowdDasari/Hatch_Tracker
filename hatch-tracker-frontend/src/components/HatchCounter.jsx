import {useState,useRef} from "react";
import {Egg,Minus,Plus} from "lucide-react";
import {incubationDay,hatchingStopped} from "../utils/incubationDay";

export default function HatchCounter({batch,date,busy,onSave}){
 const [initial,setInitial]=useState(""),[saving,setSaving]=useState(false);
 const lock=useRef(false);
 const day=incubationDay(batch,date);
 if(hatchingStopped(batch)||day===null||day<19||!["CANDLED","HATCHED"].includes(batch.status)||!(batch.veinedEggs>0))return null;
 const saved=batch.hatchedChicks, limit=batch.veinedEggs, disabled=busy||saving;
 async function save(count){
  if(disabled||lock.current||!Number.isInteger(count)||count<0||count>limit)return;
  lock.current=true;setSaving(true);
  try{await onSave({expectedCount:saved??null,count});}finally{lock.current=false;setSaving(false);}
 }
 return <section aria-label="Live hatch count" className="rounded-2xl border-2 border-sky-200 bg-sky-50 p-4 space-y-3">
   <div className="flex justify-between items-start gap-2"><div><h3 className="flex gap-2 items-center font-bold text-sky-950"><Egg size={20}/> Hatching count</h3><p className="text-sm text-sky-800">Day {day} · {limit} veined eggs</p></div><span className="rounded-full bg-white px-2 py-1 text-xs font-semibold text-sky-800">Until delivery</span></div>
   {saved==null?<form className="space-y-2" onSubmit={e=>{e.preventDefault();void save(Number(initial));}}><label className="block text-sm font-semibold">First hatch count<input aria-label="First hatch count" type="number" min="0" max={limit} step="1" required inputMode="numeric" className="block w-full rounded-xl border border-sky-200 bg-white p-3 mt-1 text-xl" value={initial} onChange={e=>setInitial(e.target.value)}/></label><button className="w-full rounded-xl bg-sky-700 p-3 font-semibold text-white disabled:opacity-40" disabled={disabled||!/^\d+$/.test(initial)||Number(initial)>limit}>{saving?"Saving…":"Save hatch count"}</button></form>:<><div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)] gap-2 items-center"><button type="button" aria-label="Decrease hatch count by 1" disabled={disabled||saved<=0} onClick={()=>void save(saved-1)} className="flex items-center justify-center gap-1 rounded-xl border border-sky-300 bg-white p-4 font-bold text-sky-900 disabled:opacity-40"><Minus size={19}/>1</button><div className="text-center"><strong className="block text-3xl tabular-nums text-sky-950" aria-live="polite">{saved}</strong><span className="text-xs text-sky-800">Hatched chicks</span></div><button type="button" aria-label="Increase hatch count by 1" disabled={disabled||saved>=limit} onClick={()=>void save(saved+1)} className="flex items-center justify-center gap-1 rounded-xl bg-sky-700 p-4 font-bold text-white disabled:opacity-40"><Plus size={19}/>1</button></div><p className="text-xs text-sky-800">{saving?"Saving…":"Each tap saves the count immediately."} · {limit-saved} not yet hatched</p></>}
 </section>;
}
