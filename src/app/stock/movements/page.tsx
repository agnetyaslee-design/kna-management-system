"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, limit, onSnapshot, orderBy, query, where, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/useAuth";
import { COL } from "@/lib/collections";
import { AppLayout } from "@/components/AppLayout";
import {
    recordStockMovement,
    type Product,
    type StockMovement,
    type StockMovementType,
    type Warehouse,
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
    Calendar,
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
    const [movements, setMovements] = useState<StockMovement[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
    const [typeFilter, setTypeFilter] = useState<string>("all");
    const [warehouseFilter, setWarehouseFilter] = useState<string>("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [showModal, setShowModal] = useState(false);
    const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const [form, setForm] = useState({
        type: "IN" as StockMovementType,
        productId: "",
        warehouseId: "",
        quantity: "1",
        reference: "",
        note: "",
    });

    useEffect(() => {
        if (!user) return;

        const unsubMovements = onSnapshot(
            query(collection(db, COL.stockMovements), orderBy("createdAt", "desc"), limit(500)),
            (snap) => setMovements(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockMovement)))
        );

        const unsubProducts = onSnapshot(
            query(collection(db, COL.products), orderBy("name")),
            (snap) => setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)))
        );

        const unsubWarehouses = onSnapshot(
            query(collection(db, COL.warehouses), orderBy("name")),
            (snap) => setWarehouses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Warehouse)))
        );

        return () => {
            unsubMovements();
            unsubProducts();
            unsubWarehouses();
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

    const filteredMovements = useMemo(() => {
        return movements.filter((m) => {
            const matchType = typeFilter === "all" || m.type === typeFilter;
            const matchWarehouse = warehouseFilter === "all" || m.warehouseId === warehouseFilter;
            const product = productById[m.productId];
            const matchSearch = !searchQuery ||
                product?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                product?.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
                m.reference?.toLowerCase().includes(searchQuery.toLowerCase());
            return matchType && matchWarehouse && matchSearch;
        });
    }, [movements, typeFilter, warehouseFilter, searchQuery, productById]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) return;
        setNotice(null);

        try {
            await recordStockMovement({
                productId: form.productId,
                warehouseId: form.warehouseId,
                type: form.type,
                quantity: Number(form.quantity),
                reference: form.reference,
                note: form.note,
                user,
            });
            setNotice({ type: "success", text: "บันทึกเรียบร้อย" });
            setShowModal(false);
            setForm((s) => ({ ...s, quantity: "1", reference: "", note: "" }));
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
            <div className="space-y-6 pb-10">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Link href="/stock">
                            <button className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">
                                <ArrowLeft size={20} className="text-slate-600" />
                            </button>
                        </Link>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                                <History className="text-amber-600" /> ประวัติการเคลื่อนไหว
                            </h1>
                            <p className="text-slate-500 text-sm mt-1">{movements.length} รายการ</p>
                        </div>
                    </div>

                    <button
                        onClick={() => setShowModal(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-amber-600 text-white rounded-xl text-sm font-medium shadow-lg shadow-amber-200 hover:bg-amber-700"
                    >
                        <Plus size={18} /> บันทึกรับ/เบิก
                    </button>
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

                {/* Filters */}
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-wrap gap-4">
                    <div className="relative flex-1 min-w-[200px]">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="ค้นหาสินค้า หรือเลขอ้างอิง..."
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
                        <option value="all">ทุกประเภท</option>
                        <option value="IN">IN (รับเข้า)</option>
                        <option value="OUT">OUT (เบิกออก)</option>
                        <option value="ADJUST">ADJUST (ปรับสต็อก)</option>
                    </select>

                    <select
                        className="px-4 py-2 border border-slate-200 rounded-xl"
                        value={warehouseFilter}
                        onChange={(e) => setWarehouseFilter(e.target.value)}
                    >
                        <option value="all">ทุกคลัง</option>
                        {warehouses.map((w) => (
                            <option key={w.id} value={w.id}>{w.name}</option>
                        ))}
                    </select>
                </div>

                {/* Movements Table */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="min-w-full text-sm">
                            <thead className="bg-slate-50 text-left text-xs text-slate-500 border-b">
                                <tr>
                                    <th className="py-4 px-4">วันเวลา</th>
                                    <th>ประเภท</th>
                                    <th>สินค้า</th>
                                    <th>คลัง</th>
                                    <th className="text-right">จำนวน</th>
                                    <th>อ้างอิง</th>
                                    <th>หมายเหตุ</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredMovements.map((m) => (
                                    <tr key={m.id} className="border-b hover:bg-slate-50">
                                        <td className="py-3 px-4 text-xs text-slate-500">{fmtDate(m.createdAt)}</td>
                                        <td>
                                            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${m.type === "IN" ? "bg-green-100 text-green-700" :
                                                    m.type === "OUT" ? "bg-red-100 text-red-700" :
                                                        "bg-yellow-100 text-yellow-700"
                                                }`}>
                                                {m.type === "IN" ? <ArrowDownCircle size={12} /> :
                                                    m.type === "OUT" ? <ArrowUpCircle size={12} /> :
                                                        <RefreshCw size={12} />}
                                                {m.type}
                                            </span>
                                        </td>
                                        <td className="font-medium">{productById[m.productId]?.name || m.productId}</td>
                                        <td className="text-slate-500">{warehouseById[m.warehouseId]?.name || m.warehouseId}</td>
                                        <td className="text-right font-semibold">{num(m.quantity)}</td>
                                        <td className="text-xs text-slate-500">{m.reference || "-"}</td>
                                        <td className="text-xs text-slate-500 max-w-[150px] truncate">{m.note || "-"}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {filteredMovements.length === 0 && (
                        <div className="p-12 text-center">
                            <div className="text-4xl mb-4">📋</div>
                            <p className="text-slate-500">ไม่พบรายการ</p>
                        </div>
                    )}
                </div>

                {/* Modal */}
                {showModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                        <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-lg font-bold text-slate-800">บันทึกรับเข้า / เบิกออก / ปรับสต็อก</h3>
                                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                                    <X size={20} />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">ประเภท</label>
                                        <select
                                            className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                            value={form.type}
                                            onChange={(e) => setForm({ ...form, type: e.target.value as StockMovementType })}
                                        >
                                            <option value="IN">IN (รับเข้า)</option>
                                            <option value="OUT">OUT (เบิกออก)</option>
                                            <option value="ADJUST">ADJUST (ปรับสต็อก)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">จำนวน</label>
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
                                    <label className="block text-sm font-medium text-slate-700 mb-1">คลัง</label>
                                    <select
                                        required
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                        value={form.warehouseId}
                                        onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
                                    >
                                        <option value="">-- เลือกคลัง --</option>
                                        {warehouses.map((w) => (
                                            <option key={w.id} value={w.id}>{w.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">สินค้า</label>
                                    <select
                                        required
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                        value={form.productId}
                                        onChange={(e) => setForm({ ...form, productId: e.target.value })}
                                    >
                                        <option value="">-- เลือกสินค้า --</option>
                                        {products.map((p) => (
                                            <option key={p.id} value={p.id}>{p.code} - {p.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">เลขอ้างอิง</label>
                                        <input
                                            type="text"
                                            className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                            placeholder="PO-001"
                                            value={form.reference}
                                            onChange={(e) => setForm({ ...form, reference: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">หมายเหตุ</label>
                                        <input
                                            type="text"
                                            className="w-full px-4 py-2 rounded-xl border border-slate-200"
                                            value={form.note}
                                            onChange={(e) => setForm({ ...form, note: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    className="w-full py-3 bg-amber-600 text-white rounded-xl font-bold hover:bg-amber-700 shadow-lg shadow-amber-200"
                                >
                                    บันทึก
                                </button>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
