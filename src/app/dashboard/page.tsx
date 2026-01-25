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

function fmtDate(ts: any) {
  if (!ts) return "-";
  try {
    const d: Date = typeof ts?.toDate === "function" ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString("th-TH", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return "-";
  }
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

  const stats = useMemo(() => {
    const totalSales = orders.reduce((sum, o) => sum + (o.total || 0), 0);
    const stockByVariant: Record<string, number> = {};
    for (const s of variantStock) {
      stockByVariant[s.variant_id] = (stockByVariant[s.variant_id] || 0) + (s.quantity || 0);
    }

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
  }, [orders, variants, variantStock, lots, movements]);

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
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Dashboard</h1>
          <p className="text-slate-500">Company overview</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {canReadOrders && (
            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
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
                <div className="bg-blue-100 text-blue-600 p-2 rounded-lg">
                  <BarChart3 size={20} />
                </div>
                <span className="text-sm text-slate-500">Total Variants</span>
              </div>
              <div className="text-2xl font-bold text-slate-800">{num(stats.totalVariants)}</div>
            </div>
          )}

          {canReadStock && (
            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {canReadOrders && (
            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-800 mb-4">Recent Orders</h2>
              <div className="space-y-2">
                {orders.map((order) => (
                  <div key={order.id} className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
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
              <div className="mt-4 text-right">
                <Link href="/orders" className="text-blue-600 text-sm font-medium hover:underline">
                  View orders →
                </Link>
              </div>
            </div>
          )}

          {canReadStock && (
            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-800 mb-4">Stock Movements</h2>
              <div className="space-y-2">
                {movements.map((m) => (
                  <div key={m.id} className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
                    <div className="text-sm text-slate-600">{m.reference || m.type}</div>
                    <div className={`text-sm font-semibold ${m.type === "IN" ? "text-emerald-600" : "text-rose-600"}`}>
                      {m.type === "IN" ? <ArrowDownCircle size={14} /> : <ArrowUpCircle size={14} />} {num(m.qty)}
                    </div>
                  </div>
                ))}
                {movements.length === 0 && <div className="text-sm text-slate-400">No movements</div>}
              </div>
              <div className="mt-4 text-right">
                <Link href="/stock/movements" className="text-blue-600 text-sm font-medium hover:underline">
                  View movements →
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
