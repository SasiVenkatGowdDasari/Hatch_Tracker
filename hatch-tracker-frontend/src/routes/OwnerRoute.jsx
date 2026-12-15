import {Navigate,Outlet} from "react-router-dom";
import useAuth from "../hooks/useAuth";
export default function OwnerRoute(){
    const {admin}=useAuth();
    return admin?.role==="OWNER"?<Outlet/>:<Navigate to="/dashboard" replace/>;
}
