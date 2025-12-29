"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import type { Product, StockCurrent, StockMovement } from "@/lib/stockService";
import type { Clinic } from "@/lib/clinicService";
import type { Order } from "@/lib/orderService";
import type { TeamMember } from "@/lib/teamService";
import { getRegionLabel } from "@/lib/clinicService";
import { getTeamLabel } from "@/lib/teamService";

function thb(n: number) {
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
}

function num(n: number) {
  return new Intl.NumberFormat("th-TH").format(n || 0);
}

type ReportType = "overview" | "sales" | "products" | "clinics" | "team";

export default function ReportsPage() {
  const { user, loading } = useAuth();
  const [reportType, setReportType] = useState<ReportType>("overview");

  const [products, setProducts] = useState<Product[]>([]);
  const [stockCurrent, setStockCurrent] = useState<StockCurrent[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);

  useEffect(() => {
    if (!user) return;

    const unsubProducts = onSnapshot(
      query(collection(db, COL.products)),
      (snap) => setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)))
    );

    const unsubStock = onSnapshot(
      collection(db, COL.stockCurrent),
      (snap) => setStockCurrent(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockCurrent)))
    );

    const unsubMovements = onSnapshot(
      query(collection(db, COL.stockMovements), orderBy("createdAt", "desc")),
      (snap) => setMovements(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockMovement)))
    );

    const unsubClinics = onSnapshot(
      query(collection(db, COL.clinics)),
      (snap) => setClinics(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Clinic)))
    );

    const unsubOrders = onSnapshot(
      query(collection(db, COL.orders), orderBy("createdAt", "desc")),
      (snap) => setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order)))
    );

    const unsubTeam = onSnapshot(
      query(collection(db, COL.users)),
      (snap) => setTeamMembers(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TeamMember)))
    );

    return () => {
      unsubProducts();
      unsubStock();
      unsubMovements();
      unsubClinics();
      unsubOrders();
      unsubTeam();
    };
  }, [user]);

  // Computed Values
  const totalRevenue = useMemo(() => {
    return orders.filter((o) => o.status !== "cancelled").reduce((sum, o) => sum + (o.total || 0), 0);
  }, [orders]);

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

  const productsSold = useMemo(() => {
    const sales: Record<string, { name: string; quantity: number; revenue: number }> = {};
    for (const order of orders) {
      if (order.status === "cancelled") continue;
      for (const item of order.items || []) {
        if (!sales[item.productId]) {
          sales[item.productId] = { name: item.productName, quantity: 0, revenue: 0 };
        }
        sales[item.productId].quantity += item.quantity;
        sales[item.productId].revenue += item.total;
      }
    }
    return Object.entries(sales)
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [orders]);

  const clinicsByRegion = useMemo(() => {
    const regions: Record<string, { count: number; revenue: number; orders: number }> = {};
    for (const clinic of clinics) {
      if (!regions[clinic.region]) {
        regions[clinic.region] = { count: 0, revenue: 0, orders: 0 };
      }
      regions[clinic.region].count++;
      regions[clinic.region].revenue += clinic.totalRevenue || 0;
      regions[clinic.region].orders += clinic.totalOrders || 0;
    }
    return Object.entries(regions)
      .map(([region, data]) => ({ region, ...data }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [clinics]);

  const topClinics = useMemo(() => {
    return [...clinics].sort((a, b) => (b.totalRevenue || 0) - (a.totalRevenue || 0)).slice(0, 10);
  }, [clinics]);

  const salesByRep = useMemo(() => {
    const reps: Record<string, { name: string; orders: number; revenue: number }> = {};
    for (const order of orders) {
      if (order.status === "cancelled" || !order.salesRepId) continue;
      if (!reps[order.salesRepId]) {
        reps[order.salesRepId] = { name: order.salesRepName || order.salesRepId, orders: 0, revenue: 0 };
      }
      reps[order.salesRepId].orders++;
      reps[order.salesRepId].revenue += order.total || 0;
    }
    return Object.entries(reps)
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [orders]);

  const teamByDept = useMemo(() => {
    const teams: Record<string, number> = {};
    for (const member of teamMembers) {
      if (!member.team) continue;
      teams[member.team] = (teams[member.team] || 0) + 1;
    }
    return Object.entries(teams).map(([team, count]) => ({ team, count }));
  }, [teamMembers]);

  const exportToCSV = (data: any[], filename: string) => {
    if (!data.length) return;
    
    const headers = Object.keys(data[0]);
    const csvContent = [
      headers.join(","),
      ...data.map(row => headers.map(h => JSON.stringify(row[h] ?? "")).join(","))
    ].join("\n");
    
    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${filename}_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm text-slate-600">กำลังโหลด...</div>
      </div>
    );
  }

  return (
    <AppLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">📈 รายงาน</h1>
        <p className="text-slate-500">สรุปข้อมูลและ Export รายงาน</p>
      </div>

      {/* Report Type Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {(
          [
            ["overview", "📊 ภาพรวม"],
            ["sales", "💰 ยอดขาย"],
            ["products", "📦 สินค้า"],
            ["clinics", "🏥 คลินิก"],
            ["team", "👥 ทีมงาน"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setReportType(key)}
            className={[
              "rounded-xl px-4 py-2 text-sm font-medium transition-all",
              reportType === key
                ? "bg-blue-600 text-white shadow-lg shadow-blue-200"
                : "bg-white text-slate-600 hover:bg-slate-100 border",
            ].join(" ")}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Overview Report */}
      {reportType === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border bg-gradient-to-br from-emerald-500 to-emerald-600 p-5 text-white shadow-lg">
              <div className="text-sm opacity-80">ยอดขายรวม</div>
              <div className="mt-1 text-3xl font-bold">{thb(totalRevenue)}</div>
              <div className="mt-2 text-sm opacity-80">{orders.length} ออเดอร์</div>
            </div>
            <div className="rounded-2xl border bg-gradient-to-br from-blue-500 to-blue-600 p-5 text-white shadow-lg">
              <div className="text-sm opacity-80">คลินิก</div>
              <div className="mt-1 text-3xl font-bold">{num(clinics.length)}</div>
              <div className="mt-2 text-sm opacity-80">{clinicsByRegion.length} ภูมิภาค</div>
            </div>
            <div className="rounded-2xl border bg-gradient-to-br from-purple-500 to-purple-600 p-5 text-white shadow-lg">
              <div className="text-sm opacity-80">มูลค่าสต็อก</div>
              <div className="mt-1 text-3xl font-bold">{thb(totalStockValue)}</div>
              <div className="mt-2 text-sm opacity-80">{products.length} สินค้า</div>
            </div>
            <div className="rounded-2xl border bg-gradient-to-br from-amber-500 to-amber-600 p-5 text-white shadow-lg">
              <div className="text-sm opacity-80">ทีมงาน</div>
              <div className="mt-1 text-3xl font-bold">{num(teamMembers.length)}</div>
              <div className="mt-2 text-sm opacity-80">
                {teamByDept.map((t) => `${getTeamLabel(t.team as any)} ${t.count}`).join(", ")}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-800">📋 สรุปสำหรับผู้บริหาร</h2>
            <div className="prose prose-slate max-w-none">
              <div className="rounded-xl bg-blue-50 p-4 text-blue-900">
                <h3 className="text-base font-semibold mb-2">🎯 สถานะธุรกิจ K.N.A. Inter Pharma</h3>
                <ul className="text-sm space-y-1 list-disc list-inside">
                  <li>มีลูกค้าคลินิก <strong>{clinics.length}</strong> แห่ง กระจายใน <strong>{clinicsByRegion.length}</strong> ภูมิภาค</li>
                  <li>ยอดขายรวม <strong>{thb(totalRevenue)}</strong> จาก <strong>{orders.length}</strong> ออเดอร์</li>
                  <li>มีสินค้า <strong>{products.length}</strong> รายการ มูลค่าสต็อกรวม <strong>{thb(totalStockValue)}</strong></li>
                  <li>ทีมงาน <strong>{teamMembers.length}</strong> คน (Sales: {teamMembers.filter(m => m.team === "sales").length}, Marketing: {teamMembers.filter(m => m.team === "marketing").length})</li>
                  {topClinics[0] && (
                    <li>คลินิกที่มียอดสั่งซื้อสูงสุด: <strong>{topClinics[0].name}</strong> ({thb(topClinics[0].totalRevenue || 0)})</li>
                  )}
                  {productsSold[0] && (
                    <li>สินค้าขายดีอันดับ 1: <strong>{productsSold[0].name}</strong> ({num(productsSold[0].quantity)} หน่วย)</li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sales Report */}
      {reportType === "sales" && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              onClick={() => exportToCSV(
                orders.map(o => ({
                  orderNumber: o.orderNumber,
                  clinic: o.clinicName,
                  date: o.orderedAt?.toDate?.()?.toISOString() || "",
                  total: o.total,
                  status: o.status,
                  payment: o.paymentStatus,
                  salesRep: o.salesRepName,
                })),
                "sales_report"
              )}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-lg hover:bg-emerald-700"
            >
              📥 Export CSV
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-800">💰 ยอดขายตาม Sales</h2>
              <div className="space-y-3">
                {salesByRep.map((rep, idx) => (
                  <div key={rep.id} className="flex items-center gap-3">
                    <div className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-white ${
                      idx === 0 ? "bg-yellow-500" : idx === 1 ? "bg-slate-400" : idx === 2 ? "bg-amber-600" : "bg-slate-300"
                    }`}>
                      {idx + 1}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-slate-800">{rep.name}</div>
                      <div className="text-xs text-slate-500">{rep.orders} ออเดอร์</div>
                    </div>
                    <div className="text-right font-semibold text-emerald-600">{thb(rep.revenue)}</div>
                  </div>
                ))}
                {salesByRep.length === 0 && (
                  <div className="py-8 text-center text-slate-400">ยังไม่มีข้อมูล</div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-800">📊 สรุปยอดขาย</h2>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                  <span className="text-slate-600">ยอดขายรวม</span>
                  <span className="text-xl font-bold text-emerald-600">{thb(totalRevenue)}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                  <span className="text-slate-600">จำนวนออเดอร์</span>
                  <span className="text-xl font-bold text-slate-800">{num(orders.length)}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                  <span className="text-slate-600">ยอดเฉลี่ยต่อออเดอร์</span>
                  <span className="text-xl font-bold text-blue-600">
                    {thb(orders.length > 0 ? totalRevenue / orders.length : 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                  <span className="text-slate-600">ชำระแล้ว</span>
                  <span className="text-xl font-bold text-green-600">
                    {orders.filter(o => o.paymentStatus === "paid").length} ออเดอร์
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-red-50">
                  <span className="text-slate-600">ยังไม่ชำระ</span>
                  <span className="text-xl font-bold text-red-600">
                    {orders.filter(o => o.paymentStatus === "unpaid").length} ออเดอร์
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Products Report */}
      {reportType === "products" && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              onClick={() => exportToCSV(
                productsSold.map(p => ({
                  product: p.name,
                  quantitySold: p.quantity,
                  revenue: p.revenue,
                })),
                "products_report"
              )}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-lg hover:bg-emerald-700"
            >
              📥 Export CSV
            </button>
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-800">📦 สินค้าขายดี</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="text-left text-xs text-slate-500 border-b">
                  <tr>
                    <th className="py-3">อันดับ</th>
                    <th>สินค้า</th>
                    <th className="text-right">จำนวนขาย</th>
                    <th className="text-right">ยอดขาย</th>
                  </tr>
                </thead>
                <tbody>
                  {productsSold.map((p, idx) => (
                    <tr key={p.id} className="border-b">
                      <td className="py-3">
                        <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white ${
                          idx === 0 ? "bg-yellow-500" : idx === 1 ? "bg-slate-400" : idx === 2 ? "bg-amber-600" : "bg-slate-300"
                        }`}>
                          {idx + 1}
                        </span>
                      </td>
                      <td className="font-medium text-slate-800">{p.name}</td>
                      <td className="text-right">{num(p.quantity)}</td>
                      <td className="text-right font-semibold text-emerald-600">{thb(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Clinics Report */}
      {reportType === "clinics" && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              onClick={() => exportToCSV(
                clinics.map(c => ({
                  name: c.name,
                  type: c.type,
                  region: c.region,
                  province: c.province,
                  totalOrders: c.totalOrders,
                  totalRevenue: c.totalRevenue,
                })),
                "clinics_report"
              )}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-lg hover:bg-emerald-700"
            >
              📥 Export CSV
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-800">🗺️ ยอดขายตามภูมิภาค</h2>
              <div className="space-y-3">
                {clinicsByRegion.map((r) => (
                  <div key={r.region} className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-slate-800">{getRegionLabel(r.region as any)}</span>
                        <span className="text-sm font-semibold text-emerald-600">{thb(r.revenue)}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>{r.count} คลินิก</span>
                        <span>{r.orders} ออเดอร์</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                          style={{ width: `${(r.revenue / (clinicsByRegion[0]?.revenue || 1)) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-800">🏆 Top 10 คลินิก</h2>
              <div className="space-y-2">
                {topClinics.map((c, idx) => (
                  <div key={c.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50">
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white ${
                      idx === 0 ? "bg-yellow-500" : idx === 1 ? "bg-slate-400" : idx === 2 ? "bg-amber-600" : "bg-slate-300"
                    }`}>
                      {idx + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-slate-800 truncate">{c.name}</div>
                      <div className="text-xs text-slate-500">{c.totalOrders || 0} ออเดอร์</div>
                    </div>
                    <div className="text-right font-semibold text-emerald-600">{thb(c.totalRevenue || 0)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Team Report */}
      {reportType === "team" && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              onClick={() => exportToCSV(
                teamMembers.map(m => ({
                  name: m.name || m.displayName,
                  email: m.email,
                  team: m.team,
                  role: m.role,
                  isActive: m.isActive,
                })),
                "team_report"
              )}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-lg hover:bg-emerald-700"
            >
              📥 Export CSV
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-800">👥 จำนวนพนักงานตามทีม</h2>
              <div className="space-y-4">
                {teamByDept.map((t) => (
                  <div key={t.team} className="flex items-center gap-4">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-slate-800">{getTeamLabel(t.team as any)}</span>
                        <span className="text-lg font-bold text-slate-800">{t.count}</span>
                      </div>
                      <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            t.team === "sales" ? "bg-blue-500" :
                            t.team === "marketing" ? "bg-purple-500" :
                            t.team === "management" ? "bg-amber-500" :
                            "bg-green-500"
                          }`}
                          style={{ width: `${(t.count / teamMembers.length) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-800">🏆 ผลงาน Sales</h2>
              <div className="space-y-3">
                {salesByRep.slice(0, 5).map((rep, idx) => (
                  <div key={rep.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white ${
                      idx === 0 ? "bg-yellow-500" : idx === 1 ? "bg-slate-400" : idx === 2 ? "bg-amber-600" : "bg-slate-300"
                    }`}>
                      {idx + 1}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-slate-800">{rep.name}</div>
                      <div className="text-xs text-slate-500">{rep.orders} ออเดอร์</div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-emerald-600">{thb(rep.revenue)}</div>
                    </div>
                  </div>
                ))}
                {salesByRep.length === 0 && (
                  <div className="py-8 text-center text-slate-400">ยังไม่มีข้อมูลยอดขาย</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}




