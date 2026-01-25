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
  transferStock,
  type Product,
  type Variant,
  type VariantStock,
  type StockTransfer,
  type Warehouse,
} from "@/lib/stockService";
import { ArrowLeft, ArrowRight, ArrowLeftRight, Check, X } from "lucide-react";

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

export default function TransferPage() {
  const { user, loading } = useAuth();
  const { can, loading: permLoading } = usePermissions();
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [variantStock, setVariantStock] = useState<VariantStock[]>([]);
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [form, setForm] = useState({
    variant_id: "",
    from_warehouse_id: "",
    to_warehouse_id: "",
    quantity: "1",
    note: "",
  });

  useEffect(() => {
    if (!user || !can("stock", "read")) return;

    const unsubProducts = onSnapshot(
      query(collection(db, COL.products), orderBy("product_name")),
      (snap) => setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)))
    );

    const unsubVariants = onSnapshot(
      query(collection(db, COL.variants), orderBy("variant_name")),
      (snap) => setVariants(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Variant)))
    );

    const unsubWarehouses = onSnapshot(
      query(collection(db, COL.warehouses), orderBy("name")),
      (snap) => setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)))
    );

    const unsubStock = onSnapshot(
      collection(db, COL.variantStock),
      (snap) => setVariantStock(snap.docs.map((d) => ({ id: d.id, ...d.data() } as VariantStock)))
    );

    const unsubTransfers = onSnapshot(
      query(collection(db, COL.stockTransfers), orderBy("createdAt", "desc")),
      (snap) => setTransfers(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockTransfer)))
    );

    return () => {
      unsubProducts();
      unsubVariants();
      unsubWarehouses();
      unsubStock();
      unsubTransfers();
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

  const warehouseById = useMemo(() => {
    const m: Record<string, Warehouse> = {};
    for (const w of warehouses) m[w.id] = w;
    return m;
  }, [warehouses]);

  const stockByWarehouse = useMemo(() => {
    const result: Record<string, Record<string, number>> = {};
    for (const s of variantStock) {
      if (!result[s.warehouse_id]) result[s.warehouse_id] = {};
      result[s.warehouse_id][s.variant_id] = (result[s.warehouse_id][s.variant_id] || 0) + (s.quantity || 0);
    }
    return result;
  }, [variantStock]);

  const availableStock = useMemo(() => {
    if (!form.from_warehouse_id || !form.variant_id) return 0;
    return stockByWarehouse[form.from_warehouse_id]?.[form.variant_id] || 0;
  }, [form.from_warehouse_id, form.variant_id, stockByWarehouse]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setNotice(null);

    try {
      await transferStock({
        variant_id: form.variant_id,
        from_warehouse_id: form.from_warehouse_id,
        to_warehouse_id: form.to_warehouse_id,
        quantity: Number(form.quantity),
        note: form.note,
        user,
      });
      setNotice({ type: "success", text: "Transfer completed" });
      setForm({ variant_id: "", from_warehouse_id: "", to_warehouse_id: "", quantity: "1", note: "" });
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "Transfer failed" });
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

  return (
    <AppLayout>
      <div className="space-y-6 pb-10">
        <div className="flex items-center gap-4">
          <Link href="/stock">
            <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
              <ArrowLeft size={20} className="text-slate-600" />
            </button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <ArrowLeftRight className="text-cyan-600" /> Stock Transfer
            </h1>
            <p className="text-slate-500 text-sm mt-1">Move stock between warehouses</p>
          </div>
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

        {can("stock", "create") && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
            <h2 className="text-lg font-bold text-slate-800 mb-6">Create Transfer</h2>

            <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">From Warehouse</label>
                <select
                  required
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-red-50"
                  value={form.from_warehouse_id}
                  onChange={(e) => setForm({ ...form, from_warehouse_id: e.target.value })}
                >
                  <option value="">-- Select --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-center items-end pb-3">
                <div className="bg-cyan-100 text-cyan-600 p-3 rounded-full">
                  <ArrowRight size={24} />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">To Warehouse</label>
                <select
                  required
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-green-50"
                  value={form.to_warehouse_id}
                  onChange={(e) => setForm({ ...form, to_warehouse_id: e.target.value })}
                >
                  <option value="">-- Select --</option>
                  {warehouses.filter((w) => w.id !== form.from_warehouse_id).map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Variant</label>
                <select
                  required
                  className="w-full px-4 py-3 rounded-xl border border-slate-200"
                  value={form.variant_id}
                  onChange={(e) => setForm({ ...form, variant_id: e.target.value })}
                >
                  <option value="">-- Select Variant --</option>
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

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Quantity
                  {form.variant_id && form.from_warehouse_id && (
                    <span className="text-slate-400 font-normal ml-2">
                      (Available: {num(availableStock)} {variantById[form.variant_id]?.unit})
                    </span>
                  )}
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max={availableStock || 9999999}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Note</label>
              <input
                type="text"
                className="w-full px-4 py-3 rounded-xl border border-slate-200"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
              />
            </div>

              <button
                type="submit"
                className="w-full py-4 bg-cyan-600 text-white rounded-xl font-bold hover:bg-cyan-700 shadow-lg shadow-cyan-200 flex items-center justify-center gap-2"
              >
                <ArrowLeftRight size={20} /> Confirm Transfer
              </button>
            </form>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <h2 className="text-lg font-bold text-slate-800 mb-4">Transfer History</h2>

          {transfers.length > 0 ? (
            <div className="space-y-3">
              {transfers.slice(0, 20).map((t) => {
                const variant = variantById[t.variant_id];
                const product = variant ? productById[variant.product_id] : undefined;
                return (
                  <div key={t.id} className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl">
                    <div className="bg-cyan-100 text-cyan-600 p-2 rounded-lg">
                      <ArrowLeftRight size={20} />
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-slate-800">
                        {product?.product_name || ""} - {variant?.variant_name || t.variant_id}
                      </div>
                      <div className="text-sm text-slate-500">
                        {warehouseById[t.from_warehouse_id]?.name || t.from_warehouse_id}
                        {" → "}
                        {warehouseById[t.to_warehouse_id]?.name || t.to_warehouse_id}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-slate-800">{num(t.quantity)} {variant?.unit}</div>
                      <div className="text-xs text-slate-400">{fmtDate(t.createdAt)}</div>
                    </div>
                    <div
                      className={`p-2 rounded-lg ${
                        t.status === "completed" ? "bg-green-100 text-green-600" : "bg-yellow-100 text-yellow-600"
                      }`}
                    >
                      {t.status === "completed" ? <Check size={16} /> : <X size={16} />}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-400">No transfer history</div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
