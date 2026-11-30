
import { describe, it, expect, vi } from "vitest";

import {
    render,
    screen,
    fireEvent
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import Modal from "./Modal";


describe("Modal component", () => {

    it("opens when open is true", () => {

        render(

            <Modal
                open={true}
                onClose={vi.fn()}
                title="Test Modal"
            >
                Modal content
            </Modal>

        );

        expect(
            screen.getByRole("dialog")
        ).toHaveAttribute("open");

    });


    it("remains closed when open is false", () => {

        const { container } = render(

            <Modal
                open={false}
                onClose={vi.fn()}
                title="Test Modal"
            >
                Modal content
            </Modal>

        );

        expect(
            container.querySelector("dialog")
        ).not.toHaveAttribute("open");

    });


    it("renders the modal title", () => {

        render(

            <Modal
                open={true}
                onClose={vi.fn()}
                title="Change Password"
            >
                Content
            </Modal>

        );

        expect(
            screen.getByRole("heading", {
                name: "Change Password"
            })
        ).toBeInTheDocument();

    });


    it("renders modal children", () => {

        render(

            <Modal
                open={true}
                onClose={vi.fn()}
                title="Test Modal"
            >
                <p>Administrator information</p>
            </Modal>

        );

        expect(
            screen.getByText(
                "Administrator information"
            )
        ).toBeInTheDocument();

    });


    it("calls onClose when close button is clicked", async () => {

        const user = userEvent.setup();
        const onClose = vi.fn();

        render(

            <Modal
                open={true}
                onClose={onClose}
                title="Test Modal"
            >
                Content
            </Modal>

        );

        await user.click(

            screen.getByRole("button", {
                name: "Close dialog"
            })

        );

        expect(onClose).toHaveBeenCalledTimes(1);

    });


    it("disables close button while busy", () => {

        render(

            <Modal
                open={true}
                onClose={vi.fn()}
                title="Test Modal"
                closeDisabled={true}
            >
                Processing...
            </Modal>

        );

        expect(

            screen.getByRole("button", {
                name: "Close dialog"
            })

        ).toBeDisabled();

    });


    it("prevents close clicks while busy", async () => {

        const user = userEvent.setup();
        const onClose = vi.fn();

        render(

            <Modal
                open={true}
                onClose={onClose}
                title="Test Modal"
                closeDisabled={true}
            >
                Processing...
            </Modal>

        );

        await user.click(

            screen.getByRole("button", {
                name: "Close dialog"
            })

        );

        expect(onClose).not.toHaveBeenCalled();

    });


    it("handles a native cancel event", () => {

        const onClose = vi.fn();

        render(

            <Modal
                open={true}
                onClose={onClose}
                title="Test Modal"
            >
                Content
            </Modal>

        );

        fireEvent(

            screen.getByRole("dialog"),

            new Event("cancel", {
                bubbles: false,
                cancelable: true
            })

        );

        expect(onClose).toHaveBeenCalledTimes(1);

    });


    it("blocks cancel events while busy", () => {

        const onClose = vi.fn();

        render(

            <Modal
                open={true}
                onClose={onClose}
                title="Test Modal"
                closeDisabled={true}
            >
                Content
            </Modal>

        );

        fireEvent(

            screen.getByRole("dialog"),

            new Event("cancel", {
                bubbles: false,
                cancelable: true
            })

        );

        expect(onClose).not.toHaveBeenCalled();

    });


    it("closes when the open prop changes", () => {

        const onClose = vi.fn();

        const { rerender, container } = render(

            <Modal
                open={true}
                onClose={onClose}
                title="Test Modal"
            >
                Content
            </Modal>

        );

        expect(
            container.querySelector("dialog")
        ).toHaveAttribute("open");


        rerender(

            <Modal
                open={false}
                onClose={onClose}
                title="Test Modal"
            >
                Content
            </Modal>

        );

        expect(
            container.querySelector("dialog")
        ).not.toHaveAttribute("open");

    });


    it("prevents background scrolling when open", () => {

        render(

            <Modal
                open={true}
                onClose={vi.fn()}
                title="Test Modal"
            >
                Content
            </Modal>

        );

        expect(
            document.body.style.overflow
        ).toBe("hidden");

    });


    it("restores background scrolling after unmount", () => {

        const previousOverflow =
            document.body.style.overflow;

        const { unmount } = render(

            <Modal
                open={true}
                onClose={vi.fn()}
                title="Test Modal"
            >
                Content
            </Modal>

        );

        unmount();

        expect(
            document.body.style.overflow
        ).toBe(previousOverflow);

    });


    it("does not close when content is clicked", async () => {

        const user = userEvent.setup();
        const onClose = vi.fn();

        render(

            <Modal
                open={true}
                onClose={onClose}
                title="Test Modal"
            >
                <p>Inside modal</p>
            </Modal>

        );

        await user.click(
            screen.getByText("Inside modal")
        );

        expect(onClose).not.toHaveBeenCalled();

    });


    it("provides an accessible dialog name", () => {

        render(

            <Modal
                open={true}
                onClose={vi.fn()}
                title="Confirm Sign Out"
            >
                Content
            </Modal>

        );

        expect(

            screen.getByRole("dialog", {
                name: "Confirm Sign Out"
            })

        ).toBeInTheDocument();

    });

});
