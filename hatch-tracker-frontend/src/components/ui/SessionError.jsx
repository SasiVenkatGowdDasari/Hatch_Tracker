import {
    ShieldAlert,
    RefreshCw,
    ArrowLeft
} from "lucide-react";

import { Link } from "react-router-dom";

import useAuth from "../../hooks/useAuth";

import Button from "./Button";
import Card from "./Card";
import Alert from "./Alert";

export default function SessionError() {

    const {
        error,
        busy,
        isLoading,
        refreshSession
    } = useAuth();

    return (
        <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-10">

            <div className="w-full max-w-md">

                <Card>

                    <div className="mb-5 text-center">

                        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-red-100">

                            <ShieldAlert
                                size={32}
                                className="text-red-600"
                            />

                        </div>

                        <h1 className="text-xl font-bold">
                            Session Verification Failed
                        </h1>

                        <p className="mt-2 text-sm text-slate-500">
                            We could not verify your session.
                        </p>

                    </div>

                    <Alert variant="error">
                        {error || "Unable to connect to the server."}
                    </Alert>

                    <Button
                        onClick={() => refreshSession()}
                        disabled={busy || isLoading}
                        className="mt-5 w-full"
                    >
                        <RefreshCw size={18} />

                        Retry Connection
                    </Button>

                    <Link
                        to="/"
                        className="mt-5 flex items-center justify-center gap-2 text-sm text-slate-600 hover:text-brand-700"
                    >
                        <ArrowLeft size={17} />

                        Back to Home
                    </Link>

                </Card>

            </div>

        </main>
    );
}