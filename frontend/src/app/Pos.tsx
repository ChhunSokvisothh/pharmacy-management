import { useEffect, useState } from "react";
import type { KeyboardEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Minus, Plus, Printer, Search, Trash2 } from "lucide-react";
import { apiRequest, errorMessage } from "../services/api";
import { money, quantity, sellingPrice, useProducts, useSettings } from "../lib/data";
import type { Currency, PharmacySettings, Product } from "../lib/data";
import { Alert, PageHeader } from "../components/ui";

type Draft = { lines: { id: string; qty: number }[]; currency: Currency | null; method: string; paid: string; key: string | null; signature: string };
type Sale = {
  receipt_number: string; currency: Currency; total: string; amount_paid: string; change_amount: string; payment_method: string; created_at: string;
  items: { product_name: string; quantity: string; unit_price: string; line_total: string }[];
};
const emptyDraft: Draft = { lines: [], currency: null, method: "cash", paid: "", key: null, signature: "" };
const methods = [["cash", "Cash"], ["bank_transfer", "Bank transfer"], ["card", "Card"], ["other", "Other"]];

/** The unfinished sale survives page changes and Safari reloading the tab. */
function loadDraft(): Draft {
  try { return { ...emptyDraft, ...JSON.parse(sessionStorage.getItem("pos-draft") ?? "{}") }; }
  catch { return emptyDraft; }
}

export default function Pos() {
  const client = useQueryClient();
  const products = useProducts();
  const settings = useSettings();
  const [draft, setDraft] = useState<Draft>(loadDraft);
  const [search, setSearch] = useState("");
  const [sale, setSale] = useState<Sale | null>(null);
  useEffect(() => { sessionStorage.setItem("pos-draft", JSON.stringify(draft)); }, [draft]);

  const currency = draft.currency ?? settings.data?.default_currency ?? "USD";
  const active = (products.data ?? []).filter(p => p.is_active);
  const term = search.trim().toLowerCase();
  const matches = active.filter(p => [p.name, p.generic_name, p.barcode].join(" ").toLowerCase().includes(term));
  const cart = draft.lines.flatMap(line => {
    const product = active.find(p => p.id === line.id);
    return product ? [{ product, qty: line.qty }] : [];
  });

  // Mirrors the server: riel totals are rounded to the configured increment.
  const cents = cart.reduce((sum, l) => sum + Math.round(Number(sellingPrice(l.product, currency) ?? 0) * l.qty * 100), 0);
  const step = settings.data?.khr_rounding_increment ?? 100;
  const total = currency === "KHR" ? Math.round(cents / (step * 100)) * step : cents / 100;
  const paid = draft.method === "cash" ? Number(draft.paid || 0) : total;
  const blocked = cart.some(l => !sellingPrice(l.product, currency) || l.qty > Number(l.product.stock_quantity));

  const setQty = (product: Product, qty: number) => setDraft(d => {
    const next = Math.min(qty, Number(product.stock_quantity));
    const exists = d.lines.some(l => l.id === product.id);
    return { ...d, lines: next <= 0 ? d.lines.filter(l => l.id !== product.id)
      : exists ? d.lines.map(l => l.id === product.id ? { ...l, qty: next } : l) : [...d.lines, { id: product.id, qty: next }] };
  });
  const add = (product: Product) => setQty(product, (draft.lines.find(l => l.id === product.id)?.qty ?? 0) + 1);
  const sellable = (p: Product) => Number(p.stock_quantity) > 0 && Boolean(sellingPrice(p, currency));

  const onSearchKey = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || !term) return;
    const hit = active.find(p => p.barcode.toLowerCase() === term) ?? (matches.length === 1 ? matches[0] : undefined);
    if (hit && sellable(hit)) { add(hit); setSearch(""); }
  };

  const checkout = useMutation({
    mutationFn: () => {
      const body = { currency, payment_method: draft.method, amount_paid: paid.toFixed(2), items: cart.map(l => ({ product_id: l.product.id, quantity: l.qty })) };
      const signature = JSON.stringify(body);
      // Reusing the key on retry stops a dropped connection from creating two sales.
      const key = draft.key && draft.signature === signature ? draft.key : crypto.randomUUID();
      const pending = { ...draft, key, signature };
      setDraft(pending);
      sessionStorage.setItem("pos-draft", JSON.stringify(pending));
      return apiRequest<Sale>("sales/checkout/", { method: "POST", headers: { "Idempotency-Key": key }, body });
    },
    onSuccess: result => { setSale(result); setDraft(emptyDraft); setSearch(""); },
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: ["products"] }), client.invalidateQueries({ queryKey: ["report"] })]),
  });

  if (sale) return <Receipt sale={sale} shop={settings.data} onDone={() => { setSale(null); checkout.reset(); }} />;

  return <div className="space-y-4">
    <PageHeader title="Sell">
      <div role="group" aria-label="Currency" className="flex gap-1">
        {(["USD", "KHR"] as const).map(c => <button key={c} aria-pressed={currency === c} className={currency === c ? "btn-primary" : "btn"}
          onClick={() => setDraft(d => ({ ...d, currency: c, paid: "" }))}>{c}</button>)}
      </div>
    </PageHeader>
    {(products.error || checkout.error) && <Alert>{errorMessage(checkout.error ?? products.error)}</Alert>}
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px]">
      <section className="panel">
        <div className="relative border-b border-line p-3">
          <Search size={18} className="absolute left-6 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-10" value={search} onChange={e => setSearch(e.target.value)} onKeyDown={onSearchKey} placeholder="Search name or scan barcode" aria-label="Search products" enterKeyHint="done" />
        </div>
        <ul className="max-h-[calc(100dvh-220px)] min-h-60 divide-y divide-line overflow-y-auto">
          {matches.map(p => <li key={p.id}>
            <button onClick={() => add(p)} disabled={!sellable(p)} className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left active:bg-brand-50 disabled:opacity-50">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{p.name}</span>
                <span className="block text-sm text-muted">{Number(p.stock_quantity) > 0 ? `${quantity(p.stock_quantity)} ${p.unit} in stock` : "Out of stock"}</span>
              </span>
              <span className="shrink-0 text-right font-semibold tabular-nums">{money(sellingPrice(p, currency), currency)}</span>
              <Plus size={18} className="shrink-0 text-brand-700" />
            </button>
          </li>)}
          {!matches.length && <li className="p-10 text-center text-muted">{products.isPending ? "Loading products…" : "No matching products."}</li>}
        </ul>
      </section>

      <section className="panel lg:sticky lg:top-4" aria-label="Current sale">
        <div className="flex items-center justify-between border-b border-line px-4 py-2">
          <h2 className="font-semibold">Current sale</h2>
          <button className="btn" disabled={!cart.length} onClick={() => { setDraft(emptyDraft); checkout.reset(); }}>Clear</button>
        </div>
        <ul className="max-h-[32dvh] divide-y divide-line overflow-y-auto">
          {!cart.length && <li className="px-4 py-8 text-center text-muted">Tap a product to add it.</li>}
          {cart.map(({ product, qty }) => <li key={product.id} className="px-3 py-2">
            <div className="flex justify-between gap-2 text-sm"><span className="font-medium">{product.name}</span>
              <span className="tabular-nums">{money(Number(sellingPrice(product, currency) ?? 0) * qty, currency)}</span></div>
            <div className="flex items-center">
              <button className="btn-icon" onClick={() => setQty(product, qty - 1)} aria-label={`One less ${product.name}`}><Minus size={18} /></button>
              <span className="w-12 text-center tabular-nums">{qty}</span>
              <button className="btn-icon" disabled={qty >= Number(product.stock_quantity)} onClick={() => add(product)} aria-label={`One more ${product.name}`}><Plus size={18} /></button>
              {!sellingPrice(product, currency) && <span className="text-xs text-red-700">No {currency} price</span>}
              <button className="btn-icon ml-auto" onClick={() => setQty(product, 0)} aria-label={`Remove ${product.name}`}><Trash2 size={18} /></button>
            </div>
          </li>)}
        </ul>
        <div className="space-y-3 border-t border-line p-4">
          <div className="flex items-baseline justify-between"><span className="font-medium">Total</span><strong className="text-3xl tabular-nums">{money(total, currency)}</strong></div>
          <select className="input" value={draft.method} onChange={e => setDraft(d => ({ ...d, method: e.target.value }))} aria-label="Payment method">
            {methods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          {draft.method === "cash" && <>
            <div className="flex gap-2">
              <input className="input" type="number" inputMode="decimal" min="0" step={currency === "USD" ? "0.01" : "100"} value={draft.paid} onChange={e => setDraft(d => ({ ...d, paid: e.target.value }))} placeholder="Cash received" aria-label="Cash received" />
              <button className="btn" disabled={!cart.length} onClick={() => setDraft(d => ({ ...d, paid: String(total) }))}>Exact</button>
            </div>
            <div className="flex justify-between text-sm"><span className="text-muted">Change</span><span className="font-semibold tabular-nums">{money(Math.max(0, paid - total), currency)}</span></div>
          </>}
          <button className="btn-primary min-h-14 w-full text-base" disabled={!cart.length || blocked || paid < total || checkout.isPending} onClick={() => checkout.mutate()}>
            {checkout.isPending ? "Saving sale…" : "Complete sale"}
          </button>
        </div>
      </section>
    </div>
  </div>;
}

function Receipt({ sale, shop, onDone }: { sale: Sale; shop?: PharmacySettings; onDone: () => void }) {
  const row = (label: string, value: string) => <div className="flex justify-between"><dt>{label}</dt><dd className="tabular-nums">{value}</dd></div>;
  return <section className="receipt panel mx-auto max-w-md p-6 text-sm">
    <div className="text-center">
      <h1 className="text-lg font-semibold">{shop?.pharmacy_name}</h1>
      {[shop?.address, shop?.phone, shop?.receipt_header].filter(Boolean).map(text => <p key={text}>{text}</p>)}
      <p className="mt-2 text-muted">{sale.receipt_number}<br />{new Date(sale.created_at).toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh" })}</p>
    </div>
    <ul className="my-4 divide-y divide-line border-y border-line">
      {sale.items.map((item, i) => <li key={i} className="flex justify-between gap-4 py-2">
        <span>{item.product_name}<span className="block text-muted">{quantity(item.quantity)} × {money(item.unit_price, sale.currency)}</span></span>
        <span className="tabular-nums">{money(item.line_total, sale.currency)}</span>
      </li>)}
    </ul>
    <dl className="space-y-1">
      <div className="text-base font-semibold">{row("Total", money(sale.total, sale.currency))}</div>
      {row("Paid", money(sale.amount_paid, sale.currency))}
      {row("Change", money(sale.change_amount, sale.currency))}
      {row("Method", methods.find(m => m[0] === sale.payment_method)?.[1] ?? sale.payment_method)}
    </dl>
    {shop?.receipt_footer && <p className="mt-4 text-center">{shop.receipt_footer}</p>}
    <div className="no-print mt-6 flex gap-2">
      <button className="btn flex-1" onClick={() => window.print()}><Printer size={18} />Print</button>
      <button className="btn-primary flex-1" onClick={onDone}>New sale</button>
    </div>
  </section>;
}
