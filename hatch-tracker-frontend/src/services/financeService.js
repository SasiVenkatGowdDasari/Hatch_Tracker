import {apiGet,apiRequest} from "./api";
import {getCsrfToken} from "./csrfService";
import {getSessionGeneration} from "./sessionEvents";
async function write(path,method,body){
    const generation=getSessionGeneration();
    const csrf=await getCsrfToken();
    if(generation!==getSessionGeneration())throw new DOMException("Session changed.","AbortError");
    return apiRequest(path,{method,body,headers:{[csrf.headerName]:csrf.token}});
}
export const getFinance=()=>apiGet("/finance");
export const setupFinance=body=>write("/finance/setup","POST",body);
export const addFinance=body=>write("/finance/entries","POST",body);
export const correctFinance=(id,body)=>write("/finance/entries/"+id,"PUT",body);
export const settleFinance=body=>write("/finance/settle","POST",body);
export const getFinanceAudit=()=>apiGet("/finance/audit");

export const historicalSetupFinance=body=>write("/finance/historical-setup","POST",body);

export const submitFinanceExpense=body=>write("/finance/expense-requests","POST",body);
export const reviewFinanceExpense=(id,body)=>write("/finance/expense-requests/"+id+"/review","POST",body);
