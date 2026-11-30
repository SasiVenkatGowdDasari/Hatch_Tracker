
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

import LoadingScreen from "./LoadingScreen";


describe("LoadingScreen component", () => {

    it("renders the default loading message", () => {

        render(<LoadingScreen />);

        expect(
            screen.getByText("Loading...")
        ).toBeInTheDocument();

    });


    it("renders a custom loading message", () => {

        render(

            <LoadingScreen
                message="Verifying your session..."
            />

        );

        expect(
            screen.getByText(
                "Verifying your session..."
            )
        ).toBeInTheDocument();

    });


    it("provides an accessible status element", () => {

        render(<LoadingScreen />);

        expect(
            screen.getByRole("status")
        ).toBeInTheDocument();

    });


    it("announces loading status politely", () => {

        render(<LoadingScreen />);

        expect(
            screen.getByRole("status")
        ).toHaveAttribute("aria-live", "polite");

    });

});
