"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import {
  addProduct,
  addWarehouse,
  recordStockMovement,
  type Product,
  type StockCurrent,
  type StockMovement,
  type StockMovementType,
  type Warehouse,
} from "@/lib/stockService";

type TabKey = "overview" | "products" | "warehouses" | "movements";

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
    return d.toLocaleString("th-TH");
  } catch {
    return "-";
  }
}

export default function StockPage() {
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<TabKey>("overview");
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [stockCurrent, setStockCurrent] = useState<StockCurrent[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);

  const [productForm, setProductForm] = useState({
    code: "",
    name: "",
    category: "",
    unit: "ชิ้น",
    costPrice: "0",
    minStock: "0",
  });

  const [warehouseForm, setWarehouseForm] = useState({
    name: "",
    location: "",
  });

  const [movementForm, setMovementForm] = useState({
    type: "IN" as StockMovementType,
    productId: "",
    warehouseId: "",
    quantity: "1",
    reference: "",
    note: "",
  });

  useEffect(() => {
    if (!user) return;

    const unsubProducts = onSnapshot(
      query(collection(db, COL.products), orderBy("name")),
      (snap) => {
        setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)));
      }
    );

    const unsubWarehouses = onSnapshot(
      query(collection(db, COL.warehouses), orderBy("name")),
      (snap) => {
        setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)));
      }
    );

    const unsubStock = onSnapshot(collection(db, COL.stockCurrent), (snap) => {
      setStockCurrent(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockCurrent)));
    });

    const unsubMovements = onSnapshot(
      query(collection(db, COL.stockMovements), orderBy("createdAt", "desc"), limit(200)),
      (snap) => {
        setMovements(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockMovement)));
      }
    );

    return () => {
      unsubProducts();
      unsubWarehouses();
      unsubStock();
      unsubMovements();
    };
  }, [user]);

  const productById = useMemo(() => {
    const m: Record<string, Product> = {};
    for (const p of products) m[p.id] = p;
    return m;
  }, [products]);

  const warehouseById = useMemo(() => {
    const m: Record<string, Warehouse> = {};
    for (const w of warehouses) m[w.id] = w;
    return m;
  }, [warehouses]);

  const stockByProduct = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const row of stockCurrent) {
      if (!row.productId) continue;
      totals[row.productId] = (totals[row.productId] ?? 0) + (row.quantity || 0);
    }
    return totals;
  }, [stockCurrent]);

  const totalValue = useMemo(() => {
    let total = 0;
    for (const p of products) {
      const qty = stockByProduct[p.id] ?? stockByProduct[p.code] ?? 0;
      total += qty * (p.costPrice || 0);
    }
    return total;
  }, [products, stockByProduct]);

  const submitAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      await addProduct({
        code: productForm.code,
        name: productForm.name,
        category: productForm.category,
        unit: productForm.unit,
        costPrice: Number(productForm.costPrice),
        minStock: Number(productForm.minStock),
      });
      setProductForm({ code: "", name: "", category: "", unit: "ชิ้น", costPrice: "0", minStock: "0" });
      setNotice({ type: "success", text: "เพิ่มสินค้าเรียบร้อย" });
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "เพิ่มสินค้าไม่สำเร็จ" });
    }
  };

  const submitAddWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      await addWarehouse({ name: warehouseForm.name, location: warehouseForm.location });
      setWarehouseForm({ name: "", location: "" });
      setNotice({ type: "success", text: "เพิ่มคลังเรียบร้อย" });
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "เพิ่มคลังไม่สำเร็จ" });
    }
  };

  const submitMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setNotice(null);
    try {
      await recordStockMovement({
        productId: movementForm.productId,
        warehouseId: movementForm.warehouseId,
        type: movementForm.type,
        quantity: Number(movementForm.quantity),
        reference: movementForm.reference,
        note: movementForm.note,
        user,
      });
      setMovementForm((s) => ({ ...s, quantity: "1", reference: "", note: "" }));
      setNotice({ type: "success", text: "บันทึกเรียบร้อย" });
    } catch (e: any) {
      setNotice({ type: "error", text: e?.message || "บันทึกไม่สำเร็จ" });
    }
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
        <h1 className="text-2xl font-bold text-slate-800">📦 จัดการสต็อก</h1>
        <p className="text-slate-500">สินค้า คลังสินค้า และการเคลื่อนไหว</p>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {(
          [
            ["overview", "📊 ภาพรวม"],
            ["products", "📦 สินค้า"],
            ["warehouses", "🏭 คลัง"],
            ["movements", "🔄 รับ/เบิก"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={[
              "rounded-xl px-4 py-2 text-sm font-medium transition-all",
              tab === key
                ? "bg-blue-600 text-white shadow-lg shadow-blue-200"
                : "bg-white text-slate-600 hover:bg-slate-100 border",
            ].join(" ")}
          >
            {label}
          </button>
        ))}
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

      {/* Overview Tab */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border bg-white p-5 shadow-sm">
              <div className="text-sm text-slate-500">สินค้าทั้งหมด</div>
              <div className="mt-1 text-3xl font-bold text-slate-800">{num(products.length)}</div>
            </div>
            <div className="rounded-2xl border bg-white p-5 shadow-sm">
              <div className="text-sm text-slate-500">มูลค่าสต็อกรวม</div>
              <div className="mt-1 text-3xl font-bold text-emerald-600">{thb(totalValue)}</div>
            </div>
            <div className="rounded-2xl border bg-white p-5 shadow-sm">
              <div className="text-sm text-slate-500">คลังสินค้า</div>
              <div className="mt-1 text-3xl font-bold text-slate-800">{num(warehouses.length)}</div>
            </div>
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-800">สต็อกตามสินค้า</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="text-left text-xs text-slate-500 border-b">
                  <tr>
                    <th className="py-3">รหัส</th>
                    <th>สินค้า</th>
                    <th>หน่วย</th>
                    <th className="text-right">คงเหลือ</th>
                    <th className="text-right">มูลค่า</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => {
                    const qty = stockByProduct[p.id] ?? stockByProduct[p.code] ?? 0;
                    const value = qty * (p.costPrice ?? 0);
                    const isLow = (p.minStock ?? 0) > 0 && qty <= (p.minStock ?? 0);
                    return (
                      <tr key={p.id} className={`border-b ${isLow ? "bg-red-50" : ""}`}>
                        <td className="py-3 font-mono text-xs">{p.code}</td>
                        <td className="font-medium">{p.name}</td>
                        <td className="text-slate-500">{p.unit}</td>
                        <td className={`text-right font-semibold ${isLow ? "text-red-600" : ""}`}>{num(qty)}</td>
                        <td className="text-right">{thb(value)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Products Tab */}
      {tab === "products" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-800">เพิ่มสินค้าใหม่</h2>
            <form onSubmit={submitAddProduct} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">รหัสสินค้า</span>
                  <input
                    value={productForm.code}
                    onChange={(e) => setProductForm((s) => ({ ...s, code: e.target.value }))}
                    className="mt-1 w-full rounded-lg border px-3 py-2 font-mono"
                    placeholder="P-001"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">ชื่อสินค้า</span>
                  <input
                    value={productForm.name}
                    onChange={(e) => setProductForm((s) => ({ ...s, name: e.target.value }))}
                    className="mt-1 w-full rounded-lg border px-3 py-2"
                    placeholder="ชื่อสินค้า"
                  />
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">หมวดหมู่</span>
                  <input
                    value={productForm.category}
                    onChange={(e) => setProductForm((s) => ({ ...s, category: e.target.value }))}
                    className="mt-1 w-full rounded-lg border px-3 py-2"
                    placeholder="Beauty"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">หน่วย</span>
                  <input
                    value={productForm.unit}
                    onChange={(e) => setProductForm((s) => ({ ...s, unit: e.target.value }))}
                    className="mt-1 w-full rounded-lg border px-3 py-2"
                    placeholder="ชิ้น"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">ต้นทุน/หน่วย</span>
                  <input
                    value={productForm.costPrice}
                    onChange={(e) => setProductForm((s) => ({ ...s, costPrice: e.target.value }))}
                    type="number"
                    className="mt-1 w-full rounded-lg border px-3 py-2"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">จุดเตือนสต็อกต่ำ (Min Stock)</span>
                <input
                  value={productForm.minStock}
                  onChange={(e) => setProductForm((s) => ({ ...s, minStock: e.target.value }))}
                  type="number"
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                />
              </label>
              <button className="w-full rounded-xl bg-blue-600 px-4 py-3 font-medium text-white shadow-lg shadow-blue-200 transition-all hover:bg-blue-700">
                บันทึกสินค้า
              </button>
            </form>
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-800">รายการสินค้า ({products.length})</h2>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {products.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                  <div>
                    <div className="font-medium text-slate-800">{p.name}</div>
                    <div className="text-xs text-slate-500">{p.code} • {p.category}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{thb(p.costPrice || 0)}</div>
                    <div className="text-xs text-slate-500">/{p.unit}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Warehouses Tab */}
      {tab === "warehouses" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-800">เพิ่มคลังใหม่</h2>
            <form onSubmit={submitAddWarehouse} className="space-y-4">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">ชื่อคลัง</span>
                <input
                  value={warehouseForm.name}
                  onChange={(e) => setWarehouseForm((s) => ({ ...s, name: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                  placeholder="คลังหลัก"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">ที่ตั้ง</span>
                <input
                  value={warehouseForm.location}
                  onChange={(e) => setWarehouseForm((s) => ({ ...s, location: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                  placeholder="กรุงเทพฯ"
                />
              </label>
              <button className="w-full rounded-xl bg-blue-600 px-4 py-3 font-medium text-white shadow-lg shadow-blue-200">
                บันทึกคลัง
              </button>
            </form>
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-800">คลังสินค้า ({warehouses.length})</h2>
            <div className="space-y-2">
              {warehouses.map((w) => (
                <div key={w.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-4">
                  <div>
                    <div className="font-medium text-slate-800">🏭 {w.name}</div>
                    <div className="text-sm text-slate-500">{w.location || "-"}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Movements Tab */}
      {tab === "movements" && (
        <div className="space-y-6">
          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-800">บันทึกรับเข้า / เบิกออก / ปรับสต็อก</h2>
            <form onSubmit={submitMovement} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">ประเภท</span>
                <select
                  value={movementForm.type}
                  onChange={(e) => setMovementForm((s) => ({ ...s, type: e.target.value as StockMovementType }))}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                >
                  <option value="IN">IN (รับเข้า)</option>
                  <option value="OUT">OUT (เบิกออก)</option>
                  <option value="ADJUST">ADJUST (ปรับสต็อก)</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">คลัง</span>
                <select
                  value={movementForm.warehouseId}
                  onChange={(e) => setMovementForm((s) => ({ ...s, warehouseId: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                >
                  <option value="">-- เลือกคลัง --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">สินค้า</span>
                <select
                  value={movementForm.productId}
                  onChange={(e) => setMovementForm((s) => ({ ...s, productId: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                >
                  <option value="">-- เลือกสินค้า --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.code} - {p.name}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">จำนวน</span>
                <input
                  value={movementForm.quantity}
                  onChange={(e) => setMovementForm((s) => ({ ...s, quantity: e.target.value }))}
                  type="number"
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">อ้างอิง</span>
                <input
                  value={movementForm.reference}
                  onChange={(e) => setMovementForm((s) => ({ ...s, reference: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                  placeholder="PO-001"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">หมายเหตุ</span>
                <input
                  value={movementForm.note}
                  onChange={(e) => setMovementForm((s) => ({ ...s, note: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                />
              </label>
              <div className="sm:col-span-2 lg:col-span-3">
                <button className="w-full rounded-xl bg-blue-600 px-4 py-3 font-medium text-white shadow-lg shadow-blue-200">
                  บันทึก
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-800">ประวัติล่าสุด</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="text-left text-xs text-slate-500 border-b">
                  <tr>
                    <th className="py-3">เวลา</th>
                    <th>ประเภท</th>
                    <th>สินค้า</th>
                    <th>คลัง</th>
                    <th className="text-right">จำนวน</th>
                    <th>อ้างอิง</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.slice(0, 50).map((m) => (
                    <tr key={m.id} className="border-b">
                      <td className="py-2 text-xs text-slate-500">{fmtDate(m.createdAt)}</td>
                      <td>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          m.type === "IN" ? "bg-green-100 text-green-700" :
                          m.type === "OUT" ? "bg-red-100 text-red-700" :
                          "bg-yellow-100 text-yellow-700"
                        }`}>
                          {m.type}
                        </span>
                      </td>
                      <td>{productById[m.productId]?.name || m.productId}</td>
                      <td>{warehouseById[m.warehouseId]?.name || m.warehouseId}</td>
                      <td className="text-right font-semibold">{num(m.quantity)}</td>
                      <td className="text-xs text-slate-500">{m.reference || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}



