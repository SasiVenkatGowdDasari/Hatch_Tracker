import { useEffect, useState } from "react";

export function businessDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
}
export const hatchingStopped = batch => batch?.status !== "DELIVERED" && (batch?.hatchingStopped === true || batch?.veinedEggs === 0);
export const batchFinished = batch => batch?.status === "DELIVERED" || hatchingStopped(batch);
export function batchStatusLabel(batch, date) {
  if (hatchingStopped(batch)) return "Stopped · No veined eggs";
  if (batch.status === "HATCHED" && batch.occupiedEggs > 0) return "HATCHING IN PROGRESS";
  if (batch.status === "CANDLED" && batch.veinedEggs > 0 && date && incubationDay(batch,date) >= 19) return "HATCHING IN PROGRESS";
  return batch.status;
}
export function canCountHatches(batch,date) {
  const day=incubationDay(batch,date);
  return day!==null && day>=19 && ["CANDLED","HATCHED"].includes(batch.status) && batch.veinedEggs>0;
}
export function clearanceDate(batch) {
  if (!batch.incubationStartDate) return "";
  const day21=new Date(batch.incubationStartDate+"T00:00:00Z");
  day21.setUTCDate(day21.getUTCDate()+21);
  return [day21.toISOString().slice(0,10),batch.scheduledHatchingDate,batch.hatchingDate].filter(Boolean).sort().at(-1);
}
export function batchEditActions(batch,date,isOwner) {
  if (!batch || hatchingStopped(batch)) return [];
  if (batch.status==="RECEIVED") return [["START","Start incubation"]];
  if (batch.status==="INCUBATING") return [["CANDLE","Record Day 10 candling"]];
  if (batch.status==="HATCHED" && clearanceDate(batch) && date>=clearanceDate(batch)) {
    if (batch.occupiedEggs>0) return [["CLEAR","Confirm incubator cleared"]];
    if (isOwner && batch.occupiedEggs===0) return [["DELIVER","Record delivery"]];
  }
  return [];
}
export function incubationDay(batch, date) {
  if (!batch.incubationStartDate || hatchingStopped(batch) || !["INCUBATING","CANDLED","HATCHED"].includes(batch.status)) return null;
  const day = (Date.parse(date) - Date.parse(batch.incubationStartDate)) / 86400000;
  return Number.isInteger(day) && day >= 0 ? day : null;
}
export function useBusinessDate() {
  const [date,setDate] = useState(businessDate);
  useEffect(() => {
    const refresh = () => setDate(businessDate());
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange",refresh);
    return () => {clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
  },[]);
  return date;
}
