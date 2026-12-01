
import {
    describe,
    it,
    expect,
    vi,
    afterEach
} from "vitest";

import {
    screen,
    fireEvent,
    waitFor,
    act
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import {
    Routes,
    Route,
    useLocation
} from "react-router-dom";

import LoginPage from "./LoginPage";

import { ApiError } from "../services/api";

import {
    createAuthState,
    renderWithAuth,
    AuthTestWrapper
} from "../test/helpers/authTestUtils";


// ==========================================
// TEST DATA
// ==========================================

const VALID_MOBILE = "9123456789";

const VALID_PASSWORD = "TestPassword@123";


// ==========================================
// REUSABLE TEST HELPERS
// ==========================================

function getMobileInput() {

    return screen.getByLabelText("Mobile Number");

}


function getPasswordInput() {

    return screen.getByLabelText("Password", {
        exact: true
    });

}


function getSubmitButton() {

    return screen.getByRole("button", {
        name: "Sign In",
        exact: true
    });

}


function getLoginForm() {

    return getMobileInput().closest("form");

}


function fillCredentials(
    mobile = VALID_MOBILE,
    password = VALID_PASSWORD
) {

    fireEvent.change(getMobileInput(), {
        target: { value: mobile }
    });

    fireEvent.change(getPasswordInput(), {
        target: { value: password }
    });

}


function renderLogin(overrides = {}) {

    const auth = createAuthState(
        "unauthenticated",
        overrides
    );

    const result = renderWithAuth(
        <LoginPage />,
        {
            auth,
            initialEntries: ["/login"]
        }
    );

    return {
        ...result,
        auth
    };

}


function LocationTracker() {

    const location = useLocation();

    return (
        <div data-testid="current-location">
            {location.pathname}
        </div>
    );

}


function LoginTestRoutes() {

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
                    element={<LoginPage />}
                />

            </Routes>

        </>

    );

}


// ==========================================
// TIMER CLEANUP
// ==========================================

afterEach(() => {

    vi.useRealTimers();

});


// ==========================================
// 1. RENDERING AND ACCESSIBILITY
// ==========================================

describe("LoginPage rendering", () => {

    it("renders the administrator login dialog", () => {

        renderLogin();

        expect(
            screen.getByRole("dialog", {
                name: "Administrator Login"
            })
        ).toBeInTheDocument();

    });


    it("renders Hatch_Tracker branding", () => {

        renderLogin();

        expect(
            screen.getByText("Hatch_Tracker")
        ).toBeInTheDocument();

    });


    it("renders the login description", () => {

        renderLogin();

        expect(
            screen.getByText(
                "Sign in to manage your incubator."
            )
        ).toBeInTheDocument();

    });


    it("renders the Indian country code", () => {

        renderLogin();

        expect(
            screen.getByText("+91")
        ).toBeInTheDocument();

    });


    it("renders an empty mobile number input", () => {

        renderLogin();

        expect(getMobileInput()).toHaveValue("");

    });


    it("renders an empty password input", () => {

        renderLogin();

        expect(getPasswordInput()).toHaveValue("");

    });


    it("hides the password by default", () => {

        renderLogin();

        expect(getPasswordInput())
            .toHaveAttribute("type", "password");

    });


    it("uses telephone input for mobile number", () => {

        renderLogin();

        expect(getMobileInput())
            .toHaveAttribute("type", "tel");

    });


    it("uses numeric mobile keyboard configuration", () => {

        renderLogin();

        expect(getMobileInput())
            .toHaveAttribute("inputmode", "numeric");

    });


    it("limits mobile input to ten digits", () => {

        renderLogin();

        expect(getMobileInput())
            .toHaveAttribute("maxlength", "10");

    });


    it("provides username autocomplete", () => {

        renderLogin();

        expect(getMobileInput())
            .toHaveAttribute("autocomplete", "username");

    });


    it("provides current password autocomplete", () => {

        renderLogin();

        expect(getPasswordInput())
            .toHaveAttribute(
                "autocomplete",
                "current-password"
            );

    });


    it("renders an enabled submit button", () => {

        renderLogin();

        expect(getSubmitButton()).toBeEnabled();

    });


    it("renders an enabled close button", () => {

        renderLogin();

        expect(
            screen.getByRole("button", {
                name: "Close dialog"
            })
        ).toBeEnabled();

    });


    it("renders protected access information", () => {

        renderLogin();

        expect(
            screen.getByText(
                "Protected administrator access"
            )
        ).toBeInTheDocument();

    });

});


// ==========================================
// 2. MOBILE NUMBER INPUT
// ==========================================

describe("LoginPage mobile number input", () => {

    it("accepts a valid mobile number", () => {

        renderLogin();

        fireEvent.change(getMobileInput(), {
            target: {
                value: VALID_MOBILE
            }
        });

        expect(getMobileInput())
            .toHaveValue(VALID_MOBILE);

    });


    it("removes alphabetic characters", () => {

        renderLogin();

        fireEvent.change(getMobileInput(), {
            target: {
                value: "91abc23456789"
            }
        });

        expect(getMobileInput())
            .toHaveValue("9123456789");

    });


    it("removes special characters", () => {

        renderLogin();

        fireEvent.change(getMobileInput(), {
            target: {
                value: "912-345@6789"
            }
        });

        expect(getMobileInput())
            .toHaveValue("9123456789");

    });


    it("removes whitespace", () => {

        renderLogin();

        fireEvent.change(getMobileInput(), {
            target: {
                value: "91234 56789"
            }
        });

        expect(getMobileInput())
            .toHaveValue("9123456789");

    });


    it("truncates input beyond ten digits", () => {

        renderLogin();

        fireEvent.change(getMobileInput(), {
            target: {
                value: "9123456789012345"
            }
        });

        expect(getMobileInput())
            .toHaveValue("9123456789");

    });


    it("removes entirely nonnumeric input", () => {

        renderLogin();

        fireEvent.change(getMobileInput(), {
            target: {
                value: "abcdef!@#"
            }
        });

        expect(getMobileInput()).toHaveValue("");

    });


    it("allows mobile input to be cleared", () => {

        renderLogin();

        fillCredentials();

        fireEvent.change(getMobileInput(), {
            target: {
                value: ""
            }
        });

        expect(getMobileInput()).toHaveValue("");

    });

});


// ==========================================
// 3. PASSWORD INPUT AND VISIBILITY
// ==========================================

describe("LoginPage password input", () => {

    it("accepts password input", () => {

        renderLogin();

        fireEvent.change(getPasswordInput(), {
            target: {
                value: VALID_PASSWORD
            }
        });

        expect(getPasswordInput())
            .toHaveValue(VALID_PASSWORD);

    });


    it("preserves password whitespace", () => {

        renderLogin();

        const password = "  TestPassword@123  ";

        fireEvent.change(getPasswordInput(), {
            target: {
                value: password
            }
        });

        expect(getPasswordInput())
            .toHaveValue(password);

    });


    it("shows password when visibility is enabled", async () => {

        const user = userEvent.setup();

        renderLogin();

        fillCredentials();

        await user.click(
            screen.getByRole("button", {
                name: "Show password"
            })
        );

        expect(getPasswordInput())
            .toHaveAttribute("type", "text");

        expect(getPasswordInput())
            .toHaveValue(VALID_PASSWORD);

    });


    it("hides password when visibility is disabled", async () => {

        const user = userEvent.setup();

        renderLogin();

        await user.click(
            screen.getByRole("button", {
                name: "Show password"
            })
        );

        await user.click(
            screen.getByRole("button", {
                name: "Hide password"
            })
        );

        expect(getPasswordInput())
            .toHaveAttribute("type", "password");

    });


    it("does not submit login when toggling visibility", async () => {

        const user = userEvent.setup();

        const { auth } = renderLogin();

        await user.click(
            screen.getByRole("button", {
                name: "Show password"
            })
        );

        expect(auth.login)
            .not.toHaveBeenCalled();

    });

});


// ==========================================
// 4. FORM VALIDATION
// ==========================================

describe("LoginPage validation", () => {

    it("shows both errors when fields are empty", async () => {

        const user = userEvent.setup();

        renderLogin();

        await user.click(getSubmitButton());

        expect(
            screen.getByText(
                "Please enter your mobile number."
            )
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                "Please enter your password."
            )
        ).toBeInTheDocument();

    });


    it("does not authenticate an empty form", () => {

        const { auth } = renderLogin();

        fireEvent.submit(getLoginForm());

        expect(auth.login)
            .not.toHaveBeenCalled();

    });


    it.each([
        "123",
        "1234567890",
        "5123456789",
        "0123456789",
        "912345678"
    ])(
        "rejects invalid mobile number %s",
        mobile => {

            const { auth } = renderLogin();

            fillCredentials(
                mobile,
                VALID_PASSWORD
            );

            fireEvent.submit(getLoginForm());

            expect(
                screen.getByText(
                    "Enter a valid 10-digit Indian mobile number."
                )
            ).toBeInTheDocument();

            expect(auth.login)
                .not.toHaveBeenCalled();

        }
    );


    it("rejects an empty password", () => {

        const { auth } = renderLogin();

        fillCredentials(
            VALID_MOBILE,
            ""
        );

        fireEvent.submit(getLoginForm());

        expect(
            screen.getByText(
                "Please enter your password."
            )
        ).toBeInTheDocument();

        expect(auth.login)
            .not.toHaveBeenCalled();

    });


    it("rejects passwords exceeding 72 ASCII bytes", () => {

        const { auth } = renderLogin();

        fillCredentials(
            VALID_MOBILE,
            "a".repeat(73)
        );

        fireEvent.submit(getLoginForm());

        expect(
            screen.getByText(
                "Password cannot exceed 72 UTF-8 bytes."
            )
        ).toBeInTheDocument();

        expect(auth.login)
            .not.toHaveBeenCalled();

    });


    it("rejects multibyte passwords exceeding 72 bytes", () => {

        const { auth } = renderLogin();

        fillCredentials(
            VALID_MOBILE,
            "😀".repeat(19)
        );

        fireEvent.submit(getLoginForm());

        expect(
            screen.getByText(
                "Password cannot exceed 72 UTF-8 bytes."
            )
        ).toBeInTheDocument();

        expect(auth.login)
            .not.toHaveBeenCalled();

    });


    it("accepts a password containing exactly 72 bytes", async () => {

        const login = vi.fn()
            .mockResolvedValue({ authenticated: true });

        renderLogin({ login });

        const password = "a".repeat(72);

        fillCredentials(
            VALID_MOBILE,
            password
        );

        fireEvent.submit(getLoginForm());

        await waitFor(() => {

            expect(login).toHaveBeenCalledWith(
                VALID_MOBILE,
                password
            );

        });

    });


    it("does not enforce password creation length during login", async () => {

        const login = vi.fn()
            .mockResolvedValue({ authenticated: true });

        renderLogin({ login });

        fillCredentials(
            VALID_MOBILE,
            "short"
        );

        fireEvent.submit(getLoginForm());

        await waitFor(() => {

            expect(login).toHaveBeenCalledWith(
                VALID_MOBILE,
                "short"
            );

        });

    });


    it("marks invalid mobile input for accessibility", () => {

        renderLogin();

        fireEvent.submit(getLoginForm());

        expect(getMobileInput())
            .toHaveAttribute("aria-invalid", "true");

        expect(getMobileInput())
            .toHaveAttribute(
                "aria-describedby",
                "mobile-error"
            );

    });


    it("marks invalid password input for accessibility", () => {

        renderLogin();

        fireEvent.submit(getLoginForm());

        expect(getPasswordInput())
            .toHaveAttribute("aria-invalid", "true");

        expect(getPasswordInput())
            .toHaveAttribute(
                "aria-describedby",
                "password-error"
            );

    });


    it("clears mobile validation error when edited", () => {

        renderLogin();

        fireEvent.submit(getLoginForm());

        fireEvent.change(getMobileInput(), {
            target: {
                value: VALID_MOBILE
            }
        });

        expect(
            screen.queryByText(
                "Please enter your mobile number."
            )
        ).not.toBeInTheDocument();

        expect(getMobileInput())
            .toHaveAttribute("aria-invalid", "false");

    });


    it("clears password validation error when edited", () => {

        renderLogin();

        fireEvent.submit(getLoginForm());

        fireEvent.change(getPasswordInput(), {
            target: {
                value: VALID_PASSWORD
            }
        });

        expect(
            screen.queryByText(
                "Please enter your password."
            )
        ).not.toBeInTheDocument();

        expect(getPasswordInput())
            .toHaveAttribute("aria-invalid", "false");

    });

});


// ==========================================
// 5. SUCCESSFUL AUTHENTICATION
// ==========================================

describe("LoginPage successful authentication", () => {

    it("calls login with correct credentials", async () => {

        const user = userEvent.setup();

        const login = vi.fn()
            .mockResolvedValue({ authenticated: true });

        renderLogin({ login });

        fillCredentials();

        await user.click(getSubmitButton());

        expect(login).toHaveBeenCalledTimes(1);

        expect(login).toHaveBeenCalledWith(
            VALID_MOBILE,
            VALID_PASSWORD
        );

    });


    it("passes password whitespace unchanged", async () => {

        const login = vi.fn()
            .mockResolvedValue({ authenticated: true });

        renderLogin({ login });

        const password = "  TestPassword@123  ";

        fillCredentials(
            VALID_MOBILE,
            password
        );

        fireEvent.submit(getLoginForm());

        await waitFor(() => {

            expect(login).toHaveBeenCalledWith(
                VALID_MOBILE,
                password
            );

        });

    });


    it("clears password after successful login", async () => {

        const login = vi.fn()
            .mockResolvedValue({ authenticated: true });

        renderLogin({ login });

        fillCredentials();

        fireEvent.submit(getLoginForm());

        await waitFor(() => {

            expect(getPasswordInput())
                .toHaveValue("");

        });

    });


    it("resets password visibility after success", async () => {

        const user = userEvent.setup();

        const login = vi.fn()
            .mockResolvedValue({ authenticated: true });

        renderLogin({ login });

        fillCredentials();

        await user.click(
            screen.getByRole("button", {
                name: "Show password"
            })
        );

        await user.click(getSubmitButton());

        expect(getPasswordInput())
            .toHaveAttribute("type", "password");

    });


    it("retains mobile number after successful login", async () => {

        const login = vi.fn()
            .mockResolvedValue({ authenticated: true });

        renderLogin({ login });

        fillCredentials();

        fireEvent.submit(getLoginForm());

        await waitFor(() => {

            expect(getPasswordInput())
                .toHaveValue("");

        });

        expect(getMobileInput())
            .toHaveValue(VALID_MOBILE);

    });


    it("does not persist credentials in browser storage", async () => {

        const storageSpy = vi.spyOn(
            Storage.prototype,
            "setItem"
        );

        const login = vi.fn()
            .mockResolvedValue({ authenticated: true });

        renderLogin({ login });

        fillCredentials();

        fireEvent.submit(getLoginForm());

        await waitFor(() => {

            expect(getPasswordInput())
                .toHaveValue("");

        });

        expect(storageSpy)
            .not.toHaveBeenCalled();

    });

});


// ==========================================
// 6. AUTHENTICATION ERRORS
// ==========================================

describe("LoginPage authentication errors", () => {

    it("displays invalid credentials for HTTP 401", async () => {

        const login = vi.fn().mockRejectedValue(
            new ApiError("Unauthorized", 401)
        );

        renderLogin({ login });

        fillCredentials();

        fireEvent.submit(getLoginForm());

        expect(
            await screen.findByText(
                "Invalid mobile number or password."
            )
        ).toBeInTheDocument();

    });


    it("displays security verification error for HTTP 403", async () => {

        const login = vi.fn().mockRejectedValue(
            new ApiError("Forbidden", 403)
        );

        renderLogin({ login });

        fillCredentials();

        fireEvent.submit(getLoginForm());

        expect(
            await screen.findByText(
                "Security verification failed. Please try again."
            )
        ).toBeInTheDocument();

    });


    it.each([
        [400, "Invalid request data."],
        [500, "Internal server error."],
        [503, "Server temporarily unavailable."],
        [0, "Unable to connect to the server."]
    ])(
        "displays the supplied API message for status %s",
        async (status, message) => {

            const login = vi.fn().mockRejectedValue(
                new ApiError(message, status)
            );

            renderLogin({ login });

            fillCredentials();

            fireEvent.submit(getLoginForm());

            expect(
                await screen.findByText(message)
            ).toBeInTheDocument();

        }
    );


    it("displays fallback for an empty API error message", async () => {

        const login = vi.fn().mockRejectedValue(
            new ApiError("", 500)
        );

        renderLogin({ login });

        fillCredentials();

        fireEvent.submit(getLoginForm());

        expect(
            await screen.findByText(
                "Unable to sign in."
            )
        ).toBeInTheDocument();

    });


    it("handles unexpected JavaScript errors", async () => {

        const login = vi.fn().mockRejectedValue(
            new Error("Unexpected internal error")
        );

        renderLogin({ login });

        fillCredentials();

        fireEvent.submit(getLoginForm());

        expect(
            await screen.findByText(
                "Unable to connect. Please try again."
            )
        ).toBeInTheDocument();

        expect(
            screen.queryByText(
                "Unexpected internal error"
            )
        ).not.toBeInTheDocument();

    });


    it("clears password after failed authentication", async () => {

        const login = vi.fn().mockRejectedValue(
            new ApiError("Unauthorized", 401)
        );

        renderLogin({ login });

        fillCredentials();

        fireEvent.submit(getLoginForm());

        await waitFor(() => {

            expect(getPasswordInput())
                .toHaveValue("");

        });

    });


    it("resets password visibility after failed login", async () => {

        const user = userEvent.setup();

        const login = vi.fn().mockRejectedValue(
            new ApiError("Unauthorized", 401)
        );

        renderLogin({ login });

        fillCredentials();

        await user.click(
            screen.getByRole("button", {
                name: "Show password"
            })
        );

        await user.click(getSubmitButton());

        expect(getPasswordInput())
            .toHaveAttribute("type", "password");

    });


    it("clears login error when mobile number is edited", async () => {

        const login = vi.fn().mockRejectedValue(
            new ApiError("Unauthorized", 401)
        );

        renderLogin({ login });

        fillCredentials();

        fireEvent.submit(getLoginForm());

        await screen.findByText(
            "Invalid mobile number or password."
        );

        fireEvent.change(getMobileInput(), {
            target: {
                value: "8123456789"
            }
        });

        expect(
            screen.queryByText(
                "Invalid mobile number or password."
            )
        ).not.toBeInTheDocument();

    });


    it("clears login error when password is edited", async () => {

        const login = vi.fn().mockRejectedValue(
            new ApiError("Unauthorized", 401)
        );

        renderLogin({ login });

        fillCredentials();

        fireEvent.submit(getLoginForm());

        await screen.findByText(
            "Invalid mobile number or password."
        );

        fireEvent.change(getPasswordInput(), {
            target: {
                value: "AnotherPassword@123"
            }
        });

        expect(
            screen.queryByText(
                "Invalid mobile number or password."
            )
        ).not.toBeInTheDocument();

    });

});


// ==========================================
// 7. LOGIN RATE LIMITING
// ==========================================

describe("LoginPage rate limiting", () => {

    async function triggerRateLimit(retryAfter) {

        const login = vi.fn().mockRejectedValue(
            new ApiError(
                "Too many requests",
                429,
                null,
                retryAfter
            )
        );

        const result = renderLogin({ login });

        fillCredentials();

        await act(async () => {

            fireEvent.submit(getLoginForm());

        });

        return {
            ...result,
            login
        };

    }


    it("displays rate limit error for HTTP 429", async () => {

        await triggerRateLimit(30);

        expect(
            screen.getByText(
                "Too many login attempts. Please try again later."
            )
        ).toBeInTheDocument();

    });


    it("displays the supplied retry duration", async () => {

        await triggerRateLimit(90);

        expect(
            screen.getByRole("button", {
                name: "Try again in 01:30"
            })
        ).toBeInTheDocument();

    });


    it.each([
        null,
        undefined,
        0,
        -5,
        "invalid",
        Infinity
    ])(
        "defaults to 60 seconds for invalid retry duration %s",
        async retryAfter => {

            await triggerRateLimit(retryAfter);

            expect(
                screen.getByRole("button", {
                    name: "Try again in 01:00"
                })
            ).toBeInTheDocument();

        }
    );


    it("rounds fractional retry duration upward", async () => {

        await triggerRateLimit(10.2);

        expect(
            screen.getByRole("button", {
                name: "Try again in 00:11"
            })
        ).toBeInTheDocument();

    });


    it("disables mobile input during rate limiting", async () => {

        await triggerRateLimit(30);

        expect(getMobileInput()).toBeDisabled();

    });


    it("disables password input during rate limiting", async () => {

        await triggerRateLimit(30);

        expect(getPasswordInput()).toBeDisabled();

    });


    it("disables password visibility during rate limiting", async () => {

        await triggerRateLimit(30);

        expect(
            screen.getByRole("button", {
                name: "Show password"
            })
        ).toBeDisabled();

    });


    it("disables submit button during rate limiting", async () => {

        await triggerRateLimit(30);

        expect(
            screen.getByRole("button", {
                name: "Try again in 00:30"
            })
        ).toBeDisabled();

    });


    it("clears password after rate limiting", async () => {

        await triggerRateLimit(30);

        expect(getPasswordInput()).toHaveValue("");

    });


    it("prevents direct form submission during rate limiting", async () => {

        const { login } = await triggerRateLimit(30);

        fireEvent.submit(getLoginForm());

        expect(login).toHaveBeenCalledTimes(1);

    });


    it("decreases retry countdown every second", async () => {

        vi.useFakeTimers();

        await triggerRateLimit(5);

        expect(
            screen.getByRole("button", {
                name: "Try again in 00:05"
            })
        ).toBeDisabled();

        await act(async () => {

            await vi.advanceTimersByTimeAsync(2000);

        });

        expect(
            screen.getByRole("button", {
                name: "Try again in 00:03"
            })
        ).toBeDisabled();

    });


    it("reenables login when retry countdown finishes", async () => {

        vi.useFakeTimers();

        await triggerRateLimit(3);

        await act(async () => {

            await vi.advanceTimersByTimeAsync(3000);

        });

        expect(getSubmitButton()).toBeEnabled();

        expect(getMobileInput()).toBeEnabled();

        expect(getPasswordInput()).toBeEnabled();

    });


    it("removes rate limit error after countdown finishes", async () => {

        vi.useFakeTimers();

        await triggerRateLimit(2);

        await act(async () => {

            await vi.advanceTimersByTimeAsync(2000);

        });

        expect(
            screen.queryByText(
                "Too many login attempts. Please try again later."
            )
        ).not.toBeInTheDocument();

    });


    it("allows authentication after retry countdown expires", async () => {

        vi.useFakeTimers();

        const { login } = await triggerRateLimit(2);

        login.mockResolvedValue({
            authenticated: true
        });

        await act(async () => {

            await vi.advanceTimersByTimeAsync(2000);

        });

        fillCredentials();

        await act(async () => {

            fireEvent.submit(getLoginForm());

        });

        expect(login).toHaveBeenCalledTimes(2);

        expect(login).toHaveBeenLastCalledWith(
            VALID_MOBILE,
            VALID_PASSWORD
        );

    });


    it("clears countdown interval when unmounted", async () => {

        vi.useFakeTimers();

        const clearIntervalSpy = vi.spyOn(
            globalThis,
            "clearInterval"
        );

        const { unmount } =
            await triggerRateLimit(30);

        clearIntervalSpy.mockClear();

        unmount();

        expect(clearIntervalSpy)
            .toHaveBeenCalled();

    });

});


// ==========================================
// 8. BUSY AND SESSION LOADING STATES
// ==========================================

describe("LoginPage loading states", () => {

    it("displays signing in message while busy", () => {

        renderLogin({
            busy: true
        });

        expect(
            screen.getByRole("button", {
                name: "Signing in..."
            })
        ).toBeDisabled();

    });


    it("disables mobile input while busy", () => {

        renderLogin({
            busy: true
        });

        expect(getMobileInput()).toBeDisabled();

    });


    it("disables password input while busy", () => {

        renderLogin({
            busy: true
        });

        expect(getPasswordInput()).toBeDisabled();

    });


    it("disables visibility toggle while busy", () => {

        renderLogin({
            busy: true
        });

        expect(
            screen.getByRole("button", {
                name: "Show password"
            })
        ).toBeDisabled();

    });


    it("disables modal close while busy", () => {

        renderLogin({
            busy: true
        });

        expect(
            screen.getByRole("button", {
                name: "Close dialog"
            })
        ).toBeDisabled();

    });


    it("prevents form submission while busy", () => {

        const { auth } = renderLogin({
            busy: true
        });

        fireEvent.submit(getLoginForm());

        expect(auth.login)
            .not.toHaveBeenCalled();

    });


    it("displays session checking message while loading", () => {

        renderLogin({
            isLoading: true
        });

        expect(
            screen.getByRole("button", {
                name: "Checking session..."
            })
        ).toBeDisabled();

    });


    it("disables inputs while checking session", () => {

        renderLogin({
            isLoading: true
        });

        expect(getMobileInput()).toBeDisabled();

        expect(getPasswordInput()).toBeDisabled();

    });


    it("prevents submission while checking session", () => {

        const { auth } = renderLogin({
            isLoading: true
        });

        fireEvent.submit(getLoginForm());

        expect(auth.login)
            .not.toHaveBeenCalled();

    });


    it("prioritizes signing in over session checking", () => {

        renderLogin({
            busy: true,
            isLoading: true
        });

        expect(
            screen.getByRole("button", {
                name: "Signing in..."
            })
        ).toBeDisabled();

    });


    it("reenables form when busy operation finishes", () => {

        const { rerender } = renderLogin({
            busy: true
        });

        rerender(

            <AuthTestWrapper
                auth={createAuthState(
                    "unauthenticated",
                    { busy: false }
                )}
                initialEntries={["/login"]}
            >

                <LoginPage />

            </AuthTestWrapper>

        );

        expect(getSubmitButton()).toBeEnabled();

        expect(getMobileInput()).toBeEnabled();

        expect(getPasswordInput()).toBeEnabled();

    });

});


// ==========================================
// 9. MODAL CLOSING AND NAVIGATION
// ==========================================

describe("LoginPage navigation", () => {

    it("returns to public home when dialog is closed", async () => {

        const user = userEvent.setup();

        renderWithAuth(
            <LoginTestRoutes />,
            {
                auth: createAuthState(),
                initialEntries: ["/login"]
            }
        );

        await user.click(
            screen.getByRole("button", {
                name: "Close dialog"
            })
        );

        expect(
            await screen.findByRole("heading", {
                name: "Public Home"
            })
        ).toBeInTheDocument();

        expect(
            screen.getByTestId("current-location")
        ).toHaveTextContent(/^\/$/);

    });


    it("removes login dialog after closing", async () => {

        const user = userEvent.setup();

        renderWithAuth(
            <LoginTestRoutes />,
            {
                auth: createAuthState(),
                initialEntries: ["/login"]
            }
        );

        fillCredentials();

        await user.click(
            screen.getByRole("button", {
                name: "Close dialog"
            })
        );

        expect(screen.getByRole("dialog", {name: "Discard changes?"})).toBeInTheDocument();
        await user.click(screen.getByRole("button", {name: "Discard changes", exact: true}));

        expect(
            screen.queryByRole("dialog", {
                name: "Administrator Login"
            })
        ).not.toBeInTheDocument();

    });


    it("returns home when dialog receives a cancel event", async () => {

        renderWithAuth(
            <LoginTestRoutes />,
            {
                auth: createAuthState(),
                initialEntries: ["/login"]
            }
        );

        const dialog = screen.getByRole("dialog");

        fireEvent(
            dialog,
            new Event("cancel", {
                bubbles: true,
                cancelable: true
            })
        );

        expect(
            await screen.findByText("Public Home")
        ).toBeInTheDocument();

    });


    it("prevents closing while authentication is busy", async () => {

        const user = userEvent.setup();

        renderWithAuth(
            <LoginTestRoutes />,
            {
                auth: createAuthState(
                    "unauthenticated",
                    { busy: true }
                ),
                initialEntries: ["/login"]
            }
        );

        await user.click(
            screen.getByRole("button", {
                name: "Close dialog"
            })
        );

        expect(
            screen.getByRole("dialog")
        ).toBeInTheDocument();

        expect(
            screen.getByTestId("current-location")
        ).toHaveTextContent("/login");

    });


    it("prevents cancel event from closing a busy dialog", () => {

        renderWithAuth(
            <LoginTestRoutes />,
            {
                auth: createAuthState(
                    "unauthenticated",
                    { busy: true }
                ),
                initialEntries: ["/login"]
            }
        );

        fireEvent(
            screen.getByRole("dialog"),
            new Event("cancel", {
                bubbles: true,
                cancelable: true
            })
        );

        expect(
            screen.getByRole("dialog")
        ).toBeInTheDocument();

        expect(
            screen.getByTestId("current-location")
        ).toHaveTextContent("/login");

    });

});
