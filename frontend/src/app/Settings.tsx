import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { AlertCircle, Check, RefreshCw, Save, Store, ReceiptText, SlidersHorizontal, UserRound } from "lucide-react";
import { apiRequest, ApiError } from "../services/api";

type PharmacySettingsData = {
  pharmacy_name: string;
  phone: string;
  email: string;
  address: string;
  default_currency: "USD" | "KHR";
  khr_per_usd: string;
  khr_rounding_increment: number;
  low_stock_default: string;
  expiry_warning_days: number;
  language: "en" | "km";
  receipt_header: string;
  receipt_footer: string;
  updated_at: string;
};

const defaults: PharmacySettingsData = {
  pharmacy_name: "My Pharmacy", phone: "", email: "", address: "",
  default_currency: "USD", khr_per_usd: "4100.00", khr_rounding_increment: 100,
  low_stock_default: "5.00", expiry_warning_days: 90, language: "en",
  receipt_header: "", receipt_footer: "", updated_at: "",
};

type Props = { user: { username: string; display_name: string; groups: string[]; is_superuser: boolean } };

export default function SettingsPage({ user }: Props) {
  const [form, setForm] = useState<PharmacySettingsData>(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setForm(await apiRequest<PharmacySettingsData>("settings/pharmacy/")); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not load pharmacy settings."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const update = <K extends keyof PharmacySettingsData>(key: K, value: PharmacySettingsData[K]) =>
    setForm(current => ({ ...current, [key]: value }));

  const save = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const saved = await apiRequest<PharmacySettingsData>("settings/pharmacy/", { method: "PATCH", body: {
        pharmacy_name: form.pharmacy_name.trim(), phone: form.phone.trim(), email: form.email.trim(),
        address: form.address.trim(), default_currency: form.default_currency,
        khr_per_usd: form.khr_per_usd, khr_rounding_increment: form.khr_rounding_increment,
        low_stock_default: form.low_stock_default, expiry_warning_days: form.expiry_warning_days,
        language: form.language, receipt_header: form.receipt_header.trim(), receipt_footer: form.receipt_footer.trim(),
      }});
      setForm(saved); setNotice("Settings saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : "Could not save settings.");
    } finally { setSaving(false); }
  };

  const canEdit = user.is_superuser || user.groups.some(group => ["Administrator", "Manager"].includes(group));

  if (loading) return <div className="py-16 text-center text-sm text-muted">Loading settings…</div>;

  return <div className="max-w-4xl space-y-6">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-sm text-muted">Configuration</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Settings</h1><p className="mt-1 text-sm text-muted">Manage pharmacy details and operational defaults.</p></div>
      <button type="button" onClick={() => void load()} className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-line px-3 text-sm text-muted hover:bg-white"><RefreshCw size={15}/>Refresh</button>
    </div>
    {error && <div role="alert" className="flex gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"><AlertCircle size={16}/>{error}</div>}
    {notice && <div role="status" className="flex items-center gap-2 text-sm text-brand-800"><Check size={16}/>{notice}</div>}
    {!canEdit && <div className="rounded-lg border border-line bg-white px-4 py-3 text-sm text-muted">You can view pharmacy settings, but only Managers and Administrators can change them.</div>}
    <form onSubmit={save} className="space-y-5">
      <section className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="flex items-center gap-3 border-b border-line px-5 py-4"><Store size={18} className="text-muted"/><div><h2 className="text-sm font-semibold text-ink">Pharmacy information</h2><p className="mt-0.5 text-xs text-muted">Shown on receipts and business documents.</p></div></div>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <label className="sm:col-span-2"><span className="mb-1.5 block text-xs font-medium text-ink">Pharmacy name *</span><input required maxLength={180} disabled={!canEdit} value={form.pharmacy_name} onChange={e=>update("pharmacy_name",e.target.value)} className="h-10 w-full rounded-lg border-line text-sm disabled:bg-canvas"/></label>
          <label><span className="mb-1.5 block text-xs font-medium text-ink">Phone</span><input maxLength={40} disabled={!canEdit} value={form.phone} onChange={e=>update("phone",e.target.value)} className="h-10 w-full rounded-lg border-line text-sm disabled:bg-canvas"/></label>
          <label><span className="mb-1.5 block text-xs font-medium text-ink">Email</span><input type="email" disabled={!canEdit} value={form.email} onChange={e=>update("email",e.target.value)} className="h-10 w-full rounded-lg border-line text-sm disabled:bg-canvas"/></label>
          <label className="sm:col-span-2"><span className="mb-1.5 block text-xs font-medium text-ink">Address</span><textarea rows={2} disabled={!canEdit} value={form.address} onChange={e=>update("address",e.target.value)} className="w-full rounded-lg border-line text-sm disabled:bg-canvas"/></label>
        </div>
      </section>
      <section className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="flex items-center gap-3 border-b border-line px-5 py-4"><SlidersHorizontal size={18} className="text-muted"/><div><h2 className="text-sm font-semibold text-ink">Sales and inventory defaults</h2><p className="mt-0.5 text-xs text-muted">Defaults used when recording daily activity.</p></div></div>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <label><span className="mb-1.5 block text-xs font-medium text-ink">Default sales currency</span><select disabled={!canEdit} value={form.default_currency} onChange={e=>update("default_currency",e.target.value as "USD"|"KHR")} className="h-10 w-full rounded-lg border-line text-sm disabled:bg-canvas"><option value="USD">US Dollar (USD)</option><option value="KHR">Cambodian Riel (KHR)</option></select></label>
          <label><span className="mb-1.5 block text-xs font-medium text-ink">KHR per 1 USD</span><input type="number" min="1" step="0.01" required disabled={!canEdit} value={form.khr_per_usd} onChange={e=>update("khr_per_usd",e.target.value)} className="h-10 w-full rounded-lg border-line text-sm disabled:bg-canvas"/></label>
          <label><span className="mb-1.5 block text-xs font-medium text-ink">KHR rounding increment</span><select disabled={!canEdit} value={form.khr_rounding_increment} onChange={e=>update("khr_rounding_increment",Number(e.target.value))} className="h-10 w-full rounded-lg border-line text-sm disabled:bg-canvas"><option value={1}>1 riel</option><option value={10}>10 riel</option><option value={100}>100 riel</option><option value={500}>500 riel</option><option value={1000}>1,000 riel</option></select></label>
          <label><span className="mb-1.5 block text-xs font-medium text-ink">Default low-stock threshold</span><input type="number" min="0" step="0.01" required disabled={!canEdit} value={form.low_stock_default} onChange={e=>update("low_stock_default",e.target.value)} className="h-10 w-full rounded-lg border-line text-sm disabled:bg-canvas"/></label>
          <label><span className="mb-1.5 block text-xs font-medium text-ink">Expiry warning (days)</span><input type="number" min="0" max="3650" required disabled={!canEdit} value={form.expiry_warning_days} onChange={e=>update("expiry_warning_days",Number(e.target.value))} className="h-10 w-full rounded-lg border-line text-sm disabled:bg-canvas"/></label>
          <label><span className="mb-1.5 block text-xs font-medium text-ink">Interface language</span><select disabled={!canEdit} value={form.language} onChange={e=>update("language",e.target.value as "en"|"km")} className="h-10 w-full rounded-lg border-line text-sm disabled:bg-canvas"><option value="en">English</option><option value="km">Khmer</option></select><span className="mt-1 block text-xs text-muted">Language preference is saved; Khmer translations will be connected in the localization pass.</span></label>
        </div>
      </section>
      <section className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="flex items-center gap-3 border-b border-line px-5 py-4"><ReceiptText size={18} className="text-muted"/><div><h2 className="text-sm font-semibold text-ink">Receipt layout</h2><p className="mt-0.5 text-xs text-muted">Optional text printed on receipts.</p></div></div>
        <div className="space-y-4 p-5">
          <label className="block"><span className="mb-1.5 block text-xs font-medium text-ink">Receipt heading</span><input maxLength={180} disabled={!canEdit} value={form.receipt_header} onChange={e=>update("receipt_header",e.target.value)} className="h-10 w-full rounded-lg border-line text-sm disabled:bg-canvas" placeholder="Thank you for shopping with us"/></label>
          <label className="block"><span className="mb-1.5 block text-xs font-medium text-ink">Receipt footer</span><textarea rows={2} maxLength={500} disabled={!canEdit} value={form.receipt_footer} onChange={e=>update("receipt_footer",e.target.value)} className="w-full rounded-lg border-line text-sm disabled:bg-canvas" placeholder="Thank you. Please come again."/></label>
        </div>
      </section>
      <section className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="flex items-center gap-3 border-b border-line px-5 py-4"><UserRound size={18} className="text-muted"/><div><h2 className="text-sm font-semibold text-ink">Account</h2><p className="mt-0.5 text-xs text-muted">Current signed-in account.</p></div></div>
        <div className="grid gap-3 p-5 text-sm sm:grid-cols-2"><div><p className="text-xs text-muted">Display name</p><p className="mt-1 font-medium text-ink">{user.display_name}</p></div><div><p className="text-xs text-muted">Username</p><p className="mt-1 font-medium text-ink">{user.username}</p></div><div><p className="text-xs text-muted">Access role</p><p className="mt-1 font-medium text-ink">{user.is_superuser ? "Administrator" : user.groups.join(", ") || "Staff"}</p></div></div>
      </section>
      {canEdit && <div className="sticky bottom-3 flex justify-end"><button disabled={saving} className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-700 px-5 text-sm font-semibold text-white shadow-sm hover:bg-brand-800 disabled:opacity-60"><Save size={16}/>{saving ? "Saving…" : "Save settings"}</button></div>}
    </form>
  </div>;
}
