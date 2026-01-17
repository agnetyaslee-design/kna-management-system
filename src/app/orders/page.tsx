"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import type { Product, Warehouse, StockCurrent } from "@/lib/stockService";
import type { Clinic } from "@/lib/clinicService";
import type { TeamMember } from "@/lib/teamService";
import {
  createOrder,
  updateOrderStatus,
  updatePaymentStatus,
  getOrderStatusLabel,
  getOrderStatusColor,
  getPaymentStatusLabel,
  getPaymentStatusColor,
  type Order,
  type OrderItem,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/orderService";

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

export default function OrdersPage() {
  const { user, loading } = useAuth();
  const { team, loading: permissionsLoading } = usePermissions();
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [stockCurrent, setStockCurrent] = useState<StockCurrent[]>([]);
  const [salesReps, setSalesReps] = useState<TeamMember[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [filterStatus, setFilterStatus] = useState<OrderStatus | "all">("all");

  const [form, setForm] = useState({
    clinicId: "",
    warehouseId: "",
    salesRepId: "",
    discount: "0",
    notes: "",
  });

  const [orderItems, setOrderItems] = useState<{ productId: string; quantity: string; unitPrice: string }[]>([
    { productId: "", quantity: "1", unitPrice: "0" },
  ]);

  useEffect(() => {
    if (!user) return;

    const unsubOrders = onSnapshot(
      query(collection(db, COL.orders), orderBy("createdAt", "desc")),
      (snap) => {
        setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order)));
      },
      (error) => {
        console.error("Error fetching orders:", error);
        setNotice({ type: "error", text: "เกิดข้อผิดพลาดในการโหลดข้อมูลออเดอร์" });
      }
    );

    const unsubClinics = onSnapshot(
      query(collection(db, COL.clinics), orderBy("name")),
      (snap) => {
        const allClinics = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Clinic));
        // Filter active clinics on client side (default to true if isActive is undefined)
        const activeClinics = allClinics.filter((c) => (c.isActive ?? true) === true);
        setClinics(activeClinics);
      },
      (error) => {
        console.error("Error fetching clinics:", error);
        setNotice({ type: "error", text: "เกิดข้อผิดพลาดในการโหลดข้อมูลคลินิก" });
      }
    );

    const unsubProducts = onSnapshot(
      query(collection(db, COL.products), orderBy("name")),
      (snap) => {
        setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)));
      },
      (error) => {
        console.error("Error fetching products:", error);
      }
    );

    const unsubWarehouses = onSnapshot(
      query(collection(db, COL.warehouses)),
      (snap) => {
        setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)));
      },
      (error) => {
        console.error("Error fetching warehouses:", error);
      }
    );

    const unsubStock = onSnapshot(
      collection(db, COL.stockCurrent),
      (snap) => {
        setStockCurrent(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockCurrent)));
      },
      (error) => {
        console.error("Error fetching stock:", error);
      }
    );

    const unsubSales = onSnapshot(
      query(collection(db, COL.users), where("team", "==", "sales")),
      (snap) => {
        setSalesReps(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TeamMember)));
      },
      (error) => {
        console.error("Error fetching sales reps:", error);
      }
    );

    return () => {
      unsubOrders();
      unsubClinics();
      unsubProducts();
      unsubWarehouses();
      unsubStock();
      unsubSales();
    };
  }, [user]);

  const filteredOrders = useMemo(() => {
    if (filterStatus === "all") return orders;
    return orders.filter((o) => o.status === filterStatus);
  }, [orders, filterStatus]);

  const totalRevenue = useMemo(() => {
    return orders.filter((o) => o.status !== "cancelled").reduce((sum, o) => sum + (o.total || 0), 0);
  }, [orders]);

  const pendingCount = useMemo(() => orders.filter((o) => o.status === "pending").length, [orders]);
  const unpaidCount = useMemo(() => orders.filter((o) => o.paymentStatus === "unpaid").length, [orders]);

  const productById = useMemo(() => {
    const m: Record<string, Product> = {};
    for (const p of products) m[p.id] = p;
    return m;
  }, [products]);

  const clinicById = useMemo(() => {
    const m: Record<string, Clinic> = {};
    for (const c of clinics) m[c.id] = c;
    return m;
  }, [clinics]);

  const getStock = (productId: string, warehouseId: string) => {
    const key = `${warehouseId}__${productId}`;
    const stock = stockCurrent.find((s) => s.id === key);
    return stock?.quantity || 0;
  };

  const addItem = () => {
    setOrderItems([...orderItems, { productId: "", quantity: "1", unitPrice: "0" }]);
  };

  const removeItem = (index: number) => {
    setOrderItems(orderItems.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: string, value: string) => {
    const newItems = [...orderItems];
    (newItems[index] as any)[field] = value;

    // Auto-fill price when product is selected
    if (field === "productId" && value) {
      const product = productById[value];
      if (product) {
        newItems[index].unitPrice = String(product.costPrice || 0);
      }
    }

    setOrderItems(newItems);
  };

  const subtotal = useMemo(() => {
    return orderItems.reduce((sum, item) => {
      return sum + Number(item.quantity || 0) * Number(item.unitPrice || 0);
    }, 0);
  }, [orderItems]);

  const total = subtotal - Number(form.discount || 0);

  const submitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setNotice(null);

    try {
      const clinic = clinicById[form.clinicId];
      const salesRep = salesReps.find((s) => s.id === form.salesRepId);

      const items: OrderItem[] = orderItems
        .filter((item) => item.productId && Number(item.quantity) > 0)
        .map((item) => {
          const product = productById[item.productId];
          return {
            productId: item.productId,
            productName: product?.name || item.productId,
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
            total: Number(item.quantity) * Number(item.unitPrice),
          };
        });

      const result = await createOrder({
        clinicId: form.clinicId,
        clinicName: clinic?.name || "",
        items,
        discount: Number(form.discount || 0),
        warehouseId: form.warehouseId,
        salesRepId: form.salesRepId,
        salesRepName: salesRep?.name || (salesRep as any)?.displayName || "",
        notes: form.notes,
        user,
      });

      setForm({ clinicId: "", warehouseId: "", salesRepId: "", discount: "0", notes: "" });
      setOrderItems([{ productId: "", quantity: "1", unitPrice: "0" }]);
      setShowForm(false);
      setNotice({ type: "success", text: `สร้างออเดอร์ ${result.orderNumber} เรียบร้อย` });
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "สร้างออเดอร์ไม่สำเร็จ" });
    }
  };

  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    if (!canEditStatus) return;
    try {
      await updateOrderStatus(orderId, status);
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "อัปเดตไม่สำเร็จ" });
    }
  };

  const handlePaymentChange = async (orderId: string, status: PaymentStatus) => {
    if (!canEditPayment) return;
    try {
      await updatePaymentStatus(orderId, status);
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "อัปเดตไม่สำเร็จ" });
    }
  };

  const canEditStatus = team === "operations" || team === "management";
  const canEditPayment = team === "management";

  if (loading || permissionsLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm text-slate-600">กำลังโหลด...</div>
      </div>
    );
  }

  return (
    <AppLayout>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">📝 ออเดอร์</h1>
          <p className="text-slate-500">รายการสั่งซื้อทั้งหมด {orders.length} รายการ</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="rounded-xl bg-blue-600 px-4 py-2.5 font-medium text-white shadow-lg shadow-blue-200 transition-all hover:bg-blue-700"
        >
          + สร้างออเดอร์
        </button>
      </div>

      {notice && (
        <div
          className={[
            "mb-4 rounded-xl border p-4 text-sm",
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700",
          ].join(" ")}
        >
          {notice.text}
        </div>
      )}

      {/* Stats */}
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">ยอดขายรวม</div>
          <div className="text-2xl font-bold text-emerald-600">{thb(totalRevenue)}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">ออเดอร์ทั้งหมด</div>
          <div className="text-2xl font-bold text-slate-800">{num(orders.length)}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">รอยืนยัน</div>
          <div className="text-2xl font-bold text-yellow-600">{num(pendingCount)}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">ยังไม่ชำระ</div>
          <div className="text-2xl font-bold text-red-600">{num(unpaidCount)}</div>
        </div>
      </div>

      {/* Create Order Form */}
      {showForm && (
        <div className="mb-6 rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-bold text-slate-800">สร้างออเดอร์ใหม่</h2>
          <form onSubmit={submitOrder} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">คลินิก</span>
                <select
                  value={form.clinicId}
                  onChange={(e) => setForm((s) => ({ ...s, clinicId: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                  required
                >
                  <option value="">-- เลือกคลินิก --</option>
                  {clinics.length > 0 ? (
                    clinics.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))
                  ) : (
                    <option value="" disabled>ไม่มีคลินิกในระบบ</option>
                  )}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">คลังสินค้า</span>
                <select
                  value={form.warehouseId}
                  onChange={(e) => setForm((s) => ({ ...s, warehouseId: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                  required
                >
                  <option value="">-- เลือกคลัง --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Sales</span>
                <select
                  value={form.salesRepId}
                  onChange={(e) => setForm((s) => ({ ...s, salesRepId: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                >
                  <option value="">-- ไม่ระบุ --</option>
                  {salesReps.map((s) => {
                    const displayName = s.name || (s as any).displayName || "ไม่มีชื่อ";
                    return (
                      <option key={s.id} value={s.id}>{displayName}</option>
                    );
                  })}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">ส่วนลด (บาท)</span>
                <input
                  value={form.discount}
                  onChange={(e) => setForm((s) => ({ ...s, discount: e.target.value }))}
                  type="number"
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                />
              </label>
            </div>

            {/* Order Items */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">รายการสินค้า</span>
                <button
                  type="button"
                  onClick={addItem}
                  className="text-sm text-blue-600 hover:underline"
                >
                  + เพิ่มรายการ
                </button>
              </div>
              <div className="space-y-2">
                {orderItems.map((item, idx) => {
                  const stock = form.warehouseId && item.productId
                    ? getStock(item.productId, form.warehouseId)
                    : 0;
                  return (
                    <div key={idx} className="flex items-end gap-2 rounded-lg bg-slate-50 p-3">
                      <label className="flex-1">
                        <span className="text-xs text-slate-500">สินค้า</span>
                        <select
                          value={item.productId}
                          onChange={(e) => updateItem(idx, "productId", e.target.value)}
                          className="mt-1 w-full rounded-lg border px-3 py-2"
                        >
                          <option value="">-- เลือก --</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      </label>
                      <label className="w-24">
                        <span className="text-xs text-slate-500">จำนวน</span>
                        <input
                          value={item.quantity}
                          onChange={(e) => updateItem(idx, "quantity", e.target.value)}
                          type="number"
                          min="1"
                          className="mt-1 w-full rounded-lg border px-3 py-2"
                        />
                      </label>
                      <label className="w-32">
                        <span className="text-xs text-slate-500">ราคา/หน่วย</span>
                        <input
                          value={item.unitPrice}
                          onChange={(e) => updateItem(idx, "unitPrice", e.target.value)}
                          type="number"
                          className="mt-1 w-full rounded-lg border px-3 py-2"
                        />
                      </label>
                      <div className="w-28 text-right">
                        <div className="text-xs text-slate-500">รวม</div>
                        <div className="font-semibold text-slate-800">
                          {thb(Number(item.quantity || 0) * Number(item.unitPrice || 0))}
                        </div>
                      </div>
                      <div className="w-16 text-center">
                        <div className="text-xs text-slate-500">สต็อก</div>
                        <div className={`text-sm font-medium ${stock < Number(item.quantity) ? "text-red-600" : "text-green-600"}`}>
                          {num(stock)}
                        </div>
                      </div>
                      {orderItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          className="text-red-500 hover:text-red-700 p-2"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Summary */}
            <div className="flex items-center justify-between rounded-xl bg-slate-100 p-4">
              <div className="text-sm text-slate-600">
                <div>รวม: {thb(subtotal)}</div>
                <div>ส่วนลด: -{thb(Number(form.discount || 0))}</div>
              </div>
              <div className="text-right">
                <div className="text-sm text-slate-500">ยอดสุทธิ</div>
                <div className="text-2xl font-bold text-emerald-600">{thb(total)}</div>
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">หมายเหตุ</span>
              <input
                value={form.notes}
                onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="บันทึกเพิ่มเติม..."
              />
            </label>

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-blue-600 px-4 py-3 font-medium text-white shadow-lg shadow-blue-200"
              >
                สร้างออเดอร์
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border px-4 py-3 font-medium text-slate-600 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-2">
        {(["all", "pending", "confirmed", "processing", "shipped", "delivered", "cancelled"] as const).map((status) => (
          <button
            key={status}
            onClick={() => setFilterStatus(status)}
            className={[
              "rounded-full px-4 py-1.5 text-sm font-medium transition-all",
              filterStatus === status
                ? "bg-blue-600 text-white"
                : "bg-white text-slate-600 border hover:bg-slate-50",
            ].join(" ")}
          >
            {status === "all" ? "ทั้งหมด" : getOrderStatusLabel(status)}
          </button>
        ))}
      </div>

      {/* Orders Table */}
      <div className="rounded-2xl border bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b">
              <tr>
                <th className="px-4 py-3">เลขออเดอร์</th>
                <th className="px-4 py-3">คลินิก</th>
                <th className="px-4 py-3">วันที่</th>
                <th className="px-4 py-3 text-right">ยอดรวม</th>
                <th className="px-4 py-3">สถานะ</th>
                <th className="px-4 py-3">ชำระเงิน</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id} className="border-b hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs">{order.orderNumber}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{order.clinicName}</div>
                    {order.salesRepName && (
                      <div className="text-xs text-slate-500">Sales: {order.salesRepName}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{fmtDate(order.orderedAt || order.createdAt)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-800">{thb(order.total)}</td>
                  <td className="px-4 py-3">
                    {canEditStatus ? (
                      <select
                        value={order.status}
                        onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                        className={`rounded-full px-2 py-1 text-xs font-medium ${getOrderStatusColor(order.status)}`}
                      >
                        <option value="pending">รอยืนยัน</option>
                        <option value="confirmed">ยืนยันแล้ว</option>
                        <option value="processing">กำลังจัดเตรียม</option>
                        <option value="shipped">จัดส่งแล้ว</option>
                        <option value="delivered">ส่งถึงแล้ว</option>
                        <option value="cancelled">ยกเลิก</option>
                      </select>
                    ) : (
                      <span className={`rounded-full px-2 py-1 text-xs font-medium ${getOrderStatusColor(order.status)}`}>
                        {getOrderStatusLabel(order.status)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {canEditPayment ? (
                      <select
                        value={order.paymentStatus}
                        onChange={(e) => handlePaymentChange(order.id, e.target.value as PaymentStatus)}
                        className={`rounded-full px-2 py-1 text-xs font-medium ${getPaymentStatusColor(order.paymentStatus)}`}
                      >
                        <option value="unpaid">ยังไม่ชำระ</option>
                        <option value="partial">ชำระบางส่วน</option>
                        <option value="paid">ชำระแล้ว</option>
                      </select>
                    ) : (
                      <span className={`rounded-full px-2 py-1 text-xs font-medium ${getPaymentStatusColor(order.paymentStatus)}`}>
                        {getPaymentStatusLabel(order.paymentStatus)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/orders/${order.id}`} className="text-blue-600 hover:underline text-xs">
                      ดูรายละเอียด
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {filteredOrders.length === 0 && (
        <div className="rounded-2xl border bg-white p-12 text-center mt-4">
          <div className="text-4xl mb-4">📝</div>
          <div className="text-slate-500">ไม่พบออเดอร์ที่ตรงกับเงื่อนไข</div>
        </div>
      )}
    </AppLayout>
  );
}
