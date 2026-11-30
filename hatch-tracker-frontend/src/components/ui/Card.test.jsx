
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

import Card from "./Card";


describe("Card component", () => {

    it("renders text content", () => {

        render(
            <Card>Customer Information</Card>
        );

        expect(
            screen.getByText("Customer Information")
        ).toBeInTheDocument();

    });


    it("renders nested components", () => {

        render(

            <Card>

                <h2>Customer Details</h2>

                <p>Total Eggs: 100</p>

                <button type="button">
                    Edit
                </button>

            </Card>

        );

        expect(
            screen.getByRole("heading", {
                name: "Customer Details"
            })
        ).toBeInTheDocument();

        expect(
            screen.getByText("Total Eggs: 100")
        ).toBeInTheDocument();

        expect(
            screen.getByRole("button", {
                name: "Edit"
            })
        ).toBeInTheDocument();

    });


    it("supports custom CSS classes", () => {

        const { container } = render(

            <Card className="custom-card">
                Content
            </Card>

        );

        expect(
            container.firstElementChild
        ).toHaveClass("custom-card");

    });


    it("renders without children", () => {

        const { container } = render(<Card />);

        expect(
            container.firstElementChild
        ).toBeInTheDocument();

    });

});

