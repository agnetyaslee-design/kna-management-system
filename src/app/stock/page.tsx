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
import {
  type Product,
  type Variant,
  type VariantStock,
  type Warehouse,
  type Lot,
} from "@/lib/stockService";
import {
  Package,
  Warehouse as WarehouseIcon,
  ArrowLeftRight,
  AlertTriangle,
  BarChart3,
  History,
  Tag,
  TrendingUp,
  TrendingDown,
  ChevronRight,
} from "lucide-react";

function thb(n: number) {
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
}

function num(n: number) {
  return new Intl.NumberFormat("th-TH").format(n || 0);
}

function NavCard({ href, icon: Icon, title, description, value, color, trend }: {
  href: string;
  icon: any;
  title: string;
  description: string;
  value?: string | number;
  color: string;
  trend?: "up" | "down" | null;
}) {
  return (
    <Link href={href}>
      <div className={`group relative overflow-hidden rounded-2xl bg-white p-6 shadow-sm border border-slate-100 hover:shadow-lg hover:border-${color}-200 transition-all duration-300 cursor-pointer`}>
        <div className="flex items-start justify-between">
          <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-${color}-100`}>
            <Icon className={`text-${color}-600`} size={24} />
          </div>
          {value !== undefined && (
            <div className="text-right">
              <div className="text-2xl font-bold text-slate-800">{value}</div>
              {trend && (
                <div className={`flex items-center justify-end gap-1 text-xs ${trend === "up" ? "text-emerald-600" : "text-rose-600"}`}>
                  {trend === "up" ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                  <span>{trend === "up" ? "+5%" : "-3%"}</span>
                </div>
              )}
            </div>
          )}
        </div>
        <div className="mt-4">
          <h3 className="font-bold text-slate-800 group-hover:text-blue-600 transition-colors">{title}</h3>
          <p className="text-sm text-slate-500 mt-1">{description}</p>
        </div>
        <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all" size={20} />
      </div>
    </Link>
  );
}

function KPICard({ title, value, icon: Icon, color, subtitle }: any) {
  return (
    <div className="rounded-2xl border bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-${color}-100`}>
          <Icon className={`text-${color}-600`} size={20} />
        </div>
      </div>
      <div className="mt-3">
        <div className="text-sm text-slate-500">{title}</div>
        <div className={`mt-1 text-2xl font-bold text-${color === "emerald" ? "emerald-600" : "slate-800"}`}>{value}</div>
        {subtitle && <div className="text-xs text-slate-400 mt-1">{subtitle}</div>}
      </div>
    </div>
  );
}

export default function StockDashboard() {
  const { user, loading } = useAuth();
  const { can, loading: permLoading } = usePermissions();
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [variantStock, setVariantStock] = useState<VariantStock[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);

  useEffect(() => {
    if (!user) return;

    const unsubProducts = onSnapshot(
      query(collection(db, COL.products), orderBy("product_name")),
      (snap) => setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)))
    );

    const unsubVariants = onSnapshot(
      query(collection(db, COL.variants), orderBy("variant_name")),
      (snap) => setVariants(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Variant)))
    );

    const unsubWarehouses = onSnapshot(
      query(collection(db, COL.warehouses), orderBy("name")),
      (snap) => setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)))
    );

    const unsubStock = onSnapshot(
      collection(db, COL.variantStock),
      (snap) => setVariantStock(snap.docs.map((d) => ({ id: d.id, ...d.data() } as VariantStock)))
    );

    const unsubLots = onSnapshot(
      query(collection(db, COL.lots), orderBy("expire_date")),
      (snap) => setLots(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Lot)))
    );

    return () => {
      unsubProducts();
      unsubVariants();
      unsubWarehouses();
      unsubStock();
      unsubLots();
    };
  }, [user]);

  const productById = useMemo(() => {
    const m: Record<string, Product> = {};
    for (const p of products) m[p.product_id] = p;
    return m;
  }, [products]);

  const stats = useMemo(() => {
    const stockByVariant: Record<string, number> = {};
    for (const s of variantStock) {
      stockByVariant[s.variant_id] = (stockByVariant[s.variant_id] ?? 0) + (s.quantity || 0);
    }

    let totalValue = 0;
    for (const lot of lots) {
      totalValue += (lot.quantity || 0) * (lot.cost_price || 0);
    }

    let lowStockCount = 0;
    for (const v of variants) {
      const qty = stockByVariant[v.variant_id] ?? 0;
      if ((v.reorder_point ?? 0) > 0 && qty <= (v.reorder_point ?? 0)) lowStockCount++;
    }

    return {
      totalVariants: variants.length,
      totalWarehouses: warehouses.length,
      totalValue,
      lowStockCount,
      stockByVariant,
    };
  }, [variants, warehouses, variantStock, lots]);

  if (!permLoading && !can("stock", "read")) {
    return <AccessDenied message="Access denied" />;
  }

  if (loading || !user || permLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm text-slate-600">Loading...</div>
      </div>
    );
  }

  const topVariants = [...variants]
    .map((v) => ({
      variant: v,
      qty: stats.stockByVariant[v.variant_id] || 0,
    }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 10);

  return (
    <AppLayout>
      <div className="space-y-6 pb-10">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">📦 Stock Management</h1>
          <p className="text-slate-500 mt-1">Variant-level inventory with lot control</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KPICard
            title="Total Variants"
            value={num(stats.totalVariants)}
            icon={Package}
            color="blue"
            subtitle="SKUs"
          />
          <KPICard
            title="Total Stock Value"
            value={thb(stats.totalValue)}
            icon={TrendingUp}
            color="emerald"
          />
          <KPICard
            title="Warehouses"
            value={num(stats.totalWarehouses)}
            icon={WarehouseIcon}
            color="purple"
            subtitle="locations"
          />
          <KPICard
            title="Low Stock"
            value={num(stats.lowStockCount)}
            icon={AlertTriangle}
            color={stats.lowStockCount > 0 ? "rose" : "slate"}
            subtitle="variants"
          />
        </div>

        <div>
          <h2 className="text-lg font-bold text-slate-800 mb-4">Manage</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <NavCard
              href="/stock/products"
              icon={Package}
              title="Products & Variants"
              description="Create products and variants, receive stock"
              value={stats.totalVariants}
              color="blue"
            />
            <NavCard
              href="/stock/categories"
              icon={Tag}
              title="Categories"
              description="Group products by category"
              color="indigo"
            />
            <NavCard
              href="/stock/warehouses"
              icon={WarehouseIcon}
              title="Warehouses"
              description="View stock by warehouse"
              value={stats.totalWarehouses}
              color="purple"
            />
          </div>
        </div>

        <div>
          <h2 className="text-lg font-bold text-slate-800 mb-4">Operations</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <NavCard
              href="/stock/movements"
              icon={History}
              title="Movements"
              description="IN / OUT / ADJUST logs"
              color="amber"
            />
            <NavCard
              href="/stock/transfer"
              icon={ArrowLeftRight}
              title="Transfer"
              description="Move stock between warehouses"
              color="cyan"
            />
            <NavCard
              href="/stock/alerts"
              icon={AlertTriangle}
              title="Alerts"
              description="Low stock and expiry alerts"
              value={stats.lowStockCount > 0 ? stats.lowStockCount : undefined}
              color="rose"
            />
          </div>
        </div>

        <div>
          <h2 className="text-lg font-bold text-slate-800 mb-4">Reports</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <NavCard
              href="/stock/reports"
              icon={BarChart3}
              title="Stock Report"
              description="Value, movement, and warehouse summary"
              color="emerald"
            />
          </div>
        </div>

        <div className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-800 mb-4">Top 10 Variants by Stock</h2>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="text-left text-xs text-slate-500 border-b">
                <tr>
                  <th className="py-3">Product</th>
                  <th>Variant</th>
                  <th>Spec</th>
                  <th className="text-right">Stock</th>
                </tr>
              </thead>
              <tbody>
                {topVariants.map(({ variant, qty }) => {
                  const product = productById[variant.product_id];
                  return (
                    <tr key={variant.variant_id} className="border-b">
                      <td className="py-3 font-medium">{product?.product_name || ""}</td>
                      <td>{variant.variant_name}</td>
                      <td className="text-slate-500">{variant.spec || "-"}</td>
                      <td className="text-right font-semibold">
                        {num(qty)} {variant.unit}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {variants.length > 10 && (
            <div className="mt-4 text-center">
              <Link href="/stock/products">
                <button className="text-blue-600 text-sm font-medium hover:underline">
                  View all variants ({variants.length}) →
                </button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
