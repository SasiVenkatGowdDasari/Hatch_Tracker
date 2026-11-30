
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { MemoryRouter } from "react-router-dom";

import {
    UserPlus,
    LockKeyhole,
    LogOut,
    Wallet
} from "lucide-react";

import ProfileMenuItem from "./ProfileMenuItem";


function renderMenuItem(overrides = {}) {

    return render(

        <MemoryRouter>

            <ProfileMenuItem
                icon={UserPlus}
                title="Add Customer"
                description="Register a customer."
                {...overrides}
            />

        </MemoryRouter>

    );

}


describe("ProfileMenuItem component", () => {

    it("renders menu title", () => {

        renderMenuItem();

        expect(
            screen.getByText("Add Customer")
        ).toBeInTheDocument();

    });


    it("renders menu description", () => {

        renderMenuItem();

        expect(
            screen.getByText("Register a customer.")
        ).toBeInTheDocument();

    });


    it("renders a navigation link", () => {

        renderMenuItem({
            to: "/customers/add"
        });

        expect(

            screen.getByRole("link", {
                name: /Add Customer/i
            })

        ).toHaveAttribute(
            "href",
            "/customers/add"
        );

    });


    it("executes menu click action", async () => {

        const user = userEvent.setup();
        const onClick = vi.fn();

        renderMenuItem({
            icon: LockKeyhole,
            title: "Change Password",
            onClick
        });

        await user.click(

            screen.getByRole("button", {
                name: /Change Password/i
            })

        );

        expect(onClick).toHaveBeenCalledTimes(1);

    });


    it("supports disabled menu items", () => {

        renderMenuItem({
            disabled: true
        });

        expect(
            screen.getByRole("button")
        ).toBeDisabled();

    });


    it("displays coming soon text", () => {

        renderMenuItem({
            icon: Wallet,
            title: "Monthly Payment Overview",
            comingSoon: true
        });

        expect(
            screen.getByText(/coming soon/i)
        ).toBeInTheDocument();

    });


    it("disables coming soon menu items", () => {

        renderMenuItem({
            comingSoon: true
        });

        expect(
            screen.getByRole("button")
        ).toBeDisabled();

    });


    it("prevents disabled menu actions", async () => {

        const user = userEvent.setup();
        const onClick = vi.fn();

        renderMenuItem({
            disabled: true,
            onClick
        });

        await user.click(
            screen.getByRole("button")
        );

        expect(onClick).not.toHaveBeenCalled();

    });


    it("renders a danger action", () => {

        renderMenuItem({
            icon: LogOut,
            title: "Sign Out",
            danger: true
        });

        expect(

            screen.getByRole("button", {
                name: /Sign Out/i
            })

        ).toBeInTheDocument();

    });

});
