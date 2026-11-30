import { apiGet } from "./api";
export function getPaymentOverview(year, month) {
    return apiGet(year == null ? "/payments/overview" : `/payments/overview?year=${year}&month=${month}`);
}
