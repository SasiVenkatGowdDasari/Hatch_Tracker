
import { http, HttpResponse } from "msw";


// ==========================================
// TEST ADMINISTRATOR
// ==========================================

export const MOCK_ADMIN = {
    authenticated: true,
    id: 1,
    name: "Integration Administrator",
    mobileNumber: "9123456789",
    role: "ADMIN"
};

export const INITIAL_PASSWORD = "TestPassword@123";

export const UPDATED_PASSWORD = "UpdatedPassword@456";


// ==========================================
// CREATE ISOLATED MOCK BACKEND
// ==========================================

export function createAuthBackend({
    authenticated = false
} = {}) {

    const state = {

        authenticated,

        enabled: true,

        password: INITIAL_PASSWORD,

        csrfToken: null,

        csrfSequence: 0,

        loginAttempts: 0,

        passwordChangeAttempts: 0,

        loginRateLimited: false,

        passwordChangeRateLimited: false,

        failSessionCheck: false,

        failLogout: false,

        failLogin: false,

        failCsrf: false,

        rejectCsrf: false,

        requests: []

    };


    // ==========================================
    // RESPONSE HELPERS
    // ==========================================

    function json(data, status = 200, headers = {}) {

        return HttpResponse.json(data, {

            status,

            headers: {
                "Cache-Control": "no-store",
                ...headers
            }

        });

    }


    function unauthorized() {

        return json({

            authenticated: false,

            message: "Authentication required."

        }, 401);

    }


    function forbidden() {

        return json({

            message: "Access denied."

        }, 403);

    }


    function serverError() {

        return json({

            message: "Simulated backend failure."

        }, 503);

    }


    function rateLimited() {

        return json({

            message: "Too many requests."

        }, 429, {

            "Retry-After": "60"

        });

    }


    // ==========================================
    // REQUEST TRACKING
    // ==========================================

    function trackRequest(request) {

        state.requests.push({

            method: request.method,

            path: new URL(request.url).pathname,

            csrfToken:
                request.headers.get("X-CSRF-TOKEN"),

            contentType:
                request.headers.get("Content-Type"),

            credentials: request.credentials,

            cache: request.cache,

            redirect: request.redirect

        });

    }


    function validCsrf(request) {

        return (

            !state.rejectCsrf &&

            state.csrfToken !== null &&

            request.headers.get("X-CSRF-TOKEN")
                === state.csrfToken

        );

    }


    function validSession() {

        return state.authenticated && state.enabled;

    }


    function revokeSession() {

        state.authenticated = false;

        state.csrfToken = null;

    }


    // ==========================================
    // HTTP HANDLERS
    // ==========================================

    const handlers = [

        http.get("/api/payments/overview", ({ request }) => {
            trackRequest(request);
            if (!validSession()) return unauthorized();
            return json({"year":2026,"month":11,"receivedEggs":0,"collections":0,"paid":0,"pending":0});
        }),

        // ==========================================
        // PUBLIC HATCHING HISTORY
        // ==========================================

        http.get("/api/public/history", () => {

            return json({
                results: []
            });

        }),

        // ==========================================
        // AUTHENTICATED DASHBOARD
        // ==========================================

        http.get("/api/dashboard", () => {

            if (!validSession()) {
                return unauthorized();
            }

            return json({
                today: "2026-11-26",

                capacity: {
                    maximum: 2000,
                    occupied: 40,
                    available: 1960
                },

                totalCustomers: 1,
                activeBatches: 1,
                pendingStart: 0,

                reminders: []
            });

        }),

        // ==========================================
        // ADMINISTRATOR BATCH LIST
        // ==========================================

        http.get("/api/batches", () => {

            if (!validSession()) {
                return unauthorized();
            }

            return json([]);

        }),

        // ==========================================
        // NOTIFICATION PREFERENCES
        // ==========================================

        http.get("/api/push/preferences", () => {

            if (!validSession()) {
                return unauthorized();
            }

            return json({

                preferences: {
                    notificationsEnabled: true,
                    reminderTime: "08:00:00",
                    candling: true,
                    hatching: true,
                    delivery: true,
                    overdue: true
                },

                nextScheduledAt: null

            });

        }),

        // --------------------------------------
        // GET CSRF TOKEN
        // --------------------------------------

        http.get("/api/auth/csrf", ({ request }) => {

            trackRequest(request);

            if (state.failCsrf) {
                return serverError();
            }

            state.csrfSequence++;

            state.csrfToken =
                `test-csrf-${state.csrfSequence}`;

            return json({

                token: state.csrfToken,

                headerName: "X-CSRF-TOKEN",

                parameterName: "_csrf"

            });

        }),


        // --------------------------------------
        // GET CURRENT ADMINISTRATOR
        // --------------------------------------

        http.get("/api/auth/me", ({ request }) => {

            trackRequest(request);

            if (state.failSessionCheck) {
                return serverError();
            }

            if (!validSession()) {
                return unauthorized();
            }

            return json(MOCK_ADMIN);

        }),


        // --------------------------------------
        // ADMINISTRATOR LOGIN
        // --------------------------------------

        http.post("/api/auth/login", async ({ request }) => {

            trackRequest(request);

            if (!validCsrf(request)) {
                return forbidden();
            }

            if (state.failLogin) {
                return serverError();
            }

            if (state.loginRateLimited) {
                return rateLimited();
            }

            state.loginAttempts++;

            const contentType =
                request.headers.get("Content-Type") || "";

            if (
                !contentType.includes(
                    "application/x-www-form-urlencoded"
                )
            ) {

                return json({

                    message: "Invalid login content type."

                }, 400);

            }

            const body = new URLSearchParams(
                await request.text()
            );

            const mobileNumber =
                body.get("mobileNumber");

            const password =
                body.get("password");


            if (

                !state.enabled ||

                mobileNumber !== MOCK_ADMIN.mobileNumber ||

                password !== state.password

            ) {

                return json({

                    authenticated: false,

                    message: "Invalid credentials."

                }, 401);

            }


            state.authenticated = true;

            // Simulate invalidation of the previous CSRF
            // token after successful authentication.

            state.csrfToken = null;

            return json({

                authenticated: true,

                message: "Login successful."

            });

        }),


        // --------------------------------------
        // ADMINISTRATOR LOGOUT
        // --------------------------------------

        http.post("/api/auth/logout", ({ request }) => {

            trackRequest(request);

            if (!validCsrf(request)) {
                return forbidden();
            }

            if (state.failLogout) {
                return serverError();
            }

            if (!validSession()) {
                return unauthorized();
            }

            revokeSession();

            return json({

                authenticated: false,

                message: "Logout successful."

            });

        }),


        // --------------------------------------
        // CHANGE ADMINISTRATOR PASSWORD
        // --------------------------------------

        http.post(
            "/api/auth/change-password",
            async ({ request }) => {

                trackRequest(request);

                if (!validCsrf(request)) {
                    return forbidden();
                }

                if (!validSession()) {
                    return unauthorized();
                }

                if (state.passwordChangeRateLimited) {
                    return rateLimited();
                }

                state.passwordChangeAttempts++;

                const contentType =
                    request.headers.get("Content-Type") || "";

                if (!contentType.includes("application/json")) {

                    return json({

                        message: "Invalid request content type."

                    }, 400);

                }

                const body = await request.json();

                const {
                    currentPassword,
                    newPassword,
                    confirmPassword
                } = body;


                if (

                    typeof currentPassword !== "string" ||

                    typeof newPassword !== "string" ||

                    typeof confirmPassword !== "string"

                ) {

                    return json({

                        message: "Invalid password data."

                    }, 400);

                }


                if (currentPassword !== state.password) {

                    return json({

                        message: "Current password is incorrect."

                    }, 400);

                }


                if (newPassword.length < 12) {

                    return json({

                        message:
                            "New password must contain at least 12 characters."

                    }, 400);

                }


                if (
                    new TextEncoder()
                        .encode(newPassword).length > 72
                ) {

                    return json({

                        message:
                            "New password must not exceed 72 UTF-8 bytes."

                    }, 400);

                }


                if (newPassword === currentPassword) {

                    return json({

                        message:
                            "New password must be different from the current password."

                    }, 400);

                }


                if (newPassword !== confirmPassword) {

                    return json({

                        message: "Passwords do not match."

                    }, 400);

                }


                state.password = newPassword;

                revokeSession();

                return json({

                    success: true,

                    authenticated: false,

                    message:
                        "Password changed successfully. Please log in again."

                });

            }
        )

    ];


    // ==========================================
    // EXPOSE TEST CONTROLS
    // ==========================================

    return {

        handlers,

        state,

        revokeSession,

        expireSession: revokeSession,

        disableAccount() {

            state.enabled = false;

            revokeSession();

        }

    };

}
