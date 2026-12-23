import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Download } from "lucide-react";
import { apiDownload, errorMessage } from "../services/api";
import { businessDate, money, quantity, useReport } from "../lib/data";
import { Alert, EmptyRow, PageHeader } from "../components/ui";

export default function Reports() {
  const [params, setParams] = useSearchParams();
  const today = businessDate();
  const start = params.get("from") || businessDate(-29);
  const end = params.get("to") || today;
  const setRange = (from: string, to: string) => setParams({ from, to }, { replace: true });
  const report = useReport(start, end);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const data = report.data;

  const exportCsv = async () => {
    setExporting(true); setExportError("");
    try { await apiDownload(`reports/sales.csv?start_date=${start}&end_date=${end}`); }
    catch (err) { setExportError(errorMessage(err)); }
    finally { setExporting(false); }
  };
  const days = [...new Set(data?.daily_sales.map(r => r.date))].sort().reverse();
  const dayTotal = (date: string, currency: "USD" | "KHR") => data?.daily_sales.find(r => r.date === date && r.currency === currency)?.total ?? 0;

  return <div className="space-y-5">
    <PageHeader title="Reports">
      <button className="btn-primary" disabled={exporting} onClick={() => void exportCsv()}><Download size={18} />{exporting ? "Exporting…" : "Export sales CSV"}</button>
    </PageHeader>
    <div className="flex flex-wrap items-end gap-2">
      {([["Today", 0], ["7 days", -6], ["30 days", -29]] as const).map(([label, offset]) => <button key={label} className={start === businessDate(offset) && end === today ? "btn-primary" : "btn"} onClick={() => setRange(businessDate(offset), today)}>{label}</button>)}
      <label className="text-sm">From<input type="date" className="input block" value={start} max={end} onChange={e => e.target.value && setRange(e.target.value, end)} /></label>
      <label className="text-sm">To<input type="date" className="input block" value={end} min={start} max={today} onChange={e => e.target.value && setRange(start, e.target.value)} /></label>
    </div>
    {(report.error || exportError) && <Alert>{exportError || errorMessage(report.error)}</Alert>}
    {report.isPending && <p className="p-10 text-center text-muted">Loading report…</p>}
    {data && <>
      <dl className="flex flex-wrap gap-x-10 gap-y-4 border-y border-line py-4 [&_dd]:text-xl [&_dd]:font-semibold [&_dd]:tabular-nums [&_dt]:text-sm [&_dt]:text-muted">
        <div><dt>Sales</dt>{data.sales.by_currency.length ? data.sales.by_currency.map(r => <dd key={r.currency}>{money(r.total, r.currency)}</dd>) : <dd>None</dd>}</div>
        <div><dt>Transactions</dt><dd>{data.sales.transactions}</dd></div>
        <div><dt>Purchases (USD equivalent)</dt><dd>{money(data.purchases.spend_usd)}</dd></div>
        <div><dt>Stock value now, at cost</dt><dd>{money(data.inventory.stock_value_usd)}</dd></div>
        <div><dt>Expired batches now</dt><dd className="text-red-700">{data.inventory.expired_batches}</dd></div>
        <div><dt>Expiring in {data.inventory.expiry_warning_days} days</dt><dd>{data.inventory.expiring_batches}</dd></div>
      </dl>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <section className="panel"><h2 className="px-4 py-3 font-semibold">Sales by day</h2>
          <div className="max-h-96 overflow-y-auto"><table className="table"><thead><tr><th>Date</th><th className="num">USD</th><th className="num">KHR</th></tr></thead><tbody>
            {days.length ? days.map(d => <tr key={d}><td>{d}</td><td className="num">{money(dayTotal(d, "USD"), "USD")}</td><td className="num">{money(dayTotal(d, "KHR"), "KHR")}</td></tr>) : <EmptyRow columns={3}>No sales in this period.</EmptyRow>}
          </tbody></table></div></section>
        <section className="panel"><h2 className="px-4 py-3 font-semibold">Payment methods</h2><table className="table"><thead><tr><th>Method</th><th className="num">Sales</th><th className="num">Total</th></tr></thead><tbody>
          {data.payment_methods.length ? data.payment_methods.map(r => <tr key={r.method + r.currency}><td className="capitalize">{r.method.replace("_", " ")}</td><td className="num">{r.transactions}</td><td className="num">{money(r.total, r.currency)}</td></tr>) : <EmptyRow columns={3}>No payments in this period.</EmptyRow>}
        </tbody></table></section>
        <section className="panel xl:col-span-2"><h2 className="px-4 py-3 font-semibold">Best-selling products</h2><table className="table"><thead><tr><th>Product</th><th className="num">Quantity</th><th className="num">Revenue</th></tr></thead><tbody>
          {data.top_products.length ? data.top_products.map(r => <tr key={r.product_name + r.currency}><td>{r.product_name}</td><td className="num">{quantity(r.quantity)}</td><td className="num">{money(r.revenue, r.currency)}</td></tr>) : <EmptyRow columns={3}>No sales in this period.</EmptyRow>}
        </tbody></table></section>
      </div>
    </>}
  </div>;
}
