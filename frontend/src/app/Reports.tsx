import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, BarChart3, Download, Package, RefreshCw, ShoppingBag, TrendingUp } from "lucide-react";
import { apiDownload, apiRequest } from "../services/api";

type Report = {
  period: { start_date: string; end_date: string };
  sales: { transactions: number; units_sold: string; by_currency: { currency: "USD" | "KHR"; total: string; transactions: number }[] };
  daily_sales: { date: string; currency: "USD" | "KHR"; total: string; transactions: number }[];
  payment_methods: { method: string; currency: "USD" | "KHR"; transactions: number; total: string }[];
  top_products: { product_name: string; currency: "USD" | "KHR"; quantity: string; revenue: string }[];
  purchases: { count: number; spend_usd: string };
  inventory: { active_products: number; units_on_hand: string; stock_value_usd: string; low_stock_products: number; expired_batches: number; expiring_batches_90_days: number };
};

const money = (value: string | number, currency: "USD" | "KHR") => currency === "USD"
  ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value))
  : "៛" + new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(value));
const shortDate = (value: string) => new Date(value + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
const today = new Date();
const dateValue = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const initialEnd = dateValue(today);
const initialStartDate = new Date(today); initialStartDate.setDate(today.getDate() - 29);
const initialStart = dateValue(initialStartDate);

export default function Reports() {
  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const query = new URLSearchParams({ start_date: startDate, end_date: endDate });
      setReport(await apiRequest<Report>(`reports/overview/?${query.toString()}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load reports.");
    } finally { setLoading(false); }
  }, [startDate, endDate]);
  useEffect(() => { void load(); }, [load]);

  const days = useMemo(() => {
    if (!report) return [];
    const keys = Array.from(new Set(report.daily_sales.map(row => row.date))).sort();
    return keys.map(day => ({
      date: day,
      USD: Number(report.daily_sales.find(row => row.date === day && row.currency === "USD")?.total ?? 0),
      KHR: Number(report.daily_sales.find(row => row.date === day && row.currency === "KHR")?.total ?? 0),
    }));
  }, [report]);
  const maxUsd = Math.max(1, ...days.map(day => day.USD));
  const maxKhr = Math.max(1, ...days.map(day => day.KHR));

  const exportCsv = async () => {
    setExporting(true); setError("");
    try { await apiDownload(`reports/sales.csv?${new URLSearchParams({ start_date: startDate, end_date: endDate }).toString()}`); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not export sales."); }
    finally { setExporting(false); }
  };

  return <div className="space-y-6">
    <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
      <div><p className="text-sm text-muted">Sales, purchasing and stock performance</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Reports</h1><p className="mt-1 text-sm text-muted">Figures are calculated from completed transactions and current inventory.</p></div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs font-medium text-muted">From<input type="date" value={startDate} max={endDate} onChange={e => setStartDate(e.target.value)} className="mt-1 block h-10 rounded-lg border-line bg-white text-sm text-ink"/></label>
        <label className="text-xs font-medium text-muted">To<input type="date" value={endDate} min={startDate} max={initialEnd} onChange={e => setEndDate(e.target.value)} className="mt-1 block h-10 rounded-lg border-line bg-white text-sm text-ink"/></label>
        <button onClick={() => void load()} disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium text-ink hover:bg-canvas disabled:opacity-50"><RefreshCw size={15}/> Refresh</button>
        <button onClick={() => void exportCsv()} disabled={exporting || loading} className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-700 px-3 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"><Download size={15}/>{exporting ? "Exporting…" : "Export CSV"}</button>
      </div>
    </div>
    {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"><AlertCircle size={16} className="mt-0.5 shrink-0"/>{error}</div>}
    {loading && !report ? <div className="rounded-xl border border-line bg-white p-12 text-center text-sm text-muted">Loading report data…</div> : report && <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-line py-3 text-xs text-muted"><span>Period <strong className="ml-1 font-medium text-ink">{shortDate(report.period.start_date)} – {shortDate(report.period.end_date)}</strong></span><span>{report.sales.transactions.toLocaleString()} completed transactions</span><span>{Number(report.sales.units_sold).toLocaleString()} units sold</span></div>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-line bg-white p-4"><div className="flex items-center gap-2 text-xs text-muted"><TrendingUp size={15}/> Sales revenue</div>{report.sales.by_currency.length ? report.sales.by_currency.map(row=><p key={row.currency} className="mt-2 text-xl font-semibold tabular-nums text-ink">{money(row.total,row.currency)}</p>) : <p className="mt-2 text-xl font-semibold text-ink">—</p>}<p className="mt-1 text-xs text-muted">{report.sales.transactions} transactions</p></div>
        <div className="rounded-xl border border-line bg-white p-4"><div className="flex items-center gap-2 text-xs text-muted"><ShoppingBag size={15}/> Purchases received</div><p className="mt-2 text-xl font-semibold tabular-nums text-ink">{money(report.purchases.spend_usd,"USD")}</p><p className="mt-1 text-xs text-muted">{report.purchases.count} purchase records · converted at recorded rates</p></div>
        <div className="rounded-xl border border-line bg-white p-4"><div className="flex items-center gap-2 text-xs text-muted"><Package size={15}/> Inventory value</div><p className="mt-2 text-xl font-semibold tabular-nums text-ink">{money(report.inventory.stock_value_usd,"USD")}</p><p className="mt-1 text-xs text-muted">{Number(report.inventory.units_on_hand).toLocaleString()} units across {report.inventory.active_products} products</p></div>
        <div className="rounded-xl border border-line bg-white p-4"><div className="flex items-center gap-2 text-xs text-muted"><BarChart3 size={15}/> Stock attention</div><p className="mt-2 text-xl font-semibold tabular-nums text-ink">{report.inventory.low_stock_products}</p><p className="mt-1 text-xs text-muted">Low stock products · {report.inventory.expired_batches} expired batches</p></div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          <div className="border-b border-line px-5 py-4"><h2 className="text-sm font-semibold text-ink">Daily sales</h2><p className="mt-1 text-xs text-muted">USD and KHR are shown separately; they are not combined.</p></div>
          {days.length ? <div className="space-y-3 p-5">{days.slice(-14).map(day=><div key={day.date} className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-3"><span className="text-xs text-muted">{shortDate(day.date)}</span><div className="space-y-1.5"><div className="flex h-3 items-center gap-2"><div className="h-2.5 rounded-sm bg-brand-600" style={{width:`${day.USD/maxUsd*100}%`,minWidth:day.USD ? 2 : 0}}/><span className="text-[11px] tabular-nums text-muted">{day.USD ? money(day.USD,"USD") : ""}</span></div><div className="flex h-3 items-center gap-2"><div className="h-2.5 rounded-sm bg-slate-400" style={{width:`${day.KHR/maxKhr*100}%`,minWidth:day.KHR ? 2 : 0}}/><span className="text-[11px] tabular-nums text-muted">{day.KHR ? money(day.KHR,"KHR") : ""}</span></div></div></div>)}</div> : <div className="p-10 text-center text-sm text-muted">No completed sales in this period.</div>}
          <div className="flex gap-5 border-t border-line px-5 py-3 text-xs text-muted"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-brand-600"/>USD</span><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-slate-400"/>KHR</span></div>
        </div>
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          <div className="border-b border-line px-5 py-4"><h2 className="text-sm font-semibold text-ink">Payment methods</h2><p className="mt-1 text-xs text-muted">Transaction count and totals by currency.</p></div>
          {report.payment_methods.length ? <div className="divide-y divide-line">{report.payment_methods.map((row,index)=><div key={row.method+row.currency} className="flex items-center justify-between gap-3 px-5 py-3"><div><p className="text-sm font-medium capitalize text-ink">{row.method.replace("_"," ")}</p><p className="mt-0.5 text-xs text-muted">{row.transactions} transactions · {row.currency}</p></div><p className="text-sm font-medium tabular-nums text-ink">{money(row.total,row.currency)}</p></div>)}</div> : <div className="p-10 text-center text-sm text-muted">No payment records for this period.</div>}
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
        <div className="overflow-hidden rounded-xl border border-line bg-white"><div className="border-b border-line px-5 py-4"><h2 className="text-sm font-semibold text-ink">Best-selling products</h2><p className="mt-1 text-xs text-muted">Ranked by recorded revenue, separated by currency.</p></div><div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-sm"><thead className="bg-canvas text-xs text-muted"><tr><th className="px-5 py-3">Product</th><th className="px-5 py-3 text-right">Quantity</th><th className="px-5 py-3 text-right">Revenue</th></tr></thead><tbody className="divide-y divide-line">{report.top_products.map((row,index)=><tr key={row.product_name+row.currency+index}><td className="px-5 py-3 font-medium text-ink">{row.product_name}<span className="ml-2 text-xs font-normal text-muted">{row.currency}</span></td><td className="px-5 py-3 text-right tabular-nums">{Number(row.quantity).toLocaleString()}</td><td className="px-5 py-3 text-right tabular-nums">{money(row.revenue,row.currency)}</td></tr>)}{!report.top_products.length && <tr><td colSpan={3} className="p-8 text-center text-muted">No product sales in this period.</td></tr>}</tbody></table></div></div>
        <div className="overflow-hidden rounded-xl border border-line bg-white"><div className="border-b border-line px-5 py-4"><h2 className="text-sm font-semibold text-ink">Expiry monitoring</h2><p className="mt-1 text-xs text-muted">Remaining stock batches with an expiry date.</p></div><div className="divide-y divide-line"><div className="flex items-center justify-between px-5 py-4"><span className="text-sm text-ink">Expired batches</span><strong className="text-sm tabular-nums text-red-700">{report.inventory.expired_batches}</strong></div><div className="flex items-center justify-between px-5 py-4"><span className="text-sm text-ink">Expiring within 90 days</span><strong className="text-sm tabular-nums text-amber-700">{report.inventory.expiring_batches_90_days}</strong></div><div className="flex items-center justify-between px-5 py-4"><span className="text-sm text-ink">Low-stock products</span><strong className="text-sm tabular-nums text-ink">{report.inventory.low_stock_products}</strong></div></div><p className="px-5 py-3 text-xs text-muted">Inventory figures are current snapshots, not historical balances for the selected date range.</p></div>
      </section>
    </>}
  </div>;
}
