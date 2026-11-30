
import { useState, useId } from "react";

import {
    LockKeyhole,
    Eye,
    EyeOff
} from "lucide-react";


export default function PasswordInput({

    label,
    name,
    value,
    onChange,
    error,
    disabled = false,
    placeholder = "Enter password",
    autoComplete = "current-password"

}) {

    const [showPassword, setShowPassword] =
        useState(false);

    const inputId = useId();

    const errorId = `${inputId}-error`;


    return (

        <div>

            <label
                htmlFor={inputId}
                className="mb-2 block text-sm font-semibold text-slate-700"
            >

                {label}

            </label>


            <div className={`
                flex min-h-12 items-center gap-3
                rounded-xl border bg-white px-3
                focus-within:ring-2
                focus-within:ring-brand-500
                ${error
                    ? "border-red-500"
                    : "border-slate-300"}
                ${disabled
                    ? "opacity-60"
                    : ""}
            `}>

                <LockKeyhole
                    size={19}
                    className="shrink-0 text-slate-400"
                    aria-hidden="true"
                />


                <input

                    id={inputId}
                    name={name}

                    type={
                        showPassword
                            ? "text"
                            : "password"
                    }

                    value={value}

                    onChange={event =>
                        onChange(event.target.value)
                    }

                    autoComplete={autoComplete}

                    placeholder={placeholder}

                    disabled={disabled}

                    aria-invalid={Boolean(error)}

                    aria-describedby={
                        error ? errorId : undefined
                    }

                    className="
                        min-w-0 flex-1
                        bg-transparent py-3
                        text-base outline-none
                    "

                />


                <button

                    type="button"

                    disabled={disabled}

                    onClick={() =>
                        setShowPassword(previous => !previous)
                    }

                    aria-label={
                        showPassword
                            ? `Hide ${label.toLowerCase()}`
                            : `Show ${label.toLowerCase()}`
                    }

                    aria-pressed={showPassword}

                    className="
                        shrink-0 rounded-lg p-2
                        text-slate-500
                        hover:bg-slate-100
                        focus-visible:outline-2
                        focus-visible:outline-brand-600
                    "

                >

                    {showPassword
                        ? <EyeOff size={19} />
                        : <Eye size={19} />}

                </button>

            </div>


            {error && (

                <p
                    id={errorId}
                    className="mt-2 text-xs text-red-600"
                >

                    {error}

                </p>
            )}

        </div>
    );
}
