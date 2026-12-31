import { useEffect, useState } from "react";

export function businessDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
}
export const hatchingStopped = batch => batch?.status !== "DELIVERED" && (batch?.hatchingStopped === true || batch?.veinedEggs === 0);
export const batchFinished = batch => batch?.status === "DELIVERED" || hatchingStopped(batch);
export const batchStatusLabel = batch => hatchingStopped(batch) ? "Stopped · No veined eggs" : batch.status;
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
