"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, orderBy, query, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import { AccessDenied } from "@/components/AccessDenied";
import type { Order } from "@/lib/orderService";
import type { Variant, VariantStock, Lot, StockMovement } from "@/lib/stockService";
import {
  BarChart3,
  Package,
  TrendingUp,
  AlertTriangle,
  ArrowUpCircle,
  ArrowDownCircle,
} from "lucide-react";

function thb(n: number) {
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
}

function num(n: number) {
  return new Intl.NumberFormat("th-TH").format(n || 0);
}

function toDateValue(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === "string" || typeof value === "number") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof (value as { toDate?: unknown }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate();
  }
  return null;
}

function fmtDate(ts: unknown) {
  const d = toDateValue(ts);
  if (!d) return "-";
  return d.toLocaleDateString("th-TH", { day: "2-digit", month: "short", year: "numeric" });
}

function fmtShortDate(d: Date) {
  return d.toLocaleDateString("th-TH", { day: "2-digit", month: "short" });
}

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const { can, loading: permLoading } = usePermissions();
  const [orders, setOrders] = useState<Order[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [variantStock, setVariantStock] = useState<VariantStock[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);

  useEffect(() => {
    if (!user) return;

    const unsubs: Array<() => void> = [];

    if (can("orders", "read")) {
      const unsubOrders = onSnapshot(
        query(collection(db, COL.orders), orderBy("createdAt", "desc"), limit(10)),
        (snap) => setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order)))
      );
      unsubs.push(unsubOrders);
    } else {
      setOrders([]);
    }

    if (can("stock", "read")) {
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
      const unsubMovements = onSnapshot(
        query(collection(db, COL.stockMovements), orderBy("createdAt", "desc"), limit(20)),
        (snap) => setMovements(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockMovement)))
      );
      unsubs.push(unsubVariants, unsubStock, unsubLots, unsubMovements);
    } else {
      setVariants([]);
      setVariantStock([]);
      setLots([]);
      setMovements([]);
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [user, can]);

  const stockByVariant = useMemo(() => {
    const data: Record<string, number> = {};
    for (const s of variantStock) {
      data[s.variant_id] = (data[s.variant_id] || 0) + (s.quantity || 0);
    }
    return data;
  }, [variantStock]);

  const stats = useMemo(() => {
    const totalSales = orders.reduce((sum, o) => sum + (o.total || 0), 0);

    let totalStockValue = 0;
    for (const lot of lots) {
      totalStockValue += (lot.quantity || 0) * (lot.cost_price || 0);
    }

    const lowStockCount = variants.filter((v) => {
      const qty = stockByVariant[v.variant_id] || 0;
      return (v.reorder_point || 0) > 0 && qty <= (v.reorder_point || 0);
    }).length;

    const totalIn = movements.filter((m) => m.type === "IN").reduce((sum, m) => sum + (m.qty || 0), 0);
    const totalOut = movements.filter((m) => m.type === "OUT").reduce((sum, m) => sum + (m.qty || 0), 0);

    return {
      totalSales,
      totalStockValue,
      totalVariants: variants.length,
      lowStockCount,
      totalIn,
      totalOut,
    };
  }, [orders, variants, lots, movements, stockByVariant]);

  const lowStockItems = useMemo(() => {
    return variants
      .map((v) => {
        const qty = stockByVariant[v.variant_id] || 0;
        const reorder = v.reorder_point || 0;
        const ratio = reorder > 0 ? qty / reorder : Infinity;
        return {
          id: v.id,
          name: v.variant_name,
          unit: v.unit,
          qty,
          reorder,
          ratio,
        };
      })
      .filter((item) => item.reorder > 0)
      .sort((a, b) => a.ratio - b.ratio)
      .slice(0, 6);
  }, [variants, stockByVariant]);

  const movementSeries = useMemo(() => {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
    const days = Array.from({ length: 7 }, (_, idx) => {
      const date = new Date(start);
      date.setDate(start.getDate() + idx);
      return {
        key: date.toLocaleDateString("en-CA"),
        label: fmtShortDate(date),
        in: 0,
        out: 0,
      };
    });

    const dayMap = new Map(days.map((d) => [d.key, d]));
    for (const m of movements) {
      const raw = m.createdAt || m.timestamp;
      const date = toDateValue(raw);
      if (!date) continue;
      const key = date.toLocaleDateString("en-CA");
      const target = dayMap.get(key);
      if (!target) continue;
      if (m.type === "IN") target.in += m.qty || 0;
      if (m.type === "OUT") target.out += m.qty || 0;
    }

    const max = Math.max(
      1,
      ...days.map((d) => d.in + d.out)
    );
    return {
      days,
      max,
    };
  }, [movements]);

  const canReadOrders = can("orders", "read");
  const canReadStock = can("stock", "read");

  if (!permLoading && !can("dashboard", "read")) {
    return <AccessDenied message="Access denied" />;
  }

  if (loading || !user || permLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm text-slate-600">Loading...</div>
      </div>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-10">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl font-semibold text-slate-900">Dashboard</h1>
            <p className="text-slate-500">Company overview</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3 py-1 shadow-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Updated {fmtDate(new Date())}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {canReadOrders && (
            <div className="relative overflow-hidden rounded-2xl border border-emerald-100 bg-white/80 p-5 shadow-sm backdrop-blur">
              <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-emerald-100/60" />
              <div className="flex items-center gap-3 mb-3">
                <div className="bg-emerald-100 text-emerald-600 p-2 rounded-lg">
                  <TrendingUp size={20} />
                </div>
                <span className="text-sm text-slate-500">Total Sales</span>
              </div>
              <div className="text-2xl font-bold text-emerald-600">{thb(stats.totalSales)}</div>
            </div>
          )}

          {canReadStock && (
            <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white/80 p-5 shadow-sm backdrop-blur">
              <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-purple-100/60" />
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
            <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white/80 p-5 shadow-sm backdrop-blur">
              <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-blue-100/60" />
              <div className="flex items-center gap-3 mb-3">
                <div className="bg-blue-100 text-blue-600 p-2 rounded-lg">
                  <BarChart3 size={20} />
                </div>
                <span className="text-sm text-slate-500">Total Variants</span>
              </div>
              <div className="text-2xl font-bold text-slate-800">{num(stats.totalVariants)}</div>
            </div>
          )}

          {canReadStock && (
            <div className="relative overflow-hidden rounded-2xl border border-rose-100 bg-white/80 p-5 shadow-sm backdrop-blur">
              <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-rose-100/60" />
              <div className="flex items-center gap-3 mb-3">
                <div className="bg-rose-100 text-rose-600 p-2 rounded-lg">
                  <AlertTriangle size={20} />
                </div>
                <span className="text-sm text-slate-500">Low Stock</span>
              </div>
              <div className="text-2xl font-bold text-rose-600">{num(stats.lowStockCount)}</div>
            </div>
          )}
        </div>

        {(canReadStock || canReadOrders) && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {canReadStock && (
              <div className="lg:col-span-2 bg-white/80 rounded-2xl border border-slate-100 p-6 shadow-sm backdrop-blur">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-800">Stock Flow (7 days)</h2>
                    <p className="text-xs text-slate-500">Inbound vs outbound movement</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      In {num(stats.totalIn)}
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-rose-500" />
                      Out {num(stats.totalOut)}
                    </span>
                  </div>
                </div>

                <div className="flex items-end gap-3 h-44">
                  {movementSeries.days.map((day) => {
                    const total = day.in + day.out;
                    const inHeight = total === 0 ? 0 : Math.max(6, Math.round((day.in / movementSeries.max) * 100));
                    const outHeight = total === 0 ? 0 : Math.max(6, Math.round((day.out / movementSeries.max) * 100));
                    return (
                      <div key={day.key} className="flex-1 flex flex-col items-center gap-2">
                        <div className="w-full h-28 rounded-2xl bg-slate-100/80 border border-slate-100 p-2 flex flex-col justify-end gap-1">
                          <div
                            className="w-full rounded-xl bg-emerald-400/80"
                            style={{ height: `${inHeight}%` }}
                            title={`IN ${num(day.in)}`}
                          />
                          <div
                            className="w-full rounded-xl bg-rose-400/80"
                            style={{ height: `${outHeight}%` }}
                            title={`OUT ${num(day.out)}`}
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
              <div className="bg-white/80 rounded-2xl border border-slate-100 p-6 shadow-sm backdrop-blur">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-800">Low Stock</h2>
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
                      {lowStockItems.map((item) => (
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
                      {lowStockItems.length === 0 && (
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {canReadOrders && (
            <div className="bg-white/80 rounded-2xl border border-slate-100 p-6 shadow-sm backdrop-blur">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-slate-800">Recent Orders</h2>
                <Link href="/orders" className="text-blue-600 text-xs font-medium hover:underline">
                  View orders →
                </Link>
              </div>
              <div className="space-y-2">
                {orders.map((order) => (
                  <div key={order.id} className="flex items-center justify-between bg-slate-50/80 rounded-xl px-3 py-2">
                    <div>
                      <div className="text-sm font-medium text-slate-800">{order.orderNumber}</div>
                      <div className="text-xs text-slate-500">{order.clinicName}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-slate-800">{thb(order.total)}</div>
                      <div className="text-xs text-slate-400">{fmtDate(order.createdAt)}</div>
                    </div>
                  </div>
                ))}
                {orders.length === 0 && <div className="text-sm text-slate-400">No orders</div>}
              </div>
            </div>
          )}

          {canReadStock && (
            <div className="bg-white/80 rounded-2xl border border-slate-100 p-6 shadow-sm backdrop-blur">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-slate-800">Stock Movements</h2>
                <Link href="/stock/movements" className="text-blue-600 text-xs font-medium hover:underline">
                  View movements →
                </Link>
              </div>
              <div className="space-y-2">
                {movements.map((m) => (
                  <div key={m.id} className="flex items-center justify-between bg-slate-50/80 rounded-xl px-3 py-2">
                    <div className="text-sm text-slate-600">{m.reference || m.type}</div>
                    <div className={`text-sm font-semibold flex items-center gap-1 ${m.type === "IN" ? "text-emerald-600" : "text-rose-600"}`}>
                      {m.type === "IN" ? <ArrowDownCircle size={14} /> : <ArrowUpCircle size={14} />} {num(m.qty)}
                    </div>
                  </div>
                ))}
                {movements.length === 0 && <div className="text-sm text-slate-400">No movements</div>}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
