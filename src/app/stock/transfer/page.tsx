"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import {
    transferStock,
    type Product,
    type StockCurrent,
    type StockTransfer,
    type Warehouse,
} from "@/lib/stockService";
import {
    ArrowLeft,
    ArrowRight,
    ArrowLeftRight,
    Warehouse as WarehouseIcon,
    Package,
    Check,
    X,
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

export default function TransferPage() {
    const { user, loading } = useAuth();
    const [products, setProducts] = useState<Product[]>([]);
    const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
    const [stockCurrent, setStockCurrent] = useState<StockCurrent[]>([]);
    const [transfers, setTransfers] = useState<StockTransfer[]>([]);
    const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const [form, setForm] = useState({
        productId: "",
        fromWarehouseId: "",
        toWarehouseId: "",
        quantity: "1",
        note: "",
    });

    useEffect(() => {
        if (!user) return;

        const unsubProducts = onSnapshot(
            query(collection(db, COL.products), orderBy("name")),
            (snap) => setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)))
        );

        const unsubWarehouses = onSnapshot(
            query(collection(db, COL.warehouses), orderBy("name")),
            (snap) => setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)))
        );

        const unsubStock = onSnapshot(
            collection(db, COL.stockCurrent),
            (snap) => setStockCurrent(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockCurrent)))
        );

        const unsubTransfers = onSnapshot(
            query(collection(db, COL.stockTransfers), orderBy("createdAt", "desc")),
            (snap) => setTransfers(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockTransfer)))
        );

        return () => {
            unsubProducts();
            unsubWarehouses();
            unsubStock();
            unsubTransfers();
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

    const stockByWarehouse = useMemo(() => {
        const result: Record<string, Record<string, number>> = {};
        for (const s of stockCurrent) {
            if (!result[s.warehouseId]) result[s.warehouseId] = {};
            result[s.warehouseId][s.productId] = (result[s.warehouseId][s.productId] || 0) + (s.quantity || 0);
        }
        return result;
    }, [stockCurrent]);

    const availableStock = useMemo(() => {
        if (!form.fromWarehouseId || !form.productId) return 0;
        return stockByWarehouse[form.fromWarehouseId]?.[form.productId] || 0;
    }, [form.fromWarehouseId, form.productId, stockByWarehouse]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) return;
        setNotice(null);

        try {
            await transferStock({
                productId: form.productId,
                fromWarehouseId: form.fromWarehouseId,
                toWarehouseId: form.toWarehouseId,
                quantity: Number(form.quantity),
                note: form.note,
                user,
            });
            setNotice({ type: "success", text: "โอนสต็อกสำเร็จ!" });
            setForm({ productId: "", fromWarehouseId: "", toWarehouseId: "", quantity: "1", note: "" });
        } catch (e: any) {
            setNotice({ type: "error", text: e?.message || "โอนไม่สำเร็จ" });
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
            <div className="space-y-6 pb-10">
                {/* Header */}
                <div className="flex items-center gap-4">
                    <Link href="/stock">
                        <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
                            <ArrowLeft size={20} className="text-slate-600" />
                        </button>
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                            <ArrowLeftRight className="text-cyan-600" /> โอนสต็อกระหว่างคลัง
                        </h1>
                        <p className="text-slate-500 text-sm mt-1">ย้ายสินค้าจากคลังหนึ่งไปอีกคลังหนึ่ง</p>
                    </div>
                </div>

                {/* Notice */}
                {notice && (
                    <div className={`rounded-xl border p-4 text-sm ${notice.type === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-red-200 bg-red-50 text-red-700"
                        }`}>
                        {notice.text}
                    </div>
                )}

                {/* Transfer Form */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
                    <h2 className="text-lg font-bold text-slate-800 mb-6">สร้างรายการโอน</h2>

                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Warehouse Selection */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">คลังต้นทาง</label>
                                <select
                                    required
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-red-50"
                                    value={form.fromWarehouseId}
                                    onChange={(e) => setForm({ ...form, fromWarehouseId: e.target.value })}
                                >
                                    <option value="">-- เลือกคลังต้นทาง --</option>
                                    {warehouses.map((w) => (
                                        <option key={w.id} value={w.id}>{w.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex justify-center items-end pb-3">
                                <div className="bg-cyan-100 text-cyan-600 p-3 rounded-full">
                                    <ArrowRight size={24} />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">คลังปลายทาง</label>
                                <select
                                    required
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-green-50"
                                    value={form.toWarehouseId}
                                    onChange={(e) => setForm({ ...form, toWarehouseId: e.target.value })}
                                >
                                    <option value="">-- เลือกคลังปลายทาง --</option>
                                    {warehouses.filter((w) => w.id !== form.fromWarehouseId).map((w) => (
                                        <option key={w.id} value={w.id}>{w.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Product & Quantity */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">สินค้าที่จะโอน</label>
                                <select
                                    required
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200"
                                    value={form.productId}
                                    onChange={(e) => setForm({ ...form, productId: e.target.value })}
                                >
                                    <option value="">-- เลือกสินค้า --</option>
                                    {products.map((p) => (
                                        <option key={p.id} value={p.id}>{p.code} - {p.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                    จำนวน
                                    {form.productId && form.fromWarehouseId && (
                                        <span className="text-slate-400 font-normal ml-2">
                                            (มีในคลัง: {num(availableStock)} {productById[form.productId]?.unit})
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

                        {/* Note */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">หมายเหตุ (ไม่บังคับ)</label>
                            <input
                                type="text"
                                className="w-full px-4 py-3 rounded-xl border border-slate-200"
                                placeholder="เช่น โอนเพื่อเติมสต็อกสาขา"
                                value={form.note}
                                onChange={(e) => setForm({ ...form, note: e.target.value })}
                            />
                        </div>

                        <button
                            type="submit"
                            className="w-full py-4 bg-cyan-600 text-white rounded-xl font-bold hover:bg-cyan-700 shadow-lg shadow-cyan-200 flex items-center justify-center gap-2"
                        >
                            <ArrowLeftRight size={20} /> ยืนยันการโอน
                        </button>
                    </form>
                </div>

                {/* Transfer History */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
                    <h2 className="text-lg font-bold text-slate-800 mb-4">ประวัติการโอน</h2>

                    {transfers.length > 0 ? (
                        <div className="space-y-3">
                            {transfers.slice(0, 20).map((t) => (
                                <div key={t.id} className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl">
                                    <div className="bg-cyan-100 text-cyan-600 p-2 rounded-lg">
                                        <ArrowLeftRight size={20} />
                                    </div>
                                    <div className="flex-1">
                                        <div className="font-medium text-slate-800">
                                            {productById[t.productId]?.name || t.productId}
                                        </div>
                                        <div className="text-sm text-slate-500">
                                            {warehouseById[t.fromWarehouseId]?.name || t.fromWarehouseId}
                                            {" → "}
                                            {warehouseById[t.toWarehouseId]?.name || t.toWarehouseId}
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="font-bold text-slate-800">{num(t.quantity)} ชิ้น</div>
                                        <div className="text-xs text-slate-400">{fmtDate(t.createdAt)}</div>
                                    </div>
                                    <div className={`p-2 rounded-lg ${t.status === 'completed' ? 'bg-green-100 text-green-600' : 'bg-yellow-100 text-yellow-600'
                                        }`}>
                                        {t.status === 'completed' ? <Check size={16} /> : <X size={16} />}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-8 text-slate-400">
                            ยังไม่มีประวัติการโอน
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
