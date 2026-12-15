// Mirror FinanceMath.distribute using integer paise; backend revalidates the preview under lock.
const cents=n=>Math.round(Number(n)*100);
export function distributionPreview(data,reserve){
    const raw=String(reserve??"").trim();
    const n=Math.max(0,cents(data.partners.find(p=>p.name==="Nagababu")?.remaining??0));
    const s=Math.max(0,cents(data.partners.find(p=>p.name==="Sasi")?.remaining??0));
    const balance=cents(data.balance),liabilities=Math.max(0,cents(data.liabilities??0));
    const r=cents(raw);
    if(!/^\d+(?:\.\d{1,2})?$/.test(raw)||![n,s,balance,liabilities,r,n+s].every(Number.isSafeInteger)||r>Math.max(0,balance-liabilities))
        return {valid:false,error:"Enter a reserve between ₹0 and the available bank balance, with up to two decimal places."};
    const payout=Math.min(n+s,Math.max(0,balance-liabilities-r));
    const retained=n+s-payout;
    let keepN=Math.min(n,Math.floor(retained/2));
    const keepS=Math.min(s,retained-keepN);
    keepN=retained-keepS;
    return {valid:true,nagababu:(n-keepN)/100,sasi:(s-keepS)/100,total:payout/100,bankAfter:(balance-payout)/100,nagababuRemaining:keepN/100,sasiRemaining:keepS/100};
}
