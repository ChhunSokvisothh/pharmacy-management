import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Pencil, Plus, Search, SlidersHorizontal } from "lucide-react";
import { apiRequest, errorMessage } from "../services/api";
import { isLow, money, quantity, sellingPrice, useCategories, useProducts, useSettings } from "../lib/data";
import type { Category, Product } from "../lib/data";
import { Alert, EmptyRow, Field, Modal, PageHeader, Pager } from "../components/ui";

const PAGE_SIZE = 25;
const units = ["piece", "box", "bottle", "pack", "strip", "tube", "other"];

export default function Inventory({ manager }: { manager: boolean }) {
  const products = useProducts();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [adjusting, setAdjusting] = useState<Product | null>(null);
  const [notice, setNotice] = useState("");
  const search = params.get("q") ?? "";
  const filter = params.get("filter") ?? "active";

  // Search, filter and page live in the URL so a refresh keeps the same view.
  const setParam = (changes: Record<string, string>) => setParams(current => {
    const next = new URLSearchParams(current);
    Object.entries(changes).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key));
    return next;
  }, { replace: true });

  const rows = (products.data ?? []).filter(p =>
    (filter === "inactive" ? !p.is_active : p.is_active && (filter !== "low" || isLow(p))) &&
    [p.name, p.generic_name, p.barcode, p.category_name].join(" ").toLowerCase().includes(search.toLowerCase()));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(params.get("page")) || 1));
  const done = (message: string) => { setEditing(null); setAdjusting(null); setNotice(message); };

  return <div className="space-y-4">
    <PageHeader title="Inventory">
      {manager && <button className="btn-primary" onClick={() => { setNotice(""); setEditing("new"); }}><Plus size={18} />Add product</button>}
    </PageHeader>
    {notice && <Alert tone="success">{notice}</Alert>}
    {products.error && <Alert>{errorMessage(products.error)}</Alert>}
    <section className="panel">
      <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row">
        <div className="relative flex-1"><Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-10" value={search} onChange={e => setParam({ q: e.target.value, page: "" })} placeholder="Search name, generic name or barcode" aria-label="Search inventory" /></div>
        <select className="input sm:w-48" value={filter} onChange={e => setParam({ filter: e.target.value, page: "" })} aria-label="Filter">
          <option value="active">Active products</option><option value="low">Low stock</option><option value="inactive">Inactive</option>
        </select>
      </div>
      <div className="overflow-x-auto">
        <table className="table min-w-[620px]">
          <thead><tr><th>Product</th><th className="num">Stock</th><th className="num">USD</th><th className="num">KHR</th>{manager && <th><span className="sr-only">Actions</span></th>}</tr></thead>
          <tbody>
            {products.isPending ? <EmptyRow columns={5}>Loading…</EmptyRow>
              : !rows.length ? <EmptyRow columns={5}>{products.data?.length ? "No matching products." : "No products yet. Add your first one."}</EmptyRow>
              : rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(p => <tr key={p.id}>
                <td><span className="block font-medium">{p.name}</span><span className="text-xs text-muted">{[p.generic_name, p.category_name].filter(Boolean).join(", ")}</span></td>
                <td className={`num ${isLow(p) ? "font-semibold text-amber-800" : ""}`}>{quantity(p.stock_quantity)} {p.unit}{isLow(p) && <span className="block text-xs font-normal">{Number(p.stock_quantity) ? "Low" : "Out of stock"}</span>}</td>
                <td className="num">{money(sellingPrice(p, "USD"), "USD")}</td>
                <td className="num">{money(sellingPrice(p, "KHR"), "KHR")}</td>
                {manager && <td className="whitespace-nowrap text-right">
                  <button className="btn-icon" onClick={() => setAdjusting(p)} aria-label={`Adjust stock of ${p.name}`} title="Adjust stock"><SlidersHorizontal size={18} /></button>
                  <button className="btn-icon" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`} title="Edit"><Pencil size={18} /></button>
                </td>}
              </tr>)}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3">
        <span className="text-sm text-muted">{rows.length} products</span>
        <Pager page={page} pages={pages} onPage={next => setParam({ page: String(next) })} />
      </div>
    </section>
    {editing && <ProductForm product={editing === "new" ? null : editing} onClose={() => setEditing(null)} onDone={done} />}
    {adjusting && <AdjustForm product={adjusting} onClose={() => setAdjusting(null)} onDone={done} />}
  </div>;
}

function useRefreshStock() {
  const client = useQueryClient();
  return () => Promise.all([client.invalidateQueries({ queryKey: ["products"] }), client.invalidateQueries({ queryKey: ["report"] })]);
}

function ProductForm({ product, onClose, onDone }: { product: Product | null; onClose: () => void; onDone: (message: string) => void }) {
  const client = useQueryClient();
  const refresh = useRefreshStock();
  const categories = useCategories();
  const settings = useSettings();
  const price = (currency: "USD" | "KHR") => product?.prices.find(p => p.currency === currency)?.selling_price ?? "";
  const [form, setForm] = useState({
    name: product?.name ?? "", generic_name: product?.generic_name ?? "", barcode: product?.barcode ?? "",
    category: product?.category ?? "", unit: product?.unit ?? "piece", description: product?.description ?? "",
    low_stock_threshold: product?.low_stock_threshold ?? settings.data?.low_stock_default ?? "5",
    stock_quantity: "", average_cost_usd: product?.average_cost_usd ?? "",
    track_expiry: product?.track_expiry ?? true, is_active: product?.is_active ?? true,
    usd: price("USD"), khr: price("KHR"),
  });
  const [newCategory, setNewCategory] = useState("");
  const set = (key: keyof typeof form, value: string | boolean) => setForm(f => ({ ...f, [key]: value }));

  const addCategory = useMutation({
    mutationFn: () => apiRequest<Category>("categories/", { method: "POST", body: { name: newCategory.trim() } }),
    onSuccess: async category => { await client.invalidateQueries({ queryKey: ["categories"] }); set("category", category.id); setNewCategory(""); },
  });
  const save = useMutation({
    mutationFn: () => {
      const { usd, khr, stock_quantity, average_cost_usd, ...rest } = form;
      const prices = ([["USD", usd], ["KHR", khr]] as const).filter(([currency, value]) => value !== "" || price(currency))
        .map(([currency, value]) => ({ currency, selling_price: value || "0" }));
      const body = {
        ...rest, category: form.category || null, prices,
        ...(!product && { stock_quantity: stock_quantity || "0" }),
        // Unchanged cost is not resent, so a purchase recorded meanwhile is kept.
        ...(average_cost_usd !== (product?.average_cost_usd ?? "") && { average_cost_usd: average_cost_usd || "0" }),
      };
      return apiRequest(product ? `products/${product.id}/` : "products/", { method: product ? "PATCH" : "POST", body });
    },
    onSuccess: async () => { await refresh(); onDone(product ? "Product saved." : "Product added."); },
  });
  const submit = (event: FormEvent) => { event.preventDefault(); save.mutate(); };
  const error = save.error ?? addCategory.error;

  return <Modal title={product ? "Edit product" : "Add product"} onClose={onClose}>
    <form onSubmit={submit}>
      <div className="grid gap-4 p-5 sm:grid-cols-2">
        {error && <div className="sm:col-span-2"><Alert>{errorMessage(error)}</Alert></div>}
        <Field label="Product name" className="sm:col-span-2"><input className="input" required maxLength={180} value={form.name} onChange={e => set("name", e.target.value)} /></Field>
        <Field label="Generic name"><input className="input" value={form.generic_name} onChange={e => set("generic_name", e.target.value)} /></Field>
        <Field label="Barcode"><input className="input" value={form.barcode} onChange={e => set("barcode", e.target.value)} onKeyDown={e => { if (e.key === "Enter") e.preventDefault(); }} /></Field>
        <Field label="Unit"><select className="input capitalize" value={form.unit} onChange={e => set("unit", e.target.value)}>{units.map(u => <option key={u}>{u}</option>)}</select></Field>
        <Field label="Category"><select className="input" value={form.category} onChange={e => set("category", e.target.value)}><option value="">None</option>{categories.data?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <div className="flex gap-2 sm:col-span-2">
          <input className="input" value={newCategory} onChange={e => setNewCategory(e.target.value)} placeholder="New category name" aria-label="New category name" />
          <button type="button" className="btn whitespace-nowrap" disabled={!newCategory.trim() || addCategory.isPending} onClick={() => addCategory.mutate()}>Add category</button>
        </div>
        <Field label="USD selling price" hint="Leave empty if not sold in USD"><input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={form.usd} onChange={e => set("usd", e.target.value)} /></Field>
        <Field label="KHR selling price" hint="Leave empty if not sold in riel"><input className="input" type="number" inputMode="numeric" min="0" step="0.01" value={form.khr} onChange={e => set("khr", e.target.value)} /></Field>
        {!product && <Field label="Opening stock"><input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={form.stock_quantity} onChange={e => set("stock_quantity", e.target.value)} /></Field>}
        <Field label="Unit cost (USD)"><input className="input" type="number" inputMode="decimal" min="0" step="0.0001" value={form.average_cost_usd} onChange={e => set("average_cost_usd", e.target.value)} /></Field>
        <Field label="Low stock alert at"><input className="input" type="number" inputMode="decimal" min="0" step="0.01" required value={form.low_stock_threshold} onChange={e => set("low_stock_threshold", e.target.value)} /></Field>
        <Field label="Description" className="sm:col-span-2"><textarea className="input" rows={2} value={form.description} onChange={e => set("description", e.target.value)} /></Field>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="h-5 w-5 rounded text-brand-700" checked={form.track_expiry} onChange={e => set("track_expiry", e.target.checked)} />Track expiry dates</label>
        {product && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="h-5 w-5 rounded text-brand-700" checked={form.is_active} onChange={e => set("is_active", e.target.checked)} />Active (shown when selling)</label>}
      </div>
      <div className="flex justify-end gap-2 border-t border-line p-4"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save product"}</button></div>
    </form>
  </Modal>;
}

function AdjustForm({ product, onClose, onDone }: { product: Product; onClose: () => void; onDone: (message: string) => void }) {
  const refresh = useRefreshStock();
  const [count, setCount] = useState("");
  const [reason, setReason] = useState("");
  const adjust = useMutation({
    mutationFn: () => apiRequest(`products/${product.id}/adjust-stock/`, { method: "POST", body: { quantity: count, reason } }),
    onSuccess: async () => { await refresh(); onDone("Stock adjusted."); },
  });
  return <Modal title="Adjust stock" note={`${product.name}: ${quantity(product.stock_quantity)} ${product.unit} recorded`} onClose={onClose}>
    <form onSubmit={e => { e.preventDefault(); adjust.mutate(); }}>
      <div className="space-y-4 p-5">
        {adjust.error && <Alert>{errorMessage(adjust.error)}</Alert>}
        <Field label="Counted quantity" hint="Reductions come out of the earliest expiring batches first."><input className="input" type="number" inputMode="decimal" min="0" step="0.01" required value={count} onChange={e => setCount(e.target.value)} /></Field>
        <Field label="Reason"><input className="input" required maxLength={255} value={reason} onChange={e => setReason(e.target.value)} placeholder="Stock count, damaged, expired and thrown out" /></Field>
      </div>
      <div className="flex justify-end gap-2 border-t border-line p-4"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={adjust.isPending}>Save count</button></div>
    </form>
  </Modal>;
}
