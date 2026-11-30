
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
    Egg,
    Monitor,
    Server,
    Database,
    ShieldCheck,
    RefreshCw,
    LogIn,
    LayoutDashboard
} from "lucide-react";

import { getHealthStatus } from "../services/api";
import useAuth from "../hooks/useAuth";


function StatusRow({ icon: Icon, label, value, positive }) {

    return (
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-4">

            <div className="flex items-center gap-3">

                <Icon size={18} className="text-slate-500" />

                <span className="text-sm text-slate-700">
                    {label}
                </span>

            </div>

            <span className={`text-right text-xs font-semibold ${
                positive
                    ? "text-brand-700"
                    : "text-amber-600"
            }`}>
                {value}
            </span>

        </div>
    );
}


export default function SystemStatusPage() {

    const {
        admin,
        status,
        error: authError,
        isAuthenticated,
        isLoading,
        busy,
        refreshSession
    } = useAuth();

    const [health, setHealth] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");


    async function checkConnection() {

        setLoading(true);
        setError("");

        try {

            const data = await getHealthStatus();
            setHealth(data);

        } catch (err) {

            setHealth(null);
            setError(err.message);

        } finally {

            setLoading(false);
        }
    }


    useEffect(() => {

        let active = true;

        getHealthStatus()
            .then(data => {

                if (active) {
                    setHealth(data);
                }
            })
            .catch(err => {

                if (active) {
                    setHealth(null);
                    setError(err.message);
                }
            })
            .finally(() => {

                if (active) {
                    setLoading(false);
                }
            });

        return () => {
            active = false;
        };

    }, []);


    const buttonClass = `
        flex w-full items-center justify-center gap-2
        rounded-xl bg-brand-700 px-4 py-3
        text-sm font-semibold text-white
        transition-colors hover:bg-brand-800
        disabled:opacity-50
        focus-visible:outline-2
        focus-visible:outline-offset-2
        focus-visible:outline-brand-600
    `;


    return (

        <main className="min-h-dvh bg-slate-50 px-4 py-10 sm:py-14">

            <div className="mx-auto max-w-md space-y-5">

                {/* BRANDING */}

                <header className="mb-8 text-center">

                    <div className="mx-auto mb-4 flex size-20 items-center justify-center rounded-3xl bg-brand-100">

                        <Egg
                            size={44}
                            className="text-brand-700"
                        />

                    </div>

                    <h1 className="text-3xl font-bold text-brand-800">
                        Hatch_Tracker
                    </h1>

                    <p className="mt-2 text-sm text-slate-500">
                        Egg Incubator Management System
                    </p>

                </header>


                {/* SYSTEM STATUS */}

                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

                    <h2 className="mb-3 text-lg font-bold">
                        System Status
                    </h2>

                    {loading && (
                        <p className="py-4 text-sm text-slate-500">
                            Checking connection...
                        </p>
                    )}

                    {error && (
                        <p
                            role="alert"
                            className="my-3 rounded-lg bg-red-50 p-3 text-sm text-red-700"
                        >
                            {error}
                        </p>
                    )}

                    {!loading && health && (

                        <>
                            <StatusRow
                                icon={Monitor}
                                label="Frontend"
                                value="RUNNING"
                                positive
                            />

                            <StatusRow
                                icon={Server}
                                label="Backend"
                                value={health.backend}
                                positive={health.backend === "UP"}
                            />

                            <StatusRow
                                icon={Database}
                                label="Database"
                                value={health.database}
                                positive={health.database === "CONNECTED"}
                            />
                        </>
                    )}

                    <button
                        onClick={checkConnection}
                        disabled={loading}
                        className={`${buttonClass} mt-5`}
                    >

                        <RefreshCw
                            size={17}
                            className={loading ? "animate-spin" : ""}
                        />

                        {loading
                            ? "Checking..."
                            : "Check Connection"}

                    </button>

                </section>


                {/* AUTHENTICATION STATUS */}

                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

                    <h2 className="mb-3 text-lg font-bold">
                        Authentication Status
                    </h2>

                    <StatusRow
                        icon={ShieldCheck}
                        label="Session"
                        value={status.toUpperCase()}
                        positive={isAuthenticated}
                    />

                    <StatusRow
                        icon={ShieldCheck}
                        label="Authenticated"
                        value={isAuthenticated ? "YES" : "NO"}
                        positive={isAuthenticated}
                    />

                    {isAuthenticated && admin && (

                        <StatusRow
                            icon={ShieldCheck}
                            label="Administrator"
                            value={admin.name}
                            positive
                        />
                    )}

                    {authError && (

                        <p
                            role="alert"
                            className="my-3 rounded-lg bg-red-50 p-3 text-sm text-red-700"
                        >
                            {authError}
                        </p>
                    )}

                    <button
                        onClick={() => refreshSession()}
                        disabled={isLoading || busy}
                        className={`${buttonClass} mt-5`}
                    >

                        <RefreshCw
                            size={17}
                            className={isLoading ? "animate-spin" : ""}
                        />

                        {isLoading
                            ? "Checking Session..."
                            : "Check Session"}

                    </button>

                </section>


                {/* NAVIGATION */}

                <Link
                    to={isAuthenticated ? "/dashboard" : "/login"}
                    className="flex items-center justify-center gap-2 rounded-xl border border-brand-700 bg-white px-4 py-3 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50"
                >

                    {isAuthenticated
                        ? <LayoutDashboard size={18} />
                        : <LogIn size={18} />
                    }

                    {isAuthenticated
                        ? "Open Dashboard"
                        : "Administrator Login"}

                </Link>


                <footer className="pt-6 text-center text-xs text-slate-500">
                    Hatch_Tracker v0.1.0
                </footer>

            </div>

        </main>
    );
}
