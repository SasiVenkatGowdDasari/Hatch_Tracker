
import {
    describe,
    it,
    expect,
    vi,
    beforeEach
} from "vitest";

import {
    getSessionGeneration,
    advanceSessionGeneration,
    subscribeToSessionExpiration,
    notifySessionExpired
} from "./sessionEvents";


beforeEach(() => {

    advanceSessionGeneration();
});


describe("Session generation management", () => {

    it("returns the current generation", () => {

        expect(
            getSessionGeneration()
        ).toBeGreaterThanOrEqual(0);
    });


    it("increments the generation", () => {

        const previous = getSessionGeneration();

        expect(
            advanceSessionGeneration()
        ).toBe(previous + 1);
    });


    it("returns the updated generation", () => {

        const updated = advanceSessionGeneration();

        expect(
            getSessionGeneration()
        ).toBe(updated);
    });

});


describe("Session expiration events", () => {

    it("notifies a subscribed listener", () => {

        const listener = vi.fn();

        const unsubscribe =
            subscribeToSessionExpiration(listener);

        try {

            const generation =
                getSessionGeneration();

            expect(
                notifySessionExpired(generation)
            ).toBe(true);

            expect(listener)
                .toHaveBeenCalledExactlyOnceWith({

                    type: "SESSION_EXPIRED",

                    generation
                });

        } finally {

            unsubscribe();
        }
    });


    it("notifies multiple subscribers", () => {

        const first = vi.fn();

        const second = vi.fn();

        const unsubscribeFirst =
            subscribeToSessionExpiration(first);

        const unsubscribeSecond =
            subscribeToSessionExpiration(second);

        try {

            notifySessionExpired(
                getSessionGeneration()
            );

            expect(first).toHaveBeenCalledTimes(1);

            expect(second).toHaveBeenCalledTimes(1);

        } finally {

            unsubscribeFirst();

            unsubscribeSecond();
        }
    });


    it("ignores outdated expiration events", () => {

        const listener = vi.fn();

        const unsubscribe =
            subscribeToSessionExpiration(listener);

        try {

            const previous = getSessionGeneration();

            advanceSessionGeneration();

            expect(
                notifySessionExpired(previous)
            ).toBe(false);

            expect(listener).not.toHaveBeenCalled();

        } finally {

            unsubscribe();
        }
    });


    it("prevents duplicate expiration events", () => {

        const listener = vi.fn();

        const unsubscribe =
            subscribeToSessionExpiration(listener);

        try {

            const generation =
                getSessionGeneration();

            expect(
                notifySessionExpired(generation)
            ).toBe(true);

            expect(
                notifySessionExpired(generation)
            ).toBe(false);

            expect(listener).toHaveBeenCalledTimes(1);

        } finally {

            unsubscribe();
        }
    });


    it("allows expiration events for a new session", () => {

        const listener = vi.fn();

        const unsubscribe =
            subscribeToSessionExpiration(listener);

        try {

            notifySessionExpired(
                getSessionGeneration()
            );

            advanceSessionGeneration();

            notifySessionExpired(
                getSessionGeneration()
            );

            expect(listener).toHaveBeenCalledTimes(2);

        } finally {

            unsubscribe();
        }
    });


    it("removes unsubscribed listeners", () => {

        const listener = vi.fn();

        const unsubscribe =
            subscribeToSessionExpiration(listener);

        unsubscribe();

        notifySessionExpired(
            getSessionGeneration()
        );

        expect(listener).not.toHaveBeenCalled();
    });


    it("allows repeated unsubscribe calls", () => {

        const unsubscribe =
            subscribeToSessionExpiration(vi.fn());

        expect(() => {

            unsubscribe();

            unsubscribe();

        }).not.toThrow();
    });


    it.each([
        null,
        undefined,
        "invalid",
        123,
        {}
    ])("rejects invalid listeners", listener => {

        expect(() => {

            subscribeToSessionExpiration(listener);

        }).toThrow(TypeError);
    });


    it("continues notifying after a listener fails", () => {

        const failingListener = vi.fn(() => {

            throw new Error("Listener failure");
        });

        const workingListener = vi.fn();

        const unsubscribeFirst =
            subscribeToSessionExpiration(
                failingListener
            );

        const unsubscribeSecond =
            subscribeToSessionExpiration(
                workingListener
            );

        const consoleSpy = vi
            .spyOn(console, "error")
            .mockImplementation(() => {});

        try {

            expect(
                notifySessionExpired(
                    getSessionGeneration()
                )
            ).toBe(true);

            expect(failingListener)
                .toHaveBeenCalledTimes(1);

            expect(workingListener)
                .toHaveBeenCalledTimes(1);

            expect(consoleSpy)
                .toHaveBeenCalledWith(
                    "Session expiration listener failed."
                );

        } finally {

            unsubscribeFirst();

            unsubscribeSecond();

            consoleSpy.mockRestore();
        }
    });


    it("provides an immutable event object", () => {

        const listener = vi.fn();

        const unsubscribe =
            subscribeToSessionExpiration(listener);

        try {

            notifySessionExpired(
                getSessionGeneration()
            );

            const event =
                listener.mock.calls[0][0];

            expect(
                Object.isFrozen(event)
            ).toBe(true);

        } finally {

            unsubscribe();
        }
    });

});
