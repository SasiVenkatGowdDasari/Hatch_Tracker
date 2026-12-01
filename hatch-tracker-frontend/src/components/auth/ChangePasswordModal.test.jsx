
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

import ChangePasswordModal from "./ChangePasswordModal";

import { ApiError } from "../../services/api";

import {
    createAuthState,
    renderWithAuth,
    AuthTestWrapper
} from "../../test/helpers/authTestUtils";


// ==========================================
// TEST DATA
// ==========================================

const CURRENT_PASSWORD = "CurrentPassword@123";

const NEW_PASSWORD = "NewPassword@456";

const FIELD_LABELS = [
    "Current Password",
    "New Password",
    "Confirm New Password"
];

const REQUIREMENTS = [
    "At least 12 characters",
    "Maximum 72 UTF-8 bytes",
    "Different from current password",
    "Passwords match"
];


// ==========================================
// REUSABLE TEST HELPERS
// ==========================================

function getCurrentPasswordInput() {

    return screen.getByLabelText(
        "Current Password",
        { exact: true }
    );

}


function getNewPasswordInput() {

    return screen.getByLabelText(
        "New Password",
        { exact: true }
    );

}


function getConfirmPasswordInput() {

    return screen.getByLabelText(
        "Confirm New Password",
        { exact: true }
    );

}


function getPasswordInputs() {

    return [
        getCurrentPasswordInput(),
        getNewPasswordInput(),
        getConfirmPasswordInput()
    ];

}


function getSubmitButton() {

    return screen.getByRole("button", {
        name: "Update Password",
        exact: true
    });

}


function getCancelButton() {

    return screen.getByRole("button", {
        name: "Cancel",
        exact: true
    });

}


function getCloseButton() {

    return screen.getByRole("button", {
        name: "Close dialog"
    });

}


function getForm() {

    return getCurrentPasswordInput()
        .closest("form");

}


function fillPasswords(
    currentPassword = CURRENT_PASSWORD,
    newPassword = NEW_PASSWORD,
    confirmPassword = NEW_PASSWORD
) {

    fireEvent.change(
        getCurrentPasswordInput(),
        {
            target: {
                value: currentPassword
            }
        }
    );

    fireEvent.change(
        getNewPasswordInput(),
        {
            target: {
                value: newPassword
            }
        }
    );

    fireEvent.change(
        getConfirmPasswordInput(),
        {
            target: {
                value: confirmPassword
            }
        }
    );

}


function expectPasswordsCleared() {

    getPasswordInputs().forEach(input => {

        expect(input).toHaveValue("");

    });

}


function expectInputsDisabled() {

    getPasswordInputs().forEach(input => {

        expect(input).toBeDisabled();

    });

}


function expectInputsEnabled() {

    getPasswordInputs().forEach(input => {

        expect(input).toBeEnabled();

    });

}


function expectRequirement(
    requirement,
    satisfied
) {

    const indicator = screen.getByText(
        requirement,
        { exact: true }
    );

    expect(indicator).toHaveClass(
        satisfied
            ? "text-brand-700"
            : "text-slate-500"
    );

}


function renderChangePassword(
    overrides = {},
    onClose = vi.fn()
) {

    const auth = createAuthState(
        "authenticated",
        overrides
    );

    const result = renderWithAuth(

        <ChangePasswordModal
            onClose={onClose}
        />,

        {
            auth,
            initialEntries: ["/profile"]
        }

    );

    return {
        ...result,
        auth,
        onClose
    };

}


async function submitPasswords() {

    await act(async () => {

        fireEvent.submit(getForm());

    });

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

describe("ChangePasswordModal rendering", () => {

    it("renders the change password dialog", () => {

        renderChangePassword();

        expect(
            screen.getByRole("dialog", {
                name: "Change Password"
            })
        ).toBeInTheDocument();

    });


    it("renders the secure account heading", () => {

        renderChangePassword();

        expect(
            screen.getByText(
                "Secure Your Account"
            )
        ).toBeInTheDocument();

    });


    it("renders the administrator password description", () => {

        renderChangePassword();

        expect(
            screen.getByText(
                "Update your administrator password."
            )
        ).toBeInTheDocument();

    });


    it.each(FIELD_LABELS)(
        "renders the %s input",
        label => {

            renderChangePassword();

            expect(
                screen.getByLabelText(
                    label,
                    { exact: true }
                )
            ).toBeInTheDocument();

        }
    );


    it.each(FIELD_LABELS)(
        "initializes %s as empty",
        label => {

            renderChangePassword();

            expect(
                screen.getByLabelText(
                    label,
                    { exact: true }
                )
            ).toHaveValue("");

        }
    );


    it.each(FIELD_LABELS)(
        "hides %s by default",
        label => {

            renderChangePassword();

            expect(
                screen.getByLabelText(
                    label,
                    { exact: true }
                )
            ).toHaveAttribute(
                "type",
                "password"
            );

        }
    );


    it("uses current password autocomplete", () => {

        renderChangePassword();

        expect(getCurrentPasswordInput())
            .toHaveAttribute(
                "autocomplete",
                "current-password"
            );

    });


    it("uses new password autocomplete", () => {

        renderChangePassword();

        expect(getNewPasswordInput())
            .toHaveAttribute(
                "autocomplete",
                "new-password"
            );

    });


    it("uses new password autocomplete for confirmation", () => {

        renderChangePassword();

        expect(getConfirmPasswordInput())
            .toHaveAttribute(
                "autocomplete",
                "new-password"
            );

    });


    it("renders the password requirements heading", () => {

        renderChangePassword();

        expect(
            screen.getByText(
                "Password Requirements"
            )
        ).toBeInTheDocument();

    });


    it.each(REQUIREMENTS)(
        "renders requirement: %s",
        requirement => {

            renderChangePassword();

            expect(
                screen.getByText(
                    requirement,
                    { exact: true }
                )
            ).toBeInTheDocument();

        }
    );


    it("renders the security notice", () => {

        renderChangePassword();

        expect(
            screen.getByText("Security Notice")
        ).toBeInTheDocument();

    });


    it("warns that all active sessions will be signed out", () => {

        renderChangePassword();

        expect(
            screen.getByText(
                /Changing your password will sign you out of all active sessions/
            )
        ).toBeInTheDocument();

    });


    it("renders enabled action buttons", () => {

        renderChangePassword();

        expect(getSubmitButton()).toBeEnabled();

        expect(getCancelButton()).toBeEnabled();

        expect(getCloseButton()).toBeEnabled();

    });

});


// ==========================================
// 2. PASSWORD INPUT AND VISIBILITY
// ==========================================

describe("ChangePasswordModal password inputs", () => {

    it("accepts all three password values", () => {

        renderChangePassword();

        fillPasswords();

        expect(getCurrentPasswordInput())
            .toHaveValue(CURRENT_PASSWORD);

        expect(getNewPasswordInput())
            .toHaveValue(NEW_PASSWORD);

        expect(getConfirmPasswordInput())
            .toHaveValue(NEW_PASSWORD);

    });


    it("preserves password whitespace", () => {

        renderChangePassword();

        const current = "  CurrentPassword@123  ";

        const next = "  NewPassword@456  ";

        fillPasswords(
            current,
            next,
            next
        );

        expect(getCurrentPasswordInput())
            .toHaveValue(current);

        expect(getNewPasswordInput())
            .toHaveValue(next);

        expect(getConfirmPasswordInput())
            .toHaveValue(next);

    });


    it.each(FIELD_LABELS)(
        "toggles visibility for %s",
        async label => {

            const user = userEvent.setup();

            renderChangePassword();

            fillPasswords();

            const input = screen.getByLabelText(
                label,
                { exact: true }
            );

            await user.click(
                screen.getByRole("button", {
                    name: `Show ${label.toLowerCase()}`
                })
            );

            expect(input)
                .toHaveAttribute("type", "text");

            await user.click(
                screen.getByRole("button", {
                    name: `Hide ${label.toLowerCase()}`
                })
            );

            expect(input)
                .toHaveAttribute("type", "password");

        }
    );


    it("keeps password visibility independent", async () => {

        const user = userEvent.setup();

        renderChangePassword();

        fillPasswords();

        await user.click(
            screen.getByRole("button", {
                name: "Show current password"
            })
        );

        expect(getCurrentPasswordInput())
            .toHaveAttribute("type", "text");

        expect(getNewPasswordInput())
            .toHaveAttribute("type", "password");

        expect(getConfirmPasswordInput())
            .toHaveAttribute("type", "password");

    });


    it("does not submit when toggling password visibility", async () => {

        const user = userEvent.setup();

        const { auth } = renderChangePassword();

        await user.click(
            screen.getByRole("button", {
                name: "Show new password"
            })
        );

        expect(auth.changePassword)
            .not.toHaveBeenCalled();

    });


    it("preserves password value when toggling visibility", async () => {

        const user = userEvent.setup();

        renderChangePassword();

        fillPasswords();

        await user.click(
            screen.getByRole("button", {
                name: "Show new password"
            })
        );

        expect(getNewPasswordInput())
            .toHaveValue(NEW_PASSWORD);

    });

});


// ==========================================
// 3. LIVE PASSWORD REQUIREMENTS
// ==========================================

describe("ChangePasswordModal live requirements", () => {

    it.each(REQUIREMENTS)(
        "initially marks %s as unsatisfied",
        requirement => {

            renderChangePassword();

            expectRequirement(
                requirement,
                false
            );

        }
    );


    it("satisfies minimum length at exactly 12 characters", () => {

        renderChangePassword();

        fillPasswords(
            CURRENT_PASSWORD,
            "a".repeat(12),
            ""
        );

        expectRequirement(
            "At least 12 characters",
            true
        );

    });


    it("rejects minimum length at 11 characters", () => {

        renderChangePassword();

        fillPasswords(
            CURRENT_PASSWORD,
            "a".repeat(11),
            ""
        );

        expectRequirement(
            "At least 12 characters",
            false
        );

    });


    it("satisfies maximum length at exactly 72 bytes", () => {

        renderChangePassword();

        fillPasswords(
            CURRENT_PASSWORD,
            "a".repeat(72),
            ""
        );

        expectRequirement(
            "Maximum 72 UTF-8 bytes",
            true
        );

    });


    it("marks passwords over 72 bytes as unsatisfied", () => {

        renderChangePassword();

        fillPasswords(
            CURRENT_PASSWORD,
            "a".repeat(73),
            ""
        );

        expectRequirement(
            "Maximum 72 UTF-8 bytes",
            false
        );

    });


    it("checks multibyte password length", () => {

        renderChangePassword();

        fillPasswords(
            CURRENT_PASSWORD,
            "😀".repeat(19),
            ""
        );

        expectRequirement(
            "Maximum 72 UTF-8 bytes",
            false
        );

    });


    it("marks different passwords as satisfied", () => {

        renderChangePassword();

        fillPasswords();

        expectRequirement(
            "Different from current password",
            true
        );

    });


    it("marks reused passwords as unsatisfied", () => {

        renderChangePassword();

        fillPasswords(
            CURRENT_PASSWORD,
            CURRENT_PASSWORD,
            CURRENT_PASSWORD
        );

        expectRequirement(
            "Different from current password",
            false
        );

    });


    it("marks matching passwords as satisfied", () => {

        renderChangePassword();

        fillPasswords();

        expectRequirement(
            "Passwords match",
            true
        );

    });


    it("marks mismatched passwords as unsatisfied", () => {

        renderChangePassword();

        fillPasswords(
            CURRENT_PASSWORD,
            NEW_PASSWORD,
            "DifferentPassword@123"
        );

        expectRequirement(
            "Passwords match",
            false
        );

    });


    it("updates matching indicator when confirmation changes", () => {

        renderChangePassword();

        fillPasswords();

        expectRequirement(
            "Passwords match",
            true
        );

        fireEvent.change(
            getConfirmPasswordInput(),
            {
                target: {
                    value: "IncorrectConfirmation"
                }
            }
        );

        expectRequirement(
            "Passwords match",
            false
        );

    });


    it("satisfies all requirements for valid passwords", () => {

        renderChangePassword();

        fillPasswords();

        REQUIREMENTS.forEach(requirement => {

            expectRequirement(
                requirement,
                true
            );

        });

    });

});


// ==========================================
// 4. FORM VALIDATION
// ==========================================

describe("ChangePasswordModal validation", () => {

    it("displays all required field errors for empty submission", () => {

        const { auth } = renderChangePassword();

        fireEvent.submit(getForm());

        expect(
            screen.getByText(
                "Current password is required."
            )
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                "New password is required."
            )
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                "Please confirm your new password."
            )
        ).toBeInTheDocument();

        expect(auth.changePassword)
            .not.toHaveBeenCalled();

    });


    it.each([
        [
            "",
            NEW_PASSWORD,
            NEW_PASSWORD,
            "Current password is required."
        ],
        [
            "   ",
            NEW_PASSWORD,
            NEW_PASSWORD,
            "Current password is required."
        ],
        [
            "a".repeat(73),
            NEW_PASSWORD,
            NEW_PASSWORD,
            "Current password exceeds the allowed length."
        ],
        [
            "😀".repeat(19),
            NEW_PASSWORD,
            NEW_PASSWORD,
            "Current password exceeds the allowed length."
        ],
        [
            CURRENT_PASSWORD,
            "",
            "",
            "New password is required."
        ],
        [
            CURRENT_PASSWORD,
            "   ",
            "   ",
            "New password is required."
        ],
        [
            CURRENT_PASSWORD,
            "short",
            "short",
            "New password must contain at least 12 characters."
        ],
        [
            CURRENT_PASSWORD,
            "a".repeat(11),
            "a".repeat(11),
            "New password must contain at least 12 characters."
        ],
        [
            CURRENT_PASSWORD,
            "a".repeat(73),
            "a".repeat(73),
            "New password must not exceed 72 UTF-8 bytes."
        ],
        [
            CURRENT_PASSWORD,
            "😀".repeat(19),
            "😀".repeat(19),
            "New password must not exceed 72 UTF-8 bytes."
        ],
        [
            CURRENT_PASSWORD,
            CURRENT_PASSWORD,
            CURRENT_PASSWORD,
            "New password must be different from the current password."
        ],
        [
            CURRENT_PASSWORD,
            NEW_PASSWORD,
            "",
            "Please confirm your new password."
        ],
        [
            CURRENT_PASSWORD,
            NEW_PASSWORD,
            "IncorrectConfirmation",
            "Passwords do not match."
        ]
    ])(
        "rejects invalid password combination: %#",
        (
            current,
            next,
            confirmation,
            expectedError
        ) => {

            const { auth, onClose } =
                renderChangePassword();

            fillPasswords(
                current,
                next,
                confirmation
            );

            fireEvent.submit(getForm());

            expect(
                screen.getByText(expectedError)
            ).toBeInTheDocument();

            expect(auth.changePassword)
                .not.toHaveBeenCalled();

            expect(onClose)
                .not.toHaveBeenCalled();

        }
    );


    it.each(FIELD_LABELS)(
        "marks invalid %s for accessibility",
        label => {

            renderChangePassword();

            fireEvent.submit(getForm());

            const input = screen.getByLabelText(
                label,
                { exact: true }
            );

            expect(input)
                .toHaveAttribute(
                    "aria-invalid",
                    "true"
                );

            const errorId =
                input.getAttribute(
                    "aria-describedby"
                );

            expect(errorId).toBeTruthy();

            expect(
                document.getElementById(errorId)
            ).toBeInTheDocument();

        }
    );


    it.each([
        [
            "Current Password",
            CURRENT_PASSWORD,
            "Current password is required."
        ],
        [
            "New Password",
            NEW_PASSWORD,
            "New password is required."
        ],
        [
            "Confirm New Password",
            NEW_PASSWORD,
            "Please confirm your new password."
        ]
    ])(
        "clears validation error when %s is edited",
        (label, value, errorMessage) => {

            renderChangePassword();

            fireEvent.submit(getForm());

            const input = screen.getByLabelText(
                label,
                { exact: true }
            );

            fireEvent.change(input, {
                target: { value }
            });

            expect(
                screen.queryByText(errorMessage)
            ).not.toBeInTheDocument();

            expect(input)
                .toHaveAttribute(
                    "aria-invalid",
                    "false"
                );

        }
    );


    it("preserves entered passwords after client validation failure", () => {

        renderChangePassword();

        fillPasswords(
            CURRENT_PASSWORD,
            "short",
            "short"
        );

        fireEvent.submit(getForm());

        expect(getCurrentPasswordInput())
            .toHaveValue(CURRENT_PASSWORD);

        expect(getNewPasswordInput())
            .toHaveValue("short");

        expect(getConfirmPasswordInput())
            .toHaveValue("short");

    });

});


// ==========================================
// 5. SUCCESSFUL PASSWORD CHANGE
// ==========================================

describe("ChangePasswordModal successful update", () => {

    function createSuccessfulRequest() {

        return vi.fn().mockResolvedValue({

            success: true,

            authenticated: false,

            message:
                "Password changed successfully. Please log in again."

        });

    }


    it("calls changePassword with all three correct arguments", async () => {

        const changePassword =
            createSuccessfulRequest();

        renderChangePassword({
            changePassword
        });

        fillPasswords();

        await submitPasswords();

        expect(changePassword)
            .toHaveBeenCalledTimes(1);

        expect(changePassword)
            .toHaveBeenCalledWith(
                CURRENT_PASSWORD,
                NEW_PASSWORD,
                NEW_PASSWORD
            );

    });


    it("submits through the update password button", async () => {

        const user = userEvent.setup();

        const changePassword =
            createSuccessfulRequest();

        renderChangePassword({
            changePassword
        });

        fillPasswords();

        await user.click(getSubmitButton());

        expect(changePassword)
            .toHaveBeenCalledTimes(1);

    });


    it("closes modal after successful update", async () => {

        const changePassword =
            createSuccessfulRequest();

        const { onClose } =
            renderChangePassword({
                changePassword
            });

        fillPasswords();

        await submitPasswords();

        expect(onClose)
            .toHaveBeenCalledTimes(1);

    });


    it("clears all passwords after successful update", async () => {

        const changePassword =
            createSuccessfulRequest();

        renderChangePassword({
            changePassword
        });

        fillPasswords();

        await submitPasswords();

        expectPasswordsCleared();

    });


    it("resets live requirements after successful update", async () => {

        const changePassword =
            createSuccessfulRequest();

        renderChangePassword({
            changePassword
        });

        fillPasswords();

        await submitPasswords();

        REQUIREMENTS.forEach(requirement => {

            expectRequirement(
                requirement,
                false
            );

        });

    });


    it.each([
        ["minimum length", "a".repeat(12)],
        ["maximum ASCII bytes", "a".repeat(72)],
        ["maximum UTF-8 bytes", "😀".repeat(18)]
    ])(
        "accepts valid password at %s boundary",
        async (_description, password) => {

            const changePassword =
                createSuccessfulRequest();

            renderChangePassword({
                changePassword
            });

            fillPasswords(
                CURRENT_PASSWORD,
                password,
                password
            );

            await submitPasswords();

            expect(changePassword)
                .toHaveBeenCalledWith(
                    CURRENT_PASSWORD,
                    password,
                    password
                );

        }
    );


    it("passes password whitespace unchanged", async () => {

        const changePassword =
            createSuccessfulRequest();

        renderChangePassword({
            changePassword
        });

        const current = "  CurrentPassword@123  ";

        const next = "  NewPassword@456  ";

        fillPasswords(
            current,
            next,
            next
        );

        await submitPasswords();

        expect(changePassword)
            .toHaveBeenCalledWith(
                current,
                next,
                next
            );

    });


    it("does not store credentials in browser storage", async () => {

        const storageSpy = vi.spyOn(
            Storage.prototype,
            "setItem"
        );

        const changePassword =
            createSuccessfulRequest();

        renderChangePassword({
            changePassword
        });

        fillPasswords();

        await submitPasswords();

        expect(storageSpy)
            .not.toHaveBeenCalled();

    });

});


// ==========================================
// 6. API ERROR HANDLING
// ==========================================

describe("ChangePasswordModal API errors", () => {

    it.each([
        [
            400,
            "Current password is incorrect.",
            "Current password is incorrect."
        ],
        [
            400,
            "",
            "Unable to change password. Check your current password and try again."
        ],
        [
            401,
            "Unauthorized",
            "Your session has expired. Please log in again."
        ],
        [
            403,
            "Forbidden",
            "Security verification failed. Please try again."
        ],
        [
            500,
            "Internal server error",
            "Unable to change password. Please try again."
        ],
        [
            503,
            "Service unavailable",
            "Unable to change password. Please try again."
        ],
        [
            0,
            "Network failure",
            "Unable to change password. Please try again."
        ]
    ])(
        "handles HTTP status %s safely",
        async (
            status,
            message,
            expectedMessage
        ) => {

            const changePassword =
                vi.fn().mockRejectedValue(

                    new ApiError(
                        message,
                        status
                    )

                );

            const { onClose } =
                renderChangePassword({
                    changePassword
                });

            fillPasswords();

            await submitPasswords();

            expect(
                screen.getByText(expectedMessage)
            ).toBeInTheDocument();

            expectPasswordsCleared();

            expect(onClose)
                .not.toHaveBeenCalled();

        }
    );


    it("handles unexpected JavaScript errors", async () => {

        const changePassword =
            vi.fn().mockRejectedValue(

                new Error(
                    "Unexpected internal exception"
                )

            );

        renderChangePassword({
            changePassword
        });

        fillPasswords();

        await submitPasswords();

        expect(
            screen.getByText(
                "Unable to connect to the server."
            )
        ).toBeInTheDocument();

        expect(
            screen.queryByText(
                "Unexpected internal exception"
            )
        ).not.toBeInTheDocument();

        expectPasswordsCleared();

    });


    it("does not expose internal server error details", async () => {

        const changePassword =
            vi.fn().mockRejectedValue(

                new ApiError(
                    "Internal database exception",
                    500
                )

            );

        renderChangePassword({
            changePassword
        });

        fillPasswords();

        await submitPasswords();

        expect(
            screen.queryByText(
                "Internal database exception"
            )
        ).not.toBeInTheDocument();

    });


    it.each(FIELD_LABELS)(
        "clears server error when %s is edited",
        async label => {

            const changePassword =
                vi.fn().mockRejectedValue(

                    new ApiError(
                        "Current password is incorrect.",
                        400
                    )

                );

            renderChangePassword({
                changePassword
            });

            fillPasswords();

            await submitPasswords();

            expect(
                screen.getByText(
                    "Current password is incorrect."
                )
            ).toBeInTheDocument();

            fireEvent.change(
                screen.getByLabelText(
                    label,
                    { exact: true }
                ),
                {
                    target: {
                        value: "AnotherPassword@123"
                    }
                }
            );

            expect(
                screen.queryByText(
                    "Current password is incorrect."
                )
            ).not.toBeInTheDocument();

        }
    );


    it("allows retry after incorrect current password", async () => {

        const changePassword = vi.fn()

            .mockRejectedValueOnce(
                new ApiError(
                    "Current password is incorrect.",
                    400
                )
            )

            .mockResolvedValueOnce({
                success: true,
                authenticated: false
            });

        const { onClose } =
            renderChangePassword({
                changePassword
            });

        fillPasswords();

        await submitPasswords();

        expect(onClose)
            .not.toHaveBeenCalled();

        fillPasswords();

        await submitPasswords();

        expect(changePassword)
            .toHaveBeenCalledTimes(2);

        expect(onClose)
            .toHaveBeenCalledTimes(1);

    });

});


// ==========================================
// 7. PASSWORD CHANGE RATE LIMITING
// ==========================================

describe("ChangePasswordModal rate limiting", () => {

    async function triggerRateLimit(retryAfter) {

        const changePassword =
            vi.fn().mockRejectedValue(

                new ApiError(
                    "Too many requests",
                    429,
                    null,
                    retryAfter
                )

            );

        const result =
            renderChangePassword({
                changePassword
            });

        fillPasswords();

        await submitPasswords();

        return {
            ...result,
            changePassword
        };

    }


    it("displays password change rate limit message", async () => {

        await triggerRateLimit(30);

        expect(
            screen.getByText(
                "Too many password change attempts. Please try again later."
            )
        ).toBeInTheDocument();

    });


    it("displays retry duration in the alert", async () => {

        await triggerRateLimit(90);

        expect(
            screen.getByText(
                "Try again in 01:30"
            )
        ).toBeInTheDocument();

    });


    it("displays countdown in submit button", async () => {

        await triggerRateLimit(90);

        expect(
            screen.getByRole("button", {
                name: "01:30"
            })
        ).toBeDisabled();

    });


    it.each([
        null,
        undefined,
        0,
        -10,
        "invalid",
        Infinity
    ])(
        "uses 60 seconds for invalid retry duration %s",
        async retryAfter => {

            await triggerRateLimit(retryAfter);

            expect(
                screen.getByRole("button", {
                    name: "01:00"
                })
            ).toBeDisabled();

        }
    );


    it("rounds fractional retry duration upward", async () => {

        await triggerRateLimit(10.2);

        expect(
            screen.getByRole("button", {
                name: "00:11"
            })
        ).toBeDisabled();

    });


    it("disables all password fields during rate limiting", async () => {

        await triggerRateLimit(30);

        expectInputsDisabled();

    });


    it("disables all password visibility controls", async () => {

        await triggerRateLimit(30);

        FIELD_LABELS.forEach(label => {

            expect(
                screen.getByRole("button", {
                    name: `Show ${label.toLowerCase()}`
                })
            ).toBeDisabled();

        });

    });


    it("clears passwords after rate limit response", async () => {

        await triggerRateLimit(30);

        expectPasswordsCleared();

    });


    it("prevents direct form submission during rate limiting", async () => {

        const { changePassword } =
            await triggerRateLimit(30);

        fireEvent.submit(getForm());

        expect(changePassword)
            .toHaveBeenCalledTimes(1);

    });


    it("allows cancellation during rate limiting", async () => {

        const user = userEvent.setup();

        const { onClose } =
            await triggerRateLimit(30);

        expect(getCancelButton())
            .toBeEnabled();

        await user.click(getCancelButton());

        expect(onClose)
            .toHaveBeenCalledTimes(1);

    });


    it("allows closing dialog during rate limiting", async () => {

        const user = userEvent.setup();

        const { onClose } =
            await triggerRateLimit(30);

        expect(getCloseButton())
            .toBeEnabled();

        await user.click(getCloseButton());

        expect(screen.getByRole("dialog", {name: "Discard changes?"})).toBeInTheDocument();
        await user.click(screen.getByRole("button", {name: "Discard changes", exact: true}));

        expect(onClose)
            .toHaveBeenCalledTimes(1);

    });


    it("decreases countdown as time passes", async () => {

        vi.useFakeTimers();

        await triggerRateLimit(5);

        await act(async () => {

            await vi.advanceTimersByTimeAsync(
                2000
            );

        });

        expect(
            screen.getByRole("button", {
                name: "00:03"
            })
        ).toBeDisabled();

    });


    it("reenables password fields after countdown expires", async () => {

        vi.useFakeTimers();

        await triggerRateLimit(3);

        await act(async () => {

            await vi.advanceTimersByTimeAsync(
                3000
            );

        });

        expectInputsEnabled();

        expect(getSubmitButton())
            .toBeEnabled();

    });


    it("removes rate limit message after countdown expires", async () => {

        vi.useFakeTimers();

        await triggerRateLimit(2);

        await act(async () => {

            await vi.advanceTimersByTimeAsync(
                2000
            );

        });

        expect(
            screen.queryByText(
                "Too many password change attempts. Please try again later."
            )
        ).not.toBeInTheDocument();

    });


    it("allows another password change after countdown expires", async () => {

        vi.useFakeTimers();

        const {
            changePassword,
            onClose
        } = await triggerRateLimit(2);

        changePassword.mockResolvedValue({
            success: true,
            authenticated: false
        });

        await act(async () => {

            await vi.advanceTimersByTimeAsync(
                2000
            );

        });

        fillPasswords();

        await submitPasswords();

        expect(changePassword)
            .toHaveBeenCalledTimes(2);

        expect(onClose)
            .toHaveBeenCalledTimes(1);

    });


    it("clears countdown interval when modal unmounts", async () => {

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
// 8. BUSY STATE AND SUBMISSION PROTECTION
// ==========================================

describe("ChangePasswordModal busy state", () => {

    it("displays updating message while busy", () => {

        renderChangePassword({
            busy: true
        });

        expect(
            screen.getByRole("button", {
                name: "Updating..."
            })
        ).toBeDisabled();

    });


    it("disables all password fields while busy", () => {

        renderChangePassword({
            busy: true
        });

        expectInputsDisabled();

    });


    it("disables all visibility buttons while busy", () => {

        renderChangePassword({
            busy: true
        });

        FIELD_LABELS.forEach(label => {

            expect(
                screen.getByRole("button", {
                    name: `Show ${label.toLowerCase()}`
                })
            ).toBeDisabled();

        });

    });


    it("disables cancel button while busy", () => {

        renderChangePassword({
            busy: true
        });

        expect(getCancelButton())
            .toBeDisabled();

    });


    it("disables dialog close button while busy", () => {

        renderChangePassword({
            busy: true
        });

        expect(getCloseButton())
            .toBeDisabled();

    });


    it("prevents direct submission while busy", () => {

        const { auth } =
            renderChangePassword({
                busy: true
            });

        fireEvent.submit(getForm());

        expect(auth.changePassword)
            .not.toHaveBeenCalled();

    });


    it("prevents cancel button interaction while busy", async () => {

        const user = userEvent.setup();

        const { onClose } =
            renderChangePassword({
                busy: true
            });

        await user.click(getCancelButton());

        expect(onClose)
            .not.toHaveBeenCalled();

    });


    it("prevents close button interaction while busy", async () => {

        const user = userEvent.setup();

        const { onClose } =
            renderChangePassword({
                busy: true
            });

        await user.click(getCloseButton());

        expect(onClose)
            .not.toHaveBeenCalled();

    });


    it("prevents dialog cancel event while busy", () => {

        const { onClose } =
            renderChangePassword({
                busy: true
            });

        fireEvent(
            screen.getByRole("dialog"),
            new Event("cancel", {
                bubbles: true,
                cancelable: true
            })
        );

        expect(onClose)
            .not.toHaveBeenCalled();

    });


    it("reenables controls after busy operation finishes", () => {

        const {
            rerender,
            onClose
        } = renderChangePassword({
            busy: true
        });

        rerender(

            <AuthTestWrapper
                auth={createAuthState(
                    "authenticated",
                    { busy: false }
                )}
                initialEntries={["/profile"]}
            >

                <ChangePasswordModal
                    onClose={onClose}
                />

            </AuthTestWrapper>

        );

        expectInputsEnabled();

        expect(getSubmitButton())
            .toBeEnabled();

        expect(getCancelButton())
            .toBeEnabled();

        expect(getCloseButton())
            .toBeEnabled();

    });


    it("does not close while update request is unresolved", async () => {

        let resolveRequest;

        const changePassword =
            vi.fn().mockImplementation(

                () => new Promise(resolve => {

                    resolveRequest = resolve;

                })

            );

        const { onClose } =
            renderChangePassword({
                changePassword
            });

        fillPasswords();

        fireEvent.submit(getForm());

        expect(changePassword)
            .toHaveBeenCalledTimes(1);

        expect(onClose)
            .not.toHaveBeenCalled();

        await act(async () => {

            resolveRequest({
                success: true,
                authenticated: false
            });

        });

        await waitFor(() => {

            expect(onClose)
                .toHaveBeenCalledTimes(1);

        });

    });

});


// ==========================================
// 9. MODAL CLOSING AND CLEANUP
// ==========================================

describe("ChangePasswordModal closing", () => {

    it("calls onClose when cancel button is clicked", async () => {

        const user = userEvent.setup();

        const { onClose } =
            renderChangePassword();

        await user.click(getCancelButton());

        expect(onClose)
            .toHaveBeenCalledTimes(1);

    });


    it("clears passwords when cancel button is clicked", async () => {

        const user = userEvent.setup();

        renderChangePassword();

        fillPasswords();

        await user.click(getCancelButton());

        expectPasswordsCleared();

    });


    it("calls onClose when dialog close button is clicked", async () => {

        const user = userEvent.setup();

        const { onClose } =
            renderChangePassword();

        await user.click(getCloseButton());

        expect(onClose)
            .toHaveBeenCalledTimes(1);

    });


    it("clears passwords when dialog close button is clicked", async () => {

        const user = userEvent.setup();

        renderChangePassword();

        fillPasswords();

        await user.click(getCloseButton());

        expect(screen.getByRole("dialog", {name: "Discard changes?"})).toBeInTheDocument();
        await user.click(screen.getByRole("button", {name: "Discard changes", exact: true}));

        expectPasswordsCleared();

    });


    it("handles dialog cancel event", () => {

        const { onClose } =
            renderChangePassword();

        fillPasswords();

        fireEvent(
            screen.getByRole("dialog"),
            new Event("cancel", {
                bubbles: true,
                cancelable: true
            })
        );

        expect(screen.getByRole("dialog", {name: "Discard changes?"})).toBeInTheDocument();
        expect(onClose).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", {name: "Discard changes", exact: true}));

        expect(onClose)
            .toHaveBeenCalledTimes(1);

        expectPasswordsCleared();

    });


    it("does not submit password change when cancelling", async () => {

        const user = userEvent.setup();

        const { auth } =
            renderChangePassword();

        fillPasswords();

        await user.click(getCancelButton());

        expect(auth.changePassword)
            .not.toHaveBeenCalled();

    });

});
