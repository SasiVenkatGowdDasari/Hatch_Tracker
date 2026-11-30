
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

import PublicRoute from "./PublicRoute";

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
                    path="/dashboard"
                    element={<h1>Administrator Dashboard</h1>}
                />

                <Route element={<PublicRoute />}>

                    <Route
                        path="/login"
                        element={<h1>Administrator Login</h1>}
                    />

                </Route>

            </Routes>

        </>

    );

}


// ==========================================
// PUBLIC ROUTE TESTS
// ==========================================

describe("PublicRoute", () => {

    it("allows unauthenticated users to access login", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("unauthenticated"),
            initialEntries: ["/login"]
        });

        expect(
            screen.getByRole("heading", {
                name: "Administrator Login"
            })
        ).toBeInTheDocument();

    });


    it("keeps guests on the login route", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("unauthenticated"),
            initialEntries: ["/login"]
        });

        expect(
            screen.getByTestId("current-location")
        ).toHaveTextContent("/login");

    });


    it("redirects authenticated administrators to dashboard", async () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("authenticated"),
            initialEntries: ["/login"]
        });

        expect(
            await screen.findByText("Administrator Dashboard")
        ).toBeInTheDocument();

        expect(
            screen.getByTestId("current-location")
        ).toHaveTextContent("/dashboard");

    });


    it("does not render login for authenticated users", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("authenticated"),
            initialEntries: ["/login"]
        });

        expect(
            screen.queryByText("Administrator Login")
        ).not.toBeInTheDocument();

    });


    it("shows loading during session verification", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("loading"),
            initialEntries: ["/login"]
        });

        expect(
            screen.getByText("Checking your session...")
        ).toBeInTheDocument();

    });


    it("hides login while checking the session", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("loading"),
            initialEntries: ["/login"]
        });

        expect(
            screen.queryByText("Administrator Login")
        ).not.toBeInTheDocument();

    });


    it("does not redirect during loading", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("loading"),
            initialEntries: ["/login"]
        });

        expect(
            screen.getByTestId("current-location")
        ).toHaveTextContent("/login");

    });


    it("shows SessionError after verification failure", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("error", {
                error: "Unable to verify administrator."
            }),
            initialEntries: ["/login"]
        });

        expect(
            screen.getByText("Session Verification Failed")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Unable to verify administrator.")
        ).toBeInTheDocument();

    });


    it("hides login during verification failure", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("error"),
            initialEntries: ["/login"]
        });

        expect(
            screen.queryByText("Administrator Login")
        ).not.toBeInTheDocument();

    });


    it("does not redirect during verification failure", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("error"),
            initialEntries: ["/login"]
        });

        expect(
            screen.getByTestId("current-location")
        ).toHaveTextContent("/login");

    });


    it("redirects to dashboard after successful authentication", async () => {

        const { rerender } = renderWithAuth(
            <TestRoutes />,
            {
                auth: createAuthState("unauthenticated"),
                initialEntries: ["/login"]
            }
        );

        rerender(

            <AuthTestWrapper
                auth={createAuthState("authenticated")}
                initialEntries={["/login"]}
            >
                <TestRoutes />
            </AuthTestWrapper>

        );

        await waitFor(() => {

            expect(
                screen.getByTestId("current-location")
            ).toHaveTextContent("/dashboard");

        });

        expect(
            screen.queryByText("Administrator Login")
        ).not.toBeInTheDocument();

    });


    it("renders login after confirming that no session exists", () => {

        const { rerender } = renderWithAuth(
            <TestRoutes />,
            {
                auth: createAuthState("loading"),
                initialEntries: ["/login"]
            }
        );

        rerender(

            <AuthTestWrapper
                auth={createAuthState("unauthenticated")}
                initialEntries={["/login"]}
            >
                <TestRoutes />
            </AuthTestWrapper>

        );

        expect(
            screen.getByText("Administrator Login")
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Checking your session...")
        ).not.toBeInTheDocument();

    });


    it("prioritizes loading over authentication redirect", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("authenticated", {
                isLoading: true
            }),
            initialEntries: ["/login"]
        });

        expect(
            screen.getByText("Checking your session...")
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Administrator Dashboard")
        ).not.toBeInTheDocument();

    });


    it("prioritizes error state over authentication redirect", () => {

        renderWithAuth(<TestRoutes />, {
            auth: createAuthState("error", {
                isAuthenticated: true
            }),
            initialEntries: ["/login"]
        });

        expect(
            screen.getByText("Session Verification Failed")
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Administrator Dashboard")
        ).not.toBeInTheDocument();

    });

});
