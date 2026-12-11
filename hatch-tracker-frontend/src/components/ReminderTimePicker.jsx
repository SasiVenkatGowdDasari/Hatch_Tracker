import {useEffect,useId,useRef,useState} from "react";
import {clockParts,clockValue} from "../utils/displayTime";
import "./ReminderTimePicker.css";

const fields=[
    {key:"hour",label:"Hour",options:Array.from({length:12},(_,i)=>String(i+1))},
    {key:"minute",label:"Minute",options:Array.from({length:60},(_,i)=>String(i).padStart(2,"0"))},
    {key:"period",label:"AM / PM",options:["AM","PM"]}
];
export default function ReminderTimePicker({value,onChange,disabled}){
    const parts=clockParts(value);
    const [open,setOpen]=useState(null);
    const root=useRef(null), list=useRef(null), triggers=useRef({});
    const id=useId();
    const active=disabled?null:open;
    const field=fields.find(f=>f.key===active);
    const selected=active?parts[active]:null;
    useEffect(()=>{
        if(!active)return;
        const outside=e=>{if(!root.current?.contains(e.target))setOpen(null);};
        document.addEventListener("pointerdown",outside);
        return ()=>document.removeEventListener("pointerdown",outside);
    },[active]);
    useEffect(()=>{
        if(!active||!list.current)return;
        const node=list.current.querySelector('[aria-selected="true"]');
        if(node){list.current.scrollTop=Math.max(0,node.offsetTop-(list.current.clientHeight-node.offsetHeight)/2);node.focus({preventScroll:true});}
    },[active,selected]);
    function close(){setOpen(null);triggers.current[active]?.focus({preventScroll:true});}
    function choose(option){onChange(clockValue({...parts,[active]:option}));close();}
    function keyboard(e){
        if(e.key==="Escape"){e.preventDefault();close();return;}
        const nodes=Array.from(list.current?.querySelectorAll('[role="option"]')??[]);
        const i=nodes.indexOf(document.activeElement);
        let next;
        if(e.key==="ArrowDown")next=Math.min(nodes.length-1,i+1);
        else if(e.key==="ArrowUp")next=Math.max(0,i-1);
        else if(e.key==="Home")next=0;
        else if(e.key==="End")next=nodes.length-1;
        else return;
        e.preventDefault();nodes[next]?.focus({preventScroll:true});
        nodes[next]?.scrollIntoView?.({block:"nearest",inline:"nearest"});
    }
    return <div className="ht-time-picker" ref={root} onBlur={e=>{if(e.relatedTarget&&!root.current?.contains(e.relatedTarget))setOpen(null);}}>
        <div className="ht-time-fields">
            {fields.map(f=><button key={f.key} type="button" ref={node=>{triggers.current[f.key]=node;}} className="ht-time-trigger" aria-label={`Daily reminder ${f.key}: ${parts[f.key]}`} aria-haspopup="listbox" aria-expanded={active===f.key} aria-controls={active===f.key?`${id}-options`:undefined} disabled={disabled} onClick={()=>setOpen(old=>old===f.key?null:f.key)}>
                <span className="ht-time-label">{f.label}</span><span className="ht-time-value">{parts[f.key]}<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
            </button>)}
        </div>
        {field&&<div className="ht-time-panel">
            <div className="ht-time-panel-heading"><strong>Select {field.label.toLowerCase()}</strong><button type="button" className="ht-time-close" onClick={close} aria-label="Close time options">×</button></div>
            <div id={`${id}-options`} ref={list} className="ht-time-options" role="listbox" aria-label={`Reminder ${field.key} options`} onKeyDown={keyboard}>
                {field.options.map(option=><button key={option} type="button" role="option" aria-selected={option===selected} tabIndex={option===selected?0:-1} className="ht-time-option" onClick={()=>choose(option)}><span>{option}</span>{option===selected&&<span aria-hidden="true">✓</span>}</button>)}
            </div>
            {field.options.length>9&&<p className="ht-time-hint">Scroll for more options</p>}
        </div>}
    </div>;
}
