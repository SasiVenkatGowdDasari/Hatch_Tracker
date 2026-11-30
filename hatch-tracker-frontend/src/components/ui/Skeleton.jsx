export default function Skeleton({count=4,wide=false}) {
 return <div role="status" aria-label="Loading content" className="space-y-3"><span className="sr-only">Loading…</span>{wide&&<div className="h-36 rounded-2xl bg-slate-200 animate-pulse"/>}<div className="grid grid-cols-2 gap-3">{Array.from({length:count},(_,i)=><div key={i} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 animate-pulse"><div className="h-5 w-5 rounded bg-slate-200"/><div className="h-6 w-2/3 rounded bg-slate-200"/><div className="h-3 w-full rounded bg-slate-200"/></div>)}</div></div>;
}
