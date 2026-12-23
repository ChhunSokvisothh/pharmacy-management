import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowDownToLine, BarChart3, ChevronDown, CircleHelp,
  Languages, LayoutDashboard, Menu, Package, Plus,
  Search, Settings, ShoppingCart, Store, X, Pencil, RefreshCw,
  AlertCircle, Check, Tag, Trash2, Minus, PlusCircle,
} from "lucide-react";
import { apiRequest, ApiError } from "../services/api";
import Purchases from "./Purchases";
import Reports from "./Reports";
import SettingsPage from "./Settings";

type Section = "Overview" | "Point of sale" | "Inventory" | "Purchases" | "Reports" | "Settings";
type Category = { id: string; name: string; description: string; product_count?: number };
type Price = { id?: string; currency: "USD" | "KHR"; selling_price: string };
type Product = {
  id: string; category: string | null; category_name?: string; barcode: string;
  name: string; generic_name: string; description: string; unit: string;
  stock_quantity: string; low_stock_threshold: string; average_cost_usd: string;
  track_expiry: boolean; is_active: boolean; prices: Price[];
};
type ProductPayload = Omit<Product, "id" | "category_name" | "prices"> & { prices: Price[] };
type Page<T> = { count: number; results: T[] };

const navigation: { label: Section; icon: typeof LayoutDashboard }[] = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Point of sale", icon: ShoppingCart },
  { label: "Inventory", icon: Package },
  { label: "Purchases", icon: ArrowDownToLine },
  { label: "Reports", icon: BarChart3 },
  { label: "Settings", icon: Settings },
];

function money(value?: string, currency: "USD" | "KHR" = "USD") {
  if (!value) return "—";
  const amount = Number(value);
  return currency === "USD"
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount)
    : `៛${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount)}`;
}

function Overview({ onNavigate }: { onNavigate: (section: Section) => void }) {
  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted">{new Intl.DateTimeFormat("en", { weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(new Date())}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Overview</h1>
          <p className="mt-1 text-sm text-muted">A quick look at your pharmacy activity.</p>
        </div>
        <button onClick={() => onNavigate("Point of sale")} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 text-sm font-medium text-white transition hover:bg-brand-800">
          <Plus size={16} /> New sale
        </button>
      </div>
      <section aria-label="Workspace shortcuts" className="divide-y divide-line rounded-xl border border-line bg-white sm:flex sm:divide-x sm:divide-y-0">
        {[
          { label: "Manage products", detail: "Add medicines and set prices", icon: Package, target: "Inventory" as Section },
          { label: "Record a purchase", detail: "Receive incoming stock", icon: ArrowDownToLine, target: "Purchases" as Section },
          { label: "View reports", detail: "Review sales and performance", icon: BarChart3, target: "Reports" as Section },
        ].map(({ label, detail, icon: Icon, target }) => (
          <button key={label} onClick={() => onNavigate(target)} className="flex flex-1 items-center gap-3 px-5 py-4 text-left hover:bg-canvas">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-canvas text-muted"><Icon size={18} /></span>
            <span><span className="block text-sm font-medium text-ink">{label}</span><span className="mt-0.5 block text-xs text-muted">{detail}</span></span>
          </button>
        ))}
      </section>
      <section className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-sm font-semibold text-ink">Getting started</h2>
          <p className="mt-1 text-xs text-muted">Set up your catalogue before recording sales.</p>
        </div>
        <div className="divide-y divide-line">
          <button onClick={() => onNavigate("Inventory")} className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-canvas">
            <span className="flex items-center gap-3"><Package size={17} className="text-muted" /><span className="text-sm text-ink">Add your first products</span></span><span className="text-xs font-medium text-brand-700">Open inventory</span>
          </button>
          <button onClick={() => onNavigate("Settings")} className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-canvas">
            <span className="flex items-center gap-3"><Settings size={17} className="text-muted" /><span className="text-sm text-ink">Configure pharmacy settings</span></span><span className="text-xs font-medium text-brand-700">Open settings</span>
          </button>
        </div>
      </section>
    </div>
  );
}

const emptyProduct = (defaultLowStock = "5"): ProductPayload => ({
  category: null, barcode: "", name: "", generic_name: "", description: "",
  unit: "piece", stock_quantity: "0", low_stock_threshold: defaultLowStock,
  average_cost_usd: "0", track_expiry: true, is_active: true,
  prices: [{ currency: "USD", selling_price: "0" }, { currency: "KHR", selling_price: "0" }],
});

function Inventory() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "low" | "inactive">("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<ProductPayload>(emptyProduct());
  const [defaultLowStock, setDefaultLowStock] = useState("5");
  const [categoryName, setCategoryName] = useState("");
  const [categoryOpen, setCategoryOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [productPage, categoryPage, settings] = await Promise.all([
        apiRequest<Page<Product>>("products/?page_size=100"),
        apiRequest<Page<Category>>("categories/?page_size=100"),
        apiRequest<{ low_stock_default: string }>("settings/pharmacy/"),
      ]);
      setDefaultLowStock(settings.low_stock_default);
      setProducts(productPage.results);
      setCategories(categoryPage.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load inventory.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const openNew = () => {
    setEditing(null);
    setForm(emptyProduct(defaultLowStock));
    setEditorOpen(true);
    setError("");
  };

  const openEdit = (product: Product) => {
    setEditing(product.id);
    setForm({
      category: product.category, barcode: product.barcode, name: product.name,
      generic_name: product.generic_name, description: product.description,
      unit: product.unit, stock_quantity: product.stock_quantity,
      low_stock_threshold: product.low_stock_threshold, average_cost_usd: product.average_cost_usd,
      track_expiry: product.track_expiry, is_active: product.is_active,
      prices: (["USD", "KHR"] as const).map(currency => ({
        currency,
        selling_price: product.prices.find(price => price.currency === currency)?.selling_price ?? "0",
      })),
    });
    setEditorOpen(true);
    setError("");
  };

  const saveProduct = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = { ...form, category: form.category || null };
      if (editing) await apiRequest<Product>(`products/${editing}/`, { method: "PATCH", body: payload });
      else await apiRequest<Product>("products/", { method: "POST", body: payload });
      setEditorOpen(false);
      setNotice(editing ? "Product updated." : "Product added.");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save product. Check the fields and try again.");
    } finally {
      setSaving(false);
    }
  };

  const createCategory = async () => {
    if (!categoryName.trim()) return;
    try {
      const category = await apiRequest<Category>("categories/", { method: "POST", body: { name: categoryName.trim() } });
      setCategories(current => [...current, category].sort((a, b) => a.name.localeCompare(b.name)));
      setForm(current => ({ ...current, category: category.id }));
      setCategoryName("");
      setCategoryOpen(false);
      setNotice("Category created.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create category.");
    }
  };

  const filtered = products.filter(product => {
    const matches = [product.name, product.generic_name, product.barcode, product.category_name ?? ""].join(" ").toLowerCase().includes(search.toLowerCase());
    if (filter === "low") return matches && product.is_active && Number(product.stock_quantity) <= Number(product.low_stock_threshold);
    if (filter === "inactive") return matches && !product.is_active;
    return matches && product.is_active;
  });
  const lowCount = products.filter(p => p.is_active && Number(p.stock_quantity) <= Number(p.low_stock_threshold)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-sm text-muted">Catalogue and stock levels</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Inventory</h1><p className="mt-1 text-sm text-muted">Manage products, categories and selling prices.</p></div>
        <button onClick={openNew} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800"><Plus size={16} /> Add product</button>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-line py-3 text-sm">
        <span className="text-muted">Active products <strong className="ml-1 font-semibold text-ink">{products.filter(p => p.is_active).length}</strong></span>
        <span className="text-muted">Low stock <strong className="ml-1 font-semibold text-amber-700">{lowCount}</strong></span>
        <span className="text-muted">Out of stock <strong className="ml-1 font-semibold text-ink">{products.filter(p => p.is_active && Number(p.stock_quantity) === 0).length}</strong></span>
      </div>

      {notice && <div className="flex items-center gap-2 text-sm text-brand-800"><Check size={16} />{notice}<button className="ml-auto text-muted" onClick={() => setNotice("")} aria-label="Dismiss"><X size={15} /></button></div>}
      {error && <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"><AlertCircle size={16} className="mt-0.5 shrink-0" /><span>{error}</span></div>}

      <section className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, generic name or barcode" className="h-10 w-full rounded-lg border-line bg-canvas pl-9 text-sm focus:border-brand-600 focus:ring-brand-600" /></div>
          <div className="flex items-center gap-2">
            <select value={filter} onChange={e => setFilter(e.target.value as typeof filter)} className="h-10 rounded-lg border-line bg-white text-sm"><option value="all">Active products</option><option value="low">Low stock</option><option value="inactive">Inactive</option></select>
            <button onClick={() => void load()} className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line text-muted hover:bg-canvas" title="Refresh inventory"><RefreshCw size={16} /></button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-canvas text-xs font-medium text-muted"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Category</th><th className="px-4 py-3 text-right">Stock</th><th className="px-4 py-3">Selling price</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right"> </th></tr></thead>
            <tbody className="divide-y divide-line">
              {loading ? <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">Loading inventory…</td></tr>
              : filtered.length === 0 ? <tr><td colSpan={6} className="px-4 py-12 text-center"><Package size={22} className="mx-auto text-muted" /><p className="mt-2 text-sm font-medium text-ink">{products.length ? "No matching products" : "No products yet"}</p><p className="mt-1 text-xs text-muted">{products.length ? "Try a different search or filter." : "Add your first product to start building the catalogue."}</p></td></tr>
              : filtered.map(product => {
                const low = Number(product.stock_quantity) <= Number(product.low_stock_threshold);
                return <tr key={product.id} className="hover:bg-canvas/70">
                  <td className="px-4 py-3"><p className="font-medium text-ink">{product.name}</p><p className="mt-0.5 text-xs text-muted">{product.generic_name || product.barcode || product.unit}</p></td>
                  <td className="px-4 py-3 text-muted">{product.category_name || "Uncategorised"}</td>
                  <td className="px-4 py-3 text-right"><span className={low ? "font-medium text-amber-700" : "text-ink"}>{Number(product.stock_quantity).toLocaleString()} </span><span className="text-xs text-muted">{product.unit}</span></td>
                  <td className="px-4 py-3"><p className="text-ink">{money(product.prices.find(p => p.currency === "USD")?.selling_price, "USD")}</p><p className="mt-0.5 text-xs text-muted">{money(product.prices.find(p => p.currency === "KHR")?.selling_price, "KHR")}</p></td>
                  <td className="px-4 py-3"><span className={low ? "rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800" : "rounded-md bg-brand-50 px-2 py-1 text-xs text-brand-800"}>{low ? "Low stock" : "In stock"}</span></td>
                  <td className="px-4 py-3 text-right"><button onClick={() => openEdit(product)} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-brand-700 hover:bg-brand-50"><Pencil size={14} /> Edit</button></td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line px-4 py-3 text-xs text-muted">Showing {filtered.length} of {products.length} products</div>
      </section>

      {editorOpen && <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-3 sm:p-6" onMouseDown={e => { if (e.target === e.currentTarget) setEditorOpen(false); }}>
        <form onSubmit={saveProduct} className="my-4 w-full max-w-2xl rounded-xl bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h2 className="text-base font-semibold text-ink">{editing ? "Edit product" : "Add product"}</h2><p className="mt-1 text-xs text-muted">Product details and initial stock information.</p></div><button type="button" onClick={() => setEditorOpen(false)} className="rounded-md p-2 text-muted hover:bg-canvas"><X size={18} /></button></div>
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <label className="sm:col-span-2"><span className="mb-1.5 block text-xs font-medium text-ink">Product name *</span><input required maxLength={180} value={form.name} onChange={e => setForm(f => ({...f, name:e.target.value}))} className="h-10 w-full rounded-lg border-line text-sm" placeholder="e.g. Paracetamol 500mg" /></label>
            <label><span className="mb-1.5 block text-xs font-medium text-ink">Generic name</span><input value={form.generic_name} onChange={e => setForm(f => ({...f, generic_name:e.target.value}))} className="h-10 w-full rounded-lg border-line text-sm" /></label>
            <label><span className="mb-1.5 block text-xs font-medium text-ink">Barcode</span><input value={form.barcode} onChange={e => setForm(f => ({...f, barcode:e.target.value}))} className="h-10 w-full rounded-lg border-line text-sm" /></label>
            <label><span className="mb-1.5 block text-xs font-medium text-ink">Category</span><div className="flex gap-2"><select value={form.category ?? ""} onChange={e => setForm(f => ({...f, category:e.target.value || null}))} className="h-10 min-w-0 flex-1 rounded-lg border-line text-sm"><option value="">Uncategorised</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select><button type="button" onClick={() => setCategoryOpen(v => !v)} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line text-muted hover:bg-canvas" title="Add category"><Tag size={16} /></button></div></label>
            <label><span className="mb-1.5 block text-xs font-medium text-ink">Unit</span><select value={form.unit} onChange={e => setForm(f => ({...f, unit:e.target.value}))} className="h-10 w-full rounded-lg border-line text-sm">{["piece","box","bottle","pack","strip","tube","other"].map(u => <option key={u} value={u}>{u[0].toUpperCase()+u.slice(1)}</option>)}</select></label>
            {categoryOpen && <div className="sm:col-span-2 flex gap-2"><input autoFocus value={categoryName} onChange={e => setCategoryName(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); void createCategory(); } }} className="h-10 min-w-0 flex-1 rounded-lg border-line text-sm" placeholder="New category name" /><button type="button" onClick={() => void createCategory()} className="rounded-lg bg-brand-700 px-3 text-xs font-medium text-white">Create category</button></div>}
            <label><span className="mb-1.5 block text-xs font-medium text-ink">Opening stock quantity</span><input type="number" min="0" step="0.01" value={form.stock_quantity} onChange={e => setForm(f => ({...f, stock_quantity:e.target.value}))} className="h-10 w-full rounded-lg border-line text-sm" /></label>
            <label><span className="mb-1.5 block text-xs font-medium text-ink">Low stock alert at</span><input type="number" min="0" step="0.01" value={form.low_stock_threshold} onChange={e => setForm(f => ({...f, low_stock_threshold:e.target.value}))} className="h-10 w-full rounded-lg border-line text-sm" /></label>
            <label><span className="mb-1.5 block text-xs font-medium text-ink">Unit cost (USD)</span><input type="number" min="0" step="0.0001" value={form.average_cost_usd} onChange={e => setForm(f => ({...f, average_cost_usd:e.target.value}))} className="h-10 w-full rounded-lg border-line text-sm" /></label>
            <div className="sm:col-span-2 border-t border-line pt-4"><p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Selling prices</p><div className="grid gap-3 sm:grid-cols-2">{form.prices.map((price, index) => <label key={price.currency}><span className="mb-1.5 block text-xs font-medium text-ink">{price.currency} price</span><input required type="number" min="0" step="0.01" value={price.selling_price} onChange={e => setForm(f => ({...f, prices:f.prices.map((p,i) => i===index ? {...p,selling_price:e.target.value} : p)}))} className="h-10 w-full rounded-lg border-line text-sm" /></label>)}</div></div>
            <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={form.track_expiry} onChange={e => setForm(f => ({...f, track_expiry:e.target.checked}))} className="rounded border-line text-brand-700 focus:ring-brand-600" /> Track expiry dates</label>
            {editing && <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={form.is_active} onChange={e => setForm(f => ({...f, is_active:e.target.checked}))} className="rounded border-line text-brand-700 focus:ring-brand-600" /> Product is active</label>}
            <label className="sm:col-span-2"><span className="mb-1.5 block text-xs font-medium text-ink">Description</span><textarea rows={2} value={form.description} onChange={e => setForm(f => ({...f, description:e.target.value}))} className="w-full rounded-lg border-line text-sm" /></label>
          </div>
          <div className="flex justify-end gap-2 border-t border-line px-5 py-4"><button type="button" onClick={() => setEditorOpen(false)} className="h-10 rounded-lg border border-line px-4 text-sm text-muted hover:bg-canvas">Cancel</button><button disabled={saving} type="submit" className="h-10 rounded-lg bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-60">{saving ? "Saving…" : editing ? "Save changes" : "Add product"}</button></div>
        </form>
      </div>}
    </div>
  );
}


type CartLine = { product: Product; quantity: number };
type CompletedSale = {
  id: string; receipt_number: string; currency: "USD" | "KHR"; total: string;
  amount_paid: string; change_amount: string; payment_method: string;
  created_at: string; items: { product_name: string; quantity: string; unit: string; unit_price: string; line_total: string }[];
};

function PointOfSale() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [search, setSearch] = useState("");
  const [currency, setCurrency] = useState<"USD" | "KHR">("USD");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [amountPaid, setAmountPaid] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<CompletedSale | null>(null);
  const [receiptSettings, setReceiptSettings] = useState<{ pharmacy_name: string; phone: string; address: string; receipt_header: string; receipt_footer: string }>({ pharmacy_name: "My Pharmacy", phone: "", address: "", receipt_header: "", receipt_footer: "" });
  const idempotencyRef = useRef<{ signature: string; key: string } | null>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const [page, settings] = await Promise.all([
        apiRequest<Page<Product>>("products/?page_size=100&active=true"),
        apiRequest<{ default_currency: "USD" | "KHR"; pharmacy_name: string; phone: string; address: string; receipt_header: string; receipt_footer: string }>("settings/pharmacy/"),
      ]);
      setProducts(page.results);
      setCurrency(settings.default_currency);
      setReceiptSettings(settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load products.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadProducts(); }, [loadProducts]);

  const priceOf = (product: Product) => product.prices.find(p => p.currency === currency)?.selling_price;
  const add = (product: Product) => {
    setError("");
    if (!priceOf(product)) { setError(`${product.name} has no ${currency} price set.`); return; }
    setCart(current => {
      const found = current.find(line => line.product.id === product.id);
      if (found) return current.map(line => line.product.id === product.id ? { ...line, quantity: Math.min(Number(product.stock_quantity), line.quantity + 1) } : line);
      return [...current, { product, quantity: 1 }];
    });
  };
  const setQuantity = (id: string, quantity: number) => {
    const product = products.find(p => p.id === id);
    if (!product) return;
    setCart(current => quantity <= 0 ? current.filter(line => line.product.id !== id) : current.map(line => line.product.id === id ? { ...line, quantity: Math.min(quantity, Number(product.stock_quantity)) } : line));
  };
  const total = cart.reduce((sum, line) => sum + Number(priceOf(line.product) ?? 0) * line.quantity, 0);
  const visible = products.filter(p => [p.name, p.generic_name, p.barcode].join(" ").toLowerCase().includes(search.toLowerCase()));

  const checkout = async () => {
    setError("");
    if (!cart.length) { setError("Add at least one product to the sale."); return; }
    if (Number(amountPaid) < total) { setError("Amount received is less than the total."); return; }
    setSaving(true);
    const payload = {
      currency, payment_method: paymentMethod, amount_paid: amountPaid,
      items: cart.map(line => ({ product_id: line.product.id, quantity: line.quantity })),
    };
    const signature = JSON.stringify(payload);
    if (!idempotencyRef.current || idempotencyRef.current.signature !== signature) {
      idempotencyRef.current = { signature, key: crypto.randomUUID() };
    }
    try {
      const sale = await apiRequest<CompletedSale>("sales/checkout/", {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyRef.current.key },
        body: payload,
      });
      idempotencyRef.current = null;
      setReceipt(sale);
      setCart([]);
      setAmountPaid("");
      await loadProducts();
    } catch (err) {
      setError(err instanceof ApiError && typeof err.payload === "object" && err.payload !== null
        ? Object.values(err.payload as Record<string, unknown>).flat().join(" ")
        : err instanceof Error ? err.message : "Checkout failed.");
      await loadProducts();
    } finally { setSaving(false); }
  };

  if (receipt) return <section className="mx-auto max-w-xl rounded-xl border border-line bg-white p-6">
    <div className="text-center"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-800"><Check size={22}/></div><p className="mt-3 text-sm font-semibold">{receiptSettings.pharmacy_name}</p>{receiptSettings.address && <p className="mt-1 text-xs text-muted">{receiptSettings.address}</p>}{receiptSettings.phone && <p className="text-xs text-muted">{receiptSettings.phone}</p>}{receiptSettings.receipt_header && <p className="mt-2 text-xs text-muted">{receiptSettings.receipt_header}</p>}<h1 className="mt-3 text-xl font-semibold">Sale completed</h1><p className="mt-1 text-sm text-muted">Receipt {receipt.receipt_number}</p></div>
    <div className="my-5 divide-y divide-line border-y border-line">{receipt.items.map((item,i)=><div key={i} className="flex justify-between gap-4 py-3 text-sm"><div><p className="font-medium">{item.product_name}</p><p className="text-xs text-muted">{item.quantity} × {money(item.unit_price,receipt.currency)}</p></div><span>{money(item.line_total,receipt.currency)}</span></div>)}</div>
    <div className="space-y-2 text-sm"><div className="flex justify-between"><span className="text-muted">Total</span><strong>{money(receipt.total,receipt.currency)}</strong></div><div className="flex justify-between"><span className="text-muted">Paid</span><span>{money(receipt.amount_paid,receipt.currency)}</span></div><div className="flex justify-between"><span className="text-muted">Change</span><strong>{money(receipt.change_amount,receipt.currency)}</strong></div><div className="flex justify-between"><span className="text-muted">Payment</span><span className="capitalize">{receipt.payment_method.replace("_"," ")}</span></div></div>
    {receiptSettings.receipt_footer && <p className="mt-5 border-t border-dashed border-line pt-3 text-center text-xs text-muted">{receiptSettings.receipt_footer}</p>}
    <div className="mt-6 flex gap-2"><button onClick={() => window.print()} className="h-10 flex-1 rounded-lg border border-line text-sm">Print receipt</button><button onClick={() => setReceipt(null)} className="h-10 flex-1 rounded-lg bg-brand-700 text-sm font-medium text-white">New sale</button></div>
  </section>;

  return <div className="space-y-5">
    <div><p className="text-sm text-muted">Create a sale and record payment</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Point of sale</h1></div>
    {error && <div className="flex gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"><AlertCircle size={16}/>{error}</div>}
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      <section className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row"><input autoFocus value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search product name, generic name or scan barcode" className="h-10 min-w-0 flex-1 rounded-lg border-line bg-canvas text-sm"/><select value={currency} onChange={e=>setCurrency(e.target.value as "USD"|"KHR")} className="h-10 rounded-lg border-line text-sm"><option value="USD">USD ($)</option><option value="KHR">KHR (៛)</option></select></div>
        <div className="max-h-[65vh] overflow-y-auto divide-y divide-line">
          {loading ? <p className="p-8 text-center text-sm text-muted">Loading products…</p> : visible.map(product=><div key={product.id} className="flex items-center gap-3 px-4 py-3"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{product.name}</p><p className="mt-0.5 text-xs text-muted">{product.generic_name || product.category_name || product.unit} · {Number(product.stock_quantity)} {product.unit} available</p></div><div className="text-right"><p className="text-sm font-medium">{money(priceOf(product),currency)}</p><button onClick={()=>add(product)} disabled={Number(product.stock_quantity)<=0 || !priceOf(product)} className="mt-1 text-xs font-medium text-brand-700 disabled:text-muted">Add to sale</button></div></div>)}
          {!loading && !visible.length && <p className="p-8 text-center text-sm text-muted">No matching products.</p>}
        </div>
      </section>
      <section className="h-fit overflow-hidden rounded-xl border border-line bg-white">
        <div className="flex items-center justify-between border-b border-line px-4 py-3"><h2 className="text-sm font-semibold">Current sale</h2><span className="text-xs text-muted">{cart.length} items</span></div>
        <div className="max-h-[35vh] divide-y divide-line overflow-y-auto">
          {!cart.length ? <p className="px-4 py-10 text-center text-sm text-muted">Add products to begin.</p> : cart.map(line=><div key={line.product.id} className="flex items-center gap-2 px-4 py-3"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{line.product.name}</p><p className="text-xs text-muted">{money(priceOf(line.product),currency)} each</p></div><div className="flex items-center gap-1"><button onClick={()=>setQuantity(line.product.id,line.quantity-1)} className="rounded p-1 text-muted hover:bg-canvas"><Minus size={14}/></button><span className="w-6 text-center text-sm tabular-nums">{line.quantity}</span><button onClick={()=>setQuantity(line.product.id,line.quantity+1)} disabled={line.quantity>=Number(line.product.stock_quantity)} className="rounded p-1 text-muted hover:bg-canvas disabled:opacity-30"><PlusCircle size={14}/></button><button onClick={()=>setQuantity(line.product.id,0)} className="ml-1 rounded p-1 text-muted hover:bg-red-50 hover:text-red-600"><Trash2 size={14}/></button></div></div>)}
        </div>
        <div className="space-y-3 border-t border-line p-4">
          <div className="flex justify-between text-base"><span className="font-medium">Total</span><strong className="tabular-nums">{money(total.toFixed(2),currency)}</strong></div>
          <label className="block"><span className="mb-1 block text-xs font-medium text-muted">Payment method</span><select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)} className="h-10 w-full rounded-lg border-line text-sm"><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="card">Card</option><option value="other">Other</option></select></label>
          <label className="block"><span className="mb-1 block text-xs font-medium text-muted">Amount received ({currency})</span><input type="number" min={total} step="0.01" value={amountPaid} onChange={e=>setAmountPaid(e.target.value)} className="h-10 w-full rounded-lg border-line text-sm" placeholder={total.toFixed(2)}/></label>
          <div className="flex justify-between text-sm"><span className="text-muted">Change</span><span className="font-medium">{money(Math.max(0,Number(amountPaid||0)-total).toFixed(2),currency)}</span></div>
          <button onClick={()=>void checkout()} disabled={saving || !cart.length || Number(amountPaid)<total} className="h-11 w-full rounded-lg bg-brand-700 text-sm font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Processing…" : "Complete sale"}</button>
        </div>
      </section>
    </div>
  </div>;
}

function EmptySection({ section }: { section: Exclude<Section, "Overview" | "Inventory"> }) {
  const descriptions: Record<Exclude<Section, "Overview" | "Inventory">, string> = {
    "Point of sale": "The checkout workflow will use the product catalogue, verify stock on the server and record completed transactions.",
    Purchases: "Supplier records and stock receiving are the next inventory workflow after the catalogue.",
    Reports: "Daily and monthly reports will be connected to recorded transactions.",
    Settings: "Business details, language, currency and receipt preferences will live here.",
  };
  return <div className="max-w-2xl"><p className="text-sm text-muted">Workspace</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">{section}</h1><div className="mt-6 rounded-xl border border-line bg-white p-6"><p className="text-sm font-medium text-ink">Not available yet</p><p className="mt-2 text-sm leading-6 text-muted">{descriptions[section]}</p></div></div>;
}

const sectionPaths: Record<Section, string> = {
  "Overview": "/",
  "Point of sale": "/pos",
  "Inventory": "/inventory",
  "Purchases": "/purchases",
  "Reports": "/reports",
  "Settings": "/settings",
};

function sectionFromPath(pathname: string): Section {
  const match = (Object.entries(sectionPaths) as [Section, string][]).find(([, path]) => path === pathname);
  return match?.[0] ?? "Overview";
}

type AuthUser = { id: number; username: string; display_name: string; is_staff: boolean; is_superuser: boolean; groups: string[] };

function LoginScreen({ onLogin }: { onLogin: (user: AuthUser) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const user = await apiRequest<AuthUser>("auth/login/", { method: "POST", body: { username, password } });
      onLogin(user);
    } catch (err) {
      setError(err instanceof ApiError && typeof err.payload === "object" && err.payload !== null && "detail" in err.payload
        ? String((err.payload as {detail: unknown}).detail)
        : err instanceof Error ? err.message : "Unable to sign in.");
    } finally { setBusy(false); }
  };
  return <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
    <div className="w-full max-w-sm">
      <div className="mb-8 flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-700 text-white"><Store size={20}/></div><div><p className="text-base font-semibold text-ink">Pharmacy</p><p className="text-xs text-muted">Management system</p></div></div>
      <form onSubmit={submit} className="rounded-xl border border-line bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold tracking-tight text-ink">Sign in</h1>
        <p className="mt-1 text-sm text-muted">Enter your account details to continue.</p>
        {error && <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        <label className="mt-6 block text-sm font-medium text-ink">Username<input autoComplete="username" autoFocus required value={username} onChange={e=>setUsername(e.target.value)} className="mt-1.5 h-11 w-full rounded-lg border-line text-sm focus:border-brand-600 focus:ring-brand-600"/></label>
        <label className="mt-4 block text-sm font-medium text-ink">Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} className="mt-1.5 h-11 w-full rounded-lg border-line text-sm focus:border-brand-600 focus:ring-brand-600"/></label>
        <button disabled={busy} className="mt-6 h-11 w-full rounded-lg bg-brand-700 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60">{busy ? "Signing in…" : "Sign in"}</button>
        <p className="mt-4 text-center text-xs text-muted">Your session stays signed in on this device.</p>
      </form>
    </div>
  </main>;
}

export default function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  useEffect(() => {
    apiRequest<AuthUser>("auth/session/").then(setAuthUser).catch(() => setAuthUser(null)).finally(() => setAuthLoading(false));
  }, []);
  const signOut = async () => {
    try { await apiRequest<void>("auth/session/", { method: "DELETE" }); }
    finally { setAuthUser(null); setActive("Overview"); window.history.replaceState({}, "", "/"); }
  };
  const [active, setActive] = useState<Section>(() => sectionFromPath(window.location.pathname));
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handlePopState = () => setActive(sectionFromPath(window.location.pathname));
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = (section: Section) => {
    const path = sectionPaths[section];
    if (window.location.pathname !== path) window.history.pushState({ section }, "", path);
    setActive(section);
    setMobileOpen(false);
  };
  if (authLoading) return <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-muted">Checking your session…</div>;
  if (!authUser) return <LoginScreen onLogin={setAuthUser} />;
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-white lg:flex">
        <div className="flex h-[72px] items-center gap-3 border-b border-line px-5"><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-700 text-white"><Store size={18} /></div><div><p className="text-sm font-semibold text-ink">Pharmacy</p><p className="text-xs text-muted">Management</p></div></div>
        <div className="px-3 pt-6"><p className="px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Workspace</p><nav className="mt-2 space-y-1" aria-label="Main navigation">{navigation.map(({label,icon:Icon}) => <button key={label} onClick={() => navigate(label)} className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm transition ${active===label ? "bg-brand-50 font-medium text-brand-800" : "text-muted hover:bg-canvas hover:text-ink"}`}><Icon size={17} strokeWidth={1.8} />{label}</button>)}</nav></div>
        <div className="mt-auto border-t border-line p-4"><div className="flex items-center gap-2 rounded-lg px-2 py-2 text-xs text-muted"><CircleHelp size={15} />Help and support</div></div>
      </aside>
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur sm:px-7">
          <div className="flex items-center gap-3"><button className="rounded-lg p-2 text-muted hover:bg-canvas lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={20} /></button><div className="lg:hidden"><p className="text-sm font-semibold">Pharmacy</p><p className="text-[11px] text-muted">Management</p></div><div className="relative hidden md:block"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="h-9 w-64 rounded-lg border-line bg-canvas pl-9 text-sm placeholder:text-muted focus:border-brand-600 focus:ring-brand-600" placeholder="Search anything..." /></div></div>
          <div className="flex items-center gap-2"><button className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm text-muted hover:bg-canvas" aria-label="Language"><Languages size={16} /><span className="hidden sm:inline">EN</span><ChevronDown size={14} /></button><div className="hidden h-8 w-px bg-line sm:block" /><div className="flex items-center gap-2"><div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-800">{authUser.display_name.slice(0,2).toUpperCase()}</div><div className="hidden sm:block"><p className="text-xs font-medium">{authUser.display_name}</p><p className="text-[11px] text-muted">{authUser.is_superuser ? "Administrator" : authUser.groups.join(", ") || "Staff"}</p></div><button onClick={() => void signOut()} className="ml-1 rounded-lg border border-line px-3 py-2 text-xs font-medium text-muted hover:bg-canvas">Sign out</button></div></div>
        </header>
        <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 lg:px-9 lg:py-9">{active==="Overview" ? <Overview onNavigate={navigate} /> : active==="Inventory" ? <Inventory /> : active==="Point of sale" ? <PointOfSale /> : active==="Purchases" ? <Purchases /> : active==="Reports" ? <Reports /> : active==="Settings" ? <SettingsPage user={authUser} /> : <EmptySection section={active} />}</main>
      </div>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-ink/30 lg:hidden" onClick={() => setMobileOpen(false)}><div className="h-full w-72 bg-white shadow-xl" onClick={e => e.stopPropagation()}><div className="flex h-[72px] items-center justify-between border-b border-line px-5"><span className="text-sm font-semibold">Pharmacy</span><button onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-muted hover:bg-canvas" aria-label="Close navigation"><X size={18} /></button></div><nav className="space-y-1 p-3">{navigation.map(({label,icon:Icon}) => <button key={label} onClick={() => navigate(label)} className={`flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm ${active===label ? "bg-brand-50 font-medium text-brand-800" : "text-muted hover:bg-canvas"}`}><Icon size={17} />{label}</button>)}</nav></div></div>}
    </div>
  );
}
