
import {
    describe,
    it,
    expect,
    vi,
    beforeEach
} from "vitest";

import {
    screen,
    waitFor,
    act
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import SystemStatusPage from "./SystemStatusPage";

import { getHealthStatus } from "../services/api";

import {
    createAuthState,
    renderWithAuth,
    TEST_ADMIN
} from "../test/helpers/authTestUtils";


vi.mock("../services/api", () => ({
    getHealthStatus: vi.fn()
}));


const HEALTH_RESPONSE = {
    application: "Hatch_Tracker",
    backend: "UP",
    database: "CONNECTED"
};


beforeEach(() => {

    vi.mocked(getHealthStatus).mockReset();

    vi.mocked(getHealthStatus)
        .mockResolvedValue(HEALTH_RESPONSE);

});


function renderStatus(
    status = "unauthenticated",
    overrides = {}
) {

    const auth = createAuthState(
        status,
        overrides
    );

    return {
        ...renderWithAuth(
            <SystemStatusPage />,
            { auth }
        ),
        auth
    };

}


async function waitForHealth() {

    await screen.findByText("CONNECTED", {
        exact: true
    });

}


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


// ==========================================
// PAGE RENDERING
// ==========================================

describe("SystemStatusPage rendering", () => {

    it("renders the application heading", async () => {

        renderStatus();

        await waitForHealth();

        expect(
            screen.getByRole("heading", {
                name: "Hatch_Tracker"
            })
        ).toBeInTheDocument();

    });


    it("renders the application description", async () => {

        renderStatus();

        await waitForHealth();

        expect(
            screen.getByText(
                "Egg Incubator Management System"
            )
        ).toBeInTheDocument();

    });


    it("renders the system status heading", async () => {

        renderStatus();

        await waitForHealth();

        expect(
            screen.getByRole("heading", {
                name: "System Status"
            })
        ).toBeInTheDocument();

    });


    it("renders the authentication status heading", async () => {

        renderStatus();

        await waitForHealth();

        expect(
            screen.getByRole("heading", {
                name: "Authentication Status"
            })
        ).toBeInTheDocument();

    });


    it("renders the application version", async () => {

        renderStatus();

        await waitForHealth();

        expect(
            screen.getByText(
                "Hatch_Tracker v0.1.0"
            )
        ).toBeInTheDocument();

    });


    it("renders the main landmark", async () => {

        renderStatus();

        await waitForHealth();

        expect(
            screen.getByRole("main")
        ).toBeInTheDocument();

    });

});


// ==========================================
// INITIAL HEALTH CHECK
// ==========================================

describe("SystemStatusPage health checks", () => {

    it("requests system health on mount", async () => {

        renderStatus();

        await waitForHealth();

        expect(getHealthStatus)
            .toHaveBeenCalledTimes(1);

    });


    it("displays initial connection loading state", async () => {

        const request = deferred();

        vi.mocked(getHealthStatus)
            .mockReturnValueOnce(request.promise);

        renderStatus();

        expect(
            screen.getByText(
                "Checking connection..."
            )
        ).toBeInTheDocument();

        expect(
            screen.getByRole("button", {
                name: "Checking..."
            })
        ).toBeDisabled();

        await act(async () => {

            request.resolve(HEALTH_RESPONSE);

        });

        await waitForHealth();

    });


    it("displays frontend running status", async () => {

        renderStatus();

        await waitForHealth();

        expect(
            screen.getByText("Frontend")
        ).toBeInTheDocument();

        expect(
            screen.getByText("RUNNING", {
                exact: true
            })
        ).toBeInTheDocument();

    });


    it("displays backend UP status", async () => {

        renderStatus();

        await waitForHealth();

        expect(
            screen.getByText("Backend")
        ).toBeInTheDocument();

        expect(
            screen.getByText("UP", {
                exact: true
            })
        ).toBeInTheDocument();

    });


    it("displays database connected status", async () => {

        renderStatus();

        await waitForHealth();

        expect(
            screen.getByText("Database")
        ).toBeInTheDocument();

        expect(
            screen.getByText("CONNECTED", {
                exact: true
            })
        ).toBeInTheDocument();

    });


    it("uses positive styling for healthy services", async () => {

        renderStatus();

        await waitForHealth();

        for (const value of [
            "RUNNING",
            "UP",
            "CONNECTED"
        ]) {

            expect(
                screen.getByText(value, {
                    exact: true
                })
            ).toHaveClass("text-brand-700");

        }

    });


    it("displays unhealthy backend and database statuses", async () => {

        vi.mocked(getHealthStatus)
            .mockResolvedValueOnce({
                backend: "DOWN",
                database: "DISCONNECTED"
            });

        renderStatus();

        expect(
            await screen.findByText("DOWN", {
                exact: true
            })
        ).toHaveClass("text-amber-600");

        expect(
            screen.getByText("DISCONNECTED", {
                exact: true
            })
        ).toHaveClass("text-amber-600");

    });


    it("removes loading message after successful health check", async () => {

        renderStatus();

        await waitForHealth();

        expect(
            screen.queryByText(
                "Checking connection..."
            )
        ).not.toBeInTheDocument();

        expect(
            screen.getByRole("button", {
                name: "Check Connection"
            })
        ).toBeEnabled();

    });


    it("handles initial health request failure", async () => {

        vi.mocked(getHealthStatus)
            .mockRejectedValueOnce(
                new Error("Backend unavailable.")
            );

        renderStatus();

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Backend unavailable."
        );

        expect(
            screen.queryByText("CONNECTED", {
                exact: true
            })
        ).not.toBeInTheDocument();

        expect(
            screen.getByRole("button", {
                name: "Check Connection"
            })
        ).toBeEnabled();

    });

});


// ==========================================
// MANUAL CONNECTION REFRESH
// ==========================================

describe("SystemStatusPage connection refresh", () => {

    it("requests health again when refresh is clicked", async () => {

        const user = userEvent.setup();

        renderStatus();

        await waitForHealth();

        await user.click(
            screen.getByRole("button", {
                name: "Check Connection"
            })
        );

        expect(getHealthStatus)
            .toHaveBeenCalledTimes(2);

    });


    it("disables refresh while request is pending", async () => {

        const user = userEvent.setup();

        renderStatus();

        await waitForHealth();

        const request = deferred();

        vi.mocked(getHealthStatus)
            .mockReturnValueOnce(request.promise);

        await user.click(
            screen.getByRole("button", {
                name: "Check Connection"
            })
        );

        expect(
            screen.getByRole("button", {
                name: "Checking..."
            })
        ).toBeDisabled();

        await act(async () => {

            request.resolve(HEALTH_RESPONSE);

        });

        expect(
            screen.getByRole("button", {
                name: "Check Connection"
            })
        ).toBeEnabled();

    });


    it("updates service statuses after refresh", async () => {

        const user = userEvent.setup();

        renderStatus();

        await waitForHealth();

        vi.mocked(getHealthStatus)
            .mockResolvedValueOnce({
                backend: "DOWN",
                database: "DISCONNECTED"
            });

        await user.click(
            screen.getByRole("button", {
                name: "Check Connection"
            })
        );

        expect(
            await screen.findByText("DOWN", {
                exact: true
            })
        ).toBeInTheDocument();

        expect(
            screen.getByText("DISCONNECTED", {
                exact: true
            })
        ).toBeInTheDocument();

    });


    it("handles manual connection failure", async () => {

        const user = userEvent.setup();

        renderStatus();

        await waitForHealth();

        vi.mocked(getHealthStatus)
            .mockRejectedValueOnce(
                new Error("Connection lost.")
            );

        await user.click(
            screen.getByRole("button", {
                name: "Check Connection"
            })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Connection lost.");

        expect(
            screen.queryByText("CONNECTED", {
                exact: true
            })
        ).not.toBeInTheDocument();

    });


    it("recovers after initial connection failure", async () => {

        const user = userEvent.setup();

        vi.mocked(getHealthStatus)
            .mockRejectedValueOnce(
                new Error("Backend unavailable.")
            );

        renderStatus();

        await screen.findByRole("alert");

        await user.click(
            screen.getByRole("button", {
                name: "Check Connection"
            })
        );

        await waitForHealth();

        expect(
            screen.queryByText(
                "Backend unavailable."
            )
        ).not.toBeInTheDocument();

    });


    it("recovers after manual connection failure", async () => {

        const user = userEvent.setup();

        renderStatus();

        await waitForHealth();

        vi.mocked(getHealthStatus)
            .mockRejectedValueOnce(
                new Error("Connection lost.")
            );

        await user.click(
            screen.getByRole("button", {
                name: "Check Connection"
            })
        );

        await screen.findByRole("alert");

        await user.click(
            screen.getByRole("button", {
                name: "Check Connection"
            })
        );

        await waitForHealth();

        expect(
            screen.queryByText("Connection lost.")
        ).not.toBeInTheDocument();

        expect(getHealthStatus)
            .toHaveBeenCalledTimes(3);

    });

});


// ==========================================
// AUTHENTICATION STATUS
// ==========================================

describe("SystemStatusPage authentication", () => {

    it.each([
        ["authenticated", "AUTHENTICATED"],
        ["unauthenticated", "UNAUTHENTICATED"],
        ["loading", "LOADING"],
        ["error", "ERROR"]
    ])(
        "displays session status %s",
        async (status, expected) => {

            renderStatus(status);

            await waitForHealth();

            expect(
                screen.getByText(expected, {
                    exact: true
                })
            ).toBeInTheDocument();

        }
    );


    it("displays YES for authenticated administrator", async () => {

        renderStatus("authenticated");

        await waitForHealth();

        expect(
            screen.getByText("YES", {
                exact: true
            })
        ).toHaveClass("text-brand-700");

    });


    it("displays NO for unauthenticated administrator", async () => {

        renderStatus("unauthenticated");

        await waitForHealth();

        expect(
            screen.getByText("NO", {
                exact: true
            })
        ).toHaveClass("text-amber-600");

    });


    it("displays authenticated administrator name", async () => {

        renderStatus("authenticated");

        await waitForHealth();

        expect(
            screen.getByText(TEST_ADMIN.name)
        ).toBeInTheDocument();

    });


    it("does not display administrator name for guests", async () => {

        renderStatus();

        await waitForHealth();

        expect(
            screen.queryByText(TEST_ADMIN.name)
        ).not.toBeInTheDocument();

    });


    it("handles authenticated state without admin data", async () => {

        renderStatus("authenticated", {
            admin: null
        });

        await waitForHealth();

        expect(
            screen.queryByText(TEST_ADMIN.name)
        ).not.toBeInTheDocument();

    });


    it("displays session verification error", async () => {

        renderStatus("error", {
            error: "Session verification failed."
        });

        await waitForHealth();

        expect(
            screen.getByRole("alert")
        ).toHaveTextContent(
            "Session verification failed."
        );

    });


    it("calls refreshSession when check session is clicked", async () => {

        const user = userEvent.setup();

        const { auth } = renderStatus();

        await waitForHealth();

        await user.click(
            screen.getByRole("button", {
                name: "Check Session"
            })
        );

        expect(auth.refreshSession)
            .toHaveBeenCalledTimes(1);

        expect(auth.refreshSession)
            .toHaveBeenCalledWith();

    });


    it("disables session refresh during initial loading", async () => {

        renderStatus("loading");

        await waitForHealth();

        expect(
            screen.getByRole("button", {
                name: "Checking Session..."
            })
        ).toBeDisabled();

    });


    it("disables session refresh during busy authentication", async () => {

        renderStatus("authenticated", {
            busy: true
        });

        await waitForHealth();

        expect(
            screen.getByRole("button", {
                name: "Check Session"
            })
        ).toBeDisabled();

    });


    it("prevents session refresh interaction while busy", async () => {

        const user = userEvent.setup();

        const { auth } = renderStatus(
            "authenticated",
            { busy: true }
        );

        await waitForHealth();

        await user.click(
            screen.getByRole("button", {
                name: "Check Session"
            })
        );

        expect(auth.refreshSession)
            .not.toHaveBeenCalled();

    });

});


// ==========================================
// NAVIGATION
// ==========================================

describe("SystemStatusPage navigation", () => {

    it("links guests to administrator login", async () => {

        renderStatus();

        await waitForHealth();

        expect(
            screen.getByRole("link", {
                name: "Administrator Login"
            })
        ).toHaveAttribute("href", "/login");

    });


    it("links authenticated users to dashboard", async () => {

        renderStatus("authenticated");

        await waitForHealth();

        expect(
            screen.getByRole("link", {
                name: "Open Dashboard"
            })
        ).toHaveAttribute("href", "/dashboard");

    });


    it("hides the login link for authenticated users", async () => {

        renderStatus("authenticated");

        await waitForHealth();

        expect(
            screen.queryByRole("link", {
                name: "Administrator Login"
            })
        ).not.toBeInTheDocument();

    });


    it("hides the dashboard link for guests", async () => {

        renderStatus();

        await waitForHealth();

        expect(
            screen.queryByRole("link", {
                name: "Open Dashboard"
            })
        ).not.toBeInTheDocument();

    });

});


// ==========================================
// ASYNCHRONOUS CLEANUP
// ==========================================

describe("SystemStatusPage cleanup", () => {

    it("handles successful initial request after unmount", async () => {

        const request = deferred();

        vi.mocked(getHealthStatus)
            .mockReturnValueOnce(request.promise);

        const { unmount } = renderStatus();

        unmount();

        await act(async () => {

            request.resolve(HEALTH_RESPONSE);

        });

        expect(
            screen.queryByText("CONNECTED", {
                exact: true
            })
        ).not.toBeInTheDocument();

    });


    it("handles failed initial request after unmount", async () => {

        const request = deferred();

        vi.mocked(getHealthStatus)
            .mockReturnValueOnce(request.promise);

        const { unmount } = renderStatus();

        unmount();

        await act(async () => {

            request.reject(
                new Error("Connection failed.")
            );

        });

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument();

    });


    it("completes loading state after health request", async () => {

        renderStatus();

        await waitFor(() => {

            expect(
                screen.getByRole("button", {
                    name: "Check Connection"
                })
            ).toBeEnabled();

        });

    });

});
