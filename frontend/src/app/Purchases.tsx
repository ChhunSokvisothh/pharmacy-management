import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, ArrowDownToLine, Check, Plus, RefreshCw, Search, Truck, X } from "lucide-react";
import { ApiError, apiRequest } from "../services/api";

type Page<T> = { count: number; results: T[] };
type Supplier = { id: string; name: string; contact_person: string; phone: string; email: string; address: string; is_active: boolean };
type Product = { id: string; name: string; unit: string; stock_quantity: string; average_cost_usd: string };
type PurchaseItem = { id: string; product: string; product_name: string; unit: string; quantity: string; unit_cost: string; line_total: string; expiry_date: string | null; batch_number: string };
type Purchase = { id: string; reference: string; supplier: string | null; supplier_name: string; invoice_number: string; currency: "USD" | "KHR"; exchange_rate_to_usd: string; subtotal: string; notes: string; received_at: string; items: PurchaseItem[] };
type DraftLine = { product_id: string; quantity: string; unit_cost: string; expiry_date: string; batch_number: string };

const emptyLine = (): DraftLine => ({ product_id: "", quantity: "1", unit_cost: "0", expiry_date: "", batch_number: "" });
const money = (value: string | number, currency: "USD" | "KHR") => currency === "USD"
  ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value))
  : "៛" + new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(value));

export default function Purchases() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [selectedPurchase, setSelectedPurchase] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [supplierOpen, setSupplierOpen] = useState(false);
  const [supplierName, setSupplierName] = useState("");
  const [supplierPhone, setSupplierPhone] = useState("");
  const [supplierEmail, setSupplierEmail] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [invoice, setInvoice] = useState("");
  const [currency, setCurrency] = useState<"USD" | "KHR">("USD");
  const [rate, setRate] = useState("4100");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([emptyLine()]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [supplierPage, productPage, purchasePage, settings] = await Promise.all([
        apiRequest<Page<Supplier>>("suppliers/?page_size=100&active=true"),
        apiRequest<Page<Product>>("products/?page_size=100&active=true"),
        apiRequest<Page<Purchase>>("purchases/?page_size=50"),
        apiRequest<{ default_currency: "USD" | "KHR"; khr_per_usd: string }>("settings/pharmacy/"),
      ]);
      setSuppliers(supplierPage.results); setProducts(productPage.results); setPurchases(purchasePage.results);
      setCurrency(settings.default_currency); setRate(settings.khr_per_usd);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load purchasing data."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const total = useMemo(() => lines.reduce((sum, line) => sum + Number(line.quantity || 0) * Number(line.unit_cost || 0), 0), [lines]);
  const updateLine = (index: number, patch: Partial<DraftLine>) => setLines(current => current.map((line, i) => i === index ? { ...line, ...patch } : line));

  const createSupplier = async (event: React.FormEvent) => {
    event.preventDefault(); setError("");
    if (!supplierName.trim()) return;
    try {
      const supplier = await apiRequest<Supplier>("suppliers/", { method: "POST", body: { name: supplierName.trim(), phone: supplierPhone, email: supplierEmail } });
      setSuppliers(current => [...current, supplier].sort((a, b) => a.name.localeCompare(b.name)));
      setSupplierId(supplier.id); setSupplierName(""); setSupplierPhone(""); setSupplierEmail(""); setSupplierOpen(false);
      setNotice("Supplier saved.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save supplier."); }
  };

  const receivePurchase = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    if (lines.some(line => !line.product_id || Number(line.quantity) <= 0 || Number(line.unit_cost) < 0)) {
      setError("Choose a product and enter a valid quantity and unit cost for every line."); setSaving(false); return;
    }
    if (currency === "KHR" && Number(rate) <= 0) { setError("Enter a valid KHR per USD exchange rate."); setSaving(false); return; }
    try {
      const purchase = await apiRequest<Purchase>("purchases/", {
        method: "POST",
        body: {
          supplier_id: supplierId || null, invoice_number: invoice, currency,
          exchange_rate_to_usd: currency === "USD" ? "1" : rate, notes,
          items: lines.map(line => ({
            product_id: line.product_id, quantity: line.quantity, unit_cost: line.unit_cost,
            expiry_date: line.expiry_date || null, batch_number: line.batch_number,
          })),
        },
      });
      setNotice(`Stock received successfully · ${purchase.reference}`);
      setFormOpen(false); setInvoice(""); setNotes(""); setLines([emptyLine()]); await load();
    } catch (err) {
      setError(err instanceof ApiError && typeof err.payload === "object" && err.payload !== null
        ? Object.values(err.payload as Record<string, unknown>).flat().join(" ")
        : err instanceof Error ? err.message : "Could not receive purchase.");
    } finally { setSaving(false); }
  };

  const visible = purchases.filter(p => [p.reference, p.invoice_number, p.supplier_name].join(" ").toLowerCase().includes(search.toLowerCase()));
  return <div className="space-y-6">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-sm text-muted">Suppliers and incoming stock</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Purchases</h1><p className="mt-1 text-sm text-muted">Record supplier invoices and receive stock into inventory.</p></div>
      <div className="flex gap-2"><button onClick={() => setSupplierOpen(true)} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium hover:bg-canvas"><Truck size={16}/> Supplier</button><button onClick={() => { setFormOpen(true); setError(""); }} className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800"><Plus size={16}/> Receive stock</button></div>
    </div>
    {notice && <div className="flex items-center gap-2 text-sm text-brand-800"><Check size={16}/>{notice}<button className="ml-auto text-muted" onClick={() => setNotice("")}><X size={15}/></button></div>}
    {error && <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"><AlertCircle size={16} className="mt-0.5 shrink-0"/><span>{error}</span></div>}
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-line py-3 text-sm"><span className="text-muted">Suppliers <strong className="ml-1 text-ink">{suppliers.length}</strong></span><span className="text-muted">Purchases recorded <strong className="ml-1 text-ink">{purchases.length}</strong></span><span className="text-muted">Products available <strong className="ml-1 text-ink">{products.length}</strong></span></div>
    <section className="overflow-hidden rounded-xl border border-line bg-white">
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-sm font-semibold">Purchase history</h2><p className="mt-1 text-xs text-muted">Received invoices and their stock entries.</p></div><div className="flex gap-2"><div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search supplier or invoice" className="h-9 w-full rounded-lg border-line bg-canvas pl-9 text-sm sm:w-64"/></div><button onClick={()=>void load()} className="h-9 w-9 rounded-lg border border-line text-muted hover:bg-canvas" title="Refresh"><RefreshCw size={15} className="mx-auto"/></button></div></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-canvas text-xs text-muted"><tr><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Supplier</th><th className="px-4 py-3">Invoice</th><th className="px-4 py-3">Received</th><th className="px-4 py-3 text-right">Lines</th><th className="px-4 py-3 text-right">Total</th></tr></thead><tbody className="divide-y divide-line">
      {loading ? <tr><td colSpan={6} className="p-10 text-center text-muted">Loading purchases…</td></tr> : visible.length ? visible.map(p=><Fragment key={p.id}><tr onClick={()=>setSelectedPurchase(current=>current===p.id?null:p.id)} className="cursor-pointer hover:bg-canvas/70"><td className="px-4 py-3 font-medium text-ink">{p.reference}</td><td className="px-4 py-3">{p.supplier_name || "—"}</td><td className="px-4 py-3 text-muted">{p.invoice_number || "—"}</td><td className="px-4 py-3 text-muted">{new Date(p.received_at).toLocaleDateString()}</td><td className="px-4 py-3 text-right">{p.items.length}</td><td className="px-4 py-3 text-right font-medium">{money(p.subtotal,p.currency)}</td></tr>{selectedPurchase===p.id && <tr><td colSpan={6} className="bg-canvas/70 px-4 py-4"><div className="space-y-3"><div className="flex flex-wrap justify-between gap-2"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Received items</p><p className="text-xs text-muted">Exchange rate: {p.exchange_rate_to_usd} KHR per USD</p></div><div className="overflow-x-auto rounded-lg border border-line bg-white"><table className="w-full min-w-[620px] text-left text-xs"><thead className="bg-canvas text-muted"><tr><th className="px-3 py-2">Product</th><th className="px-3 py-2 text-right">Quantity</th><th className="px-3 py-2 text-right">Unit cost</th><th className="px-3 py-2">Batch</th><th className="px-3 py-2">Expiry</th><th className="px-3 py-2 text-right">Line total</th></tr></thead><tbody className="divide-y divide-line">{p.items.map(item=><tr key={item.id}><td className="px-3 py-2 font-medium text-ink">{item.product_name}</td><td className="px-3 py-2 text-right">{Number(item.quantity).toLocaleString()} {item.unit}</td><td className="px-3 py-2 text-right">{money(item.unit_cost,p.currency)}</td><td className="px-3 py-2 text-muted">{item.batch_number || "—"}</td><td className="px-3 py-2 text-muted">{item.expiry_date || "—"}</td><td className="px-3 py-2 text-right font-medium">{money(item.line_total,p.currency)}</td></tr>)}</tbody></table></div>{p.notes && <p className="text-xs text-muted">Notes: {p.notes}</p>}</div></td></tr>}</Fragment>) : <tr><td colSpan={6} className="p-10 text-center text-muted">No purchase records found.</td></tr>}
      </tbody></table></div>
    </section>

    {supplierOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"><form onSubmit={createSupplier} className="w-full max-w-md rounded-xl bg-white shadow-xl"><div className="flex items-center justify-between border-b border-line px-5 py-4"><h2 className="font-semibold">Add supplier</h2><button type="button" onClick={()=>setSupplierOpen(false)}><X size={18}/></button></div><div className="space-y-3 p-5"><label className="block text-xs font-medium">Supplier name<input required value={supplierName} onChange={e=>setSupplierName(e.target.value)} className="mt-1 h-10 w-full rounded-lg border-line text-sm"/></label><label className="block text-xs font-medium">Phone<input value={supplierPhone} onChange={e=>setSupplierPhone(e.target.value)} className="mt-1 h-10 w-full rounded-lg border-line text-sm"/></label><label className="block text-xs font-medium">Email<input type="email" value={supplierEmail} onChange={e=>setSupplierEmail(e.target.value)} className="mt-1 h-10 w-full rounded-lg border-line text-sm"/></label></div><div className="flex justify-end gap-2 border-t border-line px-5 py-4"><button type="button" onClick={()=>setSupplierOpen(false)} className="h-9 rounded-lg border border-line px-3 text-sm">Cancel</button><button className="h-9 rounded-lg bg-brand-700 px-4 text-sm font-medium text-white">Save supplier</button></div></form></div>}

    {formOpen && <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-3 sm:p-6"><form onSubmit={receivePurchase} className="my-4 w-full max-w-4xl rounded-xl bg-white shadow-xl"><div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h2 className="font-semibold">Receive a purchase</h2><p className="mt-1 text-xs text-muted">Submitting this form immediately increases stock and records the invoice.</p></div><button type="button" onClick={()=>setFormOpen(false)}><X size={18}/></button></div>
      <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-medium sm:col-span-2">Supplier<select value={supplierId} onChange={e=>setSupplierId(e.target.value)} className="mt-1 h-10 w-full rounded-lg border-line text-sm"><option value="">No supplier selected</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label className="text-xs font-medium sm:col-span-2">Supplier invoice number<input value={invoice} onChange={e=>setInvoice(e.target.value)} className="mt-1 h-10 w-full rounded-lg border-line text-sm" placeholder="Optional"/></label>
        <label className="text-xs font-medium">Purchase currency<select value={currency} onChange={e=>setCurrency(e.target.value as "USD"|"KHR")} className="mt-1 h-10 w-full rounded-lg border-line text-sm"><option value="USD">USD</option><option value="KHR">KHR</option></select></label>
        {currency==="KHR" && <label className="text-xs font-medium">KHR per USD<input type="number" min="0.0001" step="0.01" value={rate} onChange={e=>setRate(e.target.value)} className="mt-1 h-10 w-full rounded-lg border-line text-sm"/></label>}
        <label className="text-xs font-medium sm:col-span-2">Notes<input value={notes} onChange={e=>setNotes(e.target.value)} className="mt-1 h-10 w-full rounded-lg border-line text-sm" placeholder="Optional notes"/></label>
      </div>
      <div className="border-y border-line"><div className="flex items-center justify-between px-5 py-3"><h3 className="text-sm font-semibold">Items received</h3><button type="button" onClick={()=>setLines(current=>[...current,emptyLine()])} className="text-xs font-medium text-brand-700">Add another line</button></div>
        <div className="space-y-3 px-5 pb-5">{lines.map((line,index)=><div key={index} className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="text-xs font-medium sm:col-span-2 lg:col-span-2">Product<select required value={line.product_id} onChange={e=>updateLine(index,{product_id:e.target.value})} className="mt-1 h-10 w-full rounded-lg border-line text-sm"><option value="">Select product</option>{products.map(p=><option key={p.id} value={p.id}>{p.name} · stock {Number(p.stock_quantity)}</option>)}</select></label>
          <label className="text-xs font-medium">Quantity<input required type="number" min="0.01" step="0.01" value={line.quantity} onChange={e=>updateLine(index,{quantity:e.target.value})} className="mt-1 h-10 w-full rounded-lg border-line text-sm"/></label>
          <label className="text-xs font-medium">Unit cost ({currency})<input required type="number" min="0" step="0.0001" value={line.unit_cost} onChange={e=>updateLine(index,{unit_cost:e.target.value})} className="mt-1 h-10 w-full rounded-lg border-line text-sm"/></label>
          <label className="text-xs font-medium">Expiry date<input type="date" value={line.expiry_date} onChange={e=>updateLine(index,{expiry_date:e.target.value})} className="mt-1 h-10 w-full rounded-lg border-line text-sm"/></label>
          <label className="text-xs font-medium">Batch number<input value={line.batch_number} onChange={e=>updateLine(index,{batch_number:e.target.value})} className="mt-1 h-10 w-full rounded-lg border-line text-sm"/></label>
          {lines.length>1 && <button type="button" onClick={()=>setLines(current=>current.filter((_,i)=>i!==index))} className="text-left text-xs text-red-600 lg:col-span-6">Remove line</button>}
        </div>)}</div>
      </div>
      <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs text-muted">Invoice subtotal (entered currency)</p><p className="text-xl font-semibold tabular-nums">{money(total,currency)}</p></div><div className="flex gap-2"><button type="button" onClick={()=>setFormOpen(false)} className="h-10 rounded-lg border border-line px-4 text-sm">Cancel</button><button disabled={saving || !products.length} className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-700 px-4 text-sm font-semibold text-white disabled:opacity-50"><ArrowDownToLine size={16}/>{saving?"Receiving…":"Confirm and receive stock"}</button></div></div>
    </form></div>}
  </div>;
}
