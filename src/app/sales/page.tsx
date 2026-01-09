"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, query, orderBy, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { AppLayout } from "@/components/AppLayout";
import { AccessDenied } from "@/components/AccessDenied";
import { type Order, getOrderStatusColor, getOrderStatusLabel } from "@/lib/orderService";
import {
  TrendingUp,
  TrendingDown,
  Target,
  Users,
  Package,
  ShoppingCart,
  FileText,
  BarChart3,
  ChevronRight,
  Plus,
  Clock,
  CheckCircle,
  Truck,
  DollarSign,
  Calendar,
} from "lucide-react";

// ฟังก์ชันช่วยจัดรูปแบบตัวเลข
const thb = (n: number) => new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
const num = (n: number) => new Intl.NumberFormat("th-TH").format(n || 0);

function fmtDate(ts: any) {
  if (!ts) return "-";
  try {
    const d: Date = typeof ts?.toDate === "function" ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString("th-TH", { day: "numeric", month: "short" });
  } catch {
    return "-";
  }
}

// Navigation Card Component
function NavCard({ href, icon: Icon, title, description, value, color, badge }: {
  href: string;
  icon: any;
  title: string;
  description: string;
  value?: string | number;
  color: string;
  badge?: number;
}) {
  const colorClasses: Record<string, string> = {
    emerald: "bg-emerald-100 text-emerald-600",
    blue: "bg-blue-100 text-blue-600",
    purple: "bg-purple-100 text-purple-600",
    amber: "bg-amber-100 text-amber-600",
    rose: "bg-rose-100 text-rose-600",
    cyan: "bg-cyan-100 text-cyan-600",
  };

  return (
    <Link href={href}>
      <div className="group relative overflow-hidden rounded-2xl bg-white p-6 shadow-sm border border-slate-100 hover:shadow-lg hover:border-blue-200 transition-all duration-300 cursor-pointer">
        <div className="flex items-start justify-between">
          <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${colorClasses[color] || colorClasses.blue}`}>
            <Icon size={24} />
          </div>
          {badge !== undefined && badge > 0 && (
            <span className="bg-rose-500 text-white text-xs font-bold px-2 py-1 rounded-full">
              {badge}
            </span>
          )}
        </div>
        <div className="mt-4">
          <h3 className="font-bold text-slate-800 group-hover:text-blue-600 transition-colors">{title}</h3>
          <p className="text-sm text-slate-500 mt-1">{description}</p>
          {value !== undefined && (
            <p className="text-2xl font-bold text-slate-800 mt-2">{value}</p>
          )}
        </div>
        <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all" size={20} />
      </div>
    </Link>
  );
}

// KPI Card Component
function KPICard({ title, value, sub, icon: Icon, color, trend }: {
  title: string;
  value: string;
  sub?: string;
  icon: any;
  color: string;
  trend?: { value: number; isUp: boolean };
}) {
  const colorClasses: Record<string, { bg: string; text: string }> = {
    emerald: { bg: "bg-emerald-100", text: "text-emerald-600" },
    blue: { bg: "bg-blue-100", text: "text-blue-600" },
    purple: { bg: "bg-purple-100", text: "text-purple-600" },
    amber: { bg: "bg-amber-100", text: "text-amber-600" },
    rose: { bg: "bg-rose-100", text: "text-rose-600" },
  };

  const c = colorClasses[color] || colorClasses.blue;

  return (
    <div className="rounded-2xl border bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-3">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${c.bg}`}>
          <Icon size={20} className={c.text} />
        </div>
        {trend && (
          <div className={`flex items-center gap-1 text-xs font-medium ${trend.isUp ? "text-emerald-600" : "text-rose-600"}`}>
            {trend.isUp ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            {trend.value}%
          </div>
        )}
      </div>
      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{title}</div>
      <div className={`mt-1 text-2xl font-bold ${c.text}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-400">{sub}</div>}
    </div>
  );
}

// Order Row Component
function OrderRow({ order }: { order: Order }) {
  return (
    <Link href={`/sales/orders/${order.id}`}>
      <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer">
        <div className="flex items-center gap-4">
          <div className="bg-blue-100 text-blue-600 p-2 rounded-lg">
            <ShoppingCart size={18} />
          </div>
          <div>
            <div className="font-medium text-slate-800">{order.orderNumber}</div>
            <div className="text-sm text-slate-500">{order.clinicName}</div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="font-bold text-slate-800">{thb(order.total)}</div>
            <div className="text-xs text-slate-400">{fmtDate(order.createdAt)}</div>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-medium ${getOrderStatusColor(order.status)}`}>
            {getOrderStatusLabel(order.status)}
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function SalesPage() {
  const { user, loading } = useAuth();
  const { hasPermission, loading: permLoading } = usePermissions();
  const [orders, setOrders] = useState<Order[]>([]);

  const SALES_TARGET = 2500000;

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, COL.orders),
      orderBy("createdAt", "desc")
    );

    const unsub = onSnapshot(q, (snap) => {
      const allOrders = snap.docs.map(d => ({ id: d.id, ...d.data() } as Order));
      setOrders(allOrders.filter(o => o.status !== "cancelled"));
    });

    return () => unsub();
  }, [user]);

  // Calculated Metrics
  const stats = useMemo(() => {
    const totalSales = orders.reduce((sum, o) => sum + (o.total || 0), 0);
    const targetProgress = Math.min(Math.round((totalSales / SALES_TARGET) * 100), 100);
    const aov = orders.length > 0 ? totalSales / orders.length : 0;
    const activeClinics = new Set(orders.map(o => o.clinicId)).size;

    const pendingOrders = orders.filter(o => o.status === "pending").length;
    const processingOrders = orders.filter(o => ["confirmed", "processing"].includes(o.status)).length;
    const shippedOrders = orders.filter(o => o.status === "shipped").length;
    const unpaidOrders = orders.filter(o => o.paymentStatus === "unpaid").length;

    // This month
    const now = new Date();
    const thisMonth = orders.filter(o => {
      if (!o.createdAt) return false;
      const d = typeof (o.createdAt as any).toDate === "function" ? (o.createdAt as any).toDate() : new Date(o.createdAt as any);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const thisMonthSales = thisMonth.reduce((sum, o) => sum + (o.total || 0), 0);

    // Sales Performance
    const salesPerf: Record<string, { name: string, total: number, count: number }> = {};
    orders.forEach(o => {
      const id = o.salesRepId || "no-rep";
      if (!salesPerf[id]) salesPerf[id] = { name: o.salesRepName || "ไม่ระบุชื่อ", total: 0, count: 0 };
      salesPerf[id].total += o.total;
      salesPerf[id].count += 1;
    });
    const salesPerformance = Object.values(salesPerf).sort((a, b) => b.total - a.total);

    // Top Products
    const items: Record<string, { name: string, qty: number, revenue: number }> = {};
    orders.forEach(o => {
      o.items.forEach(item => {
        if (!items[item.productId]) items[item.productId] = { name: item.productName, qty: 0, revenue: 0 };
        items[item.productId].qty += item.quantity;
        items[item.productId].revenue += item.total;
      });
    });
    const topProducts = Object.values(items).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

    return {
      totalSales,
      targetProgress,
      aov,
      activeClinics,
      pendingOrders,
      processingOrders,
      shippedOrders,
      unpaidOrders,
      thisMonthSales,
      salesPerformance,
      topProducts,
      recentOrders: orders.slice(0, 5),
    };
  }, [orders]);

  // Loading state
  if (loading || permLoading) {
    return <div className="p-8 text-center text-slate-500">กำลังโหลดข้อมูล...</div>;
  }

  // ตรวจสอบสิทธิ์ - ต้องอยู่หลัง hooks ทั้งหมด
  if (!hasPermission("sales.view")) {
    return <AccessDenied message="คุณไม่มีสิทธิ์เข้าถึงหน้า Sales" />;
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              💰 Sales Dashboard
            </h1>
            <p className="text-slate-500 mt-1">รายงานสรุปผลงานฝ่ายขาย K.N.A. Inter Pharma</p>
          </div>
          <Link href="/sales/orders/new">
            <button className="flex items-center gap-2 px-5 py-3 bg-emerald-600 text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all">
              <Plus size={18} /> สร้างออเดอร์ใหม่
            </button>
          </Link>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <KPICard
            title="ยอดขายรวม"
            value={thb(stats.totalSales)}
            sub={`${orders.length} ออเดอร์`}
            icon={TrendingUp}
            color="emerald"
            trend={{ value: 12, isUp: true }}
          />
          <KPICard
            title="ยอดเดือนนี้"
            value={thb(stats.thisMonthSales)}
            sub={`เป้า ${thb(SALES_TARGET)}`}
            icon={Calendar}
            color="blue"
          />
          <KPICard
            title="ยอดเฉลี่ย/บิล"
            value={thb(stats.aov)}
            sub="AOV Performance"
            icon={BarChart3}
            color="purple"
          />
          <KPICard
            title="คลินิกที่ซื้อ"
            value={num(stats.activeClinics)}
            sub="Active Clinics"
            icon={Users}
            color="amber"
          />
        </div>

        {/* Target Progress */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-6 text-white shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="bg-white/20 p-3 rounded-xl">
                <Target size={24} />
              </div>
              <div>
                <h3 className="font-bold text-lg">เป้าหมายยอดขาย</h3>
                <p className="text-white/80 text-sm">ความคืบหน้าเทียบกับเป้าหมาย</p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold">{stats.targetProgress}%</div>
              <div className="text-white/80 text-sm">{thb(stats.totalSales)} / {thb(SALES_TARGET)}</div>
            </div>
          </div>
          <div className="h-4 bg-white/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-white rounded-full transition-all duration-500"
              style={{ width: `${stats.targetProgress}%` }}
            />
          </div>
        </div>

        {/* Quick Actions */}
        <div>
          <h2 className="text-lg font-bold text-slate-800 mb-4">⚡ การดำเนินงาน</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <NavCard
              href="/sales/orders"
              icon={ShoppingCart}
              title="ออเดอร์ทั้งหมด"
              description="ดูและจัดการออเดอร์"
              value={orders.length}
              color="blue"
              badge={stats.pendingOrders}
            />
            <NavCard
              href="/sales/orders?status=processing"
              icon={Clock}
              title="กำลังดำเนินการ"
              description="ออเดอร์ที่ต้องจัดการ"
              value={stats.processingOrders}
              color="amber"
            />
            <NavCard
              href="/sales/orders?status=shipped"
              icon={Truck}
              title="จัดส่งแล้ว"
              description="รอส่งถึงลูกค้า"
              value={stats.shippedOrders}
              color="purple"
            />
            <NavCard
              href="/sales/orders?payment=unpaid"
              icon={DollarSign}
              title="รอชำระเงิน"
              description="ออเดอร์ที่ยังไม่ชำระ"
              value={stats.unpaidOrders}
              color="rose"
            />
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Recent Orders */}
          <div className="lg:col-span-2 rounded-2xl border bg-white p-6 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-bold text-slate-800 flex items-center gap-2">
                <ShoppingCart size={20} className="text-blue-600" />
                ออเดอร์ล่าสุด
              </h2>
              <Link href="/sales/orders" className="text-blue-600 text-sm font-medium hover:underline">
                ดูทั้งหมด →
              </Link>
            </div>
            <div className="space-y-3">
              {stats.recentOrders.map((order) => (
                <OrderRow key={order.id} order={order} />
              ))}
              {stats.recentOrders.length === 0 && (
                <p className="text-center text-slate-400 py-8">ยังไม่มีออเดอร์</p>
              )}
            </div>
          </div>

          {/* Top Products */}
          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="mb-4 font-bold text-slate-800 flex items-center gap-2">
              <Package size={20} className="text-purple-600" />
              สินค้าขายดี
            </h2>
            <div className="space-y-4">
              {stats.topProducts.map((p, idx) => (
                <div key={idx} className="flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 bg-slate-100 rounded-full flex items-center justify-center text-xs font-bold text-slate-600">
                      {idx + 1}
                    </span>
                    <span className="text-sm font-medium text-slate-700 truncate max-w-[150px]">{p.name}</span>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-800">{thb(p.revenue)}</div>
                    <div className="text-xs text-slate-400">{num(p.qty)} ชิ้น</div>
                  </div>
                </div>
              ))}
              {stats.topProducts.length === 0 && (
                <p className="text-center text-slate-400 py-4">ไม่มีข้อมูล</p>
              )}
            </div>
          </div>
        </div>

        {/* Sales Performance */}
        <div className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="mb-6 font-bold text-slate-800 flex items-center gap-2">
            🥇 Sales Performance
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {stats.salesPerformance.slice(0, 6).map((s, idx) => (
              <div key={idx} className="bg-slate-50 rounded-xl p-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white ${idx === 0 ? "bg-amber-500" : idx === 1 ? "bg-slate-400" : idx === 2 ? "bg-amber-700" : "bg-slate-300"
                    }`}>
                    {idx + 1}
                  </div>
                  <div>
                    <div className="font-medium text-slate-800">{s.name}</div>
                    <div className="text-xs text-slate-500">{s.count} ออเดอร์</div>
                  </div>
                </div>
                <div className="text-xl font-bold text-emerald-600">{thb(s.total)}</div>
                <div className="mt-2 h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 rounded-full"
                    style={{ width: `${Math.min((s.total / (stats.salesPerformance[0]?.total || 1)) * 100, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          {stats.salesPerformance.length === 0 && (
            <p className="text-center text-slate-400 py-8">ยังไม่มีข้อมูลการขาย</p>
          )}
        </div>

        {/* Quick Links */}
        <div>
          <h2 className="text-lg font-bold text-slate-800 mb-4">📊 รายงานและการวิเคราะห์</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <NavCard
              href="/sales/analytics"
              icon={BarChart3}
              title="วิเคราะห์การขาย"
              description="กราฟและสถิติเชิงลึก"
              color="emerald"
            />
            <NavCard
              href="/sales/targets"
              icon={Target}
              title="เป้าหมายยอดขาย"
              description="ตั้งค่าและติดตามเป้าหมาย"
              color="blue"
            />
            <NavCard
              href="/sales/reports"
              icon={FileText}
              title="รายงานการขาย"
              description="ส่งออก PDF และ Excel"
              color="purple"
            />
          </div>
        </div>
      </div>
    </AppLayout>
  );
}