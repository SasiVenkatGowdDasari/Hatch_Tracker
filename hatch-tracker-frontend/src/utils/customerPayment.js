const cents=n=>Math.round(Number(n??0)*100);
export function customerPaymentTotals(batches){
    const totals=batches.reduce((s,b)=>({billed:s.billed+cents(b.totalAmount),paid:s.paid+cents(b.receivedAmount),pending:s.pending+cents(b.remainingAmount??(Number(b.totalAmount??0)-Number(b.receivedAmount??0)))}),{billed:0,paid:0,pending:0});
    return {billed:totals.billed/100,paid:totals.paid/100,pending:totals.pending/100};
}
export function deliveryPaymentAllowed({payment,validAdvance,paidAfter,afterCollection,isOwner,confirmed}){
    if(!validAdvance)return false;
    if(payment==="PAID"||payment==="WAIVED")return true;
    if(payment==="PENDING")return Boolean(paidAfter===0&&isOwner&&confirmed&&afterCollection>0);
    if(payment!=="PARTIAL"||paidAfter<=0)return false;
    return afterCollection===0||Boolean(isOwner&&confirmed&&afterCollection>0);
}
