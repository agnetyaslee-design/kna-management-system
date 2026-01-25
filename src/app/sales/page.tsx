"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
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
  Users,
  ShoppingCart,
  BarChart3,
  Plus,
  Clock,
  Truck,
  DollarSign,
} from "lucide-react";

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

function OrderRow({ order }: { order: Order }) {
  return (
    <Link href={`/sales/orders/${order.id}`}>
      <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer">
        <div>
          <div className="font-medium text-slate-800">{order.orderNumber}</div>
          <div className="text-sm text-slate-500">{order.clinicName}</div>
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
  const { can, loading: permLoading } = usePermissions();
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (!user) return;
    if (!can("orders", "read")) {
      setOrders([]);
      return;
    }
    const q = query(collection(db, COL.orders), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      const allOrders = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
      setOrders(allOrders.filter((o) => o.status !== "cancelled"));
    });
    return () => unsub();
  }, [user, can]);

  const stats = useMemo(() => {
    const totalSales = orders.reduce((sum, o) => sum + (o.total || 0), 0);
    const aov = orders.length > 0 ? totalSales / orders.length : 0;
    const activeClinics = new Set(orders.map((o) => o.clinicId)).size;
    const pendingOrders = orders.filter((o) => o.status === "pending").length;
    const processingOrders = orders.filter((o) => ["confirmed", "processing"].includes(o.status)).length;
    const shippedOrders = orders.filter((o) => o.status === "shipped").length;
    const unpaidOrders = orders.filter((o) => o.paymentStatus === "unpaid").length;

    const items: Record<string, { name: string; qty: number; revenue: number }> = {};
    orders.forEach((o) => {
      o.items.forEach((item) => {
        const key = item.variant_id || item.product_id || "unknown";
        const display = item.product_name ? `${item.product_name} - ${item.variant_name}` : item.variant_name || item.product_name || key;
        if (!items[key]) items[key] = { name: display, qty: 0, revenue: 0 };
        items[key].qty += item.quantity;
        items[key].revenue += item.total;
      });
    });
    const topVariants = Object.values(items).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

    return {
      totalSales,
      aov,
      activeClinics,
      pendingOrders,
      processingOrders,
      shippedOrders,
      unpaidOrders,
      topVariants,
      recentOrders: orders.slice(0, 5),
    };
  }, [orders]);

  if (loading || permLoading) {
    return <div className="p-8 text-center text-slate-500">Loading...</div>;
  }

  if (!can("sales", "read")) {
    return <AccessDenied message="Access denied" />;
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Sales Dashboard</h1>
            <p className="text-slate-500">Overview of sales performance</p>
          </div>
          {can("orders", "create") && (
            <Link href="/sales/orders/new">
              <button className="flex items-center gap-2 px-5 py-3 bg-emerald-600 text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all">
                <Plus size={18} /> New Order
              </button>
            </Link>
          )}
        </div>

        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <KPICard title="Total Sales" value={thb(stats.totalSales)} sub={`${orders.length} orders`} icon={TrendingUp} color="emerald" />
          <KPICard title="AOV" value={thb(stats.aov)} sub="Average order value" icon={BarChart3} color="blue" />
          <KPICard title="Active Clinics" value={num(stats.activeClinics)} sub="Unique clinics" icon={Users} color="purple" />
          <KPICard title="Unpaid" value={num(stats.unpaidOrders)} sub="Orders" icon={DollarSign} color="rose" />
        </div>

        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <KPICard title="Pending" value={num(stats.pendingOrders)} icon={Clock} color="amber" />
          <KPICard title="Processing" value={num(stats.processingOrders)} icon={ShoppingCart} color="blue" />
          <KPICard title="Shipped" value={num(stats.shippedOrders)} icon={Truck} color="purple" />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border bg-white p-6 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-bold text-slate-800">Recent Orders</h2>
              <Link href="/sales/orders" className="text-blue-600 text-sm font-medium hover:underline">
                View all →
              </Link>
            </div>
            <div className="space-y-3">
              {stats.recentOrders.map((order) => (
                <OrderRow key={order.id} order={order} />
              ))}
              {stats.recentOrders.length === 0 && <p className="text-center text-slate-400 py-8">No orders</p>}
            </div>
          </div>

          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="mb-4 font-bold text-slate-800">Top Variants</h2>
            <div className="space-y-4">
              {stats.topVariants.map((p, idx) => (
                <div key={idx} className="flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 bg-slate-100 rounded-full flex items-center justify-center text-xs font-bold text-slate-600">
                      {idx + 1}
                    </span>
                    <span className="text-sm font-medium text-slate-700 truncate max-w-[150px]">{p.name}</span>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-800">{thb(p.revenue)}</div>
                    <div className="text-xs text-slate-400">{num(p.qty)} units</div>
                  </div>
                </div>
              ))}
              {stats.topVariants.length === 0 && <p className="text-center text-slate-400 py-4">No data</p>}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
