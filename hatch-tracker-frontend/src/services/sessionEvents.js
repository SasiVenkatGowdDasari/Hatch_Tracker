
 // ==========================================
 // CENTRALIZED SESSION EVENT MANAGEMENT
 // ==========================================

let sessionGeneration = 0;

let expiredGeneration = null;

const listeners = new Set();


// ==========================================
// GET CURRENT SESSION GENERATION
// ==========================================

export function getSessionGeneration() {

    return sessionGeneration;
}


// ==========================================
// ADVANCE SESSION GENERATION
// ==========================================

export function advanceSessionGeneration() {

    sessionGeneration++;

    expiredGeneration = null;

    return sessionGeneration;
}


// ==========================================
// SUBSCRIBE TO SESSION EXPIRATION
// ==========================================

export function subscribeToSessionExpiration(listener) {

    if (typeof listener !== "function") {

        throw new TypeError(
            "Session listener must be a function."
        );
    }

    listeners.add(listener);

    return () => {

        listeners.delete(listener);
    };
}


// ==========================================
// NOTIFY SESSION EXPIRATION
// ==========================================

export function notifySessionExpired(requestGeneration) {

    // Ignore responses belonging to older sessions.

    if (requestGeneration !== sessionGeneration) {

        return false;
    }


    // Prevent duplicate expiration notifications.

    if (expiredGeneration === requestGeneration) {

        return false;
    }

    expiredGeneration = requestGeneration;


    const event = Object.freeze({

        type: "SESSION_EXPIRED",

        generation: requestGeneration
    });


    for (const listener of [...listeners]) {

        try {

            listener(event);

        } catch {

            // A listener failure must not prevent
            // other listeners from receiving the event.

            console.error(
                "Session expiration listener failed."
            );
        }
    }

    return true;
}
