
import { describe, it, expect, vi } from "vitest";

import { http, HttpResponse } from "msw";

import { server } from "../test/mocks/server";

import {
    getCsrfToken,
    csrfRequest,
    csrfPost,
    csrfPut,
    csrfPatch,
    csrfDelete
} from "./csrfService";


const TOKEN = {
    token: "test-csrf-token",
    headerName: "X-CSRF-TOKEN",
    parameterName: "_csrf"
};


function mockToken(data = TOKEN) {

    server.use(

        http.get("/api/auth/csrf", () => {

            return HttpResponse.json(data);

        })

    );

}


// ==========================================
// TOKEN RETRIEVAL
// ==========================================

describe("CSRF token retrieval", () => {

    it("retrieves a valid CSRF token", async () => {

        mockToken();

        await expect(getCsrfToken())
            .resolves.toEqual(TOKEN);

    });


    it.each([
        null,
        {},
        { token: "" },
        { token: 123 },
        {
            token: "valid-token",
            headerName: "Invalid-Header"
        },
        {
            token: "",
            headerName: "X-CSRF-TOKEN"
        },
        {
            token: "valid-token"
        }
    ])("rejects invalid CSRF responses", async data => {

        mockToken(data);

        await expect(getCsrfToken())
            .rejects.toMatchObject({
                name: "ApiError",
                message: "Unable to obtain a valid security token."
            });

    });


    it("handles failed CSRF retrieval", async () => {

        server.use(

            http.get("/api/auth/csrf", () => {

                return HttpResponse.json(
                    {},
                    { status: 500 }
                );

            })

        );

        await expect(getCsrfToken())
            .rejects.toMatchObject({
                status: 500
            });

    });

});


// ==========================================
// PROTECTED REQUESTS
// ==========================================

describe("CSRF protected requests", () => {

    it("attaches the CSRF token to request headers", async () => {

        mockToken();

        server.use(

            http.post("/api/test", ({ request }) => {

                return HttpResponse.json({
                    token: request.headers.get("X-CSRF-TOKEN")
                });

            })

        );

        await expect(csrfPost("/test", {}))
            .resolves.toEqual({
                token: TOKEN.token
            });

    });


    it("preserves custom request headers", async () => {

        mockToken();

        server.use(

            http.post("/api/test", ({ request }) => {

                return HttpResponse.json({
                    customHeader: request.headers.get("X-Test"),
                    csrfToken: request.headers.get("X-CSRF-TOKEN")
                });

            })

        );

        const result = await csrfPost("/test", {}, {
            headers: {
                "X-Test": "custom-value"
            }
        });

        expect(result).toEqual({
            customHeader: "custom-value",
            csrfToken: TOKEN.token
        });

    });


    it("replaces a stale caller-supplied CSRF token", async () => {

        mockToken();

        server.use(

            http.post("/api/test", ({ request }) => {

                return HttpResponse.json({
                    token: request.headers.get("X-CSRF-TOKEN")
                });

            })

        );

        const result = await csrfPost("/test", {}, {
            headers: {
                "X-CSRF-TOKEN": "old-token"
            }
        });

        expect(result.token).toBe(TOKEN.token);

    });


    it("retrieves a fresh token for every write", async () => {

        let tokenCount = 0;

        server.use(

            http.get("/api/auth/csrf", () => {

                tokenCount++;

                return HttpResponse.json({
                    ...TOKEN,
                    token: `token-${tokenCount}`
                });

            }),

            http.post("/api/test", ({ request }) => {

                return HttpResponse.json({
                    token: request.headers.get("X-CSRF-TOKEN")
                });

            })

        );

        const first = await csrfPost("/test", {});

        const second = await csrfPost("/test", {});

        expect(first.token).toBe("token-1");
        expect(second.token).toBe("token-2");
        expect(tokenCount).toBe(2);

    });


    it("does not send a write when token retrieval fails", async () => {

        const writeHandler = vi.fn(() => {

            return HttpResponse.json({
                success: true
            });

        });

        mockToken({ token: "" });

        server.use(
            http.post("/api/test", writeHandler)
        );

        await expect(csrfPost("/test", {}))
            .rejects.toThrow(
                "Unable to obtain a valid security token."
            );

        expect(writeHandler).not.toHaveBeenCalled();

    });


    it("propagates HTTP 403 without automatically retrying", async () => {

        mockToken();

        const writeHandler = vi.fn(() => {

            return HttpResponse.json(
                { message: "Access denied." },
                { status: 403 }
            );

        });

        server.use(
            http.post("/api/test", writeHandler)
        );

        await expect(csrfPost("/test", {}))
            .rejects.toMatchObject({
                status: 403
            });

        expect(writeHandler).toHaveBeenCalledTimes(1);

    });


    it("supports direct csrfRequest calls", async () => {

        mockToken();

        server.use(

            http.post("/api/test", async ({ request }) => {

                return HttpResponse.json(
                    await request.json()
                );

            })

        );

        await expect(

            csrfRequest("/test", {
                method: "POST",
                body: { name: "Test Customer" }
            })

        ).resolves.toEqual({
            name: "Test Customer"
        });

    });

});


// ==========================================
// PROTECTED HTTP HELPERS
// ==========================================

describe("CSRF HTTP method helpers", () => {

    it.each([
        ["POST", csrfPost],
        ["PUT", csrfPut],
        ["PATCH", csrfPatch],
        ["DELETE", csrfDelete]
    ])("supports protected %s requests", async (method, helper) => {

        mockToken();

        server.use(

            http.all("/api/test", ({ request }) => {

                return HttpResponse.json({
                    method: request.method,
                    token: request.headers.get("X-CSRF-TOKEN")
                });

            })

        );

        const result = method === "DELETE"
            ? await helper("/test")
            : await helper("/test", { name: "Test" });

        expect(result).toEqual({
            method,
            token: TOKEN.token
        });

    });

});

 // ==========================================
 // CSRF REQUEST CANCELLATION
 // ==========================================

describe("CSRF request cancellation", () => {

    it("does not fetch a token when the signal is already aborted", async () => {

        const controller = new AbortController();

        controller.abort();

        const fetchSpy = vi.spyOn(globalThis, "fetch");

        try {

            await expect(
                getCsrfToken({
                    signal: controller.signal
                })
            ).rejects.toMatchObject({
                name: "AbortError"
            });

            expect(fetchSpy).not.toHaveBeenCalled();

        } finally {

            fetchSpy.mockRestore();
        }
    });


    it("does not start a protected request when already aborted", async () => {

        const controller = new AbortController();

        controller.abort();

        const fetchSpy = vi.spyOn(globalThis, "fetch");

        try {

            await expect(
                csrfPost("/test", {}, {
                    signal: controller.signal
                })
            ).rejects.toMatchObject({
                name: "AbortError"
            });

            expect(fetchSpy).not.toHaveBeenCalled();

        } finally {

            fetchSpy.mockRestore();
        }
    });


    it("forwards the cancellation signal to token retrieval", async () => {

        mockToken();

        const controller = new AbortController();

        const fetchSpy = vi.spyOn(globalThis, "fetch");

        try {

            await expect(
                getCsrfToken({
                    signal: controller.signal
                })
            ).resolves.toEqual(TOKEN);

            expect(fetchSpy).toHaveBeenCalledWith(
                "/api/auth/csrf",
                expect.objectContaining({
                    method: "GET",
                    signal: controller.signal
                })
            );

        } finally {

            fetchSpy.mockRestore();
        }
    });


    it("does not submit a write when cancelled during token acquisition", async () => {

        const controller = new AbortController();

        const fetchSpy = vi.spyOn(globalThis, "fetch");

        // Simulate cancellation while the token
        // response is being received.

        fetchSpy.mockImplementationOnce(async () => {

            controller.abort();

            return new Response(
                JSON.stringify(TOKEN),
                {
                    status: 200,
                    headers: {
                        "Content-Type": "application/json"
                    }
                }
            );
        });

        try {

            await expect(
                csrfPost("/test", {
                    name: "Test Customer"
                }, {
                    signal: controller.signal
                })
            ).rejects.toMatchObject({
                name: "AbortError"
            });

            // Only token retrieval was attempted.
            // The protected write must not be submitted.

            expect(fetchSpy).toHaveBeenCalledTimes(1);

            expect(fetchSpy.mock.calls[0][0])
                .toBe("/api/auth/csrf");

        } finally {

            fetchSpy.mockRestore();
        }
    });


    it.each([
        ["POST", csrfPost],
        ["PUT", csrfPut],
        ["PATCH", csrfPatch],
        ["DELETE", csrfDelete]
    ])(
        "forwards the same cancellation signal for %s requests",
        async (method, helper) => {

            mockToken();

            const controller = new AbortController();

            server.use(

                http.all("/api/test", ({ request }) => {

                    return HttpResponse.json({
                        method: request.method,
                        success: true
                    });
                })
            );

            const fetchSpy = vi.spyOn(globalThis, "fetch");

            try {

                const options = {
                    signal: controller.signal
                };

                const result = method === "DELETE"

                    ? await helper("/test", options)

                    : await helper(
                        "/test",
                        { name: "Test Customer" },
                        options
                    );

                expect(result).toEqual({
                    method,
                    success: true
                });

                expect(fetchSpy)
                    .toHaveBeenCalledTimes(2);

                expect(fetchSpy)
                    .toHaveBeenNthCalledWith(
                        1,
                        "/api/auth/csrf",
                        expect.objectContaining({
                            method: "GET",
                            signal: controller.signal
                        })
                    );

                expect(fetchSpy)
                    .toHaveBeenNthCalledWith(
                        2,
                        "/api/test",
                        expect.objectContaining({
                            method,
                            signal: controller.signal
                        })
                    );

            } finally {

                fetchSpy.mockRestore();
            }
        }
    );

});
