
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

import Alert from "./Alert";


describe("Alert component", () => {

    it("renders an error message", () => {

        render(

            <Alert variant="error">
                Invalid mobile number or password.
            </Alert>

        );

        expect(
            screen.getByText(
                "Invalid mobile number or password."
            )
        ).toBeInTheDocument();

    });


    it("renders a success message", () => {

        render(

            <Alert variant="success">
                Password changed successfully.
            </Alert>

        );

        expect(
            screen.getByText(
                "Password changed successfully."
            )
        ).toBeInTheDocument();

    });


    it("renders an information message", () => {

        render(

            <Alert variant="info">
                Your session will expire soon.
            </Alert>

        );

        expect(
            screen.getByText(
                "Your session will expire soon."
            )
        ).toBeInTheDocument();

    });


    it("renders with default variant", () => {

        render(
            <Alert>Default message</Alert>
        );

        expect(
            screen.getByText("Default message")
        ).toBeInTheDocument();

    });


    it("supports nested content", () => {

        render(

            <Alert variant="error">

                <p>Too many login attempts.</p>

                <strong>Try again in 05:00</strong>

            </Alert>

        );

        expect(
            screen.getByText("Too many login attempts.")
        ).toBeInTheDocument();

        expect(
            screen.getByText("Try again in 05:00")
        ).toBeInTheDocument();

    });

});
