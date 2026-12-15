import PageBoundary from "./components/ui/PageBoundary";

import {
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import PublicHomePage from "./pages/PublicHomePage";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import BusinessPage from "./pages/BusinessPage";
import PaymentHistoryPage from "./pages/PaymentHistoryPage";
import FinancePage from "./pages/FinancePage";
import BatchRegisterPage from "./pages/BatchRegisterPage";
import ManageAdminsPage from "./pages/ManageAdminsPage";
import ProfilePage from "./pages/ProfilePage";

import ProtectedRoute from "./routes/ProtectedRoute";
import OwnerRoute from "./routes/OwnerRoute";
import PublicRoute from "./routes/PublicRoute";

import AdminLayout from "./layouts/AdminLayout";


export default function App() {

    return (

        <PageBoundary><Routes>

            {/* Public home */}

            <Route
                path="/"
                element={<PublicHomePage />}
            />


            {/* Guest-only login popup */}

            <Route element={<PublicRoute />}>

                <Route
                    path="/login"
                    element={
                        <>
                            <PublicHomePage />

                            <LoginPage />
                        </>
                    }
                />

            </Route>


            {/* Protected administrator routes */}

            <Route element={<ProtectedRoute />}>

                <Route element={<AdminLayout />}>

                    <Route
                        path="/dashboard"
                        element={<DashboardPage />}
                    />

                    <Route path="/profile/admins" element={<ManageAdminsPage />} />
                    <Route path="/profile/batches" element={<BatchRegisterPage />} />
                    <Route element={<OwnerRoute />}>
                        <Route path="/finance" element={<FinancePage />} />
                        <Route path="/profile/payments" element={<PaymentHistoryPage />} />
                    </Route>
                    <Route path="/customers/new" element={<BusinessPage key="new" register />} />
                    <Route path="/customers" element={<BusinessPage key="manage" />} />
                    <Route path="/customers/:customerId/batches/:batchId" element={<BusinessPage key="batch-detail" />} />
                    <Route path="/customers/:customerId" element={<BusinessPage key="detail" />} />
                    <Route
                        path="/profile"
                        element={<ProfilePage />}
                    />

                </Route>

            </Route>


            {/* Unknown routes */}

            <Route
                path="*"
                element={<Navigate to="/" replace />}
            />

        </Routes></PageBoundary>
    );
}
