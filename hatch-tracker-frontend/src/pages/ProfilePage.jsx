import {BackupPanel} from "../components/UpgradeForms";
import NotificationSettings from "../components/NotificationSettings";
import InstallApp from "../components/InstallApp";

import { useState } from "react";
import { Link } from "react-router-dom";

import {
    UserRound,
    ArrowLeft,
    Phone,
    ShieldCheck,
    UserPlus,
    Users,
    Layers,
    LockKeyhole,
    LogOut,
    LoaderCircle
} from "lucide-react";

import { PaymentSummaryCard } from "./PaymentHistoryPage";
import useAuth from "../hooks/useAuth";

import Card from "../components/ui/Card";
import Alert from "../components/ui/Alert";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";

import ProfileMenuItem from "../components/ProfileMenuItem";
import ChangePasswordModal from "../components/auth/ChangePasswordModal";


export default function ProfilePage() {

    const {
        admin,
        busy,
        logout
    } = useAuth();


    // State declarations

    const [logoutError, setLogoutError] =
        useState("");

    const [showLogoutConfirmation, setShowLogoutConfirmation] =
        useState(false);

    const [showChangePassword, setShowChangePassword] =
        useState(false);


    // Open sign-out modal

    function openLogoutModal() {

        setLogoutError("");
        setShowLogoutConfirmation(true);
    }


    // Close sign-out modal

    function closeLogoutModal() {

        if (busy) {
            return;
        }

        setLogoutError("");
        setShowLogoutConfirmation(false);
    }


    // Handle administrator logout

    async function handleLogout() {

        if (busy) {
            return;
        }

        setLogoutError("");

        try {

            await logout();

        } catch (error) {

            setLogoutError(
                error.message || "Unable to sign out."
            );
        }
    }


    return (

        <div className="mx-auto max-w-xl space-y-4 profile-page">

            {/* Page heading */}

            <div className="flex items-center gap-3">

                <Link
                    to="/dashboard"
                    aria-label="Back to dashboard"
                    className="flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                >

                    <ArrowLeft size={21} />

                </Link>

                <h2 className="text-2xl font-bold">

                    My Profile

                </h2>

            </div>


            {/* Administrator information */}

            <section className="profile-identity rounded-2xl bg-brand-900 p-4 text-white sm:p-5">
                <div className="flex items-center gap-3">
                    <div className="profile-avatar flex size-14 shrink-0 items-center justify-center rounded-full bg-white/15 border border-white/25"><UserRound size={30}/></div>
                    <div className="min-w-0 flex-1">
                        <h3 className="text-xl font-bold break-words">{admin?.name || "Administrator"}</h3>
                        <p className="text-sm text-brand-100">{admin?.role === "OWNER" ? "Owner" : "Administrator"}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-brand-100"><Phone size={14}/>{admin?.mobileNumber ? `+91 ${admin.mobileNumber}` : "Mobile number unavailable"}</p>
                    </div>
                    <ShieldCheck size={23} className="shrink-0 text-brand-200" aria-label={admin?.role || "ADMIN"}/>
                </div>
            </section>

            {admin?.role==="OWNER"&&<PaymentSummaryCard />}
            <NotificationSettings adminId={admin?.id} />
            <Card className="p-4 space-y-2">
                <h3 className="font-bold">Install Hatch Tracker</h3>
                <InstallApp profile />
            </Card>

            {/* Business management */}

            <section className="space-y-3">

                <h3 className="px-1 text-sm font-bold uppercase tracking-wide text-slate-500">

                    Business

                </h3>

                <Card className="profile-menu p-1">

                    <div className="divide-y divide-slate-100">

                        <ProfileMenuItem
                            icon={UserPlus}
                            title="Add New Customer & Batch"
                            to="/customers/new"
                        />

                        <ProfileMenuItem icon={Layers} title="Batch register" to="/profile/batches" />
                        <ProfileMenuItem
                            icon={Users}
                            title="Manage Customers"
                            to="/customers"
                        />

                    </div>

                </Card>

            </section>


            {/* Account and security */}

            <section className="space-y-3">

                <h3 className="px-1 text-sm font-bold uppercase tracking-wide text-slate-500">

                    Account & Security

                </h3>

                <Card className="profile-menu p-1">

                    <div className="divide-y divide-slate-100">

                        {admin?.role === "OWNER" && <ProfileMenuItem icon={ShieldCheck} title="Manage Admins" to="/profile/admins" />}{admin?.role === "OWNER" && <BackupPanel/>}

                        <ProfileMenuItem
                            icon={LockKeyhole}
                            title="Change Password"
                            disabled={busy}
                            onClick={() =>
                                setShowChangePassword(true)
                            }
                        />

                        <ProfileMenuItem
                            icon={LogOut}
                            title="Sign Out"
                            danger
                            disabled={busy}
                            onClick={openLogoutModal}
                        />

                    </div>

                </Card>

            </section>


            {/* Sign-out confirmation popup */}

            <Modal
                open={showLogoutConfirmation}
                onClose={closeLogoutModal}
                title="Confirm Sign Out"
                closeDisabled={busy}
                maxWidth="max-w-sm"
            >

                <div className="text-center">

                    <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-full bg-red-100">

                        <LogOut
                            size={24}
                            className="text-red-600"
                        />

                    </div>

                    <h3 className="text-lg font-bold">

                        Sign out of Hatch_Tracker?

                    </h3>

                    <p className="mt-3 text-sm leading-relaxed text-slate-500">

                        You are about to sign out of
                        Hatch_Tracker. You will need to
                        sign in again to manage your incubator.

                    </p>

                </div>


                {/* Logout error */}

                {logoutError && (

                    <div className="mt-4">

                        <Alert variant="error">

                            {logoutError}

                        </Alert>

                    </div>

                )}


                {/* Logout action buttons */}

                <div className="mt-6 grid grid-cols-2 gap-3">

                    <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={closeLogoutModal}
                    >

                        Cancel

                    </Button>

                    <Button
                        variant="danger"
                        disabled={busy}
                        onClick={handleLogout}
                    >

                        {busy ? (

                            <>
                                <LoaderCircle
                                    size={18}
                                    className="animate-spin"
                                />

                                Signing out...
                            </>

                        ) : (

                            <>
                                <LogOut size={18} />

                                Sign Out
                            </>

                        )}

                    </Button>

                </div>

            </Modal>


            {/* Change password popup */}

            {showChangePassword && (

                <ChangePasswordModal
                    onClose={() =>
                        setShowChangePassword(false)
                    }
                />

            )}

        </div>
    );
}
