import { apiGet } from "./api";
import { getSessionGeneration } from "./sessionEvents";
import { getCsrfToken } from "./csrfService";
import { apiRequest } from "./api";
// Capture the session before obtaining a CSRF token for business writes.
async function write(endpoint, method, body) {
    const generation = getSessionGeneration();
    const csrf = await getCsrfToken();
    if (generation !== getSessionGeneration()) throw new DOMException("Session changed.", "AbortError");
    return apiRequest(endpoint, {method, body, headers: {[csrf.headerName]: csrf.token}});
}
export const listCustomers = () => apiGet("/customers");
export const listBatches = (keyword="") => apiGet("/batches?keyword="+encodeURIComponent(keyword));
export const getCapacity = () => apiGet("/capacity");
export const createBatch = body => write("/batches", "POST", body);
export const updateCustomer = (id,body) => write(`/customers/${id}`, "PUT", body);
export const startBatch = (id,date) => write(`/batches/${id}/start`, "POST", {incubationStartDate:date});

export const placeEggsDown = id => write(`/batches/${id}/place-eggs-down`, "POST", {});
export const editBatch = (id,body) => write(`/batches/${id}/edit`, "POST", body);

export const deleteBatch = (id,confirmed) => write(`/batches/${id}?removalConfirmed=${confirmed}`, "DELETE");
export const deleteCustomer = (id,confirmed) => write(`/customers/${id}?removalConfirmed=${confirmed}`, "DELETE");

export const getDashboard = () => apiGet("/dashboard");

export const correctPayment=(id,body)=>write(`/batches/${id}/payment-correction`,"POST",body);
export const correctDates=(id,body)=>write(`/batches/${id}/date-correction`,"POST",body);
export const paymentAudit=id=>apiGet(`/batches/${id}/payment-audit`);
export const backupStatus=()=>apiGet("/backup/status");
export const seedBackup=()=>write("/backup/sync","POST",{});

export const syncPendingBackup=()=>write("/backup/sync-pending","POST",{});

export const correctCandling=(id,body)=>write(`/batches/${id}/candling-correction`,"POST",body);
export const candlingAudit=id=>apiGet(`/batches/${id}/candling-audit`);


export const correctDiscount=(id,body)=>write(`/batches/${id}/discount-correction`,"POST",body);
export const correctHatch=(id,body)=>write(`/batches/${id}/hatch-correction`,"POST",body);
export const hatchAudit=id=>apiGet(`/batches/${id}/hatch-audit`);


export const updateHatchCount=(id,body)=>write(`/batches/${id}/hatch-count`,"POST",body);
