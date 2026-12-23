import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { ArrowDownToLine, BarChart3, LayoutDashboard, LogOut, Package, Settings, ShoppingCart, Store } from "lucide-react";
import { apiRequest, errorMessage } from "../services/api";
import { canManage } from "../lib/data";
import type { User } from "../lib/data";
import { Alert, Field } from "../components/ui";
import Overview from "./Overview";
import Pos from "./Pos";
import Inventory from "./Inventory";
import Purchases from "./Purchases";
import Reports from "./Reports";
import SettingsPage from "./Settings";

function LoginScreen({ expired, onLogin }: { expired: boolean; onLogin: (user: User) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError("");
    try { onLogin(await apiRequest<User>("auth/login/", { method: "POST", body: { username, password } })); }
    catch (err) { setError(errorMessage(err, "Unable to sign in.")); }
    finally { setBusy(false); }
  };
  return <main className="flex min-h-dvh items-center justify-center px-4 py-10">
    <form onSubmit={submit} className="panel w-full max-w-sm space-y-4 p-6">
      <div className="flex flex-col items-center text-center"><img src="/assets/clement-aosot-pharmacy.webp" alt="Clément AOSOT Pharmacy" className="mb-3 h-44 w-44 rounded-xl object-contain" /><h1 className="text-lg font-semibold tracking-wide text-ink">CLÉMENT AOSOT PHARMACY</h1><p className="mt-1 text-sm text-muted">Pharmacy management</p></div>
      {expired && !error && <Alert>Your session ended. Sign in again to continue.</Alert>}
      {error && <Alert>{error}</Alert>}
      <Field label="Username"><input className="input" autoComplete="username" autoCapitalize="none" required value={username} onChange={e => setUsername(e.target.value)} /></Field>
      <Field label="Password"><input className="input" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></Field>
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  </main>;
}

export default function App() {
  const client = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [expired, setExpired] = useState(false);
  const session = useQuery({ queryKey: ["session"], queryFn: () => apiRequest<User>("auth/session/"), retry: false, staleTime: Infinity });

  useEffect(() => { if (session.data) setUser(session.data); }, [session.data]);
  useEffect(() => {
    const onExpired = () => setUser(current => { if (current) setExpired(true); return null; });
    window.addEventListener("session-expired", onExpired);
    return () => window.removeEventListener("session-expired", onExpired);
  }, []);

  const signOut = async () => {
    try { await apiRequest("auth/session/", { method: "DELETE" }); }
    catch { window.alert("Could not sign out. Check the connection and try again."); return; }
    sessionStorage.clear(); client.clear(); setUser(null); setExpired(false);
  };

  if (session.isPending) return <p className="p-10 text-center text-muted">Loading…</p>;
  if (!user) return <LoginScreen expired={expired} onLogin={next => { client.clear(); setExpired(false); setUser(next); }} />;

  const manager = canManage(user);
  const links = [
    { to: "/", label: "Overview", icon: LayoutDashboard },
    { to: "/pos", label: "Sell", icon: ShoppingCart },
    { to: "/inventory", label: "Inventory", icon: Package },
    ...(manager ? [{ to: "/purchases", label: "Purchases", icon: ArrowDownToLine }, { to: "/reports", label: "Reports", icon: BarChart3 }] : []),
    { to: "/settings", label: "Settings", icon: Settings },
  ];

  return <div className="min-h-dvh md:pl-24 xl:pl-56">
    <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-24 md:flex-col md:gap-1 md:border-r md:border-t-0 md:p-2 xl:w-56 xl:p-3">
      <div className="hidden items-center gap-3 border-b border-line px-2 pb-4 pt-2 md:flex xl:px-1">
        <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg"><img src="/assets/clement-aosot-pharmacy.webp" alt="" className="h-full w-full scale-[1.8] object-cover object-[center_28%]" /></span>
        <div className="hidden min-w-0 xl:block"><p className="truncate text-[11px] font-bold tracking-wide text-ink">CLÉMENT AOSOT</p><p className="text-[10px] tracking-[0.16em] text-brand-700">PHARMACY</p></div>
      </div>
      {links.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === "/"}
        className={({ isActive }) => `flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-[11px] md:flex-none md:text-xs xl:min-h-11 xl:flex-row xl:justify-start xl:gap-3 xl:px-3 xl:text-sm ${isActive ? "bg-brand-50 font-semibold text-brand-800" : "text-muted hover:bg-canvas"}`}>
        <Icon size={20} />{label}
      </NavLink>)}
      <button onClick={() => void signOut()} className="mt-auto hidden min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-xs text-muted hover:bg-canvas md:flex xl:min-h-11 xl:flex-row xl:justify-start xl:gap-3 xl:px-3 xl:text-sm"><LogOut size={20} />Sign out</button>
    </nav>
    <button onClick={() => void signOut()} className="no-print absolute right-3 top-3 btn-icon md:hidden" aria-label="Sign out"><LogOut size={20} /></button>
    <main className="mx-auto max-w-[1400px] px-4 pb-28 pt-16 md:p-6 xl:p-8">
      <Routes>
        <Route path="/" element={<Overview user={user} />} />
        <Route path="/pos" element={<Pos />} />
        <Route path="/inventory" element={<Inventory manager={manager} />} />
        {manager && <Route path="/purchases" element={<Purchases />} />}
        {manager && <Route path="/reports" element={<Reports />} />}
        <Route path="/settings" element={<SettingsPage user={user} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </main>
  </div>;
}
