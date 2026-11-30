
import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import {
    screen
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import {
    Routes,
    Route
} from "react-router-dom";

import SessionError from "./SessionError";

import {
    createAuthState,
    renderWithAuth,
    AuthTestWrapper
} from "../../test/helpers/authTestUtils";


// ==========================================
// SESSION ERROR TESTS
// ==========================================

describe("SessionError", () => {

    it("renders the session verification error heading", () => {

        renderWithAuth(<SessionError />, {
            auth: createAuthState("error")
        });

        expect(
            screen.getByRole("heading", {
                name: "Session Verification Failed"
            })
        ).toBeInTheDocument();

    });


    it("renders the error description", () => {

        renderWithAuth(<SessionError />, {
            auth: createAuthState("error")
        });

        expect(
            screen.getByText(
                "We could not verify your session."
            )
        ).toBeInTheDocument();

    });


    it("displays the supplied authentication error", () => {

        renderWithAuth(<SessionError />, {
            auth: createAuthState("error", {
                error: "Backend connection failed."
            })
        });

        expect(
            screen.getByText("Backend connection failed.")
        ).toBeInTheDocument();

    });


    it("displays the default message when error is empty", () => {

        renderWithAuth(<SessionError />, {
            auth: createAuthState("error", {
                error: ""
            })
        });

        expect(
            screen.getByText(
                "Unable to connect to the server."
            )
        ).toBeInTheDocument();

    });


    it("renders an enabled retry button", () => {

        renderWithAuth(<SessionError />, {
            auth: createAuthState("error")
        });

        expect(
            screen.getByRole("button", {
                name: "Retry Connection"
            })
        ).toBeEnabled();

    });


    it("calls refreshSession when retry is clicked", async () => {

        const user = userEvent.setup();

        const refreshSession = vi.fn()
            .mockResolvedValue(null);

        renderWithAuth(<SessionError />, {
            auth: createAuthState("error", {
                refreshSession
            })
        });

        await user.click(
            screen.getByRole("button", {
                name: "Retry Connection"
            })
        );

        expect(refreshSession)
            .toHaveBeenCalledTimes(1);

        expect(refreshSession)
            .toHaveBeenCalledWith();

    });


    it("disables retry while an authentication operation is busy", () => {

        renderWithAuth(<SessionError />, {
            auth: createAuthState("error", {
                busy: true
            })
        });

        expect(
            screen.getByRole("button", {
                name: "Retry Connection"
            })
        ).toBeDisabled();

    });


    it("disables retry while session verification is loading", () => {

        renderWithAuth(<SessionError />, {
            auth: createAuthState("error", {
                isLoading: true
            })
        });

        expect(
            screen.getByRole("button", {
                name: "Retry Connection"
            })
        ).toBeDisabled();

    });


    it("does not call refreshSession when retry is disabled", async () => {

        const user = userEvent.setup();

        const refreshSession = vi.fn();

        renderWithAuth(<SessionError />, {
            auth: createAuthState("error", {
                busy: true,
                refreshSession
            })
        });

        await user.click(
            screen.getByRole("button", {
                name: "Retry Connection"
            })
        );

        expect(refreshSession)
            .not.toHaveBeenCalled();

    });


    it("enables retry after the busy state ends", () => {

        const { rerender } = renderWithAuth(
            <SessionError />,
            {
                auth: createAuthState("error", {
                    busy: true
                })
            }
        );

        expect(
            screen.getByRole("button", {
                name: "Retry Connection"
            })
        ).toBeDisabled();

        rerender(

            <AuthTestWrapper
                auth={createAuthState("error", {
                    busy: false
                })}
            >
                <SessionError />
            </AuthTestWrapper>

        );

        expect(
            screen.getByRole("button", {
                name: "Retry Connection"
            })
        ).toBeEnabled();

    });


    it("renders a link to the public home page", () => {

        renderWithAuth(<SessionError />, {
            auth: createAuthState("error")
        });

        expect(
            screen.getByRole("link", {
                name: "Back to Home"
            })
        ).toHaveAttribute("href", "/");

    });


    it("navigates to public home when the link is clicked", async () => {

        const user = userEvent.setup();

        renderWithAuth(

            <Routes>

                <Route
                    path="/"
                    element={<h1>Public Home</h1>}
                />

                <Route
                    path="/dashboard"
                    element={<SessionError />}
                />

            </Routes>,

            {
                auth: createAuthState("error"),
                initialEntries: ["/dashboard"]
            }

        );

        await user.click(
            screen.getByRole("link", {
                name: "Back to Home"
            })
        );

        expect(
            await screen.findByRole("heading", {
                name: "Public Home"
            })
        ).toBeInTheDocument();

    });


    it("provides a main accessibility landmark", () => {

        renderWithAuth(<SessionError />, {
            auth: createAuthState("error")
        });

        expect(
            screen.getByRole("main")
        ).toBeInTheDocument();

    });

});
