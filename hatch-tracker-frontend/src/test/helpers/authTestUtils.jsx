/* eslint-disable react-refresh/only-export-components */
import { vi } from "vitest";

import { render } from "@testing-library/react";

import { MemoryRouter } from "react-router-dom";

import AuthContext from "../../context/AuthContext";

// ==========================================
// TEST ADMINISTRATOR
// ==========================================

export const TEST_ADMIN = {
    authenticated: true,
    id: 1,
    name: "Test Administrator",
    mobileNumber: "9123456789",
    role: "ADMIN"
};


// ==========================================
// CREATE MOCK AUTHENTICATION STATE
// ==========================================

export function createAuthState(
    status = "unauthenticated",
    overrides = {}
) {

    return {

        admin:
            status === "authenticated"
                ? TEST_ADMIN
                : null,

        status,

        error: "",

        busy: false,

        isAuthenticated:
            status === "authenticated",

        isLoading:
            status === "loading",

        login: vi.fn(),

        logout: vi.fn(),

        changePassword: vi.fn(),

        refreshSession: vi.fn(),

        invalidateSession: vi.fn(),

        clearError: vi.fn(),

        ...overrides

    };

}


// ==========================================
// AUTHENTICATION TEST WRAPPER
// ==========================================

export function AuthTestWrapper({
    children,
    auth,
    initialEntries = ["/"]
}) {

    return (

        <AuthContext.Provider value={auth}>

            <MemoryRouter initialEntries={initialEntries}>

                {children}

            </MemoryRouter>

        </AuthContext.Provider>

    );

}


// ==========================================
// REUSABLE RENDER FUNCTION
// ==========================================

export function renderWithAuth(
    component,
    {
        auth = createAuthState(),
        initialEntries = ["/"]
    } = {}
) {

    return render(

        <AuthTestWrapper
            auth={auth}
            initialEntries={initialEntries}
        >

            {component}

        </AuthTestWrapper>

    );

}
