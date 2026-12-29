import { incubationDay } from "../utils/incubationDay";
export default function BatchDayBadge({batch,date}) {
  const day=incubationDay(batch,date);
  return day===null?null:<span className="inline-flex shrink-0 rounded-full bg-emerald-100 px-2.5 py-1 text-sm font-bold text-emerald-800">Day {day}</span>;
}
