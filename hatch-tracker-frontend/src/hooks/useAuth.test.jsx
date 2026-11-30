
import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import {
    renderHook
} from "@testing-library/react";

import AuthContext from "../context/AuthContext";

import useAuth from "./useAuth";


// ==========================================
// TEST CONTEXT
// ==========================================

const AUTH_VALUE = {

    admin: {
        id: 1,
        name: "Test Administrator",
        role: "ADMIN"
    },

    status: "authenticated",

    error: "",

    busy: false,

    isAuthenticated: true,

    isLoading: false,

    login: vi.fn(),

    logout: vi.fn(),

    changePassword: vi.fn(),

    refreshSession: vi.fn(),

    invalidateSession: vi.fn(),

    clearError: vi.fn()

};


// ==========================================
// TEST WRAPPER
// ==========================================

function TestProvider({ children }) {

    return (

        <AuthContext.Provider value={AUTH_VALUE}>

            {children}

        </AuthContext.Provider>

    );

}


// ==========================================
// HOOK TESTS
// ==========================================

describe("useAuth hook", () => {

    it("returns the authentication context", () => {

        const { result } = renderHook(
            () => useAuth(),
            {
                wrapper: TestProvider
            }
        );

        expect(result.current).toBe(AUTH_VALUE);

    });


    it("returns administrator information", () => {

        const { result } = renderHook(
            () => useAuth(),
            {
                wrapper: TestProvider
            }
        );

        expect(result.current.admin).toEqual(
            AUTH_VALUE.admin
        );

    });


    it("exposes authentication status", () => {

        const { result } = renderHook(
            () => useAuth(),
            {
                wrapper: TestProvider
            }
        );

        expect(result.current.isAuthenticated).toBe(true);

        expect(result.current.status)
            .toBe("authenticated");

    });


    it("exposes authentication functions", () => {

        const { result } = renderHook(
            () => useAuth(),
            {
                wrapper: TestProvider
            }
        );

        expect(result.current.login)
            .toBe(AUTH_VALUE.login);

        expect(result.current.logout)
            .toBe(AUTH_VALUE.logout);

        expect(result.current.changePassword)
            .toBe(AUTH_VALUE.changePassword);

        expect(result.current.refreshSession)
            .toBe(AUTH_VALUE.refreshSession);

        expect(result.current.invalidateSession)
            .toBe(AUTH_VALUE.invalidateSession);

        expect(result.current.clearError)
            .toBe(AUTH_VALUE.clearError);

    });


    it("rejects usage outside AuthProvider", () => {

        expect(() => {

            renderHook(() => useAuth());

        }).toThrow(
            "useAuth must be used inside AuthProvider."
        );

    });

});
