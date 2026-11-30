import {apiGet} from "./api";
export const getPublicHistory = options => apiGet("/public/history", options);
export const getPublicVideo = id => apiGet(`/public/history/${id}/video`);
