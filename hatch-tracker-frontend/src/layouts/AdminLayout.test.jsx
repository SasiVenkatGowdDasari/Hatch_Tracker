
import { describe, it, expect, vi } from "vitest";

import {
    render,
    screen,
    within
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import {
    MemoryRouter,
    Routes,
    Route
} from "react-router-dom";

import AdminLayout from "./AdminLayout";
// Isolate authentication for layout unit tests.
vi.mock("../hooks/useAuth", () => ({
    default: () => ({
        admin: {
            id: 1,
            name: "Test Administrator",
            mobileNumber: "9000000001",
            role: "OWNER",
            enabled: true
        }
    })
}));

// Prevent real push registration during layout tests.
vi.mock("../services/pushAccount", () => ({
    connectPush: vi.fn().mockResolvedValue(undefined)
}));

function renderLayout(path = "/dashboard") {

    return render(

        <MemoryRouter initialEntries={[path]}>

            <Routes>

                <Route element={<AdminLayout />}>

                    <Route
                        path="/dashboard"
                        element={
                            <h2>Test Dashboard</h2>
                        }
                    />

                    <Route
                        path="/profile"
                        element={
                            <h2>Test Profile</h2>
                        }
                    />

                </Route>

            </Routes>

        </MemoryRouter>

    );

}


describe("AdminLayout", () => {

    it("renders the common header", () => {

        renderLayout();

        expect(
            screen.getByRole("banner")
        ).toBeInTheDocument();

    });


    it("renders the application heading", () => {

        renderLayout();

        expect(
            screen.getByRole("heading", {
                name: "Hatch_Tracker",
                level: 1
            })
        ).toBeInTheDocument();

    });


    it("renders the application description", () => {

        renderLayout();

        expect(
            screen.getByText(
                "Incubator Management"
            )
        ).toBeInTheDocument();

    });


    it("links application branding to dashboard", () => {

        renderLayout();

        expect(
            screen.getByRole("link", {
                name: /Hatch_Tracker Incubator Management/
            })
        ).toHaveAttribute("href", "/dashboard");

    });


    it("renders accessible profile navigation", () => {

        renderLayout();

        expect(
            screen.getByRole("link", {
                name: "Open administrator profile"
            })
        ).toHaveAttribute("href", "/profile");

    });


    it("provides a profile navigation tooltip", () => {

        renderLayout();

        expect(
            screen.getByRole("link", {
                name: "Open administrator profile"
            })
        ).toHaveAttribute("title", "My Profile");

    });


    it("renders the main content landmark", () => {

        renderLayout();

        expect(
            screen.getByRole("main")
        ).toBeInTheDocument();

    });


    it("renders dashboard content inside Outlet", () => {

        renderLayout("/dashboard");

        expect(
            within(screen.getByRole("main"))
                .getByRole("heading", {
                    name: "Test Dashboard"
                })
        ).toBeInTheDocument();

    });


    it("renders profile content inside Outlet", () => {

        renderLayout("/profile");

        expect(
            within(screen.getByRole("main"))
                .getByRole("heading", {
                    name: "Test Profile"
                })
        ).toBeInTheDocument();

    });


    it("navigates from dashboard to profile", async () => {

        const user = userEvent.setup();

        renderLayout("/dashboard");

        await user.click(
            screen.getByRole("link", {
                name: "Open administrator profile"
            })
        );

        expect(
            screen.getByRole("heading", {
                name: "Test Profile"
            })
        ).toBeInTheDocument();

        expect(
            screen.queryByRole("heading", {
                name: "Test Dashboard"
            })
        ).not.toBeInTheDocument();

    });


    it("navigates from profile to dashboard", async () => {

        const user = userEvent.setup();

        renderLayout("/profile");

        await user.click(
            screen.getByRole("link", {
                name: /Hatch_Tracker Incubator Management/
            })
        );

        expect(
            screen.getByRole("heading", {
                name: "Test Dashboard"
            })
        ).toBeInTheDocument();

    });


    it("renders the common footer", () => {

        renderLayout();

        expect(
            screen.getByRole("contentinfo")
        ).toBeInTheDocument();

    });


    it("renders the application version", () => {

        renderLayout();

        expect(
            screen.getByText(
                "Hatch_Tracker v1.2.1"
            )
        ).toBeInTheDocument();

    });


    it("preserves common layout during navigation", async () => {

        const user = userEvent.setup();

        renderLayout();

        const header = screen.getByRole("banner");

        const footer = screen.getByRole("contentinfo");

        await user.click(
            screen.getByRole("link", {
                name: "Open administrator profile"
            })
        );

        expect(screen.getByRole("banner"))
            .toBe(header);

        expect(screen.getByRole("contentinfo"))
            .toBe(footer);

    });

});
