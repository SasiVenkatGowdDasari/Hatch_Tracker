import {formatDateTimeIST} from "../utils/displayTime";
const moneyFormatter = new Intl.NumberFormat("en-IN", {style:"currency", currency:"INR", maximumFractionDigits:2, minimumFractionDigits:0});
const money = value => value == null || value === "" || !Number.isFinite(Number(value)) ? "—" : moneyFormatter.format(Number(value));
const statusNames = {PENDING:"Pending", PARTIAL:"Partially paid", PAID:"Paid", WAIVED:"Waived / Free"};
const actionNames = {DISCOUNT_UPDATED:"Discount updated", DISCOUNT_REVERSED:"Discount reversed", DELIVERY_WITH_DUE:"Owner approved delivery with pending payment", CORRECT:"Payment corrected", WAIVE:"Payment waived", REFUND:"Refund recorded", BATCH_EGGS:"Batch egg count corrected"};
const statusLabel = status => statusNames[status] || status || "—";
const dateLabel = formatDateTimeIST;
function parseSnapshot(value) {
    try {
        const state = typeof value === "string" ? JSON.parse(value) : value;
        return state && typeof state === "object" && !Array.isArray(state) ? state : null;
    } catch { return null; }
}
function outstanding(state) {
    if (state.payable == null || state.collected == null || !Number.isFinite(Number(state.payable)) || !Number.isFinite(Number(state.collected))) return "—";
    return money(Math.max(0, Number(state.payable) - Number(state.collected)));
}
function Ledger({title,state}) {
    return <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3">
        <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{title}</h4>
        {!state ? <p className="text-sm text-amber-800">Audit details could not be read.</p> : !Array.isArray(state.receipts) ? <p className="text-sm text-slate-500">Receipt details unavailable.</p> : state.receipts.length === 0 ? <p className="text-sm text-slate-500">No receipts</p> : <ul className="space-y-2">{state.receipts.map((r,i)=><li key={i} className="flex flex-wrap items-center justify-between gap-x-2 border-b border-slate-100 pb-1 text-sm"><span>{r.type === "REFUND" ? "Refund" : r.type === "COLLECTION" ? "Collection" : r.type || "Receipt"}<small className="block text-slate-500">{dateLabel(r.date)}</small></span><strong className="tabular-nums">{money(r.amount)}</strong></li>)}</ul>}
    </div>;
}
export default function PaymentAuditHistory({audit}) {
    if (!Array.isArray(audit)) return <p role="alert" className="text-sm text-amber-800">Payment history is unavailable.</p>;
    if (!audit.length) return <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">No payment corrections yet.</p>;
    return <section aria-label="Payment correction history" className="min-w-0 space-y-3 border-t border-slate-200 pt-3">
        <div className="flex items-center justify-between gap-2"><h3 className="font-bold text-slate-900">Payment correction history</h3><span className="text-xs text-slate-500">{audit.length} {audit.length===1?"entry":"entries"}</span></div>
        {audit.map(a=>{
            const before=parseSnapshot(a.before_state), after=parseSnapshot(a.after_state);
            const rows=before&&after ? [
                ...(before.totalEggs!=null&&after.totalEggs!=null?[["Received eggs",before.totalEggs,after.totalEggs],["Occupied slots",before.occupiedEggs,after.occupiedEggs],["Batch code",before.batchCode,after.batchCode]]:[]),
                ["Status",statusLabel(before.status),statusLabel(after.status)],
                ["Rate / egg",before.status==="WAIVED"?"Free":money(before.rate),after.status==="WAIVED"?"Free":money(after.rate)],
                ["Payable",money(before.payable),money(after.payable)],
                ["Net collected",money(before.collected),money(after.collected)],
                ["Outstanding",outstanding(before),outstanding(after)],
                ["Waived amount",money(before.waived),money(after.waived)],
                ...(before.discount!=null||after.discount!=null?[["Discount",money(before.discount??0),money(after.discount??0)]]:[]),
                ["Billing date",dateLabel(before.billingDate),dateLabel(after.billingDate)],
                ["Paid date",dateLabel(before.paidDate),dateLabel(after.paidDate)]
            ] : [];
            return <details key={a.audit_id} className="group min-w-0 rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
                <summary className="cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-emerald-600">
                    <span className="font-semibold text-slate-900">{actionNames[a.action_type] || a.action_type || "Payment update"}</span>
                    <span className="mt-1 block break-words text-sm text-slate-600">{dateLabel(a.occurred_at)} · Owner #{a.actor_admin_id}</span>
                    {before&&after&&<span className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold"><span className="rounded-md bg-slate-200 px-2 py-1 text-slate-700">{statusLabel(before.status)}</span><span aria-hidden="true">→</span><span className="rounded-md bg-emerald-100 px-2 py-1 text-emerald-800">{statusLabel(after.status)}</span></span>}
                    <span className="mt-2 block break-words text-sm text-slate-700">Reason: {a.reason || "—"}</span>
                </summary>
                {before&&after ? <div className="mt-3 min-w-0 space-y-3">
                    <table className="w-full table-fixed border-collapse text-left text-xs sm:text-sm"><caption className="sr-only">Before and after payment values</caption><thead><tr className="border-b border-slate-200 text-slate-500"><th scope="col" className="w-[34%] p-1 font-medium">Field</th><th scope="col" className="p-1 font-medium">Before</th><th scope="col" className="p-1 font-medium">After</th></tr></thead><tbody>{rows.map(([label,oldValue,newValue])=><tr key={label} className="border-b border-slate-100"><th scope="row" className="break-words p-1 py-2 font-medium text-slate-600">{label}</th><td className="break-words p-1 text-slate-700 tabular-nums">{oldValue}</td><td className={`break-words p-1 tabular-nums ${oldValue!==newValue?"font-semibold text-emerald-800":"text-slate-700"}`}>{newValue}</td></tr>)}</tbody></table>
                    <div className="grid gap-2 sm:grid-cols-2"><Ledger title="Previous receipts" state={before}/><Ledger title="Updated receipts" state={after}/></div>
                </div> : <p role="alert" className="mt-3 text-sm text-amber-800">This entry was recorded, but its details could not be read. The original audit record is preserved.</p>}
            </details>;
        })}
    </section>;
}

