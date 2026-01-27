"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import { AccessDenied } from "@/components/AccessDenied";
import type { Order } from "@/lib/orderService";
import type { Product, Variant, VariantStock, Lot } from "@/lib/stockService";
import {
  ArrowLeft,
  BarChart3,
  TrendingUp,
  TrendingDown,
  Package,
  DollarSign,
} from "lucide-react";

function thb(n: number) {
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
}

function num(n: number) {
  return new Intl.NumberFormat("th-TH").format(n || 0);
}

function getDateKey(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function ReportsPage() {
  const { user, loading } = useAuth();
  const { can, loading: permLoading } = usePermissions();
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [variantStock, setVariantStock] = useState<VariantStock[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);

  useEffect(() => {
    if (!user) return;

    const unsubs: Array<() => void> = [];

    if (can("orders", "read")) {
      const unsubOrders = onSnapshot(
        query(collection(db, COL.orders), orderBy("createdAt", "desc")),
        (snap) => setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order)))
      );
      unsubs.push(unsubOrders);
    } else {
      setOrders([]);
    }

    if (can("stock", "read")) {
      const unsubProducts = onSnapshot(
        query(collection(db, COL.products), orderBy("product_name")),
        (snap) => setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)))
      );

      const unsubVariants = onSnapshot(
        query(collection(db, COL.variants), orderBy("variant_name")),
        (snap) => setVariants(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Variant)))
      );

      const unsubStock = onSnapshot(
        collection(db, COL.variantStock),
        (snap) => setVariantStock(snap.docs.map((d) => ({ id: d.id, ...d.data() } as VariantStock)))
      );

      const unsubLots = onSnapshot(
        query(collection(db, COL.lots), orderBy("expire_date")),
        (snap) => setLots(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Lot)))
      );

      unsubs.push(unsubProducts, unsubVariants, unsubStock, unsubLots);
    } else {
      setProducts([]);
      setVariants([]);
      setVariantStock([]);
      setLots([]);
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [user, can]);

  const productById = useMemo(() => {
    const m: Record<string, Product> = {};
    for (const p of products) m[p.product_id] = p;
    return m;
  }, [products]);

  const variantById = useMemo(() => {
    const m: Record<string, Variant> = {};
    for (const v of variants) m[v.variant_id] = v;
    return m;
  }, [variants]);

  const stats = useMemo(() => {
    const totalSales = orders.reduce((sum, o) => sum + (o.total || 0), 0);
    const totalOrders = orders.length;

    const stockByVariant: Record<string, number> = {};
    for (const s of variantStock) {
      stockByVariant[s.variant_id] = (stockByVariant[s.variant_id] || 0) + (s.quantity || 0);
    }

    let totalStockValue = 0;
    for (const lot of lots) {
      totalStockValue += (lot.quantity || 0) * (lot.cost_price || 0);
    }

    const topSales: Record<string, { id: string; name: string; qty: number; revenue: number }> = {};
    orders.forEach((o) => {
      o.items.forEach((item) => {
        const variantId = item.variant_id || "";
        const variant = variantId ? variantById[variantId] : undefined;
        const productId = variant?.product_id || item.product_id || "";
        const product = productId ? productById[productId] : undefined;
        const variantName = variant?.variant_name || item.variant_name || "";
        const productName = product?.product_name || item.product_name || "";
        const display = [productName, variantName].filter(Boolean).join(" - ") || "Unknown variant";
        const key = variantId || [productName, variantName].filter(Boolean).join("__") || "unknown";
        if (!topSales[key]) topSales[key] = { id: key, name: display, qty: 0, revenue: 0 };
        topSales[key].qty += item.quantity;
        topSales[key].revenue += item.total;
      });
    });

    const topVariants = Object.values(topSales).sort((a, b) => b.revenue - a.revenue).slice(0, 6);

    const lowStock = variants
      .map((v) => {
        const qty = stockByVariant[v.variant_id] || 0;
        const product = productById[v.product_id];
        const name = [product?.product_name, v.variant_name].filter(Boolean).join(" - ") || v.variant_name || v.variant_id;
        return {
          id: v.variant_id,
          name,
          qty,
          reorder: v.reorder_point || 0,
          unit: v.unit || "-",
        };
      })
      .filter((v) => v.reorder > 0 && v.qty <= v.reorder)
      .sort((a, b) => a.qty - b.qty);

    return {
      totalSales,
      totalOrders,
      totalStockValue,
      topVariants,
      lowStockCount: lowStock.length,
      lowStockItems: lowStock.slice(0, 6),
    };
  }, [orders, variants, variantStock, lots, productById, variantById]);

  const salesSeries = useMemo(() => {
    const days: Array<{ key: string; label: string; revenue: number; orders: number }> = [];
    const today = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = getDateKey(d);
      const label = d.toLocaleDateString("th-TH", { day: "2-digit", month: "short" });
      days.push({ key, label, revenue: 0, orders: 0 });
    }
    const byKey = new Map(days.map((d) => [d.key, d]));
    for (const order of orders) {
      const ts = (order.orderedAt || order.createdAt) as any;
      const date = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null;
      if (!date) continue;
      const key = getDateKey(date);
      const bucket = byKey.get(key);
      if (!bucket) continue;
      bucket.revenue += order.total || 0;
      bucket.orders += 1;
    }
    const max = Math.max(1, ...days.map((d) => d.revenue));
    const total7d = days.reduce((sum, d) => sum + d.revenue, 0);
    return { days, max, total7d };
  }, [orders]);

  const canReadOrders = can("orders", "read");
  const canReadStock = can("stock", "read");

  if (loading || permLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm text-slate-600">Loading...</div>
      </div>
    );
  }

  if (!can("reports", "read")) {
    return <AccessDenied message="Access denied" />;
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-10">
        <div className="flex items-center gap-4">
          <Link href="/">
            <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
              <ArrowLeft size={20} className="text-slate-600" />
            </button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <BarChart3 className="text-emerald-600" /> Reports
            </h1>
            <p className="text-slate-500 text-sm mt-1">Overview of sales and stock</p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {canReadOrders && (
            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="bg-emerald-100 text-emerald-600 p-2 rounded-lg">
                  <DollarSign size={20} />
                </div>
                <span className="text-sm text-slate-500">Total Sales</span>
              </div>
              <div className="text-2xl font-bold text-emerald-600">{thb(stats.totalSales)}</div>
            </div>
          )}

          {canReadOrders && (
            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="bg-blue-100 text-blue-600 p-2 rounded-lg">
                  <TrendingUp size={20} />
                </div>
                <span className="text-sm text-slate-500">Orders</span>
              </div>
              <div className="text-2xl font-bold text-slate-800">{num(stats.totalOrders)}</div>
            </div>
          )}

          {canReadStock && (
            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="bg-purple-100 text-purple-600 p-2 rounded-lg">
                  <Package size={20} />
                </div>
                <span className="text-sm text-slate-500">Stock Value</span>
              </div>
              <div className="text-2xl font-bold text-slate-800">{thb(stats.totalStockValue)}</div>
            </div>
          )}

          {canReadStock && (
            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="bg-rose-100 text-rose-600 p-2 rounded-lg">
                  <TrendingDown size={20} />
                </div>
                <span className="text-sm text-slate-500">Low Stock Variants</span>
              </div>
              <div className="text-2xl font-bold text-rose-600">{num(stats.lowStockCount)}</div>
            </div>
          )}
        </div>

        {(canReadOrders || canReadStock) && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {canReadOrders && (
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-lg font-bold text-slate-800">Sales Trend (7 days)</h2>
                    <p className="text-xs text-slate-500">Revenue by day</p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Last 7 days</div>
                    <div className="text-sm font-semibold text-emerald-600">{thb(salesSeries.total7d)}</div>
                  </div>
                </div>
                <div className="flex items-end gap-3 h-44">
                  {salesSeries.days.map((day) => {
                    const height = Math.max(6, Math.round((day.revenue / salesSeries.max) * 100));
                    return (
                      <div key={day.key} className="flex-1 flex flex-col items-center gap-2">
                        <div className="w-full h-28 rounded-2xl bg-slate-100/80 border border-slate-100 p-2 flex items-end">
                          <div
                            className="w-full rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600"
                            style={{ height: `${height}%` }}
                            title={`${thb(day.revenue)} • ${num(day.orders)} orders`}
                          />
                        </div>
                        <div className="text-[11px] text-slate-500">{day.label}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {canReadStock && (
              <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-800">Low Stock</h2>
                    <p className="text-xs text-slate-500">Reorder list (top 6)</p>
                  </div>
                  <Link href="/stock/alerts" className="text-blue-600 text-xs font-medium hover:underline">
                    View all →
                  </Link>
                </div>
                <div className="overflow-hidden rounded-xl border border-slate-100">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Variant</th>
                        <th className="px-3 py-2 text-right font-medium">Qty</th>
                        <th className="px-3 py-2 text-right font-medium">Reorder</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.lowStockItems.map((item) => (
                        <tr key={item.id} className="border-t border-slate-100">
                          <td className="px-3 py-2">
                            <div className="text-sm font-medium text-slate-800">{item.name}</div>
                            <div className="text-xs text-slate-400">Unit: {item.unit}</div>
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-rose-600">
                            {num(item.qty)}
                          </td>
                          <td className="px-3 py-2 text-right text-slate-500">{num(item.reorder)}</td>
                        </tr>
                      ))}
                      {stats.lowStockItems.length === 0 && (
                        <tr>
                          <td colSpan={3} className="px-3 py-6 text-center text-sm text-slate-400">
                            No low stock items
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {canReadOrders && (
          <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Top Variants by Revenue</h2>
            <div className="space-y-3">
              {stats.topVariants.map((v) => (
                <div key={v.id} className="flex items-center justify-between bg-slate-50 rounded-xl p-3">
                  <div>
                    <div className="font-medium text-slate-800">{v.name}</div>
                    <div className="text-xs text-slate-500">{num(v.qty)} units</div>
                  </div>
                  <div className="font-bold text-slate-800">{thb(v.revenue)}</div>
                </div>
              ))}
              {stats.topVariants.length === 0 && (
                <div className="text-sm text-slate-400">No sales data</div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
