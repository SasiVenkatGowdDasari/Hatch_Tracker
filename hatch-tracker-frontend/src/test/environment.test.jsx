
import {

    describe,

    it,

    expect

} from "vitest";

import {

    render,

    screen

} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { useState } from "react";


function Counter() {

    const [count, setCount] = useState(0);

    return (

        <div>

            <p>Count: {count}</p>

            <button
                type="button"
                onClick={() =>
                    setCount(previous => previous + 1)
                }
            >

                Increment

            </button>

        </div>

    );

}


describe("Frontend testing environment", () => {


    it("executes JavaScript assertions", () => {

        expect(2 + 3).toBe(5);

    });


    it("provides a browser DOM environment", () => {

        const element =
            document.createElement("div");

        element.textContent = "Hatch_Tracker";

        expect(element).toHaveTextContent(
            "Hatch_Tracker"
        );

    });


    it("renders React components", () => {

        render(

            <h1>Hatch_Tracker</h1>

        );

        expect(

            screen.getByRole("heading", {

                name: "Hatch_Tracker"

            })

        ).toBeInTheDocument();

    });


    it("supports user interactions", async () => {

        const user = userEvent.setup();

        render(<Counter />);

        expect(

            screen.getByText("Count: 0")

        ).toBeInTheDocument();


        await user.click(

            screen.getByRole("button", {

                name: "Increment"

            })

        );


        expect(

            screen.getByText("Count: 1")

        ).toBeInTheDocument();

    });


    it("intercepts API requests using MSW", async () => {

        const url = new URL(

            "/api/health",

            window.location.origin

        );


        const response = await fetch(url);

        const data = await response.json();


        expect(response.status).toBe(200);

        expect(data).toEqual({

            application: "Hatch_Tracker",

            backend: "UP",

            database: "CONNECTED"

        });

    });


    it("supports opening and closing dialogs", () => {

        const dialog =
            document.createElement("dialog");

        document.body.appendChild(dialog);

        try {

            dialog.showModal();

            expect(dialog).toHaveAttribute("open");

            dialog.close();

            expect(dialog).not.toHaveAttribute("open");

        } finally {

            dialog.remove();

        }

    });

});
