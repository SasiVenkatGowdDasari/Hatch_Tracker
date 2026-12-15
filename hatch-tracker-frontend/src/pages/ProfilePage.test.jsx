import { server } from "../test/mocks/server";
import { http, HttpResponse } from "msw";

import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, fireEvent, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import ProfilePage from "./ProfilePage";

import {
    createAuthState,
    renderWithAuth,
    AuthTestWrapper,
    TEST_ADMIN
} from "../test/helpers/authTestUtils";


vi.mock("../services/paymentService",()=>({getPaymentOverview:vi.fn(async()=>({year:2026,month:11,receivedEggs:0,collections:0,paid:0,pending:0}))}));

beforeEach(() => {
    server.use(http.get("/api/push/preferences", () => HttpResponse.json({"preferences":{"notificationsEnabled":true,"reminderTime":"08:00:00","candling":true,"hatching":true,"delivery":true,"overdue":true},"nextScheduledAt":null})));
});

function renderProfile(overrides = {}) {

    const auth = createAuthState(
        "authenticated",
        overrides
    );

    return {
        ...renderWithAuth(<ProfilePage />, {
            auth,
            initialEntries: ["/profile"]
        }),
        auth
    };
}


function getLogoutMenu() {

    return screen.getByRole("button", {
        name: "Sign Out"
    });

}


function getLogoutDialog() {

    return screen.getByRole("dialog", {
        name: "Confirm Sign Out"
    });

}


async function openLogoutDialog() {

    const user = userEvent.setup();

    await user.click(getLogoutMenu());

    return user;
}


// ==========================================
// ADMINISTRATOR INFORMATION
// ==========================================

describe("ProfilePage administrator information", () => {

    it("renders the profile heading", () => {

        renderProfile();

        expect(
            screen.getByRole("heading", {
                name: "My Profile"
            })
        ).toBeInTheDocument();

    });


    it("renders the administrator name", () => {

        renderProfile();

        expect(
            screen.getByText(TEST_ADMIN.name)
        ).toBeInTheDocument();

    });


    it("renders the administrator mobile number", () => {

        renderProfile();

        expect(
            screen.getByText(
                `+91 ${TEST_ADMIN.mobileNumber}`
            )
        ).toBeInTheDocument();

    });


    it("renders the administrator role", () => {

        renderProfile();

        expect(
            screen.getByText("Administrator", {exact: true, selector: "p"})
        ).toBeInTheDocument();

    });


    it("renders the owner role", () => {
        renderProfile({admin: {...TEST_ADMIN, role: "OWNER"}});
        expect(screen.getByText("Owner", {exact: true, selector: "p"})).toBeInTheDocument();
    });


    it("provides dashboard navigation", () => {

        renderProfile();

        expect(
            screen.getByRole("link", {
                name: "Back to dashboard"
            })
        ).toHaveAttribute("href", "/dashboard");

    });


    it("handles missing administrator information", () => {

        renderProfile({
            admin: null
        });

        expect(
            screen.getByRole("heading", {
                name: "Administrator",
                exact: true
            })
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                "Mobile number unavailable"
            )
        ).toBeInTheDocument();

        expect(
            screen.getByText("Administrator", {exact: true, selector: "p"})
        ).toBeInTheDocument();

    });


    it("handles empty administrator fields", () => {

        renderProfile({
            admin: {
                ...TEST_ADMIN,
                name: "",
                mobileNumber: "",
                role: ""
            }
        });

        expect(
            screen.getByRole("heading", {
                name: "Administrator",
                exact: true
            })
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                "Mobile number unavailable"
            )
        ).toBeInTheDocument();

    });

});


// ==========================================
// BUSINESS MANAGEMENT
// ==========================================
describe("ProfilePage business management", () => {

    it("renders the business management heading", () => {
        renderProfile();

        expect(
            screen.getByRole("heading", {
                name: "Business"
            })
        ).toBeInTheDocument();
    });

    it("hides overall payments from admins",()=>{renderProfile();expect(screen.queryByRole("link",{name:/View Payment History/i})).not.toBeInTheDocument();expect(screen.queryByRole("heading",{name:"Overall payment overview"})).not.toBeInTheDocument();});
    it("links to payment history for owner", () => {
        renderProfile({admin:{...TEST_ADMIN,role:"OWNER"}});
        expect(screen.getByRole("link", {name:/View Payment History/i})).toHaveAttribute("href","/profile/payments");
    });

    it.each([
        ["Add New Customer & Batch", "/customers/new"],
        ["Manage Customers", "/customers"]
    ])(
        "renders the active %s navigation link",
        (title, path) => {
            renderProfile();

            expect(
                screen.getByRole("link", {
                    name: new RegExp(title, "i")
                })
            ).toHaveAttribute("href", path);
        }
    );

    it("provides batch register navigation", () => {
        renderProfile();
        expect(screen.getByRole("link", {name: "Batch register"})).toHaveAttribute("href", "/profile/batches");
    });
    it("allows OWNER to access administrator management", () => {
        renderProfile({admin: {...TEST_ADMIN, role: "OWNER"}});
        expect(screen.getByRole("link", {name: "Manage Admins"})).toHaveAttribute("href", "/profile/admins");
    });
    it("hides administrator management from regular ADMIN", () => {
        renderProfile();
        expect(screen.queryByRole("link", {name: "Manage Admins"})).not.toBeInTheDocument();
    });

    it("renders the overall payment summary heading for owner", () => {
        renderProfile({admin:{...TEST_ADMIN,role:"OWNER"}});
        expect(screen.getByRole("heading", {name: "Overall payment overview"})).toBeInTheDocument();
    });

});

// ==========================================
// ACCOUNT AND SECURITY
// ==========================================

describe("ProfilePage account security", () => {

    it("renders the account security heading", () => {

        renderProfile();

        expect(
            screen.getByRole("heading", {
                name: "Account & Security"
            })
        ).toBeInTheDocument();

    });


    it("enables change password when idle", () => {

        renderProfile();

        expect(
            screen.getByRole("button", {
                name: /Change Password/i
            })
        ).toBeEnabled();

    });


    it("enables sign out when idle", () => {

        renderProfile();

        expect(getLogoutMenu()).toBeEnabled();

    });


    it("disables security actions while busy", () => {

        renderProfile({
            busy: true
        });

        expect(
            screen.getByRole("button", {
                name: /Change Password/i
            })
        ).toBeDisabled();

        expect(getLogoutMenu()).toBeDisabled();

    });


    it("does not initially display the password change dialog", () => {

        renderProfile();

        expect(
            screen.queryByRole("dialog", {
                name: "Change Password"
            })
        ).not.toBeInTheDocument();

    });


    it("opens the actual password change modal", async () => {

        const user = userEvent.setup();

        renderProfile();

        await user.click(
            screen.getByRole("button", {
                name: /Change Password/i
            })
        );

        expect(
            screen.getByRole("dialog", {
                name: "Change Password"
            })
        ).toBeInTheDocument();

        expect(
            screen.getByLabelText(
                "Current Password",
                { exact: true }
            )
        ).toBeInTheDocument();

    });


    it("closes the password change modal", async () => {

        const user = userEvent.setup();

        renderProfile();

        await user.click(
            screen.getByRole("button", {
                name: /Change Password/i
            })
        );

        const dialog = screen.getByRole("dialog", {
            name: "Change Password"
        });

        await user.click(
            within(dialog).getByRole("button", {
                name: "Cancel"
            })
        );

        expect(
            screen.queryByRole("dialog", {
                name: "Change Password"
            })
        ).not.toBeInTheDocument();

    });


    it("does not call changePassword when opening the modal", async () => {

        const user = userEvent.setup();

        const { auth } = renderProfile();

        await user.click(
            screen.getByRole("button", {
                name: /Change Password/i
            })
        );

        expect(auth.changePassword)
            .not.toHaveBeenCalled();

    });

});


// ==========================================
// LOGOUT CONFIRMATION
// ==========================================

describe("ProfilePage logout confirmation", () => {

    it("does not initially show the logout dialog", () => {

        renderProfile();

        expect(
            screen.queryByRole("dialog", {
                name: "Confirm Sign Out"
            })
        ).not.toBeInTheDocument();

    });


    it("opens the logout confirmation dialog", async () => {

        renderProfile();

        await openLogoutDialog();

        expect(getLogoutDialog())
            .toBeInTheDocument();

    });


    it("renders the logout warning", async () => {

        renderProfile();

        await openLogoutDialog();

        expect(
            within(getLogoutDialog())
                .getByRole("heading", {name: "Sign out of Hatch_Tracker?"})
        ).toBeInTheDocument();

        expect(
            within(getLogoutDialog())
                .getByText(
                    /You are about to sign out of Hatch_Tracker/
                )
        ).toBeInTheDocument();

    });


    it("does not logout before confirmation", async () => {

        const { auth } = renderProfile();

        await openLogoutDialog();

        expect(auth.logout)
            .not.toHaveBeenCalled();

    });


    it("cancels logout without ending the session", async () => {

        const { auth } = renderProfile();

        const user = await openLogoutDialog();

        await user.click(
            within(getLogoutDialog())
                .getByRole("button", {
                    name: "Cancel"
                })
        );

        expect(
            screen.queryByRole("dialog", {
                name: "Confirm Sign Out"
            })
        ).not.toBeInTheDocument();

        expect(auth.logout)
            .not.toHaveBeenCalled();

    });


    it("closes logout confirmation using close button", async () => {

        const { auth } = renderProfile();

        const user = await openLogoutDialog();

        await user.click(
            within(getLogoutDialog())
                .getByRole("button", {
                    name: "Close dialog"
                })
        );

        expect(
            screen.queryByRole("dialog", {
                name: "Confirm Sign Out"
            })
        ).not.toBeInTheDocument();

        expect(auth.logout)
            .not.toHaveBeenCalled();

    });


    it("handles the native dialog cancel event", async () => {

        const { auth } = renderProfile();

        await openLogoutDialog();

        fireEvent(
            getLogoutDialog(),
            new Event("cancel", {
                bubbles: true,
                cancelable: true
            })
        );

        expect(
            screen.queryByRole("dialog", {
                name: "Confirm Sign Out"
            })
        ).not.toBeInTheDocument();

        expect(auth.logout)
            .not.toHaveBeenCalled();

    });


    it("calls logout exactly once after confirmation", async () => {

        const logout = vi.fn().mockResolvedValue({
            authenticated: false
        });

        renderProfile({ logout });

        const user = await openLogoutDialog();

        await user.click(
            within(getLogoutDialog())
                .getByRole("button", {
                    name: "Sign Out",
                    exact: true
                })
        );

        expect(logout).toHaveBeenCalledTimes(1);

        expect(logout).toHaveBeenCalledWith();

    });

});


// ==========================================
// LOGOUT ERROR HANDLING
// ==========================================

describe("ProfilePage logout errors", () => {

    it("displays the logout error message", async () => {

        const logout = vi.fn().mockRejectedValue(
            new Error("Network connection failed.")
        );

        renderProfile({ logout });

        const user = await openLogoutDialog();

        await user.click(
            within(getLogoutDialog())
                .getByRole("button", {
                    name: "Sign Out",
                    exact: true
                })
        );

        expect(
            await screen.findByText(
                "Network connection failed."
            )
        ).toBeInTheDocument();

    });


    it("displays a fallback logout error", async () => {

        const logout = vi.fn().mockRejectedValue(
            new Error("")
        );

        renderProfile({ logout });

        const user = await openLogoutDialog();

        await user.click(
            within(getLogoutDialog())
                .getByRole("button", {
                    name: "Sign Out",
                    exact: true
                })
        );

        expect(
            await screen.findByText(
                "Unable to sign out."
            )
        ).toBeInTheDocument();

    });


    it("clears previous errors when reopening confirmation", async () => {

        const logout = vi.fn().mockRejectedValue(
            new Error("Logout failed.")
        );

        renderProfile({ logout });

        const user = await openLogoutDialog();

        await user.click(
            within(getLogoutDialog())
                .getByRole("button", {
                    name: "Sign Out",
                    exact: true
                })
        );

        expect(
            await screen.findByText("Logout failed.")
        ).toBeInTheDocument();

        await user.click(
            within(getLogoutDialog())
                .getByRole("button", {
                    name: "Cancel"
                })
        );

        await user.click(getLogoutMenu());

        expect(
            screen.queryByText("Logout failed.")
        ).not.toBeInTheDocument();

    });


    it("allows logout retry after failure", async () => {

        const logout = vi.fn()
            .mockRejectedValueOnce(
                new Error("Logout failed.")
            )
            .mockResolvedValueOnce({
                authenticated: false
            });

        renderProfile({ logout });

        const user = await openLogoutDialog();

        const confirm = within(getLogoutDialog())
            .getByRole("button", {
                name: "Sign Out",
                exact: true
            });

        await user.click(confirm);

        expect(
            await screen.findByText("Logout failed.")
        ).toBeInTheDocument();

        await user.click(confirm);

        await waitFor(() => {

            expect(logout)
                .toHaveBeenCalledTimes(2);

            expect(
                screen.queryByText("Logout failed.")
            ).not.toBeInTheDocument();

        });

    });

});


// ==========================================
// BUSY STATE
// ==========================================

describe("ProfilePage busy logout state", () => {

    async function renderBusyLogout() {

        const result = renderProfile();

        await openLogoutDialog();

        result.rerender(

            <AuthTestWrapper
                auth={{
                    ...result.auth,
                    busy: true
                }}
                initialEntries={["/profile"]}
            >
                <ProfilePage />
            </AuthTestWrapper>

        );

        return result;

    }


    it("displays signing out progress", async () => {

        await renderBusyLogout();

        expect(
            within(getLogoutDialog())
                .getByRole("button", {
                    name: "Signing out..."
                })
        ).toBeDisabled();

    });


    it("disables cancellation while signing out", async () => {

        await renderBusyLogout();

        expect(
            within(getLogoutDialog())
                .getByRole("button", {
                    name: "Cancel"
                })
        ).toBeDisabled();

    });


    it("disables dialog closing while signing out", async () => {

        await renderBusyLogout();

        expect(
            within(getLogoutDialog())
                .getByRole("button", {
                    name: "Close dialog"
                })
        ).toBeDisabled();

    });


    it("prevents logout dialog cancellation while busy", async () => {

        await renderBusyLogout();

        fireEvent(
            getLogoutDialog(),
            new Event("cancel", {
                bubbles: true,
                cancelable: true
            })
        );

        expect(getLogoutDialog())
            .toBeInTheDocument();

    });


    it("prevents duplicate logout submission while busy", async () => {

        const { auth } = await renderBusyLogout();

        const user = userEvent.setup();

        await user.click(
            within(getLogoutDialog())
                .getByRole("button", {
                    name: "Signing out..."
                })
        );

        expect(auth.logout)
            .not.toHaveBeenCalled();

    });

});
