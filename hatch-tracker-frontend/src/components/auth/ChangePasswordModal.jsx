
import { useState, useEffect } from "react";

import {
    LockKeyhole,
    ShieldAlert,
    CheckCircle2,
    Circle,
    LoaderCircle
} from "lucide-react";

import useAuth from "../../hooks/useAuth";

import { ApiError } from "../../services/api";

import {
    validateChangePasswordForm,
    getPasswordRequirements
} from "../../utils/passwordValidation";

import Modal from "../ui/Modal";
import PasswordInput from "../ui/PasswordInput";
import Button from "../ui/Button";
import Alert from "../ui/Alert";


function PasswordRequirement({ satisfied, children }) {

    return (

        <div className="flex items-center gap-2">

            {satisfied ? (

                <CheckCircle2
                    size={16}
                    className="shrink-0 text-brand-600"
                />

            ) : (

                <Circle
                    size={16}
                    className="shrink-0 text-slate-400"
                />

            )}

            <span className={`
                text-xs
                ${satisfied
                    ? "text-brand-700"
                    : "text-slate-500"}
            `}>

                {children}

            </span>

        </div>
    );
}


function formatRetryTime(seconds) {

    const minutes = Math.floor(seconds / 60);

    const remaining = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}


export default function ChangePasswordModal({
    onClose
}) {

    const {
        changePassword,
        busy
    } = useAuth();


    const [currentPassword, setCurrentPassword] =
        useState("");

    const [newPassword, setNewPassword] =
        useState("");

    const [confirmPassword, setConfirmPassword] =
        useState("");

    const [errors, setErrors] = useState({});

    const [formError, setFormError] = useState("");

    const [retryUntil, setRetryUntil] = useState(0);

    const [retrySeconds, setRetrySeconds] = useState(0);


    // Password requirements

    const requirements = getPasswordRequirements(

        currentPassword,
        newPassword,
        confirmPassword

    );


    // Rate-limit countdown

    useEffect(() => {

        if (!retryUntil) {
            return;
        }

        const timer = setInterval(() => {

            const remaining = Math.max(

                0,

                Math.ceil(
                    (retryUntil - Date.now()) / 1000
                )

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


    function clearFieldError(field) {

        setErrors(previous => ({

            ...previous,

            [field]: ""

        }));

        if (!retryUntil) {
            setFormError("");
        }
    }


    function clearPasswords() {

        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
    }


    function handleClose() {

        if (busy) {
            return;
        }

        clearPasswords();

        onClose();
    }


    async function handleSubmit(event) {

        event.preventDefault();

        if (
            busy ||
            retryUntil > Date.now()
        ) {

            return;
        }


        setFormError("");


        // Validate all password fields

        const validationErrors =
            validateChangePasswordForm(

                currentPassword,
                newPassword,
                confirmPassword

            );


        setErrors(validationErrors);


        if (
            Object.keys(validationErrors).length > 0
        ) {

            return;
        }


        try {

            // Existing secure backend API

            await changePassword(

                currentPassword,
                newPassword,
                confirmPassword

            );


            clearPasswords();

            onClose();


        } catch (error) {

            clearPasswords();


            if (error instanceof ApiError) {

                if (error.status === 429) {

                    const seconds =
                        Number(error.retryAfter);

                    const waitTime =
                        Number.isFinite(seconds) &&
                        seconds > 0
                            ? Math.ceil(seconds)
                            : 60;


                    setRetryUntil(
                        Date.now() + waitTime * 1000
                    );

                    setRetrySeconds(waitTime);

                    setFormError(
                        "Too many password change attempts. Please try again later."
                    );

                } else if (error.status === 400) {

                    setFormError(

                        error.message ||
                        "Unable to change password. Check your current password and try again."

                    );

                } else if (error.status === 401) {

                    setFormError(
                        "Your session has expired. Please log in again."
                    );

                } else if (error.status === 403) {

                    setFormError(
                        "Security verification failed. Please try again."
                    );

                } else {

                    setFormError(
                        "Unable to change password. Please try again."
                    );
                }

            } else {

                setFormError(
                    "Unable to connect to the server."
                );
            }
        }
    }


    const formDisabled =
        busy || retrySeconds > 0;


    return (

        <Modal

            open={true}

            onClose={handleClose}

            title="Change Password"

            closeDisabled={busy}

            maxWidth="max-w-md"

        >

            {/* Modal heading */}

            <div className="mb-6 text-center">

                <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-brand-100">

                    <LockKeyhole
                        size={32}
                        className="text-brand-700"
                    />

                </div>

                <h3 className="text-lg font-bold">

                    Secure Your Account

                </h3>

                <p className="mt-2 text-sm text-slate-500">

                    Update your administrator password.

                </p>

            </div>


            {/* Server errors */}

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

                {/* Current password */}

                <PasswordInput

                    label="Current Password"

                    name="currentPassword"

                    value={currentPassword}

                    onChange={value => {

                        setCurrentPassword(value);

                        clearFieldError(
                            "currentPassword"
                        );

                    }}

                    error={errors.currentPassword}

                    disabled={formDisabled}

                    autoComplete="current-password"

                    placeholder="Enter current password"

                />


                {/* New password */}

                <PasswordInput

                    label="New Password"

                    name="newPassword"

                    value={newPassword}

                    onChange={value => {

                        setNewPassword(value);

                        clearFieldError("newPassword");

                    }}

                    error={errors.newPassword}

                    disabled={formDisabled}

                    autoComplete="new-password"

                    placeholder="Enter new password"

                />


                {/* Confirm password */}

                <PasswordInput

                    label="Confirm New Password"

                    name="confirmPassword"

                    value={confirmPassword}

                    onChange={value => {

                        setConfirmPassword(value);

                        clearFieldError(
                            "confirmPassword"
                        );

                    }}

                    error={errors.confirmPassword}

                    disabled={formDisabled}

                    autoComplete="new-password"

                    placeholder="Re-enter new password"

                />


                {/* Live password requirements */}

                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">

                    <p className="text-sm font-semibold">

                        Password Requirements

                    </p>


                    <PasswordRequirement
                        satisfied={
                            requirements.minimumLength
                        }
                    >

                        At least 12 characters

                    </PasswordRequirement>


                    <PasswordRequirement
                        satisfied={
                            requirements.maximumBytes
                        }
                    >

                        Maximum 72 UTF-8 bytes

                    </PasswordRequirement>


                    <PasswordRequirement
                        satisfied={
                            requirements.differentPassword
                        }
                    >

                        Different from current password

                    </PasswordRequirement>


                    <PasswordRequirement
                        satisfied={
                            requirements.passwordsMatch
                        }
                    >

                        Passwords match

                    </PasswordRequirement>

                </div>


                {/* Security warning */}

                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">

                    <ShieldAlert
                        size={21}
                        className="shrink-0 text-amber-700"
                    />

                    <div>

                        <p className="text-sm font-semibold text-amber-800">

                            Security Notice

                        </p>

                        <p className="mt-1 text-xs leading-relaxed text-amber-800">

                            Changing your password will
                            sign you out of all active
                            sessions. You must log in
                            again using your new password.

                        </p>

                    </div>

                </div>


                {/* Action buttons */}

                <div className="grid grid-cols-2 gap-3">

                    <Button

                        type="button"

                        variant="secondary"

                        disabled={busy}

                        onClick={handleClose}

                    >

                        Cancel

                    </Button>


                    <Button

                        type="submit"

                        disabled={formDisabled}

                    >

                        {busy ? (

                            <>
                                <LoaderCircle
                                    size={18}
                                    className="animate-spin"
                                />

                                Updating...
                            </>

                        ) : retrySeconds > 0 ? (

                            formatRetryTime(retrySeconds)

                        ) : (

                            "Update Password"

                        )}

                    </Button>

                </div>

            </form>

        </Modal>
    );
}
