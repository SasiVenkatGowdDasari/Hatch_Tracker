import { LoaderCircle } from "lucide-react";

export default function LoadingScreen({
    message = "Loading..."
}) {
    return (
        <main
            className="flex min-h-dvh items-center justify-center bg-slate-50 px-4"
            role="status"
            aria-live="polite"
        >
            <div className="text-center">

                <LoaderCircle
                    size={44}
                    className="mx-auto animate-spin text-brand-700 motion-reduce:animate-none"
                    aria-hidden="true"
                />

                <p className="mt-4 text-sm font-medium text-slate-600">
                    {message}
                </p>

            </div>
        </main>
    );
}