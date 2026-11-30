
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import Button from "./Button";


describe("Button component", () => {

    it("renders button text", () => {

        render(<Button>Save Customer</Button>);

        expect(
            screen.getByRole("button", {
                name: "Save Customer"
            })
        ).toBeInTheDocument();

    });


    it("uses button type by default", () => {

        render(<Button>Save</Button>);

        expect(
            screen.getByRole("button")
        ).toHaveAttribute("type", "button");

    });


    it("supports submit type", () => {

        render(
            <Button type="submit">Submit</Button>
        );

        expect(
            screen.getByRole("button")
        ).toHaveAttribute("type", "submit");

    });


    it("executes click handler", async () => {

        const user = userEvent.setup();
        const onClick = vi.fn();

        render(
            <Button onClick={onClick}>Save</Button>
        );

        await user.click(
            screen.getByRole("button")
        );

        expect(onClick).toHaveBeenCalledTimes(1);

    });


    it("supports disabled state", () => {

        render(
            <Button disabled>Save</Button>
        );

        expect(
            screen.getByRole("button")
        ).toBeDisabled();

    });


    it("does not execute disabled button clicks", async () => {

        const user = userEvent.setup();
        const onClick = vi.fn();

        render(
            <Button disabled onClick={onClick}>
                Save
            </Button>
        );

        await user.click(
            screen.getByRole("button")
        );

        expect(onClick).not.toHaveBeenCalled();

    });


    it.each([
        "primary",
        "secondary",
        "danger",
        "outline"
    ])("renders the %s variant", variant => {

        render(
            <Button variant={variant}>
                Action
            </Button>
        );

        expect(
            screen.getByRole("button", {
                name: "Action"
            })
        ).toBeEnabled();

    });


    it("supports custom CSS classes", () => {

        render(
            <Button className="custom-button">
                Save
            </Button>
        );

        expect(
            screen.getByRole("button")
        ).toHaveClass("custom-button");

    });


    it("forwards accessibility attributes", () => {

        render(
            <Button aria-label="Close window">
                X
            </Button>
        );

        expect(
            screen.getByRole("button", {
                name: "Close window"
            })
        ).toBeInTheDocument();

    });

});
