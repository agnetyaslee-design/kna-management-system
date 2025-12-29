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
  type StockCurrent,
  type Warehouse,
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

// Navigation Card Component
function NavCard({ href, icon: Icon, title, description, value, color, trend }: {
  href: string;
  icon: any;
  title: string;
  description: string;
  value?: string | number;
  color: string;
  trend?: 'up' | 'down' | null;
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
                <div className={`flex items-center justify-end gap-1 text-xs ${trend === 'up' ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {trend === 'up' ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                  <span>{trend === 'up' ? '+5%' : '-3%'}</span>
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

// KPI Card Component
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
        <div className={`mt-1 text-2xl font-bold text-${color === 'emerald' ? 'emerald-600' : 'slate-800'}`}>{value}</div>
        {subtitle && <div className="text-xs text-slate-400 mt-1">{subtitle}</div>}
      </div>
    </div>
  );
}

export default function StockDashboard() {
  const { user, loading } = useAuth();
  const { hasPermission, loading: permLoading } = usePermissions();
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [stockCurrent, setStockCurrent] = useState<StockCurrent[]>([]);

  useEffect(() => {
    if (!user) return;

    const unsubProducts = onSnapshot(
      query(collection(db, COL.products), orderBy("name")),
      (snap) => setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)))
    );

    const unsubWarehouses = onSnapshot(
      query(collection(db, COL.warehouses), orderBy("name")),
      (snap) => setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)))
    );

    const unsubStock = onSnapshot(
      collection(db, COL.stockCurrent),
      (snap) => setStockCurrent(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockCurrent)))
    );

    return () => {
      unsubProducts();
      unsubWarehouses();
      unsubStock();
    };
  }, [user]);

  const stats = useMemo(() => {
    const stockByProduct: Record<string, number> = {};
    for (const s of stockCurrent) {
      if (s.productId) {
        stockByProduct[s.productId] = (stockByProduct[s.productId] ?? 0) + (s.quantity || 0);
      }
    }

    let totalValue = 0;
    let lowStockCount = 0;

    for (const p of products) {
      const qty = stockByProduct[p.id] ?? stockByProduct[p.code] ?? 0;
      totalValue += qty * (p.costPrice || 0);
      if ((p.minStock ?? 0) > 0 && qty <= (p.minStock ?? 0)) {
        lowStockCount++;
      }
    }

    return {
      totalProducts: products.length,
      totalWarehouses: warehouses.length,
      totalValue,
      lowStockCount,
    };
  }, [products, warehouses, stockCurrent]);

  // Permission check - ต้องมีสิทธิ์ stock.view
  if (!permLoading && !hasPermission("stock.view")) {
    return <AccessDenied message="คุณไม่มีสิทธิ์เข้าถึงหน้า Stock" />;
  }

  if (loading || !user || permLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm text-slate-600">กำลังโหลด...</div>
      </div>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-10">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            📦 ระบบจัดการสต็อก
          </h1>
          <p className="text-slate-500 mt-1">จัดการสินค้า คลังสินค้า และการเคลื่อนไหวของสต็อก</p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KPICard
            title="สินค้าทั้งหมด"
            value={num(stats.totalProducts)}
            icon={Package}
            color="blue"
            subtitle="รายการ"
          />
          <KPICard
            title="มูลค่าสต็อกรวม"
            value={thb(stats.totalValue)}
            icon={TrendingUp}
            color="emerald"
          />
          <KPICard
            title="คลังสินค้า"
            value={num(stats.totalWarehouses)}
            icon={WarehouseIcon}
            color="purple"
            subtitle="แห่ง"
          />
          <KPICard
            title="สต็อกต่ำ"
            value={num(stats.lowStockCount)}
            icon={AlertTriangle}
            color={stats.lowStockCount > 0 ? "rose" : "slate"}
            subtitle="รายการ"
          />
        </div>

        {/* Navigation Cards */}
        <div>
          <h2 className="text-lg font-bold text-slate-800 mb-4">🔧 จัดการข้อมูล</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <NavCard
              href="/stock/products"
              icon={Package}
              title="จัดการสินค้า"
              description="เพิ่ม แก้ไข ลบ และค้นหาสินค้า"
              value={stats.totalProducts}
              color="blue"
            />
            <NavCard
              href="/stock/categories"
              icon={Tag}
              title="หมวดหมู่สินค้า"
              description="จัดกลุ่มสินค้าตามประเภท"
              color="indigo"
            />
            <NavCard
              href="/stock/warehouses"
              icon={WarehouseIcon}
              title="จัดการคลังสินค้า"
              description="ดูและจัดการคลังทั้งหมด"
              value={stats.totalWarehouses}
              color="purple"
            />
          </div>
        </div>

        <div>
          <h2 className="text-lg font-bold text-slate-800 mb-4">📋 การดำเนินงาน</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <NavCard
              href="/stock/movements"
              icon={History}
              title="ประวัติการเคลื่อนไหว"
              description="ดูรับเข้า เบิกออก ปรับสต็อก"
              color="amber"
            />
            <NavCard
              href="/stock/transfer"
              icon={ArrowLeftRight}
              title="โอนสต็อกระหว่างคลัง"
              description="ย้ายสินค้าจากคลัง A ไป B"
              color="cyan"
            />
            <NavCard
              href="/stock/alerts"
              icon={AlertTriangle}
              title="แจ้งเตือนสต็อกต่ำ"
              description="รายการที่ต้องสั่งซื้อเพิ่ม"
              value={stats.lowStockCount > 0 ? stats.lowStockCount : undefined}
              color="rose"
            />
          </div>
        </div>

        <div>
          <h2 className="text-lg font-bold text-slate-800 mb-4">📊 รายงาน</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <NavCard
              href="/stock/reports"
              icon={BarChart3}
              title="รายงานสต็อก"
              description="วิเคราะห์มูลค่า แนวโน้ม และสรุปข้อมูล"
              color="emerald"
            />
          </div>
        </div>

        {/* Quick Stats Table */}
        <div className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-800 mb-4">สต็อกล่าสุด (Top 10)</h2>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="text-left text-xs text-slate-500 border-b">
                <tr>
                  <th className="py-3">รหัส</th>
                  <th>สินค้า</th>
                  <th>หมวดหมู่</th>
                  <th className="text-right">คงเหลือ</th>
                  <th className="text-right">มูลค่า</th>
                </tr>
              </thead>
              <tbody>
                {products.slice(0, 10).map((p) => {
                  const qty = stockCurrent.filter(s => s.productId === p.id || s.productId === p.code)
                    .reduce((sum, s) => sum + (s.quantity || 0), 0);
                  const value = qty * (p.costPrice || 0);
                  const isLow = (p.minStock ?? 0) > 0 && qty <= (p.minStock ?? 0);

                  return (
                    <tr key={p.id} className={`border-b ${isLow ? "bg-rose-50" : ""}`}>
                      <td className="py-3 font-mono text-xs">{p.code}</td>
                      <td className="font-medium">{p.name}</td>
                      <td className="text-slate-500">{p.category || "-"}</td>
                      <td className={`text-right font-semibold ${isLow ? "text-rose-600" : ""}`}>
                        {num(qty)} {p.unit}
                      </td>
                      <td className="text-right">{thb(value)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {products.length > 10 && (
            <div className="mt-4 text-center">
              <Link href="/stock/products">
                <button className="text-blue-600 text-sm font-medium hover:underline">
                  ดูสินค้าทั้งหมด ({products.length} รายการ) →
                </button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
