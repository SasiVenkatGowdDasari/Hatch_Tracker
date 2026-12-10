// WAIVED has no user-entered rate. The server keeps its reference rate for audit only.
export function validBatchRate(rate, status) {
    return status === "WAIVED" || (/^\d+$/.test(rate) && Number(rate) >= 1 && Number(rate) <= 100000);
}
export function registrationRate(rate, status) {
    return status === "WAIVED" ? null : Number(rate);
}
export function correctionNeedsRate(operation, status) {
    return operation === "CORRECT" && status !== "WAIVED";
}
export function correctionRate(operation, status, draftRate, storedRate) {
    return correctionNeedsRate(operation, status) ? Number(draftRate) : Number(storedRate ?? 30);
}
