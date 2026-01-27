"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import { AccessDenied } from "@/components/AccessDenied";
import type { Product, Variant, VariantStock, Lot, Warehouse } from "@/lib/stockService";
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
  const { can, loading: permissionsLoading } = usePermissions();
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [variantStock, setVariantStock] = useState<VariantStock[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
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

  const [orderItems, setOrderItems] = useState<{ variant_id: string; quantity: string; unitPrice: string }[]>([
    { variant_id: "", quantity: "1", unitPrice: "0" },
  ]);

  useEffect(() => {
    if (!user) return;
    if (!can("orders", "read")) {
      setOrders([]);
      return;
    }

    const unsubOrders = onSnapshot(
      query(collection(db, COL.orders), orderBy("createdAt", "desc")),
      (snap) => {
        setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order)));
      },
      (error) => {
        console.error("Failed to load orders:", error);
        const code = (error as any)?.code ? ` (${(error as any).code})` : "";
        setNotice({ type: "error", text: `Failed to load orders${code}` });
      }
    );

    const unsubClinics = onSnapshot(
      query(collection(db, COL.clinics), orderBy("name")),
      (snap) => {
        const allClinics = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Clinic));
        const activeClinics = allClinics.filter((c) => (c.isActive ?? true) === true);
        setClinics(activeClinics);
      },
      (error) => {
        console.error("Failed to load clinics:", error);
        const code = (error as any)?.code ? ` (${(error as any).code})` : "";
        setNotice({ type: "error", text: `Failed to load clinics${code}` });
      }
    );

    const unsubProducts = onSnapshot(
      query(collection(db, COL.products), orderBy("product_name")),
      (snap) => setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)))
    );

    const unsubVariants = onSnapshot(
      query(collection(db, COL.variants), orderBy("variant_name")),
      (snap) => setVariants(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Variant)))
    );

    const unsubWarehouses = onSnapshot(
      query(collection(db, COL.warehouses)),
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

    const unsubSales = onSnapshot(
      query(collection(db, COL.users), where("team", "==", "sales")),
      (snap) => setSalesReps(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TeamMember)))
    );

    return () => {
      unsubOrders();
      unsubClinics();
      unsubProducts();
      unsubVariants();
      unsubWarehouses();
      unsubStock();
      unsubLots();
      unsubSales();
    };
  }, [user, can]);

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
    for (const p of products) m[p.product_id] = p;
    return m;
  }, [products]);

  const variantById = useMemo(() => {
    const m: Record<string, Variant> = {};
    for (const v of variants) m[v.variant_id] = v;
    return m;
  }, [variants]);

  const clinicById = useMemo(() => {
    const m: Record<string, Clinic> = {};
    for (const c of clinics) m[c.id] = c;
    return m;
  }, [clinics]);

  const avgCostByVariant = useMemo(() => {
    const totals: Record<string, { cost: number; qty: number }> = {};
    for (const lot of lots) {
      if (!totals[lot.variant_id]) totals[lot.variant_id] = { cost: 0, qty: 0 };
      totals[lot.variant_id].cost += (lot.cost_price || 0) * (lot.quantity || 0);
      totals[lot.variant_id].qty += lot.quantity || 0;
    }
    const avg: Record<string, number> = {};
    for (const [variantId, data] of Object.entries(totals)) {
      avg[variantId] = data.qty > 0 ? data.cost / data.qty : 0;
    }
    return avg;
  }, [lots]);

  const getStock = (variantId: string, warehouseId: string) => {
    const key = `${warehouseId}__${variantId}`;
    const stock = variantStock.find((s) => s.id === key);
    return stock?.quantity || 0;
  };

  const addItem = () => {
    setOrderItems([...orderItems, { variant_id: "", quantity: "1", unitPrice: "0" }]);
  };

  const removeItem = (index: number) => {
    setOrderItems(orderItems.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: string, value: string) => {
    const newItems = [...orderItems];
    (newItems[index] as any)[field] = value;

    if (field === "variant_id" && value) {
      newItems[index].unitPrice = String(avgCostByVariant[value] || 0);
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
        .filter((item) => item.variant_id && Number(item.quantity) > 0)
        .map((item) => {
          const variant = variantById[item.variant_id];
          const product = variant ? productById[variant.product_id] : undefined;
          return {
            variant_id: item.variant_id,
            variant_name: variant?.variant_name || item.variant_id,
            product_id: variant?.product_id,
            product_name: product?.product_name || "",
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
      setOrderItems([{ variant_id: "", quantity: "1", unitPrice: "0" }]);
      setShowForm(false);
      setNotice({ type: "success", text: `Order ${result.orderNumber} created` });
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "Create order failed" });
    }
  };

  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    if (!canEditStatus) return;
    try {
      await updateOrderStatus(orderId, status);
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "Update failed" });
    }
  };

  const handlePaymentChange = async (orderId: string, status: PaymentStatus) => {
    if (!canEditPayment) return;
    try {
      await updatePaymentStatus(orderId, status);
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "Update failed" });
    }
  };

  const canEditStatus = can("orders", "update");
  const canEditPayment = can("orders", "update");

  if (loading || permissionsLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm text-slate-600">Loading...</div>
      </div>
    );
  }

  if (!can("orders", "read")) {
    return <AccessDenied message="Access denied" />;
  }

  return (
    <AppLayout>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Orders</h1>
          <p className="text-slate-500">Total {orders.length} orders</p>
        </div>
        {can("orders", "create") && (
          <button
            onClick={() => setShowForm(!showForm)}
            className="rounded-xl bg-blue-600 px-4 py-2.5 font-medium text-white shadow-lg shadow-blue-200 transition-all hover:bg-blue-700"
          >
            + Create Order
          </button>
        )}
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

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">Revenue</div>
          <div className="text-2xl font-bold text-emerald-600">{thb(totalRevenue)}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">Orders</div>
          <div className="text-2xl font-bold text-slate-800">{num(orders.length)}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">Pending</div>
          <div className="text-2xl font-bold text-yellow-600">{num(pendingCount)}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <div className="text-sm text-slate-500">Unpaid</div>
          <div className="text-2xl font-bold text-red-600">{num(unpaidCount)}</div>
        </div>
      </div>

      {showForm && (
        <div className="mb-6 rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-bold text-slate-800">Create Order</h2>
          <form onSubmit={submitOrder} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Clinic</span>
                <select
                  value={form.clinicId}
                  onChange={(e) => setForm((s) => ({ ...s, clinicId: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                  required
                >
                  <option value="">-- Select --</option>
                  {clinics.length > 0 ? (
                    clinics.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))
                  ) : (
                    <option value="" disabled>No clinics</option>
                  )}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Warehouse</span>
                <select
                  value={form.warehouseId}
                  onChange={(e) => setForm((s) => ({ ...s, warehouseId: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                  required
                >
                  <option value="">-- Select --</option>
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
                  <option value="">-- Optional --</option>
                  {salesReps.map((s) => {
                    const displayName = s.name || (s as any).displayName || "Unknown";
                    return (
                      <option key={s.id} value={s.id}>{displayName}</option>
                    );
                  })}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">Discount (THB)</span>
                <input
                  value={form.discount}
                  onChange={(e) => setForm((s) => ({ ...s, discount: e.target.value }))}
                  type="number"
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                />
              </label>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">Items</span>
                <button type="button" onClick={addItem} className="text-sm text-blue-600 hover:underline">
                  + Add Item
                </button>
              </div>
              <div className="space-y-2">
                {orderItems.map((item, idx) => {
                  const stock = form.warehouseId && item.variant_id ? getStock(item.variant_id, form.warehouseId) : 0;
                  return (
                    <div key={idx} className="flex items-end gap-2 rounded-lg bg-slate-50 p-3">
                      <label className="flex-1">
                        <span className="text-xs text-slate-500">Variant</span>
                        <select
                          value={item.variant_id}
                          onChange={(e) => updateItem(idx, "variant_id", e.target.value)}
                          className="mt-1 w-full rounded-lg border px-3 py-2"
                        >
                          <option value="">-- Select --</option>
                          {variants.map((v) => {
                            const product = productById[v.product_id];
                            return (
                              <option key={v.variant_id} value={v.variant_id}>
                                {product?.product_name || ""} - {v.variant_name}
                              </option>
                            );
                          })}
                        </select>
                      </label>
                      <label className="w-24">
                        <span className="text-xs text-slate-500">Qty</span>
                        <input
                          value={item.quantity}
                          onChange={(e) => updateItem(idx, "quantity", e.target.value)}
                          type="number"
                          min="1"
                          className="mt-1 w-full rounded-lg border px-3 py-2"
                        />
                      </label>
                      <label className="w-32">
                        <span className="text-xs text-slate-500">Unit Price</span>
                        <input
                          value={item.unitPrice}
                          onChange={(e) => updateItem(idx, "unitPrice", e.target.value)}
                          type="number"
                          className="mt-1 w-full rounded-lg border px-3 py-2"
                        />
                      </label>
                      <div className="w-28 text-right">
                        <div className="text-xs text-slate-500">Line Total</div>
                        <div className="font-semibold text-slate-800">
                          {thb(Number(item.quantity || 0) * Number(item.unitPrice || 0))}
                        </div>
                      </div>
                      <div className="w-16 text-center">
                        <div className="text-xs text-slate-500">Stock</div>
                        <div className={`text-sm font-medium ${stock < Number(item.quantity) ? "text-red-600" : "text-green-600"}`}>
                          {num(stock)}
                        </div>
                      </div>
                      {orderItems.length > 1 && (
                        <button type="button" onClick={() => removeItem(idx)} className="text-red-500 hover:text-red-700 p-2">
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-slate-100 p-4">
              <div className="text-sm text-slate-600">
                <div>Subtotal: {thb(subtotal)}</div>
                <div>Discount: -{thb(Number(form.discount || 0))}</div>
              </div>
              <div className="text-right">
                <div className="text-sm text-slate-500">Total</div>
                <div className="text-2xl font-bold text-emerald-600">{thb(total)}</div>
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">Notes</span>
              <input
                value={form.notes}
                onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder="Optional notes"
              />
            </label>

            <div className="flex gap-2">
              <button type="submit" className="flex-1 rounded-xl bg-blue-600 px-4 py-3 font-medium text-white shadow-lg shadow-blue-200">
                Create Order
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border px-4 py-3 font-medium text-slate-600 hover:bg-slate-50">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        {(["all", "pending", "confirmed", "processing", "shipped", "delivered", "cancelled"] as const).map((status) => (
          <button
            key={status}
            onClick={() => setFilterStatus(status)}
            className={[
              "rounded-full px-4 py-1.5 text-sm font-medium transition-all",
              filterStatus === status ? "bg-blue-600 text-white" : "bg-white text-slate-600 border hover:bg-slate-50",
            ].join(" ")}
          >
            {status === "all" ? "All" : getOrderStatusLabel(status)}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b">
              <tr>
                <th className="px-4 py-3">Order No.</th>
                <th className="px-4 py-3">Clinic</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id} className="border-b hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs">{order.orderNumber}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{order.clinicName}</div>
                    {order.salesRepName && <div className="text-xs text-slate-500">Sales: {order.salesRepName}</div>}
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
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="processing">Processing</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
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
                        <option value="unpaid">Unpaid</option>
                        <option value="partial">Partial</option>
                        <option value="paid">Paid</option>
                      </select>
                    ) : (
                      <span className={`rounded-full px-2 py-1 text-xs font-medium ${getPaymentStatusColor(order.paymentStatus)}`}>
                        {getPaymentStatusLabel(order.paymentStatus)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/orders/${order.id}`} className="text-blue-600 hover:underline text-xs">
                      View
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
          <div className="text-slate-500">No orders found</div>
        </div>
      )}
    </AppLayout>
  );
}
