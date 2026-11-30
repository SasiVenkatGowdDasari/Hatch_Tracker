import {
    useState,
    useEffect,
    useCallback,
    useMemo,
    useRef
} from "react";
import {
    broadcastSessionInvalidation,
    subscribeToSessionSync
} from "../services/sessionSync";
import AuthContext from "./AuthContext";

import * as authService from "../services/authService";

import { ApiError } from "../services/api";

import {
    getSessionGeneration,
    advanceSessionGeneration,
    subscribeToSessionExpiration
} from "../services/sessionEvents";


// ==========================================
// AUTHENTICATION PROVIDER
// ==========================================

export default function AuthProvider({ children }) {

    const [admin, setAdmin] = useState(null);

    const [status, setStatus] = useState("loading");

    const [error, setError] = useState("");

    const [busy, setBusy] = useState(false);


    // Prevent overlapping authentication operations.

    const operationLock = useRef(false);

    const requestVersion = useRef(0);

    const pendingExpiration = useRef(null);


    // ==========================================
    // UPDATE AUTHENTICATION STATE
    // ==========================================

    const applyAdmin = useCallback((currentAdmin) => {

        advanceSessionGeneration();

        setAdmin(currentAdmin);

        setStatus(
            currentAdmin
                ? "authenticated"
                : "unauthenticated"
        );

        setError("");

    }, []);


    // ==========================================
    // MANUAL SESSION CHECK
    // ==========================================
    const refreshSession = useCallback(
        async (signal) => {

            if (
                operationLock.current ||
                signal?.aborted
            ) {
                return;
            }

            const version = ++requestVersion.current;

            setStatus("loading");
            setError("");

            function handleCancellation() {

                if (version !== requestVersion.current) {
                    return;
                }

                // Invalidate the cancelled request.
                requestVersion.current++;

                // Do not trust an unverified session.
                applyAdmin(null);
            }

            signal?.addEventListener(
                "abort",
                handleCancellation,
                { once: true }
            );

            try {

                const currentAdmin =
                    await authService.checkSession({
                        signal
                    });

                if (version !== requestVersion.current) {
                    return;
                }

                if (signal?.aborted) {

                    handleCancellation();

                    return;
                }

                applyAdmin(currentAdmin);

                return currentAdmin;

            } catch (err) {

                if (version !== requestVersion.current) {
                    return;
                }

                if (
                    err.name === "AbortError" ||
                    signal?.aborted
                ) {

                    handleCancellation();

                    return;
                }

                setAdmin(null);
                setStatus("error");
                setError(err.message);

            } finally {

                signal?.removeEventListener(
                    "abort",
                    handleCancellation
                );
            }
        },

        [applyAdmin]
    );

    // ==========================================
    // INITIAL SESSION CHECK
    // ==========================================

    useEffect(() => {

        const controller = new AbortController();

        const version = ++requestVersion.current;


        async function initializeSession() {

            try {

                const currentAdmin =
                    await authService.checkSession({
                        signal: controller.signal
                    });

                if (
                    controller.signal.aborted ||
                    version !== requestVersion.current
                ) {
                    return;
                }

                applyAdmin(currentAdmin);

            } catch (err) {

                if (
                    controller.signal.aborted ||
                    version !== requestVersion.current
                ) {
                    return;
                }

                if (err.name === "AbortError") {

                    applyAdmin(null);

                    return;
                }

                setAdmin(null);

                setStatus("error");

                setError(err.message);
            }
        }


        initializeSession();


        return () => {

            controller.abort();
        };

    }, [applyAdmin]);


    // ==========================================
    // START AUTHENTICATION OPERATION
    // ==========================================

    const beginOperation = useCallback(() => {

        if (operationLock.current) {

            throw new ApiError(
                "Another authentication operation is in progress."
            );
        }

        operationLock.current = true;

        // Invalidate older session-check results.

        const version = ++requestVersion.current;

        advanceSessionGeneration();

        setBusy(true);

        setError("");

        return version;

    }, []);


    // ==========================================
    // END AUTHENTICATION OPERATION
    // ==========================================

    const endOperation = useCallback(() => {

        operationLock.current = false;

        setBusy(false);

        const expiredGeneration =
            pendingExpiration.current;

        pendingExpiration.current = null;

        // Process a deferred expiration only if
        // it still belongs to the current session.

        if (
            expiredGeneration !== null &&
            expiredGeneration === getSessionGeneration()
        ) {

            requestVersion.current++;

            applyAdmin(null);
        }

    }, [applyAdmin]);


    // ==========================================
    // ADMINISTRATOR LOGIN
    // ==========================================

    const login = useCallback(

        async (mobileNumber, password) => {

            const version = beginOperation();

            try {

                const currentAdmin =
                    await authService.login(
                        mobileNumber,
                        password
                    );

                if (version !== requestVersion.current) {
                    throw new DOMException("Authentication operation superseded.", "AbortError");
                }

                applyAdmin(currentAdmin);

                return currentAdmin;

            } catch (err) {

                if (version !== requestVersion.current) {
                    throw err;
                }

                setAdmin(null);

                if (
                    err instanceof ApiError &&
                    (
                        err.status === 400 ||
                        err.status === 401 ||
                        err.status === 429
                    )
                ) {

                    setStatus("unauthenticated");

                } else {

                    setStatus("error");
                }

                setError(err.message);

                throw err;

            } finally {

                endOperation();
            }
        },

        [
            beginOperation,
            endOperation,
            applyAdmin
        ]
    );


    // ==========================================
    // ADMINISTRATOR LOGOUT
    // ==========================================

    const logout = useCallback(async () => {

        const version = beginOperation();

        try {

            const result =
                await authService.logout();

            if (version !== requestVersion.current) {
                throw new DOMException("Authentication operation superseded.", "AbortError");
            }

            applyAdmin(null);
            broadcastSessionInvalidation();
            return result;

        } catch (err) {

            if (version !== requestVersion.current) {
                throw err;
            }

            if (
                err instanceof ApiError &&
                err.status === 401
            ) {

                applyAdmin(null);

                return;
            }

            // Logout could not be confirmed.
            // Hide protected content until rechecked.

            setAdmin(null);

            setStatus("error");

            setError(err.message);

            throw err;

        } finally {

            endOperation();
        }

    }, [
        beginOperation,
        endOperation,
        applyAdmin
    ]);


    // ==========================================
    // CHANGE ADMINISTRATOR PASSWORD
    // ==========================================

    const changePassword = useCallback(

        async (
            currentPassword,
            newPassword,
            confirmPassword
        ) => {

            const version = beginOperation();

            try {

                const result =
                    await authService.changePassword(

                        currentPassword,

                        newPassword,

                        confirmPassword
                    );

                // Backend invalidates the session
                // after successful password change.

                if (version !== requestVersion.current) {
                    throw new DOMException("Authentication operation superseded.", "AbortError");
                }

                applyAdmin(null);
                broadcastSessionInvalidation();

                return result;

            } catch (err) {

                if (version !== requestVersion.current) {
                    throw err;
                }

                if (
                    err instanceof ApiError &&
                    err.status === 401
                ) {

                    applyAdmin(null);

                } else if (
                    err instanceof ApiError &&
                    (
                        err.status === 400 ||
                        err.status === 429
                    )
                ) {

                    // Validation or rate-limit failure.
                    // Preserve the existing login state.

                    setError(err.message);

                } else {

                    // The operation's result is uncertain.

                    setAdmin(null);

                    setStatus("error");

                    setError(err.message);
                }

                throw err;

            } finally {

                endOperation();
            }
        },

        [
            beginOperation,
            endOperation,
            applyAdmin
        ]
    );


    // ==========================================
    // HANDLE EXPIRED SESSION
    // ==========================================

    const invalidateSession = useCallback(() => {

        requestVersion.current++;

        applyAdmin(null);

    }, [applyAdmin]);


    // ==========================================
    // AUTOMATIC SESSION EXPIRATION LISTENER
    // ==========================================

    useEffect(() => {

        return subscribeToSessionExpiration((event) => {

            // Defer expiration during authentication operations.
            if (operationLock.current) {

                pendingExpiration.current = event.generation;

                return;
            }

            invalidateSession();
        });

    }, [invalidateSession]);

    // ==========================================
    // CROSS-TAB SESSION SYNCHRONIZATION
    // ==========================================

    useEffect(() => {

        return subscribeToSessionSync(() => {

            invalidateSession();
        });

    }, [invalidateSession]);

    // ==========================================
    // CLEAR AUTHENTICATION ERROR
    // ==========================================

    const clearError = useCallback(() => {

        setError("");

    }, []);


    // ==========================================
    // CONTEXT VALUE
    // ==========================================

    const value = useMemo(() => ({

        admin,

        status,

        error,

        busy,

        isAuthenticated:
            status === "authenticated",

        isLoading:
            status === "loading",

        login,

        logout,

        changePassword,

        refreshSession,

        invalidateSession,

        clearError

    }), [

        admin,

        status,

        error,

        busy,

        login,

        logout,

        changePassword,

        refreshSession,

        invalidateSession,

        clearError
    ]);


    // ==========================================
    // PROVIDE AUTHENTICATION CONTEXT
    // ==========================================

    return (

        <AuthContext.Provider value={value}>

            {children}

        </AuthContext.Provider>
    );
}
