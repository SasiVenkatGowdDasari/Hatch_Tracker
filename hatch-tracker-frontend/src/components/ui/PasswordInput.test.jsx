
import { useState } from "react";

import {
    describe,
    it,
    expect,
    vi
} from "vitest";

import {
    render,
    screen
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import PasswordInput from "./PasswordInput";


function renderPasswordInput(overrides = {}) {

    return render(

        <PasswordInput
            label="Current Password"
            name="currentPassword"
            value=""
            onChange={vi.fn()}
            {...overrides}
        />

    );

}


function ControlledPasswordInput() {

    const [password, setPassword] = useState("");

    return (

        <PasswordInput
            label="Current Password"
            name="currentPassword"
            value={password}
            onChange={setPassword}
        />

    );

}


describe("PasswordInput component", () => {

    it("renders the associated label", () => {

        renderPasswordInput();

        expect(

            screen.getByLabelText("Current Password")

        ).toBeInTheDocument();

    });


    it("hides passwords by default", () => {

        renderPasswordInput();

        expect(

            screen.getByLabelText("Current Password")

        ).toHaveAttribute("type", "password");

    });


    it("displays the supplied password value", () => {

        renderPasswordInput({
            value: "SamplePassword123"
        });

        expect(

            screen.getByLabelText("Current Password")

        ).toHaveValue("SamplePassword123");

    });


    it("supports password typing", async () => {

        const user = userEvent.setup();

        render(<ControlledPasswordInput />);

        const input =
            screen.getByLabelText("Current Password");

        await user.type(input, "SamplePassword123");

        expect(input).toHaveValue(
            "SamplePassword123"
        );

    });


    it("shows password when visibility button is clicked", async () => {

        const user = userEvent.setup();

        renderPasswordInput({
            value: "SamplePassword123"
        });

        await user.click(

            screen.getByRole("button", {
                name: "Show current password"
            })

        );

        expect(

            screen.getByLabelText("Current Password")

        ).toHaveAttribute("type", "text");

    });


    it("hides password after second visibility click", async () => {

        const user = userEvent.setup();

        renderPasswordInput();

        await user.click(

            screen.getByRole("button", {
                name: "Show current password"
            })

        );

        await user.click(

            screen.getByRole("button", {
                name: "Hide current password"
            })

        );

        expect(

            screen.getByLabelText("Current Password")

        ).toHaveAttribute("type", "password");

    });


    it("preserves password value when visibility changes", async () => {

        const user = userEvent.setup();

        renderPasswordInput({
            value: "SamplePassword123"
        });

        await user.click(

            screen.getByRole("button", {
                name: "Show current password"
            })

        );

        expect(

            screen.getByLabelText("Current Password")

        ).toHaveValue("SamplePassword123");

    });


    it("renders validation errors", () => {

        renderPasswordInput({
            error: "Current password is required."
        });

        expect(

            screen.getByText(
                "Current password is required."
            )

        ).toBeInTheDocument();

    });


    it("marks invalid fields for accessibility", () => {

        renderPasswordInput({
            error: "Invalid password"
        });

        expect(

            screen.getByLabelText("Current Password")

        ).toHaveAttribute("aria-invalid", "true");

    });


    it("marks valid fields correctly", () => {

        renderPasswordInput();

        expect(

            screen.getByLabelText("Current Password")

        ).toHaveAttribute("aria-invalid", "false");

    });


    it("associates the error with the input", () => {

        renderPasswordInput({
            error: "Invalid password"
        });

        const input =
            screen.getByLabelText("Current Password");

        const errorId =
            input.getAttribute("aria-describedby");

        expect(
            document.getElementById(errorId)
        ).toHaveTextContent("Invalid password");

    });


    it("disables the password input", () => {

        renderPasswordInput({
            disabled: true
        });

        expect(

            screen.getByLabelText("Current Password")

        ).toBeDisabled();

    });


    it("disables visibility button while busy", () => {

        renderPasswordInput({
            disabled: true
        });

        expect(

            screen.getByRole("button", {
                name: "Show current password"
            })

        ).toBeDisabled();

    });


    it("supports current-password autocomplete", () => {

        renderPasswordInput();

        expect(

            screen.getByLabelText("Current Password")

        ).toHaveAttribute(
            "autocomplete",
            "current-password"
        );

    });


    it("supports new-password autocomplete", () => {

        renderPasswordInput({
            autoComplete: "new-password"
        });

        expect(

            screen.getByLabelText("Current Password")

        ).toHaveAttribute(
            "autocomplete",
            "new-password"
        );

    });


    it("supports custom placeholder", () => {

        renderPasswordInput({
            placeholder: "Enter your password"
        });

        expect(

            screen.getByPlaceholderText(
                "Enter your password"
            )

        ).toBeInTheDocument();

    });


    it("uses the supplied input name", () => {

        renderPasswordInput();

        expect(

            screen.getByLabelText("Current Password")

        ).toHaveAttribute(
            "name",
            "currentPassword"
        );

    });

});
