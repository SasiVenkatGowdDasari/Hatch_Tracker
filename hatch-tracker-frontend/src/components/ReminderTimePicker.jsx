import {clockParts,clockValue} from "../utils/displayTime";
export default function ReminderTimePicker({value,onChange,disabled}){
    const parts=clockParts(value);
    const set=(name,v)=>onChange(clockValue({...parts,[name]:v}));
    const style="notification-time min-w-0 w-full";
    return <div className="grid grid-cols-3 gap-2 mt-2">
        <select aria-label="Daily reminder hour" className={style} value={parts.hour} disabled={disabled} onChange={e=>set("hour",e.target.value)}>{Array.from({length:12},(_,i)=>String(i+1)).map(h=><option key={h}>{h}</option>)}</select>
        <select aria-label="Daily reminder minute" className={style} value={parts.minute} disabled={disabled} onChange={e=>set("minute",e.target.value)}>{Array.from({length:60},(_,i)=>String(i).padStart(2,"0")).map(m=><option key={m}>{m}</option>)}</select>
        <select aria-label="Daily reminder period" className={style} value={parts.period} disabled={disabled} onChange={e=>set("period",e.target.value)}><option>AM</option><option>PM</option></select>
    </div>;
}
