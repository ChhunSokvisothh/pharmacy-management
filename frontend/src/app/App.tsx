import { useState } from "react";
import {
  Activity,
  ArrowDownToLine,
  BarChart3,
  ChevronDown,
  CircleHelp,
  ClipboardList,
  Languages,
  LayoutDashboard,
  Menu,
  Package,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Store,
  X,
} from "lucide-react";

type Section = "Overview" | "Point of sale" | "Inventory" | "Purchases" | "Reports" | "Settings";

const navigation: { label: Section; icon: typeof LayoutDashboard }[] = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Point of sale", icon: ShoppingCart },
  { label: "Inventory", icon: Package },
  { label: "Purchases", icon: ArrowDownToLine },
  { label: "Reports", icon: BarChart3 },
  { label: "Settings", icon: Settings },
];

function Overview() {
  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted">Tuesday, December 23, 2026</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Overview</h1>
          <p className="mt-1 text-sm text-muted">A quick look at today's pharmacy activity.</p>
        </div>
        <button className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 text-sm font-medium text-white transition hover:bg-brand-800">
          <Plus size={16} strokeWidth={2} />
          New sale
        </button>
      </div>

      <section aria-label="Today's summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Today's sales", value: "$0.00", note: "No completed transactions", icon: ShoppingCart },
          { label: "Transactions", value: "0", note: "Completed today", icon: ClipboardList },
          { label: "Estimated gross profit", value: "$0.00", note: "Based on recorded costs", icon: Activity },
          { label: "Low stock items", value: "0", note: "Need a stock check", icon: Package },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="rounded-xl border border-line bg-white p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted">{item.label}</p>
                <Icon size={17} className="text-muted" strokeWidth={1.8} />
              </div>
              <p className="mt-4 text-2xl font-semibold tracking-tight text-ink">{item.value}</p>
              <p className="mt-1 text-xs text-muted">{item.note}</p>
            </div>
          );
        })}
      </section>

      <section className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink">Recent sales</h2>
            <p className="mt-1 text-xs text-muted">Your latest completed transactions will appear here.</p>
          </div>
          <button className="text-sm font-medium text-brand-700 hover:text-brand-800">View all sales</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-canvas text-xs font-medium text-muted">
              <tr>
                <th className="px-5 py-3">Invoice</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Payment</th>
                <th className="px-5 py-3 text-right">Total</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center">
                  <div className="mx-auto flex max-w-sm flex-col items-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-canvas text-muted">
                      <ClipboardList size={18} />
                    </div>
                    <p className="mt-3 font-medium text-ink">No sales recorded yet</p>
                    <p className="mt-1 text-xs text-muted">Completed sales will be listed here once checkout is connected.</p>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function EmptySection({ section }: { section: Exclude<Section, "Overview"> }) {
  const descriptions: Record<Exclude<Section, "Overview">, string> = {
    "Point of sale": "Product search, cart and checkout will be built in the POS milestone.",
    Inventory: "Products, stock movements and expiry tracking will be added in the inventory milestone.",
    Purchases: "Supplier records and stock receiving will be added after the inventory foundation.",
    Reports: "Daily and monthly sales reports will be connected to real transaction data.",
    Settings: "Business details, language, currency and receipt preferences will live here.",
  };

  return (
    <div className="max-w-2xl">
      <p className="text-sm text-muted">Workspace</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">{section}</h1>
      <div className="mt-6 rounded-xl border border-line bg-white p-6">
        <p className="text-sm font-medium text-ink">This section is not implemented yet</p>
        <p className="mt-2 text-sm leading-6 text-muted">{descriptions[section]}</p>
      </div>
    </div>
  );
}

export default function App() {
  const [active, setActive] = useState<Section>("Overview");
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-white lg:flex">
        <div className="flex h-[72px] items-center gap-3 border-b border-line px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-700 text-white">
            <Store size={18} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">Pharmacy</p>
            <p className="text-xs text-muted">Management</p>
          </div>
        </div>
        <div className="px-3 pt-6">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Workspace</p>
          <nav className="mt-2 space-y-1" aria-label="Main navigation">
            {navigation.map(({ label, icon: Icon }) => (
              <button
                key={label}
                onClick={() => setActive(label)}
                className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm transition ${active === label ? "bg-brand-50 font-medium text-brand-800" : "text-muted hover:bg-canvas hover:text-ink"}`}
              >
                <Icon size={17} strokeWidth={1.8} />
                {label}
              </button>
            ))}
          </nav>
        </div>
        <div className="mt-auto border-t border-line p-4">
          <div className="flex items-center gap-2 rounded-lg px-2 py-2 text-xs text-muted">
            <CircleHelp size={15} />
            Help and support
          </div>
        </div>
      </aside>

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur sm:px-7">
          <div className="flex items-center gap-3">
            <button className="rounded-lg p-2 text-muted hover:bg-canvas lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
              <Menu size={20} />
            </button>
            <div className="lg:hidden">
              <p className="text-sm font-semibold">Pharmacy</p>
              <p className="text-[11px] text-muted">Management</p>
            </div>
            <div className="relative hidden md:block">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input className="h-9 w-64 rounded-lg border-line bg-canvas pl-9 text-sm placeholder:text-muted focus:border-brand-600 focus:ring-brand-600" placeholder="Search anything..." />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm text-muted hover:bg-canvas" aria-label="Language">
              <Languages size={16} />
              <span className="hidden sm:inline">EN</span>
              <ChevronDown size={14} />
            </button>
            <div className="hidden h-8 w-px bg-line sm:block" />
            <button className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-canvas">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-800">PH</span>
              <span className="hidden sm:block">
                <span className="block text-xs font-medium">Pharmacy Admin</span>
                <span className="block text-[11px] text-muted">Administrator</span>
              </span>
              <ChevronDown size={14} className="hidden text-muted sm:block" />
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 lg:px-9 lg:py-9">
          {active === "Overview" ? <Overview /> : <EmptySection section={active} />}
        </main>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-ink/30 lg:hidden" onClick={() => setMobileOpen(false)}>
          <div className="h-full w-72 bg-white shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex h-[72px] items-center justify-between border-b border-line px-5">
              <span className="text-sm font-semibold">Pharmacy</span>
              <button onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-muted hover:bg-canvas" aria-label="Close navigation">
                <X size={18} />
              </button>
            </div>
            <nav className="space-y-1 p-3" aria-label="Mobile navigation">
              {navigation.map(({ label, icon: Icon }) => (
                <button
                  key={label}
                  onClick={() => { setActive(label); setMobileOpen(false); }}
                  className={`flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm ${active === label ? "bg-brand-50 font-medium text-brand-800" : "text-muted hover:bg-canvas"}`}
                >
                  <Icon size={17} />
                  {label}
                </button>
              ))}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}
