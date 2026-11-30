
import {
    describe,
    it,
    expect
} from "vitest";

import {
    screen,
    waitFor
} from "@testing-library/react";

import {
    Routes,
    Route,
    useLocation
} from "react-router-dom";

import ProtectedRoute from "./ProtectedRoute";

import {
    createAuthState,
    renderWithAuth,
    AuthTestWrapper
} from "../test/helpers/authTestUtils";


// ==========================================
// LOCATION TRACKER
// ==========================================

function LocationTracker() {

    const location = useLocation();

    return (
        <div data-testid="current-location">
            {location.pathname}
        </div>
    );

}


// ==========================================
// TEST ROUTES
// ==========================================

function TestRoutes() {

    return (

        <>

            <LocationTracker />

            <Routes>

                <Route
                    path="/"
                    element={<h1>Public Home</h1>}
                />

                <Route
                    path="/login"
                    element={<h1>Login Page</h1>}
                />

                <Route element={<ProtectedRoute />}>

                    <Route
                        path="/dashboard"
                        element={<h1>Protected Dashboard</h1>}
                    />

                    <Route
                        path="/profile"
                        element={<h1>Protected Profile</h1>}
                    />

                </Route>

            </Routes>

        </>

    );

}


// ==========================================
// PROTECTED ROUTE TESTS
// ==========================================

describe("ProtectedRoute", () => {

    it("allows authenticated dashboard access", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("authenticated"),
            initialEntries: ["/dashboard"]
        });

        expect(
            screen.getByRole("heading", {
                name: "Protected Dashboard"
            })
        ).toBeInTheDocument();

    });


    it("allows authenticated profile access", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("authenticated"),
            initialEntries: ["/profile"]
        });

        expect(
            screen.getByRole("heading", {
                name: "Protected Profile"
            })
        ).toBeInTheDocument();

    });


    it.each(["/dashboard", "/profile"])(
        "redirects unauthenticated access to %s",
        async path => {

            renderWithAuth(<TestRoutes />, {
                auth: createAuthState("unauthenticated"),
                initialEntries: [path]
            });

            expect(
                await screen.findByRole("heading", {
                    name: "Login Page"
                })
            ).toBeInTheDocument();

            expect(
                screen.getByTestId("current-location")
            ).toHaveTextContent("/login");

        }
    );


    it("does not render protected content for guests", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("unauthenticated"),
            initialEntries: ["/dashboard"]
        });

        expect(
            screen.queryByText("Protected Dashboard")
        ).not.toBeInTheDocument();

    });


    it("shows loading while verifying the session", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("loading"),
            initialEntries: ["/dashboard"]
        });

        expect(
            screen.getByText("Verifying your session...")
        ).toBeInTheDocument();

    });


    it("hides protected content while loading", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("loading"),
            initialEntries: ["/dashboard"]
        });

        expect(
            screen.queryByText("Protected Dashboard")
        ).not.toBeInTheDocument();

    });


    it("does not redirect while loading", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("loading"),
            initialEntries: ["/dashboard"]
        });

        expect(
            screen.getByTestId("current-location")
        ).toHaveTextContent("/dashboard");

    });


    it("shows SessionError when verification fails", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("error", {
                error: "Server unavailable."
            }),
            initialEntries: ["/dashboard"]
        });

        expect(
            screen.getByRole("heading", {
                name: "Session Verification Failed"
            })
        ).toBeInTheDocument();

        expect(
            screen.getByText("Server unavailable.")
        ).toBeInTheDocument();

    });


    it("hides protected content during an error", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("error"),
            initialEntries: ["/profile"]
        });

        expect(
            screen.queryByText("Protected Profile")
        ).not.toBeInTheDocument();

    });


    it("does not redirect during a verification error", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("error"),
            initialEntries: ["/dashboard"]
        });

        expect(
            screen.getByTestId("current-location")
        ).toHaveTextContent("/dashboard");

    });


    it("redirects after an authenticated session expires", async () => {

        const { rerender } = renderWithAuth(
            <TestRoutes />,
            {
                auth: createAuthState("authenticated"),
                initialEntries: ["/dashboard"]
            }
        );

        expect(
            screen.getByText("Protected Dashboard")
        ).toBeInTheDocument();

        rerender(

            <AuthTestWrapper
                auth={createAuthState("unauthenticated")}
                initialEntries={["/dashboard"]}
            >
                <TestRoutes />
            </AuthTestWrapper>

        );

        await waitFor(() => {

            expect(
                screen.getByTestId("current-location")
            ).toHaveTextContent("/login");

        });

        expect(
            screen.queryByText("Protected Dashboard")
        ).not.toBeInTheDocument();

    });


    it("renders protected content after session verification succeeds", () => {

        const { rerender } = renderWithAuth(
            <TestRoutes />,
            {
                auth: createAuthState("loading"),
                initialEntries: ["/dashboard"]
            }
        );

        rerender(

            <AuthTestWrapper
                auth={createAuthState("authenticated")}
                initialEntries={["/dashboard"]}
            >
                <TestRoutes />
            </AuthTestWrapper>

        );

        expect(
            screen.getByText("Protected Dashboard")
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Verifying your session...")
        ).not.toBeInTheDocument();

    });


    it("prioritizes loading over authenticated content", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("authenticated", {
                isLoading: true
            }),
            initialEntries: ["/dashboard"]
        });

        expect(
            screen.getByText("Verifying your session...")
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Protected Dashboard")
        ).not.toBeInTheDocument();

    });


    it("prioritizes error state over authenticated content", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("error", {
                isAuthenticated: true
            }),
            initialEntries: ["/dashboard"]
        });

        expect(
            screen.getByText("Session Verification Failed")
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Protected Dashboard")
        ).not.toBeInTheDocument();

    });

});
