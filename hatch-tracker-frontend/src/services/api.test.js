
import { describe, it, expect, vi } from "vitest";

import {
    ApiError,
    apiRequest,
    apiGet,
    apiPost,
    apiPut,
    apiPatch,
    apiDelete,
    getHealthStatus
} from "./api";


function mockJson(data, status = 200, headers = {}) {

    return vi.spyOn(globalThis, "fetch")
        .mockResolvedValue(
            new Response(JSON.stringify(data), {
                status,
                headers: {
                    "Content-Type": "application/json",
                    ...headers
                }
            })
        );

}


// ==========================================
// API ERROR
// ==========================================

describe("ApiError", () => {

    it("stores default error properties", () => {

        const error = new ApiError("Test error");

        expect(error).toBeInstanceOf(Error);
        expect(error.name).toBe("ApiError");
        expect(error.message).toBe("Test error");
        expect(error.status).toBe(0);
        expect(error.data).toBeNull();
        expect(error.retryAfter).toBeNull();

    });


    it("stores supplied error properties", () => {

        const data = { message: "Rate limited" };

        const error = new ApiError(
            "Rate limited",
            429,
            data,
            60
        );

        expect(error.status).toBe(429);
        expect(error.data).toEqual(data);
        expect(error.retryAfter).toBe(60);

    });

});


// ==========================================
// ENDPOINT VALIDATION
// ==========================================

describe("API endpoint validation", () => {

    it.each([
        null,
        undefined,
        123,
        "",
        "health",
        "https://example.com",
        "//example.com",
        "/../admin",
        "/./admin",
        "/customers/../admin",
        "/customers\\admin"
    ])("rejects invalid endpoint %s", async endpoint => {

        const fetchMock = vi.spyOn(globalThis, "fetch");

        await expect(
            apiRequest(endpoint)
        ).rejects.toThrow("Invalid API endpoint.");

        expect(fetchMock).not.toHaveBeenCalled();

    });


    it("accepts a valid internal endpoint", async () => {

        const fetchMock = mockJson({ success: true });

        await apiRequest("/customers");

        expect(fetchMock).toHaveBeenCalledWith(
            "/api/customers",
            expect.any(Object)
        );

    });


    it("accepts query parameters", async () => {

        const fetchMock = mockJson([]);

        await apiGet("/customers?page=1");

        expect(fetchMock).toHaveBeenCalledWith(
            "/api/customers?page=1",
            expect.any(Object)
        );

    });

});


// ==========================================
// HTTP CONFIGURATION
// ==========================================

describe("API request configuration", () => {

    it("uses secure default fetch options", async () => {

        const fetchMock = mockJson({ success: true });

        await apiRequest("/health");

        expect(fetchMock).toHaveBeenCalledWith(
            "/api/health",
            expect.objectContaining({
                method: "GET",
                credentials: "same-origin",
                cache: "no-store",
                redirect: "error"
            })
        );

        const options = fetchMock.mock.calls[0][1];

        expect(
            options.headers.get("Accept")
        ).toBe("application/json");

    });


    it("preserves custom request headers", async () => {

        const fetchMock = mockJson({ success: true });

        await apiGet("/health", {
            headers: {
                "X-Test-Header": "test-value"
            }
        });

        const options = fetchMock.mock.calls[0][1];

        expect(
            options.headers.get("X-Test-Header")
        ).toBe("test-value");

    });


    it("converts HTTP methods to uppercase", async () => {

        const fetchMock = mockJson({ success: true });

        await apiRequest("/customers", {
            method: "post"
        });

        expect(fetchMock.mock.calls[0][1].method)
            .toBe("POST");

    });


    it("forwards AbortSignal", async () => {

        const fetchMock = mockJson({ success: true });

        const controller = new AbortController();

        await apiGet("/health", {
            signal: controller.signal
        });

        expect(fetchMock.mock.calls[0][1].signal)
            .toBe(controller.signal);

    });

});


// ==========================================
// REQUEST BODY SERIALIZATION
// ==========================================

describe("API request body serialization", () => {

    it("serializes JSON objects", async () => {

        const fetchMock = mockJson({ success: true });

        const customer = {
            name: "Test Customer",
            totalEggs: 100
        };

        await apiPost("/customers", customer);

        const options = fetchMock.mock.calls[0][1];

        expect(options.body)
            .toBe(JSON.stringify(customer));

        expect(options.headers.get("Content-Type"))
            .toBe("application/json");

    });


    it("preserves URLSearchParams", async () => {

        const fetchMock = mockJson({ success: true });

        const body = new URLSearchParams({
            mobileNumber: "9123456789",
            password: "TestPassword123"
        });

        await apiPost("/auth/login", body);

        expect(fetchMock.mock.calls[0][1].body)
            .toBe(body);

    });


    it("preserves FormData", async () => {

        const fetchMock = mockJson({ success: true });

        const body = new FormData();

        body.append("name", "Test Customer");

        await apiPost("/upload", body);

        const options = fetchMock.mock.calls[0][1];

        expect(options.body).toBe(body);

        expect(options.headers.has("Content-Type"))
            .toBe(false);

    });


    it("preserves Blob bodies", async () => {

        const fetchMock = mockJson({ success: true });

        const body = new Blob(["test content"], {
            type: "text/plain"
        });

        await apiPost("/upload", body);

        expect(fetchMock.mock.calls[0][1].body)
            .toBe(body);

    });


    it("preserves string bodies", async () => {

        const fetchMock = mockJson({ success: true });

        await apiPost("/test", "sample text");

        expect(fetchMock.mock.calls[0][1].body)
            .toBe("sample text");

    });


    it("supports null request bodies", async () => {

        const fetchMock = mockJson({ success: true });

        await apiPost("/test", null);

        expect(fetchMock.mock.calls[0][1].body)
            .toBeNull();

    });

});


// ==========================================
// HTTP METHOD HELPERS
// ==========================================

describe("HTTP method helpers", () => {

    it.each([
        ["GET", apiGet],
        ["POST", apiPost],
        ["PUT", apiPut],
        ["PATCH", apiPatch],
        ["DELETE", apiDelete]
    ])("supports the %s method", async (method, helper) => {

        const fetchMock = mockJson({ success: true });

        if (["POST", "PUT", "PATCH"].includes(method)) {

            await helper("/customers", { name: "Test" });

        } else {

            await helper("/customers");

        }

        expect(fetchMock.mock.calls[0][1].method)
            .toBe(method);

    });


    it("calls the health endpoint", async () => {

        const data = {
            application: "Hatch_Tracker",
            backend: "UP",
            database: "CONNECTED"
        };

        const fetchMock = mockJson(data);

        await expect(getHealthStatus())
            .resolves.toEqual(data);

        expect(fetchMock.mock.calls[0][0])
            .toBe("/api/health");

    });

});


// ==========================================
// RESPONSE HANDLING
// ==========================================

describe("API response handling", () => {

    it("parses successful JSON responses", async () => {

        mockJson({ success: true });

        await expect(apiGet("/test"))
            .resolves.toEqual({ success: true });

    });


    it("supports application/problem+json", async () => {

        mockJson(
            { success: true },
            200,
            { "Content-Type": "application/problem+json" }
        );

        await expect(apiGet("/test"))
            .resolves.toEqual({ success: true });

    });


    it("supports plain text responses", async () => {

        vi.spyOn(globalThis, "fetch")
            .mockResolvedValue(
                new Response("Hello", {
                    status: 200,
                    headers: {
                        "Content-Type": "text/plain"
                    }
                })
            );

        await expect(apiGet("/test"))
            .resolves.toBe("Hello");

    });


    it.each([204, 205])(
        "returns null for HTTP %s",
        async status => {

            vi.spyOn(globalThis, "fetch")
                .mockResolvedValue(
                    new Response(null, { status })
                );

            await expect(apiGet("/test"))
                .resolves.toBeNull();

        }
    );


    it("rejects malformed JSON responses", async () => {

        vi.spyOn(globalThis, "fetch")
            .mockResolvedValue(
                new Response("{invalid-json", {
                    status: 200,
                    headers: {
                        "Content-Type": "application/json"
                    }
                })
            );

        await expect(apiGet("/test"))
            .rejects.toMatchObject({
                name: "ApiError",
                status: 200,
                message: "Invalid response received from the server."
            });

    });

});


// ==========================================
// HTTP ERROR HANDLING
// ==========================================

describe("API HTTP error handling", () => {

    it.each([
        [400, "Invalid request data."],
        [401, "Authentication required."],
        [403, "Access denied."],
        [404, "Requested resource not found."],
        [409, "Request conflict."],
        [429, "Too many requests. Please try again later."],
        [500, "Internal server error."],
        [502, "Server temporarily unavailable."],
        [503, "Server temporarily unavailable."],
        [504, "Server temporarily unavailable."],
        [418, "Request could not be completed."]
    ])("handles HTTP %s", async (status, message) => {

        mockJson({}, status);

        await expect(apiGet("/test"))
            .rejects.toMatchObject({
                name: "ApiError",
                status,
                message
            });

    });


    it("preserves safe client error messages", async () => {

        mockJson({
            message: "Invalid customer name."
        }, 400);

        await expect(apiGet("/test"))
            .rejects.toMatchObject({
                status: 400,
                message: "Invalid customer name."
            });

    });


    it("does not use internal server details as the error message", async () => {

        mockJson({
            message: "Internal database exception"
        }, 500);

        await expect(apiGet("/test"))
            .rejects.toMatchObject({
                status: 500,
                message: "Internal server error."
            });

    });


    it("preserves the original error response data", async () => {

        const data = {
            message: "Validation failed",
            field: "totalEggs"
        };

        mockJson(data, 400);

        await expect(apiGet("/test"))
            .rejects.toMatchObject({
                status: 400,
                data
            });

    });

});


// ==========================================
// RATE LIMITING
// ==========================================

describe("API rate limiting", () => {

    it("parses numeric Retry-After headers", async () => {

        mockJson({}, 429, {
            "Retry-After": "900"
        });

        await expect(apiGet("/test"))
            .rejects.toMatchObject({
                status: 429,
                retryAfter: 900
            });

    });


    it.each([
        "invalid",
        "-10",
        "1.5",
        "Wed, 25 Nov 2026 12:00:00 GMT"
    ])("ignores unsupported Retry-After value %s", async value => {

        mockJson({}, 429, {
            "Retry-After": value
        });

        await expect(apiGet("/test"))
            .rejects.toMatchObject({
                status: 429,
                retryAfter: null
            });

    });


    it("supports missing Retry-After headers", async () => {

        mockJson({}, 429);

        await expect(apiGet("/test"))
            .rejects.toMatchObject({
                status: 429,
                retryAfter: null
            });

    });

});


// ==========================================
// NETWORK ERRORS AND CANCELLATION
// ==========================================

describe("API network errors", () => {

    it("handles network connection failures", async () => {

        vi.spyOn(globalThis, "fetch")
            .mockRejectedValue(
                new TypeError("Failed to fetch")
            );

        await expect(apiGet("/health"))
            .rejects.toMatchObject({
                name: "ApiError",
                status: 0,
                message: "Unable to connect to the server. Check your connection."
            });

    });


    it("preserves aborted fetch requests", async () => {

        const error = new DOMException(
            "Request aborted",
            "AbortError"
        );

        vi.spyOn(globalThis, "fetch")
            .mockRejectedValue(error);

        await expect(apiGet("/health"))
            .rejects.toBe(error);

    });


    it("preserves cancellation during response parsing", async () => {

        const error = new DOMException(
            "Request aborted",
            "AbortError"
        );

        const response = new Response("{}", {
            headers: {
                "Content-Type": "application/json"
            }
        });

        vi.spyOn(response, "json")
            .mockRejectedValue(error);

        vi.spyOn(globalThis, "fetch")
            .mockResolvedValue(response);

        await expect(apiGet("/health"))
            .rejects.toBe(error);

    });

});
