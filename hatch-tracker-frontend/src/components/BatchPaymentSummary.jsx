const money=value=>Number(value??0).toLocaleString("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2});
export default function BatchPaymentSummary({batch}){
    const receipts=Array.isArray(batch.receipts)?batch.receipts:[];
    const refunds=receipts.filter(r=>r.entryType==="REFUND"||Number(r.amount)<0);
    const refunded=refunds.reduce((sum,r)=>sum+Math.abs(Number(r.amount)),0);
    const net=Number(batch.receivedAmount??0);
    const bill=Number(batch.totalAmount??0);
    const pending=Number(batch.remainingAmount??(bill-net));
    const labels={PAID:"Fully paid",PARTIAL:"Partially paid",PENDING:"Unpaid",WAIVED:"Free service"};
    return <section className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4" aria-label="Batch payment summary">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Payment summary</h3><span className="batch-status">{labels[batch.paymentStatus]??batch.paymentStatus}</span></div>
        <p className="text-sm">{batch.totalEggs} eggs × {money(batch.pricePerEgg)}{batch.paymentStatus==="WAIVED"?" · Free service":""}</p>
        <dl className="space-y-2 text-sm">{[...(Number(batch.discountAmount)>0?[["Original bill",bill+Number(batch.discountAmount)],["Discount",Number(batch.discountAmount)]]:[]),["Total payable",bill],["Gross collections",net+refunded],["Total refunded",refunded],["Net collected",net],["Pending amount",pending]].map(([label,value])=><div key={label} className="flex justify-between gap-2"><dt>{label}</dt><dd className={label==="Total refunded"?"font-semibold text-red-700":label==="Net collected"?"font-bold text-emerald-800":"font-semibold"}>{money(value)}</dd></div>)}</dl>
        {refunds.length>0&&<div className="space-y-2 border-t border-emerald-200 pt-2"><h4 className="font-semibold">Refund history</h4>{refunds.map((r,i)=><div key={`${r.date}-${i}`} className="flex justify-between gap-2 text-sm"><span>{r.date}</span><span className="text-red-700">− {money(Math.abs(Number(r.amount)))}</span></div>)}</div>}
    </section>;
}

