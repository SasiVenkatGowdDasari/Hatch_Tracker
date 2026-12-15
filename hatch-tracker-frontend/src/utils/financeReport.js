const cents=n=>Math.round(Number(n??0)*100);
const asMoney=n=>n/100;
const delta=e=>["COLLECTION","INVESTMENT"].includes(e.type)?cents(e.amount):["REFUND","EXPENSE","WITHDRAWAL","REIMBURSEMENT"].includes(e.type)?-cents(e.amount):0;
export function buildFinanceReport(data,{year="all",month="all",from="",to=""}={}){
    const first=data.opening.startDate, end="9999-12-31";
    let lower=from||first,upper=to||end;
    if(year!=="all"){
        const start=year+"-"+(month==="all"?"01":month)+"-01";
        const last=month==="all"?year+"-12-31":year+"-"+month+"-"+new Date(Date.UTC(Number(year),Number(month),0)).getUTCDate();
        if(start>lower)lower=start;if(last<upper)upper=last;
    }
    const valid=lower<=upper&&(month==="all"||year!=="all");
    const included=data.entries.filter(e=>e.included);
    const opening=cents(data.opening.bankBalance)+included.filter(e=>e.date<lower).reduce((s,e)=>s+delta(e),0);
    const rows=valid?included.filter(e=>e.date>=lower&&e.date<=upper):[];
    const sum=type=>rows.filter(e=>e.type===type).reduce((s,e)=>s+cents(e.amount),0);
    const collections=sum("COLLECTION"),refunds=sum("REFUND"),expenses=sum("EXPENSE")+sum("PERSONAL_EXPENSE");
    return {valid,from:lower,to:upper===end?"":upper,opening:asMoney(opening),closing:asMoney(opening+rows.reduce((s,e)=>s+delta(e),0)),collections:asMoney(collections),refunds:asMoney(refunds),expenses:asMoney(expenses),profit:asMoney(collections-refunds-expenses),withdrawals:asMoney(sum("WITHDRAWAL")),investments:asMoney(sum("INVESTMENT")),reimbursements:asMoney(sum("REIMBURSEMENT")),rows};
}
const cell=v=>{
    let s=String(v??"");
    if(typeof v==="string"&&/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
};
export function financeCsv(report){
    const line=values=>values.map(cell).join(",");
    return [line(["HatchTrack Finance",report.from,report.to]),line(["Opening balance",report.opening]),line(["Date","Type","Name","Partner","Batch","Credit","Debit","Personal expense","Balance","Notes"]),...report.rows.map(e=>line([e.date,e.type,e.name,e.partner,e.batchCode,Math.max(0,delta(e))/100,Math.max(0,-delta(e))/100,e.type==="PERSONAL_EXPENSE"?e.amount:"",e.balance,e.notes])),line(["Closing balance",report.closing])].join("\r\n");
}
export function downloadFinanceCsv(report){
    if(!report.valid)return;
    const url=URL.createObjectURL(new Blob(["\uFEFF",financeCsv(report)],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="hatchtrack-finance-"+report.from+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
