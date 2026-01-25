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

    const topSales: Record<string, { name: string; qty: number; revenue: number }> = {};
    orders.forEach((o) => {
      o.items.forEach((item) => {
        const key = item.variant_id || item.product_id || "unknown";
        const display = item.product_name ? `${item.product_name} - ${item.variant_name}` : item.variant_name || item.product_name || key;
        if (!topSales[key]) topSales[key] = { name: display, qty: 0, revenue: 0 };
        topSales[key].qty += item.quantity;
        topSales[key].revenue += item.total;
      });
    });

    const topVariants = Object.values(topSales).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

    const lowStock = variants.filter((v) => {
      const qty = stockByVariant[v.variant_id] || 0;
      return (v.reorder_point || 0) > 0 && qty <= (v.reorder_point || 0);
    });

    return {
      totalSales,
      totalOrders,
      totalStockValue,
      topVariants,
      lowStockCount: lowStock.length,
    };
  }, [orders, variants, variantStock, lots]);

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

        {canReadOrders && (
          <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Top Variants by Revenue</h2>
            <div className="space-y-3">
              {stats.topVariants.map((v, idx) => (
                <div key={idx} className="flex items-center justify-between bg-slate-50 rounded-xl p-3">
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
