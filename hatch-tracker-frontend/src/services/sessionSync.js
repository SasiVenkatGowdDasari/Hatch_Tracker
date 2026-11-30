const CHANNEL_NAME = "hatch-tracker-auth";
const STORAGE_KEY = "hatch-tracker-session-event";


// ==========================================
// BROADCAST SESSION INVALIDATION
// ==========================================

export function broadcastSessionInvalidation() {

    if (typeof BroadcastChannel !== "undefined") {

        try {

            const channel =
                new BroadcastChannel(CHANNEL_NAME);

            try {

                channel.postMessage({
                    type: "SESSION_INVALIDATED"
                });

                return;

            } finally {

                channel.close();
            }

        } catch {
            // Use storage-event fallback.
        }
    }

    try {

        localStorage.setItem(
            STORAGE_KEY,
            String(Date.now())
        );

        localStorage.removeItem(STORAGE_KEY);

    } catch {
        // Session verification remains available.
    }
}


// ==========================================
// SUBSCRIBE TO CROSS-TAB EVENTS
// ==========================================

export function subscribeToSessionSync(listener) {

    let channel = null;

    if (typeof BroadcastChannel !== "undefined") {

        try {

            channel = new BroadcastChannel(
                CHANNEL_NAME
            );

            channel.onmessage = (event) => {

                if (
                    event.data?.type ===
                    "SESSION_INVALIDATED"
                ) {

                    listener();
                }
            };

        } catch {

            channel = null;
        }
    }

    function handleStorage(event) {

        if (
            event.key === STORAGE_KEY &&
            event.newValue !== null
        ) {

            listener();
        }
    }

    window.addEventListener(
        "storage",
        handleStorage
    );

    return () => {

        channel?.close();

        window.removeEventListener(
            "storage",
            handleStorage
        );
    };
}