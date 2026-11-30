import { Navigate, Outlet } from "react-router-dom";

import useAuth from "../hooks/useAuth";

import LoadingScreen from "../components/ui/LoadingScreen";
import SessionError from "../components/ui/SessionError";

export default function ProtectedRoute() {

    const {
        status,
        isLoading,
        isAuthenticated
    } = useAuth();


    if (isLoading) {

        return (
            <LoadingScreen
                message="Verifying your session..."
            />
        );
    }


    if (status === "error") {

        return <SessionError />;
    }


    if (!isAuthenticated) {

        return (
            <Navigate
                to="/login"
                replace
            />
        );
    }


    return <Outlet />;
}