"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";
import { useAuth } from "@/lib/useAuth";
import { AppLayout } from "@/components/AppLayout";
import { type Order } from "@/lib/orderService";
import {
    ArrowLeft,
    BarChart3,
    TrendingUp,
    TrendingDown,
    Calendar,
    Users,
    Package,
    DollarSign,
    ArrowUpRight,
    ArrowDownRight,
} from "lucide-react";

const thb = (n: number) => new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
const num = (n: number) => new Intl.NumberFormat("th-TH").format(n || 0);

const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

export default function AnalyticsPage() {
    const { user, loading } = useAuth();
    const [orders, setOrders] = useState<Order[]>([]);
    const [selectedPeriod, setSelectedPeriod] = useState<"week" | "month" | "quarter" | "year">("month");

    useEffect(() => {
        if (!user) return;

        const q = query(collection(db, COL.orders), orderBy("createdAt", "desc"));
        const unsub = onSnapshot(q, (snap) => {
            const allOrders = snap.docs.map(d => ({ id: d.id, ...d.data() } as Order));
            setOrders(allOrders.filter(o => o.status !== "cancelled"));
        });

        return () => unsub();
    }, [user]);

    const analytics = useMemo(() => {
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();

        // Monthly data for chart (last 6 months)
        const monthlyData: { month: string; sales: number; orders: number }[] = [];
        for (let i = 5; i >= 0; i--) {
            const monthDate = new Date(currentYear, currentMonth - i, 1);
            const month = monthDate.getMonth();
            const year = monthDate.getFullYear();

            const monthOrders = orders.filter(o => {
                if (!o.createdAt) return false;
                const d = typeof (o.createdAt as any).toDate === "function" ? (o.createdAt as any).toDate() : new Date(o.createdAt as any);
                return d.getMonth() === month && d.getFullYear() === year;
            });

            monthlyData.push({
                month: MONTHS[month],
                sales: monthOrders.reduce((sum, o) => sum + (o.total || 0), 0),
                orders: monthOrders.length,
            });
        }

        // Current month vs Previous month
        const thisMonthOrders = orders.filter(o => {
            if (!o.createdAt) return false;
            const d = typeof (o.createdAt as any).toDate === "function" ? (o.createdAt as any).toDate() : new Date(o.createdAt as any);
            return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
        });
        const lastMonthOrders = orders.filter(o => {
            if (!o.createdAt) return false;
            const d = typeof (o.createdAt as any).toDate === "function" ? (o.createdAt as any).toDate() : new Date(o.createdAt as any);
            const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
            const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
            return d.getMonth() === prevMonth && d.getFullYear() === prevYear;
        });

        const thisMonthSales = thisMonthOrders.reduce((sum, o) => sum + (o.total || 0), 0);
        const lastMonthSales = lastMonthOrders.reduce((sum, o) => sum + (o.total || 0), 0);
        const salesGrowth = lastMonthSales > 0 ? ((thisMonthSales - lastMonthSales) / lastMonthSales) * 100 : 0;

        const thisMonthAOV = thisMonthOrders.length > 0 ? thisMonthSales / thisMonthOrders.length : 0;
        const lastMonthAOV = lastMonthOrders.length > 0 ? lastMonthSales / lastMonthOrders.length : 0;
        const aovGrowth = lastMonthAOV > 0 ? ((thisMonthAOV - lastMonthAOV) / lastMonthAOV) * 100 : 0;

        // Top Clinics
        const clinicStats: Record<string, { name: string; orders: number; revenue: number }> = {};
        orders.forEach(o => {
            if (!clinicStats[o.clinicId]) clinicStats[o.clinicId] = { name: o.clinicName, orders: 0, revenue: 0 };
            clinicStats[o.clinicId].orders++;
            clinicStats[o.clinicId].revenue += o.total || 0;
        });
        const topClinics = Object.values(clinicStats).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

        // Top Variants
        const productStats: Record<string, { name: string; qty: number; revenue: number }> = {};
        orders.forEach(o => {
            o.items.forEach(item => {
                const key = item.variant_id || item.product_id || "unknown";
                const display = item.product_name
                    ? `${item.product_name} - ${item.variant_name}`
                    : item.variant_name || item.product_name || key;
                if (!productStats[key]) productStats[key] = { name: display, qty: 0, revenue: 0 };
                productStats[key].qty += item.quantity;
                productStats[key].revenue += item.total;
            });
        });
        const topProducts = Object.values(productStats).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

        // Sales by day of week
        const dayStats = [0, 0, 0, 0, 0, 0, 0]; // Sun to Sat
        const dayLabels = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
        orders.forEach(o => {
            if (!o.createdAt) return;
            const d = typeof (o.createdAt as any).toDate === "function" ? (o.createdAt as any).toDate() : new Date(o.createdAt as any);
            dayStats[d.getDay()] += o.total || 0;
        });

        return {
            monthlyData,
            thisMonthSales,
            lastMonthSales,
            salesGrowth,
            thisMonthOrders: thisMonthOrders.length,
            lastMonthOrders: lastMonthOrders.length,
            thisMonthAOV,
            aovGrowth,
            topClinics,
            topProducts,
            dayStats,
            dayLabels,
        };
    }, [orders]);

    const maxMonthSales = Math.max(...analytics.monthlyData.map(m => m.sales), 1);
    const maxDaySales = Math.max(...analytics.dayStats, 1);

    if (loading || !user) {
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
                <div className="flex items-center gap-4">
                    <Link href="/sales">
                        <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
                            <ArrowLeft size={20} className="text-slate-600" />
                        </button>
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                            <BarChart3 className="text-emerald-600" /> วิเคราะห์การขาย
                        </h1>
                        <p className="text-slate-500 text-sm mt-1">ข้อมูลเชิงลึกและแนวโน้มการขาย</p>
                    </div>
                </div>

                {/* Performance Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-sm text-slate-500">ยอดขายเดือนนี้</span>
                            <div className={`flex items-center gap-1 text-xs font-medium ${analytics.salesGrowth >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                                {analytics.salesGrowth >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                                {Math.abs(analytics.salesGrowth).toFixed(1)}%
                            </div>
                        </div>
                        <div className="text-2xl font-bold text-slate-800">{thb(analytics.thisMonthSales)}</div>
                        <div className="text-xs text-slate-400">เดือนก่อน: {thb(analytics.lastMonthSales)}</div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-sm text-slate-500">ออเดอร์เดือนนี้</span>
                            <div className={`flex items-center gap-1 text-xs font-medium ${analytics.thisMonthOrders >= analytics.lastMonthOrders ? "text-emerald-600" : "text-rose-600"}`}>
                                {analytics.thisMonthOrders >= analytics.lastMonthOrders ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                                {analytics.thisMonthOrders - analytics.lastMonthOrders}
                            </div>
                        </div>
                        <div className="text-2xl font-bold text-slate-800">{num(analytics.thisMonthOrders)}</div>
                        <div className="text-xs text-slate-400">เดือนก่อน: {num(analytics.lastMonthOrders)}</div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-sm text-slate-500">AOV เดือนนี้</span>
                            <div className={`flex items-center gap-1 text-xs font-medium ${analytics.aovGrowth >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                                {analytics.aovGrowth >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                                {Math.abs(analytics.aovGrowth).toFixed(1)}%
                            </div>
                        </div>
                        <div className="text-2xl font-bold text-slate-800">{thb(analytics.thisMonthAOV)}</div>
                        <div className="text-xs text-slate-400">ยอดเฉลี่ยต่อบิล</div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
                        <div className="text-sm text-slate-500 mb-2">คลินิกที่ซื้อ</div>
                        <div className="text-2xl font-bold text-slate-800">{num(analytics.topClinics.length)}</div>
                        <div className="text-xs text-slate-400">Active Customers</div>
                    </div>
                </div>

                {/* Chart Section */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Monthly Sales Chart */}
                    <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                        <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
                            <TrendingUp className="text-blue-600" size={20} />
                            ยอดขายรายเดือน
                        </h3>
                        <div className="flex items-end justify-between gap-2 h-48">
                            {analytics.monthlyData.map((m, idx) => (
                                <div key={idx} className="flex-1 flex flex-col items-center justify-end gap-2">
                                    <div className="text-xs font-bold text-slate-600">{thb(m.sales / 1000)}K</div>
                                    <div
                                        className="w-full bg-gradient-to-t from-blue-500 to-blue-400 rounded-t-lg transition-all duration-500"
                                        style={{ height: `${(m.sales / maxMonthSales) * 150}px`, minHeight: "4px" }}
                                    />
                                    <div className="text-xs text-slate-500">{m.month}</div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Sales by Day */}
                    <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                        <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
                            <Calendar className="text-purple-600" size={20} />
                            ยอดขายตามวัน
                        </h3>
                        <div className="flex items-end justify-between gap-2 h-48">
                            {analytics.dayStats.map((val, idx) => (
                                <div key={idx} className="flex-1 flex flex-col items-center justify-end gap-2">
                                    <div className="text-xs font-bold text-slate-600">{thb(val / 1000)}K</div>
                                    <div
                                        className="w-full bg-gradient-to-t from-purple-500 to-purple-400 rounded-t-lg transition-all duration-500"
                                        style={{ height: `${(val / maxDaySales) * 150}px`, minHeight: "4px" }}
                                    />
                                    <div className="text-xs text-slate-500">{analytics.dayLabels[idx]}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Top Clinics */}
                    <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                        <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                            <Users className="text-amber-600" size={20} />
                            คลินิกยอดสั่งซื้อสูงสุด
                        </h3>
                        <div className="space-y-4">
                            {analytics.topClinics.map((c, idx) => (
                                <div key={idx} className="flex items-center gap-4">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white ${idx === 0 ? "bg-amber-500" : idx === 1 ? "bg-slate-400" : idx === 2 ? "bg-amber-700" : "bg-slate-300"
                                        }`}>
                                        {idx + 1}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="font-medium text-slate-800 truncate">{c.name}</div>
                                        <div className="text-xs text-slate-400">{c.orders} ออเดอร์</div>
                                    </div>
                                    <div className="text-right">
                                        <div className="font-bold text-slate-800">{thb(c.revenue)}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Top Products */}
                    <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
                        <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                            <Package className="text-emerald-600" size={20} />
                            สินค้าขายดี
                        </h3>
                        <div className="space-y-4">
                            {analytics.topProducts.map((p, idx) => (
                                <div key={idx} className="flex items-center gap-4">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white ${idx === 0 ? "bg-emerald-500" : idx === 1 ? "bg-emerald-400" : idx === 2 ? "bg-emerald-300" : "bg-slate-300 text-slate-600"
                                        }`}>
                                        {idx + 1}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="font-medium text-slate-800 truncate">{p.name}</div>
                                        <div className="text-xs text-slate-400">{num(p.qty)} ชิ้น</div>
                                    </div>
                                    <div className="text-right">
                                        <div className="font-bold text-emerald-600">{thb(p.revenue)}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
