import {
    describe,
    it,
    expect,
    vi,
    beforeEach
} from "vitest";

import {
    renderHook,
    act,
    waitFor
} from "@testing-library/react";

import AuthProvider from "./AuthProvider";

import useAuth from "../hooks/useAuth";

import * as authService from "../services/authService";

import { ApiError } from "../services/api";


// ==========================================
// MOCK AUTHENTICATION SERVICES
// ==========================================

vi.mock("../services/authService", () => ({
    checkSession: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn()
}));


// ==========================================
// TEST DATA
// ==========================================

const ADMIN = {
    authenticated: true,
    id: 1,
    name: "Test Administrator",
    mobileNumber: "9123456789",
    role: "ADMIN"
};

const OLD_PASSWORD = "OldTestPassword123";
const NEW_PASSWORD = "NewTestPassword456";


// ==========================================
// TEST HELPERS
// ==========================================

function deferred() {

    let resolve;
    let reject;

    const promise = new Promise((res, rej) => {

        resolve = res;
        reject = rej;

    });

    return {
        promise,
        resolve,
        reject
    };

}


function renderAuth() {

    return renderHook(
        () => useAuth(),
        {
            wrapper: AuthProvider
        }
    );

}


async function initializeAuth(admin = null) {

    authService.checkSession.mockResolvedValue(admin);

    const hook = renderAuth();

    await waitFor(() => {

        expect(hook.result.current.status).toBe(
            admin
                ? "authenticated"
                : "unauthenticated"
        );

    });

    return hook;

}


beforeEach(() => {

    vi.resetAllMocks();

    authService.checkSession.mockResolvedValue(null);

    authService.login.mockResolvedValue(ADMIN);

    authService.logout.mockResolvedValue({
        authenticated: false
    });

    authService.changePassword.mockResolvedValue({
        success: true,
        authenticated: false
    });

});


// ==========================================
// INITIAL AUTHENTICATION STATE
// ==========================================

describe("Initial authentication state", () => {

    it("starts in loading state", async () => {

        const request = deferred();

        authService.checkSession.mockReturnValue(
            request.promise
        );

        const { result } = renderAuth();

        expect(result.current.status).toBe("loading");

        expect(result.current.isLoading).toBe(true);

        expect(result.current.isAuthenticated).toBe(false);

        expect(result.current.admin).toBeNull();

        expect(result.current.busy).toBe(false);

        expect(result.current.error).toBe("");

        await act(async () => {

            request.resolve(null);

        });

    });


    it("restores an existing administrator session", async () => {

        const { result } = await initializeAuth(ADMIN);

        expect(result.current.admin).toEqual(ADMIN);

        expect(result.current.isAuthenticated).toBe(true);

        expect(result.current.isLoading).toBe(false);

        expect(result.current.error).toBe("");

    });


    it("sets unauthenticated state when no session exists", async () => {

        const { result } = await initializeAuth();

        expect(result.current.admin).toBeNull();

        expect(result.current.isAuthenticated).toBe(false);

        expect(result.current.isLoading).toBe(false);

    });


    it("handles initial session verification failure", async () => {

        authService.checkSession.mockRejectedValue(
            new ApiError("Server unavailable.", 503)
        );

        const { result } = renderAuth();

        await waitFor(() => {

            expect(result.current.status).toBe("error");

        });

        expect(result.current.admin).toBeNull();

        expect(result.current.error).toBe(
            "Server unavailable."
        );

        expect(result.current.isAuthenticated).toBe(false);

    });


    it("passes an AbortSignal to the initial session check", async () => {

        await initializeAuth();

        const options =
            authService.checkSession.mock.calls[0][0];

        expect(options.signal).toBeInstanceOf(AbortSignal);

        expect(options.signal.aborted).toBe(false);

    });


    it("aborts the initial session request on unmount", () => {

        const request = deferred();

        authService.checkSession.mockReturnValue(
            request.promise
        );

        const { unmount } = renderAuth();

        const signal =
            authService.checkSession.mock.calls[0][0].signal;

        expect(signal.aborted).toBe(false);

        unmount();

        expect(signal.aborted).toBe(true);

    });


    it("ignores an initial AbortError", async () => {

        const request = deferred();

        authService.checkSession.mockReturnValue(
            request.promise
        );

        const { result } = renderAuth();

        await act(async () => {

            request.reject(
                new DOMException("Aborted", "AbortError")
            );

        });

        expect(result.current.error).toBe("");

        expect(result.current.admin).toBeNull();

    });

});


// ==========================================
// ADMINISTRATOR LOGIN
// ==========================================

describe("AuthProvider login", () => {

    it("authenticates the administrator successfully", async () => {

        const { result } = await initializeAuth();

        let response;

        await act(async () => {

            response = await result.current.login(
                ADMIN.mobileNumber,
                OLD_PASSWORD
            );

        });

        expect(response).toEqual(ADMIN);

        expect(result.current.admin).toEqual(ADMIN);

        expect(result.current.status).toBe("authenticated");

        expect(result.current.isAuthenticated).toBe(true);

        expect(result.current.busy).toBe(false);

        expect(result.current.error).toBe("");

    });


    it("forwards login credentials to the service", async () => {

        const { result } = await initializeAuth();

        await act(async () => {

            await result.current.login(
                ADMIN.mobileNumber,
                OLD_PASSWORD
            );

        });

        expect(authService.login).toHaveBeenCalledWith(
            ADMIN.mobileNumber,
            OLD_PASSWORD
        );

    });


    it("sets busy state while login is running", async () => {

        const { result } = await initializeAuth();

        const request = deferred();

        authService.login.mockReturnValue(request.promise);

        let operation;

        act(() => {

            operation = result.current.login(
                ADMIN.mobileNumber,
                OLD_PASSWORD
            );

        });

        expect(result.current.busy).toBe(true);

        await act(async () => {

            request.resolve(ADMIN);

            await operation;

        });

        expect(result.current.busy).toBe(false);

        expect(result.current.isAuthenticated).toBe(true);

    });


    it.each([400, 401, 429])(
        "handles login HTTP %s as unauthenticated",
        async status => {

            const { result } = await initializeAuth();

            const error = new ApiError(
                "Login rejected.",
                status
            );

            authService.login.mockRejectedValue(error);

            await act(async () => {

                await expect(
                    result.current.login(
                        ADMIN.mobileNumber,
                        OLD_PASSWORD
                    )
                ).rejects.toBe(error);

            });

            expect(result.current.status)
                .toBe("unauthenticated");

            expect(result.current.admin).toBeNull();

            expect(result.current.error)
                .toBe("Login rejected.");

            expect(result.current.busy).toBe(false);

        }
    );


    it.each([0, 403, 500, 503])(
        "handles login HTTP %s as an error state",
        async status => {

            const { result } = await initializeAuth();

            const error = new ApiError(
                "Login unavailable.",
                status
            );

            authService.login.mockRejectedValue(error);

            await act(async () => {

                await expect(
                    result.current.login(
                        ADMIN.mobileNumber,
                        OLD_PASSWORD
                    )
                ).rejects.toBe(error);

            });

            expect(result.current.status).toBe("error");

            expect(result.current.admin).toBeNull();

            expect(result.current.isAuthenticated).toBe(false);

            expect(result.current.error)
                .toBe("Login unavailable.");

            expect(result.current.busy).toBe(false);

        }
    );


    it("handles unexpected non-ApiError login failures", async () => {

        const { result } = await initializeAuth();

        const error = new Error("Unexpected failure.");

        authService.login.mockRejectedValue(error);

        await act(async () => {

            await expect(
                result.current.login(
                    ADMIN.mobileNumber,
                    OLD_PASSWORD
                )
            ).rejects.toBe(error);

        });

        expect(result.current.status).toBe("error");

        expect(result.current.error).toBe(
            "Unexpected failure."
        );

        expect(result.current.busy).toBe(false);

    });


    it("clears previous errors after successful login", async () => {

        const { result } = await initializeAuth();

        authService.login.mockRejectedValueOnce(
            new ApiError("Invalid credentials.", 401)
        );

        await act(async () => {

            await expect(
                result.current.login(
                    ADMIN.mobileNumber,
                    "WrongPassword"
                )
            ).rejects.toThrow("Invalid credentials.");

        });

        expect(result.current.error).toBe(
            "Invalid credentials."
        );

        await act(async () => {

            await result.current.login(
                ADMIN.mobileNumber,
                OLD_PASSWORD
            );

        });

        expect(result.current.error).toBe("");

        expect(result.current.isAuthenticated).toBe(true);

    });

});


// ==========================================
// ADMINISTRATOR LOGOUT
// ==========================================

describe("AuthProvider logout", () => {

    it("clears administrator state after logout", async () => {

        const { result } = await initializeAuth(ADMIN);

        await act(async () => {

            await result.current.logout();

        });

        expect(result.current.admin).toBeNull();

        expect(result.current.status)
            .toBe("unauthenticated");

        expect(result.current.isAuthenticated).toBe(false);

        expect(result.current.busy).toBe(false);

    });


    it("returns the logout service response", async () => {

        const { result } = await initializeAuth(ADMIN);

        let response;

        await act(async () => {

            response = await result.current.logout();

        });

        expect(response).toEqual({
            authenticated: false
        });

        expect(authService.logout)
            .toHaveBeenCalledTimes(1);

    });


    it("treats HTTP 401 as an already expired session", async () => {

        const { result } = await initializeAuth(ADMIN);

        authService.logout.mockRejectedValue(
            new ApiError("Session expired.", 401)
        );

        await act(async () => {

            await expect(
                result.current.logout()
            ).resolves.toBeUndefined();

        });

        expect(result.current.admin).toBeNull();

        expect(result.current.status)
            .toBe("unauthenticated");

        expect(result.current.error).toBe("");

        expect(result.current.busy).toBe(false);

    });


    it.each([0, 403, 500])(
        "hides protected content when logout fails with HTTP %s",
        async status => {

            const { result } = await initializeAuth(ADMIN);

            const error = new ApiError(
                "Logout could not be confirmed.",
                status
            );

            authService.logout.mockRejectedValue(error);

            await act(async () => {

                await expect(
                    result.current.logout()
                ).rejects.toBe(error);

            });

            expect(result.current.admin).toBeNull();

            expect(result.current.status).toBe("error");

            expect(result.current.isAuthenticated).toBe(false);

            expect(result.current.error).toBe(
                "Logout could not be confirmed."
            );

            expect(result.current.busy).toBe(false);

        }
    );


    it("maintains busy state during logout", async () => {

        const { result } = await initializeAuth(ADMIN);

        const request = deferred();

        authService.logout.mockReturnValue(request.promise);

        let operation;

        act(() => {

            operation = result.current.logout();

        });

        expect(result.current.busy).toBe(true);

        await act(async () => {

            request.resolve({
                authenticated: false
            });

            await operation;

        });

        expect(result.current.busy).toBe(false);

    });

});


// ==========================================
// PASSWORD CHANGE
// ==========================================

describe("AuthProvider password change", () => {

    it("invalidates authentication after successful password change", async () => {

        const { result } = await initializeAuth(ADMIN);

        await act(async () => {

            await result.current.changePassword(
                OLD_PASSWORD,
                NEW_PASSWORD,
                NEW_PASSWORD
            );

        });

        expect(result.current.admin).toBeNull();

        expect(result.current.status)
            .toBe("unauthenticated");

        expect(result.current.isAuthenticated).toBe(false);

        expect(result.current.busy).toBe(false);

    });


    it("forwards all password fields to the service", async () => {

        const { result } = await initializeAuth(ADMIN);

        await act(async () => {

            await result.current.changePassword(
                OLD_PASSWORD,
                NEW_PASSWORD,
                NEW_PASSWORD
            );

        });

        expect(
            authService.changePassword
        ).toHaveBeenCalledWith(
            OLD_PASSWORD,
            NEW_PASSWORD,
            NEW_PASSWORD
        );

    });


    it("returns the successful password change response", async () => {

        const { result } = await initializeAuth(ADMIN);

        let response;

        await act(async () => {

            response = await result.current.changePassword(
                OLD_PASSWORD,
                NEW_PASSWORD,
                NEW_PASSWORD
            );

        });

        expect(response).toEqual({
            success: true,
            authenticated: false
        });

    });


    it.each([400, 429])(
        "preserves the session after password change HTTP %s",
        async status => {

            const { result } = await initializeAuth(ADMIN);

            const error = new ApiError(
                "Password change rejected.",
                status
            );

            authService.changePassword
                .mockRejectedValue(error);

            await act(async () => {

                await expect(
                    result.current.changePassword(
                        OLD_PASSWORD,
                        NEW_PASSWORD,
                        NEW_PASSWORD
                    )
                ).rejects.toBe(error);

            });

            expect(result.current.admin).toEqual(ADMIN);

            expect(result.current.isAuthenticated).toBe(true);

            expect(result.current.status)
                .toBe("authenticated");

            expect(result.current.error)
                .toBe("Password change rejected.");

            expect(result.current.busy).toBe(false);

        }
    );


    it("invalidates the session after password change HTTP 401", async () => {

        const { result } = await initializeAuth(ADMIN);

        const error = new ApiError(
            "Session expired.",
            401
        );

        authService.changePassword.mockRejectedValue(error);

        await act(async () => {

            await expect(
                result.current.changePassword(
                    OLD_PASSWORD,
                    NEW_PASSWORD,
                    NEW_PASSWORD
                )
            ).rejects.toBe(error);

        });

        expect(result.current.admin).toBeNull();

        expect(result.current.status)
            .toBe("unauthenticated");

        expect(result.current.error).toBe("");

        expect(result.current.busy).toBe(false);

    });


    it.each([0, 403, 500, 503])(
        "hides protected content after uncertain password change HTTP %s",
        async status => {

            const { result } = await initializeAuth(ADMIN);

            const error = new ApiError(
                "Password change unavailable.",
                status
            );

            authService.changePassword
                .mockRejectedValue(error);

            await act(async () => {

                await expect(
                    result.current.changePassword(
                        OLD_PASSWORD,
                        NEW_PASSWORD,
                        NEW_PASSWORD
                    )
                ).rejects.toBe(error);

            });

            expect(result.current.admin).toBeNull();

            expect(result.current.status).toBe("error");

            expect(result.current.isAuthenticated).toBe(false);

            expect(result.current.error)
                .toBe("Password change unavailable.");

            expect(result.current.busy).toBe(false);

        }
    );


    it("maintains busy state during password change", async () => {

        const { result } = await initializeAuth(ADMIN);

        const request = deferred();

        authService.changePassword.mockReturnValue(
            request.promise
        );

        let operation;

        act(() => {

            operation = result.current.changePassword(
                OLD_PASSWORD,
                NEW_PASSWORD,
                NEW_PASSWORD
            );

        });

        expect(result.current.busy).toBe(true);

        await act(async () => {

            request.resolve({
                success: true,
                authenticated: false
            });

            await operation;

        });

        expect(result.current.busy).toBe(false);

    });

});


// ==========================================
// MANUAL SESSION REFRESH
// ==========================================

describe("AuthProvider session refresh", () => {

    it("restores an authenticated session", async () => {

        const { result } = await initializeAuth();

        authService.checkSession.mockResolvedValue(ADMIN);

        await act(async () => {

            await expect(
                result.current.refreshSession()
            ).resolves.toEqual(ADMIN);

        });

        expect(result.current.admin).toEqual(ADMIN);

        expect(result.current.isAuthenticated).toBe(true);

    });


    it("clears an expired session", async () => {

        const { result } = await initializeAuth(ADMIN);

        authService.checkSession.mockResolvedValue(null);

        await act(async () => {

            await result.current.refreshSession();

        });

        expect(result.current.admin).toBeNull();

        expect(result.current.status)
            .toBe("unauthenticated");

    });


    it("recovers from an initial connection error", async () => {

        authService.checkSession.mockRejectedValueOnce(
            new ApiError("Connection failed.", 0)
        );

        const { result } = renderAuth();

        await waitFor(() => {

            expect(result.current.status).toBe("error");

        });

        authService.checkSession.mockResolvedValue(ADMIN);

        await act(async () => {

            await result.current.refreshSession();

        });

        expect(result.current.status).toBe("authenticated");

        expect(result.current.error).toBe("");

    });


    it("sets loading state while refreshing", async () => {

        const { result } = await initializeAuth(ADMIN);

        const request = deferred();

        authService.checkSession.mockReturnValue(
            request.promise
        );

        let operation;

        act(() => {

            operation = result.current.refreshSession();

        });

        expect(result.current.status).toBe("loading");

        expect(result.current.isLoading).toBe(true);

        expect(result.current.isAuthenticated).toBe(false);

        await act(async () => {

            request.resolve(ADMIN);

            await operation;

        });

        expect(result.current.isLoading).toBe(false);

    });


    it("handles session refresh failure", async () => {

        const { result } = await initializeAuth(ADMIN);

        authService.checkSession.mockRejectedValue(
            new ApiError("Refresh failed.", 500)
        );

        await act(async () => {

            await result.current.refreshSession();

        });

        expect(result.current.admin).toBeNull();

        expect(result.current.status).toBe("error");

        expect(result.current.error).toBe(
            "Refresh failed."
        );

    });


    it("forwards a caller-supplied AbortSignal", async () => {

        const { result } = await initializeAuth();

        const controller = new AbortController();

        await act(async () => {

            await result.current.refreshSession(
                controller.signal
            );

        });

        expect(
            authService.checkSession
        ).toHaveBeenLastCalledWith({
            signal: controller.signal
        });

    });


    it("ignores an aborted refresh result", async () => {

        const { result } = await initializeAuth();

        const request = deferred();

        const controller = new AbortController();

        authService.checkSession.mockReturnValue(
            request.promise
        );

        let operation;

        act(() => {

            operation = result.current.refreshSession(
                controller.signal
            );

        });

        controller.abort();

        await act(async () => {

            request.resolve(ADMIN);

            await operation;

        });

        expect(result.current.admin).toBeNull();

        expect(result.current.isAuthenticated).toBe(false);

        expect(result.current.error).toBe("");

    });


    it("ignores AbortError during refresh", async () => {

        const { result } = await initializeAuth();

        authService.checkSession.mockRejectedValue(
            new DOMException("Aborted", "AbortError")
        );

        await act(async () => {

            await result.current.refreshSession();

        });

        expect(result.current.error).toBe("");

        expect(result.current.admin).toBeNull();

    });

});


// ==========================================
// CONCURRENT OPERATIONS
// ==========================================

describe("Authentication operation locking", () => {

    it("prevents duplicate simultaneous login requests", async () => {

        const { result } = await initializeAuth();

        const request = deferred();

        authService.login.mockReturnValue(request.promise);

        let firstOperation;

        act(() => {

            firstOperation = result.current.login(
                ADMIN.mobileNumber,
                OLD_PASSWORD
            );

        });

        await act(async () => {

            await expect(
                result.current.login(
                    ADMIN.mobileNumber,
                    OLD_PASSWORD
                )
            ).rejects.toThrow(
                "Another authentication operation is in progress."
            );

        });

        expect(authService.login).toHaveBeenCalledTimes(1);

        expect(result.current.busy).toBe(true);

        await act(async () => {

            request.resolve(ADMIN);

            await firstOperation;

        });

        expect(result.current.busy).toBe(false);

    });


    it("prevents logout during an active login", async () => {

        const { result } = await initializeAuth();

        const request = deferred();

        authService.login.mockReturnValue(request.promise);

        let operation;

        act(() => {

            operation = result.current.login(
                ADMIN.mobileNumber,
                OLD_PASSWORD
            );

        });

        await act(async () => {

            await expect(
                result.current.logout()
            ).rejects.toThrow(
                "Another authentication operation is in progress."
            );

        });

        expect(authService.logout).not.toHaveBeenCalled();

        await act(async () => {

            request.resolve(ADMIN);

            await operation;

        });

    });


    it("prevents password change during an active logout", async () => {

        const { result } = await initializeAuth(ADMIN);

        const request = deferred();

        authService.logout.mockReturnValue(request.promise);

        let operation;

        act(() => {

            operation = result.current.logout();

        });

        await act(async () => {

            await expect(
                result.current.changePassword(
                    OLD_PASSWORD,
                    NEW_PASSWORD,
                    NEW_PASSWORD
                )
            ).rejects.toThrow(
                "Another authentication operation is in progress."
            );

        });

        expect(
            authService.changePassword
        ).not.toHaveBeenCalled();

        await act(async () => {

            request.resolve({
                authenticated: false
            });

            await operation;

        });

    });


    it("skips session refresh during an authentication operation", async () => {

        const { result } = await initializeAuth();

        const request = deferred();

        authService.login.mockReturnValue(request.promise);

        let operation;

        act(() => {

            operation = result.current.login(
                ADMIN.mobileNumber,
                OLD_PASSWORD
            );

        });

        const previousCalls =
            authService.checkSession.mock.calls.length;

        await act(async () => {

            await result.current.refreshSession();

        });

        expect(
            authService.checkSession
        ).toHaveBeenCalledTimes(previousCalls);

        await act(async () => {

            request.resolve(ADMIN);

            await operation;

        });

    });


    it("releases the operation lock after failure", async () => {

        const { result } = await initializeAuth();

        authService.login.mockRejectedValueOnce(
            new ApiError("Invalid credentials.", 401)
        );

        await act(async () => {

            await expect(
                result.current.login(
                    ADMIN.mobileNumber,
                    "WrongPassword"
                )
            ).rejects.toThrow("Invalid credentials.");

        });

        expect(result.current.busy).toBe(false);

        await act(async () => {

            await result.current.login(
                ADMIN.mobileNumber,
                OLD_PASSWORD
            );

        });

        expect(result.current.isAuthenticated).toBe(true);

        expect(authService.login).toHaveBeenCalledTimes(2);

    });

});


// ==========================================
// STALE SESSION RESPONSES
// ==========================================

describe("Authentication race condition protection", () => {

    it("ignores an older refresh result after a newer refresh", async () => {

        const { result } = await initializeAuth();

        const older = deferred();
        const newer = deferred();

        authService.checkSession
            .mockReturnValueOnce(older.promise)
            .mockReturnValueOnce(newer.promise);

        let firstOperation;
        let secondOperation;

        act(() => {

            firstOperation = result.current.refreshSession();

            secondOperation = result.current.refreshSession();

        });

        await act(async () => {

            newer.resolve(ADMIN);

            await secondOperation;

        });

        await act(async () => {

            older.resolve(null);

            await firstOperation;

        });

        expect(result.current.admin).toEqual(ADMIN);

        expect(result.current.isAuthenticated).toBe(true);

    });


    it("ignores a stale session refresh failure", async () => {

        const { result } = await initializeAuth();

        const older = deferred();
        const newer = deferred();

        authService.checkSession
            .mockReturnValueOnce(older.promise)
            .mockReturnValueOnce(newer.promise);

        let firstOperation;
        let secondOperation;

        act(() => {

            firstOperation = result.current.refreshSession();

            secondOperation = result.current.refreshSession();

        });

        await act(async () => {

            newer.resolve(ADMIN);

            await secondOperation;

        });

        await act(async () => {

            older.reject(
                new ApiError("Old request failed.", 500)
            );

            await firstOperation;

        });

        expect(result.current.isAuthenticated).toBe(true);

        expect(result.current.error).toBe("");

    });


    it("prevents an old initial session response from overriding login", async () => {

        const initialRequest = deferred();

        authService.checkSession.mockReturnValue(
            initialRequest.promise
        );

        const { result } = renderAuth();

        await act(async () => {

            await result.current.login(
                ADMIN.mobileNumber,
                OLD_PASSWORD
            );

        });

        await act(async () => {

            initialRequest.resolve(null);

        });

        expect(result.current.admin).toEqual(ADMIN);

        expect(result.current.isAuthenticated).toBe(true);

    });


    it("ignores an initial session failure after successful login", async () => {

        const initialRequest = deferred();

        authService.checkSession.mockReturnValue(
            initialRequest.promise
        );

        const { result } = renderAuth();

        await act(async () => {

            await result.current.login(
                ADMIN.mobileNumber,
                OLD_PASSWORD
            );

        });

        await act(async () => {

            initialRequest.reject(
                new ApiError("Old request failed.", 500)
            );

        });

        expect(result.current.isAuthenticated).toBe(true);

        expect(result.current.error).toBe("");

    });


    it("prevents stale refresh responses from restoring a logged-out session", async () => {

        const { result } = await initializeAuth(ADMIN);

        const request = deferred();

        authService.checkSession.mockReturnValue(
            request.promise
        );

        let refreshOperation;

        act(() => {

            refreshOperation =
                result.current.refreshSession();

        });

        await act(async () => {

            await result.current.logout();

        });

        await act(async () => {

            request.resolve(ADMIN);

            await refreshOperation;

        });

        expect(result.current.admin).toBeNull();

        expect(result.current.status)
            .toBe("unauthenticated");

    });


    it("ignores stale session responses after manual invalidation", async () => {

        const { result } = await initializeAuth(ADMIN);

        const request = deferred();

        authService.checkSession.mockReturnValue(
            request.promise
        );

        let operation;

        act(() => {

            operation = result.current.refreshSession();

        });

        act(() => {

            result.current.invalidateSession();

        });

        await act(async () => {

            request.resolve(ADMIN);

            await operation;

        });

        expect(result.current.admin).toBeNull();

        expect(result.current.isAuthenticated).toBe(false);

    });

});


// ==========================================
// ERROR AND SESSION MANAGEMENT
// ==========================================

describe("Authentication state management", () => {

    it("manually invalidates an authenticated session", async () => {

        const { result } = await initializeAuth(ADMIN);

        act(() => {

            result.current.invalidateSession();

        });

        expect(result.current.admin).toBeNull();

        expect(result.current.status)
            .toBe("unauthenticated");

        expect(result.current.isAuthenticated).toBe(false);

        expect(result.current.error).toBe("");

    });


    it("clears authentication errors without changing status", async () => {

        const { result } = await initializeAuth();

        authService.login.mockRejectedValue(
            new ApiError("Invalid credentials.", 401)
        );

        await act(async () => {

            await expect(
                result.current.login(
                    ADMIN.mobileNumber,
                    "WrongPassword"
                )
            ).rejects.toThrow("Invalid credentials.");

        });

        act(() => {

            result.current.clearError();

        });

        expect(result.current.error).toBe("");

        expect(result.current.status)
            .toBe("unauthenticated");

    });


    it("does not store administrator credentials in browser storage", async () => {

        localStorage.clear();
        sessionStorage.clear();

        const { result } = await initializeAuth();

        await act(async () => {

            await result.current.login(
                ADMIN.mobileNumber,
                OLD_PASSWORD
            );

        });

        expect(localStorage.length).toBe(0);

        expect(sessionStorage.length).toBe(0);

        expect(result.current.isAuthenticated).toBe(true);

    });


    it("exposes all required authentication operations", async () => {

        const { result } = await initializeAuth();

        expect(result.current).toEqual(
            expect.objectContaining({
                admin: null,
                status: "unauthenticated",
                error: "",
                busy: false,
                isAuthenticated: false,
                isLoading: false,
                login: expect.any(Function),
                logout: expect.any(Function),
                changePassword: expect.any(Function),
                refreshSession: expect.any(Function),
                invalidateSession: expect.any(Function),
                clearError: expect.any(Function)
            })
        );

    });

});

// Authentication writes must not overwrite a newer invalidation.
describe("Authentication write race protection", () => {
    const operations = [
        ["login", [ADMIN.mobileNumber, OLD_PASSWORD], ADMIN],
        ["logout", [], { authenticated: false }],
        ["changePassword", [OLD_PASSWORD, NEW_PASSWORD, NEW_PASSWORD],
            { success: true, authenticated: false }]
    ];

    it.each(operations)("discards stale %s success", async (name, args, response) => {
        const { result } = await initializeAuth(name === "login" ? null : ADMIN);
        const request = deferred();
        authService[name].mockReturnValueOnce(request.promise);
        let operation;
        act(() => { operation = result.current[name](...args); });
        const assertion = expect(operation).rejects.toMatchObject({ name: "AbortError" });
        act(() => { result.current.invalidateSession(); });
        expect(result.current.busy).toBe(true);
        await act(async () => {
            request.resolve(response);
            await assertion;
        });
        expect(result.current.status).toBe("unauthenticated");
        expect(result.current.admin).toBeNull();
        expect(result.current.error).toBe("");
        expect(result.current.busy).toBe(false);
    });

    it.each(operations)("discards stale %s failure", async (name, args) => {
        const { result } = await initializeAuth(name === "login" ? null : ADMIN);
        const request = deferred();
        const failure = new ApiError("Delayed failure.", 503);
        authService[name].mockReturnValueOnce(request.promise);
        let operation;
        act(() => { operation = result.current[name](...args); });
        const assertion = expect(operation).rejects.toBe(failure);
        act(() => { result.current.invalidateSession(); });
        await act(async () => {
            request.reject(failure);
            await assertion;
        });
        expect(result.current.status).toBe("unauthenticated");
        expect(result.current.admin).toBeNull();
        expect(result.current.error).toBe("");
        expect(result.current.busy).toBe(false);
    });
});


describe("Authentication request cancellation", () => {

    it("does not start an already aborted refresh", async () => {

        const { result } = await initializeAuth(ADMIN);

        const controller = new AbortController();

        controller.abort();

        const previousCalls =
            authService.checkSession.mock.calls.length;

        await act(async () => {

            await result.current.refreshSession(
                controller.signal
            );
        });

        expect(authService.checkSession)
            .toHaveBeenCalledTimes(previousCalls);

        expect(result.current.isAuthenticated)
            .toBe(true);

        expect(result.current.isLoading)
            .toBe(false);
    });


    it("exits loading immediately when refresh is cancelled", async () => {

        const { result } = await initializeAuth(ADMIN);

        const request = deferred();

        const controller = new AbortController();

        authService.checkSession.mockReturnValue(
            request.promise
        );

        let operation;

        act(() => {

            operation = result.current.refreshSession(
                controller.signal
            );
        });

        expect(result.current.isLoading).toBe(true);

        act(() => {

            controller.abort();
        });

        expect(result.current.isLoading).toBe(false);

        expect(result.current.admin).toBeNull();

        expect(result.current.status)
            .toBe("unauthenticated");

        await act(async () => {

            request.resolve(ADMIN);

            await operation;
        });

        expect(result.current.isAuthenticated)
            .toBe(false);
    });


    it("recovers safely from AbortError", async () => {

        const { result } = await initializeAuth(ADMIN);

        authService.checkSession.mockRejectedValue(
            new DOMException("Aborted", "AbortError")
        );

        await act(async () => {

            await result.current.refreshSession();
        });

        expect(result.current.isLoading).toBe(false);

        expect(result.current.admin).toBeNull();

        expect(result.current.error).toBe("");

        expect(result.current.status)
            .toBe("unauthenticated");
    });


    it("does not let an older cancellation invalidate a newer session", async () => {

        const { result } = await initializeAuth();

        const older = deferred();

        const newer = deferred();

        const controller = new AbortController();

        authService.checkSession
            .mockReturnValueOnce(older.promise)
            .mockReturnValueOnce(newer.promise);

        let firstOperation;
        let secondOperation;

        act(() => {

            firstOperation =
                result.current.refreshSession(
                    controller.signal
                );

            secondOperation =
                result.current.refreshSession();
        });

        await act(async () => {

            newer.resolve(ADMIN);

            await secondOperation;
        });

        act(() => {

            controller.abort();
        });

        await act(async () => {

            older.resolve(null);

            await firstOperation;
        });

        expect(result.current.admin).toEqual(ADMIN);

        expect(result.current.isAuthenticated)
            .toBe(true);
    });


    it("allows session verification after cancellation", async () => {

        const { result } = await initializeAuth();

        authService.checkSession.mockRejectedValueOnce(
            new DOMException("Aborted", "AbortError")
        );

        await act(async () => {

            await result.current.refreshSession();
        });

        expect(result.current.isLoading).toBe(false);

        authService.checkSession.mockResolvedValue(
            ADMIN
        );

        await act(async () => {

            await result.current.refreshSession();
        });

        expect(result.current.isAuthenticated)
            .toBe(true);

        expect(result.current.error).toBe("");
    });


    it("exits loading after initial verification AbortError", async () => {

        authService.checkSession.mockRejectedValue(
            new DOMException("Aborted", "AbortError")
        );

        const { result } = renderAuth();

        await waitFor(() => {

            expect(result.current.status)
                .toBe("unauthenticated");
        });

        expect(result.current.isLoading).toBe(false);

        expect(result.current.admin).toBeNull();

        expect(result.current.error).toBe("");
    });

});

