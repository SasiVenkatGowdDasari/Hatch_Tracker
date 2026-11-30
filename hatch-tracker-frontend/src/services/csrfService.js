
import {
    apiGet,
    apiRequest,
    ApiError
} from "./api";


// ==========================================
// FETCH CSRF TOKEN
// ==========================================

export async function getCsrfToken(options = {}) {

    options.signal?.throwIfAborted();

    const data = await apiGet(
        "/auth/csrf",
        options
    );

    options.signal?.throwIfAborted();

    if (
        !data ||
        typeof data.token !== "string" ||
        data.token.length === 0 ||
        data.headerName !== "X-CSRF-TOKEN"
    ) {

        throw new ApiError(
            "Unable to obtain a valid security token."
        );
    }

    return {
        token: data.token,
        headerName: data.headerName,
        parameterName: data.parameterName
    };
}


// ==========================================
// CSRF-PROTECTED REQUEST
// ==========================================

export async function csrfRequest(
    endpoint,
    options = {}
) {

    const { signal } = options;

    // Do not start an already cancelled request.
    signal?.throwIfAborted();

    // Forward cancellation to CSRF acquisition.
    const csrf = await getCsrfToken(
        signal ? { signal } : {}
    );

    // Prevent submission if cancellation occurred
    // while obtaining the CSRF token.
    signal?.throwIfAborted();

    const headers = new Headers(
        options.headers
    );

    headers.set(
        csrf.headerName,
        csrf.token
    );

    return apiRequest(endpoint, {
        ...options,
        headers
    });
}


// ==========================================
// PROTECTED HTTP METHOD HELPERS
// ==========================================

export function csrfPost(
    endpoint,
    body,
    options = {}
) {

    return csrfRequest(endpoint, {
        ...options,
        method: "POST",
        body
    });
}


export function csrfPut(
    endpoint,
    body,
    options = {}
) {

    return csrfRequest(endpoint, {
        ...options,
        method: "PUT",
        body
    });
}


export function csrfPatch(
    endpoint,
    body,
    options = {}
) {

    return csrfRequest(endpoint, {
        ...options,
        method: "PATCH",
        body
    });
}


export function csrfDelete(
    endpoint,
    options = {}
) {

    return csrfRequest(endpoint, {
        ...options,
        method: "DELETE"
    });
}
