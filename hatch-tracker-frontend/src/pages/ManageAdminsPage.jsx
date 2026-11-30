import BackLink from "../components/BackLink";
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck, UserPlus, UserRound, Pencil, KeyRound, RefreshCw } from "lucide-react";
import useAuth from "../hooks/useAuth";
import { apiGet } from "../services/api";
import { csrfPost, csrfPut } from "../services/csrfService";
import Modal from "../components/ui/Modal";

const base="/admins";
const button="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50";
const primary="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50";
const field="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 focus:outline-emerald-600";
export default function ManageAdminsPage(){
 const {admin}=useAuth();
 const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [modal,setModal]=useState(null),[form,setForm]=useState({}),[busy,setBusy]=useState(false),[formError,setFormError]=useState("");
 async function load(){setLoading(true);setError("");try{setRows(await apiGet(base));}catch(e){setError(e.message);}finally{setLoading(false);}}
 useEffect(()=>{if(admin?.role==="OWNER"){let active=true;apiGet(base).then(v=>{if(active)setRows(v);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};}},[admin?.role]);
 if(admin?.role!=="OWNER")return <Navigate to="/profile" replace/>;
 function open(mode,row){setForm({name:row?.name||"",mobileNumber:row?.mobileNumber||"",password:"",confirmPassword:""});setFormError("");setModal({mode,row});}
 function change(key,value){setForm(v=>({...v,[key]:value}));}
 async function save(e){e.preventDefault();if(busy)return;setBusy(true);setFormError("");try{
 const {mode,row}=modal;const details={name:form.name.trim(),mobileNumber:form.mobileNumber.trim()};const passwords={password:form.password,confirmPassword:form.confirmPassword};
 if(mode==="create"||mode==="password"){if([...form.password].length<12||new TextEncoder().encode(form.password).length>72)throw new Error("Use at least 12 characters and at most 72 UTF-8 bytes.");if(form.password!==form.confirmPassword)throw new Error("Passwords do not match.");}
 if(mode==="create")await csrfPost(base,{...details,...passwords});
 if(mode==="edit")await csrfPut(`${base}/${row.id}`,details);
 if(mode==="password")await csrfPut(`${base}/${row.id}/password`,passwords);
 if(mode==="status")await csrfPut(`${base}/${row.id}/status`,{enabled:!row.enabled});
 setModal(null);setForm({});await load();
 }catch(e){setFormError(e.message||"Unable to save account.");}finally{setBusy(false);}}
 return <main className="mx-auto max-w-4xl space-y-5 pb-8">
 <BackLink fallback="/profile" className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700"><ArrowLeft size={18}/> Profile</BackLink>
 <header className="rounded-2xl bg-emerald-900 p-5 text-white sm:p-7"><div className="flex items-center gap-3"><ShieldCheck size={32}/><div><h1 className="text-2xl font-bold">Manage admins</h1><p className="text-sm text-emerald-100">Control access to your shared business.</p></div></div></header>
 <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold">Accounts · {rows.length}</h2><div className="flex gap-2"><button className={button} onClick={load} disabled={loading} aria-label="Refresh accounts"><RefreshCw size={18}/></button><button className={primary} onClick={()=>open("create")}><UserPlus size={18}/> Add admin</button></div></div>
 {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}
 {loading?<p role="status">Loading accounts…</p>:rows.map(row=><article key={row.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center gap-3"><div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">{row.role==="OWNER"?<ShieldCheck/>:<UserRound/>}</div><div className="min-w-0 flex-1"><h3 className="break-words font-bold">{row.name}</h3><p className="text-sm text-slate-600">+91 {row.mobileNumber} · {row.role}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${row.enabled?"bg-emerald-100 text-emerald-800":"bg-slate-100 text-slate-600"}`}>{row.enabled?"Active":"Disabled"}</span></div>{row.role==="OWNER"?<p className="border-t border-slate-100 pt-3 text-sm text-slate-500">Protected owner account. Change your password in Profile.</p>:<div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3"><button className={button} onClick={()=>open("edit",row)}><Pencil size={16}/> Edit</button><button className={button} onClick={()=>open("password",row)}><KeyRound size={16}/> Reset password</button><button className={`${button} ${row.enabled?"text-red-700":"text-emerald-700"}`} onClick={()=>open("status",row)}>{row.enabled?"Disable":"Enable"}</button></div>}</article>)}
 {modal&&<Modal open onClose={()=>{if(!busy){setModal(null);setForm({});}}} closeDisabled={busy} title={{create:"Create admin",edit:"Edit admin",password:"Reset password",status:modal.row?.enabled?"Disable admin":"Enable admin"}[modal.mode]}><form onSubmit={save} className="space-y-4">
 {formError&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">{formError}</p>}
 {["create","edit"].includes(modal.mode)&&<><label className="block text-sm font-semibold">Full name<input className={field} required maxLength={100} value={form.name} onChange={e=>change("name",e.target.value)}/></label><label className="block text-sm font-semibold">Mobile number<input className={field} required inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} value={form.mobileNumber} onChange={e=>change("mobileNumber",e.target.value)}/></label></>}
 {["create","password"].includes(modal.mode)&&<><label className="block text-sm font-semibold">New password<input className={field} required type="password" autoComplete="new-password" minLength={12} value={form.password} onChange={e=>change("password",e.target.value)}/></label><label className="block text-sm font-semibold">Confirm password<input className={field} required type="password" autoComplete="new-password" value={form.confirmPassword} onChange={e=>change("confirmPassword",e.target.value)}/></label><p className="text-xs text-slate-500">Minimum 12 characters, maximum 72 UTF-8 bytes. Share securely.</p></>}
 {modal.mode==="status"&&<p>{modal.row.enabled?"Disable access for":"Restore access for"} <strong>{modal.row.name}</strong>? Existing business records will remain.</p>}
 {modal.mode==="password"&&<p className="text-sm text-slate-600">Existing sessions will be invalidated on their next protected request.</p>}
 <div className="flex justify-end gap-2"><button type="button" className={button} disabled={busy} onClick={()=>{setModal(null);setForm({});}}>Cancel</button><button className={primary} disabled={busy} type="submit">{busy?"Saving…":"Confirm & save"}</button></div></form></Modal>}
 </main>;
}
