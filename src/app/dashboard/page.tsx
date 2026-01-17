"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import type { Product, StockCurrent, StockMovement, Warehouse } from "@/lib/stockService";
import type { Clinic } from "@/lib/clinicService";
import type { Order } from "@/lib/orderService";
import type { TeamMember } from "@/lib/teamService";
import { getOrderStatusLabel, getOrderStatusColor, getPaymentStatusLabel } from "@/lib/orderService";
import { getRegionLabel } from "@/lib/clinicService";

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

type StatCardProps = {
  label: string;
  value: string | number;
  subtext?: string;
  icon: string;
  color: string;
  href?: string;
};

function StatCard({ label, value, subtext, icon, color }: any) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white p-6 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] transition-all hover:shadow-[0_8px_30px_-4px_rgba(6,81,237,0.15)] border border-slate-100">
      {/* Background Decoration */}
      <div className={`absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-10 ${color}`}></div>
      
      <div className="relative flex justify-between items-start">
        <div>
          <p className="text-sm font-medium text-slate-500 mb-1">{label}</p>
          <h3 className="text-3xl font-bold text-slate-800 tracking-tight">{value}</h3>
          {subtext && <p className="mt-2 text-xs font-medium text-slate-400">{subtext}</p>}
        </div>
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${color} bg-opacity-20 text-2xl shadow-sm`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user, loading } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [stockCurrent, setStockCurrent] = useState<StockCurrent[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);

  useEffect(() => {
    if (!user) return;

    // Products
    const unsubProducts = onSnapshot(
      query(collection(db, COL.products), orderBy("name")),
      (snap) => {
        setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)));
      }
    );

    // Warehouses
    const unsubWarehouses = onSnapshot(
      query(collection(db, COL.warehouses)),
      (snap) => {
        setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)));
      }
    );

    // Stock Current
    const unsubStock = onSnapshot(
      collection(db, COL.stockCurrent),
      (snap) => {
        setStockCurrent(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockCurrent)));
      }
    );

    // Recent Movements
    const unsubMovements = onSnapshot(
      query(collection(db, COL.stockMovements), orderBy("createdAt", "desc"), limit(50)),
      (snap) => {
        setMovements(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockMovement)));
      }
    );

    // Clinics
    const unsubClinics = onSnapshot(
      query(collection(db, COL.clinics), where("isActive", "==", true)),
      (snap) => {
        setClinics(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Clinic)));
      }
    );

    // Orders
    const unsubOrders = onSnapshot(
      query(collection(db, COL.orders), orderBy("createdAt", "desc"), limit(100)),
      (snap) => {
        setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order)));
      }
    );

    // Team Members
    const unsubTeam = onSnapshot(
      query(collection(db, COL.users), where("isActive", "==", true)),
      (snap) => {
        setTeamMembers(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TeamMember)));
      }
    );

    return () => {
      unsubProducts();
      unsubWarehouses();
      unsubStock();
      unsubMovements();
      unsubClinics();
      unsubOrders();
      unsubTeam();
    };
  }, [user]);

  // Computed Values
  const totalStockValue = useMemo(() => {
    let total = 0;
    for (const stock of stockCurrent) {
      const product = products.find((p) => p.id === stock.productId || p.code === stock.productId);
      if (product) {
        total += stock.quantity * (product.costPrice || 0);
      }
    }
    return total;
  }, [products, stockCurrent]);

  const lowStockProducts = useMemo(() => {
    return products.filter((p) => {
      const stock = stockCurrent.find((s) => s.productId === p.id || s.productId === p.code);
      const qty = stock?.quantity || 0;
      return p.minStock > 0 && qty <= p.minStock;
    });
  }, [products, stockCurrent]);

  const pendingOrders = useMemo(() => orders.filter((o) => o.status === "pending"), [orders]);
  const unpaidOrders = useMemo(() => orders.filter((o) => o.paymentStatus === "unpaid"), [orders]);

  const totalRevenue = useMemo(() => {
    return orders
      .filter((o) => o.status !== "cancelled")
      .reduce((sum, o) => sum + (o.total || 0), 0);
  }, [orders]);

  const topClinics = useMemo(() => {
    return [...clinics]
      .sort((a, b) => (b.totalRevenue || 0) - (a.totalRevenue || 0))
      .slice(0, 5);
  }, [clinics]);

  const clinicsByRegion = useMemo(() => {
    const regions: Record<string, number> = {};
    for (const clinic of clinics) {
      regions[clinic.region] = (regions[clinic.region] || 0) + 1;
    }
    return Object.entries(regions)
      .map(([region, count]) => ({ region, count }))
      .sort((a, b) => b.count - a.count);
  }, [clinics]);

  const salesTeam = useMemo(() => teamMembers.filter((m) => m.team === "sales"), [teamMembers]);
  const marketingTeam = useMemo(() => teamMembers.filter((m) => m.team === "marketing"), [teamMembers]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-600 border-t-transparent mx-auto"></div>
          <div className="mt-4 text-sm text-slate-600">กำลังโหลด...</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border bg-white p-8 shadow-xl">
          <div className="text-center">
            <div className="mx-auto flex h-16 w-32 sm:w-36 items-center justify-center rounded-2xl border border-slate-200/70 bg-white p-2.5 shadow-lg shadow-slate-200/60">
              <img
                src="/logo/logo-kna.png"
                alt="K.N.A. Inter Pharma"
                className="h-full w-full object-contain"
              />
            </div>
            <h1 className="mt-4 text-[18px] font-semibold tracking-[0.14em] text-slate-800">K.N.A. Inter Pharma</h1>
          </div>
          <Link
            href="/login"
            className="mt-6 flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 font-medium text-white shadow-lg shadow-blue-200 transition-all hover:shadow-xl"
          >
            เข้าสู่ระบบ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AppLayout>
      {/* Welcome Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">
          สวัสดี, {user.displayName?.split(" ")[0] || "คุณ"} 👋
        </h1>
        <p className="text-slate-500">ภาพรวมธุรกิจ K.N.A. Inter Pharma วันนี้</p>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard
          label="ยอดขายรวม"
          value={thb(totalRevenue)}
          subtext={`${num(orders.length)} ออเดอร์`}
          icon="💰"
          color="bg-emerald-100"
          href="/orders"
        />
        <StatCard
          label="คลินิกทั้งหมด"
          value={num(clinics.length)}
          subtext={`${clinicsByRegion.length} ภูมิภาค`}
          icon="🏥"
          color="bg-blue-100"
          href="/clinics"
        />
        <StatCard
          label="มูลค่าสต็อก"
          value={thb(totalStockValue)}
          subtext={`${num(products.length)} สินค้า`}
          icon="📦"
          color="bg-purple-100"
          href="/stock"
        />
        <StatCard
          label="ทีมงาน"
          value={num(teamMembers.length)}
          subtext={`Sales ${salesTeam.length} / Marketing ${marketingTeam.length}`}
          icon="👥"
          color="bg-amber-100"
          href="/team"
        />
      </div>

      {/* Alerts */}
      {(pendingOrders.length > 0 || lowStockProducts.length > 0 || unpaidOrders.length > 0) && (
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          {pendingOrders.length > 0 && (
            <Link href="/orders" className="flex items-center gap-3 rounded-xl border border-yellow-200 bg-yellow-50 p-4 transition-all hover:shadow-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-yellow-100 text-xl">⏳</div>
              <div>
                <div className="text-sm font-semibold text-yellow-800">ออเดอร์รอยืนยัน</div>
                <div className="text-lg font-bold text-yellow-900">{pendingOrders.length} รายการ</div>
              </div>
            </Link>
          )}
          {unpaidOrders.length > 0 && (
            <Link href="/orders" className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 transition-all hover:shadow-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 text-xl">💳</div>
              <div>
                <div className="text-sm font-semibold text-red-800">ยังไม่ชำระ</div>
                <div className="text-lg font-bold text-red-900">{unpaidOrders.length} ออเดอร์</div>
              </div>
            </Link>
          )}
          {lowStockProducts.length > 0 && (
            <Link href="/stock" className="flex items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 transition-all hover:shadow-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-100 text-xl">📦</div>
              <div>
                <div className="text-sm font-semibold text-orange-800">สินค้าใกล้หมด</div>
                <div className="text-lg font-bold text-orange-900">{lowStockProducts.length} รายการ</div>
              </div>
            </Link>
          )}
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Orders */}
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-800">📝 ออเดอร์ล่าสุด</h2>
            <Link href="/orders" className="text-sm font-medium text-blue-600 hover:underline">
              ดูทั้งหมด →
            </Link>
          </div>
          <div className="space-y-3">
            {orders.slice(0, 5).map((order) => (
              <div key={order.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                <div>
                  <div className="font-medium text-slate-800">{order.orderNumber}</div>
                  <div className="text-sm text-slate-500">{order.clinicName}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-slate-800">{thb(order.total)}</div>
                  <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${getOrderStatusColor(order.status)}`}>
                    {getOrderStatusLabel(order.status)}
                  </span>
                </div>
              </div>
            ))}
            {orders.length === 0 && (
              <div className="py-8 text-center text-slate-400">ยังไม่มีออเดอร์</div>
            )}
          </div>
        </div>

        {/* Top Clinics */}
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-800">🏆 Top คลินิก</h2>
            <Link href="/clinics" className="text-sm font-medium text-blue-600 hover:underline">
              ดูทั้งหมด →
            </Link>
          </div>
          <div className="space-y-3">
            {topClinics.map((clinic, idx) => (
              <div key={clinic.id} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                <div className={`flex h-8 w-8 items-center justify-center rounded-full font-bold text-white ${
                  idx === 0 ? "bg-yellow-500" : idx === 1 ? "bg-slate-400" : idx === 2 ? "bg-amber-600" : "bg-slate-300"
                }`}>
                  {idx + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-slate-800 truncate">{clinic.name}</div>
                  <div className="text-sm text-slate-500">{getRegionLabel(clinic.region)}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-emerald-600">{thb(clinic.totalRevenue || 0)}</div>
                  <div className="text-xs text-slate-400">{clinic.totalOrders || 0} ออเดอร์</div>
                </div>
              </div>
            ))}
            {clinics.length === 0 && (
              <div className="py-8 text-center text-slate-400">ยังไม่มีข้อมูลคลินิก</div>
            )}
          </div>
        </div>

        {/* Products Stock */}
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-800">📦 สินค้าคงคลัง</h2>
            <Link href="/stock" className="text-sm font-medium text-blue-600 hover:underline">
              จัดการ →
            </Link>
          </div>
          <div className="space-y-3">
            {products.map((product) => {
              const totalStock = stockCurrent
                .filter((s) => s.productId === product.id || s.productId === product.code)
                .reduce((sum, s) => sum + s.quantity, 0);
              const isLow = product.minStock > 0 && totalStock <= product.minStock;
              
              return (
                <div key={product.id} className={`flex items-center justify-between rounded-xl p-3 ${isLow ? "bg-red-50" : "bg-slate-50"}`}>
                  <div>
                    <div className={`font-medium ${isLow ? "text-red-800" : "text-slate-800"}`}>{product.name}</div>
                    <div className="text-sm text-slate-500">{product.code} • {product.unit}</div>
                  </div>
                  <div className="text-right">
                    <div className={`text-lg font-bold ${isLow ? "text-red-600" : "text-slate-800"}`}>
                      {num(totalStock)}
                    </div>
                    {isLow && <div className="text-xs text-red-500">ต่ำกว่า {product.minStock}</div>}
                  </div>
                </div>
              );
            })}
            {products.length === 0 && (
              <div className="py-8 text-center text-slate-400">ยังไม่มีสินค้า</div>
            )}
          </div>
        </div>

        {/* Clinics by Region */}
        <div className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-800">🗺️ คลินิกตามภูมิภาค</h2>
          </div>
          <div className="space-y-3">
            {clinicsByRegion.map(({ region, count }) => (
              <div key={region} className="flex items-center gap-3">
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-slate-700">{getRegionLabel(region as any)}</span>
                    <span className="text-sm font-bold text-slate-800">{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                      style={{ width: `${(count / clinics.length) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
            {clinicsByRegion.length === 0 && (
              <div className="py-8 text-center text-slate-400">ยังไม่มีข้อมูลคลินิก</div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mt-6 rounded-2xl border bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white">
        <h2 className="text-lg font-bold">⚡ Quick Actions</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <Link
            href="/orders?new=1"
            className="flex items-center gap-2 rounded-xl bg-white/20 px-4 py-3 font-medium backdrop-blur-sm transition-all hover:bg-white/30"
          >
            <span>📝</span> สร้างออเดอร์
          </Link>
          <Link
            href="/clinics?new=1"
            className="flex items-center gap-2 rounded-xl bg-white/20 px-4 py-3 font-medium backdrop-blur-sm transition-all hover:bg-white/30"
          >
            <span>🏥</span> เพิ่มคลินิก
          </Link>
          <Link
            href="/stock?tab=movements"
            className="flex items-center gap-2 rounded-xl bg-white/20 px-4 py-3 font-medium backdrop-blur-sm transition-all hover:bg-white/30"
          >
            <span>📦</span> รับ/เบิกสต็อก
          </Link>
          <Link
            href="/reports"
            className="flex items-center gap-2 rounded-xl bg-white/20 px-4 py-3 font-medium backdrop-blur-sm transition-all hover:bg-white/30"
          >
            <span>📊</span> ดูรายงาน
          </Link>
        </div>
      </div>
    </AppLayout>
  );
}
