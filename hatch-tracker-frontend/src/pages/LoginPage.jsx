
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
    Egg,
    Phone,
    LockKeyhole,
    Eye,
    EyeOff,
    ShieldCheck,
    LogIn,
    LoaderCircle
} from "lucide-react";

import useAuth from "../hooks/useAuth";
import { ApiError } from "../services/api";
import { validateLoginForm } from "../utils/validation";

import Modal from "../components/ui/Modal";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";


function formatRetryTime(seconds) {

    const minutes = Math.floor(seconds / 60);
    const remaining = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}


export default function LoginPage() {

    const navigate = useNavigate();

    const {
        login,
        busy,
        isLoading
    } = useAuth();

    const [mobileNumber, setMobileNumber] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState("");

    const [retryUntil, setRetryUntil] = useState(0);
    const [retrySeconds, setRetrySeconds] = useState(0);


    // Rate-limit countdown

    useEffect(() => {

        if (!retryUntil) {
            return;
        }

        const timer = setInterval(() => {

            const remaining = Math.max(
                0,
                Math.ceil((retryUntil - Date.now()) / 1000)
            );

            setRetrySeconds(remaining);

            if (remaining === 0) {

                setRetryUntil(0);
                setFormError("");
                clearInterval(timer);
            }

        }, 1000);

        return () => clearInterval(timer);

    }, [retryUntil]);


    function handleClose() {

        if (busy) {
            return;
        }

        setPassword("");
        setShowPassword(false);

        navigate("/", { replace: true });
    }


    function handleMobileChange(event) {

        const value = event.target.value
            .replace(/\D/g, "")
            .slice(0, 10);

        setMobileNumber(value);

        setErrors(previous => ({
            ...previous,
            mobileNumber: ""
        }));

        if (!retryUntil) {
            setFormError("");
        }
    }


    function handlePasswordChange(event) {

        setPassword(event.target.value);

        setErrors(previous => ({
            ...previous,
            password: ""
        }));

        if (!retryUntil) {
            setFormError("");
        }
    }


    async function handleSubmit(event) {

        event.preventDefault();

        if (busy || isLoading || retryUntil > Date.now()) {
            return;
        }

        setFormError("");

        const validationErrors = validateLoginForm(
            mobileNumber,
            password
        );

        setErrors(validationErrors);

        if (Object.keys(validationErrors).length > 0) {
            return;
        }

        try {

            await login(mobileNumber, password);

            setPassword("");
            setShowPassword(false);

        } catch (error) {

            setPassword("");
            setShowPassword(false);

            if (error instanceof ApiError) {

                if (error.status === 429) {

                    const seconds = Number(error.retryAfter);

                    const waitTime =
                        Number.isFinite(seconds) && seconds > 0
                            ? Math.ceil(seconds)
                            : 60;

                    setRetryUntil(
                        Date.now() + waitTime * 1000
                    );

                    setRetrySeconds(waitTime);

                    setFormError(
                        "Too many login attempts. Please try again later."
                    );

                } else if (error.status === 401) {

                    setFormError(
                        "Invalid mobile number or password."
                    );

                } else if (error.status === 403) {

                    setFormError(
                        "Security verification failed. Please try again."
                    );

                } else {

                    setFormError(
                        error.message || "Unable to sign in."
                    );
                }

            } else {

                setFormError(
                    "Unable to connect. Please try again."
                );
            }
        }
    }


    const formDisabled =
        busy || isLoading || retrySeconds > 0;


    return (

        <Modal
            open={true}
            onClose={handleClose}
            title="Administrator Login"
            closeDisabled={busy}
        >

            {/* Branding */}

            <div className="mb-6 text-center">

                <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-2xl bg-brand-100">

                    <Egg
                        size={36}
                        className="text-brand-700"
                    />

                </div>

                <h3 className="text-xl font-bold text-brand-800">

                    Hatch_Tracker

                </h3>

                <p className="mt-2 text-sm text-slate-500">

                    Sign in to manage your incubator.

                </p>

            </div>


            {/* Login error */}

            {formError && (

                <div className="mb-5">

                    <Alert variant="error">

                        <p>{formError}</p>

                        {retrySeconds > 0 && (

                            <p className="mt-2 font-semibold">

                                Try again in{" "}
                                {formatRetryTime(retrySeconds)}

                            </p>
                        )}

                    </Alert>

                </div>
            )}


            <form
                onSubmit={handleSubmit}
                noValidate
                className="space-y-5"
            >

                {/* Mobile number */}

                <div>

                    <label
                        htmlFor="mobileNumber"
                        className="mb-2 block text-sm font-semibold"
                    >

                        Mobile Number

                    </label>

                    <div className={`
                        flex min-h-12 items-center gap-3
                        rounded-xl border bg-white px-3
                        focus-within:ring-2
                        focus-within:ring-brand-500
                        ${errors.mobileNumber
                            ? "border-red-500"
                            : "border-slate-300"}
                    `}>

                        <Phone
                            size={19}
                            className="shrink-0 text-slate-400"
                        />

                        <span className="border-r border-slate-300 pr-3 text-sm text-slate-600">

                            +91

                        </span>

                        <input
                            id="mobileNumber"
                            name="mobileNumber"
                            type="tel"
                            inputMode="numeric"
                            autoComplete="username"
                            maxLength={10}
                            value={mobileNumber}
                            onChange={handleMobileChange}
                            disabled={formDisabled}
                            placeholder="Enter mobile number"
                            aria-invalid={Boolean(errors.mobileNumber)}
                            aria-describedby={
                                errors.mobileNumber
                                    ? "mobile-error"
                                    : undefined
                            }
                            className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none"
                        />

                    </div>

                    {errors.mobileNumber && (

                        <p
                            id="mobile-error"
                            className="mt-2 text-xs text-red-600"
                        >

                            {errors.mobileNumber}

                        </p>
                    )}

                </div>


                {/* Password */}

                <div>

                    <label
                        htmlFor="password"
                        className="mb-2 block text-sm font-semibold"
                    >

                        Password

                    </label>

                    <div className={`
                        flex min-h-12 items-center gap-3
                        rounded-xl border bg-white px-3
                        focus-within:ring-2
                        focus-within:ring-brand-500
                        ${errors.password
                            ? "border-red-500"
                            : "border-slate-300"}
                    `}>

                        <LockKeyhole
                            size={19}
                            className="shrink-0 text-slate-400"
                        />

                        <input
                            id="password"
                            name="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            value={password}
                            onChange={handlePasswordChange}
                            disabled={formDisabled}
                            placeholder="Enter password"
                            aria-invalid={Boolean(errors.password)}
                            aria-describedby={
                                errors.password
                                    ? "password-error"
                                    : undefined
                            }
                            className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none"
                        />

                        <button
                            type="button"
                            onClick={() =>
                                setShowPassword(previous => !previous)
                            }
                            disabled={formDisabled}
                            aria-label={
                                showPassword
                                    ? "Hide password"
                                    : "Show password"
                            }
                            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600"
                        >

                            {showPassword
                                ? <EyeOff size={19} />
                                : <Eye size={19} />
                            }

                        </button>

                    </div>

                    {errors.password && (

                        <p
                            id="password-error"
                            className="mt-2 text-xs text-red-600"
                        >

                            {errors.password}

                        </p>
                    )}

                </div>


                {/* Submit */}

                <Button
                    type="submit"
                    disabled={formDisabled}
                    className="w-full"
                >

                    {busy || isLoading ? (

                        <>
                            <LoaderCircle
                                size={19}
                                className="animate-spin"
                            />

                            {busy
                                ? "Signing in..."
                                : "Checking session..."}
                        </>

                    ) : retrySeconds > 0 ? (

                        `Try again in ${formatRetryTime(retrySeconds)}`

                    ) : (

                        <>
                            <LogIn size={19} />

                            Sign In
                        </>
                    )}

                </Button>

            </form>


            {/* Security information */}

            <div className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-brand-50 p-3">

                <ShieldCheck
                    size={18}
                    className="shrink-0 text-brand-700"
                />

                <p className="text-xs text-brand-800">

                    Protected administrator access

                </p>

            </div>

        </Modal>
    );
}
