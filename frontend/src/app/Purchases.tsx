import { Fragment, useState } from "react";
import type { FormEvent } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import { apiRequest, errorMessage } from "../services/api";
import { money, quantity, useProducts, useSettings, useSuppliers } from "../lib/data";
import type { Currency, Supplier } from "../lib/data";
import { Alert, EmptyRow, Field, Modal, PageHeader, Pager } from "../components/ui";

type Item = { id: string; product_name: string; unit: string; quantity: string; unit_cost: string; line_total: string; expiry_date: string | null; batch_number: string };
type Purchase = { id: string; reference: string; supplier_name?: string; invoice_number: string; currency: Currency; exchange_rate_to_usd: string; subtotal: string; notes: string; received_at: string; items: Item[] };
const emptyLine = () => ({ product_id: "", quantity: "", unit_cost: "", expiry_date: "", batch_number: "" });

export default function Purchases() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const search = params.get("q") ?? "";
  const [open, setOpen] = useState<string | null>(null);
  const [receiving, setReceiving] = useState(false);
  const [notice, setNotice] = useState("");
  const purchases = useQuery({
    queryKey: ["purchases", page, search], placeholderData: keepPreviousData,
    queryFn: () => apiRequest<{ count: number; results: Purchase[] }>(`purchases/?page=${page}&search=${encodeURIComponent(search)}`),
  });
  const setParam = (q: string, nextPage: number) => setParams({ ...(q && { q }), ...(nextPage > 1 && { page: String(nextPage) }) }, { replace: true });

  return <div className="space-y-4">
    <PageHeader title="Purchases" note="Receive supplier deliveries into stock.">
      <button className="btn-primary" onClick={() => { setNotice(""); setReceiving(true); }}><Plus size={18} />Receive stock</button>
    </PageHeader>
    {notice && <Alert tone="success">{notice}</Alert>}
    {purchases.error && <Alert>{errorMessage(purchases.error)}</Alert>}
    <section className="panel">
      <div className="border-b border-line p-3"><input className="input max-w-md" value={search} onChange={e => setParam(e.target.value, 1)} placeholder="Search supplier, invoice or product" aria-label="Search purchases" /></div>
      <div className="overflow-x-auto"><table className="table min-w-[600px]">
        <thead><tr><th>Supplier</th><th>Invoice</th><th>Received</th><th className="num">Total</th></tr></thead>
        <tbody>
          {purchases.isPending ? <EmptyRow columns={4}>Loading…</EmptyRow> : !purchases.data?.results.length ? <EmptyRow columns={4}>No purchases found.</EmptyRow>
            : purchases.data.results.map(p => <Fragment key={p.id}>
              <tr>
                <td><button className="flex min-h-11 items-center gap-2 text-left font-medium" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
                  {open === p.id ? <ChevronDown size={18} /> : <ChevronRight size={18} />}<span>{p.supplier_name || "No supplier"}<span className="block text-xs font-normal text-muted">{p.reference}</span></span></button></td>
                <td>{p.invoice_number || "None"}</td>
                <td>{new Date(p.received_at).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "Asia/Phnom_Penh" })}</td>
                <td className="num font-medium">{money(p.subtotal, p.currency)}</td>
              </tr>
              {open === p.id && <tr><td colSpan={4} className="bg-canvas">
                <ul className="divide-y divide-line">{p.items.map(item => <li key={item.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span><span className="font-medium">{item.product_name}</span><span className="block text-muted">{quantity(item.quantity)} {item.unit} at {money(item.unit_cost, p.currency)}{item.batch_number && `, batch ${item.batch_number}`}{item.expiry_date && `, expires ${item.expiry_date}`}</span></span>
                  <span className="tabular-nums">{money(item.line_total, p.currency)}</span></li>)}</ul>
                {p.currency === "KHR" && <p className="mt-2 text-muted">Rate used: {quantity(p.exchange_rate_to_usd)} KHR per USD</p>}
                {p.notes && <p className="mt-2 text-muted">Notes: {p.notes}</p>}
              </td></tr>}
            </Fragment>)}
        </tbody>
      </table></div>
      <div className="flex justify-end border-t border-line px-4 py-3"><Pager page={page} pages={Math.ceil((purchases.data?.count ?? 0) / 30)} onPage={next => setParam(search, next)} /></div>
    </section>
    {receiving && <ReceiveForm onClose={() => setReceiving(false)} onDone={reference => { setReceiving(false); setNotice(`Stock received. Reference ${reference}.`); }} />}
  </div>;
}

function ReceiveForm({ onClose, onDone }: { onClose: () => void; onDone: (reference: string) => void }) {
  const client = useQueryClient();
  const suppliers = useSuppliers();
  const products = useProducts();
  const settings = useSettings();
  const [supplierId, setSupplierId] = useState("");
  const [newSupplier, setNewSupplier] = useState("");
  const [invoice, setInvoice] = useState("");
  const [currencyChoice, setCurrency] = useState<Currency | null>(null);
  const [rateChoice, setRate] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState([emptyLine()]);
  const currency = currencyChoice ?? settings.data?.default_currency ?? "USD";
  const rate = rateChoice ?? settings.data?.khr_per_usd ?? "4100";
  const total = lines.reduce((sum, l) => sum + Number(l.quantity) * Number(l.unit_cost), 0);
  const update = (index: number, patch: Partial<ReturnType<typeof emptyLine>>) => setLines(current => current.map((l, i) => i === index ? { ...l, ...patch } : l));

  const addSupplier = useMutation({
    mutationFn: () => apiRequest<Supplier>("suppliers/", { method: "POST", body: { name: newSupplier.trim() } }),
    onSuccess: async supplier => { await client.invalidateQueries({ queryKey: ["suppliers"] }); setSupplierId(supplier.id); setNewSupplier(""); },
  });
  const receive = useMutation({
    mutationFn: () => apiRequest<Purchase>("purchases/", { method: "POST", body: {
      supplier_id: supplierId || null, invoice_number: invoice, currency, notes,
      exchange_rate_to_usd: currency === "USD" ? "1" : rate,
      items: lines.map(l => ({ ...l, expiry_date: l.expiry_date || null })),
    } }),
    onSuccess: async purchase => {
      await Promise.all(["products", "purchases", "report"].map(key => client.invalidateQueries({ queryKey: [key] })));
      onDone(purchase.reference);
    },
  });
  const submit = (event: FormEvent) => { event.preventDefault(); receive.mutate(); };
  const error = receive.error ?? addSupplier.error;

  return <Modal wide title="Receive stock" note="Saving adds these quantities to stock straight away." onClose={onClose}>
    <form onSubmit={submit}>
      <div className="space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Supplier"><select className="input" value={supplierId} onChange={e => setSupplierId(e.target.value)}><option value="">No supplier</option>{suppliers.data?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="New supplier"><span className="flex gap-2"><input className="input" value={newSupplier} onChange={e => setNewSupplier(e.target.value)} placeholder="Name" /><button type="button" className="btn" disabled={!newSupplier.trim() || addSupplier.isPending} onClick={() => addSupplier.mutate()}>Add</button></span></Field>
          <Field label="Invoice number"><input className="input" value={invoice} onChange={e => setInvoice(e.target.value)} /></Field>
          <div className="flex gap-3">
            <Field label="Currency" className="flex-1"><select className="input" value={currency} onChange={e => setCurrency(e.target.value as Currency)}><option>USD</option><option>KHR</option></select></Field>
            {currency === "KHR" && <Field label="KHR per USD" className="flex-1"><input className="input" type="number" min="1" step="0.01" required value={rate} onChange={e => setRate(e.target.value)} /></Field>}
          </div>
        </div>
        {lines.map((line, index) => <fieldset key={index} className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-4">
          <legend className="px-1 text-sm text-muted">Item {index + 1}</legend>
          <Field label="Product" className="sm:col-span-4"><select className="input" required value={line.product_id} onChange={e => update(index, { product_id: e.target.value })}><option value="">Choose a product</option>{products.data?.filter(p => p.is_active).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
          <Field label="Quantity"><input className="input" type="number" inputMode="decimal" min="0.01" step="0.01" required value={line.quantity} onChange={e => update(index, { quantity: e.target.value })} /></Field>
          <Field label={`Unit cost (${currency})`}><input className="input" type="number" inputMode="decimal" min="0" step="0.0001" required value={line.unit_cost} onChange={e => update(index, { unit_cost: e.target.value })} /></Field>
          <Field label="Expiry date"><input className="input" type="date" value={line.expiry_date} onChange={e => update(index, { expiry_date: e.target.value })} /></Field>
          <Field label="Batch number"><input className="input" value={line.batch_number} onChange={e => update(index, { batch_number: e.target.value })} /></Field>
          {lines.length > 1 && <button type="button" className="btn justify-self-start text-red-700" onClick={() => setLines(current => current.filter((_, i) => i !== index))}><Trash2 size={16} />Remove</button>}
        </fieldset>)}
        <button type="button" className="btn" onClick={() => setLines(current => [...current, emptyLine()])}><Plus size={16} />Add item</button>
        <Field label="Notes"><input className="input" value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      </div>
      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white p-4">
        {error ? <Alert>{errorMessage(error)}</Alert> : <p className="text-lg font-semibold tabular-nums">Total {money(total, currency)}</p>}
        <div className="flex gap-2"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={receive.isPending}>{receive.isPending ? "Receiving…" : "Receive stock"}</button></div>
      </div>
    </form>
  </Modal>;
}
