
import {
    describe,
    it,
    expect,
    vi,
    beforeEach
} from "vitest";

import { http, HttpResponse } from "msw";

import { server } from "../test/mocks/server";

import {
    login,
    logout,
    getCurrentAdmin,
    checkSession,
    changePassword
} from "./authService";


const ADMIN = {
    authenticated: true,
    id: 1,
    name: "Test Administrator",
    mobileNumber: "9123456789",
    role: "ADMIN"
};


const TOKEN = {
    token: "test-csrf-token",
    headerName: "X-CSRF-TOKEN",
    parameterName: "_csrf"
};


const OLD_PASSWORD = "OldTestPassword123";
const NEW_PASSWORD = "NewTestPassword456";


beforeEach(() => {

    server.use(

        http.get("/api/auth/csrf", () => {

            return HttpResponse.json(TOKEN);

        })

    );

});


// ==========================================
// ADMINISTRATOR LOGIN
// ==========================================

describe("Administrator login", () => {

    it("logs in and retrieves administrator details", async () => {

        server.use(

            http.post("/api/auth/login", () => {

                return HttpResponse.json({
                    authenticated: true
                });

            }),

            http.get("/api/auth/me", () => {

                return HttpResponse.json(ADMIN);

            })

        );

        await expect(

            login(ADMIN.mobileNumber, OLD_PASSWORD)

        ).resolves.toEqual(ADMIN);

    });


    it("sends URL-encoded login credentials", async () => {

        const loginHandler = vi.fn(async ({ request }) => {

            const body = new URLSearchParams(
                await request.text()
            );

            expect(body.get("mobileNumber"))
                .toBe(ADMIN.mobileNumber);

            expect(body.get("password"))
                .toBe(OLD_PASSWORD);

            expect(request.headers.get("Content-Type"))
                .toContain("application/x-www-form-urlencoded");

            expect(request.headers.get("X-CSRF-TOKEN"))
                .toBe(TOKEN.token);

            return HttpResponse.json({
                authenticated: true
            });

        });

        server.use(

            http.post("/api/auth/login", loginHandler),

            http.get("/api/auth/me", () => {

                return HttpResponse.json(ADMIN);

            })

        );

        await login(ADMIN.mobileNumber, OLD_PASSWORD);

        expect(loginHandler).toHaveBeenCalledTimes(1);

    });


    it("trims the mobile number without trimming the password", async () => {

        const password = " TestPassword123 ";

        server.use(

            http.post("/api/auth/login", async ({ request }) => {

                const body = new URLSearchParams(
                    await request.text()
                );

                expect(body.get("mobileNumber"))
                    .toBe(ADMIN.mobileNumber);

                expect(body.get("password"))
                    .toBe(password);

                return HttpResponse.json({
                    authenticated: true
                });

            }),

            http.get("/api/auth/me", () => {

                return HttpResponse.json(ADMIN);

            })

        );

        await expect(

            login(` ${ADMIN.mobileNumber} `, password)

        ).resolves.toEqual(ADMIN);

    });


    it("rejects incorrect credentials", async () => {

        server.use(

            http.post("/api/auth/login", () => {

                return HttpResponse.json(
                    {
                        authenticated: false,
                        message: "Invalid credentials."
                    },
                    { status: 401 }
                );

            })

        );

        await expect(

            login(ADMIN.mobileNumber, "WrongPassword")

        ).rejects.toMatchObject({
            status: 401,
            message: "Invalid credentials."
        });

    });


    it.each([
        null,
        {},
        { authenticated: false },
        { authenticated: "true" }
    ])("rejects unconfirmed login responses", async data => {

        const meHandler = vi.fn(() => {

            return HttpResponse.json(ADMIN);

        });

        server.use(

            http.post("/api/auth/login", () => {

                return HttpResponse.json(data);

            }),

            http.get("/api/auth/me", meHandler)

        );

        await expect(

            login(ADMIN.mobileNumber, OLD_PASSWORD)

        ).rejects.toThrow(
            "Unable to authenticate administrator."
        );

        expect(meHandler).not.toHaveBeenCalled();

    });


    it("handles login rate limiting", async () => {

        server.use(

            http.post("/api/auth/login", () => {

                return HttpResponse.json(
                    {
                        authenticated: false,
                        message: "Too many login attempts."
                    },
                    {
                        status: 429,
                        headers: {
                            "Retry-After": "900"
                        }
                    }
                );

            })

        );

        await expect(

            login(ADMIN.mobileNumber, OLD_PASSWORD)

        ).rejects.toMatchObject({
            status: 429,
            retryAfter: 900
        });

    });


    it("handles login CSRF rejection", async () => {

        server.use(

            http.post("/api/auth/login", () => {

                return HttpResponse.json(
                    {},
                    { status: 403 }
                );

            })

        );

        await expect(

            login(ADMIN.mobileNumber, OLD_PASSWORD)

        ).rejects.toMatchObject({
            status: 403
        });

    });


    it("rejects login if administrator verification fails", async () => {

        server.use(

            http.post("/api/auth/login", () => {

                return HttpResponse.json({
                    authenticated: true
                });

            }),

            http.get("/api/auth/me", () => {

                return HttpResponse.json(
                    {},
                    { status: 401 }
                );

            })

        );

        await expect(

            login(ADMIN.mobileNumber, OLD_PASSWORD)

        ).rejects.toMatchObject({
            status: 401
        });

    });

});


// ==========================================
// CURRENT ADMINISTRATOR
// ==========================================

describe("Current administrator", () => {

    it("returns a valid administrator", async () => {

        server.use(

            http.get("/api/auth/me", () => {

                return HttpResponse.json(ADMIN);

            })

        );

        await expect(getCurrentAdmin())
            .resolves.toEqual(ADMIN);

    });


    it.each([
        null,
        {},
        { authenticated: false, role: "ADMIN" },
        { authenticated: true, role: "USER" },
        { authenticated: true },
        { authenticated: "true", role: "ADMIN" }
    ])("rejects invalid administrator responses", async data => {

        server.use(

            http.get("/api/auth/me", () => {

                return HttpResponse.json(data);

            })

        );

        await expect(getCurrentAdmin())
            .rejects.toMatchObject({
                status: 401,
                message: "Invalid administrator session."
            });

    });

});


// ==========================================
// SESSION VERIFICATION
// ==========================================

describe("Administrator session verification", () => {

    it("returns the active administrator session", async () => {

        server.use(

            http.get("/api/auth/me", () => {

                return HttpResponse.json(ADMIN);

            })

        );

        await expect(checkSession())
            .resolves.toEqual(ADMIN);

    });


    it("returns null for unauthenticated sessions", async () => {

        server.use(

            http.get("/api/auth/me", () => {

                return HttpResponse.json(
                    {},
                    { status: 401 }
                );

            })

        );

        await expect(checkSession())
            .resolves.toBeNull();

    });


    it("returns null for an invalid administrator role", async () => {

        server.use(

            http.get("/api/auth/me", () => {

                return HttpResponse.json({
                    authenticated: true,
                    role: "USER"
                });

            })

        );

        await expect(checkSession())
            .resolves.toBeNull();

    });


    it.each([403, 429, 500, 503])(
        "propagates HTTP %s instead of returning null",
        async status => {

            server.use(

                http.get("/api/auth/me", () => {

                    return HttpResponse.json(
                        {},
                        { status }
                    );

                })

            );

            await expect(checkSession())
                .rejects.toMatchObject({ status });

        }
    );


    it("propagates network failures", async () => {

        server.use(

            http.get("/api/auth/me", () => {

                return HttpResponse.error();

            })

        );

        await expect(checkSession())
            .rejects.toMatchObject({
                status: 0
            });

    });


    it("preserves session request cancellation", async () => {

        const error = new DOMException(
            "Aborted",
            "AbortError"
        );

        vi.spyOn(globalThis, "fetch")
            .mockRejectedValue(error);

        await expect(checkSession())
            .rejects.toBe(error);

    });

});


// ==========================================
// ADMINISTRATOR LOGOUT
// ==========================================

describe("Administrator logout", () => {

    it("successfully terminates the session", async () => {

        server.use(

            http.post("/api/auth/logout", ({ request }) => {

                expect(request.headers.get("X-CSRF-TOKEN"))
                    .toBe(TOKEN.token);

                return HttpResponse.json({
                    authenticated: false
                });

            })

        );

        await expect(logout())
            .resolves.toEqual({
                authenticated: false
            });

    });


    it.each([
        null,
        {},
        { authenticated: true },
        { authenticated: "false" }
    ])("rejects unconfirmed logout responses", async data => {

        server.use(

            http.post("/api/auth/logout", () => {

                return HttpResponse.json(data);

            })

        );

        await expect(logout())
            .rejects.toThrow(
                "Unable to confirm logout."
            );

    });


    it.each([401, 403, 500])(
        "propagates logout HTTP %s",
        async status => {

            server.use(

                http.post("/api/auth/logout", () => {

                    return HttpResponse.json(
                        {},
                        { status }
                    );

                })

            );

            await expect(logout())
                .rejects.toMatchObject({ status });

        }
    );

});


// ==========================================
// PASSWORD CHANGE
// ==========================================

describe("Administrator password change", () => {

    it("submits the correct JSON body and CSRF token", async () => {

        server.use(

            http.post(
                "/api/auth/change-password",
                async ({ request }) => {

                    expect(request.headers.get("X-CSRF-TOKEN"))
                        .toBe(TOKEN.token);

                    expect(request.headers.get("Content-Type"))
                        .toContain("application/json");

                    expect(await request.json()).toEqual({
                        currentPassword: OLD_PASSWORD,
                        newPassword: NEW_PASSWORD,
                        confirmPassword: NEW_PASSWORD
                    });

                    return HttpResponse.json({
                        success: true,
                        authenticated: false
                    });

                }
            )

        );

        await expect(

            changePassword(
                OLD_PASSWORD,
                NEW_PASSWORD,
                NEW_PASSWORD
            )

        ).resolves.toEqual({
            success: true,
            authenticated: false
        });

    });


    it.each([
        null,
        {},
        { success: false, authenticated: false },
        { success: true, authenticated: true },
        { success: true },
        { success: "true", authenticated: false }
    ])("rejects unconfirmed password changes", async data => {

        server.use(

            http.post("/api/auth/change-password", () => {

                return HttpResponse.json(data);

            })

        );

        await expect(

            changePassword(
                OLD_PASSWORD,
                NEW_PASSWORD,
                NEW_PASSWORD
            )

        ).rejects.toThrow(
            "Unable to confirm password change."
        );

    });


    it("handles incorrect current passwords", async () => {

        server.use(

            http.post("/api/auth/change-password", () => {

                return HttpResponse.json(
                    {
                        message: "Current password is incorrect."
                    },
                    { status: 400 }
                );

            })

        );

        await expect(

            changePassword(
                "WrongPassword",
                NEW_PASSWORD,
                NEW_PASSWORD
            )

        ).rejects.toMatchObject({
            status: 400,
            message: "Current password is incorrect."
        });

    });


    it.each([401, 403, 500])(
        "propagates password change HTTP %s",
        async status => {

            server.use(

                http.post("/api/auth/change-password", () => {

                    return HttpResponse.json(
                        {},
                        { status }
                    );

                })

            );

            await expect(

                changePassword(
                    OLD_PASSWORD,
                    NEW_PASSWORD,
                    NEW_PASSWORD
                )

            ).rejects.toMatchObject({ status });

        }
    );


    it("handles password change rate limiting", async () => {

        server.use(

            http.post("/api/auth/change-password", () => {

                return HttpResponse.json(
                    {
                        message: "Too many password change attempts."
                    },
                    {
                        status: 429,
                        headers: {
                            "Retry-After": "600"
                        }
                    }
                );

            })

        );

        await expect(

            changePassword(
                OLD_PASSWORD,
                NEW_PASSWORD,
                NEW_PASSWORD
            )

        ).rejects.toMatchObject({
            status: 429,
            retryAfter: 600
        });

    });

});
