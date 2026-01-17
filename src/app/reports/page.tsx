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
import { exportTableToExcel } from "@/lib/exportExcel";

function thb(n: number) {
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(n || 0);
}

function num(n: number) {
  return new Intl.NumberFormat("th-TH").format(n || 0);
}

type ReportType = "overview" | "sales" | "products" | "clinics" | "team";

const PANEL = "rounded-2xl border border-slate-200/70 bg-white/80 p-5 shadow-sm backdrop-blur";
const EXPORT_BUTTON =
  "inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 shadow-sm transition-all hover:bg-emerald-600 hover:text-white hover:shadow-md";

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

  const exportToExcel = (data: any[], filename: string, title?: string) => {
    if (!data.length) return;
    exportTableToExcel(data, { filename, title });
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
      <div className="relative mb-6 overflow-hidden rounded-3xl border border-slate-200/70 bg-white/80 p-6 shadow-sm animate-rise">
        <div className="absolute -right-12 -top-12 h-32 w-32 rounded-full bg-emerald-100/60 blur-2xl" />
        <div className="absolute -left-10 bottom-0 h-24 w-24 rounded-full bg-amber-100/60 blur-2xl" />
        <div className="relative">
          <div className="text-[11px] font-semibold uppercase tracking-[0.3em] text-slate-500">K.N.A. Inter Pharma</div>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900">รายงาน</h1>
          <p className="mt-1 text-sm text-slate-500">สรุปข้อมูลและ Export รายงาน</p>
        </div>
      </div>

      {/* Report Type Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 rounded-3xl border border-slate-200/70 bg-white/80 p-2 shadow-sm backdrop-blur animate-rise-1">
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
              "rounded-full px-4 py-2 text-sm font-semibold transition-all",
              reportType === key
                ? "bg-slate-900 text-white shadow-md shadow-slate-900/20"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100",
            ].join(" ")}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Overview Report */}
      {reportType === "overview" && (
        <div className="space-y-6 animate-rise-2">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">ยอดขายรวม</div>
              <div className="mt-2 text-3xl font-semibold text-slate-900">{thb(totalRevenue)}</div>
              <div className="mt-1 text-xs text-slate-500">{orders.length} ออเดอร์</div>
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-500 to-cyan-500" />
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">คลินิก</div>
              <div className="mt-2 text-3xl font-semibold text-slate-900">{num(clinics.length)}</div>
              <div className="mt-1 text-xs text-slate-500">{clinicsByRegion.length} ภูมิภาค</div>
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-500 to-orange-500" />
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">มูลค่าสต็อก</div>
              <div className="mt-2 text-3xl font-semibold text-slate-900">{thb(totalStockValue)}</div>
              <div className="mt-1 text-xs text-slate-500">{products.length} สินค้า</div>
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-slate-500 to-slate-700" />
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">ทีมงาน</div>
              <div className="mt-2 text-3xl font-semibold text-slate-900">{num(teamMembers.length)}</div>
              <div className="mt-1 text-xs text-slate-500">
                {teamByDept.map((t) => `${getTeamLabel(t.team as any)} ${t.count}`).join(", ")}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white/80 p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold text-slate-900">📋 สรุปสำหรับผู้บริหาร</h2>
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4 text-emerald-900">
              <h3 className="text-sm font-semibold mb-2">สถานะธุรกิจ K.N.A. Inter Pharma</h3>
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
      )}

      {/* Sales Report */}
      {reportType === "sales" && (
        <div className="space-y-6 animate-rise-2">
          <div className="flex justify-end">
            <button
              onClick={() => exportToExcel(
                orders.map(o => ({
                  orderNumber: o.orderNumber,
                  clinic: o.clinicName,
                  date: o.orderedAt?.toDate?.()?.toISOString() || "",
                  total: o.total,
                  status: o.status,
                  payment: o.paymentStatus,
                  salesRep: o.salesRepName,
                })),
                "sales_report",
                "รายงานยอดขาย"
              )}
              className={EXPORT_BUTTON}
            >
              📥 Export Excel
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className={PANEL}>
              <h2 className="mb-4 text-lg font-semibold text-slate-900">💰 ยอดขายตาม Sales</h2>
              <div className="space-y-3">
                {salesByRep.map((rep, idx) => (
                  <div key={rep.id} className="flex items-center gap-3">
                    <div className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-white ${idx === 0 ? "bg-yellow-500" : idx === 1 ? "bg-slate-400" : idx === 2 ? "bg-amber-600" : "bg-slate-300"
                      }`}>
                      {idx + 1}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-slate-800">{rep.name}</div>
                      <div className="text-xs text-slate-500">{rep.orders} ออเดอร์</div>
                    </div>
                    <div className="text-right font-semibold text-emerald-700">{thb(rep.revenue)}</div>
                  </div>
                ))}
                {salesByRep.length === 0 && (
                  <div className="py-8 text-center text-slate-400">ยังไม่มีข้อมูล</div>
                )}
              </div>
            </div>

            <div className={PANEL}>
              <h2 className="mb-4 text-lg font-semibold text-slate-900">📊 สรุปยอดขาย</h2>
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-600">ยอดขายรวม</span>
                  <span className="text-xl font-semibold text-emerald-700">{thb(totalRevenue)}</span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-600">จำนวนออเดอร์</span>
                  <span className="text-xl font-semibold text-slate-800">{num(orders.length)}</span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-600">ยอดเฉลี่ยต่อออเดอร์</span>
                  <span className="text-xl font-semibold text-slate-900">
                    {thb(orders.length > 0 ? totalRevenue / orders.length : 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-emerald-50 p-3">
                  <span className="text-slate-600">ชำระแล้ว</span>
                  <span className="text-xl font-semibold text-emerald-700">
                    {orders.filter(o => o.paymentStatus === "paid").length} ออเดอร์
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-rose-50 p-3">
                  <span className="text-slate-600">ยังไม่ชำระ</span>
                  <span className="text-xl font-semibold text-rose-600">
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
        <div className="space-y-6 animate-rise-2">
          <div className="flex justify-end">
            <button
              onClick={() => exportToExcel(
                productsSold.map(p => ({
                  product: p.name,
                  quantitySold: p.quantity,
                  revenue: p.revenue,
                })),
                "products_report",
                "รายงานสินค้า"
              )}
              className={EXPORT_BUTTON}
            >
              📥 Export Excel
            </button>
          </div>

          <div className={PANEL}>
            <h2 className="mb-4 text-lg font-semibold text-slate-900">📦 สินค้าขายดี</h2>
            <div className="overflow-x-auto rounded-xl border border-slate-200/70">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs text-slate-500">
                  <tr>
                    <th className="py-3 px-3">อันดับ</th>
                    <th className="px-3">สินค้า</th>
                    <th className="px-3 text-right">จำนวนขาย</th>
                    <th className="px-3 text-right">ยอดขาย</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60">
                  {productsSold.map((p, idx) => (
                    <tr key={p.id} className="bg-white">
                      <td className="py-3 px-3">
                        <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white ${idx === 0 ? "bg-yellow-500" : idx === 1 ? "bg-slate-400" : idx === 2 ? "bg-amber-600" : "bg-slate-300"
                          }`}>
                          {idx + 1}
                        </span>
                      </td>
                      <td className="px-3 font-medium text-slate-800">{p.name}</td>
                      <td className="px-3 text-right">{num(p.quantity)}</td>
                      <td className="px-3 text-right font-semibold text-emerald-700">{thb(p.revenue)}</td>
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
        <div className="space-y-6 animate-rise-2">
          <div className="flex justify-end">
            <button
              onClick={() => exportToExcel(
                clinics.map(c => ({
                  name: c.name,
                  type: c.type,
                  region: c.region,
                  province: c.province,
                  totalOrders: c.totalOrders,
                  totalRevenue: c.totalRevenue,
                })),
                "clinics_report",
                "รายงานคลินิก"
              )}
              className={EXPORT_BUTTON}
            >
              📥 Export Excel
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className={PANEL}>
              <h2 className="mb-4 text-lg font-semibold text-slate-900">🗺️ ยอดขายตามภูมิภาค</h2>
              <div className="space-y-3">
                {clinicsByRegion.map((r) => (
                  <div key={r.region} className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-slate-800">{getRegionLabel(r.region as any)}</span>
                        <span className="text-sm font-semibold text-emerald-700">{thb(r.revenue)}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>{r.count} คลินิก</span>
                        <span>{r.orders} ออเดอร์</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500"
                          style={{ width: `${(r.revenue / (clinicsByRegion[0]?.revenue || 1)) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={PANEL}>
              <h2 className="mb-4 text-lg font-semibold text-slate-900">🏆 Top 10 คลินิก</h2>
              <div className="space-y-2">
                {topClinics.map((c, idx) => (
                  <div key={c.id} className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-slate-50/80">
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white ${idx === 0 ? "bg-yellow-500" : idx === 1 ? "bg-slate-400" : idx === 2 ? "bg-amber-600" : "bg-slate-300"
                      }`}>
                      {idx + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-slate-800 truncate">{c.name}</div>
                      <div className="text-xs text-slate-500">{c.totalOrders || 0} ออเดอร์</div>
                    </div>
                    <div className="text-right font-semibold text-emerald-700">{thb(c.totalRevenue || 0)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Team Report */}
      {reportType === "team" && (
        <div className="space-y-6 animate-rise-2">
          <div className="flex justify-end">
            <button
              onClick={() => exportToExcel(
                teamMembers.map(m => ({
                  name: m.name,
                  email: m.email,
                  team: m.team,
                  role: m.role,
                  isActive: m.isActive,
                })),
                "team_report",
                "รายงานทีมงาน"
              )}
              className={EXPORT_BUTTON}
            >
              📥 Export Excel
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className={PANEL}>
              <h2 className="mb-4 text-lg font-semibold text-slate-900">👥 จำนวนพนักงานตามทีม</h2>
              <div className="space-y-4">
                {teamByDept.map((t) => (
                  <div key={t.team} className="flex items-center gap-4">
                    <div className="flex-1">
                      <div className="mb-1 flex items-center justify-between">
                        <span className="font-medium text-slate-800">{getTeamLabel(t.team as any)}</span>
                        <span className="text-lg font-semibold text-slate-800">{t.count}</span>
                      </div>
                      <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${t.team === "sales" ? "bg-emerald-500" :
                              t.team === "marketing" ? "bg-rose-500" :
                                t.team === "management" ? "bg-amber-500" :
                                  "bg-teal-500"
                            }`}
                          style={{ width: `${(t.count / teamMembers.length) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={PANEL}>
              <h2 className="mb-4 text-lg font-semibold text-slate-900">🏆 ผลงาน Sales</h2>
              <div className="space-y-3">
                {salesByRep.slice(0, 5).map((rep, idx) => (
                  <div key={rep.id} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white ${idx === 0 ? "bg-yellow-500" : idx === 1 ? "bg-slate-400" : idx === 2 ? "bg-amber-600" : "bg-slate-300"
                      }`}>
                      {idx + 1}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-slate-800">{rep.name}</div>
                      <div className="text-xs text-slate-500">{rep.orders} ออเดอร์</div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-emerald-700">{thb(rep.revenue)}</div>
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




