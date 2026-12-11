// Keep API values in ISO/24-hour form; format only visible dates and times.
const clockPattern=/^(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;
export function formatClock12(value){
    const m=String(value??"").match(clockPattern);
    if(!m||Number(m[1])>23||Number(m[2])>59)return "—";
    const hour=Number(m[1]);return `${hour%12||12}:${m[2]} ${hour>=12?"PM":"AM"}`;
}
export function clockParts(value){
    const m=String(value??"").match(clockPattern);
    const h=m&&Number(m[1])<=23?Number(m[1]):0;
    return {hour:String(h%12||12),minute:m&&Number(m[2])<=59?m[2]:"00",period:h>=12?"PM":"AM"};
}
export function clockValue({hour,minute,period}){
    return `${String(Number(hour)%12+(period==="PM"?12:0)).padStart(2,"0")}:${minute}`;
}
export function formatDateTimeIST(value){
    if(!value)return "—";
    const raw=String(value).replace(/\[Asia\/Kolkata\]$/,"").replace(" ","T");
    if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw.split("-").reverse().join("/");
    // Existing timezone-less API schedule/audit fields are IST wall-clock values.
    const m=raw.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?$/);
    if(m)return `${m[1].split("-").reverse().join("/")} · ${formatClock12(m[2])} IST`;
    const normalized=raw.replace(/(\.\d{3})\d+(?=Z|[+-]\d{2}:\d{2}$)/,"$1");
    const d=new Date(normalized);if(!Number.isFinite(d.getTime()))return "Unavailable";
    const parts=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(d).map(p=>[p.type,p.value]));
    return `${parts.day}/${parts.month}/${parts.year} · ${formatClock12(`${parts.hour}:${parts.minute}`)} IST`;
}
