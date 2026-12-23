import { useQuery } from "@tanstack/react-query";
import { apiList, apiRequest } from "../services/api";

export type Currency = "USD" | "KHR";
export type User = { username: string; display_name: string; is_superuser: boolean; groups: string[] };
export type Category = { id: string; name: string };
export type Price = { currency: Currency; selling_price: string };
export type Product = {
  id: string; category: string | null; category_name?: string; barcode: string;
  name: string; generic_name: string; description: string; unit: string;
  stock_quantity: string; low_stock_threshold: string; average_cost_usd: string;
  track_expiry: boolean; is_active: boolean; prices: Price[];
};
export type Supplier = { id: string; name: string };
export type PharmacySettings = {
  pharmacy_name: string; phone: string; email: string; address: string;
  default_currency: Currency; khr_per_usd: string; khr_rounding_increment: number;
  low_stock_default: string; expiry_warning_days: number; language: "en" | "km";
  receipt_header: string; receipt_footer: string;
};

export const canManage = (user: User) =>
  user.is_superuser || user.groups.some(group => group === "Administrator" || group === "Manager");

export function money(value: string | number | undefined, currency: Currency = "USD") {
  if (value === undefined || value === "") return "Not set";
  return currency === "USD"
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value))
    : `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(value))} ៛`;
}
export const quantity = (value: string | number) => Number(value).toLocaleString("en-US");
export const sellingPrice = (product: Product, currency: Currency) => {
  const price = product.prices.find(p => p.currency === currency)?.selling_price;
  return price && Number(price) > 0 ? price : undefined;
};
export const isLow = (p: Product) => Number(p.stock_quantity) <= Number(p.low_stock_threshold);

/** Today in the pharmacy's time zone, as YYYY-MM-DD. */
export const businessDate = (offsetDays = 0) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Phnom_Penh" }).format(new Date(Date.now() + offsetDays * 86_400_000));

export const useProducts = () => useQuery({
  queryKey: ["products"], queryFn: () => apiList<Product>("products/"), refetchOnWindowFocus: "always",
});
export const useCategories = () => useQuery({
  queryKey: ["categories"], queryFn: () => apiList<Category>("categories/"), staleTime: 5 * 60_000,
});
export const useSuppliers = () => useQuery({
  queryKey: ["suppliers"], queryFn: () => apiList<Supplier>("suppliers/?active=true"), staleTime: 5 * 60_000,
});
export const useSettings = () => useQuery({
  queryKey: ["settings"], queryFn: () => apiRequest<PharmacySettings>("settings/pharmacy/"), staleTime: 5 * 60_000,
});

export type Report = {
  period: { start_date: string; end_date: string };
  sales: { transactions: number; units_sold: string; by_currency: { currency: Currency; total: string; transactions: number }[] };
  daily_sales: { date: string; currency: Currency; total: string }[];
  payment_methods: { method: string; currency: Currency; transactions: number; total: string }[];
  top_products: { product_name: string; currency: Currency; quantity: string; revenue: string }[];
  purchases: { count: number; spend_usd: string };
  inventory: { active_products: number; units_on_hand: string; stock_value_usd: string; low_stock_products: number; expired_batches: number; expiring_batches: number; expiry_warning_days: number };
};
export const useReport = (start: string, end: string, enabled = true) => useQuery({
  queryKey: ["report", start, end], enabled,
  queryFn: () => apiRequest<Report>(`reports/overview/?start_date=${start}&end_date=${end}`),
});
