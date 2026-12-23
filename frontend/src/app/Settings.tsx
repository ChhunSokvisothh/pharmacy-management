import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest, errorMessage } from "../services/api";
import { canManage, useSettings } from "../lib/data";
import type { PharmacySettings, User } from "../lib/data";
import { Alert, Field, PageHeader } from "../components/ui";

export default function SettingsPage({ user }: { user: User }) {
  const settings = useSettings();
  return <div className="max-w-3xl space-y-4">
    <PageHeader title="Settings" note={`Signed in as ${user.display_name}`} />
    {settings.error && <Alert>{errorMessage(settings.error)}</Alert>}
    {settings.isPending && <p className="p-10 text-center text-muted">Loading…</p>}
    {settings.data && <SettingsForm initial={settings.data} editable={canManage(user)} />}
  </div>;
}

function SettingsForm({ initial, editable }: { initial: PharmacySettings; editable: boolean }) {
  const client = useQueryClient();
  const [form, setForm] = useState(initial);
  const set = <K extends keyof PharmacySettings>(key: K, value: PharmacySettings[K]) => setForm(f => ({ ...f, [key]: value }));
  const save = useMutation({
    mutationFn: () => apiRequest<PharmacySettings>("settings/pharmacy/", { method: "PATCH", body: form }),
    onSuccess: saved => { client.setQueryData(["settings"], saved); setForm(saved); return client.invalidateQueries({ queryKey: ["report"] }); },
  });
  const text = (key: "pharmacy_name" | "phone" | "email" | "address" | "receipt_header" | "receipt_footer", label: string, maxLength: number, type = "text") =>
    <Field label={label}><input className="input" type={type} maxLength={maxLength} required={key === "pharmacy_name"} value={form[key]} onChange={e => set(key, e.target.value)} /></Field>;
  const submit = (event: FormEvent) => { event.preventDefault(); save.mutate(); };

  return <form onSubmit={submit} className="space-y-4">
    {!editable && <Alert>Only managers can change these settings.</Alert>}
    <fieldset disabled={!editable} className="space-y-4">
      <section className="panel grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Pharmacy and receipt</h2>
        {text("pharmacy_name", "Pharmacy name", 180)}{text("phone", "Phone", 40)}{text("email", "Email", 254, "email")}{text("address", "Address", 300)}
        {text("receipt_header", "Receipt heading", 180)}{text("receipt_footer", "Receipt footer", 500)}
      </section>
      <section className="panel grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Selling and stock</h2>
        <Field label="Default currency"><select className="input" value={form.default_currency} onChange={e => set("default_currency", e.target.value as "USD" | "KHR")}><option>USD</option><option>KHR</option></select></Field>
        <Field label="KHR per USD" hint="Used as the default for purchases"><input className="input" type="number" min="1" step="0.01" required value={form.khr_per_usd} onChange={e => set("khr_per_usd", e.target.value)} /></Field>
        <Field label="Round riel totals to"><select className="input" value={form.khr_rounding_increment} onChange={e => set("khr_rounding_increment", Number(e.target.value))}>{[1, 10, 100, 500, 1000].map(n => <option key={n} value={n}>{n} riel</option>)}</select></Field>
        <Field label="Default low stock alert"><input className="input" type="number" min="0" step="0.01" required value={form.low_stock_default} onChange={e => set("low_stock_default", e.target.value)} /></Field>
        <Field label="Expiry warning (days)"><input className="input" type="number" min="0" max="3650" required value={form.expiry_warning_days} onChange={e => set("expiry_warning_days", Number(e.target.value))} /></Field>
      </section>
    </fieldset>
    {save.error && <Alert>{errorMessage(save.error)}</Alert>}
    {save.isSuccess && <Alert tone="success">Settings saved.</Alert>}
    {editable && <button className="btn-primary" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save settings"}</button>}
  </form>;
}
