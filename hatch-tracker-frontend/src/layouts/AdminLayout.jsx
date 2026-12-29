import {useEffect} from "react";
import useAuth from "../hooks/useAuth";
import {connectPush} from "../services/pushAccount";

import { Link, Outlet, NavLink, useLocation } from "react-router-dom";

import {
    LayoutDashboard, Users, Globe, Wallet,
    UserRound
} from "lucide-react";


export default function AdminLayout() {

    const location=useLocation();
    const {admin}=useAuth();
    useEffect(()=>{const ctl=new AbortController();const connect=()=>{if(admin?.id&&!ctl.signal.aborted)connectPush(ctl.signal).catch(()=>{});};connect();navigator.serviceWorker?.addEventListener("controllerchange",connect);return()=>{ctl.abort();navigator.serviceWorker?.removeEventListener("controllerchange",connect);};},[admin?.id]);
    return (

        <div className="admin-shell min-h-dvh bg-slate-50">

            {/* Common administrator header */}

            <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">

                <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5">

                    <Link
                        to="/dashboard"
                        className="flex min-w-0 items-center gap-2"
                    >

                        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-100">

                            <img data-launch-logo="" src="/logo.png" alt="" width={44} height={44} className="size-11 rounded-xl object-contain" />

                        </div>

                        <div>

                            <h1 className="font-bold text-brand-800 whitespace-nowrap sm:text-xl">
                                Hatch_Tracker
                            </h1>

                            <p className="text-xs text-slate-500">
                                Incubator Management
                            </p>

                        </div>

                    </Link>


                    {admin?.role==="OWNER"&&<Link to="/finance" className="glass-action desktop-customer-view">Finance</Link>}
                    <Link to="/" className="glass-action desktop-customer-view">Customer view</Link>
                    {/* Profile button */}

                    <Link
                        to="/profile"
                        aria-label="Open administrator profile"
                        title="My Profile"
                        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700 transition-colors hover:bg-brand-200 focus-visible:outline-2 focus-visible:outline-brand-600"
                    >

                        <UserRound size={23} />

                    </Link>

                </div>

            </header>


            {/* Current administrator page */}

            <main className="mx-auto max-w-6xl px-4 py-4 sm:py-6">

                <div key={location.pathname} className="page-enter"><Outlet /></div>

            </main>


            <nav className="mobile-dock" style={{gridTemplateColumns:admin?.role==="OWNER"?"repeat(5,minmax(0,1fr))":"repeat(4,minmax(0,1fr))"}} aria-label="Mobile navigation">{[["/",Globe,"Customer view"],["/dashboard",LayoutDashboard,"Home"],["/customers",Users,"Customers"],["/finance",Wallet,"Finance"],["/profile",UserRound,"Profile"]].filter(([to])=>to!=="/finance"||admin?.role==="OWNER").map(([to,Icon,label])=><NavLink end={to==="/dashboard"||to==="/"} key={to} to={to} className={({isActive})=>isActive?"dock-active":""}><Icon size={22}/><span>{label}</span></NavLink>)}</nav>
            {/* Common footer */}

            <footer className="px-4 py-6 text-center text-xs text-slate-500">

                Hatch_Tracker v1.2.1

            </footer>

        </div>
    );
}
