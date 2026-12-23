import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { businessDate, canManage, isLow, money, quantity, useProducts, useReport, useSettings } from "../lib/data";
import type { User } from "../lib/data";
import { errorMessage } from "../services/api";
import { Alert, EmptyRow, PageHeader } from "../components/ui";

export default function Overview({ user }: { user: User }) {
  const today = businessDate();
  const settings = useSettings();
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Phnom_Penh" }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const manager = canManage(user);
  const report = useReport(today, today, manager);
  const products = useProducts();
  const low = (products.data ?? []).filter(p => p.is_active && isLow(p))
    .sort((a, b) => Number(a.stock_quantity) - Number(b.stock_quantity));
  const data = report.data;
  const error = products.error ?? report.error ?? settings.error;

  return <div className="space-y-6">
    <PageHeader title={`${greeting}, Clement`} note={`Welcome to Clément AOSOT Pharmacy · ${new Intl.DateTimeFormat("en", { dateStyle: "full", timeZone: "Asia/Phnom_Penh" }).format(new Date())}`}>
      <Link to="/pos" className="btn-primary"><Plus size={18} />New sale</Link>
    </PageHeader>
    {error && <Alert>{errorMessage(error)}</Alert>}
    {data && <dl className="flex flex-wrap gap-x-12 gap-y-4 border-y border-line py-4">
      <div><dt className="text-sm text-muted">Sales today</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">
        {data.sales.by_currency.length ? data.sales.by_currency.map(row => <span key={row.currency} className="mr-5">{money(row.total, row.currency)}</span>) : "None yet"}
      </dd></div>
      <div><dt className="text-sm text-muted">Transactions</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{data.sales.transactions}</dd></div>
      {(data.inventory.expired_batches > 0 || data.inventory.expiring_batches > 0) && <div><dt className="text-sm text-muted">Expiry</dt>
        <dd className="mt-1 text-sm"><span className="font-semibold text-red-700">{data.inventory.expired_batches} expired</span>, {data.inventory.expiring_batches} expiring within {data.inventory.expiry_warning_days} days (batches)</dd></div>}
    </dl>}
    <section className="panel">
      <div className="flex items-center justify-between gap-3 px-4 py-2">
        <h2 className="font-semibold">Running low</h2>
        <Link to="/inventory?filter=low" className="btn">View all {low.length}</Link>
      </div>
      <table className="table">
        <thead><tr><th>Product</th><th className="num">In stock</th><th className="num">Alert at</th></tr></thead>
        <tbody>
          {products.isPending ? <EmptyRow columns={3}>Loading…</EmptyRow>
            : low.length === 0 ? <EmptyRow columns={3}>{products.data?.length ? "Nothing is running low." : "Add products in Inventory to get started."}</EmptyRow>
            : low.slice(0, 8).map(p => <tr key={p.id}><td className="font-medium">{p.name}</td><td className="num text-amber-800">{quantity(p.stock_quantity)} {p.unit}</td><td className="num text-muted">{quantity(p.low_stock_threshold)}</td></tr>)}
        </tbody>
      </table>
    </section>
  </div>;
}
