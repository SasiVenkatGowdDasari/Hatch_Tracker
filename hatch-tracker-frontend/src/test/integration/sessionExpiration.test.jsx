
import {
    describe,
    it,
    expect,
    vi,
    beforeEach
} from "vitest";

import {
    render,
    renderHook,
    screen,
    act,
    waitFor
} from "@testing-library/react";

import {
    MemoryRouter,
    useLocation
} from "react-router-dom";

import {
    http,
    HttpResponse
} from "msw";

import App from "../../App";

import AuthProvider from "../../context/AuthProvider";

import useAuth from "../../hooks/useAuth";

import {
    apiGet
} from "../../services/api";

import {
    csrfPost
} from "../../services/csrfService";

import {
    advanceSessionGeneration,
    getSessionGeneration,
    subscribeToSessionExpiration
} from "../../services/sessionEvents";

import { server } from "../mocks/server";


// ==========================================
// TEST ADMINISTRATOR
// ==========================================

const ADMIN = {

    authenticated: true,

    id: 1,

    name: "Test Administrator",

    mobileNumber: "9123456789",

    role: "ADMIN"
};


const CSRF_TOKEN = {

    token: "test-csrf-token",

    headerName: "X-CSRF-TOKEN",

    parameterName: "_csrf"
};


// ==========================================
// TEST HELPERS
// ==========================================

function deferred() {

    let resolve;

    const promise = new Promise((res) => {

        resolve = res;
    });

    return {
        promise,
        resolve
    };
}


function mockAuthenticatedSession() {

    server.use(

        http.get("/api/auth/me", () => {

            return HttpResponse.json(ADMIN);
        }),

        http.get("/api/auth/csrf", () => {

            return HttpResponse.json(CSRF_TOKEN);
        })
    );
}


function mockUnauthorizedBusinessRequest() {

    server.use(

        http.get("/api/customers", () => {

            return HttpResponse.json(
                {
                    message: "Authentication required."
                },
                {
                    status: 401
                }
            );
        })
    );
}


function LocationObserver() {

    const location = useLocation();

    return (

        <div data-testid="current-location">

            {location.pathname}

        </div>
    );
}


function renderApplication(path = "/dashboard") {

    return render(

        <MemoryRouter initialEntries={[path]}>

            <AuthProvider>

                <App />

                <LocationObserver />

            </AuthProvider>

        </MemoryRouter>
    );
}


async function renderAuthenticatedHook() {

    const hook = renderHook(
        () => useAuth(),
        {
            wrapper: AuthProvider
        }
    );

    await waitFor(() => {

        expect(hook.result.current.isAuthenticated)
            .toBe(true);
    });

    return hook;
}


async function expectUnauthorizedRequest(
    endpoint = "/customers"
) {

    await act(async () => {

        await expect(
            apiGet(endpoint)
        ).rejects.toMatchObject({
            status: 401
        });
    });
}


beforeEach(() => {

    advanceSessionGeneration();

    mockAuthenticatedSession();
});


// ==========================================
// AUTOMATIC SESSION EXPIRATION
// ==========================================

describe("Automatic session expiration", () => {

    it("invalidates authentication after a business API returns 401", async () => {

        const { result } =
            await renderAuthenticatedHook();

        mockUnauthorizedBusinessRequest();

        await expectUnauthorizedRequest();

        expect(result.current.admin).toBeNull();

        expect(result.current.isAuthenticated)
            .toBe(false);

        expect(result.current.status)
            .toBe("unauthenticated");
    });


    it.each([
        "/dashboard",
        "/profile"
    ])(
        "redirects protected route %s to login after expiration",
        async (path) => {

            renderApplication(path);

            await waitFor(() => {

                expect(
                    screen.getByTestId("current-location")
                ).toHaveTextContent(path);
            });

            // Wait until initial session verification
            // has completed and the admin layout is visible.

            await screen.findByRole("link", {
                name: "Open administrator profile"
            });

            mockUnauthorizedBusinessRequest();

            await expectUnauthorizedRequest();

            await waitFor(() => {

                expect(
                    screen.getByTestId("current-location")
                ).toHaveTextContent("/login");
            });
        }
    );


    it("invalidates authentication after a protected POST returns 401", async () => {

        const { result } =
            await renderAuthenticatedHook();

        server.use(

            http.post("/api/customers", () => {

                return HttpResponse.json(
                    {},
                    { status: 401 }
                );
            })
        );

        await act(async () => {

            await expect(

                csrfPost("/customers", {

                    name: "Test Customer"
                })

            ).rejects.toMatchObject({
                status: 401
            });
        });

        expect(result.current.isAuthenticated)
            .toBe(false);
    });


    it("invalidates authentication even when a 401 response contains malformed JSON", async () => {

        const { result } =
            await renderAuthenticatedHook();

        server.use(

            http.get("/api/customers", () => {

                return new HttpResponse(
                    "{invalid-json",
                    {
                        status: 401,
                        headers: {
                            "Content-Type": "application/json"
                        }
                    }
                );
            })
        );

        await expectUnauthorizedRequest();

        expect(result.current.isAuthenticated)
            .toBe(false);
    });


    it("invalidates authentication when a 401 response has no body", async () => {

        const { result } =
            await renderAuthenticatedHook();

        server.use(

            http.get("/api/customers", () => {

                return new HttpResponse(null, {
                    status: 401
                });
            })
        );

        await expectUnauthorizedRequest();

        expect(result.current.isAuthenticated)
            .toBe(false);
    });

});


// ==========================================
// ENDPOINT AND HTTP STATUS ISOLATION
// ==========================================

describe("Session expiration isolation", () => {

    it.each([
        "/health",
        "/public",
        "/public/history",
        "/auth",
        "/auth/me",
        "/auth/csrf"
    ])(
        "does not globally invalidate authentication for %s",
        async (endpoint) => {

            const { result } =
                await renderAuthenticatedHook();

            server.use(

                http.get(`/api${endpoint}`, () => {

                    return HttpResponse.json(
                        {},
                        { status: 401 }
                    );
                })
            );

            await expectUnauthorizedRequest(
                endpoint
            );

            expect(result.current.isAuthenticated)
                .toBe(true);
        }
    );


    it.each([
        400,
        403,
        404,
        409,
        429,
        500,
        503
    ])(
        "does not invalidate authentication for HTTP %s",
        async (status) => {

            const { result } =
                await renderAuthenticatedHook();

            server.use(

                http.get("/api/customers", () => {

                    return HttpResponse.json(
                        {},
                        { status }
                    );
                })
            );

            await act(async () => {

                await expect(

                    apiGet("/customers")

                ).rejects.toMatchObject({
                    status
                });
            });

            expect(result.current.isAuthenticated)
                .toBe(true);
        }
    );


    it("preserves authentication after a successful business request", async () => {

        const { result } =
            await renderAuthenticatedHook();

        server.use(

            http.get("/api/customers", () => {

                return HttpResponse.json([
                    {
                        id: 1,
                        name: "Test Customer"
                    }
                ]);
            })
        );

        await expect(
            apiGet("/customers")
        ).resolves.toEqual([
            {
                id: 1,
                name: "Test Customer"
            }
        ]);

        expect(result.current.isAuthenticated)
            .toBe(true);
    });

});


// ==========================================
// STALE AND DUPLICATE RESPONSES
// ==========================================

describe("Session expiration race protection", () => {

    it("ignores a delayed 401 from an older session generation", async () => {

        const { result } =
            await renderAuthenticatedHook();

        const started = deferred();

        const release = deferred();

        server.use(

            http.get("/api/customers", async () => {

                started.resolve();

                await release.promise;

                return HttpResponse.json(
                    {},
                    { status: 401 }
                );
            })
        );

        const previousGeneration =
            getSessionGeneration();

        const request = apiGet("/customers");

        const rejection = expect(request)
            .rejects.toMatchObject({
                status: 401
            });

        await started.promise;

        await act(async () => {

            await result.current.refreshSession();
        });

        expect(
            getSessionGeneration()
        ).toBeGreaterThan(previousGeneration);

        await act(async () => {

            release.resolve();

            await rejection;
        });

        expect(result.current.isAuthenticated)
            .toBe(true);
    });


    it("deduplicates simultaneous unauthorized responses", async () => {

        const { result } =
            await renderAuthenticatedHook();

        const listener = vi.fn();

        const unsubscribe =
            subscribeToSessionExpiration(listener);

        mockUnauthorizedBusinessRequest();

        try {

            await act(async () => {

                const results =
                    await Promise.allSettled([

                        apiGet("/customers"),

                        apiGet("/customers"),

                        apiGet("/customers")
                    ]);

                expect(

                    results.every(
                        item => item.status === "rejected"
                    )

                ).toBe(true);
            });

            expect(listener)
                .toHaveBeenCalledTimes(1);

            expect(result.current.isAuthenticated)
                .toBe(false);

        } finally {

            unsubscribe();
        }
    });


    it("allows session restoration after automatic expiration", async () => {

        const { result } =
            await renderAuthenticatedHook();

        mockUnauthorizedBusinessRequest();

        await expectUnauthorizedRequest();

        expect(result.current.isAuthenticated)
            .toBe(false);

        await act(async () => {

            await result.current.refreshSession();
        });

        expect(result.current.isAuthenticated)
            .toBe(true);

        expect(result.current.admin)
            .toEqual(ADMIN);
    });

});


// ==========================================
// EXPIRATION DURING PASSWORD CHANGE
// ==========================================

describe("Deferred session expiration", () => {

    it("processes a pending expiration after a password validation failure", async () => {

        const { result } =
            await renderAuthenticatedHook();

        const started = deferred();

        const release = deferred();

        server.use(

            http.post(
                "/api/auth/change-password",
                async () => {

                    started.resolve();

                    await release.promise;

                    return HttpResponse.json(
                        {
                            message: "Incorrect current password."
                        },
                        {
                            status: 400
                        }
                    );
                }
            )
        );

        let operation;

        act(() => {

            operation =
                result.current.changePassword(
                    "OldPassword@123",
                    "NewPassword@456",
                    "NewPassword@456"
                );
        });

        const rejection = expect(operation)
            .rejects.toMatchObject({
                status: 400
            });

        await started.promise;

        mockUnauthorizedBusinessRequest();

        await expectUnauthorizedRequest();

        expect(result.current.busy).toBe(true);

        await act(async () => {

            release.resolve();

            await rejection;
        });

        expect(result.current.busy).toBe(false);

        expect(result.current.isAuthenticated)
            .toBe(false);

        expect(result.current.admin).toBeNull();
    });

});
