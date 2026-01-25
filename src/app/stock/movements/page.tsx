"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { usePermissions } from "@/lib/usePermissions";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import { AccessDenied } from "@/components/AccessDenied";
import {
  recordStockMovement,
  type Product,
  type Variant,
  type StockMovement,
  type StockMovementType,
  type Warehouse,
  type Lot,
} from "@/lib/stockService";
import {
  ArrowLeft,
  Plus,
  X,
  History,
  ArrowUpCircle,
  ArrowDownCircle,
  RefreshCw,
  Search,
} from "lucide-react";

function num(n: number) {
  return new Intl.NumberFormat("th-TH").format(n || 0);
}

function fmtDate(ts: any) {
  if (!ts) return "-";
  try {
    const d: Date = typeof ts?.toDate === "function" ? ts.toDate() : new Date(ts);
    return d.toLocaleString("th-TH");
  } catch {
    return "-";
  }
}

export default function MovementsPage() {
  const { user, loading } = useAuth();
  const { can, loading: permLoading } = usePermissions();
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [warehouseFilter, setWarehouseFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [form, setForm] = useState({
    type: "IN" as StockMovementType,
    variant_id: "",
    warehouse_id: "",
    quantity: "1",
    lot_number: "",
    expire_date: "",
    cost_price: "",
    reference: "",
    reason: "",
    note: "",
  });

  useEffect(() => {
    if (!user || !can("stock", "read")) return;

    const unsubMovements = onSnapshot(
      query(collection(db, COL.stockMovements), orderBy("createdAt", "desc"), limit(500)),
      (snap) => setMovements(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockMovement)))
    );

    const unsubProducts = onSnapshot(
      query(collection(db, COL.products), orderBy("product_name")),
      (snap) => setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)))
    );

    const unsubVariants = onSnapshot(
      query(collection(db, COL.variants), orderBy("variant_name")),
      (snap) => setVariants(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Variant)))
    );

    const unsubLots = onSnapshot(
      query(collection(db, COL.lots), orderBy("createdAt", "desc"), limit(1000)),
      (snap) => setLots(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Lot)))
    );

    const unsubWarehouses = onSnapshot(
      query(collection(db, COL.warehouses), orderBy("name")),
      (snap) => setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)))
    );

    return () => {
      unsubMovements();
      unsubProducts();
      unsubVariants();
      unsubLots();
      unsubWarehouses();
    };
  }, [user, can]);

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

  const lotById = useMemo(() => {
    const m: Record<string, Lot> = {};
    for (const l of lots) m[l.lot_id] = l;
    return m;
  }, [lots]);

  const warehouseById = useMemo(() => {
    const m: Record<string, Warehouse> = {};
    for (const w of warehouses) m[w.id] = w;
    return m;
  }, [warehouses]);

  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      const matchType = typeFilter === "all" || m.type === typeFilter;
      const matchWarehouse = warehouseFilter === "all" || m.warehouse_id === warehouseFilter;
      const variant = variantById[m.variant_id];
      const product = variant ? productById[variant.product_id] : undefined;
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        variant?.variant_name?.toLowerCase().includes(q) ||
        product?.product_name?.toLowerCase().includes(q) ||
        m.reference?.toLowerCase().includes(q) ||
        m.lot_id?.toLowerCase().includes(q);
      return matchType && matchWarehouse && matchSearch;
    });
  }, [movements, typeFilter, warehouseFilter, searchQuery, variantById, productById]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setNotice(null);

    try {
      await recordStockMovement({
        variant_id: form.variant_id,
        warehouse_id: form.warehouse_id,
        type: form.type,
        quantity: Number(form.quantity),
        lot_number: form.lot_number,
        expire_date: form.expire_date,
        cost_price: Number(form.cost_price || 0),
        reference: form.reference,
        reason: form.reason,
        note: form.note,
        user,
      });
      setNotice({ type: "success", text: "Movement recorded" });
      setShowModal(false);
      setForm((s) => ({
        ...s,
        quantity: "1",
        lot_number: "",
        expire_date: "",
        cost_price: "",
        reference: "",
        reason: "",
        note: "",
      }));
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "Movement failed" });
    }
  };

  if (loading || permLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm text-slate-600">Loading...</div>
      </div>
    );
  }

  if (!can("stock", "read")) {
    return <AccessDenied message="Access denied" />;
  }

  const requiresLot = form.type === "IN" || (form.type === "ADJUST" && Number(form.quantity) > 0);

  return (
    <AppLayout>
      <div className="space-y-6 pb-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/stock">
              <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
                <ArrowLeft size={20} className="text-slate-600" />
              </button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <History className="text-amber-600" /> Stock Movements
              </h1>
              <p className="text-slate-500 text-sm mt-1">{movements.length} records</p>
            </div>
          </div>

          {can("stock", "create") && (
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-amber-600 text-white rounded-xl text-sm font-medium shadow-lg shadow-amber-200 hover:bg-amber-700"
            >
              <Plus size={18} /> Record Movement
            </button>
          )}
        </div>

        {notice && (
          <div
            className={`rounded-xl border p-4 text-sm ${
              notice.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {notice.text}
          </div>
        )}

        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-wrap gap-4">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Search variant or reference..."
              className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            className="px-4 py-2 border border-slate-200 rounded-xl"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All Types</option>
            <option value="IN">IN</option>
            <option value="OUT">OUT</option>
            <option value="ADJUST">ADJUST</option>
            <option value="TRANSFER">TRANSFER</option>
          </select>

          <select
            className="px-4 py-2 border border-slate-200 rounded-xl"
            value={warehouseFilter}
            onChange={(e) => setWarehouseFilter(e.target.value)}
          >
            <option value="all">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b">
                <tr>
                  <th className="py-4 px-4">Date</th>
                  <th>Type</th>
                  <th>Variant</th>
                  <th>Lot</th>
                  <th>Warehouse</th>
                  <th className="text-right">Qty</th>
                  <th>Reference</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {filteredMovements.map((m) => {
                  const variant = variantById[m.variant_id];
                  const product = variant ? productById[variant.product_id] : undefined;
                  const lot = m.lot_id ? lotById[m.lot_id] : undefined;
                  return (
                    <tr key={m.id} className="border-b hover:bg-slate-50">
                      <td className="py-3 px-4 text-xs text-slate-500">{fmtDate(m.createdAt)}</td>
                      <td>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${
                            m.type === "IN"
                              ? "bg-green-100 text-green-700"
                              : m.type === "OUT"
                              ? "bg-red-100 text-red-700"
                              : m.type === "TRANSFER"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-yellow-100 text-yellow-700"
                          }`}
                        >
                          {m.type === "IN" ? (
                            <ArrowDownCircle size={12} />
                          ) : m.type === "OUT" ? (
                            <ArrowUpCircle size={12} />
                          ) : (
                            <RefreshCw size={12} />
                          )}
                          {m.type}
                        </span>
                      </td>
                      <td className="font-medium">
                        {product?.product_name || ""} {variant ? `- ${variant.variant_name}` : m.variant_id}
                      </td>
                      <td className="text-xs text-slate-500">{lot?.lot_number || m.lot_id || "-"}</td>
                      <td className="text-slate-500">{warehouseById[m.warehouse_id || ""]?.name || m.warehouse_id}</td>
                      <td className="text-right font-semibold">{num(m.qty)}</td>
                      <td className="text-xs text-slate-500">{m.reference || "-"}</td>
                      <td className="text-xs text-slate-500 max-w-[150px] truncate">{m.note || "-"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filteredMovements.length === 0 && (
            <div className="p-12 text-center">
              <div className="text-4xl mb-4">📋</div>
              <p className="text-slate-500">No records</p>
            </div>
          )}
        </div>

        {showModal && can("stock", "create") && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-slate-800">Record Movement</h3>
                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Type</label>
                    <select
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={form.type}
                      onChange={(e) => setForm({ ...form, type: e.target.value as StockMovementType })}
                    >
                      <option value="IN">IN</option>
                      <option value="OUT">OUT</option>
                      <option value="ADJUST">ADJUST</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Quantity</label>
                    <input
                      type="number"
                      required
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={form.quantity}
                      onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Warehouse</label>
                  <select
                    required
                    className="w-full px-4 py-2 rounded-xl border border-slate-200"
                    value={form.warehouse_id}
                    onChange={(e) => setForm({ ...form, warehouse_id: e.target.value })}
                  >
                    <option value="">-- Select --</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Variant</label>
                  <select
                    required
                    className="w-full px-4 py-2 rounded-xl border border-slate-200"
                    value={form.variant_id}
                    onChange={(e) => setForm({ ...form, variant_id: e.target.value })}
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
                </div>

                {requiresLot && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Lot Number</label>
                      <input
                        type="text"
                        required
                        className="w-full px-4 py-2 rounded-xl border border-slate-200"
                        value={form.lot_number}
                        onChange={(e) => setForm({ ...form, lot_number: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Expire Date</label>
                      <input
                        type="date"
                        required
                        className="w-full px-4 py-2 rounded-xl border border-slate-200"
                        value={form.expire_date}
                        onChange={(e) => setForm({ ...form, expire_date: e.target.value })}
                      />
                    </div>
                  </div>
                )}

                {requiresLot && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Cost Price</label>
                    <input
                      type="number"
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={form.cost_price}
                      onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Reference</label>
                    <input
                      type="text"
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={form.reference}
                      onChange={(e) => setForm({ ...form, reference: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Reason</label>
                    <input
                      type="text"
                      required={form.type === "ADJUST"}
                      className="w-full px-4 py-2 rounded-xl border border-slate-200"
                      value={form.reason}
                      onChange={(e) => setForm({ ...form, reason: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Note</label>
                  <input
                    type="text"
                    className="w-full px-4 py-2 rounded-xl border border-slate-200"
                    value={form.note}
                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-amber-600 text-white rounded-xl font-bold hover:bg-amber-700 shadow-lg shadow-amber-200"
                >
                  Save
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
