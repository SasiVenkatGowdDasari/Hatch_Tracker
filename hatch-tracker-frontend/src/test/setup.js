
import "@testing-library/jest-dom/vitest";

import {

    beforeAll,

    afterEach,

    afterAll

} from "vitest";

import { cleanup } from "@testing-library/react";

import { server } from "./mocks/server";


// Start mock API server

beforeAll(() => {

    server.listen({

        onUnhandledRequest: "error"

    });

});


// Reset test environment after every test

afterEach(() => {

    cleanup();

    server.resetHandlers();

});


// Stop mock API server

afterAll(() => {

    server.close();

});

// Provide basic dialog methods when unavailable in jsdom.

if (
    typeof HTMLDialogElement !== "undefined"
) {

    if (
        typeof HTMLDialogElement.prototype.showModal
        !== "function"
    ) {

        Object.defineProperty(

            HTMLDialogElement.prototype,

            "showModal",

            {

                configurable: true,

                writable: true,

                value: function () {

                    this.setAttribute("open", "");

                }

            }

        );

    }


    if (
        typeof HTMLDialogElement.prototype.close
        !== "function"
    ) {

        Object.defineProperty(

            HTMLDialogElement.prototype,

            "close",

            {

                configurable: true,

                writable: true,

                value: function () {

                    this.removeAttribute("open");

                    this.dispatchEvent(
                        new Event("close")
                    );

                }

            }

        );

    }

}

// Provide browser media-query support in jsdom.
if (typeof window.matchMedia !== "function") {
    Object.defineProperty(window, "matchMedia", {
        configurable: true,
        writable: true,
        value: (query) => ({
            matches: query === "(prefers-reduced-motion: reduce)",
            media: query,
            onchange: null,
            addListener() {},
            removeListener() {},
            addEventListener() {},
            removeEventListener() {},
            dispatchEvent() {
                return true;
            }
        })
    });
}
// jsdom does not implement browser scrolling.
Object.defineProperty(window, "scrollTo", {
    configurable: true,
    writable: true,
    value: () => undefined,
});