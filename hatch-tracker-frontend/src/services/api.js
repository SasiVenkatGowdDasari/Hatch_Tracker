
import {
    getSessionGeneration,
    notifySessionExpired
} from "./sessionEvents";

const BASE_URL = "/api";


// ==========================================
// PROTECTED BUSINESS ENDPOINT IDENTIFICATION
// ==========================================

function isProtectedBusinessEndpoint(endpoint) {

    const pathname = new URL(
        `${BASE_URL}${endpoint}`,
        "https://hatchtracker.invalid"
    ).pathname;

    return (
        pathname !== "/api/health" &&
        pathname !== "/api/auth" &&
        !pathname.startsWith("/api/auth/") &&
        pathname !== "/api/public" &&
        !pathname.startsWith("/api/public/")
    );
}


// ==========================================
// CUSTOM API ERROR
// ==========================================

export class ApiError extends Error {

    constructor(
        message,
        status = 0,
        data = null,
        retryAfter = null
    ) {

        super(message);

        this.name = "ApiError";

        this.status = status;

        this.data = data;

        this.retryAfter = retryAfter;
    }
}


// ==========================================
// HTTP ERROR MESSAGES
// ==========================================

function getDefaultErrorMessage(status) {

    switch (status) {

        case 400:
            return "Invalid request data.";

        case 401:
            return "Authentication required.";

        case 403:
            return "Access denied.";

        case 404:
            return "Requested resource not found.";

        case 409:
            return "Request conflict.";

        case 429:
            return "Too many requests. Please try again later.";

        case 500:
            return "Internal server error.";

        case 502:
        case 503:
        case 504:
            return "Server temporarily unavailable.";

        default:
            return "Request could not be completed.";
    }
}


// ==========================================
// READ RESPONSE BODY
// ==========================================

async function readResponse(response) {

    if (
        response.status === 204 ||
        response.status === 205
    ) {

        return null;
    }

    const contentType =
        response.headers.get("Content-Type") || "";

    if (
        contentType.includes("application/json") ||
        contentType.includes("+json")
    ) {

        return response.json();
    }

    return response.text();
}


// ==========================================
// REUSABLE HTTP REQUEST
// ==========================================

export async function apiRequest(
    endpoint,
    options = {}
) {

    // Only allow internal API paths.

    if (
        typeof endpoint !== "string" ||
        !endpoint.startsWith("/") ||
        endpoint.startsWith("//") ||
        endpoint.includes("\\") ||
        endpoint.split(/[/?#]/).some(
            part => part === ".." || part === "."
        )
    ) {

        throw new Error("Invalid API endpoint.");
    }


    // Capture the session generation before
    // submitting the request.

    const requestGeneration =
        getSessionGeneration();

    const protectedRequest =
        isProtectedBusinessEndpoint(endpoint);


    const {
        headers: customHeaders,
        body,
        method = "GET",
        signal
    } = options;


    const headers = new Headers(customHeaders);

    headers.set("Accept", "application/json");


    let requestBody = body;


    // Automatically serialize JSON objects.

    if (
        body !== undefined &&
        body !== null &&
        typeof body === "object" &&
        !(body instanceof FormData) &&
        !(body instanceof URLSearchParams) &&
        !(body instanceof Blob)
    ) {

        headers.set(
            "Content-Type",
            "application/json"
        );

        requestBody = JSON.stringify(body);
    }


    let response;


    // Handle network and connectivity errors.

    try {

        response = await fetch(
            `${BASE_URL}${endpoint}`,
            {
                method: method.toUpperCase(),

                headers,

                body: requestBody,

                credentials: "same-origin",

                cache: "no-store",

                redirect: "error",

                signal
            }
        );

    } catch (error) {

        if (error.name === "AbortError") {

            throw error;
        }

        throw new ApiError(
            "Unable to connect to the server. Check your connection.",
            0
        );
    }


    // ==========================================
    // AUTOMATIC SESSION EXPIRATION DETECTION
    // ==========================================

    if (
        response.status === 401 &&
        protectedRequest
    ) {

        notifySessionExpired(
            requestGeneration
        );
    }


    let data;


    try {

        data = await readResponse(response);

    } catch (error) {

        if (error.name === "AbortError") {

            throw error;
        }

        throw new ApiError(
            "Invalid response received from the server.",
            response.status
        );
    }


    // Handle unsuccessful HTTP responses.

    if (!response.ok) {

        const retryAfterHeader =
            response.headers.get("Retry-After");

        const retryAfter =
            retryAfterHeader !== null &&
            /^\d+$/.test(retryAfterHeader)

                ? Number(retryAfterHeader)

                : null;


        const message =

            response.status < 500 &&
            data &&
            typeof data === "object" &&
            typeof data.message === "string"

                ? data.message

                : getDefaultErrorMessage(
                    response.status
                );


        throw new ApiError(

            message,

            response.status,

            data,

            retryAfter
        );
    }


    return data;
}


// ==========================================
// HTTP METHOD HELPERS
// ==========================================

export function apiGet(endpoint, options = {}) {

    return apiRequest(endpoint, {

        ...options,

        method: "GET"
    });
}


export function apiPost(
    endpoint,
    body,
    options = {}
) {

    return apiRequest(endpoint, {

        ...options,

        method: "POST",

        body
    });
}


export function apiPut(
    endpoint,
    body,
    options = {}
) {

    return apiRequest(endpoint, {

        ...options,

        method: "PUT",

        body
    });
}


export function apiPatch(
    endpoint,
    body,
    options = {}
) {

    return apiRequest(endpoint, {

        ...options,

        method: "PATCH",

        body
    });
}


export function apiDelete(
    endpoint,
    options = {}
) {

    return apiRequest(endpoint, {

        ...options,

        method: "DELETE"
    });
}


// ==========================================
// EXISTING HEALTH CHECK
// ==========================================

export function getHealthStatus() {

    return apiGet("/health");
}
