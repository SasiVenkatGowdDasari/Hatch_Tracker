import {
    describe,
    it,
    expect,
    beforeEach,
    vi
} from "vitest";
import {
    render,
    screen,
    within,
    fireEvent,
    waitFor
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import {
    MemoryRouter,
    useLocation
} from "react-router-dom";

import App from "../../App";

import AuthProvider from "../../context/AuthProvider";

import useAuth from "../../hooks/useAuth";

import { server } from "../mocks/server";

import {
    createAuthBackend,
    MOCK_ADMIN,
    INITIAL_PASSWORD,
    UPDATED_PASSWORD
} from "../mocks/authHandlers";


// ==========================================
// TEST BACKEND
// ==========================================

let backend;


beforeEach(() => {

    backend = createAuthBackend();

    server.use(...backend.handlers);

});


// ==========================================
// TEST OBSERVERS
// ==========================================

function LocationObserver() {

    const location = useLocation();

    return (

        <output data-testid="current-location">

            {location.pathname}

        </output>

    );

}


function AuthObserver() {

    const {
        status,
        refreshSession
    } = useAuth();

    return (

        <>

            <output data-testid="auth-status">

                {status}

            </output>

            <button
                type="button"
                onClick={() => refreshSession()}
            >

                Test Refresh Session

            </button>

        </>

    );

}


// ==========================================
// APPLICATION RENDERING
// ==========================================

function renderApplication(path = "/") {

    return render(

        <MemoryRouter initialEntries={[path]}>

            <AuthProvider>

                <App />

                <LocationObserver />

                <AuthObserver />

            </AuthProvider>

        </MemoryRouter>

    );

}


function expectLocation(path) {

    expect(
        screen.getByTestId("current-location")
    ).toHaveTextContent(path);

    expect(
        screen.getByTestId("current-location").textContent
    ).toBe(path);

}


async function waitForGuest() {

    await waitFor(() => {

        expect(
            screen.getByTestId("auth-status")
        ).toHaveTextContent("unauthenticated");

    });

}


async function waitForDashboard() {

    await screen.findByRole("heading", {

        name: "Welcome", exact: true

    });
    await screen.findByRole("progressbar", {name: "Occupied incubator slots"});

    expectLocation("/dashboard");

    expect(
        screen.getByTestId("auth-status")
    ).toHaveTextContent(/^authenticated$/);

}


async function waitForLogin() {

    const dialog = await screen.findByRole("dialog", {

        name: "Administrator Login"

    });

    expectLocation("/login");

    return dialog;

}


// ==========================================
// LOGIN HELPERS
// ==========================================

async function submitLogin(
    password = INITIAL_PASSWORD,
    mobileNumber = MOCK_ADMIN.mobileNumber
) {

    const dialog = await waitForLogin();

    fireEvent.change(

        within(dialog).getByLabelText("Mobile Number"),

        {
            target: {
                value: mobileNumber
            }
        }

    );

    fireEvent.change(

        within(dialog).getByLabelText(
            "Password",
            { exact: true }
        ),

        {
            target: {
                value: password
            }
        }

    );

    await userEvent.setup().click(

        within(dialog).getByRole("button", {

            name: "Sign In",
            exact: true

        })

    );

}


async function loginSuccessfully(
    password = INITIAL_PASSWORD
) {

    await submitLogin(password);

    await waitForDashboard();

}


async function openProfile() {

    await userEvent.setup().click(

        screen.getByRole("link", {

            name: "Open administrator profile"

        })

    );

    await screen.findByRole("heading", {

        name: "My Profile"

    });

    expectLocation("/profile");

}


async function openLogout() {

    await userEvent.setup().click(

        screen.getByRole("button", {

            name: "Sign Out"

        })

    );

    return screen.getByRole("dialog", {

        name: "Confirm Sign Out"

    });

}


async function confirmLogout() {

    const dialog = await openLogout();

    await userEvent.setup().click(

        within(dialog).getByRole("button", {

            name: "Sign Out",
            exact: true

        })

    );

}


async function openPasswordChange() {

    await userEvent.setup().click(

        screen.getByRole("button", {

            name: /Change Password/i

        })

    );

    return screen.getByRole("dialog", {

        name: "Change Password"

    });

}


async function submitPasswordChange(
    currentPassword = INITIAL_PASSWORD,
    newPassword = UPDATED_PASSWORD,
    confirmPassword = newPassword
) {

    const dialog = screen.getByRole("dialog", {

        name: "Change Password"

    });

    fireEvent.change(

        within(dialog).getByLabelText(
            "Current Password",
            { exact: true }
        ),

        {
            target: {
                value: currentPassword
            }
        }

    );

    fireEvent.change(

        within(dialog).getByLabelText(
            "New Password",
            { exact: true }
        ),

        {
            target: {
                value: newPassword
            }
        }

    );

    fireEvent.change(

        within(dialog).getByLabelText(
            "Confirm New Password",
            { exact: true }
        ),

        {
            target: {
                value: confirmPassword
            }
        }

    );

    await userEvent.setup().click(

        within(dialog).getByRole("button", {

            name: "Update Password"

        })

    );

}


function requestsFor(path, method) {

    return backend.state.requests.filter(request =>

        request.path === path &&

        (!method || request.method === method)

    );

}


// ==========================================
// 1. APPLICATION STARTUP AND ROUTE PROTECTION
// ==========================================

describe("Authentication integration: startup", () => {

    it("starts as a guest on the public home page", async () => {

        renderApplication();

        await waitForGuest();

        expectLocation("/");

        expect(

            await screen.findByRole("link", {

                name: "Admin Login"

            })

        ).toBeInTheDocument();

        expect(

            requestsFor("/api/auth/me", "GET")

        ).toHaveLength(1);

    });


    it.each([
        "/dashboard",
        "/profile"
    ])(
        "redirects unauthenticated access from %s to login",
        async path => {

            renderApplication(path);

            await waitForLogin();

            await waitForGuest();

        }
    );


    it("restores an existing authenticated session", async () => {

        backend.state.authenticated = true;

        renderApplication("/dashboard");

        await waitForDashboard();

        expect(

            requestsFor("/api/auth/login", "POST")

        ).toHaveLength(0);

    });


    it("redirects authenticated users away from login", async () => {

        backend.state.authenticated = true;

        renderApplication("/login");

        await waitForDashboard();

        expect(

            screen.queryByRole("dialog", {

                name: "Administrator Login"

            })

        ).not.toBeInTheDocument();

    });


    it("restores direct access to the administrator profile", async () => {

        backend.state.authenticated = true;

        renderApplication("/profile");

        await screen.findByRole("heading", {

            name: "My Profile"

        });

        expectLocation("/profile");

        expect(

            screen.getByText(MOCK_ADMIN.name)

        ).toBeInTheDocument();

    });

});


// ==========================================
// 2. COMPLETE LOGIN WORKFLOW
// ==========================================

describe("Authentication integration: login", () => {

    it("logs in from the public home page", async () => {

        renderApplication();

        await waitForGuest();

        await userEvent.setup().click(

            await screen.findByRole("link", {

                name: "Admin Login"

            })

        );

        await loginSuccessfully();

        expect(backend.state.authenticated).toBe(true);

    });


    it("requests CSRF before submitting credentials", async () => {

        renderApplication("/login");

        await loginSuccessfully();

        const paths = backend.state.requests.map(
            request => request.path
        );

        const csrfIndex =
            paths.indexOf("/api/auth/csrf");

        const loginIndex =
            paths.indexOf("/api/auth/login");

        expect(csrfIndex).toBeGreaterThanOrEqual(0);

        expect(loginIndex).toBeGreaterThan(csrfIndex);

        expect(

            paths.lastIndexOf("/api/auth/me")

        ).toBeGreaterThan(loginIndex);

    });


    it("submits login as URL encoded form data", async () => {

        renderApplication("/login");

        await loginSuccessfully();

        const [request] = requestsFor(
            "/api/auth/login",
            "POST"
        );

        expect(request.contentType).toContain(
            "application/x-www-form-urlencoded"
        );

        expect(request.csrfToken).toBe("test-csrf-1");

    });


    it("rejects incorrect login credentials", async () => {

        renderApplication("/login");

        await submitLogin("IncorrectPassword@123");

        expect(

            await screen.findByText(
                "Invalid mobile number or password."
            )

        ).toBeInTheDocument();

        expectLocation("/login");

        expect(backend.state.authenticated).toBe(false);

    });


    it("allows successful login after an incorrect password", async () => {

        renderApplication("/login");

        await submitLogin("IncorrectPassword@123");

        await screen.findByText(
            "Invalid mobile number or password."
        );

        await loginSuccessfully();

        expect(backend.state.loginAttempts).toBe(2);

    });


    it("rejects an unknown administrator mobile number", async () => {

        renderApplication("/login");

        await submitLogin(
            INITIAL_PASSWORD,
            "9876543210"
        );

        expect(

            await screen.findByText(
                "Invalid mobile number or password."
            )

        ).toBeInTheDocument();

        expect(backend.state.authenticated).toBe(false);

    });


    it("prevents API submission for invalid mobile input", async () => {

        renderApplication("/login");

        await submitLogin(INITIAL_PASSWORD, "123");

        expect(

            await screen.findByText(
                "Enter a valid 10-digit Indian mobile number."
            )

        ).toBeInTheDocument();

        expect(

            requestsFor("/api/auth/login", "POST")

        ).toHaveLength(0);

        expect(

            requestsFor("/api/auth/csrf", "GET")

        ).toHaveLength(0);

    });


    it("handles backend login rate limiting", async () => {

        backend.state.loginRateLimited = true;

        renderApplication("/login");

        await submitLogin();

        expect(

            await screen.findByText(
                "Too many login attempts. Please try again later."
            )

        ).toBeInTheDocument();

        expect(

            screen.getByRole("button", {

                name: /Try again in/

            })

        ).toBeDisabled();

        expect(backend.state.authenticated).toBe(false);

    });


    it("does not authenticate a disabled account", async () => {

        backend.disableAccount();

        renderApplication("/login");

        await submitLogin();

        expect(

            await screen.findByText(
                "Invalid mobile number or password."
            )

        ).toBeInTheDocument();

        expect(backend.state.authenticated).toBe(false);

    });

});


// ==========================================
// 3. AUTHENTICATED NAVIGATION
// ==========================================

describe("Authentication integration: navigation", () => {

    it("navigates from dashboard to profile", async () => {

        renderApplication("/login");

        await loginSuccessfully();

        await openProfile();

        expect(

            screen.getByText(MOCK_ADMIN.name)

        ).toBeInTheDocument();

        expect(

            screen.getByText(
                `+91 ${MOCK_ADMIN.mobileNumber}`
            )

        ).toBeInTheDocument();

    });


    it("returns from profile to dashboard", async () => {

        backend.state.authenticated = true;

        renderApplication("/dashboard");

        await waitForDashboard();

        await openProfile();

        await userEvent.setup().click(

            screen.getByRole("link", {

                name: "Back to dashboard"

            })

        );

        await waitForDashboard();

    });


    it("does not expose payment overview on dashboard", async () => {

        backend.state.authenticated = true;

        renderApplication("/dashboard");

        await waitForDashboard();

        expect(

            screen.queryByText(/Payment overview/i)

        ).not.toBeInTheDocument();

    });

});


// ==========================================
// 4. COMPLETE LOGOUT WORKFLOW
// ==========================================

describe("Authentication integration: logout", () => {

    it("logs out and redirects to login", async () => {

        renderApplication("/login");

        await loginSuccessfully();

        await openProfile();

        await confirmLogout();

        await waitForLogin();

        await waitForGuest();

        expect(backend.state.authenticated).toBe(false);

        expect(

            requestsFor("/api/auth/logout", "POST")

        ).toHaveLength(1);

        expect(

            screen.queryByRole("heading", {

                name: "My Profile"

            })

        ).not.toBeInTheDocument();

    });


    it("preserves the session when logout is cancelled", async () => {

        backend.state.authenticated = true;

        renderApplication("/dashboard");

        await waitForDashboard();

        await openProfile();

        const dialog = await openLogout();

        await userEvent.setup().click(

            within(dialog).getByRole("button", {

                name: "Cancel"

            })

        );

        expectLocation("/profile");

        expect(backend.state.authenticated).toBe(true);

        expect(

            requestsFor("/api/auth/logout", "POST")

        ).toHaveLength(0);

    });


    it("obtains a new CSRF token for logout", async () => {

        renderApplication("/login");

        await loginSuccessfully();

        await openProfile();

        await confirmLogout();

        await waitForLogin();

        const [loginRequest] = requestsFor(
            "/api/auth/login",
            "POST"
        );

        const [logoutRequest] = requestsFor(
            "/api/auth/logout",
            "POST"
        );

        expect(logoutRequest.csrfToken).toBeTruthy();

        expect(logoutRequest.csrfToken)
            .not.toBe(loginRequest.csrfToken);

    });


    it("allows another login after logout", async () => {

        renderApplication("/login");

        await loginSuccessfully();

        await openProfile();

        await confirmLogout();

        await waitForLogin();

        await loginSuccessfully();

        expect(backend.state.authenticated).toBe(true);

    });


    it("hides protected content when logout fails", async () => {

        backend.state.authenticated = true;

        backend.state.failLogout = true;

        renderApplication("/dashboard");

        await waitForDashboard();

        await openProfile();

        await confirmLogout();

        expect(

            await screen.findByRole("heading", {

                name: "Session Verification Failed"

            })

        ).toBeInTheDocument();

        expect(

            screen.queryByRole("heading", {

                name: "My Profile"

            })

        ).not.toBeInTheDocument();

        expect(backend.state.authenticated).toBe(true);

    });


    it("recovers after an unconfirmed logout", async () => {

        backend.state.authenticated = true;

        backend.state.failLogout = true;

        renderApplication("/dashboard");

        await waitForDashboard();

        await openProfile();

        await confirmLogout();

        await screen.findByRole("heading", {

            name: "Session Verification Failed"

        });

        backend.state.failLogout = false;

        await userEvent.setup().click(

            screen.getByRole("button", {

                name: "Retry Connection"

            })

        );

        await screen.findByRole("heading", {

            name: "My Profile"

        });

        expectLocation("/profile");

        await confirmLogout();

        await waitForLogin();

        expect(backend.state.authenticated).toBe(false);

    });

});


// ==========================================
// 5. COMPLETE PASSWORD CHANGE WORKFLOW
// ==========================================

describe("Authentication integration: password change", () => {

    async function preparePasswordChange() {

        backend.state.authenticated = true;

        renderApplication("/dashboard");

        await waitForDashboard();

        await openProfile();

        await openPasswordChange();

    }


    it("updates the password and invalidates the session", async () => {

        await preparePasswordChange();

        await submitPasswordChange();

        await waitForLogin();

        await waitForGuest();

        expect(backend.state.password).toBe(UPDATED_PASSWORD);

        expect(backend.state.authenticated).toBe(false);

    });


    it("rejects the old password after a successful change", async () => {

        await preparePasswordChange();

        await submitPasswordChange();

        await waitForLogin();

        await submitLogin(INITIAL_PASSWORD);

        expect(

            await screen.findByText(
                "Invalid mobile number or password."
            )

        ).toBeInTheDocument();

    });


    it("authenticates using the updated password", async () => {

        await preparePasswordChange();

        await submitPasswordChange();

        await waitForLogin();

        await loginSuccessfully(UPDATED_PASSWORD);

        expect(backend.state.authenticated).toBe(true);

    });


    it("preserves authentication for incorrect current password", async () => {

        await preparePasswordChange();

        await submitPasswordChange(
            "IncorrectPassword@123"
        );

        expect(

            await screen.findByText(
                "Current password is incorrect."
            )

        ).toBeInTheDocument();

        expectLocation("/profile");

        expect(backend.state.authenticated).toBe(true);

        expect(backend.state.password).toBe(INITIAL_PASSWORD);

    });


    it("blocks mismatched confirmation before making an API request", async () => {

        await preparePasswordChange();

        await submitPasswordChange(

            INITIAL_PASSWORD,

            UPDATED_PASSWORD,

            "DifferentPassword@789"

        );

        expect(

            await screen.findByText(
                "Passwords do not match.",
                { exact: true }
            )

        ).toBeInTheDocument();

        expect(

            requestsFor(
                "/api/auth/change-password",
                "POST"
            )

        ).toHaveLength(0);

    });


    it("blocks a short new password before making an API request", async () => {

        await preparePasswordChange();

        await submitPasswordChange(
            INITIAL_PASSWORD,
            "short"
        );

        expect(

            await screen.findByText(
                "New password must contain at least 12 characters."
            )

        ).toBeInTheDocument();

        expect(

            requestsFor(
                "/api/auth/change-password",
                "POST"
            )

        ).toHaveLength(0);

    });


    it("blocks reuse of the current password", async () => {

        await preparePasswordChange();

        await submitPasswordChange(
            INITIAL_PASSWORD,
            INITIAL_PASSWORD
        );

        expect(

            await screen.findByText(
                "New password must be different from the current password."
            )

        ).toBeInTheDocument();

        expect(

            requestsFor(
                "/api/auth/change-password",
                "POST"
            )

        ).toHaveLength(0);

    });


    it("submits password change as JSON with CSRF protection", async () => {

        await preparePasswordChange();

        await submitPasswordChange();

        await waitForLogin();

        const [request] = requestsFor(
            "/api/auth/change-password",
            "POST"
        );

        expect(request.contentType).toContain(
            "application/json"
        );

        expect(request.csrfToken).toBeTruthy();

    });


    it("handles password change rate limiting", async () => {

        backend.state.passwordChangeRateLimited = true;

        await preparePasswordChange();

        await submitPasswordChange();

        expect(

            await screen.findByText(
                "Too many password change attempts. Please try again later."
            )

        ).toBeInTheDocument();

        expect(backend.state.authenticated).toBe(true);

        expect(backend.state.password).toBe(INITIAL_PASSWORD);

        expectLocation("/profile");

    });


    it("does not change the password when the modal is cancelled", async () => {

        await preparePasswordChange();

        const dialog = screen.getByRole("dialog", {

            name: "Change Password"

        });

        await userEvent.setup().click(

            within(dialog).getByRole("button", {

                name: "Cancel"

            })

        );

        expect(

            screen.queryByRole("dialog", {

                name: "Change Password"

            })

        ).not.toBeInTheDocument();

        expect(backend.state.password).toBe(INITIAL_PASSWORD);

        expect(backend.state.authenticated).toBe(true);

    });

});


// ==========================================
// 6. SESSION EXPIRATION AND REVOCATION
// ==========================================

describe("Authentication integration: session management", () => {

    it("redirects to login after session expiration is detected", async () => {

        backend.state.authenticated = true;

        renderApplication("/dashboard");

        await waitForDashboard();

        backend.expireSession();

        await userEvent.setup().click(

            screen.getByRole("button", {

                name: "Test Refresh Session"

            })

        );

        await waitForLogin();

        await waitForGuest();

    });


    it("hides the profile after session revocation", async () => {

        backend.state.authenticated = true;

        renderApplication("/dashboard");

        await waitForDashboard();

        await openProfile();

        backend.revokeSession();

        await userEvent.setup().click(

            screen.getByRole("button", {

                name: "Test Refresh Session"

            })

        );

        await waitForLogin();

        expect(

            screen.queryByRole("heading", {

                name: "My Profile"

            })

        ).not.toBeInTheDocument();

    });


    it("rejects a session belonging to a disabled administrator", async () => {

        backend.state.authenticated = true;

        renderApplication("/dashboard");

        await waitForDashboard();

        backend.disableAccount();

        await userEvent.setup().click(

            screen.getByRole("button", {

                name: "Test Refresh Session"

            })

        );

        await waitForLogin();

        expect(backend.state.authenticated).toBe(false);

    });


    it("redirects to login when password change detects expiration", async () => {

        backend.state.authenticated = true;

        renderApplication("/dashboard");

        await waitForDashboard();

        await openProfile();

        await openPasswordChange();

        backend.expireSession();

        await submitPasswordChange();

        await waitForLogin();

        expect(backend.state.password).toBe(INITIAL_PASSWORD);

    });


    it("keeps a valid session after manual verification", async () => {

        backend.state.authenticated = true;

        renderApplication("/dashboard");

        await waitForDashboard();

        await userEvent.setup().click(

            screen.getByRole("button", {

                name: "Test Refresh Session"

            })

        );

        await waitFor(() => {

            expect(

                requestsFor("/api/auth/me", "GET")

            ).toHaveLength(2);

        });

        await waitForDashboard();

    });

});


// ==========================================
// 7. CONNECTION FAILURE AND RECOVERY
// ==========================================

describe("Authentication integration: connection recovery", () => {

    it("shows a session error when initial verification fails", async () => {

        backend.state.failSessionCheck = true;

        renderApplication("/dashboard");

        expect(

            await screen.findByRole("heading", {

                name: "Session Verification Failed"

            })

        ).toBeInTheDocument();

        expect(

            screen.getByTestId("auth-status")

        ).toHaveTextContent("error");

    });


    it("recovers a valid session after backend recovery", async () => {

        backend.state.authenticated = true;

        backend.state.failSessionCheck = true;

        renderApplication("/dashboard");

        await screen.findByRole("heading", {

            name: "Session Verification Failed"

        });

        backend.state.failSessionCheck = false;

        await userEvent.setup().click(

            screen.getByRole("button", {

                name: "Retry Connection"

            })

        );

        await waitForDashboard();

    });


    it("redirects guests to login after backend recovery", async () => {

        backend.state.failSessionCheck = true;

        renderApplication("/dashboard");

        await screen.findByRole("heading", {

            name: "Session Verification Failed"

        });

        backend.state.failSessionCheck = false;

        await userEvent.setup().click(

            screen.getByRole("button", {

                name: "Retry Connection"

            })

        );

        await waitForLogin();

    });


    it("handles a backend failure during login", async () => {

        backend.state.failLogin = true;

        renderApplication("/login");

        await submitLogin();

        expect(

            await screen.findByRole("heading", {

                name: "Session Verification Failed"

            })

        ).toBeInTheDocument();

        expect(backend.state.authenticated).toBe(false);

    });


    it("prevents login submission when CSRF acquisition fails", async () => {

        backend.state.failCsrf = true;

        renderApplication("/login");

        await submitLogin();

        await screen.findByRole("heading", {

            name: "Session Verification Failed"

        });

        expect(

            requestsFor("/api/auth/login", "POST")

        ).toHaveLength(0);

    });


    it("handles a rejected CSRF token", async () => {

        backend.state.rejectCsrf = true;

        renderApplication("/login");

        await submitLogin();

        await screen.findByRole("heading", {

            name: "Session Verification Failed"

        });

        expect(backend.state.authenticated).toBe(false);

    });

});


// ==========================================
// 8. HTTP REQUEST SECURITY
// ==========================================

describe("Authentication integration: request security", () => {

    it("uses same-origin credentials and no-store requests", async () => {

        const fetchSpy = vi.spyOn(globalThis, "fetch");

        try {
            renderApplication("/login");
            await loginSuccessfully();

            const apiCalls = fetchSpy.mock.calls.filter(
                ([url]) => typeof url === "string" && url.startsWith("/api/")
            );

            expect(apiCalls.length).toBeGreaterThanOrEqual(4);

            const requestedUrls = apiCalls.map(([url]) => url);

            expect(requestedUrls).toContain("/api/auth/me");
            expect(requestedUrls).toContain("/api/auth/csrf");
            expect(requestedUrls).toContain("/api/auth/login");

            for (const [, options] of apiCalls) {
                expect(options).toBeDefined();
                expect(options.credentials).toBe("same-origin");
                expect(options.cache).toBe("no-store");
                expect(options.redirect).toBe("error");
            }
        } finally {
            fetchSpy.mockRestore();
        }

    });


    it("includes CSRF tokens on every authentication write", async () => {

        renderApplication("/login");

        await loginSuccessfully();

        await openProfile();

        await openPasswordChange();

        await submitPasswordChange();

        await waitForLogin();

        await loginSuccessfully(UPDATED_PASSWORD);

        await openProfile();

        await confirmLogout();

        await waitForLogin();

        const writeRequests = backend.state.requests.filter(
            request => request.method === "POST"
        );

        expect(writeRequests).toHaveLength(4);

        for (const request of writeRequests) {

            expect(request.csrfToken).toBeTruthy();

        }

        const tokens = writeRequests.map(
            request => request.csrfToken
        );

        expect(new Set(tokens).size).toBe(tokens.length);

    });


    it("does not persist credentials in browser storage", async () => {

        const localStorageBefore = {

            ...localStorage

        };

        const sessionStorageBefore = {

            ...sessionStorage

        };

        renderApplication("/login");

        await loginSuccessfully();

        expect({

            ...localStorage

        }).toEqual(localStorageBefore);

        expect({

            ...sessionStorage

        }).toEqual(sessionStorageBefore);

    });

});
