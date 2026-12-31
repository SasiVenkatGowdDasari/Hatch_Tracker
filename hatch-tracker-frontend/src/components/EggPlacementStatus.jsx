import { incubationDay } from "../utils/incubationDay";
export default function EggPlacementStatus({batch,date,busy,onDone}) {
  if(batch.eggsPlacedDownDate) return <p className="rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-800">✓ Eggs placed down · {batch.eggsPlacedDownDate}</p>;
  if(!["CANDLED","HATCHED"].includes(batch.status) || batch.occupiedEggs===0 || !(batch.veinedEggs>0)) return null;
  const day=incubationDay(batch,date);
  return <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
    <p className="font-semibold text-emerald-900">Day 19 — Place veined eggs down</p>
    <p className="text-sm">Move the {batch.veinedEggs} veined eggs into the lower hatching box.</p>
    {day!==null&&day>=19?<button type="button" className="glass-primary w-full" disabled={busy} onClick={onDone}>Done (Placed the eggs down)</button>:<p className="text-sm text-slate-600">Available on Day 19.</p>}
  </div>;
}
