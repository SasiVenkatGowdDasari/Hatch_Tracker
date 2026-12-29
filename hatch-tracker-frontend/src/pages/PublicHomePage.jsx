import InstallApp from "../components/InstallApp";
import Skeleton from "../components/ui/Skeleton";
import {useEffect,useState,useRef} from "react";
import {Link} from "react-router-dom";
import OriginLink from "../components/OriginLink";
import {listBatches} from "../services/businessService";
import {ShieldCheck, Play, ArrowRight, X, Phone, UserRound, MapPin, BadgeCheck} from "lucide-react";
import useAuth from "../hooks/useAuth";
import {getPublicHistory,getPublicVideo} from "../services/publicService";
function ResultCard({result,active,onOpen,onClose,adminBatch}) {
 const [url,setUrl]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[buffering,setBuffering]=useState(true),[retry,setRetry]=useState(0);
 const video=useRef(null);
  useEffect(() => {
    if (!active) return;

    let cancelled = false;

    getPublicVideo(result.id)
        .then(v => {
            if (!cancelled) setUrl(v.url);
        })
        .catch(() => {
            if (!cancelled)
                setError("Video unavailable. Please try again.");
        })
        .finally(() => {
            if (!cancelled) setBusy(false);
        });

    return () => { cancelled = true; };
 }, [active, result.id, retry]);

 function resetVideo() {
    setUrl(null);
    setError("");
    setBusy(true);
    setBuffering(true);
 }
 useEffect(()=>{const el=video.current;return()=>{if(el){el.pause();el.removeAttribute("src");el.load();}};},[active,url]);
 return <article className="public-result rounded-2xl bg-white border border-emerald-100 p-5 space-y-4">{adminBatch&&<OriginLink to={`/customers/${adminBatch.customer.id}/batches/${result.id}`} className="result-admin-overlay" aria-label={`Manage batch ${adminBatch.batchCode}`}/>} {result.photoUrl&&<img src={result.photoUrl} alt="Chicks from this delivery" loading="lazy" className="w-full aspect-video object-contain bg-emerald-50 rounded-xl"/>}<div className="flex flex-wrap justify-between items-center gap-2"><div className="flex items-center gap-3"><span className="result-avatar"><UserRound size={23}/></span><div><h3 className="font-bold text-emerald-950">{result.customerName||"Successful hatch"}</h3>{result.village&&<p className="text-sm text-slate-600 flex items-center gap-1"><MapPin size={14}/>{result.village}</p>}<span className="text-xs text-emerald-700 flex items-center gap-1"><BadgeCheck size={14}/> Approved result</span></div></div><span className="rounded-full bg-emerald-100 text-emerald-900 px-3 py-1 text-sm font-bold">{Number(result.hatchRate).toFixed(2)}% hatch rate</span></div><div className="h-3 rounded-full bg-emerald-100 overflow-hidden"><div className="h-full rounded-full bg-emerald-600" style={{width:`${Number(result.hatchRate)}%`}}/></div>{result.hasVideo&&<div className="space-y-3">{active?<><div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">Customer feedback</span><button type="button" className="glass-action" onClick={onClose}><X size={16}/> Close</button></div>{busy?<div role="status" className="aspect-video rounded-xl bg-slate-100 grid place-items-center text-sm">Loading video…</div>:error?<div role="alert" className="rounded-xl bg-slate-100 p-4 space-y-2"><p>{error}</p><button className="glass-action" onClick={()=>{resetVideo();setRetry(n=>n+1);}}>Retry</button></div>:url&&<div className="space-y-2"><video ref={video} src={url} controls playsInline preload="auto" autoPlay className="w-full aspect-video rounded-xl bg-black" onWaiting={()=>setBuffering(true)} onPlaying={()=>setBuffering(false)} onCanPlay={()=>setBuffering(false)} onError={()=>setError("Playback unavailable. Please retry.")}/>{buffering&&<p role="status" className="text-sm text-slate-600">Buffering video…</p>}</div>}</>:<button onClick={()=>{resetVideo();onOpen();}} className="glass-action w-full flex items-center justify-center gap-2"><Play size={18}/>Watch customer feedback</button>}</div>}{adminBatch&&<OriginLink to={`/customers/${adminBatch.customer.id}/batches/${result.id}`} className="result-manage"><span>Manage batch · Photo & video</span><ArrowRight size={18}/></OriginLink>}</article>;
}
export default function PublicHomePage() {
    const {isAuthenticated,admin} = useAuth();

    return <PublicHomeContent
        key={isAuthenticated ? `admin-${admin?.id}` : "public"}
    />;
}

function PublicHomeContent(){
 const {isAuthenticated,admin}=useAuth(); const [adminBatches,setAdminBatches]=useState(null); const [adminError,setAdminError]=useState(false);
 useEffect(()=>{let live=true;if(isAuthenticated&&admin?.id)listBatches().then(rows=>{if(live)setAdminBatches({owner:admin.id,rows});}).catch(()=>{if(live)setAdminError(true);});return()=>{live=false;};},[isAuthenticated,admin?.id]); const [data,setData]=useState(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0),[limit,setLimit]=useState(6),[active,setActive]=useState(null);
 useEffect(()=>{const controller=new AbortController();getPublicHistory({signal:controller.signal}).then(v=>{if(!controller.signal.aborted){setData(v);setError(false);}}).catch(()=>{if(!controller.signal.aborted)setError(true);});return()=>controller.abort();},[attempt]);
 return <main className="public-premium min-h-dvh text-slate-900"><header className="max-w-6xl mx-auto px-4 py-5 flex items-center justify-between gap-3"><Link to="/" className="flex items-center gap-2 font-bold text-emerald-900"><img data-launch-logo="" src="/logo.png" alt="" width={48} height={48} className="size-12 shrink-0 rounded-full object-contain"/>Hatch_Tracker</Link><Link to={isAuthenticated?"/dashboard":"/login"} className="rounded-xl bg-brand-700 text-white px-4 py-2 text-sm font-semibold">{isAuthenticated?"Dashboard":"Admin Login"}</Link></header><div className="max-w-6xl mx-auto px-4 pb-10 space-y-12"><section className="rounded-3xl bg-emerald-950 text-white p-6 sm:p-10 space-y-4"><span className="inline-flex items-center gap-2 text-emerald-100 text-sm"><ShieldCheck size={18}/> Egg incubation services</span><h1 className="text-3xl sm:text-5xl font-bold leading-tight">Healthy chicks. Trusted care.</h1><p className="text-emerald-100">Professional egg incubation services with real hatching results.</p><a href="#results" className="inline-flex items-center justify-center gap-2 bg-white text-emerald-900 rounded-full px-5 py-3 font-semibold">View hatching results <ArrowRight size={18}/></a><div className="text-emerald-950"><InstallApp /></div></section><section id="results" className="scroll-mt-4 space-y-4"><h2 className="text-2xl font-bold text-emerald-950">See our successful results and customer feedback</h2><p className="text-sm text-slate-600">Selected successful hatches and real customer experiences.</p>{isAuthenticated&&adminError&&<p role="alert">Batch management unavailable. <button onClick={()=>window.location.reload()}>Retry</button></p>}{error?<div role="alert" className="rounded-xl bg-white p-4">Results temporarily unavailable. <button className="underline text-emerald-800" onClick={()=>{setError(false);setAttempt(x=>x+1);}}>Retry</button></div>:!data?<Skeleton count={4} wide/>:<>{data.results.length===0?<p className="rounded-xl bg-white p-6 text-center">Approved hatching results will appear here soon.</p>:<div className="grid items-start gap-5 md:grid-cols-2">{data.results.slice(0,limit).map(result=><ResultCard key={result.id} result={result} adminBatch={isAuthenticated&&adminBatches?.owner===admin?.id?adminBatches.rows.find(b=>b.id===result.id):null} active={active===result.id} onOpen={()=>setActive(result.id)} onClose={()=>setActive(null)}/>)}</div>}{limit<data.results.length&&<button className="rounded-xl bg-brand-700 text-white px-5 py-3" onClick={()=>setLimit(n=>n+6)}>Show more results</button>}</>}</section><section aria-labelledby="contact-heading" className="rounded-2xl border border-emerald-100 bg-white p-5 space-y-4"><h2 id="contact-heading" className="text-xl font-bold text-emerald-950">Contact us</h2><p className="text-sm text-slate-600">Call us for egg incubation enquiries and bookings.</p><div className="grid gap-3 sm:grid-cols-2">{[["Sasi","6304999476"],["NagaBabu","9391075993"]].map(([name,phone])=><a key={phone} href={`tel:+91${phone}`} className="glass-action w-full !justify-start !text-left !p-4"><Phone size={22} className="shrink-0"/><span className="min-w-0 flex-1"><strong className="block">{name}</strong><span className="block font-normal">+91 {phone}</span></span><span className="shrink-0">Call</span></a>)}</div></section><footer className="border-t border-emerald-200 pt-6 text-center text-sm text-slate-600">Hatch_Tracker · Egg incubation services</footer></div></main>;
}
