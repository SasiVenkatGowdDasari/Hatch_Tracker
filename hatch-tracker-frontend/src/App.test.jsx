
import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import {
    screen
} from "@testing-library/react";

import {
    Outlet,
    useLocation
} from "react-router-dom";

import App from "./App";

import {
    createAuthState,
    renderWithAuth,
    AuthTestWrapper
} from "./test/helpers/authTestUtils";


// ==========================================
// MOCK PAGE COMPONENTS
// ==========================================

vi.mock("./pages/PublicHomePage", () => ({
    default: () => <h1>Public Home Page</h1>
}));

vi.mock("./pages/LoginPage", () => ({
    default: () => <h2>Administrator Login Modal</h2>
}));

vi.mock("./pages/DashboardPage", () => ({
    default: () => <h1>Administrator Dashboard</h1>
}));

vi.mock("./pages/FinancePage",()=>({default:()=> <h1>Finance Page</h1>}));

vi.mock("./pages/ProfilePage", () => ({
    default: () => <h1>Administrator Profile</h1>
}));

vi.mock("./layouts/AdminLayout", () => ({
    default: () => (

        <div data-testid="admin-layout">

            <header>Administrator Header</header>

            <Outlet />

        </div>

    )
}));


// ==========================================
// LOCATION TRACKER
// ==========================================

function TestApp() {

    const location = useLocation();

    return (

        <>

            <div data-testid="current-location">
                {location.pathname}
            </div>

            <App />

        </>

    );

}


// ==========================================
// APP ROUTING TESTS
// ==========================================

describe("App routing configuration", () => {
    it("allows Admin finance",async()=>{
        renderWithAuth(<TestApp/>,{auth:createAuthState("authenticated"),initialEntries:["/finance"]});
        expect(await screen.findByText("Finance Page")).toBeInTheDocument();
    });
    it.each(["/profile/payments"])("redirects admins away from %s",async path=>{
        renderWithAuth(<TestApp/>,{auth:createAuthState("authenticated"),initialEntries:[path]});
        expect(await screen.findByText("Administrator Dashboard")).toBeInTheDocument();
        expect(screen.getByTestId("current-location")).toHaveTextContent("/dashboard");
    });

    it.each([
        "authenticated",
        "unauthenticated",
        "loading",
        "error"
    ])(
        "allows public home access in %s state",
        status => {

            renderWithAuth(<TestApp />, {
                auth: createAuthState(status),
                initialEntries: ["/"]
            });

            expect(
                screen.getByText("Public Home Page")
            ).toBeInTheDocument();

        }
    );


    it("renders login modal over public home", () => {

        renderWithAuth(<TestApp />, {
            auth: createAuthState("unauthenticated"),
            initialEntries: ["/login"]
        });

        expect(
            screen.getByText("Public Home Page")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Administrator Login Modal")
        ).toBeInTheDocument();

    });


    it("redirects authenticated login access to dashboard", async () => {

        renderWithAuth(<TestApp />, {
            auth: createAuthState("authenticated"),
            initialEntries: ["/login"]
        });

        expect(
            await screen.findByText("Administrator Dashboard")
        ).toBeInTheDocument();

        expect(
            screen.getByTestId("current-location")
        ).toHaveTextContent("/dashboard");

        expect(
            screen.queryByText("Administrator Login Modal")
        ).not.toBeInTheDocument();

    });


    it("renders authenticated dashboard inside AdminLayout", () => {

        renderWithAuth(<TestApp />, {
            auth: createAuthState("authenticated"),
            initialEntries: ["/dashboard"]
        });

        expect(
            screen.getByTestId("admin-layout")
        ).toContainElement(
            screen.getByText("Administrator Dashboard")
        );

    });


    it("renders authenticated profile inside AdminLayout", () => {

        renderWithAuth(<TestApp />, {
            auth: createAuthState("authenticated"),
            initialEntries: ["/profile"]
        });

        expect(
            screen.getByTestId("admin-layout")
        ).toContainElement(
            screen.getByText("Administrator Profile")
        );

    });


    it.each(["/dashboard", "/profile"])(
        "redirects guest access from %s to login",
        async path => {

            renderWithAuth(<TestApp />, {
                auth: createAuthState("unauthenticated"),
                initialEntries: [path]
            });

            expect(
                await screen.findByText(
                    "Administrator Login Modal"
                )
            ).toBeInTheDocument();

            expect(
                screen.getByTestId("current-location")
            ).toHaveTextContent("/login");

            expect(
                screen.queryByTestId("admin-layout")
            ).not.toBeInTheDocument();

        }
    );


    it.each(["/dashboard", "/profile"])(
        "shows protected loading state for %s",
        path => {

            renderWithAuth(<TestApp />, {
                auth: createAuthState("loading"),
                initialEntries: [path]
            });

            expect(
                screen.getByText("Verifying your session...")
            ).toBeInTheDocument();

            expect(
                screen.queryByTestId("admin-layout")
            ).not.toBeInTheDocument();

        }
    );


    it("shows guest-route loading state for login", () => {

        renderWithAuth(<TestApp />, {
            auth: createAuthState("loading"),
            initialEntries: ["/login"]
        });

        expect(
            screen.getByText("Checking your session...")
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Administrator Login Modal")
        ).not.toBeInTheDocument();

    });


    it.each([
        "/dashboard",
        "/profile",
        "/login"
    ])(
        "shows SessionError for %s when verification fails",
        path => {

            renderWithAuth(<TestApp />, {
                auth: createAuthState("error", {
                    error: "Connection failed."
                }),
                initialEntries: [path]
            });

            expect(
                screen.getByText("Session Verification Failed")
            ).toBeInTheDocument();

            expect(
                screen.getByText("Connection failed.")
            ).toBeInTheDocument();

            expect(
                screen.queryByTestId("admin-layout")
            ).not.toBeInTheDocument();

        }
    );


    it.each([
        "/unknown",
        "/invalid-page",
        "/admin/unknown"
    ])(
        "redirects unknown route %s to public home",
        async path => {

            renderWithAuth(<TestApp />, {
                auth: createAuthState("unauthenticated"),
                initialEntries: [path]
            });

            expect(
                await screen.findByText("Public Home Page")
            ).toBeInTheDocument();

            expect(
                screen.getByTestId("current-location")
            ).toHaveTextContent(/^\/$/);

        }
    );


    it("does not render AdminLayout on public home", () => {

        renderWithAuth(<TestApp />, {
            auth: createAuthState("authenticated"),
            initialEntries: ["/"]
        });

        expect(
            screen.queryByTestId("admin-layout")
        ).not.toBeInTheDocument();

    });


    it("redirects to login when the profile session expires", async () => {

        const { rerender } = renderWithAuth(
            <TestApp />,
            {
                auth: createAuthState("authenticated"),
                initialEntries: ["/profile"]
            }
        );

        expect(
            screen.getByText("Administrator Profile")
        ).toBeInTheDocument();

        rerender(

            <AuthTestWrapper
                auth={createAuthState("unauthenticated")}
                initialEntries={["/profile"]}
            >
                <TestApp />
            </AuthTestWrapper>

        );

        expect(
            await screen.findByText(
                "Administrator Login Modal"
            )
        ).toBeInTheDocument();

        expect(
            screen.queryByText("Administrator Profile")
        ).not.toBeInTheDocument();

        expect(
            screen.queryByTestId("admin-layout")
        ).not.toBeInTheDocument();

    });

});
