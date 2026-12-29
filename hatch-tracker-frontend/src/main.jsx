import "./pwa/installStore";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import AuthProvider from "./context/AuthProvider";
import App from "./App.jsx";
import LaunchAnimation from "./components/LaunchAnimation";

import "./index.css";

createRoot(document.getElementById("root")).render(

    <StrictMode>

        <BrowserRouter>

            <AuthProvider>

                <App />
                <LaunchAnimation />

            </AuthProvider>

        </BrowserRouter>

    </StrictMode>
);
// Register only in production; avoid stale development assets.
if (import.meta.env.PROD && window.isSecureContext && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(error => console.warn("PWA registration failed", error));
}
